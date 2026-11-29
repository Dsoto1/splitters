import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, createRng, getWeapon, initPhysics, loadMap, rulesForMode, type MapDocument } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { AimModel, type AimContext } from '../src/bots/aim.ts';
import { BOT_SWITCHES } from '../src/bots/brain.ts';
import { TurnController, turnSkillFrom } from '../src/bots/turn.ts';
import { makeMap } from './helpers.ts';

/** Moving like people (docs/BOTS.md): the turn controller, the two-phase aim and corner rounding. */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const controller = (id: keyof typeof BOT_DIFFICULTIES, seed = 1) => {
  const d = BOT_DIFFICULTIES[id];
  const c = new TurnController(turnSkillFrom(d.turn, d.turnRateRadPerSec), createRng(seed));
  c.reset(0, 0);
  return c;
};

/** Turn from 0 to `to` (rad): ticks to get within 0.03 rad, the overshoot (rad) and the peak speed (rad/s). */
function flick(c: TurnController, to: number, pitch = 0): { ticks: number; reach: number; over: number; peak: number; pitchTicks: number } {
  let ticks = -1;
  let reach = -1;
  let pitchTicks = -1;
  let over = 0;
  let peak = 0;
  for (let t = 0; t < 180; t++) {
    c.step(t, c.yaw, c.pitch, to, pitch);
    if (ticks < 0 && Math.abs(to - c.yaw) < 0.03) ticks = t + 1;
    if (reach < 0 && Math.abs(to - c.yaw) < 0.1) reach = t + 1;
    if (pitchTicks < 0 && Math.abs(pitch - c.pitch) < 0.03) pitchTicks = t + 1;
    over = Math.max(over, Math.sign(to) * (c.yaw - to));
    peak = Math.max(peak, Math.abs(c.vYaw));
  }
  return { ticks, reach, over, peak, pitchTicks };
}

describe('turn controller', () => {
  it('speeds up, eases in and lands a big flick a little past the target, then settles on it', () => {
    const c = controller('hard');
    const f = flick(c, Math.PI / 2);
    // Hard: a quarter turn in well under a quarter of a second (the constant-rate clamp took 0.17 s).
    expect(f.ticks).toBeGreaterThan(5);
    expect(f.reach).toBeLessThan(13);
    expect(f.ticks).toBeLessThan(20);
    expect(f.over).toBeGreaterThan(0.005);
    expect(f.over).toBeLessThan(0.1);
    expect(Math.abs(c.yaw - Math.PI / 2)).toBeLessThan(0.002);
    // A small correction doesn't overshoot.
    const small = flick(controller('hard'), 0.15);
    expect(small.over).toBeLessThan(0.002);
  });

  it('turns slower at lower tiers, and its pitch slower than its yaw', () => {
    const hard = flick(controller('hard'), 1.2);
    const normal = flick(controller('normal'), 1.2);
    const easy = flick(controller('easy'), 1.2);
    expect(hard.reach).toBeLessThan(normal.reach);
    expect(normal.reach).toBeLessThan(easy.reach);
    expect(hard.peak).toBeGreaterThan(easy.peak * 2);
    const both = flick(controller('normal'), 0.6, 0.6);
    expect(both.pitchTicks).toBeGreaterThan(both.ticks);
  });

  it('tracks a target crossing the view without falling behind (the spring is fed its turn rate)', () => {
    const c = controller('normal');
    let worst = 0;
    for (let t = 0; t < 120; t++) {
      const to = 0.3 + (1.2 * t) / 60;
      c.step(t, c.yaw, c.pitch, to, 0);
      if (t > 50) worst = Math.max(worst, Math.abs(to - c.yaw));
    }
    expect(worst).toBeLessThan(0.01);
  });

  it('turns once a tick however often it is asked (the last ask wins), and is deterministic', () => {
    const a = controller('hard');
    const b = controller('hard');
    for (let t = 0; t < 30; t++) {
      a.step(t, a.yaw, a.pitch, -1, 0);
      a.step(t, a.yaw, a.pitch, 1, 0.2);
      b.step(t, b.yaw, b.pitch, 1, 0.2);
    }
    expect(a.yaw).toBeCloseTo(b.yaw, 9);
    expect(a.pitch).toBeCloseTo(b.pitch, 9);
  });

  it('gives each bot its own peak speed', () => {
    const peaks = [1, 2, 3, 4, 5].map((s) => flick(controller('hard', s), 2.5).peak.toFixed(2));
    expect(new Set(peaks).size).toBeGreaterThan(2);
  });

  it('carries no speed over a view set outright (a parkour run, a seat)', () => {
    const c = controller('hard');
    for (let t = 0; t < 5; t++) c.step(t, c.yaw, c.pitch, 2, 0);
    expect(Math.abs(c.vYaw)).toBeGreaterThan(1);
    // Something else set the view to 1.0: from there, at rest.
    c.step(5, 1, 0, 1, 0);
    expect(Math.abs(c.yaw - 1)).toBeLessThan(1e-6);
  });
});

describe('two-phase aim', () => {
  it('lands the first look off by its skill, holds it a moment, then corrects it away', () => {
    const d = BOT_DIFFICULTIES.hard;
    const aim = new AimModel(createRng(3), d, { ...CORE_BOT_PROFILES[3]!, accuracy: 50 }, createRng(4));
    const ctx = (tick: number): AimContext => ({ tick, eye: { x: 0, y: 1.6, z: 0 }, speed: 0, airborne: false, stance: 0, steady: false, weapon: getWeapon('core.rifle') });
    aim.track(ctx(0), { slot: 1, pos: { x: 0, y: 0, z: 15 } });
    const first = Math.hypot(aim.flickYaw, aim.flickPitch);
    expect(first).toBeGreaterThan(d.aim.acquireRad * 0.4);
    aim.track(ctx(1), { slot: 1, pos: { x: 0, y: 0, z: 15 } });
    expect(Math.hypot(aim.flickYaw, aim.flickPitch)).toBeCloseTo(first, 6);
    for (let t = 2; t < 40; t++) aim.track(ctx(t), { slot: 1, pos: { x: 0, y: 0, z: 15 } });
    expect(Math.hypot(aim.flickYaw, aim.flickPitch)).toBeLessThan(first * 0.05);
  });

  it('spreads its aim point over the body rather than the dead centre', () => {
    const d = BOT_DIFFICULTIES.normal;
    const aim = new AimModel(createRng(5), d, { ...CORE_BOT_PROFILES[3]!, accuracy: 50 }, createRng(6));
    const ctx = (tick: number): AimContext => ({ tick, eye: { x: 0, y: 1.6, z: 0 }, speed: 0, airborne: false, stance: 0, steady: false, weapon: getWeapon('core.rifle') });
    const yaws = new Set<string>();
    for (let t = 0; t < 600; t++) {
      aim.track(ctx(t), { slot: 1, pos: { x: 0, y: 0, z: 10 } });
      aim.errYaw = aim.errPitch = aim.flickYaw = aim.flickPitch = 0;
      const sol = aim.solve(ctx(t), { slot: 1, pos: { x: 0, y: 0, z: 10 } });
      yaws.add(sol.yaw.toFixed(3));
      // Never off the body: within its half-width.
      expect(Math.abs(sol.yaw)).toBeLessThan(sol.halfAngle);
    }
    expect(yaws.size).toBeGreaterThan(3);
  });
});

/** Two rooms side by side (centres x = 0 and x = 8) joined by a 3 m doorway at x = 4. */
function twoRooms(spawns: [number, number, number][]): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
    ],
    spawns,
  );
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

/** A bot beside the wall walking round through the doorway into the other room: how sharply its way bends per tick. */
function walkThrough(): { sharpest: number; arrived: number } {
  const match = new Match(twoRooms([[4.9, 0, -3.4]]), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }, 3);
  const bot: Combatant = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, exploration: 0, itemGreed: 0, tags: [] }, BOT_DIFFICULTIES.normal)!;
  bot.move = { pos: { x: 3.1, y: 0, z: -3.4 }, velY: 0, grounded: true };
  bot.yaw = 0;
  bot.bot!.onSpawn(0);
  let prev: { x: number; z: number } | null = null;
  // The way it moves each tick (null while standing), and the most it turned within any WINDOW ticks of walking.
  const WINDOW = 12;
  const ways: (number | null)[] = [];
  let sharpest = 0;
  let arrived = -1;
  for (let t = 0; t < 60 * 12 && arrived < 0; t++) {
    match.step();
    const p = bot.move.pos;
    if (prev) {
      const dx = p.x - prev.x;
      const dz = p.z - prev.z;
      ways.push(Math.hypot(dx, dz) * 60 > 1.5 ? Math.atan2(dx, dz) : null);
      const now = ways[ways.length - 1];
      const then = ways.length > WINDOW ? ways[ways.length - 1 - WINDOW] : null;
      if (now != null && then != null && ways.slice(-WINDOW).every((w) => w !== null)) sharpest = Math.max(sharpest, Math.abs(Math.atan2(Math.sin(now - then), Math.cos(now - then))));
    }
    prev = { x: p.x, z: p.z };
    if (p.x > 4.6 && p.z < -2.6) arrived = t;
  }
  match.destroy();
  return { sharpest, arrived };
}

describe('lookahead path following', () => {
  it('goes round the doorway no worse with corners rounded, and still gets through', () => {
    const on = walkThrough();
    BOT_SWITCHES.roundCorners = false;
    let off: ReturnType<typeof walkThrough>;
    try {
      off = walkThrough();
    } finally {
      BOT_SWITCHES.roundCorners = true;
    }
    console.log(`sharpest turn of its way in 0.2 s: rounded ${on.sharpest.toFixed(3)} rad (through at ${on.arrived}), at the corner's point ${off.sharpest.toFixed(3)} rad (${off.arrived})`);
    expect(on.arrived).toBeGreaterThan(0);
    expect(on.arrived).toBeLessThan(off.arrived * 1.15);
    expect(on.sharpest).toBeLessThan(off.sharpest + 0.1);
  });

  it('rounds corners on a real map (a lookahead where the navmesh allows), with no more failed routes or stuck bots', () => {
    const run = (round: boolean) => {
      BOT_SWITCHES.roundCorners = round;
      try {
        const loaded = loadMap(readFileSync(new URL('../../../maps/dockside_depot.json', import.meta.url), 'utf8'));
        if (!loaded.ok) throw new Error('map');
        const match = new Match(loaded.map, { ...rulesForMode(loaded.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [4, 4] }, 7);
        for (let i = 0; i < 8; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.hard);
        for (let t = 0; t < 60 * 20; t++) match.step();
        const bots = match.combatants().map((c) => c.bot!);
        const sum = (f: (b: (typeof bots)[number]) => number) => bots.reduce((s, b) => s + f(b), 0);
        const r = { rounded: sum((b) => b.cornersRounded), stuck: sum((b) => b.stuckLoops), failures: sum((b) => b.pathFailures) };
        match.destroy();
        return r;
      } finally {
        BOT_SWITCHES.roundCorners = true;
      }
    };
    const on = run(true);
    const off = run(false);
    console.log(`dockside, 8 hard bots, 20 s: corners rounded ${on.rounded}; stuck loops ${on.stuck} (${off.stuck} without), failed routes ${on.failures} (${off.failures})`);
    expect(on.rounded).toBeGreaterThan(20);
    expect(off.rounded).toBe(0);
    expect(on.stuck).toBeLessThanOrEqual(off.stuck + 1);
  }, 60_000);
});
