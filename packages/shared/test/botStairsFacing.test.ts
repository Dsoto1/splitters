import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { angleDelta } from '../src/math.ts';
import { initPhysics, loadMap, rulesForMode } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { CORE_BOT_PROFILES } from '../src/bots/profile.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Owner, 2026-11-29: "some bots navigate stairs by walking backwards on the 2nd half going down". A glance (the more
// open side: a switchback's well, the flight above) turned the look, and the body with it, back up the stairs while the
// bot walked down. On stairs the look now keeps within STAIR_LOOK_RAD of the way it goes (BotBrain.lookAlongPath).
// Every core personality (careful ones check corners, and glance more). The stair at the west end of St. Jasper's Harlan Pryce hall: a switchback from the 2nd floor (y 8) down to the 1st (y 4): +z, landing, -z.
it('a bot going down a switchback stair faces the way it walks, both flights', () => {
  const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('St. Jasper\'s does not load');
  let samples = 0;
  let secondFlight = 0;
  let worst = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const match = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, seed);
    const c = match.addBot('b', CORE_BOT_PROFILES[seed % CORE_BOT_PROFILES.length]!)!;
    for (let i = 0; i < 30; i++) match.step();
    c.move.pos = { x: -137, y: 8.05, z: -75 };
    c.move.velY = 0;
    (match as unknown as { botGoal: () => unknown }).botGoal = () => ({ pos: { x: -134.5, y: 4.05, z: -75 }, radius: 0.8 });
    let p = { ...c.move.pos };
    let low = Infinity;
    for (let t = 1; t <= 600 && low > 4.3; t++) {
      match.step();
      if (t % 5) continue;
      const q = c.move.pos;
      low = Math.min(low, q.y);
      const dy = q.y - p.y;
      const hd = Math.hypot(q.x - p.x, q.z - p.z);
      if (dy < -0.1 && hd > 0.15) {
        const off = Math.abs(angleDelta(Math.atan2(q.x - p.x, q.z - p.z), c.yaw));
        worst = Math.max(worst, off);
        samples++;
        if (q.z < p.z) secondFlight++;
      }
      p = { ...q };
    }
    // It got down.
    expect(low, `seed ${seed}`).toBeLessThan(4.5);
  }
  expect(samples).toBeGreaterThan(20);
  expect(secondFlight).toBeGreaterThan(10);
  expect(worst, `worst ${worst.toFixed(2)} rad over ${samples}`).toBeLessThan(Math.PI / 4);
}, 300000);
