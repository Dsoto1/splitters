#!/bin/bash
# Every walk between the places with the small, the usual and the large body, four processes at a time (about a minute for 21 places):
#   walkall.sh <tree> <map.json> <places.json> <folder for the results>      (GAITS=crouch for crouched walks: walk.mts)
export HERE=$(cd "$(dirname "$0")" && pwd) TREE=$1 MAP=$2 PLACES=$3 OUT=$4
mkdir -p "$OUT"
for z in large standard small; do for i in 0 1 2 3; do echo "$z $i"; done; done |
  xargs -P 4 -L 1 bash -c 'SHARD=$1/4 node --experimental-transform-types --no-warnings "$HERE/walk.mts" "$TREE" "$MAP" "$PLACES" $0 > "$OUT/$0-$1.txt" 2>&1'
for z in small standard large; do
  awk -v z=$z '/ walks, /{n+=$2; a+=$4; s++} END{print z ": " n " walks, " a " arrive (" s " of 4 parts finished)"}' "$OUT/$z"-[0-3].txt
  grep -hv " walks, " "$OUT/$z"-[0-3].txt | sort
done
