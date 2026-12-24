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

/** Stuck events beside the parked hull in the first three minutes of `seed`. */
function pushes(seed: number): number {
  const map = loadMap(readFileSync(new URL('../../../maps/sky_islands.json', import.meta.url), 'utf8'));
  if (!map.ok) throw new Error('Sky Islands does not load');
  const setup = normalizeSetup({ map: 'sky_islands', mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map.map))!;
  const { rules, fill } = rulesFromSetup(setup, map.map);
  const match = new Match(map.map, rules, seed);
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const fighter = (m.mounts as Any[]).find((x) => x.def.id === 'skyfighter' && x.pos.x < 0)!;
  // A stuck event (brain.ts checkStuck: pushing a second and moving under 0.6 m) within 1.5 m of the parked hull's sides.
  const beside = (p: Any) => {
    if (Math.hypot(fighter.vel?.x ?? 0, fighter.vel?.z ?? 0) > 1) return false;
    const c = Math.cos(fighter.yaw);
    const s = Math.sin(fighter.yaw);
    const dx = p.x - fighter.pos.x;
    const dz = p.z - fighter.pos.z;
    return Math.abs(dx * c - dz * s) < fighter.def.half[0] + 1.5 && Math.abs(dx * s + dz * c) < fighter.def.half[2] + 1.5 && Math.abs(p.y - fighter.pos.y) < 1.5;
  };
  let stuck = 0;
  for (const c of m.combatants()) {
    if (!c.bot) continue;
    const b = c.bot as Any;
    const check = b.checkStuck.bind(b);
    b.checkStuck = (view: Any, moving: boolean) => {
      const before = b.stuckCount;
      const r = check(view, moving);
      if (b.stuckCount > before && beside(view.self.pos)) stuck++;
      return r;
    };
  }
  for (let t = 0; t < 60 * 180; t++) match.step();
  match.destroy();
  return stuck;
}

// Four matches together: one can't carry the limit. In eight of them the count was, match by match,
//   before the repair   23 21 32  0 24 35 19 22  (176)
//   after it             7  5  5  0 18  6  2 15  (58)
// so one match reads 0 without the repair and 18 with it; any change to the bots or the navmesh deals the match anew.
it("bots in a TDM on Sky Islands don't push against the skyfighter parked on the west island", () => {
  const all = [1, 2, 3, 4].map(pushes);
  expect(all.reduce((n, x) => n + x, 0), all.join(' ')).toBeLessThanOrEqual(STUCK_MOST * all.length);
}, 300000);

/** Stuck events beside the hull a match, on the average of the four (19 before the repair, 4 after it). */
const STUCK_MOST = 8;
