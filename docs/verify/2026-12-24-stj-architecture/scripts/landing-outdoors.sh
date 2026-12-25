#!/bin/bash
# landing-outdoors.sh <checkout> <what…> : St. Jasper's outdoor lists, whole, on top of the buildings' landings (about half a minute each).
#   what: walks, beds, roads, post-office, planting, drill; grounds = walks and beds; all = the six, always taken in that order.
#   APPROVED="25 December 2026, 09:00 UTC" landing-outdoors.sh <checkout> walks roads
# The manner is landing.sh's (the campus session's docs/map-briefs/st_johns/scripts): it runs the step lists of the folder above this
# one with their seeds on the checkout's maps/st_johns.json, and writes the map, the two records every map step rewrites, the lists
# under the next free step numbers and the changelog's lines. It commits nothing.
# The owner may say yes to some of the six and no to others: landing-outdoors.tsv holds the map's content number before and after each,
# for every choice, on the map Harlan Pryce's landing leaves (06765305f049). A map with another number stops it before anything is
# written; ANYWAY=1 goes on and says so. Only planting leans on another one: it needs walks (the long house's drive).
# Without APPROVED it is a rehearsal, and the lists say so in their first line.
#   landing-outdoors.sh <checkout> table : works the numbers out again from the checkout's map (6 minutes), after a change before them;
#   KEEP=<folder> keeps the 47 maps, each under its content number.
set -eo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd); T=$(cd "${1:?a checkout}" && pwd); shift; [ $# -gt 0 ] || { echo "what: walks, beds, roads, post-office, planting, drill, grounds or all"; exit 1; }
TABLE=$HERE/scripts/landing-outdoors.tsv; ORDER="walks beds roads post-office planting drill"; D=$(mktemp -d); B=docs/map-briefs/st_johns; M=maps/st_johns.json
RUN="node --experimental-transform-types --no-warnings"
lists() { case $1 in # seed:file
  walks) echo "141:walks 142:walk-gym 146:oak";;
  beds) echo "143:beds-mulch 149:beds-mulch-2 144:beds-plants 145:beds-flowers 147:cairn-flowers";;
  roads) echo "201:roads";;
  post-office) echo "203:post-office 206:post-office-drives";;
  planting) echo "204:planting";;
  drill) echo "205:drill";; esac; }
line() { case $1 in # what a player notices
  walks) echo "- St. Jasper's Military Academy: the walks lead up to the doors they used to stop short of, and the gym's front door has a walk of its own.";;
  beds) echo "- St. Jasper's Military Academy: shrubs and tufts grow in strips of mulch along the walls of the halls, with white flowers beside the doors, and the cairn's bed has real flowers.";;
  roads) echo "- St. Jasper's Military Academy: the white concrete is gone. The middle road and the loop round the cairn are brick, the houses' drives brown gravel.";;
  post-office) echo "- St. Jasper's Military Academy: the post office is a new brick building with a public hall, a counter and a sorting room.";;
  planting) echo "- St. Jasper's Military Academy: the six houses have gardens, drives that end at them and a hedge or two, low stone walls close the streets' ends, and there is an orchard on the north-west lawn and more trees by DeVarne and the gym.";;
  drill) echo "- St. Jasper's Military Academy: an assault course stands along the west side of the drill field.";; esac; }
# What a map holds, without its version id and release time: the Capacity session's content number (weigh.ts).
content() { node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const no=(k,v)=>k==="versionId"||k==="releasedAt"?undefined:v;console.log(require("crypto").createHash("sha256").update(JSON.stringify(d,no)).digest("hex").slice(0,12))' "$1"; }
# apply <what> <in.json> <out.json> : all lists of one of the six
apply() { local x seed list a=$2 n=0; for x in $(lists "$1"); do IFS=: read -r seed list <<< "$x"; n=$((n+1))
    SEED=$seed $RUN tools/maps/apply-steps.ts "$a" "$3.$n" "$HERE/steps-$list.json" > "$3.log" 2>&1 || { echo "STOPPED in steps-$list.json:"; grep -v '^ *at \|^$' "$3.log" | tail -3 | cut -c1-300; return 1; }; a=$3.$n; done; mv "$a" "$3"; rm -f "$3".[0-9]*; }
cd "$T"

if [ "$1" = table ]; then # every choice of the six, from the checkout's map
  cp $M "$D/0.json"; : > "$D/table"
  grow() { # <map> <what went before> <what may still come>
    local map=$1 had=$2 w rest=$3 out c0 c1; for w in $3; do rest=${rest#"$w"}; rest=${rest# }
      [ $w = planting ] && case " $had " in *" walks "*) ;; *) continue;; esac
      out="$D/$(echo "$had $w" | tr -d ' ').json"; apply $w "$map" "$out"; c0=$(content "$map"); c1=$(content "$out")
      printf '%s\t%s\t%s\t%s\n' "$c0" $w "$c1" "$(echo $had $w)" >> "$D/table"; grow "$out" "$had $w" "$rest"; if [ -n "$KEEP" ]; then mv "$out" "$KEEP/$c1.json"; else rm -f "$out"; fi; done; }
  grow "$D/0.json" "" "$ORDER"
  { echo "# before	what	after	on the map then"; cat "$D/table"; } > "$TABLE"; echo "$(grep -vc '^#' "$TABLE") lines in $TABLE"; exit 0
fi

WHAT=" $* "; WHAT=${WHAT/ all / $ORDER }; WHAT=${WHAT/ grounds / walks beds }
for w in $WHAT; do case " $ORDER " in *" $w "*) ;; *) echo "no such list: $w"; exit 1;; esac; done
[ -z "$(git status --porcelain -- $M CHANGELOG.md packages/shared/test $B)" ] || { echo "STOPPED: the map, the changelog, the tests or the map's folder already differ from the last commit"; exit 1; }
cp $M "$D/0.json"; now="$D/0.json"; DONE=""
for w in $ORDER; do case "$WHAT" in *" $w "*) ;; *) continue;; esac
  c=$(content "$now"); want=$(awk -F'\t' -v c="$c" -v w="$w" '$1==c && $2==w {print $3}' "$TABLE")
  [ -n "$want" ] || { echo "$w: the map before is $c, and no check was made on it"; [ -n "$ANYWAY" ] || { echo "STOPPED (ANYWAY=1 goes on); nothing is written"; exit 1; }; }
  apply $w "$now" "$D/$w.json" || { echo "nothing is written"; exit 1; }
  now="$D/$w.json"; got=$(content "$now"); if [ "$got" = "$want" ]; then echo "$w: $c -> $got, as checked"; else echo "$w: $c -> $got${want:+, the checks were made on $want}"; [ -n "$ANYWAY" ] || { echo "STOPPED (ANYWAY=1 goes on); nothing is written"; exit 1; }; fi
  DONE="$DONE $w"
done
cp "$now" $M; N=$(ls $B | sed -nE 's/^steps-([0-9]+)-.*/\1/p' | sort -n | tail -1)
[ -n "$APPROVED" ] || echo "REHEARSAL: no APPROVED given, the lists say so"
for w in $DONE; do k=0; n=$(lists $w | wc -w); for x in $(lists $w); do IFS=: read -r seed list <<< "$x"; k=$((k+1)); N=$((N+1))
  APPROVED=$APPROVED python3 - "$HERE/steps-$list.json" "$B/steps-$N-$list.json" $N "$seed" $k $n $w <<'PY'
import json, os, sys
a, b, N, seed, k, n, w = sys.argv[1:]; d = json.load(open(a)); steps = d['steps'] if isinstance(d, dict) else d; ok = os.environ.get('APPROVED')
c = f"St. Jasper's step {N} (SEED={seed}), list {k} of {n} of the outdoor landing \"{w}\". Drafted and checked by the Architecture session (docs/verify/2026-12-24-stj-architecture on wip/stj-architecture). " + (f"The owner approved placing it ({ok})." if ok else "REHEARSAL: the owner has not approved placing it; not to be committed.")
json.dump({'$comment': c, 'steps': steps}, open(b, 'w'), ensure_ascii=False, indent=1); open(b, 'a').write('\n'); print(' ', b.split('/')[-1], len(steps), 'steps')
PY
done; done
$RUN tools/maps/paint-looks.ts --write > "$D/looks.log" 2>&1 || { echo "FAILED: paint-looks.ts --write"; tail -4 "$D/looks.log"; exit 1; }
UPDATE_PART_INDEX=1 node node_modules/vitest/vitest.mjs run packages/shared/test/setPiecePartIndex.test.ts --maxWorkers=1 > "$D/index.log" 2>&1 || { echo "FAILED: the part index"; tail -6 "$D/index.log"; exit 1; }
LOG=$(for w in $DONE; do line $w; done) python3 - <<'PY'
import os
s = open('CHANGELOG.md').read(); a = '## Unreleased\n'; assert s.count(a) == 1; open('CHANGELOG.md', 'w').write(s.replace(a, a + os.environ['LOG'] + '\n'))
PY
echo "In this checkout, not committed:"; git status --short -- $M CHANGELOG.md packages/shared content/setpieces $B
