import fs from 'node:fs';
const root = '/path/to/checkout', [part, parts] = process.argv[2]!.split('/').map(Number);
const s: any = await import(`${root}/packages/shared/src/index.ts`); const F: any = await import(`${root}/packages/shared/src/sim/spawnFacing.ts`); await s.initPhysics();
const D = Math.PI / 180, out: any[] = [];
const files = fs.readdirSync(`${root}/maps`).filter((x) => x.endsWith('.json')).sort();
for (const [i, f] of files.entries()) { if (i % parts !== part) continue; const id = f.replace('.json', ''); const r = s.loadMap(JSON.parse(fs.readFileSync(`${root}/maps/${f}`, 'utf8'))); if (!r.ok) { out.push({ id, bad: true }); continue; }
  const map = r.map, still = new s.PhysicsWorld(s.buildMapGeometry(map), s.mapTerrainMesh(map), s.environmentShapes?.(map)), all = new s.PhysicsWorld([...s.buildMapGeometry(map), ...s.propBoxes(map, true), ...s.blockBoxes(map, true)], s.mapTerrainMesh(map), s.environmentShapes?.(map));
  for (const e of map.entities) { if (e.kind !== 'spawn') continue; const pos = { x: e.position[0], y: e.position[1], z: e.position[2] }, eye = { ...pos, y: pos.y + 1.6 }, yaw = e.yaw ?? 0; const row: any = { id, e: e.id, yaw: Math.round(yaw / D), team: e.faction, pos: e.position };
    for (const [n, w] of [['still', still], ['all', all]] as const) { const ray = (o: any, d: any, m: number) => w.raycastWorld(o, d, m); const look = (a: number, m = 40) => ray(eye, { x: Math.sin(a), y: 0, z: Math.cos(a) }, m) ?? m; const wall = (a: number) => { let k = 0; for (let d = -40; d <= 40; d += 5) if (look(a + d * D) < 3) k++; return k / 17; };
      const o: any = { ahead: +look(yaw).toFixed(2), wall: wall(yaw) }; if (o.ahead < 3) { let near = 0; for (let k = 0; k < 72; k++) if (look(k * 5 * D) < 3) near++; o.round = near / 72; for (const h of [0, 15, 25, 40]) { const a = F.openFacing(pos, yaw, ray, h * D); o[`t${h}`] = Math.round((a - yaw) / D); o[`w${h}`] = wall(a); o[`f${h}`] = +look(a).toFixed(1); } } row[n] = o; }
    out.push(row); } still.free?.(); all.free?.(); }
fs.writeFileSync(`/tmp/count${part}.json`, JSON.stringify(out));
