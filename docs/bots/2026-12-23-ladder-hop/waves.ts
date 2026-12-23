// Zombies played to the end (or `cap` minutes): when each wave began and was cleared. tsx waves.ts <map> <bots> <cap minutes> <seeds>
import { readFileSync } from 'node:fs';
import { Match, initNavigation } from '../shared/src/match.ts';
import { BOT_DIFFICULTIES, DEFAULT_RULES, ProfileDealer, initPhysics, loadMap } from '../shared/src/index.ts';
import { readPropMesh } from './src/propMeshes.ts';
await initPhysics(); await initNavigation();
const [id, n, cap, seeds] = [process.argv[2]!, Number(process.argv[3]), Number(process.argv[4]), process.argv[5]!.split(',').map(Number)];
const l: any = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8'));
for (const seed of seeds) {
  const m: any = new Match(l.map, { ...(DEFAULT_RULES as any)['core.zombies'] }, seed, { propMeshes: readPropMesh });
  const deal = new ProfileDealer(); for (let i = 0; i < n; i++) m.addBot(`b${i}`, deal.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const z = m.zombies; let taken = 0; const ta = z.host.takeAway.bind(z.host); z.host.takeAway = (x: number) => { taken++; ta(x); };
  const waves: any[] = []; let t = 0, was = 'break', cur: any = null;
  for (; t < cap * 3600; t++) { m.step(); if (z.phase === 'wave' && was === 'break') waves.push((cur = { w: z.wave, from: t, secs: null, taken0: taken })); if (z.phase === 'break' && was === 'wave' && cur) { cur.secs = Math.round((t - cur.from) / 60); cur.back = taken - cur.taken0; } was = z.phase; if (z.over) break; }
  const p = m.combatants().filter((c: any) => c.bot && /^b\d/.test(c.name ?? ''));
  console.log(JSON.stringify({ arm: process.env.ARM, map: id, bots: n, seed, over: z.over, min: +(t / 3600).toFixed(1), wave: z.wave, waves: waves.map((w) => [w.w, w.secs, w.back ?? taken - w.taken0]), last: cur ? Math.round((t - cur.from) / 60) : 0, left: z.left, up: z.alive.size, kills: p.reduce((a: number, c: any) => a + (c.kills ?? 0), 0), at: p.filter((c: any) => c.alive).map((c: any) => [c.move.pos.x, c.move.pos.y, c.move.pos.z].map((v: number) => Math.round(v))) })); m.destroy();
}
process.exit(0);
