#!/bin/bash
# Team damage on: whom do mines hurt, and by whose doing? From this folder: TREE=<checkout> ARM=main|own|both SEEDS=25,26,27,28 OUTD=<dir> ff.sh
# (the script is copied into the tree's docs/core-feel/zz-mine, which is never committed). Two jobs at a time.
D="$(cd "$(dirname "$0")" && pwd)"; Z=$TREE/docs/core-feel/zz-mine; mkdir -p $Z $OUTD; cp $D/run.ts $Z/; cd $TREE/packages/server
for m in riot_junction runway_nine; do for w in 0 1; do echo $m $w; done; done | xargs -P ${P:-2} -L1 bash -c 'O=$OUTD/$ARM-$2-koth-$3-${SEEDS%%,*}; FF=on LAYOUT=$0/layout-$2.json SWAP=$3 OUT=$O.counters.json npx tsx $1/run.ts $2 --mode=core.koth --seeds=$SEEDS --seconds=180 --quiet --json=$O.json > $O.log 2>&1 || echo "FAIL $O"' $D $Z
echo "DONE $ARM $SEEDS"
