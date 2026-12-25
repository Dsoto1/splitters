// Per face turned to the sun: wholly shaded, wholly sunny or mixed; what a ray per half metre costs; props under a roof
import { readFileSync } from 'node:fs';
const T = process.argv[2], S: any = await import(`${T}/packages/shared/src/index.ts`); await S.initPhysics();
for (const id of process.argv.slice(3)) {
  const map = S.loadMap(readFileSync(`${T}/maps/${id}.json`, 'utf8')).map, boxes = S.buildMapGeometry(map), faces = S.visibleFaces(boxes);
  const level = boxes.filter((b: any) => b.kind !== 'barrier' && b.kind !== 'prop' && !b.bodyOnly).map((b: any) => b.breakWall === undefined ? b : { ...b, breakWall: undefined });
  const lp = new S.PhysicsWorld(level, S.mapTerrainMesh(map), []); lp.world.step();
  const d = S.presetDirection(S.SKIES.get(map.backdrop?.sky ?? 'plain')), l = Math.hypot(...d), s = { x: -d[0] / l, y: -d[1] / l, z: -d[2] / l };
  const n = [0, 0, 0], a = [0, 0, 0]; let away = 0, rays = 0, few = 0, t0 = performance.now(); const mixed: number[] = [];
  for (const f of faces) { const c = f.corners, N = f.normal, dot = N[0] * s.x + N[1] * s.y + N[2] * s.z; if (dot <= 0.02) { away++; continue; }
    const u = c[1].map((v: number, i: number) => v - c[0][i]), w = c[c.length - 1].map((v: number, i: number) => v - c[0][i]), U = Math.hypot(...u), W = Math.hypot(...w), nu = Math.min(64, Math.max(2, Math.ceil(U / 0.5))), nw = Math.min(64, Math.max(2, Math.ceil(W / 0.5)));
    let sun = 0, all = 0, cs = 0; for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) { const x = (i + 0.5) / nu, y = (j + 0.5) / nw, p = c[0].map((v: number, k: number) => v + u[k] * x + w[k] * y + N[k] * 0.03);
      const r = lp.raycastWorld({ x: p[0], y: p[1], z: p[2] }, s, 400) === null; rays++; all++; if (r) sun++; if ((i === 0 || i === nu - 1) && (j === 0 || j === nw - 1) && r) cs++; }
    const k = sun === 0 ? 0 : sun === all ? 1 : 2; n[k]++; a[k] += U * W; if (k === 2) { mixed.push(U * W); if (cs === 0 || cs === 4) few++; } }
  const ms = performance.now() - t0, props = map.entities.filter((e: any) => typeof e.model === 'string'); let inn = 0; try { const f = S.indoorProps(map, boxes); inn = props.filter(f).length; } catch (e) { inn = -1; }
  console.log(`${id}: ${faces.length} faces, ${away} turned away; shaded ${n[0]} (${a[0].toFixed(0)} m²), sunny ${n[1]} (${a[1].toFixed(0)}), mixed ${n[2]} (${a[2].toFixed(0)}), ${few} of the mixed not seen from the corners; ${rays} rays ${ms.toFixed(0)} ms; props ${props.length}, under a roof ${inn}`);
}
process.exit(0);
