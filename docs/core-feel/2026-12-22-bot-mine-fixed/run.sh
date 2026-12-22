#!/bin/bash
# run.sh <arm> <map> <swap 0|1> <seeds> [mode]: arm none | main | own | shoot | round | both | ignore
cd "$(dirname "$0")/../../.."; D=$PWD/docs/core-feel/2026-12-22-bot-mine-fixed; arm=$1 map=$2 swap=$3 seeds=$4 mode=${5:-koth}
O=$D/${6:-out}/$arm-$map-$mode-$swap; mkdir -p $D/${6:-out}
rule=$arm; [ $arm = main -o $arm = none ] && rule=
[ $arm = none ] || export LAYOUT=$D/layout-$map.json
export BOT_MINE_RULE=$rule SWAP=$swap OUT=$O.counters.json
cd packages/server && NODE_OPTIONS="--import file://$D/preload.mjs" npx tsx src/tools/bot-report.ts $map --mode=core.$mode --seeds=$seeds --seconds=180 --quiet --json=$O.json > $O.log 2>&1
