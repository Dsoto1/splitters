#!/bin/bash
# As bots play (free), and with every shutter and lockdown button pressed as players could (press).
cd "$(dirname "$0")"; D=$PWD; mkdir -p out/m
job() { a=$1 m=$2 mode=$3; O=$D/out/m/$a-$m-$mode; [ -s $O.json ] && return
  cd $D/../../../packages/server; [ $a = press ] && export PRESS=1
  OUT=$O.json npx tsx $D/doors.ts $m --mode=core.$mode --seeds=1,2 --seconds=180 --quiet > $O.log 2>&1 || echo "FAIL $O"; }
export -f job; export D
{ for m in st_johns:tdm,koth,ctf,elim riot_junction:tdm,koth,ctf,bomb neon_galleria:tdm,koth,ctf ironhold_prison:tdm,koth,ctf,bomb,hostage sandfall_colosseum:tdm,koth,ctf fernwood_moon:tdm,koth,ctf,bomb; do
  for x in $(echo ${m#*:} | tr , ' '); do echo free ${m%%:*} $x; done; done
  for x in tdm koth ctf; do echo press neon_galleria $x; done; for x in tdm koth ctf bomb hostage; do echo press ironhold_prison $x; done; } | xargs -P ${P:-1} -L 1 bash -c 'job "$@"' _
echo DOORS-DONE
