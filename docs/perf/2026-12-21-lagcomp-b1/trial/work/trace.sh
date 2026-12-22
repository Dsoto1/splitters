#!/bin/bash
# What the drill's own page asks for, in both builds at every graphics level, to traces/drill.json: 17 minutes in software drawing, most of it High.  trace.sh [more trace.mjs options]
D=$(cd "$(dirname "$0")/.." && pwd)
[ -d "$D/dists/today" ] && [ -d "$D/dists/b1" ] || { echo "both builds first: work/build-one.sh"; exit 3; }
mkdir -p "$D/traces"
timeout -k 20 3600 node "$D/trace.mjs" --today "$D/dists/today" --b1 "$D/dists/b1" --looks core.dale,core.dale --do drill --out "$D/traces/drill.json" "$@"
