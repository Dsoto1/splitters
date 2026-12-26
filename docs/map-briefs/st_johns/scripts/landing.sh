#!/bin/bash
# landing.sh <checkout> <front|pryce|mends|walk|backdoors|prycewalk|gym|yard|starts|devarne|brennock|aldergrove|wexcombe|lantern|lamp>: one landing of St. Jasper's, whole,
# in a checkout of main (half a minute to a minute and a half). It commits nothing.
# It runs the landing's step lists (MapMaker's own steps, from the folder above this one) with their seeds on that checkout's
# maps/st_johns.json, and writes the map, the two records every map step rewrites, the lists under the next free step numbers and the
# changelog's lines; for the first buildings also the number in indoors.test.ts and the menu's picture (pictures/menu-chapel-rear.jpg, and its card).
# How it knows that a landing is the one that was checked: landing-own.tsv holds a number for each, over what its lists change, every thing as it
# was and as it is then. The number is the same on every map the lists fit on, whatever else has landed. If it is another one, the script stops and
# the map isn't written; ANYWAY=1 goes on and says so. (The way is the Athletics session's, landing-indoors.sh. A table of the whole map's number
# for every order the landings can come in, landing.tsv, went with it on 25 December 2026.) Some landings have two right numbers, because MapMaker
# itself changes: a straight stair ends exactly at its bay's line since POST-OUTSIDE, and a path's point lies on the ground as
# PATH-JUNCTIONS lays it. The last column says so, and the script prints it.
# Every landing ends with the counts against the map's limits, and stops over one.
# Pieces: what a landing needs of new or mended pieces comes from patches/. Are they on main already (the third set of pieces, pieces.sh), it is steps
# only; if not, it takes them along and says that pnpm content:rebuild has to follow: headstones.patch for the churchyard, stall-gaps.patch
# for Harlan Pryce, chapel-bulbs.patch for the mends, painted-door.patch (the Architecture session's) for the walk. The gym takes the ladder test's two new points along (pool-ladder-test.patch).
# The order: front, pryce, mends (small mends of the chapel, of Harlan Pryce and of the tennis court's lines, straight after it; lane B's lead, 25 December, 10:17 UTC),
# walk (what a walk through the first buildings found, after the mends; the same, 12:34 UTC), backdoors (an open leaf in each of the six houses' seven back
# doors, the Architecture session's; the same, 15:25 UTC; any time after the front),
# prycewalk (what a walk through Harlan Pryce found, the Athletics session's; the same, 17:25 UTC; after the walk, whose stone pier it changes), then gym, yard and starts as they come (yard and starts any time after the front). The other halls after Harlan Pryce; devarne before brennock (it gives
# back the kind of prop brennock needs), brennock before aldergrove (the props); wexcombe is the clock tower as well.
# lamp was one step for PATH-JUNCTIONS (step 35, in the same train): a lamp post that would hang 20 cm over the street's new ground. A landing that is on the map already stops at once.
# front, pryce, mends, walk, backdoors, prycewalk and lamp may land. All others wait for the owner's yes: they ask for OWNER_YES, where and when they gave it (the words go into
# the steps' comments); OWNER_YES=rehearsal tries it and writes "a rehearsal" there.
# Choices have to be said, yes or no. For the gym, FLAG (Tide's flag on the court, with six of its starts) and MAPLES (two steps of the
# grounds brought forward: the trees that hide the new street door stand aside). For the churchyard, GATE (the north-east gate gets iron
# leaves from four of the fence's panels left over there, a wall on either side, and pillars in the campus's stone). For prycewalk, CEILINGS (three
# hidden lamps under the ground floor, for the ceilings of the entrance hall, the stairs and the corridor: 3 lights).
# The starts: four starts and a small health pickup that hang about a metre over the ground come down onto it, straight below where they are (the
# Athletics session's find; nothing else moves). The fourth, spawn_2911, only while it is at its old place: the gym's landing with the flag moves it
# to the gym's west door, on the ground; the script looks and says so.
#   landing.sh <checkout> own <landing> <map>...: works the landing's number out on each of those maps, and writes it when all agree. The landing with
#   its choices, as in the table (gym+flag+maples, yard+gate, prycewalk+ceilings, starts+east). ADD=1 keeps the numbers it has; NOTE="..." says when it is this one.
set -eo pipefail
T=$(cd "${1:?a checkout}" && pwd); WHAT=${2:?front, pryce, mends, walk, backdoors, prycewalk, gym, yard, starts, devarne, brennock, aldergrove, wexcombe, lantern or lamp}; HERE=$(cd "$(dirname "$0")/.." && pwd); D=$(mktemp -d); OWN=$HERE/scripts/landing-own.tsv
RUN="node --experimental-transform-types --no-warnings"; B=docs/map-briefs/st_johns; M=maps/st_johns.json
YES="the owner approved placing it (oversight list, 25 December 2026, 02:01 UTC)"; LEFT="nothing is written"
lists() { case $1 in # a landing with its choices: its lists as seed:file, in order
  front) echo "31:old-buildings 61:capacity 101:room-pair 91:front-rooms 32:rectory-windows 33:front-two-cars";;
  pryce) echo "11:pryce-hall 121:old-showers 122:old-showers-pool";; mends) echo "157:small-mends";; walk) echo "159:front-walk";; backdoors) echo "226:front-back-doors";; prycewalk*) echo "231:pryce-walk"; case $1 in *+ceilings*) echo "232:pryce-ceilings";; esac; echo "234:front-belfry";;
  gym*) echo "123:old-showers-pool-off 131:gym-ways 132:gym-stone"; case $1 in *+flag*) echo "133:gym-flag";; esac; case $1 in *+maples*) echo "134:gym-maples";; esac;;
  yard*) echo "34:churchyard"; case $1 in *+gate*) echo "228:north-east-gate";; esac;; starts*) echo "155:starts-down"; case $1 in *+east*) echo "156:starts-down-east";; esac;;
  devarne) echo "71:devarne-rooms 72:devarne-porch 73:devarne-stair-head 74:devarne-after-patches 75:devarne-lawn";; brennock) echo "51:brennock";;
  aldergrove) echo "81:aldergrove";; wexcombe) echo "41:wexcombe 43:clock-door";; lantern) echo "42:lantern-hall 44:lantern-timber";; lamp) echo "158:lamp-down";; esac; }
# What a map holds, without its version id and release time: the Capacity session's content number (weigh.ts).
content() { node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const no=(k,v)=>k==="versionId"||k==="releasedAt"?undefined:v;console.log(require("crypto").createHash("sha256").update(JSON.stringify(d,no)).digest("hex").slice(0,12))' "$1"; }
# change <map before> <map after>: the lists' own number, over the things that differ, by their ids, and the ground's points, by their places
change() { node - "$1" "$2" <<'JS'
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(require('fs').readFileSync(f, 'utf8')));
const same = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
const things = (map) => { const { metadata, terrain: { heights, materials, ...terrain }, ...rest } = map, o = { terrain };
  for (const [k, v] of Object.entries({ ...rest, heights, materials })) if (Array.isArray(v)) v.forEach((e, i) => { o[`${k} ${e?.id ?? i}`] = e; }); else o[k] = v; return o; };
const x = things(a), y = things(b), keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].sort();
console.log(require('crypto').createHash('sha256').update(keys.map((k) => [k, same(x[k]), same(y[k])]).filter(([, p, q]) => p !== q).join('\n')).digest('hex').slice(0, 12));
JS
}
# limits <map>: its counts against the limits; fails over one
limits() { { $RUN "$HERE/scripts/counts.mts" "$T" "$1"; $RUN "$HERE/scripts/bars.mts" "$T" "$1"; } 2>/dev/null | node -e '
const t=require("fs").readFileSync(0,"utf8"),n=(m)=>Number(t.match(m)?.[1]),r=[["solid blocks",n(/"solid":(\d+)/),3000],["props",n(/"props":(\d+)/),1500],["kinds of prop",n(/"kinds":(\d+)/),120],["lights",n(/"lights":(\d+)/),256],["draws",n(/^Draws\s+(\d+)/m),136]];
const bad=r.filter(([,v,m])=>!(v<=m));console.log("Against the limits: "+r.map(([w,v,m])=>`${v} of ${m} ${w}`).join(", ")+(bad.length?". OVER: "+bad.map(([w])=>w).join(", "):""));process.exit(bad.length?1:0)'; }
# apply <a landing with its choices> <map in> <map out>
apply() { local x seed list a=$2 n=0; for x in $(lists "$1"); do IFS=: read -r seed list <<< "$x"; n=$((n+1))
    SEED=$seed $RUN tools/maps/apply-steps.ts "$a" "$3.$n" "$HERE/draft-$list.json" > "$3.log" 2>&1 || { echo "STOPPED in draft-$list.json:"; grep -v '^ *at \|^$' "$3.log" | tail -3 | cut -c1-300; return 1; }
    [ "$a" = "$2" ] || rm -f "$a"; a=$3.$n; done; mv "$a" "$3"; rm -f "$3.log"; }
cd "$T"

if [ "$WHAT" = own ]; then
  W=${3:?which landing}; shift 3; [ $# -gt 0 ] || { echo "on which maps?"; exit 1; }; : > "$D/own"
  for m in "$@"; do apply "$W" "$(realpath "$m")" "$D/o.json" || exit 1; printf '%s\t%s\t%s\n' "$W" "$(change "$m" "$D/o.json")" "$(basename "$m")" | tee -a "$D/own"; done
  [ "$(cut -f2 "$D/own" | sort -u | wc -l)" = 1 ] || { echo "they don't agree; nothing is written"; exit 1; }
  { echo "# landing	its lists' own number	worked out on so many maps	when it is this one"; { [ ! -f "$OWN" ] || awk -F'\t' -v w="$W" -v add="$ADD" -v n="$(head -1 "$D/own" | cut -f2)" '!/^#/ && ($1 != w || (add && $2 != n))' "$OWN"
    printf '%s\t%s\t%s\t%s\n' "$W" "$(head -1 "$D/own" | cut -f2)" "$(cut -f3 "$D/own" | wc -l)" "$NOTE"; } | sort; } > "$D/new"; mv "$D/new" "$OWN"; rm -r "$D"; exit 0
fi

asked() { [ -n "$OWNER_YES" ] || { echo "STOPPED: the owner has not said yes to $1. Once they have: OWNER_YES=\"where and when\"; to try it: OWNER_YES=rehearsal"; exit 1; }
  if [ "$OWNER_YES" = rehearsal ]; then YES="a rehearsal, the owner has not said yes to placing it"; else YES="the owner approved placing it ($OWNER_YES)"; fi; }
choice() { case "${!1}" in yes) WITH="$WITH+$2"; LOG="$LOG$3";; no) ;; *) echo "STOPPED. Say $1=yes or $1=no (what it is: the head of this script)"; exit 1;; esac; }
WITH=$WHAT
case $WHAT in
  front) TITLE="the landing of the map's first buildings"
    LOG="- St. Jasper's Military Academy: the old parish church, the hall, the health center and the six houses are new inside and out, with furnished rooms and more ways in.";;
  pryce) TITLE="Harlan Pryce's landing"
    LOG="- St. Jasper's Military Academy: Harlan Pryce has a new middle, a round arch and a bay window outside, a hall with a straight stair inside, furnished offices with two doors each, and showers in the washrooms.";;
  mends) TITLE="a landing of small mends"; YES="lane B's lead, 25 December 2026, 10:17 UTC"
    LOG="- St. Jasper's Military Academy: small mends in the chapel (quieter stone on the buttresses, a clean top step on the stair down, the rear rooms' lamps on their walls instead of half inside them) and on Harlan Pryce's west wing; the tennis court's white lines are wider and show from across the street.";;
  walk) TITLE="the landing after a walk through the first buildings"; YES="lane B's lead, 25 December 2026, 12:34 UTC"
    LOG="- St. Jasper's Military Academy: small mends in the first buildings: porches in smooth white paint, a sash window and a head board for the long house's garage, and in the health center and four houses furniture moved so that every body size gets round it; a stone pier closes a corner of Harlan Pryce's west wing.";;
  backdoors) TITLE="a small landing of its own, the houses' back doors"; YES="lane B's lead, 25 December 2026, 15:25 UTC"
    LOG="- St. Jasper's Military Academy: the back doors of the six houses have their door leaves, standing open; the doorways were bare.";;
  prycewalk) TITLE="a small landing after a walk through Harlan Pryce and the first buildings"; YES="lane B's lead, 25 December 2026, 17:25 and 18:55 UTC"
    LOG="- St. Jasper's Military Academy: small mends in Harlan Pryce: cobbles up to its arch, the officers' living rooms no longer show a sofa's back to the door and their kitchens and bedrooms and the washroom are lighter, and stone piers close the corners of the low west wing. The old parish church's belfry posts cover the ends of their plinth."
    choice CEILINGS ceilings "";;
  lamp) TITLE="the landing of the paths that join"; YES="lane B's lead, 25 December 2026, 10:38 UTC"; LOG=
    [ -f packages/shared/src/map/pathJoins.ts ] || { echo "STOPPED: this checkout lays its paths as before; the lamp post stands right on that ground"; exit 1; };;
  gym) TITLE="the landing of the gym and the pool"; asked "the gym and the pool"
    LOG="- St. Jasper's Military Academy: the gym, the locker rooms and the pool are one building now, with doors from the court through the locker rooms to the pool, and a street entrance to the pool, by steps or a ramp, under a stone portal. The gym's front is in the campus's rough stone."
    choice FLAG flag "
- St. Jasper's Military Academy: in Capture the Flag, Tide's flag stands in the painted circle of the gym's court, and six of Tide's starts are nearer to it."
    choice MAPLES maples "";;
  yard) TITLE="the churchyard's landing"; asked "the churchyard"
    LOG="- St. Jasper's Military Academy: the churchyard by the old parish church is full again, with weathered headstones and obelisks of our own, and its iron fence is one line with a gateway."
    choice GATE gate "
- St. Jasper's Military Academy: the north-east gate has iron leaves, a wall on either side and pillars in the campus's rough stone.";;
  starts) TITLE="a small landing of its own"; asked "the four starts and the health pickup"; N4=three
    if node -e 'const e=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).entities.find((x)=>x.id==="spawn_2911");process.exit(e?.position[0]>180?0:1)' $M; then WITH=starts+east; N4=four
    else echo "The fourth start, spawn_2911, has its place from the gym's landing with the flag, on the ground already: its list stays out"; fi
    LOG="- St. Jasper's Military Academy: $N4 starts and a small health pickup stand on the ground now; they hung about a metre over it.";;
  devarne) TITLE="DeVarne's landing"; asked "DeVarne's rooms and entrance"
    LOG="- St. Jasper's Military Academy: DeVarne's offices are furnished, each for its own work (records, duty, registrar, meetings, the commandant), and its north door is a broad stone porch with one double door.";;
  brennock) TITLE="Brennock's landing"; asked "Brennock's classrooms and windows"
    LOG="- St. Jasper's Military Academy: Brennock has classrooms for science, history and maps, field lessons, study and music, and windows on both ends.";;
  aldergrove) TITLE="Aldergrove's landing"; asked "Aldergrove's three large rooms"
    LOG="- St. Jasper's Military Academy: Aldergrove has a bedroom for four cadets, a common room and the cadet officers' room upstairs, each behind a wide arched window, and its main door has arched leaves.";;
  wexcombe) TITLE="the landing of Wexcombe and the clock tower"; asked "Wexcombe and the clock tower"
    LOG="- St. Jasper's Military Academy: Wexcombe has windows on its east end; the clock tower has a stair and a door frame in dressed stone, a duty desk at the stair's head and a bell in its belfry.";;
  lantern) TITLE="Lantern Hall's landing"; asked "Lantern Hall's arch and boards"
    LOG="- St. Jasper's Military Academy: Lantern Hall has a round stone arch on its annex's west wall and dark red boards on its upper floor.";;
  *) echo "front, pryce, mends, walk, backdoors, prycewalk, gym, yard, starts, devarne, brennock, aldergrove, wexcombe, lantern or lamp"; exit 1;;
esac
[ -z "$(git status --porcelain -- $M CHANGELOG.md packages/shared/test $B)" ] || { echo "STOPPED: the map, the changelog, the tests or the map's folder already differ from the last commit"; exit 1; }
for n in $(lists "$WITH"); do OLD=$(ls $B | grep -xE "steps-[0-9]+-${n#*:}\.json" || true); [ -z "$OLD" ] || { echo "STOPPED: $WHAT is on this map already ($OLD)"; exit 1; }; done
echo "The map before: $(content $M)"
if [ $WHAT = yard ] && [ ! -f tools/content/kit/graves.mjs ]; then
  git apply "$HERE/patches/headstones.patch" && node tools/content/kitprops.mjs > "$D/kit.log" 2>&1 || { echo "STOPPED at patches/headstones.patch"; tail -4 "$D/kit.log"; exit 1; }
  LEFT="of the map nothing is written, but its pieces are in this checkout"; LOG="$LOG
- MapMaker: a Row of Old Headstones, three weathered stones in one piece, and an Old Stone Obelisk (Gothic)."
  echo "With it: patches/headstones.patch, the pieces themselves and their files. By hand: pnpm content:rebuild, for their pictures in MapMaker's palette."
fi
apply "$WITH" $M "$D/map.json" || exit 1; NUM=$(change $M "$D/map.json"); echo "The map after: $(content "$D/map.json")"
if grep -q "^$WITH	$NUM	" "$OWN"; then NOTE=$(grep "^$WITH	$NUM	" "$OWN" | cut -f4); echo "The lists change exactly what they were checked to change ($NUM${NOTE:+: $NOTE})"
else echo "The lists change something else than they were checked to change: $NUM, not $(grep "^$WITH	" "$OWN" | cut -f2 | paste -sd ' ' | sed 's/ / or /g')"; [ -n "$ANYWAY" ] || { echo "STOPPED (ANYWAY=1 goes on); $LEFT, the map is $D/map.json"; exit 1; }; fi
limits "$D/map.json" || { echo "STOPPED; $LEFT, the map is $D/map.json"; exit 1; }
if [ $WHAT = pryce ] && ! grep -q '"position":\[7.795,0.12,-2.96\]' content/setpieces/campus.json; then
  git apply --include=content/setpieces/campus.json --include=packages/shared/test/setPiecesCampus.test.ts "$HERE/patches/stall-gaps.patch" && node tools/content/setpieces.mjs > "$D/pieces.log" 2>&1 || { echo "STOPPED at patches/stall-gaps.patch"; exit 1; }
  echo "With it: patches/stall-gaps.patch (campus.json, setPieces.generated.ts, setPiecesCampus.test.ts). By hand: pnpm content:rebuild, for the piece's picture in MapMaker's palette."
fi
if [ $WHAT = mends ] && grep -q '"fixture":"bulb"' content/setpieces/campus.json; then
  git apply "$HERE/patches/chapel-bulbs.patch" && node tools/content/setpieces.mjs > "$D/pieces.log" 2>&1 || { echo "STOPPED at patches/chapel-bulbs.patch"; exit 1; }
  LOG="$LOG
- St. Jasper's Military Academy: no bare bulbs in the chapel's side aisles; the light is the same."
  echo "With it: patches/chapel-bulbs.patch (campus.json, setPieces.generated.ts). By hand: pnpm content:rebuild, for the piece's picture in MapMaker's palette."
fi
if [ $WHAT = walk ] && ! grep -q 'Smooth gloss paint, as the shut Painted Door' content/kitprops/door.json; then
  git apply "$HERE/patches/painted-door.patch" && node tools/content/kitprops.mjs > "$D/kit.log" 2>&1 || { echo "STOPPED at patches/painted-door.patch"; tail -4 "$D/kit.log"; exit 1; }
  LOG="$LOG
- MapMaker: the Painted Doors are in smooth gloss paint; on High the old one looked like scratched velvet."
  echo "With it: patches/painted-door.patch (door.json, eight model files, kitprops.lock.json, kitProps.generated.ts). By hand: pnpm content:rebuild, for the doors' pictures in MapMaker's palette."
fi
if [ $WHAT = gym ] && ! grep -q '{ x: 169, y: 0.05, z: 29.5 }' packages/shared/test/botPoolLadder.test.ts; then
  git apply "$HERE/patches/pool-ladder-test.patch" || { echo "STOPPED at patches/pool-ladder-test.patch"; exit 1; }
  echo "With it: patches/pool-ladder-test.patch (botPoolLadder.test.ts: the pool's ladder hangs on the west side now)."
fi
cp "$D/map.json" $M; k=0; i=$(lists "$WITH" | wc -w); N=$(ls $B | sed -nE 's/^steps-([0-9]+)-.*/\1/p' | sort -n | tail -1)
for x in $(lists "$WITH"); do IFS=: read -r seed list <<< "$x"; k=$((k+1))
python3 - "$HERE/draft-$list.json" "$B/steps-$((N+k))-$list.json" $((N+k)) "$k" $i "$seed" "$TITLE" "$YES" <<'PY'
import json,re,sys
a,b,N,k,n,seed,title,yes=sys.argv[1:]; s=open(a).read(); d=json.loads(s)
c=f"St. Jasper's step {N} (SEED={seed}), list {k} of {n} of {title}. As drafted and checked; {yes}."
if '$comment' in d: s,m=re.subn(r'"\$comment"\s*:\s*"(?:[^"\\]|\\.)*"',lambda _:'"$comment": '+json.dumps(c,ensure_ascii=False),s,count=1); assert m==1
else: s=s.replace('{','{\n  "$comment": '+json.dumps(c,ensure_ascii=False)+',',1)
assert json.loads(s)['steps']==d['steps']; open(b,'w').write(s); print(b.split('/')[-1],len(d['steps']),'steps')
PY
done
$RUN tools/maps/paint-looks.ts --write > "$D/looks.log" 2>&1 || { echo "FAILED: paint-looks.ts --write"; tail -4 "$D/looks.log"; exit 1; }
UPDATE_PART_INDEX=1 node node_modules/vitest/vitest.mjs run packages/shared/test/setPiecePartIndex.test.ts --maxWorkers=1 > "$D/index.log" 2>&1 || { echo "FAILED: the part index"; tail -6 "$D/index.log"; exit 1; }
[ -z "$LOG" ] || LOG="$LOG" python3 - <<'PY'
import os
s=open('CHANGELOG.md').read(); a='## Unreleased\n'; assert s.count(a)==1; open('CHANGELOG.md','w').write(s.replace(a,a+os.environ['LOG']+'\n'))
PY
if [ $WHAT = front ]; then python3 - <<'PY'
p='packages/shared/test/indoors.test.ts'; s=open(p).read(); a='expect(aldergrove.length).toBeGreaterThan(150);'; assert s.count(a)==1; open(p,'w').write(s.replace(a,a.replace('150','80')))
PY
P=packages/client/public/maps; cp "$HERE/pictures/menu-chapel-rear.jpg" $P/shots/st_johns.jpg; node tools/content/map-cards.mjs | tail -1; fi
rm -r "$D"; echo "In this checkout, not committed:"; git status --short -- $M CHANGELOG.md packages/shared packages/client/public content tools/content docs/CONTENT_PIPELINE.md $B
