// By hand, not for main: how much of every map's water is a wide sheet shallower than the foam (0.45 m), more than 3 m from any shore.
import { readdirSync, readFileSync } from 'node:fs';
import { buildMapGeometry, mapTerrainMesh, PhysicsWorld, lakeOf, inLake } from '../../packages/shared/src/index.ts';
import { environmentShapes } from '../../packages/shared/src/index.ts';
import * as shared from '../../packages/shared/src/index.ts';
await (shared as any).initPhysics?.();
const spots: any = {};
const only = process.argv[2]?.split(',');
for (const f of readdirSync('maps').filter((x) => x.endsWith('.json') && (!only || only.includes(x.slice(0, -5))))) {
  const got = (shared as any).loadMap(readFileSync(`maps/${f}`, 'utf8')); if (!got.ok) { console.log(f, 'not loaded'); continue; } const map = got.map ?? got.value ?? got.document;
  const waters = (map.entities ?? []).filter((e: any) => e.kind === 'water' && !e.lake && ['water', 'swamp'].includes(e.liquid ?? 'water'));
  if (!waters.length) continue;
  let ph: any; try { ph = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map), environmentShapes(map)); } catch (e) { console.log(f, 'failed', String(e).slice(0, 120)); continue; }
  let wet = 0, thin = 0, wide = 0; const at: string[] = [];
  for (const e of waters) {
    const [w, h, d] = e.size, top = e.position[1] + h, b = map.bounds ?? null;
    const x0 = Math.max(e.position[0] - w / 2, b ? b.min[0] : -1e9), x1 = Math.min(e.position[0] + w / 2, b ? b.max[0] : 1e9), z0 = Math.max(e.position[2] - d / 2, b ? b.min[1] : -1e9), z1 = Math.min(e.position[2] + d / 2, b ? b.max[1] : 1e9);
    if (e.lake || e.path) { console.log('  ', f, e.id, 'lake or river', JSON.stringify(e).slice(0, 80)); }
    const nx = Math.max(1, Math.min(500, Math.round(x1 - x0))), nz = Math.max(1, Math.min(500, Math.round(z1 - z0))); if (x1 <= x0 || z1 <= z0) continue;
    const D = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + ((i + 0.5) * (x1 - x0)) / nx, z = z0 + ((j + 0.5) * (z1 - z0)) / nz; const hit = ph.raycastHit({ x, y: top + 0.6, z }, { x: 0, y: -1, z: 0 }, h + 1); D[j * nx + i] = hit ? hit.dist - 0.6 : h; }
    const cell = ((x1 - x0) / nx) * ((z1 - z0) / nz); let sx = 0, sz = 0, n = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const v = D[j * nx + i]!; if (v <= 0) continue; wet += cell; if (v >= 0.45) continue; thin += cell; let dry = false; for (let a = -3; a <= 3 && !dry; a++) for (let c = -3; c <= 3; c++) { const q = i + a, r = j + c; if (a * a + c * c <= 9 && q >= 0 && r >= 0 && q < nx && r < nz && D[r * nx + q]! <= 0) { dry = true; break; } } if (!dry) { wide += cell; sx += i; sz += j; n++; } }
    if (n > 30) { // stand on the shore nearest to the sheet's most open point (or 6 m off it where there is none), looking over it
      let best = -1, bi = 0, bj = 0; for (let j = 0; j < nz; j += 2) for (let i = 0; i < nx; i += 2) { const v = D[j * nx + i]!; if (v <= 0 || v >= 0.45) continue; const di = i - sx / n, dj = j - sz / n, q = -Math.hypot(di, dj); if (best === -1 || q > best) { best = q; bi = i; bj = j; } }
      let dd = 1e9, si = bi, sj = bj; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (D[j * nx + i]! <= 0 && D[j * nx + i]! > -0.6) { const q = Math.hypot(i - bi, j - bj); if (q < dd) { dd = q; si = i; sj = j; } }
      if (dd > 25) { si = bi; sj = Math.max(0, bj - 6); }
      const X = (i: number) => x0 + ((i + 0.5) * (x1 - x0)) / nx, Z = (j: number) => z0 + ((j + 0.5) * (z1 - z0)) / nz;
      (spots[f.slice(0, -5)] ??= {})[e.id.slice(0, 9)] = { x: X(si), y: top - Math.min(0, D[sj * nx + si]!) + 1.65, z: Z(sj), yaw: Math.atan2(X(bi) - X(si), Z(bj) - Z(sj)), pitch: 0.22, fov: 1.2 }; }
    if (n) at.push(`${e.id} ${Math.round(n * cell)} m² about ${Math.round(x0 + (sx / n) * (x1 - x0) / nx)},${Math.round(z0 + (sz / n) * (z1 - z0) / nz)}`);
  }
  console.log(f.slice(0, -5).padEnd(24), 'water', Math.round(wet), 'shallower than 0.45', Math.round(thin), 'of it over 3 m from a shore', Math.round(wide), at.sort().slice(0, 3).join('; '));
}

if (process.env.SPOTS) (await import('node:fs')).writeFileSync(process.env.SPOTS, JSON.stringify(spots, null, 1));
