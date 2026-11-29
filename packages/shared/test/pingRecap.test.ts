import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, DEFAULT_RULES, PING, PING_KIND_BASE, PING_KINDS, initPhysics, pingKindOf, type GameEvent } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A 40 × 16 m yard. */
const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [30, 0, 4]]);
};
const hurt = (m: Match, victim: Combatant, by: Combatant | null, n: number, w: string, head = false) => (m as unknown as { damage: (v: Combatant, n: number, a: Combatant | null, w: string, h: boolean) => void }).damage(victim, n, by, w, head);
const say = (m: Match, c: Combatant, seq: number, s: number, yaw = Math.PI / 2, pitch = -0.2) => {
  m.queueInputs(c.slot, [{ seq, forward: 0, right: 0, yaw, pitch, buttons: 0, say: s }]);
  return m.step();
};

describe('ping wheel (sim/match.ts ping)', () => {
  it('reads its say values', () => {
    expect(pingKindOf(PING)).toBeNull();
    PING_KINDS.forEach((k, i) => expect(pingKindOf(PING_KIND_BASE + i)).toBe(k));
    expect(pingKindOf(1)).toBeUndefined();
    expect(pingKindOf(PING_KIND_BASE + PING_KINDS.length)).toBeUndefined();
  });

  it('a callout carries its kind, for the team; one too soon after the last is dropped', () => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] });
    const me = match.addHuman('me')!;
    for (let i = 0; i < 5; i++) match.step();
    const ev = say(match, me, 1, PING_KIND_BASE + PING_KINDS.indexOf('danger')).find((e) => e.e === 'ping');
    expect(ev && ev.e === 'ping' && ev.k === 'danger' && ev.team === me.faction).toBe(true);
    // Rate-limited (0.75 s), and not read as a quick message.
    const again = say(match, me, 2, PING_KIND_BASE + PING_KINDS.indexOf('go'));
    expect(again.some((e) => e.e === 'ping' || e.e === 'say')).toBe(false);
    for (let i = 0; i < 50; i++) match.step();
    const go = say(match, me, 3, PING_KIND_BASE + PING_KINDS.indexOf('go')).find((e) => e.e === 'ping');
    expect(go && go.e === 'ping' && go.k).toBe('go');
  });

  it('an enemy in your sights is pinged as one, and the bots it is an enemy of hear it', () => {
    const match = new Match(yard(), { ...DEFAULT_DEATHMATCH_RULES });
    const me = match.addHuman('me')!;
    const foe = match.addHuman('foe')!;
    for (let i = 0; i < 5; i++) match.step();
    me.move = { pos: { x: 5, y: 0, z: 8 }, velY: 0, grounded: true };
    foe.move = { pos: { x: 15, y: 0, z: 8 }, velY: 0, grounded: true };
    // Facing +x: yaw = atan2(dx, dz) with dz = 0.
    const ev = say(match, me, 1, PING, Math.PI / 2, -0.05).find((e) => e.e === 'ping');
    expect(ev && ev.e === 'ping' && ev.t === foe.slot && ev.k === 'enemy').toBe(true);
    const noises = (match as unknown as { noises: { by: number; range: number }[] }).noises;
    expect(noises.some((n) => n.by === foe.slot && n.range >= 60)).toBe(true);
  });
});

describe('death recap (sim/match.ts recap)', () => {
  it('the person who went down hears who did it, with what, and the damage by source', () => {
    const match = new Match(yard(), { ...DEFAULT_DEATHMATCH_RULES });
    const me = match.addHuman('me')!;
    const foe = match.addHuman('foe')!;
    const bot = match.addBot('bot', CORE_BOT_PROFILES[0]!)!;
    for (let i = 0; i < 5; i++) match.step();
    me.armor = 0;
    hurt(match, me, bot, 20, 'core.smg');
    hurt(match, me, foe, 30, 'core.rifle', true);
    hurt(match, me, foe, 30, 'core.rifle');
    hurt(match, me, null, 5, 'core.fall');
    const events: GameEvent[] = [];
    hurt(match, me, foe, 200, 'core.rifle');
    events.push(...match.step());
    const r = events.find((e) => e.e === 'recap');
    expect(r && r.e === 'recap').toBe(true);
    if (r?.e !== 'recap') return;
    expect(r.s).toBe(me.slot);
    expect(r.k).toBe(foe.slot);
    expect(r.w).toBe('core.rifle');
    expect(r.hp).toBeGreaterThan(0);
    const rifle = r.d.find((d) => d[0] === foe.slot && d[1] === 'core.rifle')!;
    expect(rifle[3]).toBe(3);
    expect(rifle[4]).toBe(1);
    expect(r.d[0]).toBe(rifle);
    expect(r.d.some((d) => d[0] === bot.slot && d[1] === 'core.smg' && d[2] > 0)).toBe(true);
    expect(r.d.some((d) => d[0] === -1)).toBe(true);
    // No more than they had: the killing blow counts what it took.
    expect(r.d.reduce((n, d) => n + d[2], 0)).toBeLessThanOrEqual(me.maxHealth + 1);
    // Bots get none.
    hurt(match, bot, me, 500, 'core.rifle');
    expect(match.step().some((e) => e.e === 'recap')).toBe(false);
  });
});
