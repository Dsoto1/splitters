#!/bin/bash
# landing-indoors.sh <checkout> : St. Jasper's washrooms and indoor lists as one landing, after the gym's and the outdoor places' (a minute and a half).
#   OWNER_YES="25 December 2026, 15:00 UTC" landing-indoors.sh <checkout>    where and when the owner said yes; the lists' comments name it
#   OWNER_YES=rehearsal landing-indoors.sh <checkout>                        tries it, and the comments say so
# The manner is landing.sh's (the campus session's docs/map-briefs/st_johns/scripts): it runs the thirteen lists below, from the folder above
# this one and with their seeds, on the checkout's maps/st_johns.json. It writes the map, the two records every map step rewrites, the lists
# under the next free step numbers and the changelog's lines. It commits nothing. No piece, test or picture has to come along.
# landing-indoors.tsv holds the map's content number before and after: after the gym's landing with and without Tide's flag, each with and
# without all the outdoor places. On a map with another number it stops and has written nothing; ANYWAY=1 goes on and says so.
# The third number there is the lists' own: each thing they change, as it was and as it is then. It is the same on every ground. So with any
# other choice of outdoor places the script can still say whether the lists do exactly what was checked, or something else.
#   landing-indoors.sh <checkout> table <map.json>... : adds those maps' lines, each called what its file is called (JOBS=3 at a time)
set -eo pipefail
T=$(cd "${1:?a checkout}" && pwd); shift; HERE=$(cd "$(dirname "$0")/.." && pwd); TABLE=$HERE/scripts/landing-indoors.tsv; D=$(mktemp -d)
B=docs/map-briefs/st_johns; M=maps/st_johns.json; RUN="node --experimental-transform-types --no-warnings"
LISTS="137:gym-lines 221:washroom-wexcombe 222:washroom-aldergrove 223:washroom-pryce 224:washroom-brennock 225:washroom-wexcombe-lamps 211:inside-pryce-ravelstone 212:inside-gym 213:inside-brennock 214:inside-wexcombe 215:inside-lantern-hall 216:inside-wexcombe-arch 217:inside-gym-office"
LOG="- St. Jasper's Military Academy: the washrooms in Wexcombe, Aldergrove and Harlan Pryce have white tile, mirrors and stalls with doors, and Brennock has a washroom on its top floor.
- St. Jasper's Military Academy: indoors, floorboards on Harlan Pryce's and Ravelstone's second floors, a trophy case in the gym's entry, class pennants and an honours board in Brennock, window seats over Wexcombe's arch, and a brick walk through the arch to the street."
# What a map holds, without its version id and release time: the Capacity session's content number (weigh.ts).
content() { node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const no=(k,v)=>k==="versionId"||k==="releasedAt"?undefined:v;console.log(require("crypto").createHash("sha256").update(JSON.stringify(d,no)).digest("hex").slice(0,12))' "$1"; }
# change <map before> <map after> : the lists' own number, over the things that differ, by their ids, and the ground's points, by their places
change() { node - "$1" "$2" <<'JS'
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(require('fs').readFileSync(f, 'utf8')));
const same = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
const things = (map) => { const { metadata, terrain: { heights, materials, ...terrain }, ...rest } = map, o = { terrain };
  for (const [k, v] of Object.entries({ ...rest, heights, materials })) if (Array.isArray(v)) v.forEach((e, i) => { o[`${k} ${e?.id ?? i}`] = e; }); else o[k] = v; return o; };
const x = things(a), y = things(b), keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].sort();
console.log(require('crypto').createHash('sha256').update(keys.map((k) => [k, same(x[k]), same(y[k])]).filter(([, p, q]) => p !== q).join('\n')).digest('hex').slice(0, 12));
JS
}
# apply <map in> <map out>
apply() { local x seed list a=$1 n=0; for x in $LISTS; do IFS=: read -r seed list <<< "$x"; n=$((n+1))
    SEED=$seed $RUN tools/maps/apply-steps.ts "$a" "$2.$n" "$HERE/steps-$list.json" > "$2.log" 2>&1 || { echo "STOPPED in steps-$list.json:"; grep -v '^ *at \|^$' "$2.log" | tail -3 | cut -c1-300; return 1; }; a=$2.$n; done; mv "$a" "$2"; rm -f "$2".[0-9]* "$2.log"; }

if [ "$1" = table ]; then
  shift; [ $# -gt 0 ] || { echo "table of which maps?"; exit 1; }; export HERE D LISTS RUN; export -f apply content change
  row() { local n o; n=$(basename "$1" .json); o=$D/$n; apply "$1" "$o" && printf '%s\t%s\t%s\t%s\n' "$(content "$1")" "$(content "$o")" "$(change "$1" "$o")" "$n" > "$o.row"; }; export -f row
  for f in "$@"; do printf '%s\0' "$(realpath "$f")"; done > "$D/maps"; cd "$T"; xargs -0 -P "${JOBS:-3}" -I{} bash -c 'row "$1"' _ {} < "$D/maps"
  { echo "# before	after	the lists' own	what is on the map before"; { cat "$D"/*.row; [ ! -f "$TABLE" ] || grep -v '^#' "$TABLE"; } | awk -F'\t' '!had[$1]++' | sort -t '	' -k4; } > "$D/new"; mv "$D/new" "$TABLE"; cat "$TABLE"; exit 0
fi

cd "$T"
case "$OWNER_YES" in
  "") echo "STOPPED: the owner has not said yes to the washrooms and the indoor lists. Once they have: OWNER_YES=\"where and when\"; to try it: OWNER_YES=rehearsal"; exit 1;;
  rehearsal) YES="a rehearsal, the owner has not said yes to placing it";;
  *) YES="the owner approved placing it ($OWNER_YES)";;
esac
[ -z "$(git status --porcelain -- $M CHANGELOG.md packages/shared/test $B)" ] || { echo "STOPPED: the map, the changelog, the tests or the map's folder already differ from the last commit"; exit 1; }
WAS=$(content $M); IFS=$'\t' read -r _ WANT _ WHAT <<< "$(grep "^$WAS	" "$TABLE" || true)"
if [ -n "$WANT" ]; then echo "The map before: $WAS, as checked ($WHAT)"; else echo "The map before is $WAS: it is not in landing-indoors.tsv"; fi
apply $M "$D/map.json" || { echo "nothing is written"; exit 1; }
IS=$(content "$D/map.json"); OWN=$(change $M "$D/map.json"); CHECKED=$(grep -v '^#' "$TABLE" | cut -f3 | sort -u)
if [ "$OWN" = "$CHECKED" ]; then echo "The lists change exactly what they were checked to change ($OWN)"; else echo "The lists change something else than they were checked to change ($OWN, not $(echo $CHECKED))"; WANT=; fi
if [ "$IS" = "$WANT" ]; then echo "The map after: $IS, as checked"; else echo "The map after is $IS${WANT:+, the checks were made on $WANT}"; [ -n "$ANYWAY" ] || { echo "STOPPED (ANYWAY=1 goes on); nothing is written, the map is $D/map.json"; exit 1; }; fi
cp "$D/map.json" $M; k=0; n=$(wc -w <<< "$LISTS"); N=$(ls $B | sed -nE 's/^steps-([0-9]+)-.*/\1/p' | sort -n | tail -1)
for x in $LISTS; do IFS=: read -r seed list <<< "$x"; k=$((k+1)); python3 - "$HERE/steps-$list.json" "$B/steps-$((N+k))-$list.json" "St. Jasper's step $((N+k)) (SEED=$seed), list $k of $n of the landing of the washrooms and the indoor lists, drafted and checked by the Athletics session; $YES. " <<'PY'
import json, re, sys
a, b, head = sys.argv[1:]; s = open(a).read(); d = json.loads(s); what = re.sub(r' SEED=\d+\.$', '', re.sub(r'^NOT APPLIED[^:]*: ', '', d['$comment']))
s, m = re.subn(r'"\$comment"\s*:\s*"(?:[^"\\]|\\.)*"', lambda _: '"$comment": ' + json.dumps(head + what[0].upper() + what[1:], ensure_ascii=False), s, count=1)
assert m == 1 and json.loads(s)['steps'] == d['steps']; open(b, 'w').write(s); print(b.split('/')[-1], len(d['steps']), 'steps')
PY
done
$RUN tools/maps/paint-looks.ts --write > "$D/looks.log" 2>&1 || { echo "FAILED: paint-looks.ts --write"; tail -4 "$D/looks.log"; exit 1; }
UPDATE_PART_INDEX=1 node node_modules/vitest/vitest.mjs run packages/shared/test/setPiecePartIndex.test.ts --maxWorkers=1 > "$D/index.log" 2>&1 || { echo "FAILED: the part index"; tail -6 "$D/index.log"; exit 1; }
LOG="$LOG" python3 - <<'PY'
import os
s = open('CHANGELOG.md').read(); a = '## Unreleased\n'; assert s.count(a) == 1; open('CHANGELOG.md', 'w').write(s.replace(a, a + os.environ['LOG'] + '\n'))
PY
echo "In this checkout, not committed:"; git status --short -- $M CHANGELOG.md packages/shared $B
