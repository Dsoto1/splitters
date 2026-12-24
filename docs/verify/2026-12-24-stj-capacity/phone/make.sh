#!/bin/bash
# The phone kit from one commit, in one go: a checkout of its own, the copies of the map, the client, a run here that shows which files are
# asked for, the zip.
#   make.sh <commit> <work folder>
# LISTS=<commit> takes the team's step lists (base.sh and what it names) from another commit than the build, REPAIR=<commit> the rectory's
# (steps-front.json); both default to the build's own. FOURTH=perfoff=breakmerge adds the furnished copy once more with that switch.
# PLACES=<n>: only the first n places in the run that looks for files. Here (4 cores, software drawing) about 40 minutes and 5 GB.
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
STEPS=docs/verify/2026-12-24-stj-architecture/steps-front.json
[ -z "$LISTS" ] || git -C "$REPO" archive "$LISTS" docs/coordination/2026-12-24-stj-team docs/map-briefs/st_johns | tar -x -C "$T"
[ -z "$REPAIR" ] || git -C "$REPO" archive "$REPAIR" "$STEPS" | tar -x -C "$T"

echo "== $(date -u +%T) the copies"
cd "$T"; R="node --experimental-transform-types --no-warnings"
mkdir -p docs/verify/2026-12-24-stj-capacity; cp "$HERE/../stages.ts" docs/verify/2026-12-24-stj-capacity/
rm -f "$W"/maps/*.json; $R docs/verify/2026-12-24-stj-capacity/stages.ts "$W/maps"
cp "$W/maps/0-today.json" "$W/maps/today.json"
SEED=200 $R tools/maps/apply-steps.ts "$W/maps/1-front.json" "$W/maps/front.json" "$STEPS" | tail -1
SEED=200 $R tools/maps/apply-steps.ts "$W/maps/4-base.json" "$W/maps/furnished.json" "$STEPS" | tail -1
$R docs/coordination/2026-12-24-stj-team/counts.ts "$W"/maps/{today,front,furnished}.json
row() { echo "{ \"id\": \"$1\", \"label\": \"$2\", \"map\": \"maps/$3.json\"${4:+, \"query\": \"$4\"} }"; }
{ echo "[ $(row today "Today's map" today),"; echo "  $(row front "With the nine front buildings" front),"
  echo "  $(row furnished "Everything, furnished" furnished)${FOURTH:+,}"
  [ -z "$FOURTH" ] || row furnished-before "Everything, furnished, without the repair" furnished "$FOURTH"; echo "]"; } > "$W/rows.json"
echo "[ $(row furnished "Everything, furnished" furnished) ]" > "$W/rows-last.json"

echo "== $(date -u +%T) the client"
(cd packages/client && VITE_TEST_HOOKS=1 node node_modules/vite/bin/vite.js build --outDir "$W/dist" --emptyOutDir) > "$W/build.log" 2>&1 || { tail -5 "$W/build.log"; exit 1; }

# (Two runs with a whole build: a phone through every copy, a tablet, which starts on Medium, through the last one.)
look() { # <name> <rows.json> <port> <device> <places>
  rm -rf "$W/$1"; node "$HERE/pack.mjs" --dist "$W/dist" --commit "$SHA" --rows "$2" --out "$W/$1" > /dev/null
  (cd "$W/$1/tile-trigger-phone"; exec node start.mjs --port "$3" --game "$W/dist" --asked "$W/$1/asked.json" --places "$5") > "$W/$1/server.log" 2>&1 & local S=$!
  sleep 2; local ok=0; node "$HERE/drive.mjs" "$(grep -o 'http://[0-9.:]*' "$W/$1/server.log" | head -1)" --device "$4" > "$W/$1/drive.log" 2>&1 || ok=1
  kill -INT $S; wait $S || true; sed -n '/^Done/,$p' "$W/$1/server.log"; return $ok
}
echo "== $(date -u +%T) which files a phone asks for"; look trace-phone "$W/rows.json" 5400 iphone "${PLACES:-34}"
echo "== $(date -u +%T) which files a tablet asks for"; look trace-tablet "$W/rows-last.json" 5420 tablet 2

echo "== $(date -u +%T) the zip"
node "$HERE/pack.mjs" --dist "$W/dist" --commit "$SHA" --rows "$W/rows.json" --out "$W/kit" --asked "$W/trace-phone/asked.json,$W/trace-tablet/asked.json" --zip "$W/tile-trigger-phone.zip"
exit
}
