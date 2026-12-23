import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, ProfileDealer, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Sky Islands' bridges are crumbling slabs (gone 0.9 s after a foot is on them). Bots step off one they stand on
// (wip/fix-bot-give-way), yet on main b841b5e3c 35 of 146 falls in four 8-minute TDMs were still a slab going under a
// bot (within 0.1 s), 29 of them in its step-off: held still by the hole-ahead check (the step off a slab that's going
// pointing at a hole), crouched in a fight (about 2.4 m/s), or starting the step off only after its crossing time, too
// late to clear the slab (docs/BOTS.md, "Off a slab in time"). The first two minutes of seed 2 had 6 such falls.
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

it('bots in a TDM on Sky Islands get off a bridge\'s slab before it goes under them', () => {
  const map = loadMap(readFileSync(new URL('../../../maps/sky_islands.json', import.meta.url), 'utf8'));
  if (!map.ok) throw new Error('Sky Islands does not load');
  const setup = normalizeSetup({ map: 'sky_islands', mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map.map))!;
  const { rules, fill } = rulesFromSetup(setup, map.map);
  const match = new Match(map.map, rules, 2);
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const floors = [...m.scenario.destructibles.values()].filter((d: Any) => d.block && (d.block.e.behaviour === 'crumble' || d.block.e.behaviour === 'trapdoor'));
  const goneAt = new Map<Any, number>();
  // Leaving the ground over a floor that went a tenth of a second ago or less: it went under the bot.
  const wentUnder = (p: Any) => floors.some((d: Any) => { const b = d.b.box; return !d.alive && m.tick - (goneAt.get(d) ?? -1e9) <= 6 && Math.abs(p.x - b.center.x) < b.half.x + 0.6 && Math.abs(p.z - b.center.z) < b.half.z + 0.6 && Math.abs(p.y - (b.center.y + b.half.y)) < 0.8; });
  const grounded = new Map<number, boolean>();
  const tookOff = new Map<number, boolean>();
  let under = 0;
  const fallKill = m.fallKill.bind(m);
  m.fallKill = (c: Any) => {
    if (tookOff.get(c.slot)) under++;
    fallKill(c);
  };
  for (let t = 0; t < 60 * 120; t++) {
    match.step();
    for (const d of floors) if (!d.alive && !goneAt.has(d)) goneAt.set(d, m.tick);
    for (const d of floors) if (d.alive) goneAt.delete(d);
    for (const c of m.combatants()) {
      if (!c.bot || !c.alive) {
        grounded.set(c.slot, true);
        tookOff.set(c.slot, false);
        continue;
      }
      const g = !!c.move.grounded;
      if (grounded.get(c.slot) !== false && !g) tookOff.set(c.slot, wentUnder(c.move.pos));
      grounded.set(c.slot, g);
    }
  }
  expect(under).toBeLessThanOrEqual(2);
}, 300000);
