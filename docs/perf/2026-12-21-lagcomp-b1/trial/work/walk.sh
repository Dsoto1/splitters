#!/bin/bash
# The walk through the finished kit: packs it, then tries the unzipped folder with the network off.  walk.sh <shots folder> [drill.js] [more test-kit.mjs options]
D=$(cd "$(dirname "$0")/.." && pwd)
[ -f "$D/work/not-ready" ] && { echo "the kit is being changed: back into the queue"; exit 3; }
SHOTS=$1; DRILL=${2:-$D/drill/drill.js}; shift; shift
export OUT=${OUT:-$D/kit} ZIP=${ZIP:-$D/b1-evening.zip}
"$D/work/pack.sh" "$DRILL" > "$D/logs/pack.log" 2>&1 || { tail -3 "$D/logs/pack.log"; exit 5; }
tail -8 "$D/logs/pack.log"
SIZE=$(stat -c %s "$ZIP"); [ "$SIZE" -le 100000000 ] || { echo "the zip has $SIZE bytes, over 100 MB: ask first"; exit 4; }
timeout -k 20 4200 "$D/work/no-network.sh" node "$D/test-kit.mjs" --zip "$ZIP" --shots "$D/shots/$SHOTS" --today "$D/dists/today" --b1 "$D/dists/b1" --node18 "$D/node18/bin/node" "$@"
