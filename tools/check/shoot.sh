#!/bin/bash
# tools/check/shoot.sh W H "name|see args" ... : up to eight pictures at once, four browsers side by side, into out/lm/
# the see args are x,z,reach,height,angle,pitch,'day|sunset|night',closeness   (see tools/pre.js), or any script that ends in a picture
cd "$(dirname "$0")/../.." || exit 1; mkdir -p out/lm; W=$1; H=$2; shift 2; i=0; declare -a J; for a in "$@"; do k=$((i%4)); nm="${a%%|*}"; js="${a#*|}"; [[ "$js" == *"("* ]] || js="see($js)"; J[$k]="${J[$k]:+${J[$k]},}\"$nm\":\"await $js\""; i=$((i+1)); done
for k in 0 1 2 3; do [ -n "${J[$k]}" ] && (timeout 80 node tools/shots.js out/lm "{${J[$k]}}" $W $H ${M:-} 2>&1 | grep -v "^\[.*Done") & done; wait
