// By hand, not for main: the flattest and the steepest stretch of terrain bank at a water's edge, per map.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildMapGeometry, mapTerrainMesh, PhysicsWorld, environmentShapes, terrainHeightAt } from '../../packages/shared/src/index.ts';
import * as shared from '../../packages/shared/src/index.ts';
await (shared as any).initPhysics?.(); const all: any[] = [];
for (const f of readdirSync('maps').filter((x) => x.endsWith('.json'))) {
  const got = (shared as any).loadMap(readFileSync(`maps/${f}`, 'utf8')); if (!got.ok) continue; const map = got.map ?? got.value ?? got.document; if (!map.terrain) continue;
  const waters = map.entities.filter((e: any) => e.kind === 'water' && !e.lake && (e.liquid ?? 'water') === 'water'); if (!waters.length) continue;
  const ph = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map), environmentShapes(map)); const b = map.bounds ?? { min: [-1e9, -1e9], max: [1e9, 1e9] };
  for (const e of waters) { const [w, h, d] = e.size, top = e.position[1] + h; const T = (x: number, z: number) => (terrainHeightAt(map.terrain, x, z) ?? -99) - top;
    const x0 = Math.max(e.position[0] - w / 2, b.min[0]) + 8, x1 = Math.min(e.position[0] + w / 2, b.max[0]) - 8, z0 = Math.max(e.position[2] - d / 2, b.min[1]) + 8, z1 = Math.min(e.position[2] + d / 2, b.max[1]) - 8;
    for (let x = x0; x < x1; x += 2) for (let z = z0; z < z1; z += 2) { const v = T(x, z); if (v < -0.1 || v > 0.1) continue; const gx = (T(x + 3, z) - T(x - 3, z)) / 6, gz = (T(x, z + 3) - T(x, z - 3)) / 6, g = Math.hypot(gx, gz); if (g < 0.015) continue; const ux = gx / g, uz = gz / g;
      // Rises landward and falls seaward, open above.
      const land = T(x + ux * 4, z + uz * 4), sea = T(x - ux * 6, z - uz * 6); if (land < 0.05 || sea > -0.1) continue;
      const ex = x + ux * 4 - uz * 4, ez = z + uz * 4 + ux * 4, ey = Math.max(T(ex, ez), 0) + top + 1.65; const dx = x - ex, dz = z - ez, dy = top - ey, L = Math.hypot(dx, dy, dz); const hit = ph.raycastHit({ x: ex, y: ey, z: ez }, { x: dx / L, y: dy / L, z: dz / L }, L * 0.9); if (hit) continue;
      const upHit = ph.raycastHit({ x, y: top + 0.5, z }, { x: 0, y: 1, z: 0 }, 8); if (upHit) continue;
      all.push({ map: f.slice(0, -5), g: +g.toFixed(3), eye: { x: ex, y: ey, z: ez, yaw: Math.atan2(x - ux * 2 - ex, z - uz * 2 - ez), pitch: -0.3, fov: 1.2 } }); }
  }
}
all.sort((a, b) => a.g - b.g); const seen = new Set(); console.log(all.length); for (const a of all) if (!seen.has(a.map)) { seen.add(a.map); const m = all.filter((x) => x.map === a.map); console.log(a.map, 'flattest', a.g, 'steepest', m[m.length - 1].g, m.length); }
writeFileSync(process.env.OUT!, JSON.stringify({ flat: all.slice(0, 5), steep: all.slice(-5) }));
