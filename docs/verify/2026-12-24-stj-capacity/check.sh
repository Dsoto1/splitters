#!/bin/bash
# Everything a handover is checked for that needs no browser, in one go (a minute with nothing else running):
#   check.sh <branch or sha> <folder> [--places <places.json>] [steps.json, its path in the repository] …
# A checkout of its own with that branch's pieces, the common copy made there, the lists on top; then side by side (JOBS, 3): counts and
# limits, the model files (kinds.ts), the 96 partitions, all ways against the common copy, the map check, the bots' traps, and with a
# places file (walks.ts) walks of a small, a usual and a large body and bodies let loose in its box. The scripts are this folder's, not
# the branch's. Prints a page and what failed; the details stay in the folder. Draws and pictures: draws.sh.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../../.." && pwd); NAME=$(basename "$HERE")
WHAT=$1 OUT=$2; shift 2; PLACES=; [ "$1" = --places ] && { PLACES=$(realpath "$2"); shift 2; }
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); T=$OUT/tree
SHA=$(git -C "$REPO" rev-parse --verify "$WHAT^{commit}")
if [ -d "$T" ]; then git -C "$T" checkout -q --force --detach "$SHA"; else git -C "$REPO" worktree add --detach "$T" "$SHA" > /dev/null 2>&1; fi
# (Used before: that run's own files go first, so nothing of it is read again.)
rm -f "$OUT"/maps/[0-5]-*.json "$OUT"/ways/*.ways.json "$OUT"/{stages,counts,kinds,pairs,ways,map-check,traps}.txt "$OUT"/{walks,loose}-*.txt "$OUT"/*.failed
# The installed packages, shared by links (never install or delete through them).
[ -e "$T/node_modules" ] || ln -s "$REPO/node_modules" "$T/node_modules"
for p in shared host client server; do
  [ -d "$REPO/packages/$p/node_modules" ] || continue
  mkdir -p "$T/packages/$p/node_modules/@tiletrigger"
  for e in $(ls -A "$REPO/packages/$p/node_modules"); do [ "$e" = @tiletrigger ] || [ -e "$T/packages/$p/node_modules/$e" ] || ln -s "$REPO/packages/$p/node_modules/$e" "$T/packages/$p/node_modules/$e"; done
  for q in $(ls -A "$REPO/packages/$p/node_modules/@tiletrigger" 2>/dev/null); do [ -e "$T/packages/$p/node_modules/@tiletrigger/$q" ] || ln -s "$T/packages/$q" "$T/packages/$p/node_modules/@tiletrigger/$q"; done
done
V=$T/docs/verify/$NAME; mkdir -p "$V" "$OUT/ways"; cp "$HERE"/*.ts "$V/"
cd "$T"; R="node --expose-gc --experimental-transform-types --no-warnings"
# The common copy, kept for as long as nothing it is made from has changed.
KEEP=$(dirname "$OUT")/common-$(git rev-parse HEAD:packages/shared/src HEAD:maps HEAD:docs/map-briefs/st_johns HEAD:docs/coordination/2026-12-24-stj-team | sha256sum | cut -c1-12)
mkdir -p "$OUT/maps" "$KEEP"; cp "$KEEP"/*.json "$OUT/maps/" 2>/dev/null || true
$R "$V/stages.ts" "$OUT/maps" "$@" > "$OUT/stages.txt" 2>&1 || { tail -4 "$OUT/stages.txt"; exit 1; }
cp "$OUT"/maps/[0-4]-*.json "$KEEP/"
A=$OUT/maps/4-base.json B=$OUT/maps/5-yours.json; [ -f "$B" ] || B=$A
export OUT V A B PLACES R T
SERVER="cd packages/server && node node_modules/tsx/dist/cli.mjs src/tools"
{ # the long ones first
  [ -z "$PLACES" ] || for z in large small; do echo "loose-$z|$R $V/walks.ts $B $PLACES $z loose"; done
  echo "ways|$R $V/ways.ts $OUT/ways $A $B && $R $V/ways.ts compare $OUT/ways/4-base.ways.json $OUT/ways/$(basename "$B" .json).ways.json"
  echo "traps|$SERVER/nav-audit.ts $B | grep -v '^$' | tee /dev/stderr | tail -1 | grep -q ': 0 traps, 0 errors\|^1 maps: 0 traps, 0 errors'"
  echo "map-check|$SERVER/validate-map.ts $B"
  [ -z "$PLACES" ] || for z in large standard small; do echo "walks-$z|$R $V/walks.ts $B $PLACES $z"; done
  echo "pairs|$R $V/pairs.ts --list $OUT/maps/0-today.json docs/map-briefs/st_johns/draft-single-walls.json $A $B"
  echo "counts|$R $V/weigh.ts counts $A $B"
  echo "kinds|$R $V/kinds.ts $A $B"
} > "$OUT/jobs"
tr '\n' '\0' < "$OUT/jobs" | xargs -0 -P "${JOBS:-3}" -I{} bash -c 'j="$1"; n=${j%%|*}; (eval "${j#*|}") > "$OUT/$n.txt" 2>&1 || touch "$OUT/$n.failed"' _ {}
echo "== $WHAT ($(git rev-parse --short HEAD)), $(date -u +%H:%M) UTC"
for n in counts kinds pairs ways map-check traps walks-small walks-standard walks-large loose-small loose-large; do [ -f "$OUT/$n.txt" ] && { echo "-- $n$([ -f "$OUT/$n.failed" ] && echo ': FAILED')"; grep -v '^  \(one half\|neither \)' "$OUT/$n.txt" | head -10 | cut -c1-330; }; done
echo "== failed: $(cd "$OUT"; ls *.failed 2>/dev/null | sed 's/.failed//' | tr '\n' ' ')$(ls "$OUT"/*.failed > /dev/null 2>&1 || echo nothing)"
