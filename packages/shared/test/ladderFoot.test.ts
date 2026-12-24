import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Match, initNavigation } from '../src/match.ts';
import { BOT_DIFFICULTIES, DEFAULT_RULES, ProfileDealer, initPhysics, loadMap } from '../src/index.ts';
import type { NavWorld } from '../src/nav/index.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * LADDER-HOP (docs/BOTS.md, "Ladders behind a rail"): Express Lobby's ladders hang over its lift shafts, each foot a ledge
 * outside the hallway's 1 m rail, too small for the navmesh. Their links were joined to the hallway behind the rail: a bot
 * sent up one walked at the rail, under the ceiling, and hopped on the spot.
 */
const lobby = (bots: number, seed: number) => {
  const l = loadMap(readFileSync(new URL('../../../maps/express_lobby.json', import.meta.url), 'utf8'));
  if (!l.ok) throw new Error('express_lobby did not load');
  const m = new Match(l.map, { ...DEFAULT_RULES['core.tdm'], scoreLimit: 0, timeLimitSeconds: 0 }, seed);
  const deal = new ProfileDealer();
  for (let i = 0; i < bots; i++) m.addBot(`b${i}`, deal.deal((m as unknown as { nextBotTeam(): string }).nextBotTeam() as never), BOT_DIFFICULTIES.normal, true);
  return m;
};

describe('a ladder whose foot is behind a rail', () => {
  it('a route up it goes over the rail to the foot first, down it back over the rail, and one from the foot itself goes up', () => {
    const nav = (lobby(0, 1) as unknown as { nav: NavWorld }).nav;
    const foot = { x: -12, y: 24, z: -5.9 };
    const hall = { x: -12, y: 24, z: -8 };
    const above = { x: -12, y: 32, z: -8 };
    const at = (p: { x: number; y: number; z: number }) => Math.hypot(p.x - foot.x, p.z - foot.z) < 0.3 && Math.abs(p.y - foot.y) < 0.3;
    const up = nav.findPath(hall, above)!;
    const i = up.findIndex(at);
    expect(i).toBeGreaterThan(0);
    expect(up[i + 1]!.y).toBeGreaterThan(31);
    const down = nav.findPath(above, hall)!;
    const j = down.findIndex(at);
    expect(down[j - 1]!.y).toBeGreaterThan(31);
    expect(down[j + 1]!.y).toBeLessThan(25);
    const from = nav.findPath({ ...foot, x: -11.8 }, above)!;
    expect(from.some((p) => p.z < -7 && p.y < 25)).toBe(false);
    expect(from[from.length - 1]!.y).toBeGreaterThan(31);
  }, 120000);

  // Eight matches together: one can't carry the limit. Seconds of it a match, seeds 1 to 8: 30 before the fix (13 to 45), 6 with
  // it and 8 with the bots' next round; over 64 seeds 2 and 4, but one match in ten to thirty still has 15 and more (a bot hung
  // on a ladder's back under the floor above: LADDER-BEHIND in docs/QUEUE.md).
  it('bots don\'t hop on the spot at one: two minutes of twelve bots, eight times', () => {
    const each = [1, 2, 3, 4, 5, 6, 7, 8].map(hops);
    expect(each.reduce((n, x) => n + x, 0) / each.length, each.map((x) => x.toFixed(0)).join(' ')).toBeLessThan(15);
  }, 900000);
});

/** Seconds bots hop on the spot in two minutes of twelve bots. */
function hops(seed: number): number {
  const m = lobby(12, seed);
  const spell = new Map<number, { x: number; y: number; z: number; t: number; air: number }>();
  let hopping = 0;
  let high = 0;
  for (let t = 0; t < 120 * 60; t++) {
    m.step();
    if (t % 6) continue;
    for (const c of m.combatants()) {
      const p = c.move.pos;
      if (!c.alive) {
        spell.delete(c.slot);
        continue;
      }
      high = Math.max(high, p.y);
      let s = spell.get(c.slot);
      if (!s || Math.hypot(s.x - p.x, s.z - p.z) > 1.2 || Math.abs(s.y - p.y) > 2) spell.set(c.slot, (s = { ...p, t, air: 0 }));
      if (!c.move.grounded) s.air++;
      // Ten seconds within an arm's length of one place, a quarter of them off the ground.
      const n = (t - s.t) / 60;
      if (n > 10 && s.air > n * 2.5) hopping += 0.1;
    }
  }
  m.destroy();
  return hopping;
}
