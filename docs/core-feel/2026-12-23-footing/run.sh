# run.sh <worktree> <arm>
S=/tmp/claude-0/s/635851531484/scratchpad/foot; cd $1; O=$S/$2; mkdir -p $O; git log -1 --format=%H > $O/sha
seq 1 16 | nice xargs -P3 -I{} sh -c "packages/server/node_modules/.bin/tsx tools/bots/zz-walk.ts sky_islands --seeds={} --cap=8 --dump > $O/sky-{}.txt 2> $O/sky-{}.err"
seq 1 24 | nice xargs -P3 -I{} sh -c "pnpm -s bot-report diamond_park --mode=core.ctf --seeds={} --seconds=90 --json=$O/park-{}.json > $O/park-{}.txt 2>&1"
seq 1 12 | nice xargs -P3 -I{} sh -c "pnpm -s bot-report iron_maw --mode=core.ctf --seeds={} --seconds=240 --json=$O/maw-{}.json > $O/maw-{}.txt 2>&1"
date -u > $O/done
