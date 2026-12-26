#!/usr/bin/env bash
# Builds the 2091 practice track as a folder that runs on any plain file host (no server behind it):
#   bash tools/build-practice.sh OUT_DIR
# The page is index.html with a short head; models also go in as .js for hosts that don't serve .glb.
set -euo pipefail
cd "$(dirname "$0")/.."
D=$1; mkdir -p "$D/assets/voice"
cp -r js css vendor "$D/"; cp -r assets/people assets/buildings assets/music "$D/assets/"
# the relay's car, boat and aircraft (kept out of the public repository; without them the simple cars show)
for v in hypercar skiff swift; do if [ -f "assets/vehicles/$v/$v.glb" ]; then mkdir -p "$D/assets/vehicles/$v"; cp "assets/vehicles/$v/$v.glb" "$D/assets/vehicles/$v/"; fi; done
for f in assets/voice/*.js; do case $f in *-academy.js) ;; *) cp "$f" "$D/assets/voice/" ;; esac; done
node -e '
const fs = require("fs"), D = process.argv[1] + "/";
for (const p of ["people/crew", "people/driver", "buildings/city", "vehicles/hypercar/hypercar", "vehicles/skiff/skiff", "vehicles/swift/swift"].filter((p) => fs.existsSync(`${D}assets/${p}.glb`))) {
  fs.writeFileSync(`${D}assets/${p}.glb.js`, `export default "${fs.readFileSync(`assets/${p}.glb`).toString("base64")}";\n`);
  fs.rmSync(`${D}assets/${p}.glb`);
}
const s = fs.readFileSync("index.html", "utf8"), head = s.slice(0, s.indexOf("<body")), body = s.slice(s.indexOf("<body"));
const keep = (re) => (head.match(re) || []).join("\n");
const out = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="claude:viewport-fit-sides" content="cover">
<title>2091 Practice Track</title>
<meta name="description" content="A practice build: one lap over water, road and air in Detroit, 2091, 20 drivers, two drivers on your radio.">
<script>window.AGP_PRACTICE = true;</script>
${keep(/<link rel="(?:preconnect|stylesheet)"[^>]*>/g)}
${keep(/<style[\s\S]*?<\/style>/g)}
${keep(/<script type="importmap">[\s\S]*?<\/script>/g)}
</head>\n${body}`;
fs.writeFileSync(D + "index.html", out.replace(/(href|src)="\/(?!\/)/g, "$1=\"").replace(/"\/vendor/g, "\"./vendor")
  .replace("Fuelling the cars", "Charging the batteries"));
' "$D"
