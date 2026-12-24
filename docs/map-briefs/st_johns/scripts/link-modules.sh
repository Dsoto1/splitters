#!/bin/bash
# link-modules.sh <tree> [repository]: share the installed packages with a scratch checkout (never pnpm install or rm -r through these links)
T=$1; R=${2:-$(git -C "$(dirname "$0")" rev-parse --show-toplevel)}; [ -d "$T/packages" ] || exit 1
[ -e $T/node_modules ] || ln -s $R/node_modules $T/node_modules
for p in shared host; do [ -e $T/packages/$p/node_modules ] || ln -s $R/packages/$p/node_modules $T/packages/$p/node_modules; done
for p in client server; do mkdir -p $T/packages/$p/node_modules/@tiletrigger; for e in $(ls -A $R/packages/$p/node_modules); do [ "$e" = "@tiletrigger" ] && continue; [ -e $T/packages/$p/node_modules/$e ] || ln -s $R/packages/$p/node_modules/$e $T/packages/$p/node_modules/$e; done
for q in $(ls -A $R/packages/$p/node_modules/@tiletrigger); do [ -e $T/packages/$p/node_modules/@tiletrigger/$q ] || ln -s $T/packages/$q $T/packages/$p/node_modules/@tiletrigger/$q; done; done
echo linked
