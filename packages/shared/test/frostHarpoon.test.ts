import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_FIRE,
  BUTTON_JUMP,
  DEFAULT_DEATHMATCH_RULES,
  FREEZE_IMMUNE_CHILL_CAP,
  FREEZE_IMMUNE_TICKS,
  FROST_SOLID_HITS,
  FROST_SOLID_TICKS,
  FROST_SOLID_WINDOW_TICKS,
  HARPOON_HEAVY_SIZE,
  HARPOON_PULL_GAP,
  HARPOON_PULL_METRES,
  PLAYER,
  TICK_RATE,
  getWeapon,
  initPhysics,
  lookAngles,
  reelLength,
  reelProgress,
  reelVelocity,
  tallyFrostHit,
  weaponCode,
  type GameEvent,
  type PlayerInput,
  type StatusHit,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/** The Frost-Bore's solid freeze and the Harpoon Bolter's pull (owner, 2026-12-13; docs/ARSENAL.md's two questions). */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const rules = { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 };
const bore = getWeapon('core.frost_bore');
const harpoon = getWeapon('core.harpoon_bolter');
const shard = bore.projectile!.status!;

function yard() {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [8, 0, 4], [14, 0, 4]]);
}

/** Private steps of the match, for driving one rule at a time. */
interface Inner {
  tick: number;
  applyStatus(c: Combatant, st: StatusHit, by: Combatant | null, weapon: string, shot?: number): void;
  startReel(c: Combatant, by: Combatant, weapon: string): void;
  physics: { createBox(center: { x: number; y: number; z: number }, half: { x: number; y: number; z: number }): unknown; commit(): void };
}

function setup(apart = 8) {
  const match = new Match(yard(), rules);
  const inner = match as unknown as Inner;
  let seq = 0;
  const input = (c: Combatant, i: Partial<PlayerInput>) => match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: c.yaw, pitch: c.pitch, buttons: 0, ...i }]);
  const run = (n: number, each: () => void = () => {}) => {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) {
      each();
      out.push(...match.step());
    }
    return out;
  };
  const a = match.addHuman('a')!;
  const t = match.addHuman('t')!;
  a.move = { pos: { x: 2, y: 0, z: 4 }, velY: 0, grounded: true };
  t.move = { pos: { x: 2 + apart, y: 0, z: 4 }, velY: 0, grounded: true };
  t.maxHealth = t.health = 1000;
  match.step();
  return { match, inner, input, run, a, t };
}

/** `n` shards of one blast (fired at `shot`) on `t`, one a tick. */
function shards(s: ReturnType<typeof setup>, n: number, shot = s.inner.tick) {
  for (let i = 0; i < n; i++) {
    s.inner.applyStatus(s.t, shard, s.a, bore.id, shot);
    s.match.step();
  }
}

describe('the Frost-Bore: the tally of one blast', () => {
  it('is a solid freeze at FROST_SOLID_HITS shards of one blast within the window', () => {
    expect(bore.projectile!.status).toMatchObject({ kind: 'chill', solid: true });
    expect(bore.pellets).toBeGreaterThan(FROST_SOLID_HITS);
    let t: ReturnType<typeof tallyFrostHit>['tally'];
    for (let i = 1; i < FROST_SOLID_HITS; i++) {
      const r = tallyFrostHit(t, 1, 100, 100 + i);
      expect(r.solid).toBe(false);
      t = r.tally;
    }
    expect(tallyFrostHit(t, 1, 100, 100 + FROST_SOLID_HITS).solid).toBe(true);
  });

  it('starts again for another blast, another shooter, or a shard after the window', () => {
    let t = tallyFrostHit(undefined, 1, 100, 100).tally;
    for (let i = 0; i < FROST_SOLID_HITS - 2; i++) t = tallyFrostHit(t, 1, 100, 101).tally;
    expect(t!.hits).toBe(FROST_SOLID_HITS - 1);
    expect(tallyFrostHit(t, 1, 145, 145)).toMatchObject({ solid: false, tally: { hits: 1, shot: 145 } });
    expect(tallyFrostHit(t, 2, 100, 102)).toMatchObject({ solid: false, tally: { hits: 1, by: 2 } });
    expect(tallyFrostHit(t, 1, 100, 100 + FROST_SOLID_WINDOW_TICKS + 1)).toMatchObject({ solid: false, tally: { hits: 1 } });
  });
});

describe('the Frost-Bore in a match', () => {
  it('a light hit only chills (the classic slow)', () => {
    const s = setup();
    shards(s, FROST_SOLID_HITS - 1);
    expect(s.t.frozenTicks).toBe(0);
    expect(s.t.chill).toBeGreaterThan(0.2);
  });

  it('a solid close hit freezes them solid for about a second: no moving, turning, jumping or shooting, still hurt', () => {
    const s = setup();
    s.t.weapons.set(weaponCode(bore), { def: bore, mag: 5, reserve: 10, alt: 0, heat: 0 });
    s.t.current = weaponCode(bore);
    s.t.raiseTicks = 0;
    shards(s, FROST_SOLID_HITS);
    expect(s.t.frozenTicks).toBeGreaterThan(FROST_SOLID_TICKS - FROST_SOLID_HITS - 2);
    expect(s.t.ice).toBeUndefined();
    const at = { ...s.t.move.pos };
    const yaw = s.t.yaw;
    const hp = s.t.health;
    const ev = s.run(FROST_SOLID_TICKS / 2, () => s.input(s.t, { forward: 1, yaw: yaw + 1, buttons: BUTTON_FIRE | BUTTON_JUMP }));
    expect(Math.hypot(s.t.move.pos.x - at.x, s.t.move.pos.z - at.z)).toBeLessThan(0.01);
    // (No jump: it settles onto the floor, a couple of centimetres.)
    expect(Math.abs(s.t.move.pos.y - at.y)).toBeLessThan(0.05);
    expect(s.t.yaw).toBe(yaw);
    expect(ev.some((e) => e.e === 'shot' && e.s === s.t.slot)).toBe(false);
    // Hits still land.
    s.inner.applyStatus(s.t, shard, s.a, bore.id);
    (s.match as unknown as { damage(c: Combatant, n: number, by: Combatant, w: string): void }).damage(s.t, 30, s.a, bore.id);
    expect(s.t.health).toBeLessThan(hp - 29);
    // Thawed after about a second: turns and walks again.
    s.run(FROST_SOLID_TICKS);
    expect(s.t.frozenTicks).toBe(0);
    s.run(20, () => s.input(s.t, { forward: 1, yaw: yaw + 1 }));
    expect(s.t.yaw).toBeCloseTo(yaw + 1);
    expect(Math.hypot(s.t.move.pos.x - at.x, s.t.move.pos.z - at.z)).toBeGreaterThan(0.3);
  });

  it('then immune for a few seconds: another solid hit only slows, short of a freeze; after that it freezes again', () => {
    const s = setup();
    shards(s, FROST_SOLID_HITS);
    s.run(FROST_SOLID_TICKS);
    expect(s.t.frozenTicks).toBe(0);
    // Two blasts more, and the Freeze Ray's chill on top: slowed hard, never frozen.
    shards(s, bore.pellets);
    shards(s, bore.pellets);
    for (let i = 0; i < 20; i++) s.inner.applyStatus(s.t, { kind: 'chill', seconds: 2, amount: 0.07 }, s.a, 'core.freeze_ray');
    expect(s.t.frozenTicks).toBe(0);
    expect(s.t.chill).toBeCloseTo(FREEZE_IMMUNE_CHILL_CAP);
    s.run(FREEZE_IMMUNE_TICKS);
    shards(s, FROST_SOLID_HITS);
    expect(s.t.frozenTicks).toBeGreaterThan(0);
  });

  it('nobody in a seat is frozen solid (vehicles are only hit)', () => {
    const s = setup();
    s.t.mount = { index: 0, seat: 0 };
    shards(s, FROST_SOLID_HITS);
    s.t.mount = undefined;
    expect(s.t.frozenTicks).toBe(0);
  });

  it('real shards: a blast point-blank freezes, from 20 m it only chills', () => {
    for (const [apart, froze] of [[2.5, true], [20, false]] as const) {
      const s = setup(apart);
      s.a.weapons.set(weaponCode(bore), { def: bore, mag: 5, reserve: 10, alt: 0, heat: 0 });
      s.a.current = weaponCode(bore);
      s.a.raiseTicks = 0;
      const look = lookAngles({ x: 2, y: PLAYER.eyeHeight, z: 4 }, { x: 2 + apart, y: 1.1, z: 4 });
      let frozen = false;
      s.run(1, () => s.input(s.a, { yaw: look.yaw, pitch: look.pitch, buttons: BUTTON_FIRE }));
      for (let i = 0; i < 30; i++) {
        s.run(1, () => (s.input(s.a, { yaw: look.yaw, pitch: look.pitch }), s.input(s.t, {})));
        if (s.t.frozenTicks > 0) frozen = true;
      }
      expect(frozen).toBe(froze);
      expect(s.t.chill + (frozen ? 1 : 0)).toBeGreaterThan(0);
    }
  });
});

describe('the Harpoon Bolter: the reel', () => {
  it('goes HARPOON_PULL_METRES at most, never inside HARPOON_PULL_GAP', () => {
    expect(harpoon.projectile!.pull).toBe(true);
    // 90 (was 120, a kill): a 100-health body lives through it and is reeled in (owner, 2026-12-13).
    expect(harpoon.projectile!.impactDamage).toBe(90);
    expect(reelLength(20)).toBe(HARPOON_PULL_METRES);
    expect(reelLength(HARPOON_PULL_GAP + 1)).toBeCloseTo(1);
    expect(reelLength(1)).toBe(0);
    const [vx, vz] = reelVelocity(-3, 4, 10);
    expect(Math.hypot(vx, vz)).toBeCloseTo(10);
    expect(vx).toBeLessThan(0);
    // Slowed for the last of it: no further than what is left this tick.
    expect(Math.hypot(...reelVelocity(1, 0, 10, 0.05)) / TICK_RATE).toBeCloseTo(0.05);
    expect(reelProgress({ x: 0, z: 0 }, { x: 1, z: 1 }, 1, 0)).toBeCloseTo(1);
    expect(reelProgress({ x: 0, z: 0 }, { x: -1, z: 0 }, 1, 0)).toBe(0);
  });

  it('pulls a target who lives a few metres toward the shooter over a short time, not all the way', () => {
    const s = setup(10);
    const from = s.t.move.pos.x;
    s.inner.startReel(s.t, s.a, harpoon.id);
    const ev = s.run(Math.round(TICK_RATE * 0.8), () => s.input(s.t, {}));
    const pulled = from - s.t.move.pos.x;
    expect(pulled).toBeGreaterThan(HARPOON_PULL_METRES * 0.8);
    expect(pulled).toBeLessThan(HARPOON_PULL_METRES + 0.5);
    expect(s.t.reel).toBeUndefined();
    expect(ev.some((e) => e.e === 'reel' && e.on === 0 && !e.x)).toBe(true);
  });

  it('stops short of the shooter up close', () => {
    const s = setup(3);
    s.inner.startReel(s.t, s.a, harpoon.id);
    s.run(TICK_RATE, () => s.input(s.t, {}));
    expect(s.t.move.pos.x - s.a.move.pos.x).toBeGreaterThan(HARPOON_PULL_GAP - 0.3);
  });

  it('breaks when the line is blocked, and never pulls through a wall', () => {
    const s = setup(10);
    s.inner.startReel(s.t, s.a, harpoon.id);
    s.run(3, () => s.input(s.t, {}));
    // A wall between them.
    s.inner.physics.createBox({ x: 9, y: 1.5, z: 4 }, { x: 0.2, y: 1.5, z: 3 });
    s.inner.physics.commit();
    const ev = s.run(TICK_RATE, () => s.input(s.t, {}));
    expect(ev.some((e) => e.e === 'reel' && e.on === 0 && e.x === 1)).toBe(true);
    expect(s.t.reel).toBeUndefined();
    expect(s.t.move.pos.x).toBeGreaterThan(9.2);
  });

  it('does not pull the heavy: seated, held in ice, a giant', () => {
    for (const heavy of [(c: Combatant) => (c.mount = { index: 0, seat: 0 }), (c: Combatant) => (c.ice = 1), (c: Combatant) => (c.size = HARPOON_HEAVY_SIZE)]) {
      const s = setup(10);
      heavy(s.t);
      s.inner.startReel(s.t, s.a, harpoon.id);
      expect(s.t.reel).toBeUndefined();
    }
  });

  it('a real harpoon on a target who lives reels them in', () => {
    const s = setup(10);
    s.a.weapons.set(weaponCode(harpoon), { def: harpoon, mag: 1, reserve: 4, alt: 0, heat: 0 });
    s.a.current = weaponCode(harpoon);
    s.a.raiseTicks = 0;
    // Lobbed a touch over the line (50 m/s, a steep drop).
    const look = lookAngles({ x: 2, y: PLAYER.eyeHeight, z: 4 }, { x: 12, y: 1.4, z: 4 });
    const from = s.t.move.pos.x;
    const ev = s.run(1, () => s.input(s.a, { yaw: look.yaw, pitch: look.pitch, buttons: BUTTON_FIRE }));
    ev.push(...s.run(TICK_RATE, () => (s.input(s.a, { yaw: look.yaw, pitch: look.pitch }), s.input(s.t, {}))));
    expect(s.t.health).toBeLessThan(s.t.maxHealth);
    expect(ev.some((e) => e.e === 'reel' && e.on === 1 && e.s === s.a.slot && e.t === s.t.slot)).toBe(true);
    expect(from - s.t.move.pos.x).toBeGreaterThan(2.5);
  });
});
