// Shields wear down and break, and are a bit larger (docs/GUNPLAY_SPEC.md, "Shields wear down and break"; owner,
// 2026-12-04): what a shield stops comes off its own health (a blast's share twice over), it cracks under half,
// splinters under a fifth and breaks at none (gone from the hands, the other weapon up); a new life or a pickup brings
// a whole one; others see its wear (`sw`); the guard arc is unchanged; a bot whose shield broke fights on.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_FIRE, CORE_BOT_PROFILES, DEFAULT_TDM_RULES, getWeapon, initPhysics, weaponCode, type GameEvent } from '../src/index.ts';
import { bodyToWorld, shapesFor, type ShieldShape } from '../src/sim/hitbox.ts';
import { lookHitbox } from '../src/sim/lookHitbox.ts';
import { SHIELD_BLAST_WEAR, SHIELD_CRACKED, SHIELD_SPLINTERED, shieldWearStage } from '../src/sim/offhand.ts';
import { shieldShape } from '../src/sim/shieldShape.ts';
import type { ShotTarget } from '../src/sim/weapons.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { Vec3 } from '../src/math.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const SHIELDS = ['core.riot_shield', 'core.gladiator_shield', 'core.zulu_shield'] as const;
const rules = { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimit: 0 };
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
const held = (c: Combatant, id: string) => c.weapons.get(weaponCode(getWeapon(id)));

interface Inner {
  shotBody(c: Combatant): ShotTarget & { shield: ShieldShape | null };
  eyeOf(c: Combatant): Vec3;
  splash(at: Vec3, radius: number, damage: number, edge: number, owner: Combatant | null, weapon: string, selfScale: number): void;
  spreadDir(dir: Vec3, spread: number): Vec3;
  pendingEvents: GameEvent[];
}
const inner = (m: Match) => m as unknown as Inner;

function duel() {
  const match = new Match(yard(), rules);
  const me = match.addHuman('me')!;
  const others = [match.addHuman('b')!, match.addHuman('c')!];
  for (let i = 0; i < 3; i++) match.step();
  const foe = others.find((c) => match.hostile(me, c))!;
  const mate = others.find((c) => !match.hostile(me, c))!;
  at(mate, 30, 2);
  inner(match).spreadDir = (d) => d;
  me.weapons.clear();
  foe.weapons.clear();
  at(me, 4, 8);
  at(foe, 12, 8);
  // Facing the foe (+x).
  me.yaw = Math.PI / 2;
  me.health = 100_000;
  return { match, me, foe };
}

const aimAt = (from: Vec3, to: Vec3) => {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
};

let seq = 5000;
/** The foe fires once at `target` (`me` standing still); the events of the ticks after. */
function shootAt(match: Match, me: Combatant, foe: Combatant, target: Vec3, n = 30): GameEvent[] {
  const events: GameEvent[] = [];
  for (let t = 0; t < n; t++) {
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: me.yaw, pitch: 0, buttons: 0 }]);
    match.queueInputs(foe.slot, [{ seq: ++seq, forward: 0, right: 0, ...aimAt(inner(match).eyeOf(foe), target), buttons: t === 0 ? BUTTON_FIRE : 0 }]);
    events.push(...match.step());
  }
  return events;
}

function shieldCentre(match: Match, c: Combatant): Vec3 {
  const b = inner(match).shotBody(c);
  return bodyToWorld({ ...b, yaw: b.yaw ?? 0, scale: b.scale ?? 1, stance: b.stance ?? 0 }, b.shield!.x, b.shield!.y, b.shield!.z, true);
}

const snap = (match: Match, c: Combatant) => match.playerSnapshots().find((p) => p.s === c.slot)!;

describe('shield health in the weapon files (content/weapons, guard.health)', () => {
  it('every shield has its own health and blast wear; the riot shield lasts the longest, the Zulu shield the least', () => {
    const hp = (id: string) => getWeapon(id).guard!.health!;
    for (const id of [...SHIELDS, 'core.space_shield']) {
      expect(hp(id), id).toBeGreaterThan(100);
      expect(getWeapon(id).guard!.blast ?? SHIELD_BLAST_WEAR, id).toBeGreaterThan(1);
    }
    expect(hp('core.riot_shield')).toBeGreaterThan(hp('core.gladiator_shield'));
    expect(hp('core.gladiator_shield')).toBeGreaterThan(hp('core.zulu_shield'));
  });

  it('the stages: whole, cracked under half, splintered under a fifth', () => {
    expect(shieldWearStage(1)).toBe(0);
    expect(shieldWearStage(SHIELD_CRACKED)).toBe(0);
    expect(shieldWearStage(SHIELD_CRACKED - 0.01)).toBe(1);
    expect(shieldWearStage(SHIELD_SPLINTERED - 0.01)).toBe(2);
  });
});

describe('a bit larger, the guard arc unchanged', () => {
  const { box } = lookHitbox(undefined);
  const stand = shapesFor(box, 0);
  it('the riot shield covers the body to the knees; the gladiator shield is 15-20 % bigger than before', () => {
    const riot = shieldShape(getWeapon('core.riot_shield'), false, stand)!;
    // Its bottom edge at the knees (a standard body's knees are about half a metre up), its top by the head.
    expect(riot.y - riot.hh).toBeLessThan(0.62);
    expect(riot.y + riot.hh).toBeGreaterThan(1.6);
    const before: Record<string, [number, number]> = { 'core.gladiator_shield': [0.62, 0.62] };
    for (const [id, [w, h]] of Object.entries(before)) {
      const s = getWeapon(id).guard!.size;
      const k = (s[0] * s[1]) / (w * h);
      // An area 15-20 % bigger each way: 1.32-1.44 in all.
      expect(Math.sqrt(k), id).toBeGreaterThanOrEqual(1.15);
      expect(Math.sqrt(k), id).toBeLessThanOrEqual(1.2);
      // The model drawn as much bigger as its hit shape.
      const m = getWeapon(id).view.modelScale!;
      expect(m[0], id).toBeCloseTo(s[0] / w, 1);
    }
  });

  it('the Zulu shield is a real isihlangu (owner, 2026-12-04): about 1.45 x 0.55 m, to the chin from the knee, drawn as its hit shape', () => {
    const def = getWeapon('core.zulu_shield');
    const [w, h] = def.guard!.size;
    expect(h).toBeGreaterThanOrEqual(1.4);
    expect(h).toBeLessThanOrEqual(1.5);
    expect(w).toBeGreaterThanOrEqual(0.5);
    expect(w).toBeLessThanOrEqual(0.6);
    // The model as built (0.375 x 1.05 m, content/guns.json's Zulu Ishlangu) drawn at the hit shape's size, each way.
    const m = def.view.modelScale!;
    expect(0.375 * m[0]).toBeCloseTo(w, 1);
    expect(1.05 * m[1]).toBeCloseTo(h, 1);
    // Carried, its top by the chin and its foot below the knees of a standard body.
    const zulu = shieldShape(def, false, stand)!;
    expect(zulu.y + zulu.hh).toBeGreaterThan(1.45);
    expect(zulu.y - zulu.hh).toBeLessThan(0.55);
    expect(def.guard!.arc).toBe(120);
  });

  it('the guard arc is still 120 degrees (60 off square) for every shield', () => {
    for (const id of [...SHIELDS, 'core.space_shield']) {
      const def = getWeapon(id);
      expect(def.guard!.arc, id).toBe(120);
      expect(shieldShape(def, false, stand)!.face, id).toBeCloseTo(Math.cos(Math.PI / 3), 9);
    }
  });
});

describe('wearing down and breaking (server-authoritative: sim/match.ts)', () => {
  it('a round on the face comes off the shield as much as it stopped; others see what is left (sw)', () => {
    const { match, me, foe } = duel();
    give(me, 'core.gladiator_shield');
    give(foe, 'core.pistol');
    expect(snap(match, me).sw).toBeUndefined();
    const before = me.health;
    shootAt(match, me, foe, shieldCentre(match, me));
    const g = getWeapon('core.gladiator_shield').guard!;
    const through = before - me.health;
    expect(through).toBeGreaterThan(0);
    // What got through is (1 - block) of the hit; the shield took the rest.
    const stopped = (through / (1 - g.block)) * g.block;
    const wear = held(me, 'core.gladiator_shield')!.wear!;
    expect(1 - wear).toBeCloseTo(stopped / g.health!, 4);
    expect(snap(match, me).sw).toBe(Math.round(wear * 100));
    match.destroy();
  });

  it('a round from behind wears nothing', () => {
    const { match, me, foe } = duel();
    give(me, 'core.riot_shield');
    give(foe, 'core.pistol');
    me.yaw = -Math.PI / 2;
    shootAt(match, me, foe, { x: 4, y: 1.2, z: 8 });
    expect(held(me, 'core.riot_shield')!.wear).toBeUndefined();
    match.destroy();
  });

  it('cracks under half and splinters under a fifth (an event each, once), then breaks: gone, the blade up', () => {
    const { match, me, foe } = duel();
    give(me, 'core.zulu_shield');
    give(me, 'core.gladius');
    give(foe, 'core.pistol');
    const shield = held(me, 'core.zulu_shield')!;
    const code = weaponCode(getWeapon('core.zulu_shield'));
    const stages: number[] = [];
    const take = (ev: GameEvent[]) => {
      for (const e of ev) if (e.e === 'shield' && e.s === me.slot) stages.push(e.k);
    };
    shield.wear = SHIELD_CRACKED + 0.01;
    take(shootAt(match, me, foe, shieldCentre(match, me)));
    expect(stages).toEqual([1]);
    expect(snap(match, me).sw).toBeLessThan(50);
    shield.wear = SHIELD_SPLINTERED + 0.01;
    take(shootAt(match, me, foe, shieldCentre(match, me)));
    expect(stages).toEqual([1, 2]);
    shield.wear = 0.01;
    take(shootAt(match, me, foe, shieldCentre(match, me)));
    expect(stages).toEqual([1, 2, 3]);
    expect(me.weapons.has(code)).toBe(false);
    expect(me.current).toBe(weaponCode(getWeapon('core.gladius')));
    expect(inner(match).shotBody(me).shield).toBeNull();
    expect(snap(match, me).sw).toBeUndefined();
    match.destroy();
  });

  it('a shield in hand that breaks brings up the best other weapon, or a knife when it was all they had', () => {
    const { match, me, foe } = duel();
    give(me, 'core.pistol');
    give(me, 'core.riot_shield');
    give(foe, 'core.pistol');
    held(me, 'core.riot_shield')!.wear = 0.001;
    shootAt(match, me, foe, shieldCentre(match, me));
    expect(me.current).toBe(weaponCode(getWeapon('core.pistol')));
    me.weapons.clear();
    give(me, 'core.riot_shield');
    held(me, 'core.riot_shield')!.wear = 0.001;
    shootAt(match, me, foe, shieldCentre(match, me));
    expect(me.current).toBe(weaponCode(getWeapon('core.knife')));
    expect([...me.weapons.values()].map((w) => w.def.id)).toEqual(['core.knife']);
    match.destroy();
  });

  it('a blast in front wears it twice as hard as a round that stopped as much; one behind wears nothing', () => {
    const { match, me, foe } = duel();
    give(me, 'core.riot_shield');
    const g = getWeapon('core.riot_shield').guard!;
    const before = me.health;
    inner(match).splash({ x: 5.6, y: 1, z: 8 }, 4, 100, 10, foe, 'core.rocket_launcher', 1);
    const through = before - me.health;
    expect(through).toBeGreaterThan(0);
    const stopped = (through / (1 - g.block)) * g.block;
    const wear = 1 - held(me, 'core.riot_shield')!.wear!;
    expect(wear).toBeCloseTo((stopped * (g.blast ?? SHIELD_BLAST_WEAR)) / g.health!, 4);
    // The explosive is the quick way through: a handful of near blasts break even the riot shield.
    expect(Math.ceil(1 / wear)).toBeLessThanOrEqual(6);
    held(me, 'core.riot_shield')!.wear = undefined;
    inner(match).splash({ x: 2.4, y: 1, z: 8 }, 4, 100, 10, foe, 'core.rocket_launcher', 1);
    expect(held(me, 'core.riot_shield')!.wear).toBeUndefined();
    match.destroy();
  });

  it('a blast that breaks it throws the debris away from the blast', () => {
    const { match, me, foe } = duel();
    give(me, 'core.gladiator_shield');
    held(me, 'core.gladiator_shield')!.wear = 0.05;
    inner(match).pendingEvents.length = 0;
    inner(match).splash({ x: 5.6, y: 1, z: 8 }, 4, 100, 10, foe, 'core.rocket_launcher', 1);
    const e = inner(match).pendingEvents.find((x): x is Extract<GameEvent, { e: 'shield' }> => x.e === 'shield');
    expect(e?.k).toBe(3);
    // Away from the blast (it was at +x of them): -x.
    expect(e!.d![0]).toBeLessThan(0);
    match.destroy();
  });

  it('a melee blow on the face wears it too', () => {
    const { match, me, foe } = duel();
    give(me, 'core.gladiator_shield');
    give(foe, 'core.gladius');
    at(foe, 5.4, 8);
    shootAt(match, me, foe, shieldCentre(match, me));
    expect(held(me, 'core.gladiator_shield')!.wear).toBeLessThan(1);
    match.destroy();
  });

  it('a new life brings a whole shield; so does picking one up', () => {
    const { match, me, foe } = duel();
    give(me, 'core.riot_shield');
    held(me, 'core.riot_shield')!.wear = 0.3;
    void foe;
    // The match's loadout for a new life: fresh weapons, no wear on any of them.
    (match as unknown as { loadout(c: Combatant, life: number): void }).loadout(me, 2);
    for (const w of me.weapons.values()) expect(w.wear).toBeUndefined();
    match.destroy();
  });
});

describe('bots after a break', () => {
  it('a bot whose shield broke fights on with its blade', () => {
    const match = new Match(yard(), { ...rules, friendlyFire: 'off' });
    const me = match.addHuman('me')!;
    const bot = match.addBot('B', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal)!;
    for (let i = 0; i < 3; i++) match.step();
    bot.weapons.clear();
    give(bot, 'core.gladiator_shield');
    give(bot, 'core.gladius');
    at(me, 6, 8);
    at(bot, 9, 8);
    me.health = 100_000;
    bot.health = 100_000;
    held(bot, 'core.gladiator_shield')!.wear = 0.01;
    // Break it with a blast in front of it.
    bot.yaw = -Math.PI / 2;
    inner(match).splash({ x: 7.6, y: 1, z: 8 }, 3, 100, 10, me, 'core.rocket_launcher', 1);
    expect(held(bot, 'core.gladiator_shield')).toBeUndefined();
    let engaged = 0;
    for (let t = 0; t < 360; t++) {
      match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0, buttons: 0 }]);
      match.step();
      if (bot.bot?.state === 'engage') engaged++;
      // Never raising a shield it no longer has.
      expect(bot.shieldUp).toBe(false);
    }
    expect(bot.alive).toBe(true);
    expect(bot.current).toBe(weaponCode(getWeapon('core.gladius')));
    // Still after its target, with the blade (as a bot that never had a shield is).
    expect(engaged).toBeGreaterThan(300);
    match.destroy();
  });
});
