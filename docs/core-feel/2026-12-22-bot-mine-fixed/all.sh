#!/bin/bash
# The whole comparison, 3 matches' processes at a time. The no-mine arm needs no swap.
cd "$(dirname "$0")"
{ for s in ${SEEDS:-1,2,3,4 5,6,7,8}; do for m in ${MAPS:-riot_junction runway_nine}; do echo none $m 0 $s; for a in ${ARMS:-main own shoot round both ignore}; do for w in 0 1; do echo $a $m $w $s; done; done; done; done; } > jobs.txt
xargs -P 3 -L 1 bash -c 'O=${OUTP:-out}-$(echo $3 | cut -d, -f1); ./run.sh $0 $1 $2 $3 koth $O' < jobs.txt
