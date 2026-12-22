// GPT audit S04 (docs/audits/gpt/PHASE3.md, "Mounted route fit"): a bot at the wheel plans its route again every two
// seconds, and checked the new route's fit (vehicleRouteFits, up to FIT_AHEAD) all in that tick: about 3,000 rays and
// boxes for one driver on St. Jasper's, 7-30 ms in a tick, every 121 ticks. The periodic refresh now checks the new
// route over ticks (FitCheck, on the tick's fit allowance, as boarding does), keeping to the route it has meanwhile,
// and only takes the new one once it is known to fit. The first route at the wheel (entry: 3,302 calls in one tick
// for slot 80 entering mount 693 at tick 1130 of the spread replay) is checked over ticks too, the vehicle holding
// still meanwhile, unless boarding's own check already covered that same route.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, initPhysics, loadMap, rulesForMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { simProfile } from '../src/sim/profile.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The tick's allowance for fit checks (match.ts FIT_BUDGET) and the most one sample can add to it (a hull footprint at a corner). */
const ALLOWANCE = 400;
const SAMPLE = 200;

/**
 * St. Jasper's, one bot at the wheel of the troop buggy (`mount_2860`; mount 693 of that day's map) where the 96-bot
 * seed 42 replay had slot 75 driving it at tick 338, sent to the same goal (266 m of route, through the academy).
 * Counts the physics calls its thinkMounted makes each tick.
 */
function drive(blocked?: (c: Vec3) => boolean) {
  const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('st_johns failed to load');
  const match = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, respawnDelayTicks: 100_000 }, 42);
  const c = match.addBot('driver', { ...CORE_BOT_PROFILES[3]!, exploration: 0, itemGreed: 0, tags: [] }, BOT_DIFFICULTIES.normal)! as Combatant;
  match.step();
  // By its id: its place in the map's list moves with every edit of the map.
  const m = (match as Any).mounts.find((x: Any) => match.map.entities[x.index]!.id === 'mount_2860');
  c.move = { pos: { x: m.pos.x + 2, y: m.pos.y + 0.3, z: m.pos.z }, velY: 0, grounded: true };
  expect((match as Any).enterMount(c)).toBe(true);
  const brain = c.bot as Any;
  brain.roamGoal = { x: -174.999, y: -1.09, z: 21.383 };
  const physics = (match as Any).physics;
  let inside = false;
  let calls = 0;
  const ray = physics.raycastHit.bind(physics);
  const box = physics.boxClear.bind(physics);
  physics.raycastHit = (...a: unknown[]) => {
    if (inside) calls++;
    return ray(...a);
  };
  physics.boxClear = (center: Vec3, ...a: unknown[]) => {
    if (inside) calls++;
    // (Turned boxes only: the hull's sweep, hullFits, the part of the check that takes thousands of calls.)
    if (inside && a[3] !== undefined && blocked?.(center)) return false;
    return box(center, ...a);
  };
  const think = brain.thinkMounted.bind(brain);
  brain.thinkMounted = (...a: unknown[]) => {
    inside = true;
    try {
      return think(...a);
    } finally {
      inside = false;
    }
  };
  const perTick: number[] = [];
  const step = () => {
    calls = 0;
    match.step();
    perTick.push(calls);
  };
  return { match, c, m, brain, step, perTick };
}

describe('a bot at the wheel checks a refreshed route over ticks (S04)', () => {
  it('the periodic refresh spends at most the tick allowance a tick, takes the new route once it fits, and keeps driving', () => {
    const { match, brain, m, step, perTick } = drive();
    // Into the seat, and the first route (no route to keep to: checked over ticks while it holds).
    for (let t = 0; t < 30; t++) step();
    expect(brain.state).toBe('mounted');
    expect(brain.path.length).toBeGreaterThan(1);
    const start = { ...m.pos };
    const firstRoute = brain.path;
    perTick.length = 0;
    let adopted = 0;
    let last = brain.path;
    // Three refreshes (every 121 ticks).
    for (let t = 0; t < 3 * 121 + 30; t++) {
      step();
      if (brain.path !== last) {
        adopted++;
        last = brain.path;
      }
    }
    match.destroy();
    expect(Math.max(...perTick)).toBeLessThanOrEqual(ALLOWANCE + SAMPLE);
    // The refreshed routes were taken (the road fits), and it went on along it.
    expect(adopted).toBeGreaterThanOrEqual(3);
    expect(brain.path).not.toBe(firstRoute);
    expect(Math.hypot(m.pos.x - start.x, m.pos.z - start.z)).toBeGreaterThan(40);
  });

  it('a refreshed route that does not fit is not taken: it keeps to the route it has', () => {
    let block: Vec3 | null = null;
    const { match, brain, step, perTick } = drive((p) => !!block && Math.hypot(p.x - block.x, p.z - block.z) < 4);
    for (let t = 0; t < 30; t++) step();
    const route = brain.path as Vec3[];
    expect(route.length).toBeGreaterThan(1);
    // Something across the way 75 m on, that only the hull's sweep finds (some ticks' worth of calls in).
    let along = 0;
    for (let i = 1; i < route.length && !block; i++) {
      const a = route[i - 1]!;
      const b = route[i]!;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (along + len > 75) {
        const k = (75 - along) / len;
        block = { x: a.x + (b.x - a.x) * k, y: a.y, z: a.z + (b.z - a.z) * k };
      }
      along += len;
    }
    expect(block).not.toBeNull();
    perTick.length = 0;
    let checking = 0;
    for (let t = 0; t < 125 && !(checking && !brain.mountedFit); t++) {
      step();
      if (brain.mountedFit) checking++;
    }
    match.destroy();
    // Checked over more than one tick, within the allowance, and the route it had is the one it keeps.
    expect(checking).toBeGreaterThan(1);
    expect(Math.max(...perTick)).toBeLessThanOrEqual(ALLOWANCE + SAMPLE);
    expect(brain.path).toBe(route);
    expect(brain.routeTooNarrow).toBe(false);
  });

  it('a check under way is dropped when the goal moves, the bot leaves the seat, or ground goes', () => {
    const { match, c, brain, step } = drive();
    for (let t = 0; t < 30; t++) step();
    const waitFor = () => {
      for (let t = 0; t < 130 && !brain.mountedFit; t++) step();
      expect(brain.mountedFit).toBeTruthy();
    };
    // A new goal: planned and checked afresh, for that goal.
    waitFor();
    const goal = { x: 60, y: 0, z: 60 };
    brain.roamGoal = goal;
    step();
    expect(!brain.mountedFit || Math.hypot(brain.mountedFit.goal.x - goal.x, brain.mountedFit.goal.z - goal.z) < 1).toBe(true);
    // Ground gone (the navmesh's routes changed): dropped, and the route is planned again.
    brain.roamGoal = { x: -174.999, y: -1.09, z: 21.383 };
    waitFor();
    const check = brain.mountedFit;
    (match as Any).nav.goneVersion++;
    step();
    expect(brain.mountedFit).not.toBe(check);
    // Out of the seat: nothing carried into the next.
    waitFor();
    (match as Any).leaveMount(c, false);
    step();
    step();
    expect(brain.mountedFit).toBeNull();
    match.destroy();
  });

  it('mounted route clearance has its own timer, apart from route search', () => {
    const { match, step } = drive();
    simProfile.reset();
    simProfile.on = true;
    try {
      for (let t = 0; t < 140; t++) step();
    } finally {
      simProfile.on = false;
    }
    match.destroy();
    expect(simProfile.n.get('mountFitCalls') ?? 0).toBeGreaterThan(0);
    expect(simProfile.ms.get('mountFit') ?? 0).toBeGreaterThan(0);
    expect(simProfile.n.get('nav') ?? 0).toBeGreaterThan(0);
  });
});


/** A point `at` m along `route`. */
function along(route: Vec3[], at: number): Vec3 {
  let d = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!;
    const b = route[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (d + len > at) {
      const k = (at - d) / len;
      return { x: a.x + (b.x - a.x) * k, y: a.y, z: a.z + (b.z - a.z) * k };
    }
    d += len;
  }
  throw new Error('route too short');
}

describe('a bot just in at the wheel checks its first route over ticks, holding still (S04 entry)', () => {
  it('the entry check spends at most the tick allowance a tick, and it drives off once the route fits', () => {
    const { match, brain, m, step, perTick } = drive();
    const start = { ...m.pos };
    let checking = 0;
    let movedWhileChecking = 0;
    for (let t = 0; t < 60; t++) {
      step();
      if (brain.mountedFit?.entry) {
        checking++;
        movedWhileChecking = Math.max(movedWhileChecking, Math.hypot(m.pos.x - start.x, m.pos.z - start.z));
      }
    }
    expect(brain.state).toBe('mounted');
    // Over more than one tick (about 3,000 calls before, all in the first), within the allowance each tick.
    expect(checking).toBeGreaterThan(1);
    expect(Math.max(...perTick)).toBeLessThanOrEqual(ALLOWANCE + SAMPLE);
    // Still while it was checked; then on the route, and off along it.
    expect(movedWhileChecking).toBeLessThan(0.5);
    expect(brain.path.length).toBeGreaterThan(1);
    expect(brain.routeTooNarrow).toBe(false);
    for (let t = 0; t < 300; t++) step();
    match.destroy();
    expect(Math.hypot(m.pos.x - start.x, m.pos.z - start.z)).toBeGreaterThan(20);
  });

  it('a first route that does not fit is still refused: held through the check, then it gets out', () => {
    let block: Vec3 | null = null;
    const { match, c, brain, m, step, perTick } = drive((p) => !!block && Math.hypot(p.x - block.x, p.z - block.z) < 4);
    const route = (match as Any).nav.findPath(m.pos, brain.roamGoal) as Vec3[];
    block = along(route, 60);
    const start = { ...m.pos };
    let out = false;
    let checking = 0;
    let refusedAt: number | null = null;
    for (let t = 0; t < 200 && !out; t++) {
      step();
      if (brain.mountedFit?.entry) checking++;
      if (refusedAt === null && brain.routeTooNarrow) refusedAt = Math.hypot(m.pos.x - start.x, m.pos.z - start.z);
      out = !c.mount;
    }
    match.destroy();
    expect(checking).toBeGreaterThan(1);
    expect(Math.max(...perTick)).toBeLessThanOrEqual(ALLOWANCE + SAMPLE);
    // Refused where it stood (held still through the check), and out (as before: once a second in, routeTooNarrow).
    expect(refusedAt).not.toBeNull();
    expect(refusedAt!).toBeLessThan(0.5);
    expect(out).toBe(true);
  });

  it('boarding\'s passed check on the same route is taken as it is; another goal is checked afresh', () => {
    const { match, brain, m, step, perTick } = drive();
    const goal = brain.roamGoal as Vec3;
    const route = (match as Any).nav.findPath(m.pos, goal) as Vec3[];
    const tick = (match as Any).tick as number;
    brain.boardedFit = { index: m.index, at: { ...m.pos }, goal: { ...goal }, route, gone: (match as Any).nav.goneVersion, tick };
    step();
    expect(perTick[0]).toBeLessThan(50);
    expect(brain.mountedFit).toBeNull();
    expect(brain.path.length).toBeGreaterThan(1);
    match.destroy();
    // The same, boarded for somewhere else: no shortcut.
    const other = drive();
    other.brain.boardedFit = { index: other.m.index, at: { ...other.m.pos }, goal: { x: 60, y: 0, z: 60 }, route, gone: (other.match as Any).nav.goneVersion, tick };
    other.step();
    expect(other.brain.mountedFit?.entry).toBe(true);
    other.match.destroy();
  });
});
