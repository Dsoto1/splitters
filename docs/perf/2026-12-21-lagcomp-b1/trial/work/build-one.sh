#!/bin/bash
# One client build at an exact commit in a free worktree (REPO); its dist moves to dists/ here.  build-one.sh <sha> <name>
set -euo pipefail
W=${REPO:-/home/user/wt-sceneret}
OUT=$(cd "$(dirname "$0")/.." && pwd)/dists/$2
cd "$W"
[ -z "$(git status --porcelain)" ] || { echo "worktree not clean"; exit 1; }
git checkout --quiet --detach "$1"
[ "$(git rev-parse HEAD)" = "$1" ] || { echo "HEAD is not $1"; exit 1; }
echo "HEAD $(git rev-parse HEAD) (short $(git rev-parse --short HEAD)), clean: $(git status --porcelain | wc -l) changes"
time pnpm build
[ -z "$(git status --porcelain)" ] || { echo "the build changed the worktree"; git status --short; }
rm -rf "$OUT"; mkdir -p "$(dirname "$OUT")"
mv packages/client/dist "$OUT"
du -sh "$OUT"; find "$OUT" -type f | wc -l
