import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, ProfileDealer, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Sky Islands' bridges are crumbling slabs (gone 0.9 s after a foot is on them, back after 6 s). With bots no longer
// standing on a slab as it goes (wip/fix-bot-give-way), 121 of the 278 falls left in four 8-minute TDMs were onto
// ground already gone, most of them in a fight (59) or backing off (38) at a bridge's end: their routes keep off it,
// but a fight's steps don't follow a route. Now no step (a fight's, backing off, a nudge) goes into a hole where such a
// floor was: the first two minutes of seed 1 had 10 such falls.
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

it('bots in a TDM on Sky Islands don\'t walk off into a bridge\'s gap where its slabs have gone', () => {
  const map = loadMap(readFileSync(new URL('../../../maps/sky_islands.json', import.meta.url), 'utf8'));
  if (!map.ok) throw new Error('Sky Islands does not load');
  const setup = normalizeSetup({ map: 'sky_islands', mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map.map))!;
  const { rules, fill } = rulesFromSetup(setup, map.map);
  const match = new Match(map.map, rules, 1);
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const floors = [...m.scenario.destructibles.values()].filter((d: Any) => d.block && (d.block.e.behaviour === 'crumble' || d.block.e.behaviour === 'trapdoor'));
  const goneAt = new Map<Any, number>();
  // A step off the ground over a floor gone a tenth of a second or more (not one giving way under it).
  const overHole = (p: Any) => floors.some((d: Any) => { const b = d.b.box; return !d.alive && m.tick - (goneAt.get(d) ?? -1e9) > 6 && Math.abs(p.x - b.center.x) < b.half.x + 0.4 && Math.abs(p.z - b.center.z) < b.half.z + 0.4 && Math.abs(p.y - (b.center.y + b.half.y)) < 0.6; });
  const grounded = new Map<number, boolean>();
  const tookOff = new Map<number, boolean>();
  let intoHoles = 0;
  const fallKill = m.fallKill.bind(m);
  m.fallKill = (c: Any) => {
    if (tookOff.get(c.slot)) intoHoles++;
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
      if (grounded.get(c.slot) !== false && !g) tookOff.set(c.slot, overHole(c.move.pos));
      grounded.set(c.slot, g);
    }
  }
  expect(intoHoles).toBeLessThanOrEqual(3);
}, 300000);
