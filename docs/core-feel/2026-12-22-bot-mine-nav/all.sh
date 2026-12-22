#!/bin/bash
# The whole comparison on matched seeds: every variant, both ways round (SWAP), on every cell. P = processes at a time.
cd "$(dirname "$0")"; D=$PWD; mkdir -p out-25 out-29
job() { arm=$1 map=$2 mode=$3 swap=$4 seeds=$5; O=$D/out-${seeds%%,*}/$arm-$map-$mode-$swap; [ -s $O.json ] && return
  L=$D/layout-$map$([ $mode = ctf ] && echo -ctf).json
  cd $D/../../../packages/server && ARM=$arm LAYOUT=$L SWAP=$swap OUT=$O.counters.json npx tsx $D/run.ts $map --mode=core.$mode --seeds=$seeds --seconds=180 --quiet --json=$O.json > $O.log 2>&1 || echo "FAIL $O"; }
export -f job; export D
for s in 25,26,27,28 29,30,31,32; do for c in "riot_junction koth" "runway_nine koth" "iron_compound koth" "riot_junction ctf" "runway_nine ctf"; do echo none $c 0 $s; for a in main own shoot round both; do echo $a $c 0 $s; echo $a $c 1 $s; done; done; done | xargs -P ${P:-3} -L 1 bash -c 'job "$@"' _
echo DONE
