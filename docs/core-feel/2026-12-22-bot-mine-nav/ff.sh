#!/bin/bash
# Team damage on: whom do mines hurt? Today, friendly rule only, both rules; the same layouts and seeds, sides swapped.
cd "$(dirname "$0")"; D=$PWD; mkdir -p out-ff
for s in 25,26,27,28 29,30,31,32; do for m in riot_junction runway_nine; do for a in main both own; do for w in 0 1; do O=$D/out-ff/$a-$m-koth-$w-${s%%,*}; [ -s $O.json ] && continue
  (cd ../../../packages/server && FF=on ARM=$a LAYOUT=$D/layout-$m.json SWAP=$w OUT=$O.counters.json npx tsx $D/run.ts $m --mode=core.koth --seeds=$s --seconds=180 --quiet --json=$O.json > $O.log 2>&1) || echo "FAIL $O"
done; done; done; done; echo FF-DONE
