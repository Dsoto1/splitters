#!/bin/bash
# The walk through the finished kit: packs it, then tries the unzipped folder with the network off.  walk.sh <shots folder> [drill.js] [more test-kit.mjs options]
D=$(cd "$(dirname "$0")/.." && pwd)
SHOTS=$1; DRILL=${2:-$D/drill.js}; shift; shift
mkdir -p "$D/logs"
# (A Node 18 in node18/, the oldest one README.txt allows: then the kit is started with it and with this one by turns.)
OLD=(); [ -x "$D/node18/bin/node" ] && OLD=(--node18 "$D/node18/bin/node") || echo "no node18/bin/node: started with this Node alone"
export OUT=${OUT:-$D/kit} ZIP=${ZIP:-$D/b1-evening.zip}
"$D/work/pack.sh" "$DRILL" > "$D/logs/pack.log" 2>&1 || { tail -3 "$D/logs/pack.log"; exit 5; }
tail -8 "$D/logs/pack.log"
SIZE=$(stat -c %s "$ZIP"); [ "$SIZE" -le 100000000 ] || { echo "the zip has $SIZE bytes, over 100 MB: ask first"; exit 4; }
timeout -k 20 4200 "$D/work/no-network.sh" node "$D/test-kit.mjs" --zip "$ZIP" --shots "$D/shots/$SHOTS" --today "$D/dists/today" --b1 "$D/dists/b1" "${OLD[@]}" "$@"
