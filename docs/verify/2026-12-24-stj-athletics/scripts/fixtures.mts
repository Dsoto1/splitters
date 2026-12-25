// fixtures.mts <tree> <map.json> <out.json>: does a body of each size get to every toilet, shower, locker and sink of the map, and away again, by the game's own movement?
// 1. Where one stands to use it: straight before it, a hand to a side at most. 2. From there a way outward on a 2.5 cm grid of places where this body has room to stand,
// until 2.6 m away in a straight line. 3. The body walks that way in from outside, and out again, with the game's own movement: "yes" only if both arrive (12 cm).
// "no room": it can't stand before it. "shut in": it could stand there, but no way leads out. The opening is the least clear width across the last 1.6 m before it, 0.35 to 1.95 m over the floor.
import { readFileSync, writeFileSync } from 'node:fs';
const [tree, file, out] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
await S.initPhysics();
const text = readFileSync(file!, 'utf8'), map = S.loadMap(text).map, pieces = new Map(JSON.parse(text).setPieces.map((p: any) => [p.id, p]));
const boxes = [...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)];
const world = new S.PhysicsWorld(boxes, S.mapTerrainMesh(map), S.environmentShapes(map));
const body = world.createPlayerCollider(), ladders = S.mapLadders(map.entities), liquids = S.mapLiquids(map.entities), HZ = S.TICK_RATE, R0 = S.PLAYER.radius, H0 = S.PLAYER.height;
const KINDS: Record<string, string> = { 'prop.hh_toilet': 'toilet', 'kit.cabinet.sink_mirror': 'sink', 'prop.hh_cupboard_sink': 'sink' };
const solids = new Map<string, any[]>(); for (const b of boxes) { const l = solids.get(b.sourceId); if (l) l.push(b); else solids.set(b.sourceId, [b]); }
type Spot = { what: string; id: string; name: string; x: number; y: number; z: number; f: [number, number]; front: number };
const spots: Spot[] = [];
for (const e of map.entities) {
  if (e.kind !== 'prop') continue; const yaw = e.yaw ?? 0, scale = e.scale ?? 1, f: [number, number] = [Math.sin(yaw), Math.cos(yaw)], r = [Math.cos(yaw), -Math.sin(yaw)] as const, [x, y, z] = e.position;
  const at = S.setPiecePartOf(e.id), q: any = at && pieces.get(at.placement), name = q ? `${q.piece.replace('setpiece.', '')}#${at.index}` : 'map';
  if (KINDS[e.model]) { // its front: how far its solids come forward
    let front = 0; for (const b of solids.get(e.id) ?? []) { const c = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2], h = [(b.max[0] - b.min[0]) / 2, (b.max[2] - b.min[2]) / 2], a = b.yaw ?? 0; for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { const px = c[0]! + i * h[0]! * Math.cos(a) + j * h[1]! * Math.sin(a), pz = c[1]! - i * h[0]! * Math.sin(a) + j * h[1]! * Math.cos(a); front = Math.max(front, (px - x) * f[0] + (pz - z) * f[1]); } }
    spots.push({ what: KINDS[e.model]!, id: e.id, name, x, y, z, f, front });
  } else if (e.model === 'kit.sport.fittings' && e.variant === 12) for (const s of [-1, 1]) spots.push({ what: 'shower', id: `${e.id} ${s < 0 ? 'one' : 'two'}`, name, x: x + r[0] * s * 0.4575 * scale, y, z: z + r[1] * s * 0.4575 * scale, f, front: -0.54 * scale });
  else if (e.model === 'kit.sport.fittings' && (e.variant ?? 0) === 0) for (let k = 0; k < 8; k++) spots.push({ what: 'locker', id: `${e.id} ${k}`, name, x: x + r[0] * (k - 3.5) * 0.45 * scale, y, z: z + r[1] * (k - 3.5) * 0.45 * scale, f, front: -0.17 * scale });
}
// the aisles between the pupils' rows of a classroom, to their end at the window: rows of school desks in one copy of a piece, one behind the other
const rows = new Map<string, any[]>(); for (const e of map.entities) if (e.kind === 'prop' && /school_desks/.test(e.model)) { const at = S.setPiecePartOf(e.id); if (!at) continue; const o: any = pieces.get(at.placement), k = `${at.placement} ${Math.round(e.position[2])}`.replace(/ -?\d+$/, (e.position[2] - o.y * 8 > 0 ? ' a' : ' b')); const l = rows.get(k); if (l) l.push({ e, at, o }); else rows.set(k, [{ e, at, o }]); }
for (const l of rows.values()) { l.sort((a, b) => a.at.index - b.at.index); for (let i = 0; i + 1 < l.length; i++) { const a = l[i]!, b = l[i + 1]!, p = a.e.position, q = b.e.position, pitch = Math.abs(q[0] - p[0]), u = Math.sign(q[0] - p[0]), w = Math.sign(l[0]!.e.position[2] - a.o.y * 8), z0 = l[0]!.e.position[2] + w * 1.95; // the window wall
  spots.push({ what: 'aisle', id: `${a.e.id} aisle`, name: `${a.o.piece.replace('setpiece.', '')}#${a.at.index}|#${b.at.index}`, x: p[0] + u * (pitch - 0.45) / 2, y: p[1], z: z0, f: [0, -w], front: 0 }); } }
const ray = (p: number[], d: number[], y: number) => world.raycastWorld({ x: p[0]!, y, z: p[1]! }, { x: d[0]!, y: 0, z: d[1]! }, 3) ?? 3;
const STEP = 0.025, FAR = 2.6;
const done: any[] = [];
for (const s of spots) {
  const side = [s.f[1], -s.f[0]] as const, floor = s.y;
  let open = Infinity; for (let k = 0.05; k <= 1.6; k += 0.05) for (const h of [0.35, 0.8, 1.3, 1.95]) { const p = [s.x + s.f[0] * (s.front + k), s.z + s.f[1] * (s.front + k)]; open = Math.min(open, ray(p, [...side], floor + h) + ray(p, [-side[0], -side[1]], floor + h)); }
  const gets: Record<string, any> = {};
  for (const [size, b] of Object.entries<any>(S.BODY_SIZES)) {
    const r = R0 * b.scale, H = H0 * b.scale, env = { scale: b.scale, ladders, liquids }, room = (x: number, z: number) => world.headroom({ x, y: floor + 0.03, z }, H, r);
    // where it stands to use it: straight before it, else a little to a side or a little further off
    let T: { x: number; z: number } | null = null;
    for (const [a, l] of [[0.04, 0], [0.04, 0.06], [0.04, -0.06], [0.04, 0.12], [0.04, -0.12], [0.1, 0], [0.16, 0], [0.16, 0.1], [0.16, -0.1]] as const) { const d = s.front + r + a, p = { x: s.x + s.f[0] * d + side[0] * l, z: s.z + s.f[1] * d + side[1] * l }; if (room(p.x, p.z)) { T = p; break; } }
    if (!T) { gets[size] = { there: false, why: 'no room' }; continue; }
    // outward: the farthest place first
    const seen = new Map<string, { i: number; j: number; from: string | null }>(), key = (i: number, j: number) => `${i},${j}`, open2: { k: string; i: number; j: number; d: number }[][] = [];
    const push = (i: number, j: number, from: string | null) => { const k = key(i, j); if (seen.has(k)) return; if (!room(T!.x + i * STEP, T!.z + j * STEP)) return; seen.set(k, { i, j, from }); const d = Math.hypot(i, j) * STEP, n = Math.min(199, Math.floor(d / 0.02)); (open2[n] ??= []).push({ k, i, j, d }); };
    push(0, 0, null); let end: string | null = null;
    for (let guard = 0; guard < 60000; guard++) { let n = open2.length - 1; while (n >= 0 && !open2[n]?.length) n--; if (n < 0) break; const c = open2[n]!.pop()!; if (c.d >= FAR) { end = c.k; break; } for (const [a, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) push(c.i + a, c.j + e, c.k); }
    if (!end) { gets[size] = { there: false, why: 'shut in', cells: seen.size }; continue; }
    let way: { x: number; z: number }[] = []; for (let k: string | null = end; k; ) { const c = seen.get(k)!; way.push({ x: T.x + c.i * STEP, z: T.z + c.j * STEP }); k = c.from; } // from outside to the thing
    const clear = (a: { x: number; z: number }, c: { x: number; z: number }) => { const l = Math.hypot(c.x - a.x, c.z - a.z), n = Math.ceil(l / STEP); for (let i = 1; i < n; i++) if (!room(a.x + ((c.x - a.x) * i) / n, a.z + ((c.z - a.z) * i) / n)) return false; return true; };
    const pull: typeof way = [way[0]!]; for (let i = 0; i < way.length - 1; ) { let j = way.length - 1; while (j > i + 1 && !clear(way[i]!, way[j]!)) j = i + Math.max(1, Math.floor((j - i) / 2)); pull.push(way[j]!); i = j; } way = pull;
    const walk = (pts: typeof way) => { let m: any = { pos: { x: pts[0]!.x, y: floor + 0.04, z: pts[0]!.z }, velY: 0, grounded: true }, i = 1, near = Infinity; const e = pts.at(-1)!; for (let t = 0; t < 10 * HZ; t++) { const q = pts[i]!; if (i < pts.length - 1 && Math.hypot(q.x - m.pos.x, q.z - m.pos.z) < 0.07) { i++; continue; } const l = Math.hypot(q.x - m.pos.x, q.z - m.pos.z), f = Math.min(1, Math.max(0.15, l / 0.25)); m = S.stepMovement(world, body, m, { ...S.emptyInput(t + 1), forward: f, right: 0, yaw: Math.atan2(q.x - m.pos.x, q.z - m.pos.z), buttons: 0 }, 1, undefined, 1, env); if (Math.abs(m.pos.y - floor) < 0.35) near = Math.min(near, Math.hypot(e.x - m.pos.x, e.z - m.pos.z)); if (near < 0.05) break; } return +near.toFixed(2); };
    const goes = walk(way), back = walk([...way].reverse()); gets[size] = { there: goes <= 0.12 && back <= 0.12, in: goes, out: back, why: goes <= 0.12 ? (back <= 0.12 ? '' : `not back out (${back})`) : `stops ${goes} m before it`, cells: seen.size };
  }
  done.push({ what: s.what, name: s.name, id: s.id, at: [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)], open: +open.toFixed(3), gets });
}
writeFileSync(out!, JSON.stringify(done, null, 1));
for (const what of ['toilet', 'shower', 'locker', 'sink', 'aisle']) { const l = done.filter((e) => e.what === what); console.log(`${what}: ${l.length}; got to and away from by small ${l.filter((e) => e.gets.small.there).length}, standard ${l.filter((e) => e.gets.standard.there).length}, large ${l.filter((e) => e.gets.large.there).length}`); }
for (const e of done) if (Object.values<any>(e.gets).some((g) => !g.there)) console.log(e.what.padEnd(7), e.name.padEnd(30), e.at.join(', ').padEnd(24), `open ${e.open.toFixed(2)}`, Object.entries<any>(e.gets).map(([k, g]) => `${k} ${g.there ? 'yes' : `NO (${g.why})`}`).join('  '));
process.exit(0);
