#!/bin/bash
# Everything a handover is checked for that needs no browser, in one go (a minute with nothing else running):
#   check.sh <branch or sha> <folder> [--places <places.json>] [steps.json, its path in the repository] …
# A checkout of its own with that branch's pieces, the common copy made there, the lists on top; then side by side (JOBS, 3): counts and
# limits, the model files (kinds.ts), no new piece of the two old packs (old-packs.mts), the 96 partitions (93 with Harlan Pryce's wide offices), all ways against the common copy, the map check,
# the bots' traps, the floors indoors without a way for the bots (closed.mts; one more than on the common copy is a fault), and with a places
# file (walks.ts) walks of a small, a usual and a large body and bodies let loose in its box. BUILDINGS="gym pool" (names out of
# buildings.mts, all, or touched: those where the lists change anything, touched.mts) lets bodies of each size loose in those buildings too, half a minute each,
# and names the gaps a body could be held fast in that today's map hasn't (narrow.mts). ALONE="<seed>:<steps.json> …" checks those
# lists straight on today's map instead, for what lands before the rest: its ways are then compared with today's. FINISHED="<before.json> <after.json>"
# checks a map that is made already (a landing's own script made it) against the one it follows; today's is then main's. The scripts are this folder's,
# not the branch's. Prints a page, what was checked and what failed first; the details stay in the folder. Ends with 1 if a check failed, or if
# the lists gave no map. Draws and pictures: draws.sh.
{ # (read whole before it starts: the file may change while it runs)
set -e
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../../.." && pwd); NAME=$(basename "$HERE")
WHAT=$1 OUT=$2; shift 2; PLACES=; [ "$1" = --places ] && { PLACES=$(realpath "$2"); shift 2; }
[ -z "$FINISHED" ] || FINISHED=$(realpath $FINISHED | tr '\n' ' ')
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); T=$OUT/tree
SHA=$(git -C "$REPO" rev-parse --verify "$WHAT^{commit}")
if [ -d "$T" ]; then git -C "$T" checkout -q --force --detach "$SHA"; else git -C "$REPO" worktree add --detach "$T" "$SHA" > /dev/null 2>&1; fi
# (Used before: that run's own files go first, so nothing of it is read again.)
rm -f "$OUT"/maps/[0-5]-*.json "$OUT"/ways/*.ways.json "$OUT"/{stages,counts,kinds,old-packs,pairs,ways,map-check,traps,headroom,closed,touched,narrow}.txt "$OUT"/{walks,loose}-*.txt "$OUT"/*.failed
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
mkdir -p "$OUT/maps"
if [ -z "$FINISHED" ]; then
  # The common copy, kept for as long as nothing it is made from has changed (the lists base.sh names under docs/verify too).
  KEEP=$(dirname "$OUT")/common-$(git rev-parse HEAD:packages/shared/src HEAD:maps HEAD:docs/map-briefs/st_johns HEAD:docs/coordination/2026-12-24-stj-team \
    $(grep -oE 'docs/verify/[^ "]+\.json' docs/coordination/2026-12-24-stj-team/base.sh | sort -u | sed 's/^/HEAD:/') | sha256sum | cut -c1-12)
  mkdir -p "$KEEP"; cp "$KEEP"/*.json "$OUT/maps/" 2>/dev/null || true
  $R "$V/stages.ts" "$OUT/maps" "$@" > "$OUT/stages.txt" 2>&1 || { tail -4 "$OUT/stages.txt"; exit 1; }
  cp "$OUT"/maps/[0-4]-*.json "$KEEP/"
fi
A=$OUT/maps/4-base.json
if [ -n "$FINISHED" ]; then
  A=$OUT/maps/1-before.json; B=$OUT/maps/2-after.json; read -r FROM TO <<< "$FINISHED"; ON="$(basename "$TO") against $(basename "$FROM")"
  cp "$FROM" "$A"; cp "$TO" "$B"; git -C "$REPO" show origin/main:maps/st_johns.json > "$OUT/maps/0-today.json"
elif [ -n "$ALONE" ]; then
  A=$OUT/maps/0-today.json; B=$OUT/maps/1-alone.json; ON="today's map with $ALONE"; cp "$A" "$B.tmp"
  for x in $ALONE; do SEED=${x%%:*} $R tools/maps/apply-steps.ts "$B.tmp" "$B.tmp" "${x#*:}" > "$OUT/alone.txt" 2>&1 || { echo "$x"; tail -4 "$OUT/alone.txt"; exit 1; }; done
  mv "$B.tmp" "$B"
elif [ $# -gt 0 ]; then
  B=$OUT/maps/5-yours.json; ON="the common copy with $*"
  [ -f "$B" ] || { echo "STOPPED: the lists ($*) gave no 5-yours.json, so nothing was checked"; exit 1; }
else B=$A; ON="the common copy itself, no list of yours"; fi
AB=$A; [ "$A" = "$B" ] || AB="$A $B"
mkdir -p "$OUT/buildings"; $R "$V/buildings.mts" "$B" "$OUT/buildings" > "$OUT/buildings.txt" 2>&1 || { tail -4 "$OUT/buildings.txt"; exit 1; }
if [ -n "$BUILDINGS" ]; then
  [ "$BUILDINGS" = all ] && BUILDINGS=$(sed -n 's/^\([a-z0-9-]*\): home.*/\1/p' "$OUT/buildings.txt")
  if [ "$BUILDINGS" = touched ]; then
    $R "$V/touched.mts" "$A" "$B" "$OUT/buildings" > "$OUT/touched.txt" 2>&1 || { tail -4 "$OUT/touched.txt"; exit 1; }
    BUILDINGS=$(sed -n 's/^touched: //p' "$OUT/touched.txt")
  fi
  for n in $BUILDINGS; do [ -f "$OUT/buildings/$n.json" ] || { echo "STOPPED: buildings.mts knows no building $n"; exit 1; }; done
fi
export OUT V A B AB PLACES R T HERE
SERVER="cd packages/server && node node_modules/tsx/dist/cli.mjs src/tools"
{ # the long ones first
  # (A places file of rooms.mts has no box: its buildings are looked at with BUILDINGS.)
  [ -z "$PLACES" ] || ! grep -q '"box"' "$PLACES" || for z in large small; do echo "loose-$z|$R $V/walks.ts $B $PLACES $z loose"; done
  for n in $BUILDINGS; do for z in large standard small; do echo "loose-$z-$n|$R $V/walks.ts $B $OUT/buildings/$n.json $z loose"; done; done
  [ -z "$BUILDINGS" ] || echo "narrow|$R $V/narrow.mts $B $OUT/buildings $OUT/maps/0-today.json"
  echo "ways|$R $V/ways.ts $OUT/ways $AB$([ "$A" = "$B" ] || echo " && $R $V/ways.ts compare $OUT/ways/$(basename "$A" .json).ways.json $OUT/ways/$(basename "$B" .json).ways.json")"
  echo "closed|$R $V/closed.mts $B $OUT/buildings $OUT/maps/0-today.json$([ "$A" = "$B" ] || echo " $A")"
  echo "traps|bash $HERE/traps.sh $B"
  echo "map-check|$SERVER/validate-map.ts $B"
  [ -z "$PLACES" ] || for z in large standard small; do echo "walks-$z|$R $V/walks.ts $B $PLACES $z"; done
  [ -z "$PLACES" ] || echo "headroom|$R $V/headroom.mts $T $B $PLACES"
  echo "pairs|$R $V/pairs.ts --list $OUT/maps/0-today.json docs/map-briefs/st_johns/draft-single-walls.json $B"
  echo "old-packs|$R $V/old-packs.mts $OUT/maps/0-today.json $B"
  echo "counts|$R $V/weigh.ts counts $AB"
  echo "kinds|$R $V/kinds.ts $AB"
} > "$OUT/jobs"
tr '\n' '\0' < "$OUT/jobs" | xargs -0 -P "${JOBS:-3}" -I{} bash -c 'j="$1"; n=${j%%|*}; (eval "${j#*|}") > "$OUT/$n.txt" 2>&1 || touch "$OUT/$n.failed"' _ {}
FAILED=$(cd "$OUT"; ls *.failed 2>/dev/null | sed 's/.failed//' | tr '\n' ' ')
NAME5=$(basename "$B")
echo "== $WHAT, commit $SHA, $(date -u +%H:%M) UTC: $ON"
echo "== content $(awk -F' \\| ' -v f="$NAME5" '$1 == f { print $2; exit }' "$OUT/counts.txt"); partitions $(sed -n "s/^$NAME5: \([0-9]* of [0-9]*\) pairs stand.*/\1/p" "$OUT/pairs.txt"); ${FAILED:+FAILED: }${FAILED:-nothing failed}"
[ -n "$PLACES" ] || echo "== no places file: no body walked and no headroom was measured"
for n in touched counts kinds old-packs pairs ways map-check traps headroom walks-small walks-standard walks-large loose-small loose-large; do [ -f "$OUT/$n.txt" ] && { echo "-- $n$([ -f "$OUT/$n.failed" ] && echo ': FAILED')"; head -10 "$OUT/$n.txt" | cut -c1-330; }; done
echo "-- closed$([ -f "$OUT/closed.failed" ] && echo ': FAILED')"; grep -h "a player gets in\|without a way for the bots\|Error" "$OUT/closed.txt" | cut -c1-260
[ -z "$BUILDINGS" ] || { echo "-- narrow$([ -f "$OUT/narrow.failed" ] && echo ': FAILED')"; grep "could hold\|^NEW\|Error" "$OUT/narrow.txt" | cut -c1-260; }
for n in $BUILDINGS; do for z in small standard large; do echo "-- loose-$z-$n$([ -f "$OUT/loose-$z-$n.failed" ] && echo ': FAILED')"; grep -h "loose:\|caught at\|shut in at\|send a player\|nobody" "$OUT/loose-$z-$n.txt" | cut -c1-260; done; done
[ -z "$FAILED" ]
exit
}
