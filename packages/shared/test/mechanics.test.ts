import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_ALT,
  BUTTON_JUMP,
  BUTTON_SPRINT,
  BUTTON_FIRE,
  BUTTON_RELOAD,
  BUTTON_ZOOM,
  BUTTON_THROW,
  CORE_ITEMS,
  DEFAULT_DEATHMATCH_RULES,
  PLAYER,
  THROWABLE_DEFS,
  MODEL_FALLBACKS, WEAPONS_BY_SLOT,
  getWeapon,
  gunplayOf,
  hitZone,
  initPhysics,
  lookAngles,
  predictThrow,
  weaponByCode,
  weaponCode,
  type GameEvent,
  type MapDocument,
  type PlayerInput,
} from '../src/index.ts';
import { Match, heldWeapon, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap, wearPick } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const rules = { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 };
const eye = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y + PLAYER.eyeHeight, z: p.z });
const chest = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y + 1, z: p.z });

/** An open yard 40 × 16 m (x -4..36, z -4..12) with walls round it. */
function yard(spawns: [number, number, number][]): MapDocument {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, spawns);
}

class Driver {
  seq = 0;
  constructor(readonly match: Match) {}
  input(c: Combatant, i: Partial<PlayerInput>): void {
    this.match.queueInputs(c.slot, [{ seq: ++this.seq, forward: 0, right: 0, yaw: c.yaw, pitch: c.pitch, buttons: 0, ...i }]);
  }
  run(n: number, each: () => void = () => {}): GameEvent[] {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) {
      each();
      out.push(...this.match.step());
    }
    return out;
  }
}

function give(c: Combatant, id: string): void {
  const def = getWeapon(id);
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  c.current = weaponCode(def);
  c.raiseTicks = 0;
  c.fireCooldown = 0;
}

/** A shooter at the origin aiming at a target; returns the match, driver and players. */
function duel(targets: [number, number, number][], weaponId: string) {
  const match = new Match(yard([[0, 0, 4], ...targets]), rules);
  const d = new Driver(match);
  const a = match.addHuman('a')!;
  const others = targets.map((_, i) => match.addHuman(`t${i}`)!);
  for (const c of others) wearPick(match, c);
  // Spawns are picked by distance from enemies, so place everyone by hand.
  a.move = { pos: { x: 0, y: 0, z: 4 }, velY: 0, grounded: true };
  targets.forEach((t, i) => (others[i]!.move = { pos: { x: t[0], y: t[1], z: t[2] }, velY: 0, grounded: true }));
  give(a, weaponId);
  const look = lookAngles(eye(a.move.pos), chest(others[0]!.move.pos));
  const aim = (extra: Partial<PlayerInput> = {}) => d.input(a, { yaw: look.yaw, pitch: look.pitch, ...extra });
  return { match, d, a, others, aim };
}

describe('hit zones and spread', () => {
  it('splits a body into head, torso and legs', () => {
    const feet = { x: 0, y: 2, z: 0 };
    expect(hitZone(feet, 2 + 1.7)).toBe(1);
    expect(hitZone(feet, 2 + 1.1)).toBe(0);
    expect(hitZone(feet, 2 + 0.4)).toBe(2);
  });

  it('a scoped sniper head shot kills outright and is called a headshot; leg hits do less', () => {
    const { match, d, a, others } = duel([[30, 0, 4]], 'core.sniper');
    const target = others[0]!;
    const head = lookAngles(eye(a.move.pos), { x: target.move.pos.x, y: target.move.pos.y + 1.68, z: target.move.pos.z });
    // Bring the scope up first: accuracy blends in over the ADS time.
    d.run(gunplayOf(getWeapon('core.sniper')).accuracy!.adsTicks, () => d.input(a, { yaw: head.yaw, pitch: head.pitch, buttons: BUTTON_ZOOM }));
    const ev = d.run(3, () => d.input(a, { yaw: head.yaw, pitch: head.pitch, buttons: BUTTON_FIRE | BUTTON_ZOOM }));
    // The round flies 30 m (a tick or two), so where it landed comes in the shot or the impact that follows.
    const landed = ev.find((e) => e.e === 'impact' || (e.e === 'shot' && !e.fl));
    expect(landed && (landed.e === 'impact' ? landed.z : landed.e === 'shot' ? landed.z?.[0] : null)).toBe(1);
    expect(ev.some((e) => e.e === 'kill' && e.hs === 1)).toBe(true);
    void match;

    const legs = duel([[12, 0, 4]], 'core.rifle');
    const t2 = legs.others[0]!;
    const low = lookAngles(eye(legs.a.move.pos), { x: t2.move.pos.x, y: t2.move.pos.y + 0.45, z: t2.move.pos.z });
    legs.d.run(1, () => legs.d.input(legs.a, { yaw: low.yaw, pitch: low.pitch, buttons: BUTTON_FIRE }));
    expect(100 - t2.health).toBeCloseTo(getWeapon('core.rifle').damage * gunplayOf(getWeapon('core.rifle')).legs, 5);
  });

  it('a sniper rifle fired from the hip sprays; through the scope it is dead on', () => {
    const shots = (buttons: number) => {
      const { d, aim, a, others } = duel([[30, 0, 4]], 'core.sniper');
      // Scoped: bring the scope up before the first shot (accuracy blends in over the ADS time).
      if (buttons & BUTTON_ZOOM) d.run(25, () => aim({ buttons: BUTTON_ZOOM }));
      let hits = 0;
      let fired = 0;
      for (let i = 0; i < 12; i++) {
        heldWeapon(a).mag = 5;
        const ev = d.run(80, () => aim({ buttons }));
        hits += ev.filter((e) => (e.e === 'shot' && e.hit[0] !== null) || (e.e === 'impact' && e.hit !== null)).length;
        fired += ev.filter((e) => e.e === 'shot').length;
        // Keep the target standing so every shot counts.
        others[0]!.health = 100;
        others[0]!.alive = true;
        d.run(1, () => aim());
      }
      return hits / Math.max(1, fired);
    };
    const scoped = shots(BUTTON_FIRE | BUTTON_ZOOM);
    const hip = shots(BUTTON_FIRE);
    // (Scoped: each 80-tick window fires a second round 50 ticks after the first, its kick not quite settled; a
    // person's rounds are rolled from the input that fired them, sim/gunplay.ts shotRoll, so one may graze past.)
    expect(scoped).toBeGreaterThanOrEqual(0.9);
    expect(hip).toBeLessThan(0.6);
  });
});

describe('throw arc', () => {
  it('predicts where a frag grenade bounces and stops, matching the real throw', () => {
    const { match, d, a } = duel([[30, 0, 4]], 'core.pistol');
    a.throwable = { kind: 'frag', count: 1 };
    const yaw = Math.PI / 2;
    const pitch = 0.35;
    const plan = predictThrow(THROWABLE_DEFS.frag.projectile, a.move.pos, yaw, pitch, 0.12, (o, dir, len) => match.physics.raycastNormal(o, dir, len));
    expect(plan.bounces.length).toBeGreaterThan(0);
    // Follow the real grenade until it goes off.
    const track: { x: number; y: number; z: number }[] = [];
    let burst: { x: number; y: number; z: number } | null = null;
    for (let i = 0; i < 400 && !burst; i++) {
      const ev = d.run(1, () => d.input(a, { yaw, pitch, buttons: i === 0 ? BUTTON_THROW : 0 }));
      const nade = (match as unknown as { projectiles: { pos: { x: number; y: number; z: number } }[] }).projectiles[0];
      if (nade) track.push({ ...nade.pos });
      const boom = ev.find((e) => e.e === 'explode');
      if (boom && boom.e === 'explode') burst = { x: boom.p[0], y: boom.p[1], z: boom.p[2] };
    }
    expect(burst).not.toBeNull();
    expect(Math.hypot(burst!.x - plan.end.x, burst!.z - plan.end.z)).toBeLessThan(0.5);
    // The first bounce is where the real one first turned upward.
    const firstBounce = plan.bounces[0]!;
    expect(track.some((p) => Math.hypot(p.x - firstBounce.x, p.y - firstBounce.y, p.z - firstBounce.z) < 0.4)).toBe(true);
  });
});

describe('extended arsenal', () => {
  it('has 30+ weapons, every one with a model, a pickup and sane numbers; slots hold several', () => {
    expect(WEAPONS_BY_SLOT.length).toBeGreaterThanOrEqual(30);
    const read = (file: string) => (JSON.parse(readFileSync(new URL(`../../../content/${file}`, import.meta.url), 'utf8')) as { models: { out: string }[] }).models.map((m) => m.out);
    const repoModels = new Set(read('models.json'));
    // Models built from downloads (content/guns.json) keep a stand-in that needs no file: made in code (MODEL_FALLBACKS).
    const models = new Set([...repoModels, ...read('guns.json')]);
    for (const w of WEAPONS_BY_SLOT) {
      expect(models.has(w.view.model) || w.view.model.startsWith('procedural/'), `${w.id} model`).toBe(true);
      if (!repoModels.has(w.view.model) && !w.view.model.startsWith('procedural/')) expect(MODEL_FALLBACKS[w.view.model]?.startsWith('procedural/'), `${w.id} fallback`).toBe(true);
      expect(weaponByCode(weaponCode(w))).toBe(w);
      // The Fort Wars Builder is handed out by the mode, never picked up.
      if (w.id !== 'core.knife' && w.id !== 'core.pistol' && w.id !== 'core.builder') expect(CORE_ITEMS.some((i) => i.effect.kind === 'weapon' && i.effect.weapon === w.id), `${w.id} pickup`).toBe(true);
      expect(w.slot).toBeGreaterThanOrEqual(1);
      expect(w.slot).toBeLessThanOrEqual(9);
      expect(w.fireIntervalTicks).toBeGreaterThan(0);
      if (w.kind === 'projectile') expect(w.projectile, w.id).toBeDefined();
      if (w.heat) expect(w.magazine).toBe(0);
    }
    for (const slot of [2, 3, 4, 6, 9]) expect(WEAPONS_BY_SLOT.filter((w) => w.slot === slot).length, `slot ${slot}`).toBeGreaterThanOrEqual(3);
  });

  it('the battle axe hits hard and shoves; its haft barrel fires a short scattershot from two shells of its own', () => {
    const near = duel([[0, 0, 5.8]], 'core.battle_axe');
    const target = near.others[0]!;
    near.d.run(12, () => near.aim({ buttons: BUTTON_FIRE }));
    expect(target.health).toBe(PLAYER.maxHealth - getWeapon('core.battle_axe').damage);
    expect(target.move.vz ?? 0).toBeGreaterThan(2);
    const far = duel([[0, 0, 10]], 'core.battle_axe');
    heldWeapon(far.a).alt = 2;
    // Out of the swing's reach, in the barrel's.
    far.d.run(12, () => far.aim({ buttons: BUTTON_FIRE }));
    expect(far.others[0]!.health).toBe(PLAYER.maxHealth);
    // The swing's recovery first.
    far.d.run(getWeapon('core.battle_axe').fireIntervalTicks, () => far.aim());
    far.d.run(6, () => far.aim({ buttons: BUTTON_ALT }));
    expect(far.others[0]!.health).toBeLessThan(PLAYER.maxHealth);
    expect(heldWeapon(far.a).alt).toBe(1);
  });

  it("the battle axe's blunderbuss: a wide pellet blast that kicks the aim, and swings still work right after", () => {
    const axe = getWeapon('core.battle_axe');
    const alt = axe.alt!;
    const { d, a, others, aim } = duel([[0, 0, 7]], 'core.battle_axe');
    heldWeapon(a).alt = 2;
    const target = others[0]!;
    const ev = d.run(2, () => aim({ buttons: BUTTON_ALT }));
    const shot = ev.find((e) => e.e === 'shot');
    expect(shot?.e === 'shot' && shot.alt).toBe(1);
    expect(shot?.e === 'shot' && shot.to.length).toBe(alt.pellets);
    // 3 m: most of the pattern lands, at full damage.
    expect(target.health).toBeLessThan(PLAYER.maxHealth - 30);
    expect(target.health).toBeGreaterThan(PLAYER.maxHealth - alt.damage! * alt.pellets! - 1);
    // The heavy kick moved the aim up.
    expect(a.gun.rp).toBeGreaterThan(0.05);
    expect(heldWeapon(a).alt).toBe(1);
    // The aim settles back.
    d.run(120, () => aim());
    expect(a.gun.rp).toBe(0);
    // Swinging still works (and spends no shells).
    target.move = { pos: { x: 0, y: 0, z: 6 }, velY: 0, grounded: true };
    const before = target.health;
    d.run(6, () => d.input(a, { ...lookAngles(eye(a.move.pos), chest(target.move.pos)), buttons: BUTTON_FIRE }));
    expect(target.health).toBe(Math.max(0, before - axe.damage));
    expect(heldWeapon(a).alt).toBe(1);
  });

  it("the battle axe's barrel falls off fast: at 14 m it does far less than the Shotgun", () => {
    const hurt = (id: string, buttons: number) => {
      let total = 0;
      for (let i = 0; i < 6; i++) {
        const { d, a, others, aim } = duel([[14, 0, 4]], id);
        heldWeapon(a).alt = 2;
        const shot = d.run(2, () => aim({ buttons })).find((e) => e.e === 'shot');
        // Pellets reach well past the swing (the barrel's own range, not the blade's).
        if (shot?.e === 'shot') expect(Math.max(...shot.to.map((t) => Math.hypot(t[0] - shot.from[0], t[2] - shot.from[2])))).toBeGreaterThan(12);
        total += PLAYER.maxHealth - others[0]!.health;
      }
      return total / 6;
    };
    const axe = hurt('core.battle_axe', BUTTON_ALT);
    const shotgun = hurt('core.shotgun', BUTTON_FIRE);
    expect(axe).toBeLessThan(shotgun);
    expect(axe).toBeLessThan(25);
  });

  it("the battle axe's barrel loads one shot at a time from its shells, slowly; a swing interrupts loading", () => {
    const axe = getWeapon('core.battle_axe');
    const alt = axe.alt!;
    const r = alt.reload!;
    const { match, d, a, aim } = duel([[20, 0, 4]], 'core.battle_axe');
    const w = heldWeapon(a);
    w.alt = 0;
    w.reserve = 3;
    // An empty barrel: the alt trigger starts loading instead of firing.
    const empty = d.run(2, () => aim({ buttons: BUTTON_ALT }));
    expect(empty.some((e) => e.e === 'shot')).toBe(false);
    expect(a.reloadTicks).toBeGreaterThan(0);
    // One load is in after the opening and one `each`, not before.
    d.run(r.start + r.each - 4, () => aim());
    expect(w.alt).toBe(0);
    d.run(6, () => aim());
    expect(w.alt).toBe(1);
    expect(w.reserve).toBe(2);
    d.run(r.each + r.end + 4, () => aim());
    expect(w.alt).toBe(alt.max);
    expect(w.reserve).toBe(1);
    expect(a.reloadTicks).toBe(0);
    // Both loads go; the reload key loads the last shell; a swing mid-load stops it with nothing lost.
    d.run(alt.fireIntervalTicks * 2 + 4, () => aim({ buttons: BUTTON_ALT }));
    expect(w.alt).toBe(0);
    d.run(2, () => aim({ buttons: BUTTON_RELOAD }));
    expect(a.reloadTicks).toBeGreaterThan(0);
    d.run(10, () => aim());
    d.run(2, () => aim({ buttons: BUTTON_FIRE }));
    expect(a.reloadTicks).toBe(0);
    expect(w.alt).toBe(0);
    expect(w.reserve).toBe(1);
    // Out of shells: nothing to load. A shell box tops the reserve up (not past its cap).
    w.reserve = 0;
    d.run(2, () => aim({ buttons: BUTTON_RELOAD }));
    expect(a.reloadTicks).toBe(0);
    const shells = CORE_ITEMS.find((i) => i.effect.kind === 'ammo' && i.effect.ammo === 'shells')!;
    expect((match as unknown as { applyItem(c: Combatant, i: typeof shells): boolean }).applyItem(a, shells)).toBe(true);
    expect(w.reserve).toBe(axe.pickupAmmo);
    expect(w.alt).toBe(0);
  });

  it('a second trigger with its own barrel leaves the other weapons as they were', () => {
    // The rifle's underbarrel grenade still refills from explosives and doesn't reload from the rifle's reserve.
    const rifle = getWeapon('core.rifle');
    expect(rifle.alt?.reload).toBeUndefined();
    const { d, a, aim } = duel([[20, 0, 4]], 'core.rifle');
    const w = heldWeapon(a);
    w.alt = 0;
    w.mag = rifle.magazine - 5;
    d.run(2, () => aim({ buttons: BUTTON_RELOAD }));
    d.run(rifle.reloadTicks + 5, () => aim());
    expect(w.mag).toBe(rifle.magazine);
    expect(w.alt).toBe(0);
    // Shotgun double barrel unchanged: 16 pellets from the magazine, no kick from the alt.
    give(a, 'core.shotgun');
    d.run(5, () => aim());
    const shots = d.run(2, () => aim({ buttons: BUTTON_ALT })).filter((e) => e.e === 'shot');
    expect(shots).toHaveLength(1);
    expect(shots[0]!.e === 'shot' && shots[0]!.to.length).toBe(16);
    // The knife swings as before (melee without a barrel: the alt button does nothing).
    give(a, 'core.knife');
    d.run(5, () => aim());
    expect(d.run(3, () => aim({ buttons: BUTTON_ALT })).some((e) => e.e === 'shot' || e.e === 'melee')).toBe(false);
  });

  it('semi-auto fires once per press, burst fires three per press', () => {
    const { d, a, aim } = duel([[20, 0, 4]], 'core.hand_cannon');
    const shots = (ev: GameEvent[]) => ev.filter((e) => e.e === 'shot').length;
    expect(shots(d.run(80, () => aim({ buttons: BUTTON_FIRE })))).toBe(1);
    expect(shots(d.run(2, () => aim()))).toBe(0);
    expect(shots(d.run(2, () => aim({ buttons: BUTTON_FIRE })))).toBe(1);
    give(a, 'core.burst_rifle');
    d.run(5, () => aim());
    expect(shots(d.run(20, () => aim({ buttons: BUTTON_FIRE })))).toBe(3);
    expect(heldWeapon(a).mag).toBe(21);
  });

  it('the spin gun spins up before firing; the railgun charges every shot and pierces a line of players', () => {
    const lmg = duel([[20, 0, 4]], 'core.lmg');
    const first = lmg.d.run(40, () => lmg.aim({ buttons: BUTTON_FIRE })).findIndex((e) => e.e === 'shot');
    expect(first).toBeGreaterThanOrEqual(0);
    expect(lmg.match.tick).toBeGreaterThan(getWeapon('core.lmg').windupTicks!);
    const { d, others, aim } = duel([[10, 0, 4], [16, 0, 4], [22, 0, 4]], 'core.railgun');
    // Scoped in (the railgun fired from the hip sprays).
    const ev = d.run(getWeapon('core.railgun').windupTicks! - 2, () => aim({ buttons: BUTTON_FIRE | BUTTON_ZOOM }));
    expect(ev.some((e) => e.e === 'shot')).toBe(false);
    d.run(4, () => aim({ buttons: BUTTON_FIRE | BUTTON_ZOOM }));
    // One shot through all three: 90 damage each, less where it passes at leg height.
    expect(others.filter((o) => o.health <= 100 - 90 * 0.75).length).toBe(3);
  });

  it('the laser overheats and locks until it has cooled right down', () => {
    const { d, a, aim } = duel([[30, 0, 10]], 'core.laser_rifle');
    const laser = heldWeapon(a);
    const ev = d.run(200, () => aim({ yaw: Math.PI / 2 + 0.6, buttons: BUTTON_FIRE }));
    expect(laser.overheated || ev.filter((e) => e.e === 'shot').length < 100).toBe(true);
    const fired = ev.filter((e) => e.e === 'shot').length;
    expect(fired).toBeGreaterThan(30);
    expect(fired).toBeLessThan(90);
    d.run(150, () => aim());
    expect(laser.heat).toBe(0);
    expect(laser.overheated).toBe(false);
  });

  it('chain lightning jumps to a second enemy nearby', () => {
    const { d, others, aim } = duel([[10, 0, 4], [12, 0, 8]], 'core.arc_caster');
    const ev = d.run(3, () => aim({ buttons: BUTTON_FIRE }));
    const arc = ev.find((e) => e.e === 'arc');
    expect(arc && arc.e === 'arc' && arc.pts.length).toBe(3);
    expect(others[1]!.health).toBeLessThan(PLAYER.maxHealth);
  });

  it('a Stormvolt bolt leaps from the player it strikes to one nearby, for half damage; alone, no arc', () => {
    const { d, others, aim } = duel([[10, 0, 4], [10, 0, 7]], 'core.stormvolt');
    const ev = d.run(20, () => aim({ buttons: BUTTON_FIRE }));
    const arcs = ev.filter((e) => e.e === 'arc');
    expect(arcs.length).toBeGreaterThan(0);
    // Drawn from where the bolt struck, not from the muzzle.
    expect(arcs.every((e) => e.e === 'arc' && e.b === 1 && e.pts.length === 3)).toBe(true);
    const hitFirst = PLAYER.maxHealth - others[0]!.health;
    const hitSecond = PLAYER.maxHealth - others[1]!.health;
    expect(hitFirst).toBeGreaterThan(0);
    expect(hitSecond).toBeGreaterThan(0);
    expect(hitSecond).toBeLessThan(hitFirst);

    const alone = duel([[10, 0, 4]], 'core.stormvolt');
    const quiet = alone.d.run(20, () => alone.aim({ buttons: BUTTON_FIRE }));
    expect(alone.others[0]!.health).toBeLessThan(PLAYER.maxHealth);
    expect(quiet.some((e) => e.e === 'arc')).toBe(false);
  });

  it('the Hyper Lumen charges while held and fires on release: a tap is weak, a full charge kills only to the head', () => {
    const shoot = (ticks: number, head: boolean) => {
      const { d, a, others } = duel([[20, 0, 4]], 'core.lumen');
      const t = others[0]!;
      const at = lookAngles(eye(a.move.pos), head ? { x: t.move.pos.x, y: t.move.pos.y + 1.68, z: t.move.pos.z } : chest(t.move.pos));
      const held = d.run(ticks, () => d.input(a, { yaw: at.yaw, pitch: at.pitch, buttons: BUTTON_ZOOM | BUTTON_FIRE }));
      // Nothing fires while the trigger is held.
      expect(held.some((e) => e.e === 'shot')).toBe(false);
      const ev = d.run(2, () => d.input(a, { yaw: at.yaw, pitch: at.pitch, buttons: BUTTON_ZOOM }));
      const shot = ev.find((e) => e.e === 'shot');
      return { shot: shot?.e === 'shot' ? shot : undefined, t };
    };
    const tap = shoot(1, false);
    expect(tap.shot?.c).toBeLessThan(0.1);
    const tapDamage = PLAYER.maxHealth - tap.t.health;
    expect(tapDamage).toBeGreaterThan(15);
    expect(tapDamage).toBeLessThan(35);

    const body = shoot(70, false);
    expect(body.shot?.c).toBe(1);
    expect(body.t.alive).toBe(true);
    expect(PLAYER.maxHealth - body.t.health).toBeGreaterThan(tapDamage * 3);

    const head = shoot(70, true);
    expect(head.shot?.z?.[0]).toBe(1);
    expect(head.t.alive).toBe(false);
    // Through full armour too.
    const armoured = duel([[20, 0, 4]], 'core.lumen');
    const tgt = armoured.others[0]!;
    tgt.armor = 100;
    const hd = lookAngles(eye(armoured.a.move.pos), { x: tgt.move.pos.x, y: tgt.move.pos.y + 1.68, z: tgt.move.pos.z });
    armoured.d.run(70, () => armoured.d.input(armoured.a, { yaw: hd.yaw, pitch: hd.pitch, buttons: BUTTON_ZOOM | BUTTON_FIRE }));
    armoured.d.run(2, () => armoured.d.input(armoured.a, { yaw: hd.yaw, pitch: hd.pitch, buttons: BUTTON_ZOOM }));
    expect(tgt.alive).toBe(false);
  });

  it('the Repulsion Cannon winds up, then throws everyone in its cone back and up, harder up close; not behind or beside it', () => {
    const { match, d, a, others, aim } = duel([[3, 0, 4], [7, 0, 4], [-3, 0, 4], [2, 0, 9]], 'core.repulsion');
    const [near, far, behind, beside] = others as [Combatant, Combatant, Combatant, Combatant];
    // A quarter second of wind-up first: nothing yet.
    const early = d.run(10, () => aim({ buttons: BUTTON_FIRE }));
    expect(early.some((e) => e.e === 'wave')).toBe(false);
    const ev = d.run(8, () => aim({ buttons: BUTTON_FIRE }));
    const wave = ev.find((e) => e.e === 'wave');
    expect(wave?.e === 'wave' && wave.r).toBe(8);
    expect(near.move.vx ?? 0).toBeGreaterThan(5);
    expect(near.move.velY).toBeGreaterThan(2);
    expect(far.move.vx ?? 0).toBeGreaterThan(1);
    expect(far.move.vx ?? 0).toBeLessThan(near.move.vx ?? 0);
    expect(near.health).toBeLessThan(PLAYER.maxHealth);
    expect(PLAYER.maxHealth - near.health).toBeLessThanOrEqual(15);
    for (const c of [behind, beside]) {
      expect(Math.abs(c.move.vx ?? 0) + Math.abs(c.move.vz ?? 0)).toBe(0);
      expect(c.health).toBe(PLAYER.maxHealth);
    }
    // Three charges, then nothing until one comes back (4 s).
    const held = heldWeapon(a);
    expect(held.mag).toBe(2);
    d.run(200, () => aim({ buttons: BUTTON_FIRE }));
    expect(held.mag).toBe(0);
    const waves = (n: number) => d.run(n, () => aim({ buttons: BUTTON_FIRE })).filter((e) => e.e === 'wave').length;
    expect(waves(20)).toBe(0);
    d.run(4 * 60, () => aim());
    expect(held.mag).toBeGreaterThanOrEqual(1);
    expect(waves(60)).toBeGreaterThanOrEqual(1);
    void match;
  });

  it('a gun with a wind-up or charge sound tells everyone how far it has wound (wu); a plain gun, or a wind-up without one, does not', () => {
    const wu = (match: Match, c: Combatant) => match.playerSnapshots().find((p) => p.s === c.slot)!.wu;
    // The Repulsion Cannon's wind-up (15 ticks): up as it winds, gone once the blast resets it.
    const r = duel([[3, 0, 4]], 'core.repulsion');
    expect(wu(r.match, r.a)).toBeUndefined();
    r.d.run(5, () => r.aim({ buttons: BUTTON_FIRE }));
    expect(wu(r.match, r.a)).toBe(Math.round((100 * 5) / 15));
    const blast = r.d.run(10, () => r.aim({ buttons: BUTTON_FIRE })).some((e) => e.e === 'wave');
    expect(blast).toBe(true);
    r.d.run(1, () => r.aim());
    expect(wu(r.match, r.a)).toBeUndefined();
    // The Hyper Lumen's charge (60 ticks): climbs while held, gone as it fires on release.
    const l = duel([[20, 0, 4]], 'core.lumen');
    l.d.run(30, () => l.aim({ buttons: BUTTON_FIRE }));
    expect(wu(l.match, l.a)).toBe(50);
    l.d.run(60, () => l.aim({ buttons: BUTTON_FIRE }));
    expect(wu(l.match, l.a)).toBe(100);
    const shot = l.d.run(2, () => l.aim()).some((e) => e.e === 'shot');
    expect(shot).toBe(true);
    expect(wu(l.match, l.a)).toBeUndefined();
    // The Railgun winds up too, but has no sound for it: nothing sent.
    const g = duel([[20, 0, 4]], 'core.railgun');
    expect(getWeapon('core.railgun').windupTicks).toBeGreaterThan(2);
    g.d.run(2, () => g.aim({ buttons: BUTTON_FIRE }));
    expect(wu(g.match, g.a)).toBeUndefined();
  });

  it('the Repulsion Cannon throws a mine lying in its cone: a planted mine comes loose', () => {
    const { match, d, a, aim } = duel([[20, 0, 4]], 'core.repulsion');
    a.throwable = { kind: 'mine', count: 1 };
    // Drop a mine 2-3 m ahead and let it settle.
    d.run(2, () => aim({ pitch: -0.9, buttons: BUTTON_THROW }));
    d.run(90, () => aim({ pitch: -0.9 }));
    const mine = (match as unknown as { projectiles: { pos: { x: number }; vel: { x: number }; stuck?: boolean }[] }).projectiles[0]!;
    expect(mine.stuck).toBe(true);
    const x = mine.pos.x;
    d.run(18, () => aim({ pitch: -0.5, buttons: BUTTON_FIRE }));
    expect(mine.stuck).toBe(false);
    d.run(10, () => aim({ pitch: -0.5 }));
    expect(mine.pos.x).toBeGreaterThan(x + 0.5);
  });

  it('a Gravity Inverter lifts an enemy who steps on it to about 4 m for 2 s (no jump or sprint), then drops them', () => {
    const { match, d, a, others, aim } = duel([[20, 0, 4]], 'core.pistol');
    const t = others[0]!;
    a.throwable = { kind: 'inverter', count: 1 };
    d.run(2, () => aim({ pitch: -0.4, buttons: BUTTON_THROW }));
    d.run(90, () => aim({ pitch: -0.4 }));
    const mine = (match as unknown as { projectiles: { pos: { x: number; y: number; z: number }; stuck?: boolean }[] }).projectiles[0]!;
    expect(mine.stuck).toBe(true);
    // Onto it.
    t.move = { pos: { x: mine.pos.x, y: 0, z: mine.pos.z }, velY: 0, grounded: true };
    const ground = t.move.pos.y;
    const ev = d.run(1, () => aim());
    const lift = ev.find((e) => e.e === 'float');
    // (The thrower stands in its square too: up they go as well, inverterRules.test.ts.)
    expect(lift?.e === 'float' && [...lift.t].sort()).toEqual([a.slot, t.slot].sort());
    expect(t.float).toBeDefined();
    let top = ground;
    let jumped = false;
    for (let i = 0; i < 115; i++) {
      d.input(t, { buttons: BUTTON_JUMP | BUTTON_SPRINT, forward: 1 });
      d.run(1, () => aim());
      top = Math.max(top, t.move.pos.y);
      if (i > 60 && t.move.velY > 1) jumped = true;
    }
    expect(top - ground).toBeGreaterThan(3.5);
    expect(top - ground).toBeLessThan(4.5);
    expect(jumped).toBe(false);
    // Down again once it ends (it counts the floater's own inputs, as client prediction does), and the landing costs 5
    // health (inverterLanding.test.ts).
    d.run(120, () => {
      d.input(t, {});
      aim();
    });
    expect(t.float).toBeUndefined();
    expect(t.move.grounded).toBe(true);
    expect(t.health).toBeCloseTo(PLAYER.maxHealth - 5, 3);
    expect((match as unknown as { projectiles: unknown[] }).projectiles.length).toBe(0);
  });

  it('a Gravity Inverter leaves the one who laid it on the ground (owner, 2026-12-27)', () => {
    const { match, d, a, aim } = duel([[20, 0, 4]], 'core.pistol');
    a.throwable = { kind: 'inverter', count: 1 };
    d.run(2, () => aim({ pitch: -0.4, buttons: BUTTON_THROW }));
    d.run(90, () => aim({ pitch: -0.4 }));
    const mine = (match as unknown as { projectiles: { pos: { x: number; z: number } }[] }).projectiles[0]!;
    a.move = { pos: { x: mine.pos.x, y: 0, z: mine.pos.z }, velY: 0, grounded: true };
    const ev = d.run(30, () => aim());
    expect(ev.some((e) => e.e === 'float')).toBe(false);
    expect(a.move.pos.y).toBeLessThan(0.1);
  });

  it('planted mines pop when shot: a Proximity Mine goes off, a Gravity Inverter breaks and lifts no one', () => {
    for (const kind of ['mine', 'inverter'] as const) {
      const { match, d, a, aim } = duel([[20, 0, 12]], 'core.pistol');
      a.throwable = { kind, count: 1 };
      d.run(2, () => aim({ pitch: -0.4, buttons: BUTTON_THROW }));
      d.run(90, () => aim({ pitch: -0.4 }));
      const list = () => (match as unknown as { projectiles: { pos: { x: number; y: number; z: number }; stuck?: boolean }[] }).projectiles;
      const mine = list()[0]!;
      expect(mine.stuck).toBe(true);
      const at = lookAngles(eye(a.move.pos), { x: mine.pos.x, y: mine.pos.y + 0.1, z: mine.pos.z });
      const ev = d.run(4, () => d.input(a, { yaw: at.yaw, pitch: at.pitch, buttons: BUTTON_FIRE }));
      expect(list().length).toBe(0);
      if (kind === 'mine') expect(ev.some((e) => e.e === 'explode')).toBe(true);
      else expect(ev.some((e) => e.e === 'float' && e.pop === 1 && e.t.length === 0)).toBe(true);
      expect(a.float).toBeUndefined();
    }
  });

  it('a flare sets players burning (damage over time), the freeze ray freezes them solid', () => {
    const fire = duel([[5, 0, 4]], 'core.flare_gun');
    fire.d.run(20, () => fire.aim({ buttons: BUTTON_FIRE }));
    const victim = fire.others[0]!;
    expect(victim.burnTicks).toBeGreaterThan(0);
    const hp = victim.health;
    fire.d.run(60, () => fire.aim());
    expect(victim.health).toBeLessThan(hp);

    const ice = duel([[8, 0, 4]], 'core.freeze_ray');
    const frozen = ice.d.run(120, () => ice.aim({ buttons: BUTTON_FIRE }));
    void frozen;
    const t = ice.others[0]!;
    expect(t.frozenTicks > 0 || t.chill > 0.5).toBe(true);
  });

  it('oil makes a slick, a flare sets it alight and the fire burns whoever stands in it', () => {
    const { match, d, a, others, aim } = duel([[8, 0, 4]], 'core.oil_slicker');
    // Lob oil at the target's feet.
    const at = lookAngles(eye(a.move.pos), { x: 8, y: 0, z: 4 });
    d.run(60, () => aim({ yaw: at.yaw, pitch: at.pitch + 0.25, buttons: BUTTON_FIRE }));
    const snap = () => match.snapshot([]).zn ?? [];
    expect(snap().some((z) => z[0] === 3)).toBe(true); // oil
    give(a, 'core.flare_gun');
    // The flare sticks to whatever it hits and burns there.
    d.run(2, () => aim({ yaw: at.yaw, pitch: at.pitch + 0.1, buttons: BUTTON_FIRE }));
    d.run(400, () => aim());
    expect(snap().some((z) => z[0] === 0)).toBe(true); // fire
    expect(others[0]!.health).toBeLessThan(PLAYER.maxHealth);
  });

  it('the disc launcher knocks players back (and you can disc-jump)', () => {
    const { d, a, others, aim } = duel([[8, 0, 4]], 'core.disc_launcher');
    d.run(30, () => aim({ buttons: BUTTON_FIRE }));
    const t = others[0]!;
    expect(t.alive ? Math.abs(t.move.vx ?? 0) + Math.abs(t.move.vz ?? 0) + t.move.pos.x - 8 : 1).toBeGreaterThan(0.5);
    // Shoot your own feet: up you go.
    a.fireCooldown = 0;
    heldWeapon(a).mag = 3;
    let top = a.move.pos.y;
    d.run(40, () => {
      d.input(a, { yaw: 0, pitch: -1.5, buttons: BUTTON_FIRE });
      top = Math.max(top, a.move.pos.y);
    });
    expect(top).toBeGreaterThan(1.2);
  });

  it('swarm missiles home in on an enemy off to the side', () => {
    const { match, d, a, others } = duel([[24, 0, 10]], 'core.swarm');
    // Aim straight down the yard, not at the target.
    d.run(4, () => d.input(a, { yaw: Math.PI / 2, pitch: 0, buttons: BUTTON_FIRE }));
    d.run(120, () => d.input(a, { yaw: Math.PI / 2, pitch: 0 }));
    void match;
    expect(others[0]!.health).toBeLessThan(PLAYER.maxHealth);
  });

  it('a sticky grenade sticks to the player it hits and goes off on them', () => {
    const { d, a, others, aim } = duel([[6, 0, 4]], 'core.pistol');
    a.throwable = { kind: 'sticky', count: 1 };
    const look = lookAngles(eye(a.move.pos), chest(others[0]!.move.pos));
    d.run(2, () => aim({ yaw: look.yaw, pitch: look.pitch + 0.08, buttons: BUTTON_THROW }));
    // Let the target run away: the grenade goes with them.
    d.run(150, () => d.input(others[0]!, { yaw: Math.PI / 2, forward: 1 }));
    expect(others[0]!.alive).toBe(false);
    expect(THROWABLE_DEFS.sticky.projectile.sticky).toBe('any');
  });

  it('bubbles bounce off walls and burst into a toxic cloud that poisons', () => {
    const { match, d, aim, others } = duel([[6, 0, 4]], 'core.bubble_blaster');
    d.run(200, () => aim({ buttons: BUTTON_FIRE }));
    const hit = others[0]!;
    expect(hit.health).toBeLessThan(PLAYER.maxHealth);
    void match;
  });

  it('a singularity drags players toward it before it collapses', () => {
    // Fired past the target, it bursts beyond them (x ≈ 21) and pulls them in.
    const { d, a, others } = duel([[14, 0, 7]], 'core.singularity');
    const start = { ...others[0]!.move.pos };
    d.run(3, () => d.input(a, { yaw: Math.PI / 2, pitch: 0, buttons: BUTTON_FIRE }));
    let moved = 0;
    d.run(150, () => {
      d.input(a, { yaw: Math.PI / 2, pitch: 0 });
      d.input(others[0]!, {}); // players move only on their own inputs
      moved = Math.max(moved, Math.hypot(others[0]!.move.pos.x - start.x, others[0]!.move.pos.z - start.z));
    });
    expect(moved).toBeGreaterThan(1);
  });
});
