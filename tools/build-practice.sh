#!/usr/bin/env bash
# Builds the 2091 practice track as a folder that runs on any plain file host (no server behind it):
#   bash tools/build-practice.sh OUT_DIR [lagos]      (the city it opens on; Detroit when none is given)
# The page is play.html with a short head; models also go in as .js for hosts that don't serve .glb.
set -euo pipefail
cd "$(dirname "$0")/.."
D=$1; PLACE=${2:-}; mkdir -p "$D/assets/voice"
cp -r js css vendor "$D/"; cp -r assets/people assets/buildings assets/music assets/cars "$D/assets/"
# the car, boat and aircraft (without them the simple cars show)
for v in hypercar skiff swift; do if [ -f "assets/vehicles/$v/$v.glb" ]; then mkdir -p "$D/assets/vehicles/$v"; cp "assets/vehicles/$v/$v.glb" "$D/assets/vehicles/$v/"; fi; done
for f in assets/voice/*.js; do case $f in *-academy.js) ;; *) cp "$f" "$D/assets/voice/" ;; esac; done
node -e '
const fs = require("fs"), D = process.argv[1] + "/", place = process.argv[2] || "";
const title = "Agent Grand Prix: Detroit and Lagos";
for (const p of ["people/crew", "people/driver", "people/racer", "buildings/city", "vehicles/hypercar/hypercar", "vehicles/skiff/skiff", "vehicles/swift/swift"].filter((p) => fs.existsSync(`${D}assets/${p}.glb`))) {
  fs.writeFileSync(`${D}assets/${p}.glb.js`, `export default "${fs.readFileSync(`assets/${p}.glb`).toString("base64")}";\n`);
  fs.rmSync(`${D}assets/${p}.glb`);
}
const s = fs.readFileSync("play.html", "utf8"), head = s.slice(0, s.indexOf("<body")), body = s.slice(s.indexOf("<body"));
const keep = (re) => (head.match(re) || []).join("\n");
const out = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="claude:viewport-fit-sides" content="cover">
<title>${title}</title>
<meta name="claude:search" content="A playable 3D racing game in Detroit and Lagos: 20 drivers race boats on the water, then aircraft, then cars on a raised road with a jump and an upside-down stretch. Pick the city, the kind of race (all three, or boats, aircraft or cars alone) and the length. You run a team of two drivers and talk to them on the radio.">
<meta name="description" content="A practice build: laps on the water, in the air and on the road in Detroit and Lagos, 20 drivers, two drivers on your radio.">
<script>window.AGP_PRACTICE = ${place ? JSON.stringify(place) : true};</script>
${keep(/<link rel="(?:preconnect|stylesheet)"[^>]*>/g)}
${keep(/<style[\s\S]*?<\/style>/g)}
${keep(/<script type="importmap">[\s\S]*?<\/script>/g)}
</head>\n${body}`;
fs.writeFileSync(D + "index.html", out.replace(/(href|src)="\/(?!\/)/g, "$1=\"").replace(/"\/vendor/g, "\"./vendor")
  .replace("Fuelling the cars", "Charging the batteries"));
' "$D" "$PLACE"
