import { beforeAll, it } from 'vitest';
import { readFileSync, appendFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MatchRules } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUT = '/tmp/claude-0/s/944716166288/scratchpad/asb4/pair.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const P = (c: Combatant) => `(${c.move.pos.x.toFixed(2)}, ${c.move.pos.y.toFixed(2)}, ${c.move.pos.z.toFixed(2)}) alive ${c.alive} grounded ${c.move.grounded}`;
it('pair', () => {
  for (const variant of ['two takeOverBot same tick, same party', 'two takeOverBot same tick, no party', 'two addHuman same tick']) {
    const r = loadMap(readFileSync(new URL('../../../maps/qasr_medina.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('x');
    const m = new Match(r.map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [12, 12], scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules, 1);
    const n = variant.includes('addHuman') ? 22 : 24;
    for (let i = 0; i < n; i++) m.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
    for (let t = 0; t < 45 * TICK_RATE; t++) m.step();
    let same = 0, tot = 0;
    const gaps: string[] = [];
    for (let k = 0; k < 12; k++) {
      for (let t = 0; t < 5 * TICK_RATE; t++) m.step();
      const party = variant.includes('no party') ? undefined : `p${k}`;
      const a = variant.includes('addHuman') ? m.addHuman(`a${k}`, undefined, 'embers' as Any)! : m.takeOverBot(`a${k}`, undefined, party)!;
      const b = variant.includes('addHuman') ? m.addHuman(`b${k}`, undefined, 'embers' as Any)! : m.takeOverBot(`b${k}`, undefined, party)!;
      if (k === 0) log(`${variant}: right after joining, a ${P(a)}, b ${P(b)}, teams ${a.faction}/${b.faction}`);
      m.step();
      const g = Math.hypot(a.move.pos.x - b.move.pos.x, a.move.pos.z - b.move.pos.z);
      if (k === 0) log(`  after a step, a ${P(a)}, b ${P(b)}`);
      if (a.faction === b.faction) { tot++; if (g < 0.5) same++; gaps.push(g.toFixed(1)); }
      m.remove(a.slot); m.remove(b.slot);
      for (let i = m.combatants().length; i < n; i++) m.addBot(`r${k}_${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
    }
    log(`| ${variant} | same team ${tot} of 12 | on the same spot (under 0.5 m) ${same} | gaps ${gaps.join(', ')} |`);
  }
}, 900000);
