/**
 * Where a body is held on a tilted slab's edge and can't get onto the slab (measuring only; docs/core-feel/2026-12-19-slab-edge.md).
 * For every tilted box (pitch or roll) on every map, along each of its four top edges every `--step` m: a body set
 * 0.28 m out past the edge, at the edge's height, left to settle. Where it is held there (grounded, not dropped) with
 * nothing under its centre (perched on the edge alone), it pushes toward the slab (straight in, and 45 degrees either
 * side) for 1 s, from where it settled and from where 1.5 s of walking along the edge each way stops it. A spot is
 * listed when the straight push leaves it still beside the edge: with the drop under it (walking away) and whether
 * there is a ceiling within 12 cm of its head ("low ceiling", as Fernwood Moon's walkway over ramp block_474).
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/slabEdges.ts [map ids, default every map] [--step=0.25] [--out=file]
 *
 * Every map at 0.25 m: about 10 minutes.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { PLAYER, PhysicsWorld, boxQuat, buildMapGeometry, emptyInput, initPhysics, loadMap, mapTerrainMesh, stepMovement, type MoveState, type Vec3 } from '../../packages/shared/src/index.ts';

await initPhysics();
const opt = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const ONLY = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const OFF = 0.28;
const STEP = Number(opt('step') ?? 0.25);

function rot(q: { x: number; y: number; z: number; w: number }, v: Vec3): Vec3 {
  // v' = q v q*
  const { x, y, z, w } = q;
  const ix = w * v.x + y * v.z - z * v.y, iy = w * v.y + z * v.x - x * v.z, iz = w * v.z + x * v.y - y * v.x, iw = -x * v.x - y * v.y - z * v.z;
  return { x: ix * w + iw * -x + iy * -z - iz * -y, y: iy * w + iw * -y + iz * -x - ix * -z, z: iz * w + iw * -z + ix * -y - iy * -x };
}

const dir = new URL('../../maps/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.json') && (!ONLY.length || ONLY.includes(f.replace('.json', ''))));
const out: string[] = [];
let tilted = 0, samples = 0, stands = 0, traps = 0;
const trapMaps = new Map<string, number>();
const walk = (ph: PhysicsWorld, col: ReturnType<PhysicsWorld['createPlayerCollider']>, from: Vec3, yaw: number, ticks: number) => {
  let m: MoveState = { pos: { ...from }, velY: 0, grounded: true };
  for (let t = 0; t < ticks; t++) m = stepMovement(ph, col, m, { ...emptyInput(t), forward: 1, yaw }, 1);
  return m.pos;
};
for (const f of files) {
  const r = loadMap(readFileSync(new URL(f, dir), 'utf8'));
  if (!r.ok) { out.push(`${f}: does not load`); continue; }
  const geo = buildMapGeometry(r.map);
  const list = geo.filter((b) => (b.pitch || b.roll) && b.kind !== ('trigger' as never));
  if (!list.length) continue;
  const ph = new PhysicsWorld(geo, mapTerrainMesh(r.map));
  const col = ph.createPlayerCollider();
  const seen = new Set<string>();
  for (const b of list) {
    tilted++;
    const q = boxQuat(b.yaw, b.pitch, b.roll);
    const c = { x: (b.min[0] + b.max[0]) / 2, y: (b.min[1] + b.max[1]) / 2, z: (b.min[2] + b.max[2]) / 2 };
    const h = { x: (b.max[0] - b.min[0]) / 2, y: (b.max[1] - b.min[1]) / 2, z: (b.max[2] - b.min[2]) / 2 };
    const W = (l: Vec3) => { const v = rot(q, l); return { x: c.x + v.x, y: c.y + v.y, z: c.z + v.z }; };
    // The four top edges: local x = ±h.x along z, local z = ±h.z along x.
    const edges: { a: Vec3; b: Vec3; out: Vec3 }[] = [];
    for (const sx of [-1, 1]) edges.push({ a: { x: sx * h.x, y: h.y, z: -h.z }, b: { x: sx * h.x, y: h.y, z: h.z }, out: { x: sx, y: 0, z: 0 } });
    for (const sz of [-1, 1]) edges.push({ a: { x: -h.x, y: h.y, z: sz * h.z }, b: { x: h.x, y: h.y, z: sz * h.z }, out: { x: 0, y: 0, z: sz } });
    for (const e of edges) {
      const len = Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z);
      const o = rot(q, e.out);
      const ol = Math.hypot(o.x, o.z);
      if (ol < 0.3) continue; // an edge facing up or down, not out
      const ox = o.x / ol, oz = o.z / ol;
      const inYaw = Math.atan2(-ox, -oz);
      for (let s = 0.3; s <= len - 0.3; s += STEP) {
        const k = s / len;
        const p = W({ x: e.a.x + (e.b.x - e.a.x) * k, y: h.y, z: e.a.z + (e.b.z - e.a.z) * k });
        samples++;
        const start = { x: p.x + ox * OFF, y: p.y - 0.1, z: p.z + oz * OFF };
        if (!ph.headroom(start, PLAYER.height, PLAYER.radius)) continue;
        let st: MoveState = { pos: { ...start }, velY: 0, grounded: false };
        for (let t = 0; t < 20; t++) st = stepMovement(ph, col, st, emptyInput(t), 1);
        if (!(st.grounded && Math.hypot(st.pos.x - start.x, st.pos.z - start.z) < 0.1 && start.y - st.pos.y < 0.3)) continue;
        stands++;
        const along = Math.atan2(oz, -ox);
        const starts: Vec3[] = [{ ...st.pos }];
        for (const yaw of [along, along + Math.PI]) {
          const to = walk(ph, col, st.pos, yaw, 90);
          // Still on the edge (not walked off or onto the slab): a place it got to and stopped.
          const d = (to.x - p.x) * ox + (to.z - p.z) * oz;
          if (d > 0.1 && d < 0.4 && Math.hypot(to.x - st.pos.x, to.z - st.pos.z) > 0.05) starts.push(to);
        }
        for (const at of starts) {
        const blocked: string[] = [];
        for (const [name, yaw] of [['in', inYaw], ['in+45', inYaw + Math.PI / 4], ['in-45', inYaw - Math.PI / 4]] as const) {
          // Pushing toward the slab for 1 s doesn't get the body onto it: still beside the edge, past it, and held up.
          const to = walk(ph, col, at, yaw, 60);
          const d = (to.x - p.x) * ox + (to.z - p.z) * oz;
          if (d > 0.1 && d < 0.45 && at.y - to.y < 0.3) blocked.push(name);
        }
        if (!blocked.includes('in')) continue;
        const key = `${b.sourceId}:${Math.round(at.x)}:${Math.round(at.z)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const id = f.replace('.json', '');
        // Perched: nothing under its centre (it stands on the edge alone), not on a floor beside the slab.
        const under = ph.raycastHit({ x: at.x, y: at.y + 0.1, z: at.z }, { x: 0, y: -1, z: 0 }, 0.5);
        if (under) continue;
        traps++;
        trapMaps.set(id, (trapMaps.get(id) ?? 0) + 1);
        const away = walk(ph, col, at, Math.atan2(ox, oz), 60);
        const drop = at.y - away.y;
        const head = ph.headroom({ ...at, y: at.y + 0.12 }, PLAYER.height, PLAYER.radius) ? 'open' : 'low ceiling';
        out.push(`${id} ${b.sourceId} pitch ${(b.pitch ?? 0).toFixed(2)} roll ${(b.roll ?? 0).toFixed(2)} yaw ${(b.yaw ?? 0).toFixed(2)} thick ${(2 * h.y).toFixed(2)} at (${at.x.toFixed(2)}, ${at.y.toFixed(2)}, ${at.z.toFixed(2)}) blocked ${blocked.join(',')} ${head} drop ${drop.toFixed(2)}`);
        }
      }
    }
  }
  ph.removeCollider(col);
}
out.unshift(`maps ${files.length}, tilted boxes ${tilted}, edge samples ${samples}, edge stands ${stands}, perches it can't leave toward the slab ${traps} on ${trapMaps.size} maps: ${[...trapMaps].map(([k, v]) => `${k} ${v}`).join(', ')}`);
const file = opt('out');
if (file) writeFileSync(file, out.join('\n') + '\n');
console.log(out.join('\n'));
