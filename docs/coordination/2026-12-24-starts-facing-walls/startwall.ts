// node --experimental-transform-types startwall.ts <checkout> [ids…] (ROWS=<file> writes one line per start): for every map, how far each start looks before something solid stands in the way (eye height, straight ahead), and the most open of 16 directions.
import fs from 'node:fs';
const root = process.argv[2]!; const only = process.argv.slice(3);
const s: any = await import(`${root}/packages/shared/src/index.ts`);
const M: any = await import(`${root}/packages/shared/src/match.ts`);
await s.initPhysics();
const dir = `${root}/maps/`; const rows: string[] = []; let all = 0, near = 0, near4 = 0; const per: [string, number, number, number][] = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const id = f.replace('.json', ''); if (only.length && !only.includes(id)) continue;
  const r = s.loadMap(JSON.parse(fs.readFileSync(dir + f, 'utf8'))); if (!r.ok) { rows.push(`${id}: does not load`); continue; }
  const map = r.map;
  const world = new s.PhysicsWorld([...s.buildMapGeometry(map), ...s.propBoxes(map, true), ...s.blockBoxes(map, true)], s.mapTerrainMesh(map));
  const starts = map.entities.filter((e: any) => e.kind === 'spawn');
  let n = 0, n4 = 0;
  for (const e of starts) {
    const [x, y, z] = e.position; const eye = { x, y: y + 1.6, z };
    const a = e.yaw ?? 0;
    const look = (t: number) => { const d = { x: Math.sin(t), y: 0, z: Math.cos(t) }; const h: any = world.raycastWorld(eye, d, 40); if (!h) return 40; if (typeof h === 'number') return h; const q = h.distance ?? h.dist ?? h.toi ?? h.t; if (q === undefined) throw new Error(JSON.stringify(h)); return q; };
    const ahead = look(a); if (ahead < 2.5) n++; if (ahead < 4) { n4++; let best = 0; for (let k = 0; k < 16; k++) best = Math.max(best, look((k * Math.PI) / 8)); rows.push(`  ${id} ${e.id} ahead ${ahead.toFixed(1)} m, most open ${best.toFixed(0)} m`); }
  }
  all += starts.length; near += n; near4 += n4; per.push([id, starts.length, n, n4]); world.free?.();
}
per.sort((a, b) => b[2] / b[1] - a[2] / a[1]);
console.log(`${all} starts on ${per.length} maps; nearer than 2.5 m: ${near}, nearer than 4 m: ${near4}`);
for (const [id, k, n, n4] of per.filter((p) => p[2] > 0).slice(0, 40)) console.log(`${id}: ${n} of ${k} (< 4 m: ${n4})`);
if (process.env.ROWS) fs.writeFileSync(process.env.ROWS, rows.join('\n'));
