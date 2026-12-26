#!/bin/bash
# landing-outdoors.sh <checkout> <what…> : St. Jasper's outdoor lists, whole, on top of the buildings' landings (all seven: a minute and a half).
#   what: walks, beds, roads, post-office, planting, drill, places; grounds = walks and beds; all = the seven, always taken in that order.
#   APPROVED="25 December 2026, 09:00 UTC" landing-outdoors.sh <checkout> walks roads
# The manner is landing.sh's (the campus session's docs/map-briefs/st_johns/scripts): it runs the step lists of the folder above this
# one with their seeds on the checkout's maps/st_johns.json, and writes the map, the two records every map step rewrites, the lists
# under the next free step numbers and the changelog's lines. It commits nothing.
# It goes on any map, whatever else has landed there. landing-outdoors.tsv holds one number for each list: what it changes, before and after
# (landing-outdoors.mjs). A list that changes something else than it was checked to change stops it before anything is written, and so does a
# count over the map's limits; ANYWAY=1 goes on and says so. The owner may say yes to some of the seven and no to others: the numbers are the
# same in every choice. Only planting leans on another one: it needs walks (the long house's drive).
# walks goes on with or after lane A's joined paths and the campus session's lamp post (step 35): it is cut for that ground.
# places brings along what goes with two of the others, if they are on the map: with planting the rough stone for its five low walls and a
# buggy 1.5 m aside (steps-places-planting.json), with the assault course that stone for the drill field's four walls
# (steps-places-field-walls.json); without the course the field stays as it is. Do planting or drill come after places instead, they bring
# those files themselves. Has the Athletics session made Lantern Hall's north door higher before (its list 215), the new lintel gets the
# porch's stone (steps-places-lantern-door.json).
# Is the gym's new street door on the map, beds takes steps-gym-portal.json along, which clears the bed before that door. Does the gym come
# after the beds instead, "gym-portal" is that list alone, right after the gym's landing.
# Without APPROVED it is a rehearsal, and the lists say so in their first line.
#   landing-outdoors.sh <checkout> own <map.json> <what…> : puts them on that map and notes each list's number in the table, with the map's own;
#   the checkout stays as it is. For after a change to a list: take its lines out of the table first.
set -eo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd); T=$(cd "${1:?a checkout}" && pwd); shift; [ $# -gt 0 ] || { echo "what: walks, beds, roads, post-office, planting, drill, places, grounds or all"; exit 1; }
TABLE=$HERE/scripts/landing-outdoors.tsv; TOOL=$HERE/scripts/landing-outdoors.mjs; ORDER="walks beds roads post-office planting drill places"; D=$(mktemp -d); trap 'rm -rf "${D:?}"' EXIT; B=docs/map-briefs/st_johns; M=maps/st_johns.json
RUN="node --experimental-transform-types --no-warnings"
# lists <what> <map> : its lists as seed:file. with <mark> <map> <list> : that list too, if the map holds the mark: the gym's new door, the
# first low wall of planting, the first of the assault course's blocks, the first slab of places, the lintel of the Athletics session's 215.
with() { ! grep -q "\"$1\"" "$2" || echo " $3"; }
lists() { case $1 in
  walks) echo "141:walks 142:walk-gym 146:oak";;
  beds) echo "143:beds-mulch 149:beds-mulch-2 144:beds-plants 145:beds-flowers 147:cairn-flowers$(with setpiece.stone_portal "$2" 148:gym-portal)";;
  roads) echo "201:roads";;
  post-office) echo "203:post-office 206:post-office-drives";;
  planting) echo "204:planting$(with block_e640e7rjr7 "$2" 208:places-planting)";;
  drill) echo "205:drill$(with block_e640e7rjr7 "$2" 209:places-field-walls)";;
  places) echo "207:places$(with block_vqkik1n6qa "$2" 208:places-planting)$(with block_j6ssory4no "$2" 209:places-field-walls)$(with block_10emf9as8e "$2" 210:places-lantern-door)";;
  gym-portal) echo "148:gym-portal";; esac; }
line() { case $1 in # what a player notices
  walks) echo "- St. Jasper's Military Academy: the walks lead up to the doors they used to stop short of, and the gym's front door has a walk of its own.";;
  beds) echo "- St. Jasper's Military Academy: shrubs and tufts grow in strips of mulch along the walls of the halls, with white flowers beside the doors, and the cairn's bed has real flowers.";;
  roads) echo "- St. Jasper's Military Academy: the white concrete is gone. The middle road and the loop round the cairn are brick, the houses' drives brown gravel.";;
  post-office) echo "- St. Jasper's Military Academy: the post office is a new brick building with a public hall, a counter and a sorting room.";;
  planting) echo "- St. Jasper's Military Academy: the six houses have gardens, drives that end at them and a hedge or two, low stone walls close the streets' ends, and there is an orchard on the north-west lawn and more trees by DeVarne and the gym.";;
  drill) echo "- St. Jasper's Military Academy: an assault course stands along the west side of the drill field.";;
  places) echo "- St. Jasper's Military Academy: a cobbled walk leads past Harlan Pryce Hall's east door to the street and another over its front lawn between four maples, stone slabs lie before three doors, Lantern Hall's porch is built of the hall's own stone, and the cannon by the chapel stands on a base.";;
  gym-portal) echo "- St. Jasper's Military Academy: the bed along the gym's south wall makes room for the pool's street entrance.";; esac; }
# What a map holds, without its version id and release time: the Capacity session's content number (weigh.ts).
content() { node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const no=(k,v)=>k==="versionId"||k==="releasedAt"?undefined:v;console.log(require("crypto").createHash("sha256").update(JSON.stringify(d,no)).digest("hex").slice(0,12))' "$1"; }
# apply <what> <in.json> <out.json> : all lists of one of the seven, each with its number: noted (own), or held against the table
apply() { local x seed list a=$2 n=0 num of; for x in $(lists "$1" "$2"); do IFS=: read -r seed list <<< "$x"; n=$((n+1))
    SEED=$seed $RUN tools/maps/apply-steps.ts "$a" "$3.$n" "$HERE/steps-$list.json" > "$3.log" 2>&1 || { echo "STOPPED in steps-$list.json:"; grep -v '^ *at \|^$' "$3.log" | tail -3 | cut -c1-300; return 1; }
    read -r num of <<< "$(node "$TOOL" own "$a" "$3.$n")"; a=$3.$n
    if [ -n "$NOTE" ]; then note "$list" "$num" "$of"; elif grep -q "^$list	$num	" "$TABLE"; then echo "$list: changes what it was checked to change ($num)"
    else echo "$list: changes something else than it was checked to change ($num, $of changes; checked: $(awk -F'\t' -v l="$list" '$1==l {print $2 ", " $3 " changes"}' "$TABLE" | paste -sd';'))"
      [ -n "$ANYWAY" ] || { echo "STOPPED (ANYWAY=1 goes on)"; return 1; }; fi
  done; mv "$a" "$3"; rm -f "$3".[0-9]*; }
# note <list> <number> <changes> : its line in the table, with the maps it was worked out on
note() { [ -f "$TABLE" ] || : > "$TABLE"; awk -F'\t' -v OFS='\t' -v l="$1" -v n="$2" -v of="$3" -v g="$NOTE" '
    /^#/ {next} $1==l && $2==n {had=1; if (index(" " $4 " ", " " g " ")==0) $4=$4 " " g} $1==l && $2!=n {other=1} {print}
    END {if (!had) {print l, n, of, g; if (other) print l ": ANOTHER number than on the maps before, " n > "/dev/stderr"}}' "$TABLE" | sort > "$D/table"
  { echo "# list	its number	changes	worked out on these maps"; cat "$D/table"; } > "$TABLE"; echo "$1: $2, $3 changes"; }
IN="$D/0.json"; NOTE=; if [ "$1" = own ]; then cp "${2:?which map}" "$IN"; NOTE=$(content "$IN"); shift 2; else cp "$T/$M" "$IN"; fi
cd "$T"
WHAT=" $* "; WHAT=${WHAT/ all / $ORDER }; WHAT=${WHAT/ grounds / walks beds }
for w in $WHAT; do case " $ORDER gym-portal " in *" $w "*) ;; *) echo "no such list: $w"; exit 1;; esac; done
case "$WHAT" in *" walks "*) [ -f packages/shared/src/map/pathJoins.ts ] || { echo "STOPPED: walks goes on with or after the joined paths (PATH-JUNCTIONS), and this checkout still lays them the old way"; [ -n "$ANYWAY" ] || exit 1; };; esac
grep -q '"setpiece.stone_portal"' "$IN" || case "$WHAT" in *" gym-portal "*) echo "STOPPED: gym-portal goes on after the gym's landing, and its street door is not on this map"; exit 1;; esac
[ -n "$NOTE" ] || [ -z "$(git status --porcelain -- $M CHANGELOG.md packages/shared/test $B)" ] || { echo "STOPPED: the map, the changelog, the tests or the map's folder already differ from the last commit"; exit 1; }
now=$IN; DONE=""; declare -A TOOK; echo "The map before: $(content "$now")"
for w in $ORDER gym-portal; do case "$WHAT" in *" $w "*) ;; *) continue;; esac
  TOOK[$w]=$(lists $w "$now"); apply $w "$now" "$D/$w.json" || { echo "nothing is written"; exit 1; }; now="$D/$w.json"; DONE="$DONE $w"; done
[ -z "$NOTE" ] || exit 0
echo "The map after: $(content "$now")"; $RUN "$TOOL" limits "$T" "$now" || { [ -n "$ANYWAY" ] || { echo "STOPPED (ANYWAY=1 goes on); nothing is written"; exit 1; }; }
cp "$now" $M; N=$(ls $B | sed -nE 's/^steps-([0-9]+)-.*/\1/p' | sort -n | tail -1)
[ -n "$APPROVED" ] || echo "REHEARSAL: no APPROVED given, the lists say so"
for w in $DONE; do k=0; n=$(wc -w <<< "${TOOK[$w]}"); for x in ${TOOK[$w]}; do IFS=: read -r seed list <<< "$x"; k=$((k+1)); N=$((N+1))
  APPROVED=$APPROVED python3 - "$HERE/steps-$list.json" "$B/steps-$N-$list.json" $N "$seed" $k $n $w <<'PY'
import json, os, sys
a, b, N, seed, k, n, w = sys.argv[1:]; d = json.load(open(a)); steps = d['steps'] if isinstance(d, dict) else d; ok = os.environ.get('APPROVED')
c = f"St. Jasper's step {N} (SEED={seed}), list {k} of {n} of the outdoor landing \"{w}\". Drafted and checked by the Architecture session (docs/verify/2026-12-24-stj-architecture on wip/stj-architecture). " + (f"The owner approved placing it ({ok})." if ok else "REHEARSAL: the owner has not approved placing it; not to be committed.")
json.dump({'$comment': c, 'steps': steps}, open(b, 'w'), ensure_ascii=False, indent=1); open(b, 'a').write('\n'); print(' ', b.split('/')[-1], len(steps), 'steps')
PY
done; done
$RUN tools/maps/paint-looks.ts --write > "$D/looks.log" 2>&1 || { echo "FAILED: paint-looks.ts --write"; tail -4 "$D/looks.log"; exit 1; }
UPDATE_PART_INDEX=1 node node_modules/vitest/vitest.mjs run packages/shared/test/setPiecePartIndex.test.ts --maxWorkers=1 > "$D/index.log" 2>&1 || { echo "FAILED: the part index"; tail -6 "$D/index.log"; exit 1; }
LOG=$(for w in $DONE; do line $w; done; case "${TOOK[*]}" in *field-walls*) echo "- St. Jasper's Military Academy: the walls round the drill field are the halls' rough stone.";; esac) python3 - <<'PY'
import os
s = open('CHANGELOG.md').read(); a = '## Unreleased\n'; assert s.count(a) == 1; open('CHANGELOG.md', 'w').write(s.replace(a, a + os.environ['LOG'] + '\n'))
PY
echo "In this checkout, not committed:"; git status --short -- $M CHANGELOG.md packages/shared content/setpieces $B
