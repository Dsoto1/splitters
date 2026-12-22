// PROTO AS-B5/B6 JADE-D: runs only tools/proto/asb5-jaded-map.test.ts (the review fixture's map), never part of the suite.
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/proto/asb5-jaded-map.test.ts'], testTimeout: 60000 } });
