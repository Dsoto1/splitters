#!/bin/bash
# Everything a person could do besides the drill, once, on Today's full build at Low.
D=$(cd "$(dirname "$0")/.." && pwd)
timeout -k 5 90 node "$D/work/look.mjs" "$D/tmp/fake" "$D/shots/look"
timeout -k 20 1500 node "$D/trace.mjs" --today "$D/dists/today" --b1 "$D/dists/b1" --looks core.dale,core.dale --do everything --gfx low --builds today --out "$D/traces/everything.json" --shots "$D/shots/trace"
