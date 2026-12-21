import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, DEFAULT_RULES, getWeapon, initPhysics, lookAngles, type GameEvent, type MatchRules } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { E, FIRE, T, WATCH, ffa, give, head, impacts, inner, kills, scene, shots } from './roundsInFlightScene.ts';

/**
 * GPT audit A3 / BT04, 18-19 Dec 2026 (docs/audits/gpt/FINDINGS.md on wip/gpt-engine-audit): a round in flight
 * belongs to whoever fired it, on the side they fired it for, whatever happens to their place before it lands.
 *
 * The 100 m pistol fixture (ballistics.test.ts, "a round aimed at a still target far off"): seed 1, a still target
 * with 1 HP 100 m off, one round fired on tick 61, in the air for about 18 ticks. Before it lands the shooter's place
 * changes hands (BotFiller.leave and join, as a host does for a guest who leaves, a seat that is replaced or a
 * keyless guest who drops).
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

describe('a round in flight is its shooter\'s, not their slot\'s (A3 / BT04)', () => {
  it('control: the shooter stays, and the kill, streak, hit and feed line are theirs', () => {
    const { ann, tom, run, tallyOf } = ffa();
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot })]);
    expect(impacts(ev)).toEqual([expect.objectContaining({ s: ann.slot, hit: tom.slot })]);
    expect({ kills: ann.kills, streak: ann.streak, deaths: tom.deaths }).toEqual({ kills: 1, streak: 1, deaths: 1 });
    expect(tallyOf(ann.slot)).toMatchObject({ shots: 1, hits: 1, streak: 1, best: 1 });
  });

  for (const after of [0, 8, 16]) {
    it(`someone new in the shooter's slot ${after} ticks after the shot gets no kill, streak or hit for it`, () => {
      const { match, filler, ann, tom, run, tallyOf } = ffa();
      run(after);
      const slot = ann.slot;
      filler.leave(slot, 1);
      const cid = filler.join('Cid', undefined, 2)!;
      expect(cid.slot).toBe(slot);
      expect(cid).not.toBe(ann);
      const ev = run(WATCH - after);
      // The round still lands (free-for-all: it was fired at an enemy), and the death counts once, to nobody.
      expect(tom.alive).toBe(false);
      expect(tom.deaths).toBe(1);
      expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
      expect({ kills: cid.kills, streak: cid.streak ?? 0, assists: cid.assists }).toEqual({ kills: 0, streak: 0, assists: 0 });
      // No hit on zero shots (Most Accurate, and a person's career: both count impacts by their slot).
      expect(impacts(ev).filter((e) => e.s === slot)).toEqual([]);
      const t = tallyOf(slot);
      expect({ shots: t?.shots ?? 0, hits: t?.hits ?? 0, best: t?.best ?? 0 }).toEqual({ shots: 0, hits: 0, best: 0 });
      // The scoreboard as the clients get it.
      expect(match.roster().find((r) => r.slot === slot)).toMatchObject({ name: 'Cid' });
      expect(match.combatants().reduce((n, c) => n + c.kills, 0)).toBe(0);
    });
  }

  it('the slot left empty: the round lands, with no killer', () => {
    const { match, filler, ann, tom, run } = ffa();
    filler.leave(ann.slot, 0);
    expect(match.slots[ann.slot]).toBeNull();
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
  });

  it('control: someone new after it landed starts at zero, and the shooter\'s kill stays counted once', () => {
    const { filler, ann, tom, run } = ffa();
    const ev = run(WATCH);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot })]);
    filler.leave(ann.slot, 1);
    const cid = filler.join('Cid', undefined, 2)!;
    expect(kills(run(10))).toEqual([]);
    expect({ kills: cid.kills, deaths: tom.deaths }).toEqual({ kills: 0, deaths: 1 });
  });

  it('control: a shooter whose place is held and taken back (the same body) keeps the kill', () => {
    const { filler, ann, tom, run, tallyOf } = ffa();
    expect(filler.hold(ann.slot, 'dropped', 'key-ann', 2)).toBe(true);
    run(4);
    expect(filler.reclaim('key-ann', 'Ann')).toBe(ann);
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot })]);
    expect(ann.kills).toBe(1);
    expect(tallyOf(ann.slot)).toMatchObject({ hits: 1, best: 1 });
  });

  it('control: a shooter who died before it landed still gets the kill', () => {
    const { match, ann, tom, run } = ffa();
    inner(match).kill(ann, null, 'core.fall');
    expect(ann.alive).toBe(false);
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev).filter((k) => k.victim === tom.slot)).toEqual([expect.objectContaining({ killer: ann.slot })]);
    expect(ann.kills).toBe(1);
  });

  it('control: a bot\'s round in flight is the bot\'s kill', () => {
    const s = scene(DEFAULT_DEATHMATCH_RULES, [{ name: 'Tom', at: [40, 0], hp: 1 }]);
    const tom = s.who[0]!;
    s.filler.rebalance(2);
    const bot = s.match.combatants().find((c) => c.kind === 'bot')!;
    s.run(FIRE - s.match.tick);
    // Standing still at the origin, its pistol settled, aimed at the chest from its own eye height.
    bot.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    bot.moveSpeed = 0;
    give(bot, 'core.pistol');
    const m = s.match as unknown as { fireNow(c: Combatant, def: ReturnType<typeof getWeapon>, viewTick: number): void; eyeOf(c: Combatant): { x: number; y: number; z: number } };
    Object.assign(bot, lookAngles(m.eyeOf(bot), { x: 40, y: tom.move.pos.y + 1.1, z: 0 }));
    tom.health = 1;
    m.fireNow(bot, { ...getWeapon('core.pistol'), alt: undefined }, 0);
    const ev: GameEvent[] = [];
    for (let i = 0; i < WATCH && tom.alive; i++) ev.push(...s.run(1));
    // (In flight: it landed by an impact, not at once.)
    expect(impacts(ev).some((e) => e.s === bot.slot && e.hit === tom.slot)).toBe(true);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: bot.slot, victim: tom.slot })]);
    expect(bot.kills).toBe(1);
  });
});

type FF = MatchRules['friendlyFire'];
const tdm = (ff: FF): MatchRules => ({ ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], ...(ff ? { friendlyFire: ff } : {}) });

describe('a round in flight keeps the side it was fired for (A3 / BT04: friendly fire with the setting off)', () => {
  /**
   * Team Deathmatch: Ann (Embers) fires on tick 61 at someone 100 m off with 1 HP (a teammate, or a Tide player), in
   * either slot order. The round is in the air when Ann's place changes.
   */
  function fired(ff: FF, target: 'mate' | 'enemy', annFirst = true) {
    const annP = { name: 'Ann', team: E.id, at: [0, 0] as [number, number] };
    const tgtP = { name: 'Tia', team: target === 'mate' ? E.id : T.id, at: [100, 0] as [number, number], hp: 1 };
    const s = scene(tdm(ff), annFirst ? [annP, tgtP] : [tgtP, annP]);
    const ann = s.who[annFirst ? 0 : 1]!;
    const tia = s.who[annFirst ? 1 : 0]!;
    s.aim(ann, head(tia.move.pos));
    s.run(FIRE - s.match.tick);
    const shot = shots(s.run(1, (c) => c === ann)).filter((e) => e.s === ann.slot);
    expect(shot).toHaveLength(1);
    expect(shot[0]!.fl).toEqual([0]);
    return { ...s, ann, tia };
  }
  const points = (m: { teamScores(): Map<string, number> }) => [...m.teamScores().values()].reduce((a, b) => a + b, 0);

  for (const annFirst of [true, false]) {
    for (const wait of [0, 17]) {
      const order = `${annFirst ? 'shooter in the lower slot' : 'shooter in the higher slot'}, leaving ${wait} ticks after the shot`;
      it(`friendly fire off, ${order}: the slot left empty, the round passes the former teammate`, () => {
        const { match, filler, ann, tia, run } = fired(undefined, 'mate', annFirst);
        run(wait);
        filler.leave(ann.slot, 0);
        expect(match.slots[ann.slot]).toBeNull();
        const ev = run(WATCH);
        expect({ alive: tia.alive, health: tia.health, deaths: tia.deaths }).toEqual({ alive: true, health: 1, deaths: 0 });
        expect(kills(ev)).toEqual([]);
        expect(impacts(ev).filter((e) => e.hit !== null)).toEqual([]);
      });

      it(`friendly fire off, ${order}: someone new in the slot on the other team, the round still passes the former teammate`, () => {
        const { filler, ann, tia, run } = fired(undefined, 'mate', annFirst);
        run(wait);
        const slot = ann.slot;
        filler.leave(slot, 0);
        const cid = filler.join('Cid', undefined, 0)!;
        expect({ slot: cid.slot, team: cid.faction }).toEqual({ slot, team: T.id });
        const ev = run(WATCH);
        expect({ alive: tia.alive, health: tia.health, deaths: tia.deaths }).toEqual({ alive: true, health: 1, deaths: 0 });
        expect(kills(ev)).toEqual([]);
        expect({ kills: cid.kills, streak: cid.streak ?? 0 }).toEqual({ kills: 0, streak: 0 });
        expect(impacts(ev).filter((e) => e.s === slot || e.hit !== null)).toEqual([]);
      });
    }
  }

  it('control: friendly fire off, the shooter stays and the round passes the teammate; an enemy there is downed', () => {
    const mate = fired(undefined, 'mate');
    expect(kills(mate.run(WATCH))).toEqual([]);
    expect(mate.tia.health).toBe(1);
    const enemy = fired(undefined, 'enemy');
    expect(kills(enemy.run(WATCH))).toEqual([expect.objectContaining({ killer: enemy.ann.slot, victim: enemy.tia.slot })]);
    expect(enemy.match.teamScores().get(E.id)).toBe(1);
  });

  it('a round fired at an enemy still lands after its shooter left: a death with no killer, and no point for anyone', () => {
    for (const join of [false, true]) {
      const { match, filler, ann, tia, run } = fired(undefined, 'enemy');
      const slot = ann.slot;
      filler.leave(slot, 0);
      // (Someone new, on the team that needs a player: Embers, the side the round was fired for.)
      const cid = join ? filler.join('Cid', undefined, 0)! : null;
      if (cid) expect({ slot: cid.slot, team: cid.faction }).toEqual({ slot, team: E.id });
      const ev = run(WATCH);
      expect(tia.alive).toBe(false);
      expect(kills(ev)).toEqual([{ e: 'kill', killer: null, victim: tia.slot, weapon: 'core.pistol' }]);
      expect(points(match)).toBe(0);
      expect(cid?.kills ?? 0).toBe(0);
      expect(impacts(ev).filter((e) => e.s === slot)).toEqual([]);
    }
  });

  it('friendly fire on: a round whose shooter left still hurts a former teammate as the setting says, half as much on half', () => {
    const hurt = (ff: FF) => {
      const { filler, ann, tia, run } = fired(ff, 'mate');
      tia.health = tia.maxHealth;
      filler.leave(ann.slot, 0);
      const ev = run(WATCH);
      expect(kills(ev)).toEqual([]);
      return tia.maxHealth - tia.health;
    };
    const stays = (ff: FF) => {
      const { tia, run } = fired(ff, 'mate');
      tia.health = tia.maxHealth;
      run(WATCH);
      return tia.maxHealth - tia.health;
    };
    const on = hurt('on');
    expect(on).toBeGreaterThan(0);
    // The same damage as if they had stayed: the round is no stronger or weaker for its shooter leaving.
    expect(on).toBeCloseTo(stays('on'), 5);
    expect(hurt('half')).toBeCloseTo(on / 2, 5);
    expect(hurt('half')).toBeCloseTo(stays('half'), 5);
  });

  it('friendly fire on: a former teammate downed by such a round dies with no killer and no team kill marked', () => {
    const { match, filler, ann, tia, run } = fired('on', 'mate');
    filler.leave(ann.slot, 0);
    const ev = run(WATCH);
    expect(tia.alive).toBe(false);
    expect(kills(ev)).toEqual([{ e: 'kill', killer: null, victim: tia.slot, weapon: 'core.pistol' }]);
    expect(points(match)).toBe(0);
  });

  it('a shooter who changes team before it lands: the round stays on the side it was fired for', () => {
    const { match, ann, tia, run } = fired(undefined, 'mate');
    (match as unknown as { joinTeam(c: Combatant, to: string): void }).joinTeam(ann, T.id);
    expect(ann.faction).toBe(T.id);
    const ev = run(WATCH);
    // Fired as an Ember at an Ember with friendly fire off: it passes them, and is no Tide kill.
    expect({ alive: tia.alive, health: tia.health }).toEqual({ alive: true, health: 1 });
    expect(kills(ev)).toEqual([]);
    expect(ann.kills).toBe(0);
  });

  it('spawn protection still stops a round whose shooter left', () => {
    const { filler, ann, tia, run } = fired(undefined, 'enemy');
    filler.leave(ann.slot, 0);
    tia.shieldUntil = 100_000;
    run(WATCH);
    expect({ alive: tia.alive, health: tia.health }).toEqual({ alive: true, health: 1 });
  });
});

describe('who a round can hit is its own shooter\'s business (A3 / BT04: shot order)', () => {
  /**
   * 2 v 2 Team Deathmatch, nobody leaving: Ann aims a pistol through her teammate Max, who stands still `dist` m off,
   * at an enemy 10 m behind him, and fires on tick 61. Max fires off to the side on `maxFires` (or never). The round
   * meets Max first: with friendly fire on or half it is his to take, whoever else on the team has a round in the air.
   */
  function through(ff: FF, dist: number, maxFires: number | null, annFirst: boolean) {
    const annP = { name: 'Ann', team: E.id, at: [0, 0] as [number, number] };
    const maxP = { name: 'Max', team: E.id, at: [dist, 0] as [number, number] };
    const s = scene(tdm(ff), [...(annFirst ? [annP, maxP] : [maxP, annP]), { name: 'Tia', team: T.id, at: [dist + 10, 0] }, { name: 'Tao', team: T.id, at: [0, 24] }]);
    const ann = s.who[annFirst ? 0 : 1]!;
    const max = s.who[annFirst ? 1 : 0]!;
    const tia = s.who[2]!;
    expect(ann.slot < max.slot).toBe(annFirst);
    s.aim(ann, head(max.move.pos));
    // Max looks away from everyone: off to the side and up, so his round stays in the air to the end of its range.
    s.aim(max, { x: max.move.pos.x + 100, y: 40, z: -15 });
    s.run(FIRE - 2 - s.match.tick);
    const ev = s.run(WATCH + 3, (c, tick) => (c === ann && tick === FIRE) || (c === max && tick === maxFires));
    expect(shots(ev).filter((e) => e.s === ann.slot)).toHaveLength(1);
    expect(shots(ev).filter((e) => e.s === max.slot)).toHaveLength(maxFires === null ? 0 : 1);
    return { hurtMax: max.maxHealth - max.health, hurtTia: tia.maxHealth - tia.health, struck: impacts(ev).filter((e) => e.s === ann.slot).map((e) => e.hit), max, tia };
  }

  for (const ff of ['on', 'half'] as const) {
    for (const dist of [30, 100]) {
      for (const annFirst of [true, false]) {
        const order = `${annFirst ? 'shooter in the lower slot' : 'teammate in the lower slot'}`;
        it(`friendly fire ${ff}, ${dist} m, ${order}: the teammate in the way takes the round whether or not he has one of his own in the air`, () => {
          // The control: he fires nothing, and takes it.
          const quiet = through(ff, dist, null, annFirst);
          expect(quiet.struck).toEqual([quiet.max.slot]);
          expect(quiet.hurtMax).toBeGreaterThan(0);
          expect(quiet.hurtTia).toBe(0);
          // He fired off to the side a tick before, on the same tick, a tick after: the same.
          for (const maxFires of [FIRE - 1, FIRE, FIRE + 1]) {
            const r = through(ff, dist, maxFires, annFirst);
            expect({ maxFires, struck: r.struck, hurtMax: r.hurtMax, hurtTia: r.hurtTia }).toEqual({ maxFires, struck: [quiet.max.slot], hurtMax: quiet.hurtMax, hurtTia: 0 });
          }
        });
      }
    }
  }

  it('control: friendly fire off, the round passes the teammate and hits the enemy behind, whoever fired when', () => {
    for (const annFirst of [true, false]) {
      for (const maxFires of [null, FIRE - 1, FIRE]) {
        const r = through(undefined, 30, maxFires, annFirst);
        expect({ struck: r.struck, hurtMax: r.hurtMax }).toEqual({ struck: [r.tia.slot], hurtMax: 0 });
        expect(r.hurtTia).toBeGreaterThan(0);
      }
    }
  });
});
