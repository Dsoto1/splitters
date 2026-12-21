// RECUR-TEAMS-a study: runs tools/proto's measuring scripts with vitest (not part of the suite: the root config's
// include doesn't reach tools/proto). VITEST_MAX_WORKERS=1 pnpm exec vitest run -c tools/proto/vitest.proto.config.ts
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@tiletrigger/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)) } },
  test: { include: ['tools/proto/**/*.measure.ts'], testTimeout: 3_600_000 },
});
