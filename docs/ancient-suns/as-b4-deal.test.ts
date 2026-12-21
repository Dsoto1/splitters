import { beforeAll, it } from 'vitest';
import { readFileSync, appendFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
const OUT = '/tmp/claude-0/s/944716166288/scratchpad/asb4/deal.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
it('deal', () => {
  for (const id of ['qasr_medina', 'sunken_kingdom', 'sunstone_crag']) for (const how of ['per side (ProfileDealer)']) {
    const rows: string[] = [];
    let e = 0, t = 0;
    for (const seed of [1, 2, 3]) {
      const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
      if (!r.ok) throw new Error(id);
      const rules = { ...rulesForMode(r.map, 'core.koth'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules;
      const m = new Match(r.map, rules, seed);
      const total = rules.teamSizes!.reduce((a, b) => a + b, 0);
      const dealer = new ProfileDealer();
      const sides = (m as any).teams.map((x: { id: string }) => x.id) as string[]; // eslint-disable-line @typescript-eslint/no-explicit-any
      for (let i = 0; i < total; i++) {
        const side = sides[i % sides.length]!;
        const prof = how.startsWith('i') ? CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]! : dealer.deal(side);
        m.addBot(`bot${i}`, prof, BOT_DIFFICULTIES.normal, true, { team: side });
      }
      for (let k = 0; k < 180 * TICK_RATE; k++) m.step();
      const held = (m.mode as any).held as Map<string, number>; const kills = (f: string) => Math.round((held.get(f) ?? 0) / TICK_RATE); // eslint-disable-line @typescript-eslint/no-explicit-any
      const ke = kills(sides[0]!), kt = kills(sides[1]!);
      e += ke; t += kt; rows.push(`${ke}–${kt}`);
    }
    log(`| ${id} KOTH 180 s, seeds 1-3 | profiles ${how} | hill seconds held ${rows.join(', ')} (${'embers'}–tide) | total ${e}–${t} |`);
  }
}, 1800000);
