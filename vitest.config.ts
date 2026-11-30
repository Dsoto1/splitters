import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { soundManifestPlugin } from './packages/client/soundManifestPlugin.ts';

export default defineConfig({
  // content/sounds.json as the client sees it, and the Weapon Manager's `virtual:sound-labels` (soundManifestPlugin.ts).
  plugins: [soundManifestPlugin(fileURLToPath(new URL('./content/sounds.json', import.meta.url)))],
  test: {
    include: ['packages/*/test/**/*.test.ts', 'tools/ci/test/**/*.test.mjs', 'tools/content/test/**/*.test.mjs'],
    testTimeout: 20000,
  },
});
