#!/bin/bash
# The trace of both builds, once both are there (exit 3: B1's build hasn't had its turn yet).  trace.sh <looks> <out> [more trace.mjs options]
# (The looks were settled while this waited for its turn, so they are written here: the game's own default for both.)
D=$(cd "$(dirname "$0")/.." && pwd)
[ -d "$D/dists/today" ] && [ -d "$D/dists/b1" ] || { echo "not both builds yet"; exit 3; }
OUT=$2; shift 2
mkdir -p "$D/shots/trace"
timeout -k 20 3600 node "$D/trace.mjs" --today "$D/dists/today" --b1 "$D/dists/b1" --looks core.dale,core.dale --weapons core.smg,core.shotgun --out "$OUT" --shots "$D/shots/trace" "$@"
