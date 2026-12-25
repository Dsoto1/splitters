#!/bin/bash
# indoor-table.sh <checkout> <folder> [map.json]: the gym's lines and this folder's twelve indoor lists, in their order and
# with their seeds, on the checkout's map (or another one): the maps after each list go into the folder, and it prints counts and content number of each.
# For the landing's numbers when something before them has changed. It writes nothing in the checkout. One to two minutes.
set -eo pipefail
T=$(cd "${1:?a checkout}" && pwd); mkdir -p "${2:?a folder}"; OUT=$(cd "$2" && pwd); IN=$(realpath "${3:-$T/maps/st_johns.json}"); HERE=$(cd "$(dirname "$0")/.." && pwd)
RUN="node --experimental-transform-types --no-warnings"; cd "$T"; cp "$IN" "$OUT/before.json"; now=$OUT/before.json; all=$now
for x in 137:gym-lines 221:washroom-wexcombe 222:washroom-aldergrove 223:washroom-pryce 224:washroom-brennock 225:washroom-wexcombe-lamps \
  211:inside-pryce-ravelstone 212:inside-gym 213:inside-brennock 214:inside-wexcombe 215:inside-lantern-hall 216:inside-wexcombe-arch 217:inside-gym-office; do
  IFS=: read -r seed list <<< "$x"; to=$OUT/$seed-$list.json
  SEED=$seed $RUN tools/maps/apply-steps.ts "$now" "$to" "$HERE/steps-$list.json" > "$OUT/$seed.log" 2>&1 || { echo "STOPPED in steps-$list.json:"; tail -4 "$OUT/$seed.log"; exit 1; }
  now=$to; all="$all $to"
done
# (The team's counts.ts counts with the pieces of the checkout it lies in; here with those of the one named.)
sed "s|new URL('../../../', import.meta.url).href|'file://$T/'|" "$HERE/../../coordination/2026-12-24-stj-team/counts.ts" > "$OUT/counts.ts"
$RUN "$OUT/counts.ts" $all
