import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, initPhysics, loadMap, rulesForMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** A base filled past its starts: each first life's place and facing; `rule` off takes the turned facings away again. */
function starts(rule: boolean, seed: number) {
  const r = loadMap(JSON.parse(readFileSync(new URL('../../../maps/diamond_park.json', import.meta.url), 'utf8')));
  if (!r.ok) throw new Error('diamond_park');
  const m = new Match(r.map, { ...rulesForMode(r.map, 'core.ctf'), teamSizes: [12, 12], squadSpawn: false }, seed);
  const turned = m.spawnPoints.filter((s) => s.facing !== undefined).length;
  if (!rule) for (const s of m.spawnPoints) delete s.facing;
  const out: { pos: Vec3; yaw: number; beside: boolean }[] = [];
  const spawn = (m as Any).spawn.bind(m);
  (m as Any).spawn = (c: Combatant) => {
    spawn(c);
    const own = m.spawnPoints.some((s) => Math.hypot(s.pos.x - c.move.pos.x, s.pos.z - c.move.pos.z) < 0.01);
    out.push({ pos: { ...c.move.pos }, yaw: c.yaw, beside: !own });
  };
  for (let i = 0; i < 72; i++) m.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
  for (let i = 0; i < 60 && out.length < 72; i++) m.step();
  return { turned, out };
}

describe('starts that look at a wall, in a full base', () => {
  it.each([1, 2, 3])('seed %i: everyone stands where they stood without the rule, and some look another way', (seed) => {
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
});
