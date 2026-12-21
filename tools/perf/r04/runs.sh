#!/bin/bash
cd /tmp/claude-0/s/635851531484/scratchpad/r04
export CHROMIUM=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome WARM_S=20 MEAS_S=60
P=5310
for r in cap60-1 cap0-1 cap60-2 cap0-2 cap60-3 cap0-3; do c=${r%-*}; c=${c#cap}; echo "== $r $(date -u +%H:%M)"; MAP=st_johns BOTS=64 CAP=$c timeout 1500 node cbrun.mjs /home/user/wt-mainv $PWD/dist $P sj-$r.json 2>&1 | grep '^{'; P=$((P+1)); done
echo "== control $(date -u +%H:%M)"; MAP=sandgate BOTS=8 CAP=60 timeout 1500 node cbrun.mjs /home/user/wt-mainv $PWD/dist $P ctl-sandgate-cap60.json 2>&1 | grep '^{'
echo RUNS-DONE
