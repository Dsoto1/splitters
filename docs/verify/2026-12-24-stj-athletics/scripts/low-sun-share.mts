// The share of indoor wall, floor and ceiling the sun reaches on Low (no shadows: every face turned to it) and not on High (a ray to the sun is blocked).
import { readFileSync, writeFileSync } from 'node:fs';
const T = process.argv[2]; const R: Record<string, any> = {};
const S: any = await import(`${T}/packages/shared/src/index.ts`), M: any = await import(`${T}/packages/shared/src/match.ts`);
const E: any = await import(`${T}/packages/client/src/audio/roomEcho.ts`), { readPropMesh }: any = await import(`${T}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const STEP = 0.5, OFF = 0.03;
const REG: Record<string, any> = process.env.REGIONS ? JSON.parse(process.env.REGIONS) : {};
for (const id of process.argv.slice(3)) {
  const t0 = Date.now(), map = S.loadMap(readFileSync(`${T}/maps/${id}.json`, 'utf8')).map;
  const match = new M.Match(map, { ...S.rulesForMode(map, 'core.deathmatch'), warmupSeconds: 0 }, 1, { propMeshes: readPropMesh }), ph = match.physics;
  const level = S.buildMapGeometry(map).filter((b: any) => b.kind !== 'barrier' && b.kind !== 'prop' && !b.bodyOnly).map((b: any) => b.breakWall === undefined ? b : { ...b, breakWall: undefined });
  const lp = new S.PhysicsWorld(level, S.mapTerrainMesh(map), []); lp.world.step(); // what throws the sun's shadow: the level alone, no invisible wall, no prop, no tree
  const cast = (o: any, d: any, m: number) => { const h = lp.raycastWorld(o, d, m); return h === null ? null : { dist: h, box: true }; };
  const sky = S.SKIES.get(map.backdrop?.sky ?? 'plain') ?? S.SKIES.get('plain'), hrs = S.mapTimeOfDay(map, map.backdrop?.sky ?? 'plain'), st = hrs === null ? null : S.sunAt(hrs, map.backdrop.sky);
  const dir: number[] = st ? st.direction : S.presetDirection(sky), l = Math.hypot(...dir), sun = dir.map(v => -v / l), light = (st ? st.sky : sky).light;
  const boxes = S.buildMapGeometry(map), faces = S.visibleFaces(boxes);
  const area: any = { wall: [0, 0, 0, 0], floor: [0, 0, 0, 0], ceiling: [0, 0, 0, 0] }; // indoor, lit on Low, of that shut off on High, of that sun ≥ half the sky's light
  const reg: any = {}; let n = 0, rays = 0; const ctl = [0, 0];
  for (const f of faces) {
    const c = f.corners as number[][], N = f.normal as number[], kind = N[1] > 0.7 ? 'floor' : N[1] < -0.7 ? 'ceiling' : 'wall';
    const dot = N[0] * sun[0] + N[1] * sun[1] + N[2] * sun[2];
    for (let k = 1; k < c.length - 1; k++) { // a triangle at a time, sampled evenly
      const a = c[0], b = c[k], d = c[k + 1], u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]);
      const A = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; if (A < 1e-3) continue;
      const m = Math.min(40000, Math.max(1, Math.round(A / (STEP * STEP))));
      for (let i = 0; i < m; i++) { let r = (i + 0.5) / m, q = (i * 0.6180339887 + 0.37) % 1; const s = Math.sqrt(r), x = 1 - s, y = s * (1 - q), z = s * q; // low discrepancy
        const p = a.map((v, j) => v * x + b[j] * y + d[j] * z + N[j] * OFF), at = { x: p[0], y: p[1], z: p[2] }; n++;
        const up = cast({ x: p[0], y: p[1] + 0.02, z: p[2] }, { x: 0, y: 1, z: 0 }, 40); rays++;
        if (!up && kind === 'floor') { ctl[0]++; if (lp.raycastWorld(at, { x: sun[0], y: sun[1], z: sun[2] }, 400) === null) ctl[1]++; } if (!up && kind !== 'ceiling') continue;
        // a wall's own plane shuts off half the level rays: ask the room 0.6 m into it
        const q0 = { x: p[0] + N[0] * 0.6, y: kind === 'ceiling' ? p[1] - 1 : p[1], z: p[2] + N[2] * 0.6 }; rays += 10;
        if (ph.raycastWorld(at, { x: N[0], y: N[1], z: N[2] }, 0.05) !== null) continue; // inside something: nobody sees it
        const room = E.probeRoom(cast, q0); if (!room) continue;
        const lit = dot > 0.02, shut = lit && lp.raycastWorld(at, { x: sun[0], y: sun[1], z: sun[2] }, 400) !== null, da = A / m, extra = shut ? dot * light.sun * 1.6 / (light.hemi * 0.8 * (0.735 + 0.265 * N[1])) : 0;
        const add = (o: any) => { o[0] += da; if (lit) o[1] += da; if (shut) o[2] += da; o[3] += da * extra; };
        add(area[kind]);
        for (const [rn, b] of Object.entries(REG[id] ?? {}) as any) if (p[0] > b[0] && p[0] < b[1] && p[2] > b[2] && p[2] < b[3]) add(((reg[rn] ??= {})[kind] ??= [0, 0, 0, 0]));
      }
    }
  }
  const sum = (o: any) => Object.values(o).reduce((s: any, v: any) => s.map((x: number, i: number) => x + v[i]), [0, 0, 0, 0]) as number[];
  const pc = (v: number[]) => v && v[0] ? `${v[0].toFixed(0)} m², Low ${(100 * v[1] / v[0]).toFixed(0)}%, wrong ${(100 * v[2] / v[0]).toFixed(1)}%, those ${(1 + v[3] / Math.max(v[2], 1e-9)).toFixed(2)} x the light, right ${(100 * (v[1] - v[2]) / v[0]).toFixed(1)}%` : '-';
  R[id] = { sky: sky.id, hours: hrs, sun: sun.map(v => +v.toFixed(3)), light, area, reg, faces: faces.length, samples: n, seconds: (Date.now() - t0) / 1000 };
  console.log(`${id} ${sky.id} sun ${sun.map(v => v.toFixed(2))} sun/sky ${light.sun}/${light.hemi} faces ${faces.length} samples ${n} ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  console.log('  control: open tops in the sun', (100 * ctl[1] / ctl[0]).toFixed(0) + '%', 'of', ctl[0], '\n  all', pc(sum(area)), '\n  wall', pc(area.wall), '\n  floor', pc(area.floor), '\n  ceiling', pc(area.ceiling));
  for (const [k, v] of Object.entries(reg)) console.log('  *', k, pc(sum(v)), '| wall', pc((v as any).wall));
}
writeFileSync(process.env.OUT ?? '/dev/null', JSON.stringify(R)); process.exit(0);
