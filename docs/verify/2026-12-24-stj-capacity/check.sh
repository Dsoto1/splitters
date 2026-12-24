#!/bin/bash
# Everything a handover is checked for that needs no browser, in one go (a minute with nothing else running):
#   check.sh <branch or sha> <folder> [--places <places.json>] [steps.json, its path in the repository] …
# A checkout of its own with that branch's pieces, the common copy made there, the lists on top; then side by side (JOBS, 3): counts and
# limits, the model files (kinds.ts), the 96 partitions (93 with Harlan Pryce's wide offices), all ways against the common copy, the map check, the bots' traps, and with a
# places file (walks.ts) walks of a small, a usual and a large body and bodies let loose in its box. The scripts are this folder's, not
# the branch's. Prints a page, what was checked and what failed first; the details stay in the folder. Ends with 1 if a check failed, or if
# the lists gave no map. Draws and pictures: draws.sh.
{ # (read whole before it starts: the file may change while it runs)
set -e
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../../.." && pwd); NAME=$(basename "$HERE")
WHAT=$1 OUT=$2; shift 2; PLACES=; [ "$1" = --places ] && { PLACES=$(realpath "$2"); shift 2; }
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); T=$OUT/tree
SHA=$(git -C "$REPO" rev-parse --verify "$WHAT^{commit}")
if [ -d "$T" ]; then git -C "$T" checkout -q --force --detach "$SHA"; else git -C "$REPO" worktree add --detach "$T" "$SHA" > /dev/null 2>&1; fi
# (Used before: that run's own files go first, so nothing of it is read again.)
rm -f "$OUT"/maps/[0-5]-*.json "$OUT"/ways/*.ways.json "$OUT"/{stages,counts,kinds,pairs,ways,map-check,traps,headroom}.txt "$OUT"/{walks,loose}-*.txt "$OUT"/*.failed
# The installed packages, shared by links (never install or delete through them).
[ -e "$T/node_modules" ] || ln -s "$REPO/node_modules" "$T/node_modules"
for p in shared host client server; do
  [ -d "$REPO/packages/$p/node_modules" ] || continue
  mkdir -p "$T/packages/$p/node_modules/@tiletrigger"
  for e in $(ls -A "$REPO/packages/$p/node_modules"); do [ "$e" = @tiletrigger ] || [ -e "$T/packages/$p/node_modules/$e" ] || ln -s "$REPO/packages/$p/node_modules/$e" "$T/packages/$p/node_modules/$e"; done
  for q in $(ls -A "$REPO/packages/$p/node_modules/@tiletrigger" 2>/dev/null); do [ -e "$T/packages/$p/node_modules/@tiletrigger/$q" ] || ln -s "$T/packages/$q" "$T/packages/$p/node_modules/@tiletrigger/$q"; done
done
V=$T/docs/verify/$NAME; mkdir -p "$V" "$OUT/ways"; cp "$HERE"/*.ts "$HERE"/*.mts "$V/"
cd "$T"; R="node --expose-gc --experimental-transform-types --no-warnings"
# The common copy, kept for as long as nothing it is made from has changed.
KEEP=$(dirname "$OUT")/common-$(git rev-parse HEAD:packages/shared/src HEAD:maps HEAD:docs/map-briefs/st_johns HEAD:docs/coordination/2026-12-24-stj-team | sha256sum | cut -c1-12)
mkdir -p "$OUT/maps" "$KEEP"; cp "$KEEP"/*.json "$OUT/maps/" 2>/dev/null || true
$R "$V/stages.ts" "$OUT/maps" "$@" > "$OUT/stages.txt" 2>&1 || { tail -4 "$OUT/stages.txt"; exit 1; }
cp "$OUT"/maps/[0-4]-*.json "$KEEP/"
A=$OUT/maps/4-base.json
if [ $# -gt 0 ]; then
  B=$OUT/maps/5-yours.json; ON="the common copy with $*"
  [ -f "$B" ] || { echo "STOPPED: the lists ($*) gave no 5-yours.json, so nothing was checked"; exit 1; }
else B=$A; ON="the common copy itself, no list of yours"; fi
AB=$A; [ "$A" = "$B" ] || AB="$A $B"
export OUT V A B AB PLACES R T
SERVER="cd packages/server && node node_modules/tsx/dist/cli.mjs src/tools"
{ # the long ones first
  [ -z "$PLACES" ] || for z in large small; do echo "loose-$z|$R $V/walks.ts $B $PLACES $z loose"; done
  echo "ways|$R $V/ways.ts $OUT/ways $AB$([ "$A" = "$B" ] || echo " && $R $V/ways.ts compare $OUT/ways/4-base.ways.json $OUT/ways/5-yours.ways.json")"
  echo "traps|$SERVER/nav-audit.ts $B | grep -v '^$' | tee /dev/stderr | tail -1 | grep -q ': 0 traps, 0 errors\|^1 maps: 0 traps, 0 errors'"
  echo "map-check|$SERVER/validate-map.ts $B"
  [ -z "$PLACES" ] || for z in large standard small; do echo "walks-$z|$R $V/walks.ts $B $PLACES $z"; done
  [ -z "$PLACES" ] || echo "headroom|$R $V/headroom.mts $T $B $PLACES"
  echo "pairs|$R $V/pairs.ts --list $OUT/maps/0-today.json docs/map-briefs/st_johns/draft-single-walls.json $B"
  echo "counts|$R $V/weigh.ts counts $AB"
  echo "kinds|$R $V/kinds.ts $AB"
} > "$OUT/jobs"
tr '\n' '\0' < "$OUT/jobs" | xargs -0 -P "${JOBS:-3}" -I{} bash -c 'j="$1"; n=${j%%|*}; (eval "${j#*|}") > "$OUT/$n.txt" 2>&1 || touch "$OUT/$n.failed"' _ {}
FAILED=$(cd "$OUT"; ls *.failed 2>/dev/null | sed 's/.failed//' | tr '\n' ' ')
NAME5=$(basename "$B")
echo "== $WHAT, commit $SHA, $(date -u +%H:%M) UTC: $ON"
echo "== content $(awk -F' \\| ' -v f="$NAME5" '$1 == f { print $2; exit }' "$OUT/counts.txt"); partitions $(sed -n "s/^$NAME5: \([0-9]* of [0-9]*\) pairs stand.*/\1/p" "$OUT/pairs.txt"); ${FAILED:+FAILED: }${FAILED:-nothing failed}"
[ -n "$PLACES" ] || echo "== no places file: no body walked and no headroom was measured"
for n in counts kinds pairs ways map-check traps headroom walks-small walks-standard walks-large loose-small loose-large; do [ -f "$OUT/$n.txt" ] && { echo "-- $n$([ -f "$OUT/$n.failed" ] && echo ': FAILED')"; head -10 "$OUT/$n.txt" | cut -c1-330; }; done
[ -z "$FAILED" ]
exit
}
