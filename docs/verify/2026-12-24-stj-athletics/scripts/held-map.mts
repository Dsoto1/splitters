// held-map.mts <checkout> <map.json> <out.json> <seed> <starts: rooms or own> [mode core.deathmatch] [bots 24] [minutes 3]: how much of the bots' time goes on two things?
//   leaf: a bot stands off the bots' floor, and the floor nearest to it lies behind an open door's leaf (its route begins on the other side, so it runs at the door)
//   down: a bot stands off the bots' floor, and its way back leads straight down, through the floor it stands on
// `rooms` moves the starts into Brennock's classrooms and halls exactly as rooms-match.mts does, so the same seed gives the same match. Nothing is changed in the bots; this only watches.
// An episode runs from the first moment until the bot stands on the bots' floor again (within 0.3 m) or dies; gaps under half a second count as one.
import { readFileSync, writeFileSync } from 'node:fs';
const [tree, file, out, seed = '1', from = 'own', mode = 'core.deathmatch', bots = '24', minutes = '3'] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const text = readFileSync(file!, 'utf8'), raw = JSON.parse(text), map = S.loadMap(text).map, HZ = S.TICK_RATE;
if (from === 'rooms') { const rooms: number[][] = [], halls: number[][] = [];
  for (const p of raw.setPieces) { if (!/classroom_(entry_)?bay$/.test(p.piece)) continue; const k = p.rotation ? -1 : 1;
    for (const north of p.piece.endsWith('entry_bay') ? [true] : [false, true]) rooms.push([p.x * 8 + 2.9 * k, p.z * 4 + 0.05, p.y * 8 + (north ? 9.4 : -1.4) * k]); halls.push([p.x * 8, p.z * 4 + 0.05, p.y * 8 + 4 * k]); }
  const starts = [...rooms, ...halls]; map.entities.filter((e: any) => e.kind === 'spawn').forEach((e: any, i: number) => (e.position = [...starts[i % starts.length]!])); }
const match = new M.Match(map, { ...S.rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, Number(seed), { propMeshes: readPropMesh }), dealer = new S.ProfileDealer(), nav = match.nav, ph = match.physics;
for (let i = 0; i < Number(bots); i++) match.addBot(`bot${i}`, dealer.deal(mode === 'core.deathmatch' ? null : match.nextBotTeam()), S.BOT_DIFFICULTIES.normal, true);
const crew: any[] = match.combatants().filter((c: any) => c.bot), sizeOf = (c: any) => (c.size < 0.9 ? 'small' : c.size > 1.09 ? 'large' : 'standard');
const leaf = map.entities.filter((e: any) => e.kind === 'prop' && /^kit\.door\..*open/.test(e.model)), ids = new Set(leaf.map((e: any) => e.id));
const boxes = [...S.propBoxes(map), ...S.propBoxes(map, true)].filter((b: any) => ids.has(b.sourceId)).map((b: any) => ({ id: b.sourceId, ...S.boxBounds(b) })).filter((b: any) => b.max[1] - b.min[1] > 1.5);
const through = (B: any, a: any, b: any) => { let t0 = 0, t1 = 1; for (const i of [0, 2] as const) { const p = i ? a.z : a.x, d = (i ? b.z : b.x) - p; if (Math.abs(d) < 1e-9) { if (p < B.min[i] || p > B.max[i]) return false; continue; } const u = (B.min[i] - p) / d, v = (B.max[i] - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t0 <= t1; };
const blocked = (a: any, b: any) => { const top = Math.max(a.y, b.y); return [0.5, 1.2].some((h) => !ph.lineOfSight({ x: a.x, y: top + h, z: a.z }, { x: b.x, y: top + h, z: b.z })); };
const res: any = { name: process.env.NAME ?? tree!.split('/').pop(), seed: Number(seed), starts: from, mode, alive: { small: 0, standard: 0, large: 0 }, held: 0, episodes: [] as any[] }, open = new Map<any, any>(), went = new Map<any, any[]>();
for (const c of crew) { const b = c.bot, check = b.checkStuck.bind(b); went.set(c, []); // held: the bots' own stuck check fired and the body walked under 0.6 m in that second
  b.checkStuck = (view: any, moving: boolean) => { const n = b.stuckCount, r = check(view, moving); if (b.stuckCount > n && went.get(c)!.reduce((p: number, q: any) => p + q, 0) < 0.6) { res.held++; const e = open.get(c); if (e) e.held++; } return r; }; }
const STEP = 6, close = (c: any, t: number, how: string) => { const e = open.get(c); if (!e) return; open.delete(c); e.how = how; e.s = +((t - e.t) / HZ).toFixed(2); e.in = +(e.in / HZ).toFixed(2); delete e.last; if (e.s >= 1) res.episodes.push({ ...e, t: +(e.t / HZ).toFixed(1) }); };
for (let t = 0; t < Number(minutes) * 60 * HZ; t++) { match.step();
  for (const c of crew) { const g: any = went.get(c)!, p = c.move.pos; if (!c.alive) { close(c, t, 'killed'); g.length = 0; g.pos = null; continue; } if (g.pos) g.push(Math.hypot(p.x - g.pos.x, p.z - g.pos.z)); if (g.length > HZ) g.shift(); g.pos = { ...p }; const e0 = open.get(c); if (e0 && c.move.velY > 1 && !(g.vy > 1)) e0.hops++; g.vy = c.move.velY;
    if (t % STEP) continue; res.alive[sizeOf(c)] += STEP / HZ;
    const near = nav.nearestPoly(p), off = near ? Math.hypot(near.point.x - p.x, near.point.z - p.z) : 9; let kind = '', at = '';
    if (off > 0.3) { if (near && Math.abs(near.point.y - p.y) < 1.5) { const B = boxes.find((q: any) => Math.abs(q.min[1] - p.y) < 1.2 && p.x > q.min[0] - 1.3 && p.x < q.max[0] + 1.3 && p.z > q.min[2] - 1.3 && p.z < q.max[2] + 1.3 && through(q, p, near.point)); if (B && blocked(p, near.point)) { kind = 'leaf'; at = B.id; } }
      const w = c.bot.path ?? [], q = w[w.length - 1]; if (w.length === 2 && q && c.move.grounded && q.y < p.y - 2 && Math.hypot(q.x - p.x, q.z - p.z) < 1.5 && !ph.lineOfSight({ x: q.x, y: p.y + 0.5, z: q.z }, { x: q.x, y: q.y + 0.5, z: q.z })) { kind = 'down'; at = `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`; } }
    let e = open.get(c); if (kind && (!e || e.kind !== kind) && !(e && kind === 'leaf')) { if (e) close(c, t, 'other'); open.set(c, (e = { kind, at, size: sizeOf(c), bot: c.name, t, in: 0, held: 0, hops: 0, doing: {}, pos: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], last: t })); }
    if (e) { if (kind === e.kind) { e.in += STEP; e.last = t; } const d = `${c.bot.doing}`; e.doing[d] = +((e.doing[d] ?? 0) + STEP / HZ).toFixed(1); if (off < 0.3 && c.move.grounded && t - e.last > 0) close(c, t, 'free'); } } }
for (const c of [...open.keys()]) close(c, Number(minutes) * 60 * HZ, 'end of the match');
writeFileSync(out!, JSON.stringify(res)); const sum = (k: string) => res.episodes.filter((e: any) => e.kind === k), tot = res.alive.small + res.alive.standard + res.alive.large;
console.log(`${res.name} ${from} ${mode} seed ${seed}: ${(tot / 60).toFixed(0)} bot-minutes, held ${res.held} s; ${['leaf', 'down'].map((k) => `${k}: ${sum(k).length} times, ${sum(k).reduce((n: number, e: any) => n + e.s, 0).toFixed(0)} s, longest ${Math.max(0, ...sum(k).map((e: any) => e.s)).toFixed(0)} s`).join('; ')}`);
process.exit(0);
