import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
import { test } from 'vitest';
import { loadMap } from '../../src/map/validate.ts';
import { readFileSync } from 'node:fs';
test('v', () => {
  const r = loadMap(readFileSync('/home/user/wt-art-proto/maps/art01_study.json', 'utf8'));
  require('node:fs').writeFileSync('/tmp/claude-0/-home-user/99559628-4a1b-594f-bb6f-7638c8757e80/scratchpad/val.json', JSON.stringify(r.ok ? 'OK' : r).slice(0, 4000));
});
