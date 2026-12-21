/**
 * RECUR-TEAMS-a study (2026-12-21; prototype, nothing ships): what 1–3 extra team identities would do to Random teams
 * at 6, 7 and 8 teams in each Colour vision setting. The real frontend/randomTeam.ts runs against the owner's 20 with
 * the candidates appended (the shared list mocked here; no shipped file changes), with the RECUR-TEAMS tests' seeds
 * (mulberry32, seed × 97 + teams, seeds 1..400).
 * Per option, setting and size:
 * - close draws: Random teams draws the setup screen would warn about (a pair under the bar, or two of a close group);
 * - stuck cards: cards left with no clean identity for their own Random (it falls back to the furthest one), and the
 *   draws with at least one; plus the clean choices a card has on average, and the rerolls that came out close;
 * - time: each randomTeams call, median and p95 (ms, this machine).
 * Writes tools/proto/out/team-colours-metrics.json and prints a markdown table.
 * Run: VITEST_MAX_WORKERS=1 pnpm exec vitest run -c tools/proto/vitest.proto.config.ts
 * PROTO_SEEDS=60 for a quick pass; PROTO_SETS='{"x":[["Name","TAG","#rrggbb"]]}' to try other candidates.
 */
import { it, vi } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { TeamIdentity } from '@tiletrigger/shared';

const LIST = vi.hoisted(() => [] as TeamIdentity[]);
vi.mock('@tiletrigger/shared', async (orig) => {
  const m = await orig<typeof import('@tiletrigger/shared')>();
  LIST.push(...m.TEAM_IDENTITIES);
  return { ...m, TEAM_IDENTITIES: LIST };
});

const { inCloseGroup } = await import('@tiletrigger/shared');
const { randomChoices, randomTeam, randomTeams } = await import('../../packages/client/src/frontend/randomTeam.ts');
const { colourClashes } = await import('../../packages/client/src/frontend/teamColourPick.ts');
type Vision = 'default' | 'redgreen' | 'tritan';

/** The candidates (tools/proto/teamColourCliques.mjs, greedy): option A is the first, B the first two, C all three. */
export const CANDIDATES: [string, string, string][] = [
  ['Grove', 'GRV', '#00a569'],
  ['Coral', 'CRL', '#ffa5b4'],
  ['Nova', 'NVA', '#d200a5'],
];
const SETS: Record<string, [string, string, string][]> = process.env.PROTO_SETS
  ? JSON.parse(process.env.PROTO_SETS)
  : { current: [], A: CANDIDATES.slice(0, 1), B: CANDIDATES.slice(0, 2), C: CANDIDATES };
const SEEDS = Number(process.env.PROTO_SEEDS ?? 400);

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const warned = (ids: readonly string[], colors: readonly string[], v: Vision) =>
  colourClashes(colors, v).length > 0 || ids.some((a, i) => ids.some((b, j) => j > i && inCloseGroup(a, b)));
const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))]!;

it('RECUR-TEAMS-a: Random teams with extra identities', () => {
  const base = LIST.slice(0, 20);
  const rows: Record<string, unknown>[] = [];
  for (const [name, extra] of Object.entries(SETS)) {
    LIST.length = 0;
    LIST.push(...base, ...extra.map(([n, tag, c]) => ({ id: n.toLowerCase(), name: n, tag, color: c.toLowerCase() })));
    for (const v of ['default', 'redgreen', 'tritan'] as Vision[])
      for (const n of [6, 7, 8]) {
        let closeDraws = 0, stuckCards = 0, stuckDraws = 0, choices = 0, closeRerolls = 0;
        const ms: number[] = [];
        for (let seed = 1; seed <= SEEDS; seed++) {
          const rng = seeded(seed * 97 + n);
          const t0 = performance.now();
          const ts = randomTeams(n, v, rng);
          ms.push(performance.now() - t0);
          const now = { colors: ts.map((t) => t.color), emblems: ts.map((t) => t.id) };
          if (warned(now.emblems, now.colors, v)) closeDraws++;
          let stuck = 0;
          for (let i = 0; i < n; i++) {
            const ok = randomChoices(now, i, v).length;
            choices += ok;
            if (!ok) stuck++;
            const t = randomTeam(now, i, v, rng);
            if (warned(now.emblems.map((id, j) => (j === i ? t.id : id)), now.colors.map((c, j) => (j === i ? t.color : c)), v)) closeRerolls++;
          }
          stuckCards += stuck;
          if (stuck) stuckDraws++;
        }
        const cards = SEEDS * n;
        rows.push({ option: name, size: LIST.length, vision: v, teams: n, seeds: SEEDS, closeDraws, stuckCards, cards, stuckDraws, meanChoices: +(choices / cards).toFixed(2), closeRerolls, medianMs: +pct(ms, 0.5).toFixed(2), p95Ms: +pct(ms, 0.95).toFixed(2) });
      }
  }
  mkdirSync('tools/proto/out', { recursive: true });
  writeFileSync('tools/proto/out/team-colours-metrics.json', JSON.stringify({ when: new Date().toISOString(), candidates: SETS, rows }, null, 1) + '\n');
  const f = (a: number, b: number) => `${a} (${((100 * a) / b).toFixed(1)}%)`;
  const lines = ['| option | vision | teams | close draws | stuck cards | draws with a stuck card | mean clean choices | close rerolls | median ms | p95 ms |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of rows as any[]) lines.push(`| ${r.option} (${r.size}) | ${r.vision} | ${r.teams} | ${f(r.closeDraws, r.seeds)} | ${f(r.stuckCards, r.cards)} | ${f(r.stuckDraws, r.seeds)} | ${r.meanChoices} | ${f(r.closeRerolls, r.cards)} | ${r.medianMs} | ${r.p95Ms} |`);
  writeFileSync('tools/proto/out/team-colours-metrics.md', lines.join('\n') + '\n');
  console.log(lines.join('\n'));
});
