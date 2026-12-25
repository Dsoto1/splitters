/**
 * The Rewind Mine, step 2: what goes back with somebody (ModeLogic.rewound): the flag after 3 s of one carry (F1 to
 * F18), the bomb always, a plant or a defuse never (M1 to M7). Cases as in docs/weapons/2026-12-22-group2-choices.md
 * and 2026-12-24-rewind-mine-plan.md. There is no mine yet: `trip` sends people back where one would, in the middle of a
 * tick, with everybody moved and before the mode's own rules.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOMB_PLANTED, BOT_DIFFICULTIES, BT_OBJ_ACTIVE, BT_OBJ_PLANTED, BUTTON_USE, CORE_BOT_PROFILES, DEFAULT_CTF_RULES, DEFAULT_FORTS_RULES, DEFAULT_RULES, DEFAULT_TEAMS, FORT_COMBAT, initPhysics, loadMap, type Faction, type GameEvent, type MapDocument } from '../src/index.ts';
import { CtfMode, FortsMode, Match, initNavigation, type BreakthroughMode, type Combatant } from '../src/match.ts';
import type { Vec3 } from '../src/math.ts';
import { FLAG_CARRIED, FLAG_DROPPED, FLAG_HOME } from '../src/protocol.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [E, T] = DEFAULT_TEAMS as [Faction, Faction];
const v = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
const at = (c: Combatant) => ({ ...c.move.pos });
const put = (c: Combatant, p: Vec3) => (c.move = { pos: { ...p }, velY: 0, grounded: true });
const run = (m: Match, n: number, each?: (i: number) => void): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) {
    each?.(i);
    out.push(...m.step());
  }
  return out;
};
/** The next tick: these people are sent back, each by a mine at that place. */
const trip = (m: Match, who: [Combatant, Vec3?][]): { ev: GameEvent[]; to: Map<Combatant, Vec3 | null> } => {
  const inner = m as unknown as { stepProjectiles(): void };
  let to = new Map<Combatant, Vec3 | null>();
  inner.stepProjectiles = () => {
    Match.prototype['stepProjectiles' as never as 'step'].call(m);
    to = new Map(m.rewind(new Map(who.map(([c, p]) => [c, p ?? at(c)]))).map((r) => [r.c, r.to]));
  };
  const ev = m.step();
  delete (inner as { stepProjectiles?: unknown }).stepProjectiles;
  return { ev, to };
};
const kill = (m: Match, c: Combatant) => (m as unknown as { kill(a: Combatant, b: null, w: string): void }).kill(c, null, 'core.fire');
const flagEvents = (ev: GameEvent[]) => ev.flatMap((e) => (e.e === 'flag' ? [`${e.a} ${e.team === E.id ? 'E' : 'T'}`] : []));

const yard = (): MapDocument => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 0], [0, 0, 8], [34, 0, 0], [34, 0, 8]]);
};
const HOME = v(2, 4);
const STAND = v(30, 4);
/** `me` and `mate` for Embers (their flag at HOME), `foe` and `other` for Tide (theirs at STAND). `mateFirst`: the mate in the lower slot. */
function ctf(mateFirst = false) {
  const map = yard();
  map.metadata.supportedModes = ['core.ctf'];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? E.id : T.id;
  });
  map.entities.push({ id: 'flag_a', kind: 'flag', position: [HOME.x, 0, HOME.z], yaw: 0, team: E.id }, { id: 'flag_b', kind: 'flag', position: [STAND.x, 0, STAND.z], yaw: 0, team: T.id });
  const m = new Match(map, { ...DEFAULT_CTF_RULES, timeLimitSeconds: 900, scoreLimit: 5, respawnDelayTicks: 100_000 } as never, 5);
  m.rewinds = true;
  const p = [E, E, T, T].map((t, i) => m.addHuman(`p${i}`, undefined, t.id)!);
  const [me, mate] = mateFirst ? [p[1]!, p[0]!] : [p[0]!, p[1]!];
  const [foe, other] = [p[2]!, p[3]!];
  const away = [v(10, 10), v(14, 10), v(18, 10)];
  [mate, foe, other].forEach((c, i) => put(c, away[i]!));
  put(me, v(20, 4));
  run(m, 200);
  const mode = m.mode as unknown as CtfMode;
  const flag = mode.flagOf(T.id)!;
  /** Take their flag now (one tick), then `ticks` further ticks at `where`. */
  const takeIt = (c: Combatant, ticks = 0, where?: Vec3) => {
    put(c, flag.pos);
    run(m, 1);
    expect(mode.carried(c)).toBe(flag);
    if (where) put(c, where);
    run(m, ticks);
  };
  return { m, mode, flag, me, mate, foe, other, takeIt };
}

describe('the flag: kept after 3 s of one carry, else dropped at the mine', () => {
  it('taken 179 ticks before: it drops at the mine and they go back without it; 180 and 181: with it (F1, F2, F3)', () => {
    for (const [ticks, kept] of [[179, false], [180, true], [181, true]] as const) {
      const { m, mode, flag, me, takeIt } = ctf();
      takeIt(me, ticks - 1, v(16, 4));
      const mine = v(16.5, 4.5);
      const { ev, to } = trip(m, [[me, mine]]);
      if (kept) {
        // Back at the stand, where they took it (a tick later: on their way), still carrying.
        const then = ticks === 180 ? STAND : v(16, 4);
        expect(to.get(me)).toEqual(then);
        expect([mode.carried(me), at(me), flag.pos]).toEqual([flag, then, then]);
        expect(flagEvents(ev)).toEqual([]);
        expect(me.modeSpeed).toBeLessThan(1);
      } else {
        expect(mode.carried(me)).toBeUndefined();
        expect(flag.state).toBe(FLAG_DROPPED);
        expect([flag.pos.x, flag.pos.z]).toEqual([mine.x, mine.z]);
        expect(flagEvents(ev)).toEqual(['drop T']);
        expect(me.modeSpeed).toBeUndefined();
        expect(at(me)).toEqual(v(20, 4));
      }
      m.destroy();
    }
  });

  it('never given back once lost: lying, with a teammate, or scored since; the teammate keeps theirs (F4, F6, F7, F8)', () => {
    for (const then of ['lying', 'mate', 'scored'] as const) {
      const { m, mode, flag, me, mate, takeIt } = ctf();
      takeIt(me, 200, v(16, 4));
      if (then === 'scored') {
        put(me, HOME);
        expect(flagEvents(run(m, 1))).toEqual(['capture T']);
        put(me, v(8, 10));
      } else {
        // (Lost away from where they were 3 s ago: on that spot they would simply touch it again.)
        put(me, v(24, 4));
        run(m, 1);
        mode.onKill(me);
        put(me, v(8, 10));
        run(m, 1);
        if (then === 'mate') takeIt(mate, 0, v(12, 10));
      }
      run(m, 5);
      const before = { state: flag.state, pos: { ...flag.pos }, carrier: flag.carrier, since: flag.since };
      const { ev, to } = trip(m, [[me]]);
      expect(to.get(me)).not.toBeNull();
      expect(mode.carried(me)).toBeUndefined();
      expect({ state: flag.state, pos: flag.pos, carrier: flag.carrier, since: flag.since }).toEqual(before);
      expect(flagEvents(ev)).toEqual([]);
      expect(mode.captures.get(E.id)).toBe(then === 'scored' ? 1 : 0);
      m.destroy();
    }
  });

  it('one carry without a break: lost and taken again by the same player counts anew (F5); a teammate\'s hold is their own (F6)', () => {
    for (const who of ['same', 'mate'] as const) {
      const { m, mode, flag, me, mate, takeIt } = ctf();
      takeIt(me, 200, v(16, 4));
      mode.onKill(me);
      put(me, v(8, 10));
      run(m, 1);
      const c = who === 'same' ? me : mate;
      takeIt(c, 60);
      trip(m, [[c, v(12, 4)]]);
      expect(flag.state).toBe(FLAG_DROPPED);
      expect(flag.pos.x).toBe(12);
      m.destroy();
    }
  });

  it('back before the touch that would score: no point (F9); back at their own base, their flag home: a point at once (F10)', () => {
    const nine = ctf();
    nine.takeIt(nine.me, 200, v(16, 4));
    put(nine.me, HOME);
    const { ev } = trip(nine.m, [[nine.me]]);
    expect(flagEvents(ev)).toEqual([]);
    expect(nine.mode.carried(nine.me)).toBe(nine.flag);
    nine.m.destroy();

    const ten = ctf();
    // Their own flag is away, so 3 s at the base with the enemy's score nothing; then it comes home.
    const own = ten.mode.flagOf(E.id)!;
    put(ten.foe, HOME);
    run(ten.m, 1);
    put(ten.foe, v(24, 10));
    ten.takeIt(ten.me, 185, HOME);
    put(ten.me, v(16, 4));
    run(ten.m, 5);
    expect(own.state).toBe(FLAG_CARRIED);
    ten.mode.onKill(ten.foe);
    put(ten.mate, own.pos);
    put(ten.foe, v(18, 10));
    expect(flagEvents(trip(ten.m, [[ten.me]]).ev)).toEqual(['drop E', 'return E', 'capture T']);
    ten.m.destroy();
  });

  it('at the enemy\'s stand: it lies there, not home; a defender\'s touch sends it home, an attacker\'s takes it (F11)', () => {
    for (const by of ['foe', 'mate'] as const) {
      const g = ctf();
      put(g.me, STAND);
      run(g.m, 1);
      trip(g.m, [[g.me, STAND]]);
      expect([g.flag.state, g.flag.pos.x, g.flag.pos.z]).toEqual([FLAG_DROPPED, STAND.x, STAND.z]);
      expect(g.flag.returnAt).toBeGreaterThan(g.m.tick + 60);
      put(g[by], STAND);
      expect(flagEvents(run(g.m, 1))).toEqual([by === 'foe' ? 'return T' : 'take T']);
      g.m.destroy();
    }
  });

  it('over the void it goes home at once, as any drop (F13)', () => {
    const { m, flag, me, takeIt } = ctf();
    takeIt(me, 60, v(16, 4));
    const { ev } = trip(m, [[me, v(200, 200)]]);
    expect(flag.state).toBe(FLAG_HOME);
    expect(flagEvents(ev)).toEqual(['return T']);
    m.destroy();
  });

  it('nowhere to go back to: the flag stays in hand, on a short carry too, and nobody is barred (F14)', () => {
    const { m, mode, flag, me, takeIt } = ctf();
    takeIt(me, 60, v(16, 4));
    me.past!.clear();
    const { ev, to } = trip(m, [[me]]);
    expect(to.get(me)).toBeNull();
    expect(mode.carried(me)).toBe(flag);
    expect(flag.barred.size).toBe(0);
    expect(flagEvents(ev)).toEqual([]);
    m.destroy();
  });

  it('two mines within 3 s: kept through the first, kept through the second; the rewind doesn\'t lengthen the carry (F16)', () => {
    const { m, mode, flag, me, takeIt } = ctf();
    takeIt(me, 190, v(16, 4));
    const since = flag.since;
    trip(m, [[me]]);
    expect(mode.carried(me)).toBe(flag);
    run(m, 30);
    trip(m, [[me]]);
    expect(mode.carried(me)).toBe(flag);
    expect(flag.since).toBe(since);
    m.destroy();
  });

  it('time with the flag that has counted for the tie-break stays (F17)', () => {
    const { m, mode, me, takeIt } = ctf();
    takeIt(me, 100, v(16, 4));
    const had = mode.carryTicks.get(E.id)!;
    expect(had).toBeGreaterThan(90);
    trip(m, [[me]]);
    expect(mode.carryTicks.get(E.id)).toBe(had);
    m.destroy();
  });

  it('the jetpack put aside for the flag comes back with the drop', () => {
    const { m, me, takeIt } = ctf();
    me.jetFuel = 0.6;
    takeIt(me, 60, v(16, 4));
    expect(me.jetFuel).toBeNull();
    trip(m, [[me]]);
    expect(me.jetFuel).toBeGreaterThan(0.5);
    m.destroy();
  });
});

describe('the dropped flag is barred to them until they have been out of its reach once (F12)', () => {
  /** They stood at the stand for 3 s, took the flag, and stepped on a mine there: back to the same spot, the flag at their feet. */
  const stood = (mateFirst = false) => {
    const g = ctf(mateFirst);
    // (Beside its reach, then in: 3 s ago they were 1 m from where it will lie.)
    put(g.me, v(STAND.x - 1.31, STAND.z));
    run(g.m, 185);
    put(g.me, v(STAND.x - 1.29, STAND.z));
    run(g.m, 1);
    expect(g.mode.carried(g.me)).toBe(g.flag);
    return g;
  };
  const NEAR = v(STAND.x - 1.31, STAND.z);
  /** The same with the flag dropped where they end up: within its reach. */
  const barred = (mateFirst = false) => {
    const g = stood(mateFirst);
    const { ev } = trip(g.m, [[g.me, v(NEAR.x, NEAR.z)]]);
    expect(at(g.me)).toEqual(NEAR);
    // Not in the same tick.
    expect(flagEvents(ev)).toEqual(['drop T']);
    expect(g.flag.state).toBe(FLAG_DROPPED);
    return g;
  };

  it('not in the same tick, nor however long they stay (F12, F12b); out and back in: at once (F12a)', () => {
    const { m, flag, me } = barred();
    expect(flagEvents(run(m, 400))).toEqual([]);
    put(me, v(NEAR.x - 2, NEAR.z));
    expect(flagEvents(run(m, 1))).toEqual([]);
    put(me, NEAR);
    expect(flagEvents(run(m, 1))).toEqual(['take T']);
    expect(flag.carrier).toBe(me.slot);
    m.destroy();
  });

  it('the rewind already ends out of its reach: nothing more to leave (F12c)', () => {
    const { m, flag, me } = stood();
    trip(m, [[me, v(NEAR.x + 4, NEAR.z)]]);
    expect(flag.barred.size).toBe(0);
    put(me, flag.pos);
    expect(flagEvents(run(m, 1))).toEqual(['take T']);
    m.destroy();
  });

  it('a teammate has it at once, in the same tick too, whichever slot is first (F12d)', () => {
    for (const mateFirst of [false, true]) {
      const { m, mode, me, mate } = stood(mateFirst);
      put(mate, NEAR);
      // (Side by side, so neither is in the other's place.)
      mate.move.pos.z += 1;
      const { ev } = trip(m, [[me, v(NEAR.x, NEAR.z)]]);
      expect(flagEvents(ev)).toEqual(['drop T', 'take T']);
      expect(mode.carried(mate)).toBeDefined();
      m.destroy();
    }
  });

  it('a defender sends it home; lying at its stand within their reach they must still leave once (F12e)', () => {
    const { m, me, foe } = barred();
    // Beside the stand, inside the reach of the flag at home too.
    put(me, v(STAND.x - 1, STAND.z));
    run(m, 1);
    put(foe, v(NEAR.x, NEAR.z));
    expect(flagEvents(run(m, 1))).toEqual(['return T']);
    put(foe, v(18, 10));
    expect(flagEvents(run(m, 60))).toEqual([]);
    put(me, v(STAND.x - 3, STAND.z));
    run(m, 1);
    put(me, v(STAND.x - 1, STAND.z));
    expect(flagEvents(run(m, 1))).toEqual(['take T']);
    m.destroy();
  });

  it('a teammate took it and lost it right beside them: still barred; two people can be (F12f)', () => {
    const { m, mode, flag, me, mate } = barred();
    put(mate, v(NEAR.x, NEAR.z + 1));
    expect(flagEvents(run(m, 1))).toEqual(['take T']);
    mode.onKill(mate);
    put(mate, v(14, 10));
    expect(flagEvents(run(m, 30))).toEqual(['drop T']);
    expect([...flag.barred]).toEqual([me]);
    // The teammate again, now by a mine of their own beside the first.
    const beside = v(NEAR.x, NEAR.z + 1);
    mate.past!.clear();
    put(mate, beside);
    run(m, 1);
    expect(flag.carrier).toBe(mate.slot);
    trip(m, [[mate, beside]]);
    expect(new Set(flag.barred)).toEqual(new Set([me, mate]));
    expect(flagEvents(run(m, 30))).toEqual([]);
    m.destroy();
  });

  it('taken again after leaving, a second mine 179 ticks later drops it and bars them anew; 180: it goes along (F12g)', () => {
    for (const [ticks, kept] of [[179, false], [180, true]] as const) {
      const { m, mode, flag, me } = barred();
      put(me, v(NEAR.x - 2, NEAR.z));
      run(m, 1);
      put(me, NEAR);
      run(m, 1);
      expect(mode.carried(me)).toBe(flag);
      run(m, ticks - 1);
      trip(m, [[me, v(NEAR.x, NEAR.z)]]);
      if (kept) expect(mode.carried(me)).toBe(flag);
      else {
        // (They had just come back in from outside, a tick before they took it: put at its feet to ask the reach again.)
        expect(flag.state).toBe(FLAG_DROPPED);
        expect(at(me)).toEqual(v(NEAR.x - 2, NEAR.z));
      }
      m.destroy();
    }
  });

  it('a capture and a new round leave nothing over (F12h)', () => {
    for (const end of ['capture', 'round'] as const) {
      const { m, mode, flag, me, mate } = barred();
      if (end === 'capture') {
        put(mate, v(NEAR.x, NEAR.z + 1));
        run(m, 1);
        // Walked home in step with the teammate, never out of its reach.
        for (let x = NEAR.x; x > HOME.x + 4; x -= 0.5) {
          put(mate, v(x, HOME.z));
          put(me, v(x, HOME.z + 1));
          run(m, 1);
        }
        expect([...flag.barred]).toEqual([me]);
        put(mate, HOME);
        put(me, v(HOME.x, HOME.z + 1));
        const ev = trip(m, []).ev;
        expect(flagEvents(ev)).toEqual(['capture T']);
      } else mode.reset();
      expect(flag.barred.size).toBe(0);
      m.destroy();
    }
  });

  it('the edge is the touch\'s own: 1.3 m level, 2 m up (F12i)', () => {
    for (const [dx, dy, out] of [[1.29, 0, false], [1.31, 0, true], [0, 1.95, false], [0, 2.05, true]] as const) {
      const { m, flag, me } = barred();
      put(me, v(flag.pos.x + dx, flag.pos.z, flag.pos.y + dy));
      // (Held there: no fall in this one tick's rules.)
      (me as { move: Combatant['move'] }).move.grounded = true;
      (m.mode as unknown as CtfMode).step();
      expect(flag.barred.has(me)).toBe(!out);
      m.destroy();
    }
  });

  it('by the person, not the slot: whoever comes into their place isn\'t barred; a bot that plays their body is', () => {
    const gone = barred();
    const slot = gone.me.slot;
    gone.m.remove(slot);
    const next = gone.m.addHuman('next', undefined, E.id)!;
    expect(next.slot).toBe(slot);
    put(next, NEAR);
    expect(flagEvents(run(gone.m, 1))).toEqual(['take T']);
    gone.m.destroy();

    const away = barred();
    away.m.setAway(away.me.slot, { name: 'me', key: null, why: 'afk', until: null }, CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal);
    away.me.bot!.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
    expect(flagEvents(run(away.m, 30))).toEqual([]);
    away.m.destroy();
  });

  it('dying ends it too: a new life may take it', () => {
    const { m, flag, me } = barred();
    kill(m, me);
    run(m, 1);
    expect(flag.barred.size).toBe(0);
    m.destroy();
  });
});

describe('Fort Wars runs the same flags (F18)', () => {
  it('179 ticks: dropped at the mine and barred; 180: kept', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/fort_meadow.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('fort_meadow does not load');
    for (const [ticks, kept] of [[179, false], [180, true]] as const) {
      const m = new Match(r.map, { ...DEFAULT_FORTS_RULES, fortBuildSeconds: 5, fortCombatSeconds: 60, fortCycles: 1, fortBudget: 40 } as never);
      m.rewinds = true;
      const [a, b] = [m.addHuman('a')!, m.addHuman('b')!];
      const mode = m.mode as FortsMode;
      for (let i = 0; i < 700 && mode.phase !== FORT_COMBAT; i++) m.step();
      const flag = mode.ctf.flags.find((f) => f.team === b.faction)!;
      const ground = (x: number, z: number) => v(x, z, 30 - m.physics.raycastHit({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 60)!.dist);
      const stand = ground(flag.base.x, flag.base.z);
      const near = ground(flag.base.x + 5, flag.base.z);
      put(b, ground(flag.base.x + 12, flag.base.z));
      put(a, near);
      run(m, 5);
      put(a, stand);
      run(m, 1);
      expect(mode.ctf.carried(a)).toBe(flag);
      put(a, near);
      run(m, ticks - 1);
      trip(m, [[a, near]]);
      expect(mode.ctf.carried(a)).toBe(kept ? flag : undefined);
      if (!kept) {
        expect(flag.state).toBe(FLAG_DROPPED);
        // Back where they stood before taking it, which is where it lies now: barred.
        expect([...flag.barred]).toEqual([a]);
      }
      m.destroy();
    }
  });
});

const USE = { forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_USE };
let seq = 0;
const press = (m: Match, c: Combatant) => m.queueInputs(c.slot, [{ seq: ++seq, ...USE }]);

describe('the bomb goes along; planting and defusing stop (owner, 2026-12-24)', () => {
  const SITE = v(20, 8);
  function bomb() {
    const map = makeMap(yard().classicStructure.tiles, [[2, 0, 4], [34, 0, 4]]);
    map.entities.push({ id: 'site_a', kind: 'bombsite', position: [SITE.x, 0, SITE.z], label: 'A', radius: 4 } as MapDocument['entities'][number]);
    const m = new Match(map, { ...DEFAULT_RULES['core.bomb'], teamSizes: [2, 2] });
    m.rewinds = true;
    const all = ['a', 'b', 'c', 'd'].map((n) => m.addHuman(n)!);
    run(m, 5);
    const mode = m.mode as unknown as { attackers: string; state: number; carrier: number | null; action: { slot: number; start: number } | null; blowAt: number; pos: Vec3 };
    const att = all.filter((c) => c.faction === mode.attackers);
    const def = all.filter((c) => c.faction !== mode.attackers);
    const me = att.find((c) => c.slot === mode.carrier)!;
    const mate = att.find((c) => c !== me)!;
    put(me, SITE);
    put(mate, v(4, 10));
    put(def[0]!, v(34, 10));
    put(def[1]!, v(34, 2));
    run(m, 1);
    const plant = () => {
      press(m, me);
      run(m, 3 * 60 + 5);
      expect(mode.state).toBe(BOMB_PLANTED);
    };
    return { m, mode, me, mate, def: def as [Combatant, Combatant], plant };
  }

  it('kept however short they have had it; one lost since isn\'t given back (M1, M2)', () => {
    for (const ticks of [1, 179, 180]) {
      const { m, mode, me, mate } = bomb();
      put(me, v(12, 2));
      run(m, 60);
      kill(m, me);
      run(m, 1);
      expect(mode.carrier).toBeNull();
      put(mate, mode.pos);
      run(m, 1);
      expect(mode.carrier).toBe(mate.slot);
      put(mate, v(8, 12));
      run(m, ticks - 1);
      expect(trip(m, [[mate]]).to.get(mate)).not.toBeNull();
      expect(mode.carrier).toBe(mate.slot);
      m.destroy();
    }
    const { m, mode, me, def } = bomb();
    run(m, 200);
    (m.mode as unknown as { drop(c: Combatant): void }).drop(me);
    put(me, v(8, 12));
    put(def[0], v(34, 12));
    run(m, 5);
    // (They come back to the site beside it only if that is where they were: here they were elsewhere 3 s ago.)
    me.past!.clear();
    run(m, 5);
    trip(m, [[me]]);
    expect(mode.carrier).toBeNull();
    m.destroy();
  });

  it('a planted bomb and its timer are left alone (M3)', () => {
    const { m, mode, me, plant } = bomb();
    plant();
    const before = { state: mode.state, blowAt: mode.blowAt, pos: { ...mode.pos } };
    trip(m, [[me]]);
    expect({ state: mode.state, blowAt: mode.blowAt, pos: mode.pos }).toEqual(before);
    m.destroy();
  });

  it('planting: back sideways, to the very spot, or only up or down, it is over each time (M4)', () => {
    // (The last: on a floor right above the site, then under it.)
    for (const from of [v(16.5, 8), SITE, v(20, 8, 2.2)]) {
      const { m, mode, me } = bomb();
      if (from.y) {
        m.physics.createBox({ x: 20, y: 2.1, z: 8 }, { x: 1, y: 0.1, z: 1 });
        m.physics.commit();
      }
      put(me, from);
      run(m, 185);
      put(me, SITE);
      press(m, me);
      run(m, 2);
      expect(mode.action?.slot).toBe(me.slot);
      trip(m, [[me]]);
      expect(at(me).x).toBeCloseTo(from.x, 5);
      expect(at(me).y).toBeCloseTo(from.y, 1);
      expect(mode.action).toBeNull();
      if (from.y) put(me, SITE);
      // Holding still doesn't finish it; a new press starts from nothing.
      run(m, 3 * 60 + 5);
      expect(mode.state).not.toBe(BOMB_PLANTED);
      press(m, me);
      run(m, 3 * 60 - 5);
      expect(mode.state).not.toBe(BOMB_PLANTED);
      run(m, 10);
      expect(mode.state).toBe(BOMB_PLANTED);
      m.destroy();
    }
  });

  it('defusing is over too; another player\'s goes on (M5)', () => {
    for (const mine of [true, false]) {
      const { m, mode, me, def, plant } = bomb();
      plant();
      put(me, v(4, 2));
      const [one, two] = def;
      put(one, v(mode.pos.x + 0.6, mode.pos.z));
      put(two, v(mode.pos.x - 0.6, mode.pos.z));
      run(m, 1);
      press(m, one);
      run(m, 30);
      const start = mode.action!.start;
      trip(m, [[mine ? one : two]]);
      if (mine) expect(mode.action).toBeNull();
      else expect(mode.action).toMatchObject({ slot: one.slot, start });
      m.destroy();
    }
  });

  it('a rewind that fails leaves the plant and the defuse going to the end (M6)', () => {
    const { m, mode, me } = bomb();
    press(m, me);
    run(m, 30);
    me.past!.clear();
    expect(trip(m, [[me]]).to.get(me)).toBeNull();
    expect(mode.action?.slot).toBe(me.slot);
    run(m, 3 * 60 - 28);
    expect(mode.state).toBe(BOMB_PLANTED);
    m.destroy();
  });

  it('a bot takes over the body in the middle: it goes on; then sent back: gone (M7)', () => {
    const { m, mode, me } = bomb();
    press(m, me);
    run(m, 30);
    const start = mode.action!.start;
    m.setAway(me.slot, { name: 'me', key: null, why: 'afk', until: null }, CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal);
    me.bot!.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
    run(m, 5);
    expect(mode.action).toMatchObject({ slot: me.slot, start });
    trip(m, [[me]]);
    // (A bot starts planting by standing still there: from nothing.)
    expect(mode.action === null || mode.action.start > start).toBe(true);
    m.destroy();
  });
});

describe('Breakthrough\'s charges the same way (M4 to M6)', () => {
  function range() {
    const tiles = [];
    for (let x = 0; x < 3; x++) for (let y = 0; y < 5; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    const map = makeMap(tiles, []);
    map.metadata.supportedModes = ['core.breakthrough'];
    const e = (x: object) => map.entities.push(x as MapDocument['entities'][number]);
    for (const [n, z] of [[1, 0], [2, 18]] as const) {
      e({ id: `sec_${n}`, kind: 'sector', position: [8, 0, z], yaw: 0, order: n, name: `S${n}`, ...(n === 1 ? { need: 1 } : {}) });
      for (const x of [4, 12]) {
        e({ id: `a${n}_${x}`, kind: 'spawn', position: [x, 0, z], yaw: 0, faction: null, sector: n, side: 'attack' });
        e({ id: `d${n}_${x}`, kind: 'spawn', position: [x, 0, z + 16], yaw: 0, faction: null, sector: n, side: 'defend' });
      }
    }
    e({ id: 'obj_t', kind: 'objective', objective: 'target', sector: 1, label: 'T', position: [8, 0, 8], yaw: 0, radius: 2 });
    e({ id: 'obj_c', kind: 'objective', objective: 'final', sector: 2, label: 'C', position: [8, 0, 30], yaw: 0, radius: 4, seconds: 6 });
    const m = new Match(map, { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [1, 1] });
    m.rewinds = true;
    const [a, b] = [m.addHuman('a')!, m.addHuman('b')!];
    run(m, 5);
    const mode = m.mode as unknown as BreakthroughMode & { objectives: { kind: string; state: number; blowAt: number; action: { slot: number; start: number } | null }[] };
    const [att, def] = a.faction === mode.attackers ? [a, b] : [b, a];
    const o = mode.objectives.find((x) => x.kind === 'target')!;
    put(def, v(8, 16));
    put(att, v(8, 8));
    run(m, 1);
    return { m, o, att, def };
  }

  it('a plant and a defuse end with the rewind, on the very spot too; a failed one leaves them; a set charge stays set', () => {
    for (const fails of [false, true]) {
      const { m, o, att, def } = range();
      const act = (c: Combatant) => {
        run(m, 5);
        press(m, c);
        run(m, 30);
        expect(o.action?.slot).toBe(c.slot);
        if (fails) c.past!.clear();
        const { to } = trip(m, [[c]]);
        expect(to.get(c)).toEqual(fails ? null : at(c));
        expect(o.action?.slot).toBe(fails ? c.slot : undefined);
      };
      act(att);
      if (!fails) {
        run(m, 200);
        expect(o.state).toBe(BT_OBJ_ACTIVE);
        press(m, att);
      }
      run(m, 3 * 60 + 5);
      expect(o.state).toBe(BT_OBJ_PLANTED);
      const { blowAt } = o;
      trip(m, [[att]]);
      expect([o.state, o.blowAt]).toEqual([BT_OBJ_PLANTED, blowAt]);
      put(att, v(2, 2));
      put(def, v(8, 8.5));
      act(def);
      run(m, 5 * 60 - 20);
      expect(o.state).toBe(fails ? BT_OBJ_ACTIVE : BT_OBJ_PLANTED);
      m.destroy();
    }
  });
});
