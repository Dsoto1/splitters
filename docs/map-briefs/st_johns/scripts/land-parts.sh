#!/bin/bash
# land-parts.sh <checkout> <"where and when the owner said yes" | rehearsal> <part>…: parts of St. Jasper's laid one after another in a checkout of main, one
# commit for each, so that any of them can be taken back alone. It stops at the first list that changes something else than it was checked to change, and
# commits nothing of that part. It pushes nothing. About a minute a part (nice).
#   the halls:  devarne brennock aldergrove wexcombe lantern      (landing.sh, rows 1 to 5 of HANDOVER.md; "halls" is all five)
#   the rest:   gym walks beds roads post-office planting places front-walks yard      (rows 6 to 8; "rest" is all nine, in this order, after the halls)
#               gym with its street entrance, two maples moved once; FLAG=yes puts Tide's flag on the court with six of its starts (the owner's word of its own)
#               yard with the fence and the north-east gate; GATE=no leaves the gate as it is
#   OWNER_YES is asked by landing.sh too and goes into the steps' comments; "rehearsal" says so in every commit and every list: never to land as it is.
#   TRAILERS="…" is put under every commit's message. The author is git's own setting for that checkout (or GIT_AUTHOR_NAME and the like).
# The outdoor lists come from the Architecture session's branch as fetched (origin/wip/stj-architecture): keep that branch until they are on the map.
# Tried whole on 26 December 2026, 10:24 to 10:38 UTC, on main f2f110fb50 with the Dorm Bay's bedroom for four: 2,922 of 3,000 solid blocks, 1,494 of 1,500
# props, 118 of 120 kinds, 224 of 256 lights, 131 of 136 draws, no trap, 1,888 of 1,888 ways.
set -o pipefail
T=$(cd "${1:?a checkout}" && pwd); YES=${2:?where and when the owner said yes, or: rehearsal}; shift 2; [ $# -gt 0 ] || { echo "which parts? (the head of this script)"; exit 1; }
HERE=$(cd "$(dirname "$0")" && pwd); R=$(git -C "$HERE" rev-parse --show-toplevel); B=docs/map-briefs/st_johns; M=maps/st_johns.json; RUN="node --experimental-transform-types --no-warnings"
O=$(mktemp -d); trap 'rm -rf "${O:?}"' EXIT; A=$O/docs/verify/2026-12-24-stj-architecture
cd "$T" || exit 1; [ -z "$(git status --porcelain)" ] || { echo "STOPPED: this checkout has changes of its own"; git status --short | head -5; exit 1; }
PARTS=" $* "; PARTS=${PARTS/ halls / devarne brennock aldergrove wexcombe lantern }; PARTS=${PARTS/ rest / gym walks beds roads post-office planting places front-walks yard }
if [ "$YES" = rehearsal ]; then HEAD="Rehearsal, never to land as it is: "; WHY="On a copy of the campus; the owner has not said yes to placing it."; else HEAD="St. Jasper's, "; WHY="Placed after the owner's yes ($YES), by the campus's own step lists ($B/HANDOVER.md)."; fi
declare -A SAY=(
  [devarne]="DeVarne: every office furnished for its work, a stone porch with one double door" [brennock]="Brennock: classrooms for science, history, maps, field lessons, study and music; windows on both ends"
  [aldergrove]="Aldergrove: a bedroom for four, a common room and the cadet officers' room upstairs" [wexcombe]="Wexcombe and the clock tower: windows on the east end, a stair and a door frame in dressed stone, a duty desk, a bell"
  [lantern]="Lantern Hall: a round stone arch on the annex, dark red boards on the upper floor" [gym]="the gym, the locker rooms and the pool as one building, with a street entrance; two maples moved"
  [walks]="walks up to the doors they stopped short of" [beds]="beds of mulch, shrubs and flowers along the halls" [roads]="brick and gravel for the white concrete" [post-office]="the post office"
  [planting]="the six houses' gardens and drives, hedges, low stone walls, trees" [places]="a walk past Harlan Pryce, slabs at three doors, Lantern Hall's porch, the cannon's base, the drill field's walls"
  [front-walks]="a short walk to every door of the front buildings" [yard]="the churchyard with its iron fence and the north-east gate")
for p in $PARTS; do [ -n "${SAY[$p]}" ] || { echo "no such part: $p"; exit 1; }; done
case "$PARTS" in *" aldergrove "*) grep -q '"cadets_four"' content/setpieces/academy.json || { echo "STOPPED: the Dorm Bay's bedroom for four is not in this checkout, and Aldergrove uses it"; exit 1; };; esac
git -C "$R" archive origin/wip/stj-architecture docs/verify/2026-12-24-stj-architecture | tar x -C "$O" --wildcards '*.json' '*.sh' '*.mjs' '*.tsv' || { echo "STOPPED: fetch wip/stj-architecture first"; exit 1; }
# The walks to the front's doors have no landing script of their own: list 214, its steps file and its line in the changelog.
front_walks() { SEED=214 $RUN tools/maps/apply-steps.ts $M "$O/fw.json" "$A/steps-front-walks.json" && cp "$O/fw.json" $M && YES="$YES" python3 - "$A/steps-front-walks.json" $B <<'PY' && $RUN tools/maps/paint-looks.ts --write && UPDATE_PART_INDEX=1 node node_modules/vitest/vitest.mjs run packages/shared/test/setPiecePartIndex.test.ts --maxWorkers=1
import glob, json, os, re, sys
a, b = sys.argv[1:]; d = json.load(open(a)); y = os.environ['YES']; n = max(int(m.group(1)) for f in glob.glob(b + '/steps-*.json') if (m := re.match(r'steps-(\d+)-', os.path.basename(f)))) + 1
c = f"St. Jasper's step {n} (SEED=214): a short walk to every door of the front buildings that had none. Drafted and checked by the Architecture session (docs/verify/2026-12-24-stj-architecture on wip/stj-architecture, WALK-FRONT.md). "
c += "REHEARSAL: the owner has not approved placing it; not to be committed." if y == 'rehearsal' else f"The owner approved placing it ({y})."
json.dump({'$comment': c, 'steps': d['steps']}, open(f'{b}/steps-{n}-front-walks.json', 'w'), ensure_ascii=False, indent=1); open(f'{b}/steps-{n}-front-walks.json', 'a').write('\n')
s = open('CHANGELOG.md').read(); h = '## Unreleased\n'; assert s.count(h) == 1
open('CHANGELOG.md', 'w').write(s.replace(h, h + "- St. Jasper's Military Academy: a short walk leads to every door of the six houses, the health center, the student hall and the old parish church; twelve doors had none.\n"))
PY
}
for p in $PARTS; do
  echo "== $p, $(date -u +%T) UTC"; L=$O/$p.log
  case $p in
    gym) OWNER_YES="$YES" FLAG=${FLAG:-no} MAPLES=yes nice bash "$HERE/landing.sh" "$T" gym > "$L" 2>&1;;
    yard) OWNER_YES="$YES" GATE=${GATE:-yes} nice bash "$HERE/landing.sh" "$T" yard > "$L" 2>&1;;
    front-walks) front_walks > "$L" 2>&1;;
    walks|beds|roads|post-office|planting|places) if [ "$YES" = rehearsal ]; then OK=; else OK=$YES; fi; APPROVED=$OK nice bash "$A/scripts/landing-outdoors.sh" "$T" $p > "$L" 2>&1;;
    *) OWNER_YES="$YES" nice bash "$HERE/landing.sh" "$T" $p > "$L" 2>&1;;
  esac || { echo "STOPPED at $p:"; tail -6 "$L" | cut -c1-300; exit 1; }
  grep -E "change exactly|checked to change|Against the limits|With it" "$L" | cut -c1-260
  git add -A maps CHANGELOG.md packages/shared docs content tools && git commit -q -m "$HEAD${SAY[$p]}" -m "$WHY" ${TRAILERS:+-m "$TRAILERS"} || { echo "STOPPED: $p could not be committed"; exit 1; }
  [ -z "$(git status --porcelain)" ] || { echo "STOPPED: $p left something uncommitted"; git status --short | head -5; exit 1; }
done
echo "== the map whole, $(date -u +%T) UTC"; $RUN "$HERE/counts.mts" "$T" $M 2>/dev/null | tail -1 | cut -c1-140
( cd packages/server && nice node node_modules/tsx/dist/cli.mjs src/tools/nav-audit.ts "$T/$M" --all 2>/dev/null | tail -1 | cut -c1-200 )
echo "Next: ways-all.mts and waydiff.py on this map, pnpm prepush, one check."
