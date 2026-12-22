// CQ01 study (proto/cq01-balam only; never merges): what a character GLB spends its triangles and texels on.
//
//   node tools/proto/cq01-model-stats.mjs <file.glb> [more.glb …]   (JSON per file to stdout)
//
// Per mesh: triangles. Per texture: size, format, bytes. Per body region (each vertex goes to the region of its
// heaviest joint; a triangle to the region two or three of its corners share, else "mixed"): triangles, share of the
// used UV area, the UV square's coverage, and texel density (texels per metre along the surface at the colour map's
// size: sqrt(uvArea × size² / worldArea)). Bind pose positions (no skinning applied), which is what the bake sees.
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

/** Mixamo and game-rig joint names to a region (lower case, side stripped). */
function regionOf(name) {
  const n = name.toLowerCase().replace(/^mixamorig[:_]?/, '');
  if (/head|neck|eye|jaw|hair|hat|crest|top_end|headtop/.test(n)) return 'head';
  if (/hand|thumb|index|middle|ring|pinky|finger|palm/.test(n)) return 'hands';
  if (/forearm|lowerarm|elbow/.test(n)) return 'forearms';
  if (/arm|shoulder|clavicle/.test(n)) return 'upperarms';
  if (/spine|chest|hips|pelvis|root|torso|belly/.test(n)) return 'torso';
  if (/leg|thigh|knee|calf|shin|foot|toe|ankle/.test(n)) return 'legs';
  return 'other';
}

await MeshoptDecoder.ready;
/** The low-detail copy left out of the region figures (set CQ01_ALL=1 to count it). */
const ONLY_MAIN = !process.env.CQ01_ALL;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

function ktxSize(buf) {
  // KTX2: identifier (12), vkFormat (4), typeSize (4), pixelWidth (4), pixelHeight (4)
  const id = buf.subarray(0, 12).toString('latin1');
  if (!id.includes('KTX 20')) return null;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return { w: dv.getUint32(20, true), h: dv.getUint32(24, true), vkFormat: dv.getUint32(12, true), supercompression: dv.getUint32(44, true), levels: dv.getUint32(40, true) };
}

for (const file of process.argv.slice(2)) {
  const doc = await io.readBinary(new Uint8Array(readFileSync(file)));
  const root = doc.getRoot();
  const out = { file: file.split('/').pop(), bytes: readFileSync(file).length, meshes: [], textures: [], regions: {} };
  for (const t of root.listTextures()) {
    const img = t.getImage();
    const b = Buffer.from(img ?? []);
    let size = t.getSize?.() ?? null;
    const k = ktxSize(b);
    if (k) size = [k.w, k.h];
    out.textures.push({ name: t.getName(), mime: t.getMimeType(), size, bytes: b.length, ...(k ? { ktx2: { vkFormat: k.vkFormat, supercompression: k.supercompression, levels: k.levels } } : {}) });
  }
  // Which skin goes with which mesh.
  const skinOf = new Map();
  const matOf = new Map();
  for (const node of root.listNodes()) if (node.getMesh()) {
    if (node.getSkin()) skinOf.set(node.getMesh(), node.getSkin());
    matOf.set(node.getMesh(), node.getWorldMatrix());
  }
  const regions = {};
  const add = (r, k, v) => {
    regions[r] ??= { triangles: 0, uvArea: 0, worldArea: 0 };
    regions[r][k] += v;
  };
  let totalTris = 0;
  for (const mesh of root.listMeshes()) {
    const skin = skinOf.get(mesh);
    const jointRegion = skin ? skin.listJoints().map((j) => regionOf(j.getName())) : null;
    let meshTris = 0;
    let meshUv = 0;
    // The map's cells (512 x 512) any triangle covers, each counted once (overlapping or mirrored charts count once).
    const CELLS = 512;
    const cells = new Uint8Array(CELLS * CELLS);
    const M = matOf.get(mesh) ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const xf = (p) => { const [x, y, z] = p; p[0] = M[0] * x + M[4] * y + M[8] * z + M[12]; p[1] = M[1] * x + M[5] * y + M[9] * z + M[13]; p[2] = M[2] * x + M[6] * y + M[10] * z + M[14]; };
    const uvMin = [Infinity, Infinity], uvMax = [-Infinity, -Infinity];
    let lo = Infinity, hi = -Infinity;
    for (const prim of mesh.listPrimitives()) {
      const P = prim.getAttribute('POSITION');
      const UV = prim.getAttribute('TEXCOORD_0');
      const J = prim.getAttribute('JOINTS_0');
      const W = prim.getAttribute('WEIGHTS_0');
      const idx = prim.getIndices();
      const n = P.getCount();
      const tris = idx ? idx.getCount() / 3 : n / 3;
      meshTris += tris;
      const vreg = new Array(n).fill('unskinned');
      if (J && W && jointRegion) {
        const j = [0, 0, 0, 0], w = [0, 0, 0, 0];
        for (let v = 0; v < n; v++) {
          J.getElement(v, j);
          W.getElement(v, w);
          let best = 0;
          for (let i = 1; i < 4; i++) if (w[i] > w[best]) best = i;
          vreg[v] = jointRegion[j[best]] ?? 'other';
        }
      }
      if (!UV) continue;
      const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], ua = [0, 0], ub = [0, 0], uc = [0, 0];
      for (let t = 0; t < tris; t++) {
        const [i0, i1, i2] = idx ? [idx.getScalar(t * 3), idx.getScalar(t * 3 + 1), idx.getScalar(t * 3 + 2)] : [t * 3, t * 3 + 1, t * 3 + 2];
        P.getElement(i0, a); P.getElement(i1, b); P.getElement(i2, c);
        xf(a); xf(b); xf(c);
        lo = Math.min(lo, a[1], b[1], c[1]); hi = Math.max(hi, a[1], b[1], c[1]);
        UV.getElement(i0, ua); UV.getElement(i1, ub); UV.getElement(i2, uc);
        for (const u of [ua, ub, uc]) for (const k of [0, 1]) { uvMin[k] = Math.min(uvMin[k], u[k]); uvMax[k] = Math.max(uvMax[k], u[k]); }
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const wa = Math.hypot(...cr) / 2;
        const uvA = Math.abs((ub[0] - ua[0]) * (uc[1] - ua[1]) - (uc[0] - ua[0]) * (ub[1] - ua[1])) / 2;
        meshUv += uvA;
        {
          const x0 = Math.max(0, Math.floor(Math.min(ua[0], ub[0], uc[0]) * CELLS)), x1 = Math.min(CELLS - 1, Math.floor(Math.max(ua[0], ub[0], uc[0]) * CELLS));
          const y0 = Math.max(0, Math.floor(Math.min(ua[1], ub[1], uc[1]) * CELLS)), y1 = Math.min(CELLS - 1, Math.floor(Math.max(ua[1], ub[1], uc[1]) * CELLS));
          const d = (ub[0] - ua[0]) * (uc[1] - ua[1]) - (uc[0] - ua[0]) * (ub[1] - ua[1]);
          if (Math.abs(d) > 1e-12)
            for (let y = y0; y <= y1; y++)
              for (let x = x0; x <= x1; x++) {
                const px = (x + 0.5) / CELLS, py = (y + 0.5) / CELLS;
                const l1 = ((ub[0] - px) * (uc[1] - py) - (uc[0] - px) * (ub[1] - py)) / d;
                const l2 = ((uc[0] - px) * (ua[1] - py) - (ua[0] - px) * (uc[1] - py)) / d;
                if (l1 >= 0 && l2 >= 0 && l1 + l2 <= 1) cells[y * CELLS + x] = 1;
              }
        }
        const rs = [vreg[i0], vreg[i1], vreg[i2]];
        const r = rs[0] === rs[1] || rs[0] === rs[2] ? rs[0] : rs[1] === rs[2] ? rs[1] : 'mixed';
        if (ONLY_MAIN && /_lod$/.test(mesh.getName())) continue;
        add(r, 'triangles', 1);
        add(r, 'uvArea', uvA);
        add(r, 'worldArea', wa);
      }
    }
    totalTris += meshTris;
    out.meshes.push({ name: mesh.getName(), triangles: meshTris, skinned: !!skin, heightM: +(hi - lo).toFixed(3), uvCoverage: +(meshUv * 100).toFixed(1), uvCells: +((cells.reduce((n, c) => n + c, 0) / (CELLS * CELLS)) * 100).toFixed(1), uvBox: [...uvMin, ...uvMax].map((x) => +x.toFixed(3)) });
  }
  out.triangles = totalTris;
  const colour = out.textures.reduce((m, t) => Math.max(m, t.size?.[0] ?? 0), 0);
  const uvSum = Object.values(regions).reduce((s, r) => s + r.uvArea, 0);
  const wSum = Object.values(regions).reduce((s, r) => s + r.worldArea, 0);
  for (const [k, r] of Object.entries(regions)) {
    out.regions[k] = {
      triangles: r.triangles,
      uvShare: +(r.uvArea / uvSum * 100).toFixed(1),
      surfaceShare: +(r.worldArea / wSum * 100).toFixed(1),
      texelsPerMetre: r.worldArea > 0 ? Math.round(Math.sqrt((r.uvArea * colour * colour) / r.worldArea)) : null,
    };
  }
  out.uvCoverage = +(uvSum * 100).toFixed(1);
  out.note = 'region figures leave the low-detail copy (_lod) out; heightM is the bind-pose height in metres after node transforms';
  console.log(JSON.stringify(out, null, 1));
}
