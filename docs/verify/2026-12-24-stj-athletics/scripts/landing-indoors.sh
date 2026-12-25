#!/bin/bash
# landing-indoors.sh <checkout> : St. Jasper's washrooms and indoor lists as one landing, any time after the gym's (two minutes).
#   OWNER_YES="25 December 2026, 15:00 UTC" landing-indoors.sh <checkout>    where and when the owner said yes; the lists' comments name it
#   OWNER_YES=rehearsal landing-indoors.sh <checkout>                        tries it, and the comments say so
# The manner is landing.sh's (the campus session's docs/map-briefs/st_johns/scripts): it runs the thirteen lists below, from the folder above
# this one and with their seeds, on the checkout's maps/st_johns.json. It writes the map, the two records every map step rewrites, the lists
# under the next free step numbers and the changelog's lines. It commits nothing. No piece, test or picture has to come along.
# Is Lantern Hall's north porch in stone already (the Architecture session's list "places"), their one step for my new lintel there goes along
# as the fourteenth (steps-places-lantern-door.json, a copy of theirs). If "places" comes later, their own script sees to it.
# landing-indoors.tsv holds the lists' own number: what they change, part by part, and on what. It is the same on every map they fit on,
# whatever has landed before them or changed on the same buildings. With another number the script stops and has written nothing; ANYWAY=1 goes
# on and says so. Then it counts the map against its limits, and stops over one.
#   landing-indoors.sh <checkout> own <map.json>... : works the number out on each of those maps (JOBS=3 at a time), writes it if all agree
set -eo pipefail
T=$(cd "${1:?a checkout}" && pwd); shift; HERE=$(cd "$(dirname "$0")/.." && pwd); OWN=$HERE/scripts/landing-indoors.tsv; D=$(mktemp -d)
B=docs/map-briefs/st_johns; M=maps/st_johns.json; RUN="node --experimental-transform-types --no-warnings"
LISTS="137:gym-lines 221:washroom-wexcombe 222:washroom-aldergrove 223:washroom-pryce 224:washroom-brennock 225:washroom-wexcombe-lamps 211:inside-pryce-ravelstone 212:inside-gym 213:inside-brennock 214:inside-wexcombe 215:inside-lantern-hall 216:inside-wexcombe-arch 217:inside-gym-office"
PORCH=210:places-lantern-door STONE=block_e640e7rjr7 # and the mark that "places" is on the map: its first slab
LOG="- St. Jasper's Military Academy: the washrooms in Wexcombe, Aldergrove and Harlan Pryce have white tile, mirrors and stalls with doors, and Brennock has a washroom on its top floor.
- St. Jasper's Military Academy: indoors, floorboards on Harlan Pryce's and Ravelstone's second floors, a trophy case in the gym's entry, class pennants and an honours board in Brennock, window seats over Wexcombe's arch, and a brick walk through the arch to the street."
# What a map holds, without its version id and release time: the Capacity session's content number (weigh.ts).
content() { node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const no=(k,v)=>k==="versionId"||k==="releasedAt"?undefined:v;console.log(require("crypto").createHash("sha256").update(JSON.stringify(d,no)).digest("hex").slice(0,12))' "$1"; }
# change <map before> <map after> [list] : the number of what differs, by the things' ids (the ground's points by their places). A block or a prop
# counts whole, as it was and what is new about it; of a building's own record (overrides) only each part these lists hide, paint or choose, since
# other landings write there too. "list" prints it all.
change() { node - "$@" <<'JS'
const [a, b] = process.argv.slice(2, 4).map((f) => JSON.parse(require('fs').readFileSync(f, 'utf8')));
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v) => JSON.stringify(v, (_, x) => (plain(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
const things = (map) => { const { metadata, terrain: { heights, materials, ...terrain }, ...rest } = map, o = { terrain };
  for (const [k, v] of Object.entries({ ...rest, heights, materials })) if (Array.isArray(v)) v.forEach((e, i) => { o[`${k} ${e?.id ?? i}`] = e; }); else o[k] = v; return o; };
const out = [], keys = (p, q) => [...new Set([...Object.keys(p), ...Object.keys(q)])].sort();
const diff = (p, q, at) => {
  if (text(p) === text(q)) return;
  if (plain(p ?? {}) && plain(q ?? {})) for (const k of keys(p ?? {}, q ?? {})) diff(p?.[k], q?.[k], `${at} ${k}`);
  else if (at.endsWith(' hide')) out.push(`${at}: -${text((p ?? []).filter((n) => !(q ?? []).includes(n)))} +${text((q ?? []).filter((n) => !(p ?? []).includes(n)))}`);
  else out.push(`${at}: ${text(p)} > ${text(q)}`);
};
const x = things(a), y = things(b);
for (const k of keys(x, y)) {
  if (text(x[k]) === text(y[k])) continue;
  if (!(k in x) || !(k in y)) { out.push(`${k in y ? '+' : '-'} ${k} ${text(y[k] ?? x[k])}`); continue; }
  if (plain(x[k]) && x[k].id) { const { overrides, ...is } = x[k]; out.push(`${k} is ${text(is)}`); }
  diff(x[k], y[k], k);
}
console.log(process.argv[4] === 'list' ? out.join('\n') : require('crypto').createHash('sha256').update(out.join('\n')).digest('hex').slice(0, 12));
JS
}
# apply <map in> <map out> <seed:list>... : the lists with their seeds, one after the other
apply() { local x seed list a=$1 to=$2 n=0; shift 2; for x in "$@"; do IFS=: read -r seed list <<< "$x"; n=$((n+1))
    SEED=$seed $RUN tools/maps/apply-steps.ts "$a" "$to.$n" "$HERE/steps-$list.json" > "$to.log" 2>&1 || { echo "STOPPED in steps-$list.json:"; grep -v '^ *at \|^$' "$to.log" | tail -3 | cut -c1-300; return 1; }
    [ $n = 1 ] || rm -f "$a"; a=$to.$n; done; mv "$a" "$to"; rm -f "$to.log"; }
stone() { grep -q "\"$STONE\"" "$1"; }
# limits <map> : its counts against the map's limits (the team's counts.ts, with this checkout's pieces); fails over one
limits() { sed "s|new URL('../../../', import.meta.url).href|'file://$T/'|" "$HERE/../../coordination/2026-12-24-stj-team/counts.ts" > "$D/counts.ts"; $RUN "$D/counts.ts" "$1" > "$D/counts.txt" || true
  awk -F' [|] ' 'NR==2 && $5 ~ /^[0-9]/ {ok=1; printf "Against the limits: %s of 3000 solid blocks, %s of 1500 props, %s of 120 kinds, %s of 256 lights, %s of 136 draws\n", $1, $2, $3, $4, $5} /OVER/ {bad=1} END {if (!ok) print "The map could not be counted"; exit !ok || bad}' "$D/counts.txt"; }

if [ "$1" = own ]; then
  shift; [ $# -gt 0 ] || { echo "on which maps?"; exit 1; }; export T HERE D LISTS PORCH STONE RUN; export -f apply change stone
  row() { local o; o=$D/$(basename "$1" .json); apply "$1" "$o" $LISTS || return 1; printf 'the lists\t%s\t%s\n' "$(change "$1" "$o")" "$(basename "$1")" > "$o.row"
    if stone "$1"; then apply "$o" "$o.porch" $PORCH && printf 'the porch\t%s\t%s\n' "$(change "$o" "$o.porch")" "$(basename "$1")" >> "$o.row"; fi; }; export -f row
  for f in "$@"; do printf '%s\0' "$(realpath "$f")"; done > "$D/maps"; cd "$T"; xargs -0 -P "${JOBS:-3}" -I{} bash -c 'row "$1"' _ {} < "$D/maps"; sort "$D"/*.row
  [ "$(cat "$D"/*.row | cut -f1,2 | sort -u | wc -l)" = "$(cat "$D"/*.row | cut -f1 | sort -u | wc -l)" ] || { echo "they don't agree; nothing is written, the maps are in $D"; exit 1; }
  { echo "# what	its own number	how many maps it was worked out on"; cat "$D"/*.row | cut -f1,2 | sort | uniq -c | awk '{n=$1; $1=""; print substr($0,2) "\t" n}' | sed 's/^\(the [a-z]*\) /\1\t/'; } > "$D/new"; mv "$D/new" "$OWN"; rm -r "$D"; echo; cat "$OWN"; exit 0
fi

cd "$T"
case "$OWNER_YES" in
  "") echo "STOPPED: the owner has not said yes to the washrooms and the indoor lists. Once they have: OWNER_YES=\"where and when\"; to try it: OWNER_YES=rehearsal"; exit 1;;
  rehearsal) YES="a rehearsal, the owner has not said yes to placing it";;
  *) YES="the owner approved placing it ($OWNER_YES)";;
esac
[ -z "$(git status --porcelain -- $M CHANGELOG.md packages/shared/test $B)" ] || { echo "STOPPED: the map, the changelog, the tests or the map's folder already differ from the last commit"; exit 1; }
# checked <what> <map before> <map after> : is it exactly what was checked?
checked() { local is want; is=$(change "$2" "$3"); want=$(awk -F'\t' -v w="$1" '$1==w {print $2}' "$OWN")
  if [ "$is" = "$want" ]; then echo "$4 exactly what was checked ($is)"; else echo "$4 something else than was checked ($is, not $want)"; [ -n "$ANYWAY" ] || { echo "STOPPED (ANYWAY=1 goes on); nothing is written, the map is $3"; return 1; }; fi; }
echo "The map before: $(content $M)"
apply $M "$D/lists.json" $LISTS || { echo "nothing is written"; exit 1; }
checked "the lists" $M "$D/lists.json" "The lists change" || exit 1
if stone $M; then
  LISTS="$LISTS $PORCH"; apply "$D/lists.json" "$D/map.json" $PORCH || { echo "nothing is written"; exit 1; }
  checked "the porch" "$D/lists.json" "$D/map.json" "Lantern Hall's porch is in stone already; the step for its new lintel changes" || exit 1
else cp "$D/lists.json" "$D/map.json"; fi
echo "The map after: $(content "$D/map.json")"
limits "$D/map.json" || { echo "STOPPED; nothing is written, the map is $D/map.json"; exit 1; }
cp "$D/map.json" $M; k=0; n=$(wc -w <<< "$LISTS"); N=$(ls $B | sed -nE 's/^steps-([0-9]+)-.*/\1/p' | sort -n | tail -1)
for x in $LISTS; do IFS=: read -r seed list <<< "$x"; k=$((k+1)); python3 - "$HERE/steps-$list.json" "$B/steps-$((N+k))-$list.json" "St. Jasper's step $((N+k)) (SEED=$seed), list $k of $n of the landing of the washrooms and the indoor lists. As drafted and checked; $YES. " <<'PY'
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
rm -r "$D"; echo "In this checkout, not committed:"; git status --short -- $M CHANGELOG.md packages/shared $B
