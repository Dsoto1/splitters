// PROTO ART03-G1: runs only tools/proto/art03-g1-map.test.ts (the picture fixture's map), never part of the suite.
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/proto/art03-g1-map.test.ts'], testTimeout: 60000 } });
