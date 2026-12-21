/**
 * BOT-GUNS audit (lane B weapons, 2026-12-21; docs/core-feel/2026-12-21-bot-guns.md), skipped in the normal suite.
 * One Normal bot holds a single weapon (or a pistol and one kind of grenade) on an open yard, a still enemy in front
 * of it at the middle of the range bots fight that weapon at; it prints one row per weapon: shots, magazine use,
 * damage landed, reloads, grenades thrown, time to the first shot and to the first damage. Run:
 *   BOTGUNS=1 pnpm exec vitest run packages/shared/test/botGunsAudit.test.ts --silent=false
 * BOTGUNS_ONLY=core.railgun,frag limits it; BOTGUNS_SECONDS (default 12) and BOTGUNS_SEEDS (default 1,2,3).
 */
import { writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { TICK_RATE, initPhysics } from '../src/index.ts';
import { initNavigation } from '../src/match.ts';
import { trial, type Row } from './botGunsHarness.ts';
import { CORE_WEAPONS } from '../src/sim/weaponTable.ts';
import { THROWABLES } from '../src/content/equipment.generated.ts';

const ON = !!process.env.BOTGUNS;
const ONLY = (process.env.BOTGUNS_ONLY ?? '').split(',').filter(Boolean);
const SECONDS = Number(process.env.BOTGUNS_SECONDS ?? 12);
const SEEDS = (process.env.BOTGUNS_SEEDS ?? '1,2,3').split(',').map(Number);
/** Weapons only a vehicle or a placed turret holds. */
const MOUNTED = new Set(['core.mount_mg', 'core.mount_rockets', 'core.tank_cannon', 'core.speeder_guns', 'core.sentry_gun', 'core.sentry_arc']);
beforeAll(() => (ON ? Promise.all([initPhysics(), initNavigation()]) : undefined));

it.skipIf(!ON)('every weapon in a bot\'s hands', () => {
  const ids = Object.keys(CORE_WEAPONS).filter((id) => !MOUNTED.has(id) && (ONLY.length === 0 || ONLY.includes(id)));
  const throws = (THROWABLES as readonly string[]).filter((k) => ONLY.length === 0 || ONLY.includes(k));
  const rows: Row[] = [];
  for (const id of ids) for (const s of SEEDS) rows.push(trial(id, s, undefined, 'open', SECONDS));
  for (const k of throws) for (const scene of ['open', 'cover', 'shot'] as const) for (const s of SEEDS) rows.push(trial(k, s, k, scene, SECONDS));
  const out = process.env.BOTGUNS_JSON;
  if (out) writeFileSync(out, JSON.stringify(rows, null, 1));
  const f = (n: number | null) => (n === null ? '—' : (n / TICK_RATE).toFixed(2));
  for (const r of rows) console.log([r.id, r.kind, r.scene, r.dist, r.seed, r.shots, r.magUsed, r.reloads, r.hits, Math.round(r.damage), r.thrown, f(r.firstShot), f(r.firstDamage), r.longestHold, `${r.endMag}/${r.endReserve}`].join('\t'));
}, 1_800_000);
