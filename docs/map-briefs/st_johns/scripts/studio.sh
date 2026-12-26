#!/bin/bash
# studio.sh <tree> <studio folder> <high|low> <port>: serve that checkout's client and photograph every request in the folder (studio.mjs)
HERE=$(cd "$(dirname "$0")" && pwd); TREE=$1; export STUDIO=$2 GRAPHICS=$3 PPORT=$4; mkdir -p "$STUDIO"
cat > "$TREE/packages/client/vite.scratch.ts" <<CONFIG
import { mergeConfig } from 'vite';
import base from './vite.config.ts';
export default mergeConfig(base as object, { cacheDir: process.env.STUDIO + '/vite-cache', server: { host: '127.0.0.1', port: Number(process.env.PPORT), strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
CONFIG
cd "$TREE/packages/client" || exit 1
node node_modules/vite/bin/vite.js --config vite.scratch.ts > "$STUDIO/serve.log" 2>&1 &
SP=$!
for i in $(seq 60); do curl -s -o /dev/null http://127.0.0.1:$PPORT/ && break; sleep 1; done
node "$HERE/studio.mjs" http://127.0.0.1:$PPORT
kill $SP; wait $SP 2>/dev/null
echo "studio over"
