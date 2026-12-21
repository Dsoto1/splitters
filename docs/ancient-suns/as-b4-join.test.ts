// AS-B4 late joins and split (party) players: where they come in, read only.
import { beforeAll, it } from 'vitest';
import { readFileSync, appendFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUT = process.env.ASB4_OUT ?? '/tmp/asb4-join.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const f = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '-');
const eye = (p: Vec3) => ({ x: p.x, y: p.y + 1.6, z: p.z });
const SIZES: Record<string, number> = { qasr_medina: 12, sunken_kingdom: 16, sunstone_crag: 12 };
const FFA: Record<string, number> = { qasr_medina: 18, sunken_kingdom: 32, sunstone_crag: 14 };

function look(m: Match, c: Combatant) {
  const foes = m.combatants().filter((o) => o !== c && o.alive && (c.faction ? o.faction !== c.faction : true));
  const near = Math.min(...foes.map((o) => Math.hypot(o.move.pos.x - c.move.pos.x, o.move.pos.z - c.move.pos.z)));
  const seen = foes.filter((o) => (m.physics as Any).lineOfSight(eye(o.move.pos), eye(c.move.pos))).length;
  return { near, seen };
}

it('late joins and parties', () => {
  for (const id of Object.keys(SIZES)) {
    for (const mode of ['core.tdm', 'core.deathmatch'] as const) {
      let n = 0, sum = 0, minNear = Infinity, seenAny = 0, died3 = 0, notAlive = 0, partyGap: number[] = [];
      for (const seed of [1, 2]) {
        const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
        if (!r.ok) throw new Error(id);
        const rules = (mode === 'core.tdm'
          ? { ...DEFAULT_RULES['core.tdm'], teamSizes: [SIZES[id]!, SIZES[id]!], scoreLimit: 0, timeLimitSeconds: 0 }
          : { ...DEFAULT_RULES['core.deathmatch'], maxPlayers: FFA[id]!, botCount: FFA[id]!, scoreLimit: 0, timeLimitSeconds: 0 }) as MatchRules;
        const m = new Match(r.map, rules, seed);
        const total = mode === 'core.tdm' ? 2 * SIZES[id]! : FFA[id]!;
        let bn = 0;
        const fill = () => { while (m.combatants().length < total) { m.addBot(`bot${bn}`, CORE_BOT_PROFILES[bn % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true); bn++; } };
        fill();
        let seq = 0;
        const step = (who: Combatant[]) => { for (const c of who) m.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons: 0 }]); m.step(); };
        for (let t = 0; t < 30 * TICK_RATE; t++) step([]);
        if (seed === 1 && mode === 'core.tdm') log(`(${id} ${mode}: ${m.combatants().length} in the match before joins)`);
        for (let k = 0; k < 6; k++) {
          for (let t = 0; t < 15 * TICK_RATE; t++) step([]);
          const party = `p${seed}_${k}`;
          const a = m.takeOverBot(`join${k}a`, undefined, party);
          const b = k % 2 === 0 ? m.takeOverBot(`join${k}b`, undefined, party) : null;
          const who = [a, b].filter(Boolean) as Combatant[];
          step(who);
          for (const c of who) {
            if (!c.alive) { notAlive++; continue; }
            const l = look(m, c);
            n++; sum += l.near; minNear = Math.min(minNear, l.near); if (l.seen) seenAny++;
          }
          if (a && b && a.alive && b.alive) partyGap.push(Math.hypot(a.move.pos.x - b.move.pos.x, a.move.pos.z - b.move.pos.z));
          for (let t = 0; t < 3 * TICK_RATE; t++) step(who);
          for (const c of who) if (!c.alive) died3++;
          // Hand the places back to bots so the match stays full.
          for (const c of who) m.remove(c.slot);
          fill();
        }
      }
      partyGap.sort((x, y) => x - y);
      log(`| ${id} | ${mode} | ${n} joiners placed (${notAlive} not alive on their first tick) | nearest living enemy: mean ${f(sum / Math.max(1, n))} m, closest ${f(minNear)} m | an enemy in sight on arrival: ${seenAny} | killed within 3 s, standing still: ${died3} | two of a party joining together: ${partyGap.map((g) => f(g)).join(', ') || '-'} m apart |`);
    }
  }
}, 1800000);
