import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, initPhysics, type GameEvent, type MapDocument } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * When a bot calls in the airstrike a kill streak gave it (brain.ts considerAirstrike). It was held as any "last grenade" is:
 * for being pinned behind cover, so most died with it in hand (BOT-AIRSTRIKE-LATE).
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A bot at x 4 in a yard 56 m long (`roof`: a slab over all of it), an enemy standing `d` m ahead of it, a teammate `mate` m ahead. */
function scene(d: number, o: { mate?: number; roof?: boolean } = {}) {
  const tiles = [];
  for (let x = 0; x < 7; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `t${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[2, 0, 4], [44, 0, 4]]);
  if (o.roof) map.entities.push({ id: 'roof', kind: 'block', name: 'Roof', position: [28, 6, 8], size: [56, 0.4, 16], yaw: 0, material: 'core.pbr_limestone', tint: null, behaviour: 'solid' } as unknown as MapDocument['entities'][number]);
  const match = new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3] }, 5);
  const a = match.addHuman('a')!;
  const b = match.addHuman('b')!;
  const bot = match.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal)!;
  const [mate, foe] = a.faction === bot.faction ? [a, b] : [b, a];
  expect([mate.faction === bot.faction, foe.faction === bot.faction]).toEqual([true, false]);
  const stand = (c: typeof a, x: number, z = 4) => (c.move = { ...c.move, pos: { x, y: 0, z }, velY: 0, grounded: true });
  /** Up to `ticks`, everyone where they stand, until the bot has thrown; then what comes, the bot free to move. */
  const play = (ticks: number) => {
    const events: GameEvent[] = [];
    let thrown: number | null = null;
    let seen: number | null = null;
    const brain = bot.bot as unknown as { yaw: number; state: string };
    for (let t = 0; t < ticks; t++) {
      if (thrown === null) stand(bot, 4), (bot.health = bot.maxHealth);
      // (Facing them until it has seen them: how long it looks about first is not the matter here.)
      if (seen === null) brain.yaw = Math.PI / 2;
      stand(foe, 4 + d);
      foe.health = foe.maxHealth;
      stand(mate, o.mate === undefined ? 1 : 4 + o.mate, o.mate === undefined ? 12 : 4);
      const ev = match.step();
      events.push(...ev);
      if (seen === null && brain.state === 'engage') seen = t;
      if (thrown === null && ev.some((e) => e.e === 'throw' && e.s === bot.slot)) thrown = t;
    }
    return { seen, thrown, events };
  };
  bot.throwable = { kind: 'airstrike', count: 1 };
  return { match, bot, foe, mate, play };
}

describe("a bot's airstrike", () => {
  it('is called on an enemy it sees far enough off, at once, and falls on them and not on itself', () => {
    const s = scene(16);
    const hurt = new Map<number, number>();
    const m = s.match as unknown as { damage: (v: { slot: number }, n: number, k: unknown, w: string) => void };
    const damage = m.damage.bind(s.match);
    m.damage = (v, n, k, w) => (/airstrike/.test(w) && hurt.set(v.slot, (hurt.get(v.slot) ?? 0) + n), damage(v, n, k, w));
    const { seen, thrown, events } = s.play(60 * 10);
    expect([seen, thrown]).toEqual([expect.any(Number), expect.any(Number)]);
    expect(thrown! - seen!).toBeLessThan(60 * 2);
    expect(events.some((e) => e.e === 'msg' && e.text === 'Airstrike inbound!')).toBe(true);
    expect(hurt.get(s.foe.slot)).toBeGreaterThan(0);
    expect(hurt.has(s.bot.slot)).toBe(false);
  });

  it.each([
    ['an enemy so near that a bomb would fall on itself', 8, {}],
    ['an enemy out of its reach', 36, {}],
    ['a teammate stands where the bombs would fall', 16, { mate: 14 }],
    ['a roof over them', 16, { roof: true }],
  ] as const)('is kept: %s', (_why, d, o) => {
    const s = scene(d, o);
    const { seen, thrown } = s.play(60 * 8);
    expect(thrown).toBeNull();
    expect(seen).not.toBeNull();
    expect(seen!).toBeLessThan(60 * 5);
    expect(s.bot.throwable).toEqual({ kind: 'airstrike', count: 1 });
  });
});
