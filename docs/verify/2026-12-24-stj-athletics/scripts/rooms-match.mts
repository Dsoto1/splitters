// rooms-match.mts <checkout> <map.json> <seed> <out.json> [bots 24] [minutes 3]: a bots' match in and round Brennock, and what happens in its classrooms.
//   node --experimental-transform-types --no-warnings rooms-match.mts table <out.json …>: the sums, one column a checkout
// The pieces are the checkout's own, so the same map and seeds in two checkouts compare two states of a piece. Only the map's starts are moved, in memory: one in the back of
// every classroom and one in the hall before each bay, so that the bots meet there (as the capacity session's matches.ts, which leaves them on the whole campus).
// Counted for every body (small, standard, large) while it is in a classroom: seconds on the floor, between two rows of desks, before the board and on top of the furniture;
// how often it comes between two rows and before the board; how it got onto the furniture (it jumped, or it was squeezed up: no jump in the last second); and the bots' own
// stuck check (pushing for a second and ending within 0.6 m of where it was), split in two: held (it walked under 0.6 m in that second) and a dodge out and back, which isn't stuck at all.
// The same seed gives the same match again in one checkout, but not the same in two: compare sums, and look at the spread.
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const SIZES = ['small', 'standard', 'large'] as const;
if (args[0] === 'table') {
  const runs = args.slice(1).map((f) => JSON.parse(readFileSync(f, 'utf8')) as any), names = [...new Set(runs.map((r) => r.name))] as string[];
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0), of = (n: string) => runs.filter((r) => r.name === n);
  const row = (what: string, f: (r: any) => number, per?: (r: any) => number, digits = 1) =>
    console.log(`| ${what} | ${names.map((n) => { const one = of(n).map((r) => (per ? f(r) / (per(r) || 1) : f(r))); return `${(per ? sum(of(n).map(f)) / (sum(of(n).map(per)) || 1) : sum(of(n).map(f))).toFixed(digits)} (${Math.min(...one).toFixed(digits)} to ${Math.max(...one).toFixed(digits)})`; }).join(' | ')} |`);
  console.log(`| ${names.map((n) => of(n).length).join(' and ')} matches, sums (least to most of one match) | ${names.join(' | ')} |\n|---|${names.map(() => '---|').join('')}`);
  const all = (r: any, k: string) => sum(SIZES.map((s) => r.by[s][k])), min = (r: any) => all(r, 'room') / 60;
  row('minutes in the classrooms, all bodies', min);
  row('share of a life spent there, %', (r) => 100 * all(r, 'room'), (r) => r.alive);
  for (const [k, w] of [['aisle', 'between two rows'], ['board', 'before the board'], ['top', 'on top of the furniture']]) row(`of that time ${w}, %`, (r) => 100 * all(r, k!), (r) => all(r, 'room'));
  for (const [k, w] of [['aisles', 'came between two rows'], ['boards', 'came before the board'], ['jumped', 'jumped onto the furniture'], ['squeezed', 'was squeezed up onto it'], ['held', 'seconds held, pushing at something'], ['pocket', 'of them behind the open door of a north room'], ['dodged', 'seconds dodging on the spot, which its own check counts as stuck too'], ['loops', 'gave its aim up for being stuck']]) row(`${w}, an hour in the rooms`, (r) => all(r, k!), (r) => min(r) / 60);
  for (const s of SIZES) { row(`${s} body: minutes there`, (r) => r.by[s].room / 60); row(`${s} body: came between two rows, an hour`, (r) => r.by[s].aisles, (r) => r.by[s].room / 3600); row(`${s} body: squeezed up, an hour`, (r) => r.by[s].squeezed, (r) => r.by[s].room / 3600); row(`${s} body: held, an hour`, (r) => r.by[s].held, (r) => r.by[s].room / 3600); }
  row('seconds held outside the classrooms, an hour', (r) => r.heldElse, (r) => (r.alive - all(r, 'room')) / 3600);
  row('killed in a classroom, a match', (r) => r.fell, () => 1);
  row('kills a minute, everywhere', (r) => r.kills, (r) => r.minutes);
  process.exit(0);
}

const [tree, file, seed = '1', out, bots = '24', minutes = '3'] = args as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const raw = JSON.parse(readFileSync(file!, 'utf8')), map = S.loadMap(readFileSync(file!, 'utf8')).map;

// Every classroom in its own coordinates: x from the board (−3.94) to the back, z from the windows (−3.5) to the hall's wall (2.5), the north room turned over onto the south one.
type Room = { id: string; cx: number; cz: number; y: number; s: number; north: boolean; rows: { x0: number; x1: number; z0: number; z1: number }[] };
const rooms: Room[] = [], halls: number[][] = [];
for (const p of raw.setPieces) {
  if (!/classroom_(entry_)?bay$/.test(p.piece)) continue;
  if (p.rotation % 2 || p.mirror) throw new Error(`${p.id}: a quarter turn or a mirrored bay, which this script doesn't know`);
  for (const north of p.piece.endsWith('entry_bay') ? [true] : [false, true]) rooms.push({ id: `${p.id}${north ? ' north' : ' south'}`, cx: p.x * 8, cz: p.y * 8, y: p.z * 4, s: p.rotation ? -1 : 1, north, rows: [] });
  halls.push([p.x * 8, p.z * 4 + 0.05, p.y * 8 + (p.rotation ? -4 : 4)]);
}
const local = (r: Room, x: number, z: number) => { const lz = (z - r.cz) * r.s; return { x: (x - r.cx) * r.s, z: r.north ? 8 - lz : lz }; };
const world = (r: Room, x: number, z: number) => [r.cx + x * r.s, r.y + 0.05, r.cz + (r.north ? 8 - z : z) * r.s];
const roomAt = (p: any) => { for (const r of rooms) { const y = p.y - r.y; if (y < -0.3 || y > 3) continue; const q = local(r, p.x, p.z); if (Math.abs(q.x) < 3.94 && q.z > -3.5 && q.z < 2.5) return { r, x: q.x, z: q.z, y }; } return null; };
// The rows of desks, from what is solid there.
const desks = new Set(map.entities.filter((e: any) => e.kind === 'prop' && /school_desks|school\.table/.test(e.model)).map((e: any) => e.id)), rowOf = new Map<string, any>();
for (const b of [...S.propBoxes(map), ...S.propBoxes(map, true)]) { if (!desks.has(b.sourceId)) continue; const B = S.boxBounds(b), at = roomAt({ x: (B.min[0] + B.max[0]) / 2, y: B.min[1] + 0.1, z: (B.min[2] + B.max[2]) / 2 }); if (!at) continue;
  const [p, q] = [local(at.r, B.min[0], B.min[2]), local(at.r, B.max[0], B.max[2])], k = b.sourceId; let w = rowOf.get(k); if (!w) { rowOf.set(k, (w = { x0: 9, x1: -9, z0: 9, z1: -9 })); at.r.rows.push(w); }
  w.x0 = Math.min(w.x0, p.x, q.x); w.x1 = Math.max(w.x1, p.x, q.x); w.z0 = Math.min(w.z0, p.z, q.z); w.z1 = Math.max(w.z1, p.z, q.z); }
for (const r of rooms) r.rows.sort((a, b) => a.x0 - b.x0);
const zone = (a: { r: Room; x: number; z: number }) => { const w = a.r.rows; if (!w.length) return ''; if (a.x < w[0]!.x0 && a.z < 0.2) return 'board'; for (let i = 0; i + 1 < w.length; i++) if (a.x > w[i]!.x1 && a.x < w[i + 1]!.x0 && a.z < Math.min(w[i]!.z1, w[i + 1]!.z1)) return 'aisle'; return ''; };

const starts = [...rooms.map((r) => world(r, 2.9, -1.4)), ...halls];
map.entities.filter((e: any) => e.kind === 'spawn').forEach((e: any, i: number) => (e.position = [...starts[i % starts.length]!]));
const rules = { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 };
const match = new M.Match(map, rules, Number(seed), { propMeshes: readPropMesh }), dealer = new S.ProfileDealer();
for (let i = 0; i < Number(bots); i++) match.addBot(`bot${i}`, dealer.deal(null), S.BOT_DIFFICULTIES.normal, true);

const crew: any[] = match.combatants().filter((c: any) => c.bot), HZ = S.TICK_RATE, sizeOf = (c: any) => (c.size < 0.9 ? 'small' : c.size > 1.09 ? 'large' : 'standard');
const by = Object.fromEntries(SIZES.map((s) => [s, { bots: 0, room: 0, aisle: 0, board: 0, top: 0, aisles: 0, boards: 0, jumped: 0, squeezed: 0, held: 0, pocket: 0, dodged: 0, loops: 0 }])) as any;
const res = { name: process.env.NAME ?? tree!.split('/').pop(), map: file!.split('/').pop(), seed: Number(seed), bots: crew.length, minutes: Number(minutes), rooms: rooms.length, rows: rooms.map((r) => r.rows.length), gaps: [...new Set(rooms.flatMap((r) => r.rows.slice(1).map((w, i) => (w.x0 - r.rows[i]!.x1).toFixed(2))))], alive: 0, kills: 0, fell: 0, heldElse: 0, by, spots: [] as (string | number)[][], lifts: [] as string[] };
const went = new Map<any, number[]>(); // what it walked in each tick of the last second
for (const c of crew) { by[sizeOf(c)].bots++; went.set(c, []);
  const b = c.bot, check = b.checkStuck.bind(b);
  b.checkStuck = (view: any, moving: boolean) => { const [n, l] = [b.stuckCount, b.stuckLoops], r = check(view, moving);
    if (b.stuckCount > n) { const a = roomAt(view.self.pos), t = by[sizeOf(c)], held = went.get(c)!.reduce((p, q) => p + q, 0) < 0.6; if (!a) { if (held) res.heldElse++; } else { t[held ? 'held' : 'dodged']++; if (b.stuckLoops > l) t.loops++;
      if (held && a.r.north && a.x > 3.22 && a.z > 0.86) t.pocket++; res.spots.push([sizeOf(c), a.r.id, +a.x.toFixed(2), +a.z.toFixed(2), +a.y.toFixed(2), held ? 'held' : 'dodged']); } } return r; }; }
const was = new Map<any, any>(crew.map((c) => [c, { zone: '', y: 0, hop: -9, alive: c.alive }]));
const kills = () => crew.reduce((n, c) => n + (c.kills ?? 0), 0);
for (let t = 0; t < Number(minutes) * 60 * HZ; t++) {
  match.step();
  for (const c of crew) { const w = was.get(c), p = c.move.pos;
    if (!c.alive) { if (w.alive && roomAt(p)) res.fell++; Object.assign(w, { zone: '', y: 0, hop: -9, alive: false, pos: null }); continue; }
    const g = went.get(c)!; if (w.alive && w.pos) g.push(Math.hypot(p.x - w.pos.x, p.z - w.pos.z)); else g.length = 0; if (g.length > HZ) g.shift(); w.pos = { ...p }; w.alive = true; res.alive += 1 / HZ; if (c.move.velY > 1) w.hop = t;
    const a = roomAt(p); if (!a) { w.zone = ''; w.y = 0; continue; }
    const m = by[sizeOf(c)]; m.room += 1 / HZ;
    const up = a.y > 0.3, z = up ? '' : zone(a);
    if (up && c.move.grounded) m.top += 1 / HZ; else if (z) m[z] += 1 / HZ;
    if (z && z !== w.zone) m[z === 'aisle' ? 'aisles' : 'boards']++; // (a hop over a desk's corner and back counts again)
    if (!up || c.move.grounded) { if (up && !w.up) { const lift = t - w.hop > HZ; m[lift ? 'squeezed' : 'jumped']++; if (lift) res.lifts.push(`${sizeOf(c)} ${a.r.id} (${a.x.toFixed(2)}, ${a.y.toFixed(2)}, ${a.z.toFixed(2)})`); } w.up = up; }
    if (!up) w.zone = z; w.y = a.y; }
}
res.kills = kills();
writeFileSync(out!, JSON.stringify(res, null, 1));
const tot = (k: string) => SIZES.reduce((n, s) => n + by[s][k], 0);
console.log(`${res.name}, seed ${seed}: ${crew.length} bots (${SIZES.map((s) => `${by[s].bots} ${s}`).join(', ')}), rows ${res.gaps.join(' and ')} m apart; ${(tot('room') / 60).toFixed(1)} minutes in the classrooms of ${(res.alive / 60).toFixed(1)}; between rows ${tot('aisles')} times, ${tot('aisle').toFixed(0)} s; before the board ${tot('boards')}, ${tot('board').toFixed(0)} s; on the furniture ${tot('top').toFixed(0)} s, jumped ${tot('jumped')}, squeezed up ${tot('squeezed')}; held ${tot('held')} s (${tot('pocket')} behind a north room's door), dodged on the spot ${tot('dodged')}; held elsewhere ${res.heldElse}; kills ${res.kills}, ${res.fell} fell in a classroom`);
process.exit(0);
