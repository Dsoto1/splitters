#!/bin/bash
# landing.sh <checkout> <chapel|front|pryce|gym|yard>: one approved landing of St. Jasper's, whole, in a checkout of main (1 to 1.5 minutes).
# It runs the landing's step lists (MapMaker's own steps, from the folder above this one) with their seeds on that checkout's
# maps/st_johns.json. Is the map before or after not the one the checks were made on (the content numbers below), it stops and
# has written nothing; ANYWAY=1 goes on and says so (another small step may have gone first). Two numbers stand where both forms
# were checked. For the chapel: without and with lane A's drawn arches (ARCH-STONES; three pieces of wall beside one arch meet 1
# to 6 cm elsewhere). For the front and Harlan Pryce, both with those arches: with the tennis court's fence already on the map
# (steps-court.json of the Architecture session, SEED=202, right after the chapel) and without it.
# It writes the map, the two records every map step rewrites, the lists under the next free step numbers, the changelog's lines;
# for the first buildings also the number in indoors.test.ts and the menu's picture (pictures/menu-chapel-rear.jpg, and its card);
# for Harlan Pryce it takes the piece's own mends along (patches/stall-gaps.patch, with their test). It commits nothing.
# The gym with the pool, and the churchyard (yard): the owner hasn't said yes to placing them yet. Both ask for OWNER_YES, where and when
# they did (the words go into the steps' comments); OWNER_YES=rehearsal tries it and writes "a rehearsal" there.
# The gym takes the ladder test's two new points along (patches/pool-ladder-test.patch). Two choices have to be said, yes or no: FLAG
# (Tide's flag on the court, with six of its starts) and MAPLES (two steps of the grounds brought forward: the trees that hide the new street
# door stand aside). It was checked after Harlan Pryce, also with DeVarne's four lists (71 to 74) in between; the same map.
# The churchyard brings its own piece along (patches/headstones.patch and what the kit's generator makes of it). It goes any time after the
# first buildings: right after them, after Harlan Pryce, or after the gym; the others know their numbers with it on the map.
# The order is chapel, front, pryce, gym; what has to be on main first stands in CHAPEL_PIECES.md, OLD_BUILDINGS.md and HALL_PIECES.md.
# The chapel's commit is made already, by lane B's lead (25 December, 02:28 UTC, steps 21 to 23); here it serves rehearsals.
set -eo pipefail
T=$(cd "${1:?a checkout}" && pwd); WHAT=${2:?chapel, front, pryce, gym or yard}; HERE=$(cd "$(dirname "$0")/.." && pwd); D=$(mktemp -d)
RUN="node --experimental-transform-types --no-warnings"; B=docs/map-briefs/st_johns
YES="the owner approved placing it (oversight list, 25 December 2026, 02:01 UTC)"; LEFT="nothing is written"
asked() { [ -n "$OWNER_YES" ] || { echo "STOPPED: the owner has not said yes to $1. Once they have: OWNER_YES=\"where and when\"; to try it: OWNER_YES=rehearsal"; exit 1; }
  if [ "$OWNER_YES" = rehearsal ]; then YES="a rehearsal, the owner has not said yes to placing it"; else YES="the owner approved placing it ($OWNER_YES)"; fi; }
case $WHAT in
  chapel) BEFORE=090c69b3b688; AFTER="1f66898ac13c 5d9e8c443f93"; TITLE="the chapel's landing"
    LISTS="111:old-pieces-out 8:chapel-layout 9:chapel-outside"
    LOG="- St. Jasper's Military Academy: in the Sentinel Chapel one can walk between the pews, and the upper seats face the altar. Its rear is half as deep, with the stair down on the left, rounded corners, red-tiled roofs and the rose window over the one rear door; the side door is closed.
- St. Jasper's Military Academy: the last old rugs, couches, armchairs, plants and toilets in five halls made room for newer ones.";;
  front) BEFORE="fd3b1b76d7c4 1f66898ac13c"; AFTER="962feb370edd 3569b04d399b"; TITLE="the landing of the map's first buildings"
    LISTS="31:old-buildings 61:capacity 101:room-pair 91:front-rooms 32:rectory-windows 33:front-two-cars"
    LOG="- St. Jasper's Military Academy: the old parish church, the hall, the health center and the six houses are new inside and out, with furnished rooms and more ways in.";;
  pryce) BEFORE="962feb370edd 3569b04d399b a09924a21536"; AFTER="9b5f34d45962 f8795200bcff 0f14369df578"; TITLE="Harlan Pryce's landing"
    LISTS="11:pryce-hall 121:old-showers 122:old-showers-pool"
    LOG="- St. Jasper's Military Academy: Harlan Pryce has a new middle, a round arch and a bay window outside, a hall with a straight stair inside, furnished offices with two doors each, and showers in the washrooms.";;
  gym) BEFORE="9b5f34d45962 d935fa27592e a62a7532a692 0f14369df578"; TITLE="the landing of the gym and the pool"; asked "the gym and the pool"
    LISTS="123:old-showers-pool-off 131:gym-ways 132:gym-stone"
    LOG="- St. Jasper's Military Academy: the gym, the locker rooms and the pool are one building now, with doors from the court through the locker rooms to the pool, and a street entrance to the pool, by steps or a ramp, under a stone portal. The gym's front is in the campus's rough stone."
    case "${FLAG:?say FLAG=yes or FLAG=no} ${MAPLES:?say MAPLES=yes or MAPLES=no}" in
      "yes no") AFTER="fbbab1829dcd 07a259bf44a5 c30db84d18e3 7f7a760665df";; "yes yes") AFTER="109cb06a6b35 8aa41c6e9f1e 71ddc13dc0ae f06e99d23cbf";;
      "no no") AFTER="6d63e22c0823 a1a9d6b10ac2 e5a3d6c2ae05 59daecbe36af";; "no yes") AFTER="71cccebc7599 ce3f6134d4d8 4248389648a0 a65edd6673a9";;
      *) echo "FLAG and MAPLES are yes or no"; exit 1;;
    esac
    [ "$FLAG" = no ] || { LISTS="$LISTS 133:gym-flag"; LOG="$LOG
- St. Jasper's Military Academy: in Capture the Flag, Tide's flag stands in the painted circle of the gym's court, and six of Tide's starts are nearer to it."; }
    [ "$MAPLES" != yes ] || LISTS="$LISTS 134:gym-maples";;
  yard) BEFORE="962feb370edd 9b5f34d45962 fbbab1829dcd 109cb06a6b35 6d63e22c0823 71cccebc7599"; TITLE="the churchyard's landing"; asked "the churchyard"
    AFTER="a09924a21536 a62a7532a692 7c62d1e70e43 01b2077f75f3 42219412f0d0 4c318d92b01d"; LISTS="34:churchyard"
    LOG="- St. Jasper's Military Academy: the churchyard by the old parish church is full again, with weathered headstones of our own.
- MapMaker: a Row of Old Headstones (Gothic), three weathered stones in one piece, in three looks.";;
  *) echo "chapel, front, pryce, gym or yard"; exit 1;;
esac
cd "$T"; M=maps/st_johns.json
[ -z "$(git status --porcelain -- $M CHANGELOG.md packages/shared/test $B)" ] || { echo "STOPPED: the map, the changelog, the tests or the map's folder already differ from the last commit"; exit 1; }
# What a map holds, without its version id and release time: the Capacity session's content number (weigh.ts).
content() { node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const no=(k,v)=>k==="versionId"||k==="releasedAt"?undefined:v;console.log(require("crypto").createHash("sha256").update(JSON.stringify(d,no)).digest("hex").slice(0,12))' "$1"; }
is() { local c; c=$(content "$1"); case " $2 " in *" $c "*) echo "$3: $c, as checked";; *) echo "$3 is $c, the checks were made on $2"; [ -n "$ANYWAY" ];; esac; }
is $M "$BEFORE" "The map before" || { echo "STOPPED (ANYWAY=1 goes on)"; exit 1; }
if [ $WHAT = yard ] && [ ! -f tools/content/kit/graves.mjs ]; then
  git apply "$HERE/patches/headstones.patch" && node tools/content/kitprops.mjs > "$D/kit.log" 2>&1 || { echo "STOPPED at patches/headstones.patch"; tail -4 "$D/kit.log"; exit 1; }
  LEFT="of the map nothing is written, but its piece is in this checkout"
  echo "With it: patches/headstones.patch, the piece itself and its files. By hand: pnpm content:rebuild, for its picture in MapMaker's palette."
fi
cp $M "$D/0.json"; i=0
for x in $LISTS; do IFS=: read -r seed list <<< "$x"; j=$((i+1))
  SEED=$seed $RUN tools/maps/apply-steps.ts "$D/$i.json" "$D/$j.json" "$HERE/draft-$list.json" > "$D/$j.log" 2>&1 || { echo "STOPPED in draft-$list.json:"; tail -4 "$D/$j.log"; exit 1; }
  i=$j
done
is "$D/$i.json" "$AFTER" "The map after" || { echo "STOPPED (ANYWAY=1 goes on); $LEFT, the results are in $D"; exit 1; }
if [ $WHAT = pryce ] && ! grep -q '"position":\[7.795,0.12,-2.96\]' content/setpieces/campus.json; then
  git apply --include=content/setpieces/campus.json --include=packages/shared/test/setPiecesCampus.test.ts "$HERE/patches/stall-gaps.patch" && node tools/content/setpieces.mjs > "$D/pieces.log" 2>&1 || { echo "STOPPED at patches/stall-gaps.patch"; exit 1; }
  echo "With it: patches/stall-gaps.patch (campus.json, setPieces.generated.ts, setPiecesCampus.test.ts). By hand: pnpm content:rebuild, for the piece's picture in MapMaker's palette."
fi
if [ $WHAT = gym ] && ! grep -q '{ x: 169, y: 0.05, z: 29.5 }' packages/shared/test/botPoolLadder.test.ts; then
  git apply "$HERE/patches/pool-ladder-test.patch" || { echo "STOPPED at patches/pool-ladder-test.patch"; exit 1; }
  echo "With it: patches/pool-ladder-test.patch (botPoolLadder.test.ts: the pool's ladder hangs on the west side now)."
fi
cp "$D/$i.json" $M; k=0; N=$(ls $B | sed -nE 's/^steps-([0-9]+)-.*/\1/p' | sort -n | tail -1)
for x in $LISTS; do IFS=: read -r seed list <<< "$x"; k=$((k+1)); python3 - "$HERE/draft-$list.json" "$B/steps-$((N+k))-$list.json" $((N+k)) "$k" $i "$seed" "$TITLE" "$YES" <<'PY'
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
LOG="$LOG" python3 - <<'PY'
import os
s=open('CHANGELOG.md').read(); a='## Unreleased\n'; assert s.count(a)==1; open('CHANGELOG.md','w').write(s.replace(a,a+os.environ['LOG']+'\n'))
PY
if [ $WHAT = front ]; then python3 - <<'PY'
p='packages/shared/test/indoors.test.ts'; s=open(p).read(); a='expect(aldergrove.length).toBeGreaterThan(150);'; assert s.count(a)==1; open(p,'w').write(s.replace(a,a.replace('150','80')))
PY
P=packages/client/public/maps; cp "$HERE/pictures/menu-chapel-rear.jpg" $P/shots/st_johns.jpg; node tools/content/map-cards.mjs | tail -1; fi
echo "In this checkout, not committed:"; git status --short -- $M CHANGELOG.md packages/shared packages/client/public content tools/content docs/CONTENT_PIPELINE.md $B
