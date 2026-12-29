// storeys.ts <checkout> <map ids…>: how the bots' floor of each map lies, storey by storey. Run from any folder with
//   node --experimental-transform-types --no-warnings storeys.ts <checkout> market_town saltmarsh_harbor
// Per map: a fingerprint of the whole navmesh; `far`: floors whose own height, just inside an edge, lies more than 1.5 m off all
// their corners; `links`: jumps, ladders and pads tied to a floor that lies more than 1.2 m off their own end; the time to build.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const [root, ...ids] = process.argv.slice(2) as string[];
const shared = await import(`${root}/packages/shared/src/index.ts`);
const { initNavigation, mapNavigation } = await import(`${root}/packages/shared/src/match.ts`);
await shared.initPhysics();
await initNavigation();

type P = [number, number, number];
const show = (p: P): string => p.map((v) => v.toFixed(1)).join(', ');
/** The whole navmesh as one number: any change in it shows. */
const fingerprint = (whole: unknown): string => {
  const hash = createHash('sha1');
  const eat = (v: unknown): void => {
    if (ArrayBuffer.isView(v)) hash.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    else if (Array.isArray(v)) v.forEach(eat);
    else if (v && typeof v === 'object') for (const k of Object.keys(v).sort()) (hash.update(k), eat((v as Record<string, unknown>)[k]));
    else hash.update(String(v));
  };
  eat(whole);
  return hash.digest('hex').slice(0, 12);
};

const all = { far: 0, wrong: 0, links: 0, ms: 0 };
for (const id of ids) {
  const read = shared.loadMap(readFileSync(`${root}/maps/${id}.json`, 'utf8'));
  if (!read.ok) throw new Error(id);
  const begun = performance.now();
  const { nav } = mapNavigation(read.map);
  const ms = performance.now() - begun;
  const tile = nav.navMesh.getTile(0);
  const base = nav.navMesh.getPolyRefBase(tile);
  const corners = (i: number): P[] => {
    const p = tile.polys(i);
    return Array.from({ length: p.vertCount() }, (_, k) => [0, 1, 2].map((a) => tile.verts(p.verts(k) * 3 + a)) as P);
  };
  const range = (vs: P[]): [number, number] => [Math.min(...vs.map((v) => v[1])), Math.max(...vs.map((v) => v[1]))];
  const said: string[] = [];
  let far = 0;
  for (let i = 0; i < tile.header().polyCount(); i++) {
    if (tile.polys(i).getType() !== 0) continue;
    const vs = corners(i);
    const [low, high] = range(vs);
    const mid = [0, 1, 2].map((a) => vs.reduce((sum, v) => sum + v[a]!, 0) / vs.length) as P;
    let worst = 0;
    let where: P = mid;
    vs.forEach((a, k) => {
      const b = vs[(k + 1) % vs.length]!;
      for (const t of [0.15, 0.35, 0.5, 0.65, 0.85]) {
        const q = [0, 1, 2].map((n) => (a[n]! + (b[n]! - a[n]!) * t) * 0.98 + mid[n]! * 0.02) as P;
        const h = nav.query.getPolyHeight(base + i, { x: q[0], y: q[1], z: q[2] });
        const off = h.success ? Math.max(low - h.height, h.height - high) : 0;
        if (off > worst) [worst, where] = [off, [q[0], h.height, q[2]]];
      }
    });
    if (worst <= 1.5) continue;
    far++;
    if (said.length < 3) said.push(`${worst.toFixed(1)} m off at (${show(where)})`);
  }
  const links = tile.header().offMeshConCount();
  let wrong = 0;
  for (let i = 0; i < links; i++) {
    for (const end of [0, 1]) {
      const con = tile.offMeshCons(i);
      const p = [0, 1, 2].map((a) => con.pos(end * 3 + a)) as P;
      const near = nav.query.findNearestPoly({ x: p[0], y: p[1], z: p[2] }, { halfExtents: { x: 0.8, y: 0.45, z: 0.8 } });
      if (!near.success || !near.nearestRef) continue;
      const [low, high] = range(corners(near.nearestRef - base));
      if (p[1] >= low - 1.2 && p[1] <= high + 1.2) continue;
      wrong++;
      if (said.length < 5) said.push(`a link's ${end ? 'end' : 'start'} (${show(p)}) on a floor at ${low.toFixed(1)} to ${high.toFixed(1)}`);
    }
  }
  console.log(`${id} | ${fingerprint(nav.export())} | far ${far} | links on another storey ${wrong} of ${links} | ${ms.toFixed(0)} ms | ${said.join('; ')}`);
  all.far += far;
  all.wrong += wrong;
  all.links += links;
  all.ms += ms;
}
console.log(`all: far ${all.far}, links on another storey ${all.wrong} of ${all.links}, ${(all.ms / 1000).toFixed(1)} s`);
