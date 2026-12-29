import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, initPhysics, loadMap, rulesForMode, type GameMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** A base filled past its starts: each first life's place and facing; `rule` off takes the turned facings away again. */
function starts(rule: boolean, seed: number, mode: GameMode = 'core.ctf', id = 'diamond_park', bots = 72) {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(id);
  const m = new Match(r.map, { ...rulesForMode(r.map, mode), ...(mode === 'core.ctf' ? { teamSizes: [12, 12] as [number, number], squadSpawn: false } : {}) }, seed);
  const turned = m.spawnPoints.filter((s) => s.facing !== undefined).length;
  if (!rule) for (const s of m.spawnPoints) delete s.facing;
  const out: { pos: Vec3; yaw: number; beside: boolean; made: boolean }[] = [];
  const seen = new Set<number>();
  const stood = new Map<Combatant, Vec3>();
  const spawn = (m as Any).spawn.bind(m);
  (m as Any).spawn = (c: Combatant) => {
    // The base fills over several ticks, and whoever is in it walks off the way they look: a few centimetres, enough to
    // decide now and then who still fits beside whom. Only the rule is asked about here, so everyone is where they arrived.
    for (const [o, pos] of stood) if (o !== c) o.move.pos = { ...pos };
    spawn(c);
    stood.set(c, { ...c.move.pos });
    // (First lives: later ones depend on how the first was played.)
    if (c.kind === 'npc' || seen.has(c.slot)) return;
    seen.add(c.slot);
    const own = m.spawnPoints.some((s) => Math.hypot(s.pos.x - c.move.pos.x, s.pos.z - c.move.pos.z) < 0.01);
    out.push({ pos: { ...c.move.pos }, yaw: c.yaw, beside: !own, made: m.spawnPoints.some((s) => s.generated && Math.hypot(s.pos.x - c.move.pos.x, s.pos.z - c.move.pos.z) < 0.01) });
  };
  for (let i = 0; i < bots; i++) m.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
  for (let i = 0; i < 60 && out.length < bots; i++) m.step();
  return { turned, out };
}

describe('starts that look at a wall, in a full base', () => {
  it.each([1, 2, 3, 6, 7])('seed %i: everyone stands where they stood without the rule, and some look another way', (seed) => {
    const on = starts(true, seed);
    const off = starts(false, seed);
    expect(on.turned).toBe(12);
    expect(on.out).toHaveLength(72);
    expect(on.out.map((s) => s.pos)).toEqual(off.out.map((s) => s.pos));
    const other = on.out.filter((s, i) => s.yaw !== off.out[i]!.yaw);
    expect(other.length).toBeGreaterThan(0);
    // Players put beside a taken start are among them: their place is still found by the start's own yaw.
    expect(other.some((s) => s.beside)).toBe(true);
  });
  it.each<[GameMode, string, number]>([
    ['core.deathmatch', 'diamond_park', 40],
    ['core.zombies', 'diamond_park', 12],
  ])('%s on %s, %i at once: the same places, and no made-up start looks another way', (mode, id, bots) => {
    const on = starts(true, 5, mode, id, bots);
    const off = starts(false, 5, mode, id, bots);
    expect(on.out).toHaveLength(bots);
    expect(on.out.map((s) => s.pos)).toEqual(off.out.map((s) => s.pos));
    const other = on.out.filter((s, i) => s.yaw !== off.out[i]!.yaw);
    if (mode !== 'core.zombies') expect(other.length).toBeGreaterThan(0);
    // (Starts made up for a full match are never turned.)
    expect(on.out.filter((o, i) => o.made && o.yaw !== off.out[i]!.yaw)).toEqual([]);
  });
});
