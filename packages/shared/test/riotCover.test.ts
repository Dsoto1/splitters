// A planted shield (docs/GUNPLAY_SPEC.md, "A planted shield"; owner, 2026-11-28 and 2026-12-03): Reload with the Riot
// Shield in hand sets it down in front as cover of its own kind, a tall middle (hides someone standing) between two lower
// wings (hide someone crouched), with the sandbags' rules (it stops every round, takes the damage and
// breaks; blasts at their plain rate); the next weapon comes up; Use beside it takes it back with the health it kept;
// others see it with its kind and planter (CoverSnapshot); bots plant theirs and hide behind it.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_FIRE, BUTTON_RELOAD, BUTTON_USE, CORE_BOT_PROFILES, DEFAULT_TDM_RULES, getWeapon, initPhysics, weaponCode, type CoverSnapshot, type GameEvent } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { Vec3 } from '../src/math.ts';
import { makeMap } from './helpers.ts';
import { assessSpot } from '../src/bots/cover.ts';
import type { PhysicsWorld } from '../src/sim/physics.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const RIOT = 'core.riot_shield';
const riotCode = () => weaponCode(getWeapon(RIOT));
const rules = { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimit: 0 };
/** A 40 × 16 m walled yard. */
const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4]]);
};
const at = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });
const give = (c: Combatant, id: string) => {
  const def = getWeapon(id);
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 });
  c.current = weaponCode(def);
  c.raiseTicks = 0;
};

interface CoverInner {
  id: number;
  kind: number;
  owner?: number;
  pos: Vec3;
  yaw: number;
  health: number;
  max: number;
}
interface Inner {
  physics: PhysicsWorld;
  covers: CoverInner[];
  pendingEvents: GameEvent[];
  splash(at: Vec3, radius: number, damage: number, edge: number, owner: Combatant | null, weapon: string, selfScale: number): void;
  spreadDir(dir: Vec3, spread: number): Vec3;
  eyeOf(c: Combatant): Vec3;
}
const inner = (m: Match) => m as unknown as Inner;
let seq = 0;

function yardWith() {
  const match = new Match(yard(), rules);
  const me = match.addHuman('me')!;
  const others = [match.addHuman('b')!, match.addHuman('c')!];
  for (let i = 0; i < 3; i++) match.step();
  const foe = others.find((c) => match.hostile(me, c))!;
  const mate = others.find((c) => !match.hostile(me, c))!;
  at(mate, 30, 2);
  inner(match).spreadDir = (d) => d;
  me.weapons.clear();
  give(me, 'core.pistol');
  give(me, RIOT);
  at(me, 10, 8);
  // Facing +x (east).
  me.yaw = Math.PI / 2;
  return { match, me, foe };
}

/** Steps with `me` pressing `buttons` on the first tick (facing its yaw), the foe idle. Returns the events. */
function press(match: Match, me: Combatant, buttons: number, n = 3): GameEvent[] {
  const out: GameEvent[] = [];
  for (let t = 0; t < n; t++) {
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: me.yaw, pitch: 0, buttons: t === 0 ? buttons : 0 }]);
    out.push(...match.step());
  }
  return out;
}

const plant = (match: Match, me: Combatant) => press(match, me, BUTTON_RELOAD);

describe('the riot shield planted as cover', () => {
  it('Reload plants it in front, facing you; it leaves your hands and the next weapon comes up; others see its kind and planter', () => {
    const { match, me } = yardWith();
    const events = plant(match, me);
    const covers = inner(match).covers;
    expect(covers.length).toBe(1);
    const cv = covers[0]!;
    expect(cv.kind).toBe(riotCode());
    expect(cv.owner).toBe(me.slot);
    expect(cv.pos.x).toBeGreaterThan(10.5);
    expect(cv.pos.x).toBeLessThan(11.2);
    expect(cv.pos.z).toBeCloseTo(8, 1);
    expect(cv.yaw).toBeCloseTo(Math.PI / 2, 5);
    expect(cv.health).toBe(getWeapon(RIOT).deploy!.health);
    expect(me.weapons.has(riotCode())).toBe(false);
    expect(me.current).toBe(weaponCode(getWeapon('core.pistol')));
    expect(events.some((e) => e.e === 'plant' && e.s === me.slot && e.on === 1)).toBe(true);
    const snap = match.snapshot([]).cv as CoverSnapshot[];
    expect(snap[0]![6]).toBe(riotCode());
    expect(snap[0]![7]).toBe(me.slot);
    match.destroy();
  });

  it('its parts: a middle taller than a standing body, wings that hide a crouched one, not a standing one', () => {
    const { match, me } = yardWith();
    plant(match, me);
    const ph = inner(match).physics;
    const cv = inner(match).covers[0]!;
    // Rays from the west toward +x, through the middle (z 8) and through a wing (z 8.8), at heights.
    const hits = (z: number, y: number) => ph.raycastHit({ x: 10.3, y, z }, { x: 1, y: 0, z: 0 }, 1.5) !== null;
    expect(hits(8, 0.4)).toBe(true);
    expect(hits(8, 1.85)).toBe(true);
    expect(hits(8, 2.05)).toBe(false);
    expect(hits(8.8, 0.9)).toBe(true);
    expect(hits(8.8, 1.3)).toBe(false);
    expect(hits(9.3, 0.5)).toBe(false);
    const box = getWeapon(RIOT).deploy!.boxes;
    expect(Math.max(...box.map((b) => b.half[1] * 2))).toBeGreaterThan(1.85);
    expect(Math.min(...box.map((b) => b.half[1] * 2))).toBeGreaterThan(1.02);
    expect(Math.min(...box.map((b) => b.half[1] * 2))).toBeLessThan(1.6);
    // A threat 15 m out in front, at eye height: behind the middle, standing is hidden (tall cover: step out to shoot);
    // behind a wing, crouched is hidden and standing sees over it (low cover).
    const threat = { x: 26, y: 1.6, z: 8 };
    const middle = assessSpot(ph, { x: 10.2, y: 0, z: 8 }, threat)!;
    expect(middle).not.toBeNull();
    expect(middle.low).toBe(false);
    expect(middle.peek).not.toBe(0);
    const wing = assessSpot(ph, { x: 10.2, y: 0, z: 8.8 }, threat)!;
    expect(wing).not.toBeNull();
    expect(wing.low).toBe(true);
    void cv;
    match.destroy();
  });

  it('the wider footprint: not where someone stands in front of a wing', () => {
    const { match, me, foe } = yardWith();
    at(foe, 11, 9.2);
    plant(match, me);
    expect(inner(match).covers.length).toBe(0);
    at(foe, 11, 10.2);
    plant(match, me);
    expect(inner(match).covers.length).toBe(1);
    match.destroy();
  });

  it('sandbags keep their six-number row (kind absent)', () => {
    const { match } = yardWith();
    const cv = { id: 99, kind: 0, pos: { x: 1, y: 0, z: 1 }, yaw: 0, half: { x: 1, y: 0.5, z: 0.3 }, health: 300, max: 300, bodies: [] };
    inner(match).covers.push(cv as unknown as CoverInner);
    expect((match.snapshot([]).cv as CoverSnapshot[])[0]!.length).toBe(6);
    inner(match).covers.length = 0;
    match.destroy();
  });

  it('it stops every round from the front (sandbag rules: no share gets through) and takes the damage', () => {
    const { match, me, foe } = yardWith();
    plant(match, me);
    me.health = 1000;
    // Crouched behind it: the foe 8 m out in front, aiming at my chest through it.
    give(foe, 'core.rifle');
    at(foe, 18, 8);
    const cv = inner(match).covers[0]!;
    const before = cv.health;
    const target = { x: 10, y: 0.6, z: 8 };
    // (Half a second of fire: the recoil climbs it over the top after that, as it should.)
    for (let t = 0; t < 30; t++) {
      match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: me.yaw, pitch: 0, buttons: 0 }]);
      const eye = inner(match).eyeOf(foe);
      const dx = target.x - eye.x, dy = target.y - eye.y, dz = target.z - eye.z;
      match.queueInputs(foe.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), buttons: BUTTON_FIRE }]);
      match.step();
    }
    expect(me.health).toBe(1000);
    expect(cv.health).toBeLessThan(before);
    match.destroy();
  });

  it('it breaks when its health is spent; a blast hurts it at the plain rate (sandbags take 1.5 ×)', () => {
    const { match, me, foe } = yardWith();
    plant(match, me);
    const cv = inner(match).covers[0]!;
    const centre = { x: cv.pos.x, y: cv.pos.y + 0.5, z: cv.pos.z };
    inner(match).splash(centre, 4, 100, 10, foe, 'core.rocket_launcher', 1);
    expect(cv.max - cv.health).toBeCloseTo(100, 0);
    for (let i = 0; i < 5; i++) inner(match).splash(centre, 4, 100, 10, foe, 'core.rocket_launcher', 1);
    expect(inner(match).covers.length).toBe(0);
    match.destroy();
  });

  it('Use beside it takes it back with the health it kept; planted again it keeps that wear', () => {
    const { match, me, foe } = yardWith();
    plant(match, me);
    const cv = inner(match).covers[0]!;
    inner(match).splash({ x: cv.pos.x, y: cv.pos.y + 0.5, z: cv.pos.z }, 4, 100, 10, foe, 'core.rocket_launcher', 1);
    const kept = cv.health;
    const events = press(match, me, BUTTON_USE);
    expect(inner(match).covers.length).toBe(0);
    expect(me.weapons.has(riotCode())).toBe(true);
    expect(me.current).toBe(riotCode());
    expect(events.some((e) => e.e === 'plant' && e.on === 0 && e.c === cv.id)).toBe(true);
    // It comes up (its raise) before it can go down again.
    press(match, me, 0, getWeapon(RIOT).raiseTicks + 1);
    plant(match, me);
    expect(inner(match).covers[0]!.health).toBeCloseTo(kept, 5);
    match.destroy();
  });

  it('only its planter takes it back', () => {
    const { match, me, foe } = yardWith();
    plant(match, me);
    at(foe, 11.6, 9);
    give(foe, 'core.pistol');
    press(match, foe, BUTTON_USE);
    expect(inner(match).covers.length).toBe(1);
    expect(foe.weapons.has(riotCode())).toBe(false);
    match.destroy();
  });

  it('not against a wall, in the air, or as your only weapon', () => {
    const { match, me, foe } = yardWith();
    // Something solid right in front (my own planted shield, with the foe up against it): no room for theirs.
    plant(match, me);
    give(foe, 'core.pistol');
    give(foe, RIOT);
    at(foe, 10.3, 8);
    foe.yaw = Math.PI / 2;
    plant(match, foe);
    expect(inner(match).covers.length).toBe(1);
    expect(foe.weapons.has(riotCode())).toBe(true);
    at(foe, 30, 2);
    press(match, me, BUTTON_USE);
    expect(inner(match).covers.length).toBe(0);
    press(match, me, 0, getWeapon(RIOT).raiseTicks + 1);
    at(me, 10, 8);
    me.move.grounded = false;
    me.move.pos.y = 3;
    press(match, me, BUTTON_RELOAD, 1);
    expect(inner(match).covers.length).toBe(0);
    at(me, 10, 8);
    me.weapons.delete(weaponCode(getWeapon('core.pistol')));
    plant(match, me);
    expect(inner(match).covers.length).toBe(0);
    expect(me.weapons.has(riotCode())).toBe(true);
    match.destroy();
  });

  it('a bot carrying it plants it in a fight at range with no cover about, and hides behind it', () => {
    let planted = 0;
    let near = 0;
    let stood = 0;
    for (let s = 0; s < 4 && !planted; s++) {
      const match = new Match(yard(), { ...rules, friendlyFire: 'off' });
      const me = match.addHuman('me')!;
      const bot = match.addBot('B', CORE_BOT_PROFILES[s % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.hard)!;
      for (let i = 0; i < 3; i++) match.step();
      if (!match.hostile(me, bot)) {
        match.destroy();
        continue;
      }
      bot.weapons.clear();
      give(bot, 'core.pistol');
      give(bot, RIOT);
      bot.current = weaponCode(getWeapon('core.pistol'));
      give(me, 'core.rifle');
      at(me, 4, 8);
      at(bot, 22, 8);
      me.health = 1_000_000;
      for (let t = 0; t < 900 && !planted; t++) {
        // Shooting near it now and then: it is under fire from 18 m in the open.
        const fire = t % 20 === 0 ? BUTTON_FIRE : 0;
        match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0, buttons: fire }]);
        match.step();
        bot.health = 100;
        const cv = inner(match).covers.find((c) => c.owner === bot.slot);
        if (cv) {
          planted++;
          // The shield faces the threat (west, toward me): it stands between us.
          expect(cv.pos.x).toBeLessThan(bot.move.pos.x);
          for (let k = 0; k < 60; k++) {
            match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0, buttons: 0 }]);
            match.step();
            bot.health = 100;
            // Behind its own shield's middle it hides standing (CoverSpot.stand).
            if ((bot as unknown as { bot?: { cover?: { stand?: boolean } | null } }).bot?.cover?.stand) stood++;
          }
          if (Math.hypot(bot.move.pos.x - cv.pos.x, bot.move.pos.z - cv.pos.z) < 2) near++;
        }
      }
      match.destroy();
    }
    expect(planted).toBeGreaterThan(0);
    expect(near).toBeGreaterThan(0);
    expect(stood).toBeGreaterThan(0);
  });
});
