#!/bin/bash
# phone.sh <built client> <port> <out folder> <name>=<map.json> …: draws and triangles of the 34 views on Low at a phone's size (844 x 390), one finished client with each map in it
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(git -C "$HERE" rev-parse --show-toplevel); B=$1; P=$2; O=$3; shift 3; mkdir -p "$O"; cd "$REPO"
for q in "$@"; do n=${q%%=*}; m=${q#*=}; [ -d "$B-$n" ] || python3 "$HERE/dist-swap.py" "$B" "$B-$n" "$m"
  CHROMIUM=${CHROMIUM:-/opt/pw-browsers/chromium} PERF_PORT=$P PERF_STILL=1 PERF_STILL_EXTRA="$(cat "$HERE/views-phone.json")" PERF_SIZE=844x390 PERF_GRAPHICS=low PERF_DIST=$B-$n PERF_SHOTS=$O/$n timeout 2400 node tools/perf/client-perf.mjs st_johns > "$O/$n.log" 2>&1; echo "$n exit $? $(date -u +%T)"; done
python3 "$HERE/phone-table.py" "$O" $(for q in "$@"; do echo "${q%%=*}"; done)
