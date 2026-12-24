import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, ProfileDealer, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Void Yard hangs over nothing. In twelve 5-minute TDMs bots fell off it 87 times: 57 running from where their own
// grenade came down (one way, over 3 s at a sprint, never looking where it led: 57 of 193 such runs) and 14 by the
// sidestep of a fight (it looked for holes where a floor gave way, not for an edge).
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

function falls(seed: number, minutes: number): { runs: number; run: number; sidestep: number } {
  const map = loadMap(readFileSync(new URL('../../../maps/void_yard.json', import.meta.url), 'utf8'));
  if (!map.ok) throw new Error('Void Yard does not load');
  const setup = normalizeSetup({ map: 'void_yard', mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map.map))!;
  const { rules, fill } = rulesFromSetup(setup, map.map);
  const match = new Match(map.map, rules, seed);
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const out = { runs: 0, run: 0, sidestep: 0 };
  // How each last left the ground on its own feet: running clear, or at the sidestep's pace (0.7 of full), not on a
  // retreat (slowing at a corner of its path it has that pace too).
  const step = new Map<number, number>();
  const left = new Map<number, 'run' | 'sidestep' | null>();
  const grounded = new Map<number, boolean>();
  for (const c of m.combatants()) {
    const think = c.bot.think.bind(c.bot);
    c.bot.think = (v: Any) => {
      const was = c.bot.dodge;
      const input = think(v);
      if (c.bot.dodge && c.bot.dodge !== was && !was) out.runs++;
      if (input) step.set(c.slot, Math.hypot(input.forward, input.right));
      return input;
    };
  }
  const fallKill = m.fallKill.bind(m);
  m.fallKill = (c: Any) => {
    const how = left.get(c.slot);
    if (how) out[how]++;
    fallKill(c);
  };
  for (let t = 0; t < 60 * 60 * minutes; t++) {
    match.step();
    for (const c of m.combatants()) {
      const g = !c.alive || !!c.move.grounded;
      if (grounded.get(c.slot) !== false && !g) {
        const thrown = Math.hypot(c.move.vx ?? 0, c.move.vz ?? 0) > 1 || c.padFlight;
        const pace = step.get(c.slot) ?? 0;
        left.set(c.slot, thrown ? null : c.bot.dodge ? 'run' : Math.abs(pace - 0.7) < 0.08 && c.bot.state !== 'retreat' ? 'sidestep' : null);
      }
      grounded.set(c.slot, g);
    }
  }
  return out;
}

it('bots on Void Yard don\'t run or sidestep off its edge', () => {
  const all = [3, 4, 6].map((seed) => falls(seed, 5));
  const sum = (k: 'runs' | 'run' | 'sidestep') => all.reduce((n, r) => n + r[k], 0);
  // They still run from their own grenades.
  expect(sum('runs')).toBeGreaterThan(20);
  expect({ run: sum('run'), sidestep: sum('sidestep') }).toEqual({ run: 0, sidestep: 0 });
}, 300000);
