#!/bin/bash
# Draws, triangles and materials from fixed places on Low at a phone's size (844 x 390), one finished client with each map
# put in it (docs/map-briefs/st_johns/scripts/dist-swap.py on claude/cool-allen-ckicpb), one browser after the other:
#   draws.sh <dist-swap.py> <built client> <out folder> <name>=<map.json> …      VIEWS=<views.json> for other places,
# NOGUN=0 with the player's weapon in the picture (its draws then count too)
HERE=$(cd "$(dirname "$0")" && pwd); cd "$HERE/../../.."
SWAP=$1 B=$(cd "$2" && pwd) O=$3; shift 3; mkdir -p "$O"
for q in "$@"; do n=${q%%=*}
  [ -d "$O/dist-$n" ] || python3 "$SWAP" "$B" "$O/dist-$n" "${q#*=}" || exit 1
  CHROMIUM=${CHROMIUM:-/opt/pw-browsers/chromium} PERF_PORT=${PORT:-4371} PERF_STILL=1 PERF_NOGUN=${NOGUN:-1} PERF_STILL_EXTRA="$(cat "${VIEWS:-$HERE/views.json}")" PERF_SIZE=844x390 PERF_GRAPHICS=${GRAPHICS:-low} PERF_DIST=$O/dist-$n PERF_SHOTS=$O/$n \
    timeout 1500 node tools/perf/client-perf.mjs st_johns > "$O/$n.log" 2>&1; echo "$n: exit $? $(date -u +%T)"
done
