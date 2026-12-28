#!/bin/bash
# tools/check/pins.sh sheet.png "id[:reach:height:angle:pitch]" ... : landmarks by their number in the list, up to 16 on one sheet
cd "$(dirname "$0")/../.." || exit 1; o=$1; shift; mapfile -t A < <(node -e '
const P=JSON.parse(require("fs").readFileSync("game/data/places.json")).filter(p=>p.t==="landmark");
for(const q of process.argv.slice(1)){const [i,r=60,h=18,a=.7,p=.42]=q.split(":"),l=P[i];console.log(`p${i}|${l.x},${-l.y},${r},${h},${a},${p}`);}' "$@")
bash tools/check/shoot.sh 560 380 "${A[@]}" 2>&1 | grep -i "error\|fail"; N=(); for q in "$@"; do N+=("p${q%%:*}"); done; .venv/bin/python tools/check/sheet.py "$o" 4 380 "${N[@]}"
