#!/bin/bash
# The game's own look for places a bot can't leave (nav-audit), for check.sh: traps.sh <map.json>, run in a checkout. Fails when it finds one and also when
# the map can't be opened there: the tool itself then says "0 traps", because it looked at nothing.
t=$(cd packages/server && node node_modules/tsx/dist/cli.mjs src/tools/nav-audit.ts "$1" 2>&1 | grep -v '^$')
echo "$t"
echo "$t" | tail -1 | grep -q ': 0 traps, 0 errors' && ! echo "$t" | grep -q 'does not load'
