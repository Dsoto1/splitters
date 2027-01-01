import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, ProfileDealer, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Sky Islands' west island has a skyfighter parked on it, which the navmesh doesn't know of. Bots took cover behind it
// (spots under its hull: findCover took any navmesh point), walked to it in a straight line (hullDetour left out a
// hull when the goal was within a corner's reach of it, and from a body standing beside its side found no way round),
// and pushed against its side: in four 8-minute TDMs 137 of 298 stuck events were in the two 4 m squares beside it, the map's
// worst spot. Now cover is never under a still hull and the way to a spot beside one goes round it.
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Stuck events beside the parked hull in the first three minutes of `seed`, and how many of them against it (a body's width off, nothing between). */
function pushes(seed: number): { beside: number; against: number } {
  const map = loadMap(readFileSync(new URL('../../../maps/sky_islands.json', import.meta.url), 'utf8'));
  if (!map.ok) throw new Error('Sky Islands does not load');
  const setup = normalizeSetup({ map: 'sky_islands', mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map.map))!;
  const { rules, fill } = rulesFromSetup(setup, map.map);
  const match = new Match(map.map, rules, seed);
  const dealer = new ProfileDealer(seed); // as a real match deals (BotFiller)
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const fighter = (m.mounts as Any[]).find((x) => x.def.id === 'skyfighter' && x.pos.x < 0)!;
  // A stuck event (brain.ts checkStuck: pushing a second and moving under 0.6 m) within 1.5 m of the parked hull's sides.
  const beside = (p: Any, off = 1.5) => {
    if (Math.hypot(fighter.vel?.x ?? 0, fighter.vel?.z ?? 0) > 1) return false;
    const c = Math.cos(fighter.yaw);
    const s = Math.sin(fighter.yaw);
    const dx = p.x - fighter.pos.x;
    const dz = p.z - fighter.pos.z;
    return Math.abs(dx * c - dz * s) < fighter.def.half[0] + off && Math.abs(dx * s + dz * c) < fighter.def.half[2] + off && Math.abs(p.y - fighter.pos.y) < 1.5;
  };
  let stuck = 0;
  let against = 0;
  for (const c of m.combatants()) {
    if (!c.bot) continue;
    const b = c.bot as Any;
    const check = b.checkStuck.bind(b);
    b.checkStuck = (view: Any, ...rest: Any[]) => {
      const before = b.stuckCount;
      const r = check(view, ...rest);
      if (b.stuckCount > before && beside(view.self.pos)) stuck++;
      if (b.stuckCount > before && beside(view.self.pos, 0.47)) against++;
      return r;
    };
  }
  for (let t = 0; t < 60 * 180; t++) match.step();
  match.destroy();
  return { beside: stuck, against };
}

// Sixteen matches together: eight still spread too far (SIDE-MIX, 72 matches: against the hull 1.03 a match, 0.62 to 2.00
// by eights, 0.81 to 1.31 by sixteens; beside it 5.5; with the uneven deal before it 0.78 and 3.9). One can't carry a limit (seeds 1 to 8 before the first repair 23 21 32 0 24 35 19 22). Stuck events
// beside the hull a match over 24 seeds: 7.7 before cover beside a vehicle needed room for a body, 3.9 with it; against the
// hull itself 3.3 and 0.5. (The rest beside it are bots shuffling at the cover they have reached.)
it("bots in a TDM on Sky Islands don't push against the skyfighter parked on the west island", () => {
  const all = Array.from({ length: 16 }, (_, i) => pushes(i + 1));
  const each = all.map((x) => `${x.beside}/${x.against}`).join(' ');
  expect(all.reduce((n, x) => n + x.beside, 0) / all.length, each).toBeLessThanOrEqual(8);
  expect(all.reduce((n, x) => n + x.against, 0) / all.length, each).toBeLessThanOrEqual(1.5);
}, 900000);
