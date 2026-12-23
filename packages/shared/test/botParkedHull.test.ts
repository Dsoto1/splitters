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

/** Stuck events beside the parked skyfighter in the first three minutes of a TDM on Sky Islands with this seed. */
function stuckBeside(seed: number): number {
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
  return stuck;
}

it("bots in a TDM on Sky Islands don't push against the skyfighter parked on the west island", () => {
  expect(stuckBeside(1)).toBeLessThanOrEqual(STUCK_MOST);
}, 300000);

// Its west face (the side away from the island's middle): cover and retreat steps toward a spot past the hull pressed
// into it. On main aaa6c767d seeds 2, 5 and 8 had 11, 17 and 10 such stuck events (docs/BOTS.md, "Parked vehicles").
it.each([2, 5, 8])("nor against its west face (seed %i)", (seed) => {
  expect(stuckBeside(seed)).toBeLessThanOrEqual(STUCK_MOST);
}, 300000);

/** Stuck events beside the hull in the first three minutes of seed 1: 23 before, 3 now. */
const STUCK_MOST = 8;
