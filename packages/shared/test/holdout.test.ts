import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, MIXED_SOLDIERS_MAX, PICKABLE_LOOKS, SOLDIER_LOOKS, TICK_RATE, WAVE_KINDS, ZOMBIE_LOST_SECONDS, ZombieSurvival, hordeInWave, hordeToughness, initPhysics, loadMap, mixedSoldiers, offersEnemies, waveEnemies, waveLook, waveTitle, waveToughness, zombieToughness, zombiesInWave, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { lookHitbox } from '../src/sim/lookHitbox.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const sandgate = () => {
  const r = loadMap(readFileSync(new URL('../../../maps/sandgate.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('sandgate did not load');
  return r.map;
};
const ZOMBIES = DEFAULT_RULES['core.zombies'];

/** What happens and where everybody is, tick by tick, one person whom nothing hurts and three bots. */
function played(rules: MatchRules, seconds: number, each?: (m: Match) => void): string[] {
  const m = new Match(sandgate(), rules, 5);
  m.addHuman('Ann')!.invulnerable = true;
  for (let i = 0; i < 3; i++) m.addBot(`Bot ${i}`, CORE_BOT_PROFILES[i]!);
  const out: string[] = [];
  for (let t = 0; t < seconds * TICK_RATE; t++) {
    const ev = m.step();
    each?.(m);
    out.push(JSON.stringify([ev, m.actors().map((c) => [c.slot, c.move.pos, c.health, c.npc?.role])]));
  }
  return out;
}

/** Holdout (sim/holdout.ts): one wave mode, `core.zombies`, and who comes in its waves beside it. */
describe('holdout', () => {
  it('who comes: zombies unless the rules say otherwise, and for anything this build does not know', () => {
    expect(waveEnemies(ZOMBIES)).toBe('zombies');
    expect(waveEnemies({ ...ZOMBIES, enemies: 'soldiers' })).toBe('soldiers');
    expect(waveEnemies({ ...ZOMBIES, enemies: 'mixed' })).toBe('mixed');
    expect(waveEnemies({ ...ZOMBIES, enemies: 'ghosts' as never })).toBe('zombies');
    // (The line over the match names who comes.)
    const titles = [ZOMBIES, { ...ZOMBIES, enemies: 'soldiers' as const }, { ...ZOMBIES, enemies: 'mixed' as const }, { ...ZOMBIES, enemies: 'ghosts' as never }, DEFAULT_RULES['core.horde']];
    expect(titles.map(waveTitle)).toEqual(['Zombies', 'Soldiers', 'Mixed', 'Zombies', 'Horde']);
    expect(waveEnemies(DEFAULT_RULES['core.horde'])).toBe('soldiers');
    expect(waveEnemies({ ...DEFAULT_RULES['core.tdm'], enemies: 'soldiers' })).toBeNull();
  });

  it('each kind keeps its own numbers: waves and breaks, and toughness by who it is', () => {
    expect([WAVE_KINDS.zombies.tuning.inWave(5, 4), WAVE_KINDS.zombies.tuning.firstBreak, WAVE_KINDS.zombies.tuning.breakSeconds]).toEqual([zombiesInWave(5, 4), 8, 12]);
    expect([WAVE_KINDS.soldiers.tuning.inWave(5, 4), WAVE_KINDS.soldiers.tuning.firstBreak, WAVE_KINDS.soldiers.tuning.breakSeconds]).toEqual([hordeInWave(5, 4), 10, 15]);
    expect([waveToughness('zombie', 6), waveToughness('sniper', 6)]).toEqual([zombieToughness(6), hordeToughness(6)]);
  });

  it('a beaten wave makes everyone standing whole again, whoever came in it', () => {
    for (const enemies of [undefined, 'soldiers', 'mixed'] as const) {
      const m = new Match(sandgate(), { ...ZOMBIES, ...(enemies && { enemies }) }, 5);
      const ann = m.addHuman('Ann')!;
      ann.invulnerable = true;
      const said: string[] = [];
      for (let t = 0; t < 120 * TICK_RATE && !said.length; t++) {
        for (const e of m.step()) if (e.e === 'msg' && /^Resupplied/.test(e.text)) said.push(e.text);
        if (said.length) break;
        ann.health = 40;
        for (const w of ann.weapons.values()) w.mag = 1;
        for (const c of m.actors()) if (c.npc && c.alive) (m as unknown as { kill(c: unknown, by: unknown, w: string): void }).kill(c, ann, 'core.rifle');
      }
      expect([enemies, said.length, ann.health, [...ann.weapons.values()].every((w) => w.mag === w.def.magazine)]).toEqual([enemies, 1, ann.maxHealth, true]);
    }
  }, 120_000);

  it('mixed: no soldiers in wave 1, one in ten after it, no heavies, and more of them up at once with the wave and the side', () => {
    let i = 0;
    const even = () => ((i++ * 7919) % 1000) / 1000;
    const wave = (n: number, up = 0, players = 4) => Array.from({ length: 3000 }, () => WAVE_KINDS.mixed.role(n, players, up, even));
    const share = (roles: string[]) => roles.filter((r) => r !== 'zombie').length / roles.length;
    expect(share(wave(1))).toBe(0);
    for (const n of [2, 20]) expect(share(wave(n))).toBeCloseTo(0.1, 1);
    expect(share(wave(20))).toBeGreaterThan(0.07);
    expect(wave(20)).not.toContain('heavy');
    expect([mixedSoldiers(1, 16), mixedSoldiers(2, 1), mixedSoldiers(8, 1), mixedSoldiers(6, 4), mixedSoldiers(20, 16)]).toEqual([0, 1, 1, 2, MIXED_SOLDIERS_MAX]);
    expect(share(wave(6, 4))).toBe(0);
  });

  it('soldiers beside `core.zombies` are the match Horde was, tick for tick', () => {
    expect(played({ ...ZOMBIES, enemies: 'soldiers' }, 30)).toEqual(played(DEFAULT_RULES['core.horde'], 30));
  }, 120_000);

  it('the soldiers of a wave wear characters of ours, and are hit as them; elsewhere they are the mannequins', () => {
    const picks = new Set(PICKABLE_LOOKS.map((l) => l.id));
    for (const [role, look] of Object.entries(SOLDIER_LOOKS)) {
      expect(picks.has(look), look).toBe(true);
      expect(waveLook({ ...ZOMBIES, enemies: 'soldiers' }, role as never)).toBe(look);
      expect(waveLook(ZOMBIES, role as never)).toBeUndefined();
      expect(waveLook(DEFAULT_RULES['core.coop'], role as never)).toBeUndefined();
    }
    expect((['zombie', 'trooper', 'heavy'] as const).map((r) => !!waveLook({ ...ZOMBIES, enemies: 'mixed' }, r))).toEqual([false, true, false]);
    let seen = 0;
    played({ ...ZOMBIES, enemies: 'soldiers' }, 14, (m) => {
      for (const c of m.actors()) if (c.npc && ++seen) expect(c.hitbox).toBe(lookHitbox(SOLDIER_LOOKS[c.npc.role]).box);
    });
    expect(seen).toBeGreaterThan(0);
  }, 120_000);

  it('mixed in play: zombies and soldiers rise in one wave', () => {
    const roles = new Set<string>();
    played({ ...ZOMBIES, enemies: 'mixed' }, 25, (m) => {
      // Straight to wave 6, whose soldiers are a third of it.
      if (m.zombies!.wave === 0) m.zombies!.wave = 5;
      for (const c of m.actors()) if (c.npc) roles.add(c.npc.role);
    });
    expect(roles).toContain('zombie');
    expect([...roles].some((r) => r !== 'zombie')).toBe(true);
    expect(roles).not.toContain('heavy');
  }, 120_000);

  it('a soldier who rises far from everybody comes for the players, by itself and past any noise', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/crossroads.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('crossroads did not load');
    const m = new Match(r.map, { ...ZOMBIES, enemies: 'soldiers' }, 1);
    const ann = m.addHuman('Ann')!;
    ann.invulnerable = true;
    let one = m.actors().find((c) => c.npc);
    for (let t = 0; t < 20 * TICK_RATE && !one; t++) {
      m.step();
      one = m.actors().find((c) => c.npc);
    }
    const off = (p: { x: number; z: number }) => Math.hypot(p.x - ann.move.pos.x, p.z - ann.move.pos.z);
    // Further than anybody's earshot (70 m), where it used to stand still, and nothing seen yet.
    const places = m.nav.mainPlaces();
    ann.move = { pos: { ...places.reduce((a, b) => (b.x + b.z < a.x + a.z ? b : a)) }, velY: 0, grounded: true };
    const far = places.reduce((a, b) => (off(b) > off(a) ? b : a));
    expect(off(far)).toBeGreaterThan(72);
    one!.move = { pos: { ...far }, velY: 0, grounded: true };
    const from = off(far);
    let nearest = from;
    for (let t = 0; t < 25 * TICK_RATE && one!.alive; t++) {
      m.step();
      nearest = Math.min(nearest, off(one!.move.pos));
    }
    expect(nearest).toBeLessThan(from - 30);
  }, 120_000);

  it('who comes no nearer for long is lost and rises again, but not while it is in a fight', () => {
    const gone: number[] = [];
    let tick = 0;
    let fires = true;
    const me = { slot: 0, alive: true, pos: { x: 0, y: 0, z: 0 }, eye: { x: 0, y: 1.6, z: 0 }, bot: false };
    const waves = new ZombieSurvival({
      get tick() {
        return tick;
      },
      players: () => [me],
      spawnSpots: () => [{ x: 30, y: 0, z: 0 }],
      inPlay: () => true,
      sees: () => false,
      spawnZombie: () => 7,
      zombieAt: () => ({ x: 30, y: 0, z: 0 }),
      fighting: () => fires,
      takeAway: (id) => void gone.push(id),
      revive: () => {},
      emit: () => {},
      defeat: () => {},
      random: () => 0,
    });
    const play = (seconds: number) => {
      for (let t = 0; t < seconds * TICK_RATE; t++, tick++) waves.step();
    };
    play(60);
    expect(gone).toEqual([]);
    fires = false;
    play(ZOMBIE_LOST_SECONDS + 2);
    expect(gone.length).toBeGreaterThan(0);
  });
});

describe('which maps offer Soldiers, Mixed and Turned', () => {
  const at = (extra: object) => ({ id: 'e1', kind: 'encounter', position: [0, 0, 0], yaw: 0, faction: 'f', startActive: false, ...extra });
  const rule = (event: string, more: object = {}) => ({ enabled: true, when: { event, target: null }, do: [{ type: 'encounter_start', target: 'e1' }], ...more });
  const offers = (entities: object[], rules: object[] = []) => offersEnemies({ entities, logic: { rules } } as never);
  it('not one whose own enemies stand there from the start', () => {
    expect([offers([]), offers([at({})]), offers([at({ startActive: true })])]).toEqual([true, true, false]);
    expect([offers([at({})], [rule('match_start')]), offers([at({})], [rule('match_start', { enabled: false })]), offers([at({})], [rule('button_pressed')])]).toEqual([false, true, true]);
  });
});
