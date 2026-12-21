/**
 * How long the hub takes to answer a match, and how many it can take in a burst, with the profile store of a given
 * size (docs/SAVE_INTEGRITY.md, "SV09: measured"). `pnpm --filter @tiletrigger/server profile-writes [accounts...]`.
 * Each account is real-shaped: a career of 40 matches (history, modes, guns), Story progress, guests, 100 receipts.
 * Reports per store size: the answer's latency (p50, p95) for matches one after another, and a burst of 200 matches
 * at once (answers per second, file writes). With a store that confirms only after writing (`committed`), the answer
 * waits for the write; without (before SV09), it doesn't, and the write follows within 2 s.
 */
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { MatchSummary } from '@tiletrigger/shared';
import { ProfileStore } from '../profiles.ts';

const win = (i: number): MatchSummary & { id: string } => ({ mode: 'core.tdm', result: i % 2 ? 'win' : 'loss', kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 10, 'core.smg': 5 }, weaponRounds: { 'core.rifle': [40, 20], 'core.smg': [20, 8] }, points: 150, map: `Map ${i % 7}`, id: `bench-${i}-${Math.random().toString(36).slice(2, 10)}` });

function seed(dir: string, accounts: number): number {
  const one = new ProfileStore(dir);
  one.update('seed', { username: 'Seed_1', region: 'na-east', campaign: { maps: ['jade_empire/jungle_steps'], sectors: [], convergences: [], characters: ['core.chimp_aztec'] }, guests: [{ id: 'g1', name: 'Kim', look: 'meshy_abe' }] });
  for (let i = 0; i < 40; i++) one.takeMatch('seed', win(i));
  one.flush();
  const shape = (JSON.parse(readFileSync(join(dir, 'profiles.json'), 'utf8')) as Record<string, Record<string, unknown>>).seed!;
  shape.receipts = Array.from({ length: 100 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
  const all: Record<string, unknown> = {};
  for (let i = 0; i < accounts; i++) all[`acct-${i}`] = { ...shape, username: `Player_${i}` };
  writeFileSync(join(dir, 'profiles.json'), JSON.stringify(all));
  return statSync(join(dir, 'profiles.json')).size;
}

const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor((xs.length * p) / 100))]!;

async function run(accounts: number): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'tt-bench-'));
  try {
    const bytes = seed(dir, accounts);
    const store = new ProfileStore(dir);
    const committed = (store as unknown as { committed?: () => Promise<void> }).committed?.bind(store);
    let writes = 0;
    const write = (store as unknown as { write: () => void }).write.bind(store);
    (store as unknown as { write: () => void }).write = () => (writes++, write());
    const answer = async (sub: string, i: number) => {
      store.takeMatch(sub, win(i));
      if (committed) await committed();
    };
    // One after another (a quiet evening): each answer's time.
    const lat: number[] = [];
    for (let i = 0; i < 60; i++) {
      const t = performance.now();
      await answer(`acct-${i % accounts}`, i);
      lat.push(performance.now() - t);
    }
    store.flush();
    // A burst: 200 matches arriving at once from different accounts.
    writes = 0;
    const t = performance.now();
    await Promise.all(Array.from({ length: 200 }, (_, i) => answer(`acct-${(i * 7) % accounts}`, 1000 + i)));
    const burst = performance.now() - t;
    const burstWrites = writes;
    const ft = performance.now();
    store.flush();
    const flushMs = performance.now() - ft;
    console.log(
      JSON.stringify({ accounts, fileMB: +(bytes / 1e6).toFixed(2), mode: committed ? 'write before answering' : 'answer, write within 2 s', p50ms: +pct(lat, 50).toFixed(2), p95ms: +pct(lat, 95).toFixed(2), burst200ms: +burst.toFixed(1), answersPerSec: Math.round(200 / (burst / 1000)), burstFileWrites: burstWrites + (committed ? 0 : 1), oneWriteMs: +flushMs.toFixed(1) }),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const sizes = process.argv.slice(2).map(Number).filter((n) => n > 0);
for (const n of sizes.length ? sizes : [100, 1000, 10000]) await run(n);
