#!/bin/bash
# The phone kit from one commit, in one go: a checkout of its own, the copies of the map, the client, a run here that shows which files are
# asked for, the zip, a short run from the zip unpacked.
#   make.sh <commit> <work folder>
# LISTS=<commit> takes the team's step lists (base.sh and what it names) from another commit than the build, REPAIR=<commit> the rectory's
# (steps-front.json); both default to the build's own. FOURTH=perfoff=breakmerge adds the furnished copy once more with that switch.
# PLACES=<n>: how many places the run that looks for files goes to (5: no copy asks for a file once it has loaded).
# AGAIN=1 packs and plays once more with the maps, the client and the file lists that lie in the work folder (a word of the kit changed).
# Here (4 cores, software drawing) about 30 minutes and 5 GB. The checkout goes with: git worktree remove --force <work folder>/tree
{ # (read whole before it starts: the file may change while it runs)
set -e
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../../../.." && pwd)
W=$2; mkdir -p "$W/maps"; W=$(cd "$W" && pwd); T=$W/tree
SHA=$(git -C "$REPO" rev-parse --verify "$1^{commit}")
if [ -d "$T" ]; then git -C "$T" checkout -q --force --detach "$SHA"; else git -C "$REPO" worktree add --detach "$T" "$SHA" > /dev/null 2>&1; fi
# The installed packages, shared by links (never install or delete through them).
[ -e "$T/node_modules" ] || ln -s "$REPO/node_modules" "$T/node_modules"
for p in shared host client server; do
  [ -d "$REPO/packages/$p/node_modules" ] || continue
  mkdir -p "$T/packages/$p/node_modules/@tiletrigger"
  for e in $(ls -A "$REPO/packages/$p/node_modules"); do [ "$e" = @tiletrigger ] || [ -e "$T/packages/$p/node_modules/$e" ] || ln -s "$REPO/packages/$p/node_modules/$e" "$T/packages/$p/node_modules/$e"; done
  for q in $(ls -A "$REPO/packages/$p/node_modules/@tiletrigger" 2>/dev/null); do [ -e "$T/packages/$p/node_modules/@tiletrigger/$q" ] || ln -s "$T/packages/$q" "$T/packages/$p/node_modules/@tiletrigger/$q"; done
done
FROM=""; [ -z "$LISTS" ] || FROM="$FROM --lists $(git -C "$REPO" rev-parse --verify "$LISTS^{commit}")"
[ -z "$REPAIR" ] || FROM="$FROM --repair $(git -C "$REPO" rev-parse --verify "$REPAIR^{commit}")"
STEPS=docs/verify/2026-12-24-stj-architecture/steps-front.json
[ -z "$LISTS" ] || git -C "$REPO" archive "$LISTS" docs/coordination/2026-12-24-stj-team docs/map-briefs/st_johns | tar -x -C "$T"
[ -z "$REPAIR" ] || git -C "$REPO" archive "$REPAIR" "$STEPS" | tar -x -C "$T"

if [ -z "$AGAIN" ]; then echo "== $(date -u +%T) the copies"
cd "$T"; R="node --experimental-transform-types --no-warnings"
mkdir -p docs/verify/2026-12-24-stj-capacity; cp "$HERE/../stages.ts" docs/verify/2026-12-24-stj-capacity/
rm -f "$W"/maps/*.json; $R docs/verify/2026-12-24-stj-capacity/stages.ts "$W/maps"
cp "$W/maps/0-today.json" "$W/maps/today.json"
# (The stage with the front buildings: 1-front, or 2-front since the chapel goes on the map before them. The rectory's repair is in the
# stages themselves since 24 December, 23:11 UTC; on older ones it goes on top.)
FRONT=$(ls "$W"/maps/[12]-front.json)
if grep -q "$STEPS" docs/coordination/2026-12-24-stj-team/base.sh; then cp "$FRONT" "$W/maps/front.json"; cp "$W/maps/4-base.json" "$W/maps/furnished.json"
else
  SEED=200 $R tools/maps/apply-steps.ts "$FRONT" "$W/maps/front.json" "$STEPS" | tail -1
  SEED=200 $R tools/maps/apply-steps.ts "$W/maps/4-base.json" "$W/maps/furnished.json" "$STEPS" | tail -1
fi
$R docs/coordination/2026-12-24-stj-team/counts.ts "$W"/maps/{today,front,furnished}.json
fi
row() { echo "{ \"id\": \"$1\", \"label\": \"$2\", \"map\": \"maps/$3.json\"${4:+, \"query\": \"$4\"}${5:+, \"note\": \"$5\"} }"; }
WITH="With the nine front buildings"; [ ! -f "$W/maps/2-front.json" ] || WITH="With the chapel and the nine front buildings"
{ echo "[ $(row today "Today's map" today),"; echo "  $(row front "$WITH" front),"
  echo "  $(row furnished "Everything, furnished" furnished)${FOURTH:+,}"
  [ -z "$FOURTH" ] || row furnished-before "The same, drawn the old way" furnished "$FOURTH" "each breakable piece by itself, to see what the new way saves"; echo "]"; } > "$W/rows.json"
echo "[ $(row furnished "Everything, furnished" furnished) ]" > "$W/rows-last.json"

if [ -z "$AGAIN" ]; then echo "== $(date -u +%T) the client"
(cd packages/client && VITE_TEST_HOOKS=1 node node_modules/vite/bin/vite.js build --outDir "$W/dist" --emptyOutDir) > "$W/build.log" 2>&1 || { tail -5 "$W/build.log"; exit 1; }; fi

# <name> <folder with start.mjs> <port> <device> <start.mjs's own options …>: started, played once, stopped.
play() {
  local name=$1 dir=$2 port=$3 device=$4 S ok=0; shift 4
  (cd "$dir"; exec node start.mjs --port "$port" "$@") > "$W/$name.log" 2>&1 & S=$!
  sleep 2; node "$HERE/drive.mjs" "$(grep -o 'http://[0-9.:]*' "$W/$name.log" | head -1)" --device "$device" > "$W/$name-page.log" 2>&1 || ok=1
  kill -INT $S; wait $S || true; grep 'Not in this folder' "$W/$name.log" || true; sed -n '/^Done/,/^The same place/p' "$W/$name.log"; return $ok
}
# Which files are asked for: a phone through every copy, a tablet (it starts on Medium) through the furnished one, from the whole build.
if [ -z "$AGAIN" ]; then for q in "phone rows.json iphone 5400 ${PLACES:-5}" "tablet rows-last.json tablet 5420 2"; do set -- $q
  echo "== $(date -u +%T) which files a $1 asks for"; rm -rf "$W/trace-$1"
  node "$HERE/pack.mjs" --dist "$W/dist" --commit "$SHA" $FROM --rows "$W/$2" --out "$W/trace-$1" > /dev/null
  play "trace-$1" "$W/trace-$1/tile-trigger-phone" "$4" "$3" --places "$5" --game "$W/dist" --asked "$W/asked-$1.json"
done; fi

echo "== $(date -u +%T) the zip"
node "$HERE/pack.mjs" --dist "$W/dist" --commit "$SHA" $FROM --rows "$W/rows.json" --out "$W/kit" --asked "$W/asked-phone.json,$W/asked-tablet.json" --zip "$W/tile-trigger-phone.zip"
echo "== $(date -u +%T) unpacked and played"
rm -rf "$W/unpacked"; mkdir "$W/unpacked"; unzip -q "$W/tile-trigger-phone.zip" -d "$W/unpacked"
play unpacked "$W/unpacked/tile-trigger-phone" 5440 iphone --places 2
exit
}
