import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, LIQUID_SPECS, ProfileDealer, initPhysics, liquidAt, loadMap, mapLiquids, normalizeSetup, playableModes, rulesFromSetup } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Cinder Foundry's catwalks cross a lava floor. Of 1,320 deaths in six 5-minute TDMs with 32 bots 246 were bots that went
// into it with nobody's shot: strafing, closing in, or cutting a corner in a fight. The guard against stepping off an
// edge took the lava's bed for floor to land on.
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** How often a bot of `seed`'s match got its feet into lava in a fight's own step (a strafe, closing in, its way on), and how many deaths there were. */
function burns(seed: number, minutes: number): { stepped: number; deaths: number } {
  const map = loadMap(readFileSync(new URL('../../../maps/cinder_foundry.json', import.meta.url), 'utf8'));
  if (!map.ok) throw new Error('Cinder Foundry does not load');
  const setup = normalizeSetup({ map: 'cinder_foundry', mode: 'core.tdm', bots: 15, scoreAuto: true, timeAuto: true }, playableModes(map.map))!;
  const { rules, fill } = rulesFromSetup(setup, map.map);
  const match = new Match(map.map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, seed);
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const liquids = mapLiquids(map.map.entities);
  const inLava = (p: Any) => {
    const l = liquidAt(liquids, { x: p.x, y: p.y + 0.1, z: p.z });
    return !!l && LIQUID_SPECS[l.liquid].dps >= 30;
  };
  const out = { stepped: 0, deaths: 0 };
  // Whether each bot's last tick on sound ground was a fight's own step: not thrown, not a jump of its route, not a floor going.
  const own = new Map<number, boolean>();
  for (let t = 0; t < 60 * 60 * minutes; t++) {
    for (const e of match.step()) if (e.e === 'kill') out.deaths++;
    for (const c of m.combatants()) {
      if (!c.alive || !c.bot) own.delete(c.slot);
      else if (inLava(c.move.pos)) {
        if (own.get(c.slot)) out.stepped++;
        own.delete(c.slot);
      } else if (c.move.grounded) {
        const b = c.bot;
        own.set(c.slot, b.doing === 'fight' && !b.link && !b.escape && !b.padFlight && Math.hypot(c.move.vx ?? 0, c.move.vz ?? 0) < 1);
      }
    }
  }
  match.destroy();
  return out;
}

it('bots on Cinder Foundry fight without stepping into the lava', () => {
  const all = [1, 2, 3].map((seed) => burns(seed, 5));
  const sum = (k: 'stepped' | 'deaths') => all.reduce((n, r) => n + r[k], 0);
  expect(sum('deaths')).toBeGreaterThan(100);
  // (30 without the guard.)
  expect(sum('stepped')).toBeLessThanOrEqual(12);
}, 300_000);
