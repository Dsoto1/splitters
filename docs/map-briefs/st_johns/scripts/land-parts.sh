#!/bin/bash
# land-parts.sh <checkout> <"where and when the owner said yes" | rehearsal> <part>…: parts of St. Jasper's laid one after another in a checkout of main, one
# commit for each, so that any of them can be taken back alone. It stops at the first list that changes something else than it was checked to change, and
# commits nothing of that part. It pushes nothing. About a minute a part (nice).
#   the halls:  devarne brennock aldergrove wexcombe lantern      (landing.sh, rows 1 to 5 of HANDOVER.md; "halls" is all five)
#   the rest:   gym walks beds roads post-office planting places front-walks yard      (rows 6 to 8; "rest" is all nine, in this order, after the halls)
#               gym with its street entrance, two maples moved once; FLAG=yes puts Tide's flag on the court with six of its starts (the owner's word of its own)
#               yard with the fence and the north-east gate; GATE=no leaves the gate as it is
#   the rooms:  washstands rooms      (after the halls and the rest; "indoor" is both. The owner approved the five rooms on 26 December 2026, 16:30 UTC; their
#               list needs the props that the washstands give back, two neighbouring rooms' as one prop. washstands ends with pnpm content:rebuild: seven
#               minutes, CHROMIUM=/opt/pw-browsers/chromium in a cloud container, 2 GB of free disk)
#   two small:  gatehouse aldergrove-landing      (after the halls and the rest, before the rooms; the owner has not been asked for them by name)
#   OWNER_YES is asked by landing.sh too and goes into the steps' comments; "rehearsal" says so in every commit and every list: never to land as it is.
#   TRAILERS="…" is put under every commit's message. The author is git's own setting for that checkout (or GIT_AUTHOR_NAME and the like).
# The outdoor lists and the rooms come from the Architecture session's branch as fetched (origin/wip/stj-architecture), the washstands from the Athletics
# session's (origin/wip/stj-athletics) and the campus session's (origin/claude/cool-allen-ckicpb): keep those branches until they are on the map.
# Tried whole on 26 December 2026, 10:24 to 10:38 UTC, on main f2f110fb50 with the Dorm Bay's bedroom for four: 2,922 of 3,000 solid blocks, 1,494 of 1,500
# props, 118 of 120 kinds, 224 of 256 lights, 131 of 136 draws, no trap, 1,888 of 1,888 ways.
# The rooms' and the two small parts are written after that (17:00 UTC) and not tried yet.
set -o pipefail
T=$(cd "${1:?a checkout}" && pwd); YES=${2:?where and when the owner said yes, or: rehearsal}; shift 2; [ $# -gt 0 ] || { echo "which parts? (the head of this script)"; exit 1; }
HERE=$(cd "$(dirname "$0")" && pwd); R=$(git -C "$HERE" rev-parse --show-toplevel); B=docs/map-briefs/st_johns; M=maps/st_johns.json; RUN="node --experimental-transform-types --no-warnings"
O=$(mktemp -d); trap 'rm -rf "${O:?}"' EXIT; A=$O/docs/verify/2026-12-24-stj-architecture
cd "$T" || exit 1; [ -z "$(git status --porcelain)" ] || { echo "STOPPED: this checkout has changes of its own"; git status --short | head -5; exit 1; }
PARTS=" $* "; PARTS=${PARTS/ halls / devarne brennock aldergrove wexcombe lantern }; PARTS=${PARTS/ rest / gym walks beds roads post-office planting places front-walks yard }; PARTS=${PARTS/ indoor / washstands rooms }
if [ "$YES" = rehearsal ]; then HEAD="Rehearsal, never to land as it is: "; WHY="On a copy of the campus; the owner has not said yes to placing it."; else HEAD="St. Jasper's, "; WHY="Placed after the owner's yes ($YES), by the campus's own step lists ($B/HANDOVER.md)."; fi
declare -A SAY=(
  [devarne]="DeVarne: every office furnished for its work, a stone porch with one double door" [brennock]="Brennock: classrooms for science, history, maps, field lessons, study and music; windows on both ends"
  [aldergrove]="Aldergrove: a bedroom for four, a common room and the cadet officers' room upstairs" [wexcombe]="Wexcombe and the clock tower: windows on the east end, a stair and a door frame in dressed stone, a duty desk, a bell"
  [lantern]="Lantern Hall: a round stone arch on the annex, dark red boards on the upper floor" [gym]="the gym, the locker rooms and the pool as one building, with a street entrance; two maples moved"
  [walks]="walks up to the doors they stopped short of" [beds]="beds of mulch, shrubs and flowers along the halls" [roads]="brick and gravel for the white concrete" [post-office]="the post office"
  [planting]="the six houses' gardens and drives, hedges, low stone walls, trees" [places]="a walk past Harlan Pryce, slabs at three doors, Lantern Hall's porch, the cannon's base, the drill field's walls"
  [front-walks]="a short walk to every door of the front buildings" [yard]="the churchyard with its iron fence and the north-east gate"
  [washstands]="the washstands of two neighbouring cadet rooms as one prop: the same basins and mirrors, 50 props back"
  [rooms]="five rooms furnished: DeVarne's office and stair hall, Harlan Pryce's sitting corner, Aldergrove's place to read, Brennock's entrance"
  [gatehouse]="the gatehouse's lamp and spruce out of the way, a walk on both sides of its passage" [aldergrove-landing]="two sofas, a rug and paintings on Aldergrove's upper stair landing")
for p in $PARTS; do [ -n "${SAY[$p]}" ] || { echo "no such part: $p"; exit 1; }; done
case "$PARTS" in *" aldergrove "*) grep -q '"cadets_four"' content/setpieces/academy.json || { echo "STOPPED: the Dorm Bay's bedroom for four is not in this checkout, and Aldergrove uses it"; exit 1; };; esac
git -C "$R" archive origin/wip/stj-architecture docs/verify/2026-12-24-stj-architecture | tar x -C "$O" --wildcards '*.json' '*.sh' '*.mjs' '*.tsv' || { echo "STOPPED: fetch wip/stj-architecture first"; exit 1; }
# A list without a landing script of its own: laid with its seed ("-": it makes nothing new), its steps file, its line in the changelog, the records.
lay() { local seed=$1 list=$2 name=$3 what=$4 line=$5; local SEEDED=(); [ "$seed" = - ] || SEEDED=("SEED=$seed")
  env "${SEEDED[@]}" $RUN tools/maps/apply-steps.ts $M "$O/$name.json" "$list" && cp "$O/$name.json" $M && YES="$YES" SEED_SAY="$seed" python3 - "$list" $B "$name" "$what" "$line" <<'PY' && $RUN tools/maps/paint-looks.ts --write && UPDATE_PART_INDEX=1 node node_modules/vitest/vitest.mjs run packages/shared/test/setPiecePartIndex.test.ts
import glob, json, os, re, sys
a, b, name, what, line = sys.argv[1:]; d = json.load(open(a)); y = os.environ['YES']; seed = os.environ['SEED_SAY']
n = max(int(m.group(1)) for f in glob.glob(b + '/steps-*.json') if (m := re.match(r'steps-(\d+)-', os.path.basename(f)))) + 1
c = f"St. Jasper's step {n}{'' if seed == '-' else f' (SEED={seed})'}: {what} "
c += "REHEARSAL: the owner has not approved placing it; not to be committed." if y == 'rehearsal' else f"The owner approved placing it ({y})."
json.dump({'$comment': c, 'steps': d if isinstance(d, list) else d['steps']}, open(f'{b}/steps-{n}-{name}.json', 'w'), ensure_ascii=False, indent=1); open(f'{b}/steps-{n}-{name}.json', 'a').write('\n')
s = open('CHANGELOG.md').read(); h = '## Unreleased\n'; assert s.count(h) == 1
open('CHANGELOG.md', 'w').write(s.replace(h, h + '- ' + line + '\n'))
PY
}
AS="Drafted and checked by the Architecture session"; SJ="St. Jasper's Military Academy:"
front_walks() { lay 214 "$A/steps-front-walks.json" front-walks "a short walk to every door of the front buildings that had none. $AS (docs/verify/2026-12-24-stj-architecture on wip/stj-architecture, WALK-FRONT.md)." "$SJ a short walk leads to every door of the six houses, the health center, the student hall and the old parish church; twelve doors had none."; }
gatehouse() { lay 218 "$A/steps-gatehouse.json" gatehouse "the gatehouse's street lamp and a spruce out of its way, a cobbled walk on both sides of its passage. $AS (docs/verify/2026-12-24-stj-architecture on wip/stj-architecture)." "$SJ a cobbled walk runs from the street through the gatehouse to the court."; }
aldergrove_landing() { lay 219 "$A/steps-aldergrove-landing.json" aldergrove-landing "two sofas, a rug and a row of paintings on Aldergrove's upper stair landing. $AS (docs/verify/2026-12-24-stj-architecture on wip/stj-architecture)." "$SJ Aldergrove Hall's upper stair landing is a place to sit: sofas under the windows, a rug, paintings."; }
rooms() { git -C "$R" show origin/wip/stj-architecture:docs/verify/2026-12-26-indoor-look/steps-rooms-five.json > "$O/five.json" && lay 237 "$O/five.json" rooms-five "the five barest rooms furnished: DeVarne's office on the ground floor and its east stair hall, Harlan Pryce's sitting corner, Aldergrove's place to read, Brennock's entrance hall. $AS (docs/verify/2026-12-26-indoor-look on wip/stj-architecture, FIVE-ROOMS.md)." "$SJ five bare rooms are furnished: a sitting corner with a piano in Harlan Pryce, a reception in DeVarne, a place to read in Aldergrove, a collection in Brennock's entrance."; }
washstands() { git -C "$R" show origin/claude/cool-allen-ckicpb:docs/verify/2026-12-26-stj-campus/patches/washstand-pair-with-four-cadets.patch | git apply --3way - && node tools/content/kitprops.mjs && node tools/content/setpieces.mjs && git -C "$R" show origin/wip/stj-athletics:docs/verify/2026-12-24-stj-athletics/steps-washstand-pairs.json > "$O/wash.json" && lay - "$O/wash.json" washstand-pairs "the washstands of two neighbouring cadet rooms as one prop, in the 35 bays that have both: the same cabinets, basins, taps and mirrors in the same places. Drafted and checked by the Athletics session (docs/verify/2026-12-24-stj-athletics on wip/stj-athletics)." "MapMaker: the Dorm Bay's two washstands can be one prop (its option Washstands), which leaves room for more furniture on a full map." && CHROMIUM=${CHROMIUM:-/opt/pw-browsers/chromium} pnpm -s content:rebuild; }
for p in $PARTS; do
  echo "== $p, $(date -u +%T) UTC"; L=$O/$p.log
  case $p in
    gym) OWNER_YES="$YES" FLAG=${FLAG:-no} MAPLES=yes nice bash "$HERE/landing.sh" "$T" gym > "$L" 2>&1;;
    yard) OWNER_YES="$YES" GATE=${GATE:-yes} nice bash "$HERE/landing.sh" "$T" yard > "$L" 2>&1;;
    front-walks|gatehouse|aldergrove-landing|washstands|rooms) ${p//-/_} > "$L" 2>&1;;
    walks|beds|roads|post-office|planting|places) if [ "$YES" = rehearsal ]; then OK=; else OK=$YES; fi; APPROVED=$OK nice bash "$A/scripts/landing-outdoors.sh" "$T" $p > "$L" 2>&1;;
    *) OWNER_YES="$YES" nice bash "$HERE/landing.sh" "$T" $p > "$L" 2>&1;;
  esac || { echo "STOPPED at $p:"; tail -6 "$L" | cut -c1-300; exit 1; }
  grep -E "change exactly|checked to change|Against the limits|With it" "$L" | cut -c1-260
  git add -A maps CHANGELOG.md packages docs content tools && git commit -q -m "$HEAD${SAY[$p]}" -m "$WHY" ${TRAILERS:+-m "$TRAILERS"} || { echo "STOPPED: $p could not be committed"; exit 1; }
  [ -z "$(git status --porcelain)" ] || { echo "STOPPED: $p left something uncommitted"; git status --short | head -5; exit 1; }
done
echo "== the map whole, $(date -u +%T) UTC"; $RUN "$HERE/counts.mts" "$T" $M 2>/dev/null | tail -1 | cut -c1-140
( cd packages/server && nice node node_modules/tsx/dist/cli.mjs src/tools/nav-audit.ts "$T/$M" --all 2>/dev/null | tail -1 | cut -c1-200 )
echo "Next: ways-all.mts and waydiff.py on this map, pnpm prepush, one check."
