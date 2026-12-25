#!/bin/bash
# landing-outdoors.sh <checkout> <what…> : St. Jasper's outdoor lists, whole, on top of the buildings' landings (all seven: a minute and a half).
#   what: walks, beds, roads, post-office, planting, drill, places; grounds = walks and beds; all = the seven, always taken in that order.
#   APPROVED="25 December 2026, 09:00 UTC" landing-outdoors.sh <checkout> walks roads
# The manner is landing.sh's (the campus session's docs/map-briefs/st_johns/scripts): it runs the step lists of the folder above this
# one with their seeds on the checkout's maps/st_johns.json, and writes the map, the two records every map step rewrites, the lists
# under the next free step numbers and the changelog's lines. It commits nothing.
# The owner may say yes to some of the seven and no to others: landing-outdoors.tsv holds the map's content number before and after each,
# for every choice, on three grounds: the map Harlan Pryce's landing leaves (9b5f34d45962) and the one the gym's leaves, with its maples and
# with or without its flag (109cb06a6b35, 71cccebc7599). A map with another number stops it before anything is written; ANYWAY=1 goes on and
# says so. Only planting leans on another one: it needs walks (the long house's drive).
# places brings along what goes with two of the others, if they are on the map: with planting the rough stone for its five low walls and a
# buggy 1.5 m aside (steps-places-planting.json), with the assault course that stone for the drill field's four walls
# (steps-places-field-walls.json); without the course the field stays as it is. Do planting or drill come after places instead, they bring
# those files themselves (ANYWAY=1: no number was worked out for that order). Has the Athletics session made Lantern Hall's north door higher
# before (its list 215), the new lintel gets the porch's stone (steps-places-lantern-door.json).
# Is the gym's new street door on the map, beds takes steps-gym-portal.json along, which clears the bed before that door. Does the gym come
# after the beds instead, "gym-portal" is that list alone, right after the gym's landing (ANYWAY=1: no number was worked out for that order).
# Without APPROVED it is a rehearsal, and the lists say so in their first line.
#   landing-outdoors.sh <checkout> table : works the numbers out again from the checkout's map, after a change before them, and leaves the
#   other grounds' lines alone (JOBS=3 at a time: four and a half minutes); KEEP=<folder> keeps the 95 maps, each under its content number.
set -eo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd); T=$(cd "${1:?a checkout}" && pwd); shift; [ $# -gt 0 ] || { echo "what: walks, beds, roads, post-office, planting, drill, places, grounds or all"; exit 1; }
TABLE=$HERE/scripts/landing-outdoors.tsv; ORDER="walks beds roads post-office planting drill places"; D=$(mktemp -d); trap 'rm -rf "${D:?}"' EXIT; B=docs/map-briefs/st_johns; M=maps/st_johns.json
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
  places) echo "- St. Jasper's Military Academy: a cobbled walk leads past Harlan Pryce Hall's east door to the street and another over its front lawn between four maples, stone slabs lie before four doors, Lantern Hall's porch is built of the hall's own stone, and the cannon by the chapel stands on a base.";;
  gym-portal) echo "- St. Jasper's Military Academy: the bed along the gym's south wall makes room for the pool's street entrance.";; esac; }
# What a map holds, without its version id and release time: the Capacity session's content number (weigh.ts).
content() { node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const no=(k,v)=>k==="versionId"||k==="releasedAt"?undefined:v;console.log(require("crypto").createHash("sha256").update(JSON.stringify(d,no)).digest("hex").slice(0,12))' "$1"; }
# apply <what> <in.json> <out.json> : all lists of one of the seven
apply() { local x seed list a=$2 n=0; for x in $(lists "$1" "$2"); do IFS=: read -r seed list <<< "$x"; n=$((n+1))
    SEED=$seed $RUN tools/maps/apply-steps.ts "$a" "$3.$n" "$HERE/steps-$list.json" > "$3.log" 2>&1 || { echo "STOPPED in steps-$list.json:"; grep -v '^ *at \|^$' "$3.log" | tail -3 | cut -c1-300; return 1; }; a=$3.$n; done; mv "$a" "$3"; rm -f "$3".[0-9]*; }
cd "$T"

if [ "$1" = table ]; then # every choice of the seven, from the checkout's map: first those with one landing, then with two, each on the one before it
  cp $M "$D/0.json"; G=$(content $M); export HERE RUN D; export -f with lists apply content
  all() { local had=$1 w; shift; while [ $# -gt 0 ]; do w=$1; shift; [ $w = planting ] && case " $had " in *" walks "*) ;; *) continue;; esac; echo "${had:+$had }$w"; all "${had:+$had }$w" "$@"; done; }
  one() { local w=${1##* } in="$D/0.json"; [ "$w" = "$1" ] || in="$D/$(tr ' ' + <<< "${1% *}").json"; local out; out="$D/$(tr ' ' + <<< "$1").json"; apply "$w" "$in" "$out" && printf '%s\t%s\t%s\t%s\n' "$(content "$in")" "$w" "$(content "$out")" "$1" > "$out.row"; }
  export -f one; all "" $ORDER > "$D/choices"
  for n in 1 2 3 4 5 6 7; do awk -v n=$n 'NF==n' "$D/choices" | tr '\n' '\0' | xargs -0 -r -P "${JOBS:-3}" -I{} bash -c 'one "$1"' _ {} || exit 1; done
  { echo "# ground	before	what	after	on the map then"; { [ ! -f "$TABLE" ] || grep -v "^#\|^$G	" "$TABLE" || true; }; while read -r c; do printf '%s\t' "$G"; cat "$D/$(tr ' ' + <<< "$c").json.row"; done < "$D/choices"; } > "$D/table"; cp "$D/table" "$TABLE"
  [ -z "$KEEP" ] || { mkdir -p "$KEEP"; for f in "$D"/*.json.row; do cp "${f%.row}" "$KEEP/$(cut -f3 "$f").json"; done; }
  echo "$(grep -c "^$G	" "$TABLE") lines for $G in $TABLE"; exit 0
fi

WHAT=" $* "; WHAT=${WHAT/ all / $ORDER }; WHAT=${WHAT/ grounds / walks beds }
for w in $WHAT; do case " $ORDER gym-portal " in *" $w "*) ;; *) echo "no such list: $w"; exit 1;; esac; done
grep -q '"setpiece.stone_portal"' $M || case "$WHAT" in *" gym-portal "*) echo "STOPPED: gym-portal goes on after the gym's landing, and its street door is not on this map"; exit 1;; esac
[ -z "$(git status --porcelain -- $M CHANGELOG.md packages/shared/test $B)" ] || { echo "STOPPED: the map, the changelog, the tests or the map's folder already differ from the last commit"; exit 1; }
cp $M "$D/0.json"; now="$D/0.json"; DONE=""; declare -A TOOK
for w in $ORDER gym-portal; do case "$WHAT" in *" $w "*) ;; *) continue;; esac
  c=$(content "$now"); want=$(awk -F'\t' -v c="$c" -v w="$w" '$2==c && $3==w {print $4}' "$TABLE")
  [ -n "$want" ] || { echo "$w: the map before is $c, and no check was made on it"; [ -n "$ANYWAY" ] || { echo "STOPPED (ANYWAY=1 goes on); nothing is written"; exit 1; }; }
  TOOK[$w]=$(lists $w "$now"); apply $w "$now" "$D/$w.json" || { echo "nothing is written"; exit 1; }
  now="$D/$w.json"; got=$(content "$now"); if [ "$got" = "$want" ]; then echo "$w: $c -> $got, as checked"; else echo "$w: $c -> $got${want:+, the checks were made on $want}"; [ -n "$ANYWAY" ] || { echo "STOPPED (ANYWAY=1 goes on); nothing is written"; exit 1; }; fi
  DONE="$DONE $w"
done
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
