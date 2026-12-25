import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { emptyInput, initPhysics, loadMap, rulesForMode, stepMovement, type MoveState } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { CORE_BOT_PROFILES } from '../src/bots/profile.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Fernwood Moon's ramp block_474 (a 0.3 m tread-plate slab pitched 0.48, up to the bunker's walkway) has a side edge a
// body can rest on: dropped there off the walkway, a player is held 4 m up beside the ramp and can't move toward it,
// up it or jump off it; only stepping away from it gets it down. A bot that landed there (a bot report's fernwood_moon
// TDM, seed 1, after a driver's route changed how the match went) pushed toward its next corner, on the ramp, for the
// rest of the match: 46 s, and stuck recovery never freed it. Now a bot that pushes and goes nowhere for 2 s backs
// off the way it can move and plans its route again (BotBrain.planUnwedge).
const WEDGE = { x: 10.114, y: 4.169, z: -80.65 };
/** On the walkway at the ramp's top, where the bot in the report had come down from. */
const UP = { x: 6.5, y: 6.62, z: -73 };

const fernwood = () => {
  const r = loadMap(readFileSync(new URL('../../../maps/fernwood_moon.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('Fernwood Moon does not load');
  return r.map;
};

it("the ramp's side edge holds a body that pushes toward the ramp (if this fails, the place has changed: find another)", () => {
  const match = new Match(fernwood(), { ...rulesForMode(fernwood(), 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  const collider = match.physics.createPlayerCollider();
  // Toward the ramp (+x), up it (+z) and between: 2 s of a full push moves it nowhere.
  for (const yaw of [0, Math.PI / 4, Math.PI / 2, (Math.PI * 3) / 4]) {
    let s: MoveState = { pos: { ...WEDGE }, velY: 0, grounded: true };
    for (let t = 0; t < 120; t++) s = stepMovement(match.physics, collider, s, { ...emptyInput(t), forward: 1, yaw }, 1);
    expect(Math.hypot(s.pos.x - WEDGE.x, s.pos.z - WEDGE.z), `yaw ${yaw}`).toBeLessThan(0.01);
  }
  // Away from it (-x), it walks off.
  let s: MoveState = { pos: { ...WEDGE }, velY: 0, grounded: true };
  for (let t = 0; t < 120; t++) s = stepMovement(match.physics, collider, s, { ...emptyInput(t), forward: 1, yaw: -Math.PI / 2 }, 1);
  expect(Math.hypot(s.pos.x - WEDGE.x, s.pos.z - WEDGE.z)).toBeGreaterThan(2);
  match.physics.removeCollider(collider);
}, 60000);

// Twelve matches: what a bot is at when it is put there hangs on the match (its first goal is mostly a pickup, and those
// are dealt), and many a one is off at once, on its old way. Those the edge holds have to get off it.
it("a bot held on the ramp's side edge backs off and goes on", () => {
  const map = fernwood();
  const runs: { pushed: number; freed: number }[] = [];
  for (let seed = 1; seed <= 12; seed++) {
    const match = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, seed);
    const c = match.addBot('b', CORE_BOT_PROFILES[0]!)!;
    for (let i = 0; i < 60; i++) match.step();
    c.move.pos = { ...WEDGE };
    c.move.velY = 0;
    // Heading up to the walkway the ramp leads to (as the bot in the report was: its next corner was on the ramp).
    (c.bot as unknown as { roamGoal: unknown }).roamGoal = { ...UP };
    let pushed = 0;
    let freed = Infinity;
    for (let i = 0; i < 60 * 15 && freed === Infinity; i++) {
      match.step();
      if (c.bot!.meantToMove) pushed++;
      if (Math.hypot(c.move.pos.x - WEDGE.x, c.move.pos.z - WEDGE.z) > 1.5) freed = i / 60;
    }
    runs.push({ pushed, freed });
    match.destroy();
  }
  const all = runs.map((r) => `${r.pushed} ticks, off after ${r.freed.toFixed(1)} s`).join('; ');
  // Some are held: they mean to move (the ramp is the way on), and push there for a while first.
  expect(runs.filter((r) => r.pushed > 60).length, all).toBeGreaterThanOrEqual(2);
  // Off it within 2 s of pushing plus a back-off (well under 5 s), not the rest of the match.
  expect(Math.max(...runs.map((r) => r.freed)), all).toBeLessThan(5);
}, 240000);
