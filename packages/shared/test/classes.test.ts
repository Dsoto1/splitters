import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BOT_DIFFICULTIES,
  BUILT_MOUNT_BASE,
  BUTTON_FIRE,
  BUTTON_JUMP,
  BUTTON_THROW,
  CLASS_DEFS,
  CLASS_IDS,
  CORE_BOT_PROFILES,
  DEFAULT_RULES,
  FX_CLOAK,
  PhysicsWorld,
  buildMapGeometry,
  classSay,
  getWeapon,
  initPhysics,
  loadMap,
  lookAngles,
  pickBotClass,
  stepMovement,
  weaponCode,
  type ClassId,
  type GameEvent,
  type MapDocument,
  type MatchRules,
  type MoveState,
  type Vec3,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A 40 × 16 m walled yard with a spawn at each end. */
const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[2, 0, 4], [30, 0, 4]]);
};

const tdm: MatchRules = { ...DEFAULT_RULES['core.tdm'], classes: true, teamSizes: [3, 3], respawnDelayTicks: 30 };

function setup(rules: MatchRules = tdm, map: MapDocument = yard()) {
  const match = new Match(map, rules);
  const a = match.addHuman('a')!;
  const b = match.addHuman('b')!;
  const c = match.addHuman('c')!;
  let seq = 0;
  const events: GameEvent[] = [];
  const held = new Map<Combatant, { yaw: number; pitch: number; buttons: number; say?: number }>();
  const send = (p: Combatant, yaw: number, pitch: number, buttons = 0, say?: number) => match.queueInputs(p.slot, [{ seq: ++seq, forward: 0, right: 0, yaw, pitch, buttons, ...(say ? { say } : {}) }]);
  const step = (n: number, each?: () => void) => {
    for (let i = 0; i < n; i++) {
      for (const p of [a, b, c]) {
        const h = held.get(p);
        send(p, h?.yaw ?? p.yaw, h?.pitch ?? p.pitch, h?.buttons ?? 0);
      }
      each?.();
      events.push(...match.step());
    }
  };
  const pick = (p: Combatant, id: ClassId) => {
    send(p, p.yaw, p.pitch, 0, classSay(id));
    events.push(...match.step());
  };
  const put = (p: Combatant, x: number, z: number, yaw = p.yaw) => {
    p.move = { pos: { x, y: 0, z }, velY: 0, grounded: true };
    p.yaw = yaw;
  };
  const aimAt = (from: Combatant, to: Combatant, buttons: number) => {
    const eye = { x: from.move.pos.x, y: from.move.pos.y + 1.6, z: from.move.pos.z };
    held.set(from, { ...lookAngles(eye, { x: to.move.pos.x, y: to.move.pos.y + 1, z: to.move.pos.z }), buttons });
  };
  step(3);
  // a and c on one side, b on the other (team fill order alternates).
  const [mate, foe] = a.faction === c.faction ? [c, b] : [b, c];
  return { match, a, mate, foe, step, pick, put, aimAt, held, events, send };
}

const weaponIds = (c: Combatant) => [...c.weapons.values()].map((w) => w.def.id);

describe('Classes', () => {
  it('nine classes, each with real weapons, its own health and speed', () => {
    expect(CLASS_IDS).toHaveLength(9);
    for (const id of CLASS_IDS) {
      const def = CLASS_DEFS[id];
      for (const w of def.weapons) expect(() => getWeapon(w), `${id} ${w}`).not.toThrow();
      expect(def.health).toBeGreaterThan(50);
      expect(def.speed).toBeGreaterThan(0.6);
    }
    expect(CLASS_DEFS.runner.speed).toBeGreaterThan(CLASS_DEFS.bulwark.speed);
    expect(CLASS_DEFS.bulwark.health).toBeGreaterThan(CLASS_DEFS.runner.health);
  });

  it('picking a class right after spawning swaps loadout, health and speed on the spot', () => {
    const { match, a, pick } = setup();
    // Newcomers start as whatever their side is short of, with that class's health.
    expect(a.cls).toBeDefined();
    expect(a.maxHealth).toBe(CLASS_DEFS[a.cls!.id].health);
    pick(a, 'bulwark');
    expect(a.cls?.id).toBe('bulwark');
    expect(weaponIds(a)).toEqual(['core.knife', 'core.shotgun', 'core.lmg']);
    expect(a.current).toBe(weaponCode(getWeapon('core.lmg')));
    expect(a.maxHealth).toBe(200);
    expect(a.health).toBe(200);
    expect(a.classSpeed).toBe(CLASS_DEFS.bulwark.speed);
    // The client learns its class (and its movement multiplier) from its private state and the snapshot.
    const me = match.privateState(a.slot)!;
    expect(me.cl?.[0]).toBe(CLASS_IDS.indexOf('bulwark'));
    expect(me.ms).toBe(Math.round(CLASS_DEFS.bulwark.speed * 1000));
    expect(match.playerSnapshots().find((p) => p.s === a.slot)?.cl).toBe(CLASS_IDS.indexOf('bulwark'));
    pick(a, 'runner');
    expect(a.maxHealth).toBe(75);
    expect(weaponIds(a)).toContain('core.sawed_off');
  });

  it('a class pick survives a backlog of inputs (slow server ticks drop the oldest)', () => {
    const { match, a, step } = setup();
    const base = a.lastSeq + 100;
    match.queueInputs(a.slot, Array.from({ length: 24 }, (_, i) => ({ seq: base + i, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, ...(i === 0 ? { say: classSay('marksman') } : {}) })));
    step(1);
    expect(a.cls?.next).toBe('marksman');
  });

  it('once hurt, a new class waits for the next spawn', () => {
    const { a, pick, step } = setup();
    pick(a, 'medic');
    a.hurtAt = a.cls!.spawnTick + 1;
    pick(a, 'marksman');
    expect(a.cls?.id).toBe('medic');
    expect(a.cls?.next).toBe('marksman');
    a.alive = false;
    a.respawnTick = 0;
    step(2);
    expect(a.cls?.id).toBe('marksman');
    expect(weaponIds(a)).toContain('core.railgun');
  });

  it('class limits per team are kept', () => {
    const { a, mate, pick } = setup({ ...tdm, classLimit: 1 });
    pick(a, 'shade');
    pick(mate, 'shade');
    expect(a.cls?.id).toBe('shade');
    expect(mate.cls?.id).not.toBe('shade');
    expect(pickBotClass(['rocketeer', 'medic'], 1)).toBe('bulwark');
    expect(pickBotClass([], undefined)).toBe('rocketeer');
  });

  it('the Runner double-jumps; nobody else does', () => {
    const map = yard();
    const physics = new PhysicsWorld(buildMapGeometry(map));
    const col = physics.createPlayerCollider();
    const run = (airJumps: number) => {
      let s: MoveState = { pos: { x: 10, y: 0, z: 4 }, velY: 0, grounded: true };
      let peak = 0;
      for (let t = 0; t < 90; t++) {
        // Jump, let go, press again near the top of the jump.
        const jump = t < 3 || (t >= 18 && t < 21);
        s = stepMovement(physics, col, s, { seq: t, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: jump ? BUTTON_JUMP : 0 }, 1, 1 / 60, 1, airJumps ? { airJumps } : {});
        peak = Math.max(peak, s.pos.y);
      }
      return peak;
    };
    expect(run(1)).toBeGreaterThan(run(0) + 0.6);
    physics.free();
  });

  it('a class that is full on your side: only whoever asked is told', () => {
    const { a, mate, pick, events } = setup({ ...tdm, classLimit: 1 });
    pick(a, 'mechanic');
    pick(mate, 'mechanic');
    expect(events.flatMap((e) => (e.e === 'msg' && / is full on your team$/.test(e.text) ? [e.s] : []))).toEqual([mate.slot]);
  });

  it('a Mechanic builds a sentry (G) that shoots enemies for them and heals teammates beside it', () => {
    const { match, a, mate, foe, pick, put, step, events } = setup();
    pick(a, 'mechanic');
    put(a, 10, 4, Math.PI / 2);
    put(foe, 30, 14);
    put(mate, 30, 0);
    step(2);
    const { send } = { send: (b: number) => match.queueInputs(a.slot, [{ seq: 10_000 + match.tick, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0, buttons: b }]) };
    send(BUTTON_THROW);
    events.push(...match.step());
    const mounts = match.mountSnapshots();
    const sentry = mounts.find((m) => m[0] === BUILT_MOUNT_BASE + a.slot);
    expect(sentry).toBeDefined();
    expect(sentry![1]).toBeCloseTo(11.6, 0);
    expect(a.cls?.charge).toBe(0);
    // (Told to the builder alone.)
    expect(events.flatMap((e) => (e.e === 'msg' && e.text === 'Sentry up' ? [e.s] : []))).toEqual([a.slot]);
    // Only one at a time.
    send(BUTTON_THROW);
    step(30);
    expect(match.mountSnapshots().filter((m) => m[0]! >= BUILT_MOUNT_BASE)).toHaveLength(1);
    // A foe walks into view: the sentry kills them and the Mechanic gets the kill.
    put(foe, 20, 4);
    step(60 * 8, () => {
      if (foe.alive) put(foe, 20, 4);
    });
    const kill = events.find((e) => e.e === 'kill' && e.victim === foe.slot);
    expect(kill).toMatchObject({ killer: a.slot });
    // A hurt teammate standing by it is patched up.
    put(mate, 12.5, 4);
    mate.health = 40;
    step(60 * 2, () => put(mate, 12.5, 4));
    expect(mate.health).toBeGreaterThan(55);
  });

  it('a Medic heals a teammate with the medi-beam, charging an overcharge that makes both untouchable', () => {
    const { match, a, mate, foe, pick, put, step, aimAt, held } = setup();
    pick(a, 'medic');
    expect(a.current).toBe(weaponCode(getWeapon('core.medi_beam')));
    put(a, 10, 4, 0);
    put(mate, 15, 4);
    put(foe, 34, 12);
    mate.health = 20;
    aimAt(a, mate, BUTTON_FIRE);
    step(60 * 3, () => put(mate, 15, 4));
    expect(mate.health).toBeGreaterThan(80);
    // Keep healing (the patient keeps getting hurt) until the overcharge is full.
    step(60 * 12, () => {
      put(mate, 15, 4);
      if (mate.health > 50) mate.health = 50;
    });
    expect(a.cls!.charge).toBe(1);
    held.set(a, { yaw: a.yaw, pitch: a.pitch, buttons: BUTTON_THROW });
    step(1);
    held.delete(a);
    expect(match.privateState(a.slot)?.cl?.[3]).toBe(1);
    // Point blank rockets do nothing to either of them for a while.
    const before = mate.health;
    (match as unknown as { damage: (v: Combatant, n: number, by: Combatant, w: string) => void }).damage(mate, 500, foe, 'core.rockets');
    (match as unknown as { damage: (v: Combatant, n: number, by: Combatant, w: string) => void }).damage(a, 500, foe, 'core.rockets');
    expect(mate.health).toBe(before);
    expect(a.alive).toBe(true);
  });

  it('a Shade cloaks (hidden from bots, drawn faint), firing breaks it; a knife in the back kills', () => {
    const { match, a, foe, pick, put, step, held } = setup();
    pick(a, 'shade');
    held.set(a, { yaw: a.yaw, pitch: 0, buttons: BUTTON_THROW });
    step(1);
    held.delete(a);
    step(5);
    expect((match.playerSnapshots().find((p) => p.s === a.slot)?.fx ?? 0) & FX_CLOAK).toBe(FX_CLOAK);
    // Knife from behind: the foe faces +x, the Shade stands behind them.
    put(foe, 20, 4, Math.PI / 2);
    put(a, 19, 4, Math.PI / 2);
    foe.armor = 50;
    held.set(a, { yaw: Math.PI / 2, pitch: -0.3, buttons: BUTTON_FIRE });
    step(30, () => {
      put(foe, 20, 4, Math.PI / 2);
      foe.yaw = Math.PI / 2;
    });
    expect(foe.alive).toBe(false);
    expect((match.playerSnapshots().find((p) => p.s === a.slot)?.fx ?? 0) & FX_CLOAK).toBe(0);
  });

  describe('no grenades for a class whose G is its ability (classCarries)', () => {
    const three = ['mechanic', 'medic', 'shade'] as const;
    /** The yard with a pickup of `item` in its middle. */
    const withPickup = (item: string): MapDocument => {
      const map = yard();
      map.entities.push({ id: 'lying', kind: 'pickup', item, position: [20, 0, 8], yaw: 0 } as unknown as MapDocument['entities'][number]);
      return map;
    };
    const give = (p: Combatant, kind: 'airstrike' | 'frag') => (p.throwable = { kind, count: 1 });
    const throwNow = (s: ReturnType<typeof setup>, p: Combatant) => {
      s.held.set(p, { yaw: p.yaw, pitch: 0, buttons: BUTTON_THROW });
      s.step(1);
      s.held.delete(p);
    };

    it.each(['core.grenades', 'core.mines', 'core.sandbags'])('they leave %s lying; anyone else takes it', (item) => {
      const s = setup(tdm, withPickup(item));
      for (const id of three) {
        s.pick(s.a, id);
        s.put(s.a, 20, 8);
        s.step(3);
        expect([id, s.a.throwable]).toEqual([id, null]);
      }
      expect(s.events.some((e) => e.e === 'pickup')).toBe(false);
      s.put(s.a, 10, 4);
      s.pick(s.mate, 'runner');
      s.put(s.mate, 20, 8);
      s.step(3);
      expect(s.mate.throwable?.count).toBeGreaterThan(0);
    });

    it('an airstrike they earned is called in with G, and the ability is back after it', () => {
      for (const id of three) {
        const s = setup();
        s.pick(s.a, id);
        s.a.cls!.charge = 1;
        s.put(s.a, 10, 4, Math.PI / 2);
        const reward = s.match as unknown as { streakReward: (c: Combatant) => void };
        s.a.streak = 9;
        reward.streakReward(s.a);
        expect(s.a.throwable).toEqual({ kind: 'airstrike', count: 1 });
        s.step(20); // (On their screen for a moment: below, "arrives just as".)
        throwNow(s, s.a);
        expect([id, s.a.throwable, s.a.cls!.activeUntil, s.a.cls!.charge]).toEqual([id, null, 0, 1]);
        expect(s.events.filter((e) => e.e === 'throw')).toHaveLength(1);
        s.step(2);
        throwNow(s, s.a);
        // (The ability this time: a sentry stands, an overcharge or a cloak runs.)
        const used = id === 'mechanic' ? s.match.mountSnapshots().some((m) => m[0] === BUILT_MOUNT_BASE + s.a.slot) : s.match.privateState(s.a.slot)?.cl?.[3] === 1;
        expect([id, used]).toEqual([id, true]);
        expect(s.events.filter((e) => e.e === 'throw')).toHaveLength(1);
      }
    });

    /** `id` with a full charge and an airstrike that has been on their screen for a while. */
    const armed = (id: ClassId) => {
      const s = setup();
      s.pick(s.a, id);
      s.a.cls!.charge = 1;
      s.put(s.a, 10, 4, Math.PI / 2);
      return s;
    };
    const thrown = (s: ReturnType<typeof setup>) => s.events.filter((e) => e.e === 'throw').length;
    const running = (s: ReturnType<typeof setup>) => s.match.privateState(s.a.slot)?.cl?.[3] === 1;

    it('a cloaked Shade ends the cloak with G, airstrike in hand or not; the next press calls it in', () => {
      const s = armed('shade');
      throwNow(s, s.a);
      expect(running(s)).toBe(true);
      give(s.a, 'airstrike');
      s.step(60);
      expect(running(s)).toBe(true);
      // The button down for several ticks is one press: the cloak ends, nothing is thrown.
      s.held.set(s.a, { yaw: s.a.yaw, pitch: 0, buttons: BUTTON_THROW });
      s.step(6);
      s.held.delete(s.a);
      expect([running(s), thrown(s), s.a.throwable?.kind]).toEqual([false, 0, 'airstrike']);
      s.step(30);
      throwNow(s, s.a);
      expect([running(s), thrown(s), s.a.throwable]).toEqual([false, 1, null]);
    });

    it("a Medic's running overcharge goes on to its own end when they call in an airstrike", () => {
      const left = (strike: boolean) => {
        const s = armed('medic');
        throwNow(s, s.a);
        expect(running(s)).toBe(true);
        if (strike) give(s.a, 'airstrike');
        s.step(60);
        throwNow(s, s.a);
        expect([running(s), thrown(s)]).toEqual([true, strike ? 1 : 0]);
        let n = 0;
        while (running(s) && n < 1000) s.step(1), n++;
        return n;
      };
      const plain = left(false);
      expect(plain).toBeGreaterThan(60);
      expect(left(true)).toBe(plain);
    });

    it("a Mechanic's sentry stays where it stands when they call in an airstrike", () => {
      const s = armed('mechanic');
      const { host } = (s.match as unknown as { classes: { host: { sentryOf(slot: number): Vec3 | null } } }).classes;
      throwNow(s, s.a);
      const at = host.sentryOf(s.a.slot);
      expect(at).not.toBeNull();
      give(s.a, 'airstrike');
      s.step(60);
      throwNow(s, s.a);
      expect([thrown(s), host.sentryOf(s.a.slot)]).toEqual([1, at]);
    });

    it.each(three)('an airstrike that arrives just as a %s presses G is not thrown by that press', (id) => {
      const used = (s: ReturnType<typeof setup>) => (id === 'mechanic' ? s.match.mountSnapshots().some((m) => m[0] === BUILT_MOUNT_BASE + s.a.slot) : running(s));
      // In the very tick, and pressed 150 ms after the host gave it.
      for (const late of [0, 9]) {
        const s = armed(id);
        give(s.a, 'airstrike');
        s.step(late);
        throwNow(s, s.a);
        expect([late, thrown(s), used(s), s.a.throwable?.kind]).toEqual([late, 0, true, 'airstrike']);
      }
      // A slow line: the host has had it for 30 ticks, but the picture they pressed at (viewTick) is from before it.
      const s = armed(id);
      const before = s.match.tick;
      give(s.a, 'airstrike');
      s.step(30);
      s.match.queueInputs(s.a.slot, [{ seq: 1e6, forward: 0, right: 0, yaw: s.a.yaw, pitch: 0, buttons: BUTTON_THROW, viewTick: before }]);
      s.events.push(...s.match.step());
      expect([thrown(s), used(s)]).toEqual([0, true]);
    });

    it("a Shade under a Medic's overcharge is not told they are cloaked", () => {
      const s = armed('medic');
      s.pick(s.mate, 'shade');
      s.put(s.mate, 12, 4);
      s.a.cls!.patient = s.mate.slot;
      throwNow(s, s.a);
      expect([running(s), s.match.privateState(s.mate.slot)?.cl?.[3]]).toEqual([true, 0]);
    });

    it('a new class starts with its own throwables: none of the old one stay in the hand', () => {
      const s = setup();
      s.pick(s.a, 'rocketeer');
      expect(s.a.throwable?.kind).toBe('frag');
      s.pick(s.a, 'mechanic');
      expect(s.a.throwable).toBeNull();
      s.pick(s.a, 'breacher');
      expect(s.a.throwable).toEqual({ kind: 'mine', count: 3 });
      give(s.a, 'airstrike');
      s.pick(s.a, 'shade');
      expect(s.a.throwable).toBeNull();
    });

    it('nothing else puts one in their hand: a resupply, a bag or a box that comes back, a record from before', () => {
      const s = setup();
      const m = s.match as unknown as { resupplySpawnThrowable: (c: Combatant) => string | null; coverBack: (c: Combatant, gun: number) => void };
      s.pick(s.a, 'runner');
      expect(m.resupplySpawnThrowable(s.a)).toBe('frag');
      give(s.a, 'frag');
      const record = s.match.checkpointPlayers(() => null, null).find((p) => p.name === s.a.name)!;
      s.pick(s.a, 'medic');
      expect(m.resupplySpawnThrowable(s.a)).toBeNull();
      m.coverBack(s.a, 0);
      expect(s.a.throwable).toBeNull();
      s.match.restoreCombatant(s.a, { ...record, team: null });
      expect([s.a.cls!.id, s.a.throwable]).toEqual(['medic', null]);
    });

    it('a bot of theirs is shown no grenades to fetch or restock; one with an airstrike keeps it for its own aim', () => {
      const s = setup(tdm, withPickup('core.grenades'));
      const bot = s.match.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal)!;
      const seen: { pickups: number; throwable: unknown }[] = [];
      const think = bot.bot!.think.bind(bot.bot!);
      bot.bot!.think = (view) => {
        seen.push({ pickups: view.pickups.filter((p) => p.item.effect.kind === 'throwable').length, throwable: view.throwable });
        const input = think(view);
        return { ...input, buttons: input.buttons & ~BUTTON_THROW };
      };
      s.step(3);
      const as = (id: ClassId) => {
        Object.assign(bot.cls!, { id, next: id, charge: 1, activeUntil: 0, readyAt: 0, spawnTick: -1e6 });
        bot.throwable = null;
        seen.length = 0;
        s.step(4);
        return seen.at(-1);
      };
      expect(as('runner')).toEqual({ pickups: 1, throwable: null });
      for (const id of three) expect(as(id)).toEqual({ pickups: 0, throwable: undefined });
      Object.assign(bot.cls!, { id: 'mechanic', next: 'mechanic', charge: 1, readyAt: 0 });
      s.match.mountSnapshots();
      give(bot, 'airstrike');
      s.step(60 * 3);
      expect(bot.throwable).toEqual({ kind: 'airstrike', count: 1 });
    });
  });

  it('bots take a balanced mix of classes and play a CTF round on Twin Spires with them', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/twin_spires.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('twin_spires failed to load');
    // (Seed 1: medics' heals on a teammate swing from 0 to 68 a match by seed; seed 3 had none once bots noticed by
    // darkness, quieter guns and glass, 2026-12-12; kills unchanged over seeds 1-6.)
    const match = new Match(r.map, { ...DEFAULT_RULES['core.ctf'], classes: true, classLimit: 2, teamSizes: [5, 5] }, 1);
    const bots = Array.from({ length: 10 }, (_, i) => match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal)!);
    for (const team of new Set(bots.map((b) => b.faction))) {
      const ids = bots.filter((b) => b.faction === team).map((b) => b.cls!.id);
      expect(new Set(ids).size).toBe(5);
      expect(ids).toEqual(expect.arrayContaining(['rocketeer', 'medic', 'bulwark', 'mechanic', 'runner']));
    }
    const events: GameEvent[] = [];
    let sentries = 0;
    for (let t = 0; t < 60 * 120; t++) {
      events.push(...match.step());
      sentries = Math.max(sentries, match.mountSnapshots().filter((m) => m[0]! >= BUILT_MOUNT_BASE && m[8] === 1).length);
    }
    expect(sentries).toBeGreaterThan(0);
    expect(events.filter((e) => e.e === 'kill').length).toBeGreaterThan(3);
    // Medics heal teammates (not just themselves).
    const medics = new Set(bots.filter((b) => b.cls?.id === 'medic').map((b) => b.slot));
    expect(events.some((e) => e.e === 'heal' && medics.has(e.s) && e.t !== e.s)).toBe(true);
    // Classes keep their health: a Bulwark spawns with 200.
    for (const b of bots) expect(b.maxHealth).toBe(CLASS_DEFS[b.cls!.id].health);
  }, 120_000);
});
