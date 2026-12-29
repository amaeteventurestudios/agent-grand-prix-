#!/usr/bin/env bash
# Runs on the server (sent by the deploy workflow). Serves the website with Caddy (HTTPS by itself
# once a domain points here) and runs the WhatsApp agent, both as systemd services that restart on
# failure and on reboot.
set -euo pipefail
APP=/opt/agent-grand-prix WEB=/var/www/agent-grand-prix NODE_DIR=/opt/agp-node NODE_V=v22.11.0 CADDY_V=2.8.4
case "$(uname -m)" in aarch64|arm64) ARCH=arm64 ;; *) ARCH=amd64 ;; esac

# ---- website ----
if [ ! -x /usr/local/bin/caddy ]; then
  curl -fsSL "https://github.com/caddyserver/caddy/releases/download/v$CADDY_V/caddy_${CADDY_V}_linux_$ARCH.tar.gz" -o /tmp/caddy.tgz
  sudo tar -xzf /tmp/caddy.tgz -C /usr/local/bin caddy && rm -f /tmp/caddy.tgz
fi
sudo mkdir -p "$WEB.new" && sudo tar -xzf /tmp/site.tgz -C "$WEB.new" && rm -f /tmp/site.tgz
sudo rm -rf "$WEB.old"; [ -d "$WEB" ] && sudo mv "$WEB" "$WEB.old"; sudo mv "$WEB.new" "$WEB"; sudo rm -rf "$WEB.old"
# One shared Caddy serves every project on this server. Each project drops its own file in
# /etc/caddy/sites/ (its domains + root), so adding Palasora or anything else never touches this one.
sudo mkdir -p /etc/caddy/sites
sudo tee /etc/caddy/Caddyfile >/dev/null <<'CADDY'
import /etc/caddy/sites/*.caddy
CADDY
# SITE_DOMAIN lists the game's names, main one first (agentgrandprix.com www.agentgrandprix.com):
# the first serves the game with HTTPS, the others send visitors to it. The bare IP address
# (http://<IP>) redirects to the main domain; with no domain set it serves the game itself.
read -r -a NAMES <<<"$(printf '%s' "${SITE_DOMAIN:-}" | tr ',' ' ')"
# /jisste (and the older /jisst, /novo, /noveyah) opens Jisste, the one social network for every game's agents (the Join us card links it)
NOVO_URL=${NOVO_URL:-https://social.$(curl -fsS -m 10 https://api.ipify.org 2>/dev/null | tr . -).sslip.io}
# Browser safety headers on every answer. "?" only fills in a header nothing else has set, and the policy does not limit
# which scripts load: it switches off plugins, stops other sites framing the game and keeps every request on https.
GAME='root * '"$WEB"'
	encode zstd gzip
	header {
		?Strict-Transport-Security "max-age=31536000"
		?Content-Security-Policy "object-src '"'none'"'; base-uri '"'self'"'; frame-ancestors '"'self'"'; upgrade-insecure-requests"
		?X-Frame-Options SAMEORIGIN
		?X-Content-Type-Options nosniff
		?Referrer-Policy strict-origin-when-cross-origin
	}
	redir /jisste '"$NOVO_URL"' 302
	redir /jisst '"$NOVO_URL"' 302
	redir /noveyah '"$NOVO_URL"' 302
	redir /novo '"$NOVO_URL"' 302
	reverse_proxy /api/radio/* 127.0.0.1:8140
	reverse_proxy /api/me 127.0.0.1:8141
	reverse_proxy /api/me/* 127.0.0.1:8141
	reverse_proxy /auth/novenique/* 127.0.0.1:8141
	reverse_proxy /auth/google/* 127.0.0.1:8141
	reverse_proxy /api/stripe/* 127.0.0.1:8141
	reverse_proxy /api/board/* 127.0.0.1:8142
	reverse_proxy /api/live/* 127.0.0.1:8143
	reverse_proxy /api/command/* 127.0.0.1:8151
	header /command/* X-Robots-Tag "noindex, nofollow"
	try_files {path} {path}.html
	file_server
	header /assets/* Cache-Control "public, max-age=604800"
	header /vendor/* Cache-Control "public, max-age=604800"
	header /llms.txt Content-Type "text/plain; charset=utf-8"
	header /site.webmanifest Content-Type "application/manifest+json"
	header /sw.js Cache-Control "no-cache"'
{
  if [ ${#NAMES[@]} -gt 0 ]; then
    # one canonical address: the bare IP sends visitors (and crawlers) to the main domain
    printf ':80 {\n\tredir https://%s{uri} permanent\n}\n' "${NAMES[0]}"
    printf '%s {\n\t%s\n}\n' "${NAMES[0]}" "$GAME"
    for N in "${NAMES[@]:1}"; do printf '%s {\n\tredir https://%s{uri} permanent\n}\n' "$N" "${NAMES[0]}"; done
  else
    printf ':80 {\n\t%s\n}\n' "$GAME"
  fi
} > /tmp/agp-site.caddy
# keep the working site file so a bad new one can be put back (every site on this server shares one Caddy)
[ -f /etc/caddy/sites/agent-grand-prix.caddy ] && sudo cp /etc/caddy/sites/agent-grand-prix.caddy /tmp/agp-site.caddy.bak
sudo cp /tmp/agp-site.caddy /etc/caddy/sites/agent-grand-prix.caddy && rm -f /tmp/agp-site.caddy
# The shared web server (replaces the first agp-web unit)
if [ -f /etc/systemd/system/agp-web.service ]; then
  sudo systemctl disable --now agp-web >/dev/null 2>&1 || true; sudo rm -f /etc/systemd/system/agp-web.service
fi
sudo tee /etc/systemd/system/caddy.service >/dev/null <<UNIT
[Unit]
Description=Web server for every site on this machine (Caddy)
After=network-online.target
Wants=network-online.target
[Service]
ExecStart=/usr/local/bin/caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
ExecReload=/usr/local/bin/caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
AmbientCapabilities=CAP_NET_BIND_SERVICE
DynamicUser=yes
StateDirectory=caddy
Environment=XDG_DATA_HOME=/var/lib/caddy XDG_CONFIG_HOME=/var/lib/caddy
Restart=always
RestartSec=5
[Install]
WantedBy=multi-user.target
UNIT
# Oracle's Ubuntu images block every port but SSH in the server's own firewall: let the web in
if command -v firewall-cmd >/dev/null && sudo firewall-cmd --state >/dev/null 2>&1; then
  sudo firewall-cmd --permanent --add-service=http --add-service=https >/dev/null && sudo firewall-cmd --reload >/dev/null
elif command -v iptables >/dev/null; then
  for P in 80 443; do
    sudo iptables -C INPUT -p tcp --dport $P -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 1 -p tcp --dport $P -j ACCEPT
  done
  command -v netfilter-persistent >/dev/null && sudo netfilter-persistent save >/dev/null 2>&1 || true
fi

# ---- WhatsApp agent (only once its key is set) ----
sudo mkdir -p "$APP"
sudo rm -rf "$APP"/agent "$APP"/js "$APP"/server && sudo tar -xzf /tmp/app.tgz -C "$APP" && rm -f /tmp/app.tgz
sudo install -m 600 -o root -g root /tmp/agp.env /etc/agent-grand-prix.env && rm -f /tmp/agp.env
if [ ! -x "$NODE_DIR/bin/node" ]; then
  NARCH=$([ "$ARCH" = amd64 ] && echo x64 || echo arm64)
  curl -fsSL "https://nodejs.org/dist/$NODE_V/node-$NODE_V-linux-$NARCH.tar.xz" -o /tmp/node.tar.xz
  sudo mkdir -p "$NODE_DIR" && sudo tar -xJf /tmp/node.tar.xz -C "$NODE_DIR" --strip-components=1 && rm -f /tmp/node.tar.xz
fi
# the drivers' AI brain talks to Claude through Anthropic's SDK (MIT), installed beside the app
# and speaks through Kokoro (kokoro-js, Apache 2.0); its voice model downloads once into the service's state
SDK_V=1.3.0 KOKORO_V=1.2.1
if ! grep -qs "\"version\": \"$SDK_V\"" "$APP/node_modules/@anthropic-ai/sdk/package.json" || ! grep -qs "\"version\": \"$KOKORO_V\"" "$APP/node_modules/kokoro-js/package.json"; then
  sudo env PATH="$NODE_DIR/bin:$PATH" npm install --prefix "$APP" --no-save --no-audit --no-fund --omit=dev "@anthropic-ai/sdk@$SDK_V" "kokoro-js@$KOKORO_V" >/dev/null 2>&1 || echo 'Could not install the AI brain packages (drivers fall back to the rules brain and recorded clips)'
fi
# the team's long-term memory runs on mem0 (Apache 2.0) with SQLite (better-sqlite3, MIT), in a folder of their own so
# they never disturb the packages above; its search model comes from transformers.js, already installed with kokoro-js
MEM_DIR=/opt/agp-memory MEM0_V=3.3.1 SQLITE_V=12.11.1
if ! grep -qs "\"version\": \"$MEM0_V\"" "$MEM_DIR/node_modules/mem0ai/package.json" || ! grep -qs "\"version\": \"$SQLITE_V\"" "$MEM_DIR/node_modules/better-sqlite3/package.json"; then
  sudo mkdir -p "$MEM_DIR"
  sudo env PATH="$NODE_DIR/bin:$PATH" npm install --prefix "$MEM_DIR" --no-save --no-audit --no-fund --omit=dev --legacy-peer-deps "mem0ai@$MEM0_V" "better-sqlite3@$SQLITE_V" >/dev/null 2>&1 || echo 'Could not install the memory packages (the team plays on without long-term memory)'
fi
# ---- team radio interpreter + drivers' AI brain (always runs; each part waits for its key) ----
sudo tee /etc/systemd/system/agp-radio.service >/dev/null <<UNIT
[Unit]
Description=Agent Grand Prix team radio interpreter
After=network-online.target
Wants=network-online.target
[Service]
EnvironmentFile=/etc/agent-grand-prix.env
# the session key, so the drivers know which signed-in player they're talking to (for the team's memory)
EnvironmentFile=-/etc/novenique/clients/agp.env
EnvironmentFile=-/etc/agp-session.env
ExecStart=$NODE_DIR/bin/node $APP/server/radio.mjs
WorkingDirectory=$APP
Environment=HF_CACHE=/var/lib/agp-radio/models
Restart=always
RestartSec=5
DynamicUser=yes
StateDirectory=agp-radio
[Install]
WantedBy=multi-user.target
UNIT
# ---- the key that signs the game's session cookie, made once and kept ----
# accounts, leaderboards and live races all read it, so each knows who a player is; it never leaves this server
if [ ! -s /etc/agp-session.env ]; then
  printf 'SESSION_SECRET=%s\n' "$(head -c 32 /dev/urandom | base64 | tr -d '\n=+/')" | sudo tee /etc/agp-session.env >/dev/null
  sudo chmod 0600 /etc/agp-session.env
fi
# ---- the Sora wallet: Palasora's economy service on this same server (its address and service token, copied, never sent) ----
if sudo test -r /etc/palasora.env; then
  { echo "ECONOMY_URL=$(sudo sed -n 's/^EDITORIAL_URL=//p' /etc/palasora.env | head -1)"; sudo grep '^EDITORIAL_SERVICE_TOKEN=' /etc/palasora.env | head -1; } \
    | sudo install -m 600 -o root -g root /dev/stdin /etc/agp-economy.env
fi
# ---- accounts (always runs; waits for the Novenique client secret) ----
# the service reads the account service's own secret from Novenique Core's client file, so no key
# is ever sent from GitHub; the game's save files live in its own state directory.
if [ -r /etc/novenique/clients/agp.env ]; then sudo chmod 0640 /etc/novenique/clients/agp.env 2>/dev/null || true; fi
sudo tee /etc/systemd/system/agp-accounts.service >/dev/null <<UNIT
[Unit]
Description=Agent Grand Prix accounts (Novenique Core)
After=network-online.target
Wants=network-online.target
[Service]
EnvironmentFile=/etc/agent-grand-prix.env
# Novenique Core puts this game's client id and secret here when Core is installed on this server
# (core/deploy/install.sh); until then the service runs and answers { accounts: false }.
EnvironmentFile=-/etc/novenique/clients/agp.env
EnvironmentFile=-/etc/agp-session.env
# the SpacetimeDB login for presence (server/spacetime-install.sh writes it)
EnvironmentFile=-/etc/agp-spacetime.env
EnvironmentFile=-/etc/agp-economy.env
ExecStart=$NODE_DIR/bin/node $APP/server/accounts.mjs
# Core runs on this same server: talk to it directly, keep the public address for the browser
Environment=NOVENIQUE_INTERNAL_URL=http://127.0.0.1:8200
WorkingDirectory=$APP
Environment=SAVE_DIR=/var/lib/agp-accounts
Restart=always
RestartSec=5
DynamicUser=yes
StateDirectory=agp-accounts
[Install]
WantedBy=multi-user.target
UNIT

# ---- the team's long-term memory (server/memory.mjs): Teague and the drivers remember each signed-in player ----
# local only (no web address); reading chats uses ANTHROPIC_API_KEY, capped per player a day; race results need no key
sudo tee /etc/systemd/system/agp-memory.service >/dev/null <<UNIT
[Unit]
Description=Agent Grand Prix team memory (mem0)
After=network-online.target
Wants=network-online.target
[Service]
EnvironmentFile=/etc/agent-grand-prix.env
ExecStart=$NODE_DIR/bin/node $APP/server/memory.mjs
WorkingDirectory=$APP
Environment=MEMORY_DIR=/var/lib/agp-memory
Environment=MEMORY_MODULES=$MEM_DIR
Environment=HF_CACHE=/var/lib/agp-memory/models
Environment=HOME=/var/lib/agp-memory
Environment=MEM0_TELEMETRY=false
Environment=MEMORY_DAILY_CAP=8
Restart=always
RestartSec=5
DynamicUser=yes
StateDirectory=agp-memory
[Install]
WantedBy=multi-user.target
UNIT

# ---- a free AI model on this server (llama.cpp, MIT; Qwen3 1.7B, Apache 2.0): Teague chats with it when the
# paid model is off or its daily budget is spent, so a chat costs nothing; the drivers' radio chat uses it too.
# Local only, two threads, two slots (Teague and the radio each keep their own prompt cached).
LLM_DIR=/opt/agp-llm; LLAMA_TAG=b6000; LLM_MODEL=$LLM_DIR/qwen3-1.7b-q4_k_m.gguf
# a failed build or download never stops the deploy: Teague just keeps answering with the menu
build_llm() {
  [ -x "$LLM_DIR/$LLAMA_TAG/llama-server" ] && return 0
  echo 'Building llama.cpp (first time only, a few minutes)'
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -q git cmake build-essential >/dev/null
  local T; T=$(mktemp -d)
  git clone -q --depth 1 --branch "$LLAMA_TAG" https://github.com/ggml-org/llama.cpp "$T/src" || git clone -q --depth 1 https://github.com/ggml-org/llama.cpp "$T/src"
  cmake -S "$T/src" -B "$T/build" -DCMAKE_BUILD_TYPE=Release -DGGML_NATIVE=ON -DLLAMA_CURL=OFF -DBUILD_SHARED_LIBS=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_SERVER=ON >/dev/null
  cmake --build "$T/build" --target llama-server -j "$(nproc)" >/dev/null && sudo install -D -m 755 "$T/build/bin/llama-server" "$LLM_DIR/$LLAMA_TAG/llama-server"
  rm -rf "$T"
  [ -x "$LLM_DIR/$LLAMA_TAG/llama-server" ]
}
get_model() {
  [ -s "$LLM_MODEL" ] && return 0
  sudo mkdir -p "$LLM_DIR" && sudo curl -fsSL -o "$LLM_MODEL.part" https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q4_K_M.gguf && sudo mv "$LLM_MODEL.part" "$LLM_MODEL"
}
build_llm || echo 'Free AI model: llama.cpp did not build; Teague keeps the menu'
get_model || echo 'Free AI model: download failed; Teague keeps the menu'
if [ -x "$LLM_DIR/$LLAMA_TAG/llama-server" ] && [ -s "$LLM_MODEL" ]; then
  sudo tee /etc/systemd/system/agp-llm.service >/dev/null <<UNIT
[Unit]
Description=Agent Grand Prix free AI model (llama.cpp, Qwen3 1.7B)
After=network-online.target
[Service]
ExecStart=$LLM_DIR/$LLAMA_TAG/llama-server -m $LLM_MODEL --host 127.0.0.1 --port 8160 -t 2 -c 8192 -np 2 --jinja
Restart=always
RestartSec=5
DynamicUser=yes
Nice=10
MemoryMax=3G
[Install]
WantedBy=multi-user.target
UNIT
  # port 8160: 8150 is the owner screen's (server/spacetime-install.sh)
  sudo sed -i '/^LOCAL_LLM_URL=/d' /etc/agent-grand-prix.env; echo 'LOCAL_LLM_URL=http://127.0.0.1:8160' | sudo tee -a /etc/agent-grand-prix.env >/dev/null
fi

# ---- leaderboards (checks every submitted Daily by replaying it with the game's own engine) ----
sudo tee /etc/systemd/system/agp-board.service >/dev/null <<UNIT
[Unit]
Description=Agent Grand Prix leaderboards
After=network-online.target
Wants=network-online.target
[Service]
EnvironmentFile=/etc/agent-grand-prix.env
# the same client secret signs the session cookie the accounts service sets, so a board knows who you are
EnvironmentFile=-/etc/novenique/clients/agp.env
EnvironmentFile=-/etc/agp-session.env
EnvironmentFile=-/etc/agp-economy.env
ExecStart=$NODE_DIR/bin/node $APP/server/leaders.mjs
WorkingDirectory=$APP
Environment=BOARD_DIR=/var/lib/agp-board
Environment=WEEKLY_POT=10000
Restart=always
RestartSec=5
DynamicUser=yes
StateDirectory=agp-board
[Install]
WantedBy=multi-user.target
UNIT

# ---- live races (seats ten teams on one grid and times their calls; the racing runs in each browser) ----
sudo tee /etc/systemd/system/agp-live.service >/dev/null <<UNIT
[Unit]
Description=Agent Grand Prix live races
After=network-online.target
Wants=network-online.target
[Service]
EnvironmentFile=/etc/agent-grand-prix.env
EnvironmentFile=-/etc/novenique/clients/agp.env
EnvironmentFile=-/etc/agp-session.env
ExecStart=$NODE_DIR/bin/node $APP/server/live.mjs
WorkingDirectory=$APP
Restart=always
RestartSec=5
DynamicUser=yes
[Install]
WantedBy=multi-user.target
UNIT

# ---- the Command Center's data (agentgrandprix.com/command; the page itself is static files in the site) ----
# reads the other services over their local-only routes, SpacetimeDB for who is online and systemd for what runs.
# Staff sign in with their game account; the owner unlocks it once with the owner password (COMMAND_OWNER_HASH).
sudo tee /etc/systemd/system/agp-command.service >/dev/null <<UNIT
[Unit]
Description=Agent Grand Prix Command Center data
After=network-online.target agp-accounts.service
Wants=network-online.target
[Service]
EnvironmentFile=/etc/agent-grand-prix.env
EnvironmentFile=-/etc/novenique/clients/agp.env
EnvironmentFile=-/etc/agp-session.env
EnvironmentFile=-/etc/agp-spacetime.env
EnvironmentFile=-/etc/agp-economy.env
ExecStart=$NODE_DIR/bin/node $APP/server/command.mjs
WorkingDirectory=$APP
Environment=COMMAND_DIR=/var/lib/agp-command
Restart=always
RestartSec=5
DynamicUser=yes
StateDirectory=agp-command
MemoryMax=200M
[Install]
WantedBy=multi-user.target
UNIT

if sudo grep -q '^WHATSAPP_AGENT_TOKEN=.\+' /etc/agent-grand-prix.env; then
  sudo tee /etc/systemd/system/agent-grand-prix.service >/dev/null <<UNIT
[Unit]
Description=Agent Grand Prix WhatsApp agent
After=network-online.target
Wants=network-online.target
[Service]
EnvironmentFile=/etc/agent-grand-prix.env
ExecStart=$NODE_DIR/bin/node $APP/agent/whatsapp.mjs
WorkingDirectory=$APP
Restart=always
RestartSec=5
DynamicUser=yes
StateDirectory=agp
[Install]
WantedBy=multi-user.target
UNIT
fi

sudo systemctl daemon-reload
if ! sudo /usr/local/bin/caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null; then
  if [ -f /tmp/agp-site.caddy.bak ]; then sudo cp /tmp/agp-site.caddy.bak /etc/caddy/sites/agent-grand-prix.caddy; echo 'The new Agent Grand Prix site file did not validate; the previous one is back in place.'; fi
  exit 1
fi
sudo systemctl enable caddy >/dev/null
sudo systemctl is-active --quiet caddy && sudo systemctl reload caddy || sudo systemctl restart caddy
sudo systemctl enable agp-radio >/dev/null; sudo systemctl restart agp-radio
if [ -f /etc/systemd/system/agp-llm.service ]; then
  sudo systemctl enable agp-llm >/dev/null; sudo systemctl restart agp-llm
fi
if [ -f /etc/systemd/system/agent-grand-prix.service ]; then
  sudo systemctl enable agent-grand-prix >/dev/null; sudo systemctl restart agent-grand-prix
fi
sleep 3
sudo systemctl is-active caddy
sudo systemctl enable agp-accounts >/dev/null && sudo systemctl restart agp-accounts
sleep 1; curl -fsS http://127.0.0.1:8141/api/me/health && echo ' <- accounts (false until the Novenique secret is set)' || echo 'Accounts service not answering yet'
sudo systemctl enable agp-memory >/dev/null && sudo systemctl restart agp-memory
sleep 1; curl -fsS http://127.0.0.1:8144/memory/health && echo ' <- team memory (on: mem0 loaded, learns: reads chats)' || echo 'Team memory not answering yet'
sudo systemctl enable agp-board >/dev/null && sudo systemctl restart agp-board
sleep 1; curl -fsS http://127.0.0.1:8142/api/board/health && echo ' <- leaderboards' || echo 'Leaderboard service not answering yet'
sudo systemctl enable agp-live >/dev/null && sudo systemctl restart agp-live
sleep 1; curl -fsS http://127.0.0.1:8143/api/live/health && echo ' <- live races' || echo 'Live race service not answering yet'
sudo systemctl enable agp-command >/dev/null && sudo systemctl restart agp-command
sleep 1; curl -fsS http://127.0.0.1:8151/api/command/up && echo ' <- Command Center (owner: the owner password is set)' || echo 'Command Center data not answering yet'
[ -f /etc/systemd/system/agent-grand-prix.service ] && sudo systemctl is-active agent-grand-prix || echo 'WhatsApp agent: waiting for its key'
LLM_UP=0; for i in $(seq 1 20); do curl -fsS -m 3 http://127.0.0.1:8160/health 2>/dev/null | grep -q '"ok"' && { LLM_UP=1; break; }; sleep 3; done
if [ "$LLM_UP" = 1 ]; then
  # one short reply, timed: how long a driver's radio answer from the free model takes on this server
  T0=$(date +%s.%N); curl -fsS -m 60 -o /dev/null -H 'content-type: application/json' -d '{"messages":[{"role":"user","content":"In one short sentence, as a racing driver: how are the tyres? /no_think"}],"max_tokens":40,"chat_template_kwargs":{"enable_thinking":false}}' http://127.0.0.1:8160/v1/chat/completions
  echo "Free AI model answers (Teague and the drivers' radio chat at no cost); a short reply took $(awk -v a="$T0" -v b="$(date +%s.%N)" 'BEGIN { printf "%.1f", b - a }') s"
else echo "Free AI model not answering: $(systemctl is-active agp-llm 2>/dev/null)"; sudo journalctl -u agp-llm -n 5 --no-pager -o cat 2>/dev/null | cut -c1-160; fi
curl -fsS -o /dev/null http://127.0.0.1/ && echo 'Website answers on the server'
curl -fsS http://127.0.0.1:8140/api/radio/health && echo ' <- team radio (interpreter = Jev, brain = drivers AI)' || echo 'Team radio interpreter not answering yet'
