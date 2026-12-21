#!/bin/bash
# AS-B5 matched run, one command (lane B perf). On lane A's fixture (proto/as-span, map art01_study, courtyards jc dc jw dw),
# lane A's host settings (art-baseline's own: ?test=1&seed=1&god=1&offline=art01_study&gamemode=core.tdm&bots=1&seats=N),
# 960x540, the same stops every time. Low and High; solo; two seats in both orders ("ab": seat 1 faces the stop, seat 2
# the other way; "ba": the stops turned 180 degrees, so seat 2 faces the stop). 2 repeats, pictures from the first.
#   Usage: run-as-b5.sh <fixture checkout, built: pnpm build> <out dir> [qualities] [courtyards] [configs]
#   e.g.   run-as-b5.sh ~/wt-asspan out "low high" "jc dc jw dw" "1v 2v-ab 2v-ba"
# Then compare two outs: node tools/perf/art-baseline.mjs --diff out-before/jc-high-1v.json out-after/jc-high-1v.json
# Software rendering (SwiftShader) here: bytes, counts, programs carry over; frame times compare runs on one machine only.
set -u
FIX=$1; OUT=$2; QS=${3:-"low high"}; CS=${4:-"jc dc jw dw"}; CF=${5:-"1v 2v-ab 2v-ba"}
HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$OUT"
cd "$FIX"
for q in $QS; do for cf in $CF; do for c in $CS; do
  v=${cf%%v*}; ord=${cf#*-}; [ "$cf" = 1v ] && ord=ab
  tag=$c-$q-$cf
  [ -s "$OUT/$tag.json" ] && { echo "skip $tag"; continue; }
  echo "== $tag $(date -u +%H:%M)"
  timeout 2400 node tools/perf/art-baseline.mjs --map art01_study --quality $q --views $v --repeats 2 \
    --path "$HERE/paths/path-$c-$ord.json" --shots "$OUT/shots-$tag" --out "$OUT/$tag.json" --port 4352 > "$OUT/$tag.log" 2>&1
  echo "exit $?"
done; done; done
echo AS-B5-DONE
