// PROTO AS-B5-WEAR: runs only tools/proto/asb5-g2-map.test.ts (the fixture's maps), never part of the suite.
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/proto/asb5-g2-map.test.ts'], testTimeout: 60000 } });
