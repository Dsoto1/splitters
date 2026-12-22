#!/bin/bash
# The kit from nothing, in this order. REPO: another clean checkout of the repo with its packages installed; the builds are made in it.
#   1. work/build-one.sh 3dcd041de75873126aa267b4d29577fa6709f719 today     both full builds, to dists/ (4 minutes and 1.3 GB each)
#      work/build-one.sh b29237fb81eadd9e32e1bd57ddf7d48e794db78a b1
#   2. work/trace.sh                                                        what the drill's page asks for, to traces/drill.json
#   3. work/everything.sh (this one, no drill)                              what a person could do besides, once, on Today at Low, to traces/everything.json: 7 minutes
#   4. work/walk.sh <name>                                                  packs kit/ and b1-evening.zip (work/pack.sh), then unzips and plays it; pictures in shots/<name>/
# Without a match, after a pack: work/page-check.mjs (the start page), work/server-check.mjs <a kit folder> (the start script).
D=$(cd "$(dirname "$0")/.." && pwd)
[ -d "$D/dists/today" ] || { echo "the builds first: work/build-one.sh"; exit 3; }
mkdir -p "$D/traces"
timeout -k 20 1500 node "$D/trace.mjs" --today "$D/dists/today" --b1 "$D/dists/b1" --looks core.dale,core.dale --do everything --gfx low --builds today --out "$D/traces/everything.json" "$@"
