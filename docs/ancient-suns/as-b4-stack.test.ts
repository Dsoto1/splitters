import { beforeAll, it } from 'vitest';
import { readFileSync, appendFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
const OUT = '/tmp/claude-0/s/944716166288/scratchpad/asb4/stack.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
it('stacked spawns', () => {
  for (const id of ['qasr_medina', 'sunken_kingdom', 'sunstone_crag']) for (const mode of ['core.tdm', 'core.ctf'] as const) {
    let spawns = 0, stacked = 0, stackedSameTick = 0;
    for (const seed of [1, 2]) {
      const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
      if (!r.ok) throw new Error(id);
      const rules = { ...rulesForMode(r.map, mode), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules;
      const m = new Match(r.map, rules, seed);
      const total = rules.teamSizes!.reduce((a, b) => a + b, 0);
      for (let i = 0; i < total; i++) m.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
      const was = new Map<number, boolean>();
      for (let t = 0; t < 180 * TICK_RATE; t++) {
        m.step();
        const cs = m.combatants();
        const fresh = cs.filter((c) => c.alive && was.get(c.slot) === false);
        for (const c of fresh) {
          spawns++;
          const on = cs.filter((o) => o !== c && o.alive && o.faction === c.faction && Math.hypot(o.move.pos.x - c.move.pos.x, o.move.pos.z - c.move.pos.z) < 0.5 && Math.abs(o.move.pos.y - c.move.pos.y) < 1);
          if (on.length) { stacked++; if (on.some((o) => fresh.includes(o))) stackedSameTick++; }
        }
        for (const c of cs) was.set(c.slot, c.alive);
      }
    }
    log(`| ${id} | ${mode} | respawns ${spawns} | on a living teammate (under 0.5 m) ${stacked} (${((stacked / Math.max(1, spawns)) * 100).toFixed(1)} %), of them both spawning that tick ${stackedSameTick} |`);
  }
}, 1800000);
