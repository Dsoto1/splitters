// pockets.mts <checkout> <map.json> <folder of buildings> <out.json> [building …]: where indoors does a bot get in, but its way out starts on the other side of something solid?
// A bot off its own floor walks straight to the nearest point of that floor. Behind an open door's leaf that point can lie beyond the leaf: then it runs at the door and stays.
// Every floor of every building on a grid of 5 cm: each spot 0.8 m or more off the bots' floor that a body of one of the three sizes gets to on foot, then one second of the game's own
// movement straight to that nearest point. Held: it came less than half a metre nearer and isn't there. Spots that touch are one pocket.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [tree, file, dir, out, ...only] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const text = readFileSync(file!, 'utf8'), map = S.loadMap(text).map, pieces = new Map(JSON.parse(text).setPieces.map((p: any) => [p.id, p])), ents = new Map(map.entities.map((e: any) => [e.id, e]));
const match = new M.Match(map, { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1), ph = match.physics, nav = match.nav, body = ph.createPlayerCollider();
const G = 0.05, FAR = 0.8, HZ = S.TICK_RATE, down = { x: 0, y: -1, z: 0 }, up = { x: 0, y: 1, z: 0 };
const nameOf = (id: string) => { const at = S.setPiecePartOf?.(id), e: any = ents.get(id), what = e?.model ?? e?.name ?? e?.kind ?? 'tile'; return at && pieces.has(at.placement) ? `${(pieces.get(at.placement) as any).piece} #${at.index} ${what}` : `${id} ${what}`; };
const solids = [...S.buildMapGeometry(map), ...S.propBoxes(map, true)].filter((b: any) => b.kind !== 'barrier').map((b: any) => ({ id: b.sourceId, B: S.boxBounds(b) }));
const all: any[] = [];
for (const f of readdirSync(dir!).filter((f) => f.endsWith('.json')).sort()) {
  const name = f.slice(0, -5); if (only.length && !only.includes(name)) continue;
  const b = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).box, heights: number[] = [], levels: { y: number; n: number }[] = [];
  for (let x = b.x0 + 0.25; x < b.x1; x += 0.5) for (let z = b.z0 + 0.25; z < b.z1; z += 0.5) for (let y = b.y1 + 1.5; y > b.y0; ) {
    const d = ph.raycastWorld({ x, y, z }, down, y - b.y0 + 0.5); if (d === null) break;
    const at = y - d; y = at - 0.3; if (d < 0.05 || ph.raycastWorld({ x, y: at + 0.1, z }, up, 9) === null || !ph.headroom({ x, y: at + 0.03, z }, 1.4, 0.3)) continue; heights.push(at); }
  heights.sort((p, q) => p - q); for (const h of heights) { const l = levels.at(-1); if (l && h - l.y < 0.06) l.n++; else levels.push({ y: h, n: 1 }); }
  const W = Math.ceil((b.x1 - b.x0) / G), H = Math.ceil((b.z1 - b.z0) / G);
  for (const { y } of levels.filter((l) => l.n >= 8)) {
    const X = (i: number) => b.x0 + (i % W) * G, Z = (i: number) => b.z0 + Math.floor(i / W) * G, far = new Uint8Array(W * H), was = new Map<number, any>();
    const near = (x: number, z: number) => { const q = nav.closestPoint({ x, y: y + 0.05, z }); return !q || Math.abs(q.y - y) > 1.5 ? null : { q, d: Math.hypot(q.x - x, q.z - z) }; }, to = (i: number) => { let q = was.get(i); if (!q) was.set(i, (q = near(X(i), Z(i))?.q ?? { x: X(i), y, z: Z(i) })); return q; };
    // (in blocks of 4 by 4 spots: no spot of one is more than 11 cm from its middle, so its distance to the floor is the middle's give or take that)
    for (let v = 0; v < H; v += 4) for (let u = 0; u < W; u += 4) { const n = near(b.x0 + (u + 1.5) * G, b.z0 + (v + 1.5) * G);
      for (let dv = 0; dv < 4 && v + dv < H; dv++) for (let du = 0; du < 4 && u + du < W; du++) { const i = (v + dv) * W + u + du; if (!n) far[i] = 2; else if (n.d >= FAR + 0.11) far[i] = 1; else if (n.d > FAR - 0.11) { const m = near(X(i), Z(i)); far[i] = !m ? 2 : m.d >= FAR ? 1 : 0; } } }
    for (const [size, bs] of Object.entries<any>(S.BODY_SIZES)) {
      const r = S.PLAYER.radius * bs.scale, h = S.PLAYER.height * bs.scale, fit = new Map<number, boolean>();
      const fits = (i: number) => { let v = fit.get(i); if (v === undefined) fit.set(i, (v = ph.headroom({ x: X(i), y: y + 0.03, z: Z(i) }, h, r + 0.01) && ph.raycastWorld({ x: X(i), y: y + 0.3, z: Z(i) }, down, 0.65) !== null)); return v; };
      const by = (i: number) => [i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W].filter((j) => j >= 0 && j < W * H), seen = new Set<number>(), next: number[] = [];
      for (let i = 0; i < W * H; i++) if (far[i] === 1 && by(i).some((j) => far[j] === 0 && fits(j)) && fits(i)) next.push(i);
      for (let i; (i = next.pop()) !== undefined; ) { if (seen.has(i)) continue; seen.add(i); for (const j of by(i)) if (far[j] === 1 && !seen.has(j) && fits(j)) next.push(j); }
      const held = new Set<number>();
      for (const i of seen) { if ((i % W) % 2 || Math.floor(i / W) % 2) continue; const q = to(i); let s: any = { pos: { x: X(i), y: y + 0.03, z: Z(i) }, velY: 0, grounded: true }; const d0 = Math.hypot(q.x - s.pos.x, q.z - s.pos.z);
        for (let t = 0; t < HZ; t++) { s = S.stepMovement(ph, body, s, { ...S.emptyInput(t), forward: 1, right: 0, yaw: Math.atan2(q.x - s.pos.x, q.z - s.pos.z), buttons: 0 }, 1, undefined, 1, { scale: bs.scale, ladders: [], liquids: [] }); if (Math.hypot(q.x - s.pos.x, q.z - s.pos.z) < 0.3) break; }
        const d1 = Math.hypot(q.x - s.pos.x, q.z - s.pos.z); if (d1 > 0.3 && d0 - d1 < 0.5) held.add(i); }
      const left = new Set(held);
      while (left.size) { const first = left.values().next().value as number, part: number[] = [], todo = [first]; left.delete(first);
        for (let i; (i = todo.pop()) !== undefined; ) { part.push(i); for (let dx = -2; dx <= 2; dx += 2) for (let dz = -2; dz <= 2; dz += 2) { const j = i + dx + dz * W; if (left.delete(j)) todo.push(j); } }
        const i = part.reduce((p, q) => (Math.hypot(to(q).x - X(q), to(q).z - Z(q)) > Math.hypot(to(p).x - X(p), to(p).z - Z(p)) ? q : p)), q = to(i), a = [X(i), Z(i)], hit = new Set<string>();
        for (let k = 0; k <= 40; k++) { const x = a[0]! + ((q.x - a[0]!) * k) / 40, z = a[1]! + ((q.z - a[1]!) * k) / 40; for (const o of solids) if (x > o.B.min[0] - 0.01 && x < o.B.max[0] + 0.01 && z > o.B.min[2] - 0.01 && z < o.B.max[2] + 0.01 && o.B.min[1] < y + h && o.B.max[1] > y + 0.35) hit.add(nameOf(o.id)); }
        if (part.length >= 3) all.push({ building: name, y: +y.toFixed(2), size, area: +(part.length * 0.01).toFixed(2), at: [+a[0]!.toFixed(2), +a[1]!.toFixed(2)], to: [+q.x.toFixed(2), +q.z.toFixed(2)], behind: [...hit].slice(0, 3) }); }
    } }
  console.log(name, all.filter((p) => p.building === name).length);
}
writeFileSync(out!, JSON.stringify(all, null, 1)); for (const p of all) console.log(`${p.building} y ${p.y} ${p.size} ${p.area} m² (${p.at.join(', ')}) → (${p.to.join(', ')}) behind ${p.behind.join('; ') || '?'}`);
process.exit(0);
