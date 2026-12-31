import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CORE_BOT_PROFILES, DEFAULT_HORDE_RULES, HORDE_MAPS, NPC_ID_BASE, TICK_RATE, hordeCap, hordeInWave, hordeRole, initPhysics, isHiddenMode, loadMap, MENU_MODES, modeOptions, normalizeSetup, parsePlaylist, playableModes, playerCap, type GameEvent } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const sandgate = () => {
  const loaded = loadMap(readFileSync(new URL('../../../maps/sandgate.json', import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error('sandgate did not load');
  return loaded.map;
};
const kill = (m: Match, victim: Combatant, killer: Combatant | null) => (m as unknown as { kill: (v: Combatant, k: Combatant | null, w: string) => void }).kill(victim, killer, 'core.rifle');

/** Horde (sim/horde.ts): waves of armed soldiers against the players' side, on the maps its data lists. */
describe('horde', () => {
  it('waves grow and toughen; the mix brings heavier soldiers as they go', () => {
    // One player meets the first ones one by one; a side of three or more, the whole wave.
    expect([1, 2, 3].map((n) => [hordeInWave(n, 1), hordeCap(n, 1)])).toEqual([[3, 1], [5, 3], [7, 4]]);
    expect([hordeInWave(1, 3), hordeCap(1, 3), hordeInWave(5, 4), hordeCap(5, 4)]).toEqual([11, 10, 33, 18]);
    expect(hordeInWave(5, 1)).toBeGreaterThan(hordeInWave(1, 1));
    expect(hordeInWave(1, 3)).toBeGreaterThan(hordeInWave(1, 1));
    expect(hordeCap(10, 8)).toBeLessThanOrEqual(24);
    expect(new Set(Array.from({ length: 40 }, (_, i) => hordeRole(1, i / 40)))).toEqual(new Set(['trooper']));
    const late = new Set(Array.from({ length: 40 }, (_, i) => hordeRole(6, i / 40)));
    for (const r of ['trooper', 'gunner', 'sniper', 'heavy']) expect(late.has(r as never)).toBe(true);
  });

  it('is put away until it is reworked (owner, 2026-11-30): no map offers it, no picker lists it; its maps and squad of 8 stay in its data', () => {
    const map = sandgate();
    expect(HORDE_MAPS).toContain('sandgate');
    expect(isHiddenMode('core.horde')).toBe(true);
    expect(MENU_MODES).not.toContain('core.horde');
    expect(playableModes(map)).not.toContain('core.horde');
    expect(modeOptions(map, playableModes(map)).map((o) => o.mode)).not.toContain('core.horde');
    expect(playerCap('core.horde', map, 96).max).toBe(8);
  });

  it('a saved setup or playlist that asks for Horde gets the mode in its place', () => {
    const map = sandgate();
    expect(normalizeSetup({ map: 'sandgate', mode: 'core.horde', bots: 3 }, playableModes(map))!.mode).toBe('core.zombies');
    expect(normalizeSetup({ map: 'sandgate', mode: 'core.horde', bots: 3 })!.mode).toBe('core.zombies');
    const p = parsePlaylist({ format: 'tiletrigger.playlist', id: 'old_list', name: 'Old list', maps: [{ map: 'sandgate', mode: 'core.horde' }, { map: 'canyon', mode: 'core.tdm' }] })!;
    expect(p.maps).toEqual([{ map: 'sandgate', mode: 'core.zombies' }, { map: 'canyon', mode: 'core.tdm' }]);
  });

  it('a wave of soldiers that fight; cleared, a breather with everyone resupplied; the next wave bigger; overrun, the wave and the kills', () => {
    const match = new Match(sandgate(), DEFAULT_HORDE_RULES, 7);
    const me = match.addHuman('me')!;
    const bot = match.addBot('mate', CORE_BOT_PROFILES[3]!)!;
    expect(me.faction).toBe('players');
    expect(bot.faction).toBe('players');
    const events: GameEvent[] = [];
    // The first break, then soldiers arrive.
    for (let t = 0; t < TICK_RATE * 14; t++) events.push(...match.step());
    expect(match.zombies!.wave).toBe(1);
    const soldiers = () => match.actors().filter((c) => c.npc && c.alive);
    expect(soldiers().length).toBeGreaterThan(0);
    expect(soldiers().every((c) => ['trooper', 'gunner', 'sniper', 'heavy'].includes(c.npc!.role) && !!c.bot)).toBe(true);
    // Hurt and short of ammo, then the wave is cleared (every soldier, up and to come).
    me.health = 20;
    for (const w of me.weapons.values()) w.mag = 0;
    for (let i = 0; i < TICK_RATE * 40 && match.zombies!.left > 0; i++) {
      for (const s of soldiers()) kill(match, s, me);
      events.push(...match.step());
    }
    expect(match.zombies!.left).toBe(0);
    events.push(...match.step());
    expect(events.some((e) => e.e === 'msg' && /Wave 1 cleared/.test(e.text))).toBe(true);
    expect(events.some((e) => e.e === 'msg' && /Resupplied/.test(e.text))).toBe(true);
    expect(me.health).toBe(me.maxHealth);
    expect([...me.weapons.values()].every((w) => w.mag === w.def.magazine)).toBe(true);
    // The next wave comes after the breather, bigger.
    for (let t = 0; t < TICK_RATE * 16; t++) events.push(...match.step());
    expect(match.zombies!.wave).toBe(2);
    expect(match.zombies!.left).toBeGreaterThan(hordeInWave(1, 1.5) - 1);
    // Everyone down: overrun, with the wave reached and the side's kills.
    kill(match, me, null);
    kill(match, bot, null);
    for (let t = 0; t < 10; t++) events.push(...match.step());
    expect(events.find((e) => e.e === 'round_end')).toMatchObject({ outcome: 'defeat' });
    expect(events.some((e) => e.e === 'msg' && /Overrun on wave 2 · \d+ kills?/.test(e.text))).toBe(true);
    expect(events.filter((e) => e.e === 'kill' && e.victim >= NPC_ID_BASE).length).toBeGreaterThan(0);
  });
});
