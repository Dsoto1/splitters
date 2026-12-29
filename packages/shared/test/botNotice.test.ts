// Noticing over time (owner, 2026-12-11: "if I go up stairs to a roof, the bots on the ground know I'm up there before
// I take any shots"; bots/notice.ts, docs/BOTS.md "Noticing"): the meter's factors, and a headless rooftop.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_CROUCH, BUTTON_FIRE, BUTTON_SPRINT, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, DEFAULT_KOTH_RULES, DEFAULT_TEAMS, TICK_RATE, getWeapon, initPhysics, loadMap, weaponCode, type MapDocument, type MapEntity } from '../src/index.ts';
import { KothMode, Match, NOTICE, NoticeMeter, initNavigation, moveFactor, noticeRate, onHill, riseFactor, shownFactor, viewFactor, type Combatant, type NoticeSighting } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const plain: NoticeSighting = { dist: 20, off: 0, rise: 0, shown: 1, speed: 2, stance: 0, skill: 1, alert: 1 };
const secs = (s: Partial<NoticeSighting>) => 1 / noticeRate({ ...plain, ...s });

describe('the notice meter', () => {
  it('fills faster close, ahead, level, fully shown, moving, standing; slower far, at the edge, above, half hidden, still, crouched', () => {
    expect(secs({ dist: 8 })).toBeLessThan(secs({ dist: 20 }));
    expect(secs({ dist: 20 })).toBeLessThan(secs({ dist: 50 }));
    expect(secs({ off: 0.9 })).toBeGreaterThan(secs({ off: 0 }) * 2);
    // A roof over a street: 30 degrees up fills several times slower than level; 40 degrees the slowest.
    expect(riseFactor((30 * Math.PI) / 180)).toBeLessThan(0.4);
    expect(riseFactor((40 * Math.PI) / 180)).toBe(NOTICE.steep);
    expect(riseFactor((-40 * Math.PI) / 180)).toBe(NOTICE.steep);
    expect(riseFactor(0.1)).toBe(1);
    // A head over a parapet (one line in three) against the whole body.
    expect(shownFactor(1 / 3)).toBeLessThan(0.35);
    expect(shownFactor(1)).toBe(1);
    expect(moveFactor(0)).toBe(NOTICE.still);
    expect(moveFactor(6)).toBeGreaterThan(moveFactor(2));
    expect(moveFactor(0, true)).toBe(NOTICE.air);
    expect(secs({ stance: 1 })).toBeGreaterThan(secs({ stance: 0 }));
    expect(secs({ stance: 2 })).toBeGreaterThan(secs({ stance: 1 }));
    // Tiers and alertness.
    expect(secs({ skill: BOT_DIFFICULTIES.hard.noticeRate })).toBeLessThan(secs({ skill: BOT_DIFFICULTIES.easy.noticeRate }));
    expect(secs({ alert: NOTICE.fighting })).toBeCloseTo(secs({}) / NOTICE.fighting);
    expect(viewFactor(2, true)).toBe(NOTICE.heard);
  });

  it('the rooftop camper: crouched, still, 8 m up, a bot 12 m out below it takes several seconds; standing and running well under one', () => {
    const rise = Math.atan2(6.5, 12);
    const camper = secs({ dist: 13.6, rise, shown: 2 / 3, speed: 0, stance: 1, off: 0.3 });
    const runner = secs({ dist: 13.6, rise, shown: 1, speed: 6, stance: 0, off: 0.3 });
    expect(camper).toBeGreaterThan(4);
    expect(runner).toBeLessThan(1);
  });

  it('fills over time, drains out of sight, fills at once when given away, and remembers who it noticed', () => {
    const m = new NoticeMeter();
    expect(m.fill(5, 100, 1, 8)).toBeCloseTo(8 / TICK_RATE);
    expect(m.fill(5, 108, 1, 8)).toBeCloseTo(16 / TICK_RATE);
    // Out of sight for 2 s past a look: drained by decay * 2.
    expect(m.level(5, 108 + 8 + TICK_RATE * 2, 8)).toBeCloseTo(Math.max(0, 16 / TICK_RATE - NOTICE.decay * 2));
    m.full(6, 200);
    expect(m.knownWithin(6, 200 + 100, 600)).toBe(true);
    expect(m.knownWithin(6, 200 + 700, 600)).toBe(false);
    expect(m.knownWithin(5, 200, 600)).toBe(false);
    expect(m.partial(108, 8)).toEqual([{ slot: 5, level: Math.round((16 / TICK_RATE) * 100) / 100 }]);
    m.sweep(108 + TICK_RATE * 60, 600);
    expect(m.level(5, 108 + TICK_RATE * 60)).toBe(0);
  });
});

/** A street (z 8..16) beside a building 7 m tall (x 10..20, z 0..6) with stairs left out: the player is put on the roof. */
function street(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = -1; x < 5; x++) for (let z = -1; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 12], [30, 0, 12]]);
  const block: MapEntity = { id: 'house', kind: 'block', position: [15, 0, 3], size: [10, 7, 6], yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapEntity;
  map.entities.push(block);
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

type How = 'camp' | 'fire' | 'run';

/**
 * A bot walking the street below (x from -2 at 1.4 m/s, looking the way it walks), the player on the roof's street
 * edge. Returns the seconds until the bot noticed them (its target, or a full meter), or Infinity within `seconds`.
 */
function rooftop(how: How, seed: number, seconds = 10, cue?: number[]): number {
  const match = new Match(street(), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, seed);
  const me = match.addHuman('roof')! as Combatant;
  const bot = match.addBot('walker', { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false)! as Combatant;
  const def = getWeapon('core.rifle');
  me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  me.current = weaponCode(def);
  const brain = bot.bot! as unknown as { yaw: number; pitch: number; notice: NoticeMeter; target: number | null };
  let seq = 0;
  let found = Infinity;
  let walkX = -2;
  let roofX = 13;
  for (let t = 0; t < seconds * TICK_RATE; t++) {
    const run = how === 'run' && t > TICK_RATE;
    if (run) roofX = Math.min(19.5, roofX + 6 / TICK_RATE);
    // (Put there each tick, its stance kept.)
    me.move.pos = { x: roofX, y: 7, z: 5.6 };
    me.move.velY = 0;
    const fire = how === 'fire' && t > TICK_RATE && t % 10 === 0;
    // Facing out over the street, aiming at the far side (not at the bot).
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: -0.2, buttons: (run ? BUTTON_SPRINT : BUTTON_CROUCH) | (fire ? BUTTON_FIRE : 0) }]);
    walkX += 1.4 / TICK_RATE;
    bot.move = { pos: { x: walkX, y: 0, z: 12 }, velY: 0, grounded: true };
    brain.yaw = Math.PI / 2;
    brain.pitch = 0;
    me.health = bot.health = 100;
    match.step();
    if (cue) {
      const nb = match.privateState(me.slot)?.nb;
      if (nb?.length) cue.push(nb[0]![1]);
    }
    if (found === Infinity && (brain.target === me.slot || brain.notice.knownWithin(me.slot, match.tick, 1))) found = t / TICK_RATE;
  }
  match.destroy();
  return found;
}

describe('a rooftop over a street', () => {
  it('a crouched, still player is not noticed for several seconds; firing gives them away at once; running along the edge soon', () => {
    const seeds = [1, 2, 3];
    const camp = seeds.map((s) => rooftop('camp', s));
    const fire = seeds.map((s) => rooftop('fire', s));
    const run = seeds.map((s) => rooftop('run', s));
    console.log(`rooftop seconds to notice: camp ${camp.join(', ')}; fire ${fire.join(', ')}; run ${run.join(', ')}`);
    for (const c of camp) expect(c).toBeGreaterThan(4);
    // Firing starts at 1 s: noticed within half a second of the first shot.
    for (const f of fire) expect(f).toBeLessThan(1.6);
    // Running from 1 s: within a second and a half of starting.
    for (const r of run) expect(r).toBeLessThan(2.5);
  }, 120_000);
});

/**
 * Footsteps: a bot standing in the yard looking away (+z), the player 9-11 m behind it moving across for 3 s, sprinting
 * or crouch-walking. Returns the bot's meter on them at its fullest, and whether it turned to look.
 */
function footsteps(how: 'sprint' | 'crouch' | 'walk', seed = 1): { level: number; looked: boolean } {
  const match = new Match(street(), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, seed);
  const me = match.addHuman('runner')! as Combatant;
  const bot = match.addBot('listener', { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false)! as Combatant;
  const brain = bot.bot! as unknown as { yaw: number; pitch: number; notice: NoticeMeter; glimpse: { tick: number } | null };
  me.move.pos = { x: -4, y: 0, z: 2 };
  let seq = 0;
  let level = 0;
  let looked = false;
  // (Half a second to settle on the ground first: the drop onto it from the spawn is a landing.)
  for (let t = 0; t < TICK_RATE / 2; t++) {
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0, buttons: 0 }]);
    bot.move = { pos: { x: 0, y: 0, z: 30 }, velY: 0, grounded: true };
    match.step();
  }
  brain.notice.clear();
  for (let t = 0; t < 3 * TICK_RATE; t++) {
    const buttons = how === 'sprint' ? BUTTON_SPRINT : how === 'crouch' ? BUTTON_CROUCH : 0;
    // Across, behind the bot (yaw pi/2: along +x).
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 1, right: 0, yaw: Math.PI / 2, pitch: 0, buttons }]);
    bot.move = { pos: { x: 0, y: 0, z: 12 }, velY: 0, grounded: true };
    brain.yaw = 0;
    brain.pitch = 0;
    me.health = bot.health = 100;
    match.step();
    level = Math.max(level, brain.notice.level(me.slot, match.tick, 8));
    if (brain.glimpse && match.tick - brain.glimpse.tick < 2) looked = true;
  }
  match.destroy();
  return { level, looked };
}

describe('footsteps', () => {
  it('sprinting behind a bot is heard (its meter fills and it looks), walking less, crouch-walking not at all', () => {
    const sprint = footsteps('sprint');
    const walk = footsteps('walk');
    const crouch = footsteps('crouch');
    console.log(`footsteps: sprint ${sprint.level.toFixed(2)} (${sprint.looked}), walk ${walk.level.toFixed(2)} (${walk.looked}), crouch ${crouch.level.toFixed(2)} (${crouch.looked})`);
    expect(sprint.level).toBeGreaterThan(0.3);
    expect(sprint.looked).toBe(true);
    expect(walk.level).toBeLessThan(sprint.level);
    expect(crouch.level).toBe(0);
    expect(crouch.looked).toBe(false);
  }, 60_000);
});

describe('investigate, do not know', () => {
  it('a bot whose meter on a still rooftop camper is past half steps toward them to look; it fights only once full', () => {
    const results: string[] = [];
    let checked = 0;
    let firedEarly = 0;
    // Looks by name: a random one comes from the seed over the character list, and its size decides how far the bot gets.
    for (const [seed, look] of [[1, 'core.boglurker'], [2, 'core.abe'], [3, 'core.resolvesoldier']] as const) {
      const match = new Match(street(), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, seed);
      const me = match.addHuman('roof')! as Combatant;
      const bot = match.addBot('looker', { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false, { look })! as Combatant;
      const brain = bot.bot! as unknown as { yaw: number; pitch: number; notice: NoticeMeter; state: string; heard: unknown; checkHeard: unknown };
      let seq = 0;
      let held = true;
      let closest = Infinity;
      let start = Infinity;
      let investigated = false;
      for (let t = 0; t < 10 * TICK_RATE; t++) {
        me.move.pos = { x: 13, y: 7, z: 5.6 };
        me.move.velY = 0;
        match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: -0.2, buttons: BUTTON_CROUCH }]);
        // Held on the street looking up the road toward the house until its meter is past half; then on its own.
        if (held) {
          bot.move = { pos: { x: 2, y: 0, z: 13 }, velY: 0, grounded: true };
          brain.yaw = Math.atan2(13 - 2, 5.6 - 13) - 0.4;
          brain.pitch = 0;
        }
        me.health = bot.health = 100;
        const events = match.step() as { e: string; s?: number }[];
        const level = brain.notice.level(me.slot, match.tick, 8);
        const d = Math.hypot(bot.move.pos.x - 13, bot.move.pos.z - 5.6);
        if (held && level >= NOTICE.check) {
          held = false;
          start = d;
        }
        if (level >= 1) break;
        if (events.some((e) => e.e === 'shot' && e.s === bot.slot)) firedEarly++;
        if (!held) {
          closest = Math.min(closest, d);
          if (brain.state === 'investigate' && brain.heard === brain.checkHeard) investigated = true;
        }
      }
      results.push(`seed ${seed}: from ${start.toFixed(1)} m to ${closest.toFixed(1)} m, investigated ${investigated}`);
      if (investigated && closest < start - 1.5) checked++;
      match.destroy();
    }
    console.log(`investigate: ${results.join('; ')}`);
    expect(checked).toBeGreaterThanOrEqual(2);
    expect(firedEarly).toBe(0);
  }, 120_000);
});

describe('a hill keeper', () => {
  it("standing on the hill, it watches a half-noticed enemy from there: no check off its spot (King of the Hill's keepers)", () => {
    // An open yard with a hill (x 6..14 round 10, 12): the keeper on its far side, a crouched, still enemy 25 m off.
    const tiles: MapDocument['classicStructure']['tiles'] = [];
    for (let x = -1; x < 6; x++) for (let z = -1; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
    const doc = makeMap(tiles, [[0, 0, 4], [0, 0, 20], [40, 0, 4], [40, 0, 20]]);
    doc.metadata.supportedModes = ['core.koth'];
    doc.entities.forEach((e, i) => {
      if (e.kind === 'spawn') e.faction = DEFAULT_TEAMS[i < 2 ? 0 : 1]!.id;
    });
    doc.entities.push({ id: 'hill', kind: 'hill', position: [10, 0, 12], radius: 4 } as MapEntity);
    const r = loadMap(doc);
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    let passedCheck = 0;
    let checks = 0;
    let off = 0;
    for (const seed of [1, 2, 3]) {
      const match = new Match(r.map, { ...DEFAULT_KOTH_RULES, scoreLimit: 0, timeLimitSeconds: 0, hillSeconds: 600 }, seed);
      const bot = match.addBot('keeper', { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false)! as Combatant;
      const me = match.addHuman('camper')! as Combatant;
      expect(bot.faction).not.toBe(me.faction);
      const koth = match.mode as KothMode;
      expect(koth.botGoal(bot)).toMatchObject({ stand: true });
      const brain = bot.bot! as unknown as { yaw: number; notice: NoticeMeter; checkHeard: unknown };
      bot.move = { pos: { x: 8.5, y: 0, z: 12 }, velY: 0, grounded: true };
      brain.yaw = Math.PI / 2;
      let seq = 0;
      for (let t = 0; t < 4 * TICK_RATE; t++) {
        me.move.pos = { x: 34, y: 0, z: 12 };
        me.move.velY = 0;
        match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI, pitch: 0, buttons: BUTTON_CROUCH }]);
        me.health = bot.health = 100;
        match.step();
        const level = brain.notice.level(me.slot, match.tick, 8);
        if (level >= 1) break;
        if (level >= NOTICE.check) passedCheck++;
        if (brain.checkHeard) checks++;
        if (!onHill(koth.hill, bot.move.pos)) off++;
      }
      match.destroy();
    }
    // Its meter was past half a while (a bot that isn't a keeper would step a few metres toward them to look).
    expect(passedCheck).toBeGreaterThan(TICK_RATE / 2);
    expect(checks).toBe(0);
    expect(off).toBe(0);
  }, 60_000);
});

describe('remembered firing spots', () => {
  it('a player who fires from the roof and ducks away: the spot is remembered, and bots come the long way round', () => {
    const results: string[] = [];
    let flanked = 0;
    for (const seed of [1, 2, 3]) {
      const match = new Match(street(), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, seed);
      const me = match.addHuman('roof')! as Combatant;
      const bot = match.addBot('hunter', { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false)! as Combatant;
      const def = getWeapon('core.rifle');
      me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
      me.current = weaponCode(def);
      const brain = bot.bot! as unknown as { yaw: number; pitch: number; flanks: number; enemies: { spots: { slot: number; source: string }[] } };
      bot.move = { pos: { x: 34, y: 0, z: 14 }, velY: 0, grounded: true };
      brain.yaw = Math.atan2(11 - 34, 5.6 - 14);
      let seq = 0;
      let remembered = false;
      let side = 0;
      let early = 0;
      // (Sixteen seconds: it comes out of its wait after some eleven, and is well round by then.)
      for (let t = 0; t < 16 * TICK_RATE; t++) {
        // Fires over the street for a second and a half from the roof's corner, then is out of sight (inside the house).
        const firing = t < 1.5 * TICK_RATE;
        me.move.pos = firing ? { x: 11, y: 7, z: 5.6 } : { x: 15, y: 3, z: 3 };
        me.move.velY = 0;
        match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI, pitch: 0.3, buttons: firing && t % 12 === 0 ? BUTTON_FIRE : 0 }]);
        me.health = bot.health = 100;
        match.step();
        // Nobody goes round to a player who stands in plain view: they aren't lost yet.
        if (firing) early = Math.max(early, brain.flanks);
        if (brain.enemies.spots.some((e) => e.slot === me.slot && e.source === 'fired')) remembered = true;
        // How far off the straight line from its start to the spot it went.
        const ax = 34;
        const az = 14;
        const ux = 11 - ax;
        const uz = 5.6 - az;
        const len = Math.hypot(ux, uz);
        side = Math.max(side, Math.abs(((bot.move.pos.x - ax) * uz - (bot.move.pos.z - az) * ux) / len));
      }
      results.push(`seed ${seed}: remembered ${remembered}, flanks ${brain.flanks} (${early} with them in view), off the line ${side.toFixed(1)} m`);
      if (remembered && brain.flanks > 0 && side > 4) flanked++;
      expect(early).toBe(0);
      match.destroy();
    }
    console.log(`firing spots: ${results.join('; ')}`);
    expect(flanked).toBeGreaterThanOrEqual(2);
  }, 120_000);
});

describe('the noticed cue on the wire', () => {
  it("the camper's private state names the bot filling its meter, in tenths rising, until it notices", () => {
    const cue: number[] = [];
    const found = rooftop('camp', 1, 10, cue);
    expect(cue.length).toBeGreaterThan(10);
    expect(Math.min(...cue)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...cue)).toBeLessThanOrEqual(9);
    // Rising while it fills (a tenth at a time at most between snapshots here: one a tick).
    for (let i = 1; i < cue.length; i++) expect(cue[i]! - cue[i - 1]!).toBeLessThanOrEqual(1);
    expect(found).toBeLessThan(10);
  }, 60_000);
});
