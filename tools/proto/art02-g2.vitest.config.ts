// PROTO ART02-G2: runs only tools/proto/art02-g2-map.test.ts (the picture fixture's map), never part of the suite.
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/proto/art02-g2-map.test.ts'], testTimeout: 60000 } });
