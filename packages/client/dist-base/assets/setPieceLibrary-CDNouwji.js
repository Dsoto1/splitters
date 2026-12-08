import { M as MAX_TILE_LEVEL, a as MAX_TILE_CELL, b as TilePlacement, c as MapEntity, R as RESOURCE_BUDGETS, S as SetPieceDefinition, d as SetPieceRoleValues } from "./scenarioDefs-DBhavrCC.js";
import { S as SIDE_DIRS, $ as edgeSegments, U as edgeTrimBoxes, a0 as rotateSide, r as rotateXZ, d as coreCatalog, i as cellKey, a1 as boxCorners } from "./settle-DQOMCFBN.js";
import { bh as terrainHeightAt, ca as coreThemes, cb as DEFAULT_METAL } from "./index-C8O3weNP.js";
function buildLimitRect(doc) {
  const r = (MAX_TILE_CELL + 0.5) * doc.classicStructure.cellSize;
  return { min: [-r, -r], max: [r, r] };
}
const BUILD_LEVELS = { min: -MAX_TILE_LEVEL, max: MAX_TILE_LEVEL };
function playableRect(doc) {
  if (doc.bounds) return { min: [...doc.bounds.min], max: [...doc.bounds.max], from: "bounds" };
  const t = doc.terrain;
  if (!t) return null;
  return { min: [t.origin[0], t.origin[1]], max: [t.origin[0] + (t.cols - 1) * t.spacing, t.origin[1] + (t.rows - 1) * t.spacing], from: "terrain" };
}
function buildZone(doc, x, z) {
  const inside = (r) => x >= r.min[0] && x <= r.max[0] && z >= r.min[1] && z <= r.max[1];
  if (!inside(buildLimitRect(doc))) return "beyond";
  const play = playableRect(doc);
  return !play || inside(play) ? "play" : "scenery";
}
function insideBuildLimit(x, y, z) {
  return Math.abs(x) <= MAX_TILE_CELL && Math.abs(y) <= MAX_TILE_CELL && Math.abs(z) <= MAX_TILE_LEVEL;
}
function buildLimitShort(z) {
  return Math.abs(z) > MAX_TILE_LEVEL ? `Past the build limit (${MAX_TILE_LEVEL} levels up or down)` : `Past the build limit (${MAX_TILE_CELL} cells from the centre)`;
}
function buildLimitReason(doc, z) {
  const metres = Math.round(MAX_TILE_CELL * doc.classicStructure.cellSize);
  if (Math.abs(z) > MAX_TILE_LEVEL) return `past the build limit: levels go ${MAX_TILE_LEVEL} up and ${MAX_TILE_LEVEL} down (pick a level within them)`;
  return `past the build limit (the white dashed outline): tiles stay within ${MAX_TILE_CELL} cells (${metres.toLocaleString("en")} m) of the centre. Inside it, outside the playable boundary is fine for scenery`;
}
const BAY = 4;
const STOREY = 4;
const BUILD_WALL = 0.5;
const BUILD_SLAB = 0.5;
const r3 = (v) => Math.round(v * 1e3) / 1e3 + 0;
const block = (x, y, z, w, h, d, role, extra = {}) => ({
  kind: "block",
  position: [r3(x), r3(y), r3(z)],
  size: [r3(w), r3(h), r3(d)],
  yaw: 0,
  material: { role },
  tint: null,
  behaviour: "solid",
  trigger: "step",
  delaySeconds: 0.8,
  respawnSeconds: 8,
  health: 120,
  ...extra
});
function slopeSlab(a, b, width, thick, along, role) {
  const dh = along === "x" ? b[0] - a[0] : b[2] - a[2];
  const dy = b[1] - a[1];
  const len = Math.hypot(dh, dy);
  const t = Math.atan(dy / dh);
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const up = along === "x" ? [-Math.sin(t), Math.cos(t), 0] : [0, Math.cos(t), -Math.sin(t)];
  const c = [mid[0] - up[0] * thick / 2, mid[1] - up[1] * thick / 2, mid[2] - up[2] * thick / 2];
  const size = along === "x" ? [len, thick, width] : [width, thick, len];
  return block(c[0], c[1] - thick / 2, c[2], size[0], size[1], size[2], role, along === "x" ? { roll: r3(t) || void 0 } : { pitch: r3(t) || void 0 });
}
const ROOF_PITCH = { gable: 35 * Math.PI / 180, lean_to: 25 * Math.PI / 180 };
const ROOF_MAX_RISE = STOREY - 0.5;
const COURSE = 0.5;
const SKIN = 0.25;
const BARGE = { inset: 0.2, depth: 0.45, proud: 0.04 };
function roofRise(kind, r) {
  const span = Math.min(r.x1 - r.x0, r.z1 - r.z0);
  if (kind === "cone") return Math.min(span / 2 - 0.1, ROOF_MAX_RISE - 0.5);
  if (kind === "lean_to") return Math.min(span * Math.tan(ROOF_PITCH.lean_to), ROOF_MAX_RISE);
  return Math.min(span / 2 * Math.tan(ROOF_PITCH.gable), ROOF_MAX_RISE);
}
function roofShape(kind, outer, base) {
  const r = { x0: outer.x0 + 0.01, x1: outer.x1 - 0.01, z0: outer.z0 + 0.01, z1: outer.z1 - 0.01 };
  if (kind === "cone") return dome(r, base);
  const out = [];
  const alongX = r.x1 - r.x0 >= r.z1 - r.z0;
  const [u0, u1, v0, v1] = alongX ? [r.x0, r.x1, r.z0, r.z1] : [r.z0, r.z1, r.x0, r.x1];
  const span = v1 - v0;
  const rise = roofRise(kind, r);
  const lean = kind === "lean_to";
  const half = lean ? span : span / 2;
  const hip = kind === "hip";
  const P = (u, y, v) => alongX ? [u, y, v] : [v, y, u];
  const box = (ua, ub, va, vb, y0, y1, role) => alongX ? block((ua + ub) / 2, y0, (va + vb) / 2, ub - ua, y1 - y0, vb - va, role) : block((va + vb) / 2, y0, (ua + ub) / 2, vb - va, y1 - y0, ub - ua, role);
  const slopeAxis = alongX ? "z" : "x";
  const hipAxis = alongX ? "x" : "z";
  const lift = SKIN / Math.cos(Math.atan(rise / half));
  const n = Math.ceil(rise / COURSE - 1e-6);
  for (let k = 0; k < n; k++) {
    const yb = base + k * COURSE;
    const yt = Math.min(base + (k + 1) * COURSE, base + rise);
    const f = (yt - base) / rise;
    const inset = half * f + 0.02;
    const [va, vb] = lean ? [v0 + inset, v1] : [v0 + inset, v1 - inset];
    const [ua, ub] = hip ? [u0 + inset, u1 - inset] : [u0 + BARGE.inset / 2, u1 - BARGE.inset / 2];
    if (vb - va < 0.1 || ub - ua < 0.1) continue;
    out.push(box(ua, ub, va, vb, yb, yt, "roof"));
  }
  const strips = hip ? 4 : 1;
  const faces = lean ? [{ from: v0, dir: 1 }] : [{ from: v0, dir: 1 }, { from: v1, dir: -1 }];
  for (const face of faces) {
    for (let j = 0; j < strips; j++) {
      const fb = j === strips - 1 && lean ? 1 - SKIN * Math.sin(Math.atan(rise / half)) / half : (j + 1) / strips;
      const fa = j / strips;
      const va = face.from + face.dir * half * fa;
      const vb = face.from + face.dir * half * fb;
      const w = hip ? u1 - u0 - 2 * half * fa : u1 - u0;
      if (w < 0.1) continue;
      const um = (u0 + u1) / 2;
      out.push(slopeSlab(P(um, base + rise * fa + lift, va), P(um, base + rise * fb + lift, vb), w, SKIN, slopeAxis, "roof"));
    }
  }
  if (hip) {
    for (const [from, dir] of [
      [u0, 1],
      [u1, -1]
    ]) {
      for (let j = 0; j < strips; j++) {
        const [fa, fb] = [j / strips, (j + 1) / strips];
        const w = span - 2 * half * fa;
        if (w < 0.1) continue;
        const vm = (v0 + v1) / 2;
        out.push(slopeSlab(P(from + dir * half * fa, base + rise * fa + lift, vm), P(from + dir * half * fb, base + rise * fb + lift, vm), w, SKIN, hipAxis, "roof"));
      }
    }
  } else {
    for (const u of [u0 + BARGE.inset / 2, u1 - BARGE.inset / 2]) {
      for (const face of faces) {
        const f = lean ? 1 - BARGE.depth * Math.sin(Math.atan(rise / half)) / half : 1;
        const top = base + rise * f + lift + BARGE.proud;
        out.push(slopeSlab(P(u, base + lift + BARGE.proud, face.from), P(u, top, face.from + face.dir * half * f), BARGE.inset, BARGE.depth, slopeAxis, "trim"));
      }
    }
  }
  const ridge = hip ? u1 - u0 - span : u1 - u0;
  if (!lean && ridge > 0.2) {
    const vm = (v0 + v1) / 2;
    const um = (u0 + u1) / 2;
    out.push(box(um - ridge / 2, um + ridge / 2, vm - 0.16, vm + 0.16, base + rise + lift - 0.08, base + rise + lift + 0.1, "trim"));
  }
  return out;
}
function dome(r, base) {
  const out = [];
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const rad = Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2 - 0.1;
  const rise = roofRise("cone", r);
  const step = 0.4;
  const n = Math.ceil(rise / step - 1e-6);
  for (let k = 0; k < n; k++) {
    const yb = base + k * step;
    const yt = Math.min(yb + step, base + rise);
    const rr = rad * Math.sqrt(Math.max(0, 1 - ((yb - base) / rise) ** 2));
    const s = r3(rr * Math.SQRT2 * 0.98);
    if (s < 0.2) break;
    for (let q = 0; q < 4; q++) out.push(block(cx, yb, cz, s, yt - yb, s, "roof", q ? { yaw: r3(q * Math.PI / 8) } : {}));
  }
  out.push(block(cx, base + rise, cz, 0.3, 0.5, 0.3, "trim"));
  return out;
}
const STAIR = { steps: 16, width: 3 };
const RISE = STOREY / STAIR.steps;
function frame(s) {
  const [x, y] = s.bay.split(",").map(Number);
  const [dx, dy] = SIDE_DIRS[s.dir];
  return { x, y, dx, dy, rx: dy, ry: -dx };
}
function socketBays(s) {
  const { x, y, dx, dy, rx, ry } = frame(s);
  switch (s.kind) {
    case "ladder":
      return [[x, y]];
    case "l":
      return [[x, y], [x + dx, y + dy], [x + dx + rx, y + dy + ry]];
    case "u":
    case "spiral":
      return [[x, y], [x + dx, y + dy], [x + dx + rx, y + dy + ry], [x + rx, y + ry]];
    default:
      return [[x, y], [x + dx, y + dy]];
  }
}
function wellBays(s) {
  const bays = socketBays(s);
  return s.kind === "spiral" ? bays.slice(0, 3) : bays;
}
function stairTopBay(s) {
  const bays = socketBays(s);
  if (s.kind === "u") return bays[3];
  if (s.kind === "spiral") return bays[2];
  return bays[bays.length - 1];
}
function stairApproach(s) {
  const { x, y, dx, dy, rx, ry } = frame(s);
  if (s.kind === "ladder") return { bay: [x, y], side: null };
  if (s.kind === "spiral") return { bay: [x + rx, y + ry], side: null };
  const back = Object.keys(SIDE_DIRS).find((k) => SIDE_DIRS[k][0] === -dx && SIDE_DIRS[k][1] === -dy);
  return { bay: [x - dx, y - dy], side: back };
}
function stairExits(s) {
  const { x: bx, y: by, dx, dy, rx, ry } = frame(s);
  const [tx, ty] = stairTopBay(s);
  switch (s.kind) {
    case "l":
      return [[tx + rx, ty + ry]];
    case "u":
      return [[tx - dx, ty - dy]];
    case "ramp":
      return [[tx + dx, ty + dy]];
    case "spiral":
      return [[bx + rx, by + ry]];
    case "ladder":
    case "straight":
    default:
      return [
        [tx + dx, ty + dy],
        [tx - rx, ty - ry],
        [tx + rx, ty + ry],
        [bx - rx, by - ry],
        [bx + rx, by + ry]
      ];
  }
}
function sameExitKinds(kind) {
  if (kind === "straight" || kind === "ramp") return ["straight", "ramp"];
  return [kind];
}
function stairLayout(s, y0) {
  const [bx, by] = s.bay.split(",").map(Number);
  const [cx, cz] = [bx * BAY - BAY / 2, by * BAY - BAY / 2];
  const [dx, dz] = SIDE_DIRS[s.dir];
  const [rx, rz] = [dz, -dx];
  const [ox, oz] = [cx - dx * BAY / 2, cz - dz * BAY / 2];
  const P = (u, v) => [ox + dx * u + rx * v, oz + dz * u + rz * v];
  const parts = [];
  let top = null;
  const lbox = (u0, u1, v0, v1, ya, yb, role = "stone") => {
    const [x, z] = P((u0 + u1) / 2, (v0 + v1) / 2);
    const [w, d] = dx !== 0 ? [u1 - u0, v1 - v0] : [v1 - v0, u1 - u0];
    const b = block(x, y0 + ya, z, w, yb - ya, d, role);
    parts.push(b);
    top = { min: [r3(x - w / 2), r3(y0 + yb - RISE), r3(z - d / 2)], max: [r3(x + w / 2), r3(y0 + yb), r3(z + d / 2)] };
    return b;
  };
  const flight = (n, uFrom, du, v0, v1, h0, slab = () => false, across = false, reach) => {
    for (let i = 0; i < n; i++) {
      const h = h0 + i * RISE;
      const bottom = slab(i) ? h - 0.4 : 0;
      const a = uFrom + i * du;
      const b = i === n - 1 && reach !== void 0 ? reach : uFrom + (i + 1) * du;
      if (!across) lbox(Math.min(a, b), Math.max(a, b), v0, v1, bottom, h);
      else lbox(v0, v1, Math.min(a, b), Math.max(a, b), bottom, h);
    }
  };
  const W = BUILD_WALL;
  switch (s.kind) {
    case "ladder": {
      const reach = BAY / 2 - 0.35;
      parts.push({ kind: "ladder", position: [r3(cx + dx * reach), r3(y0), r3(cz + dz * reach)], yaw: Math.atan2(-dx, -dz) + 0, height: STOREY, width: 0.9 });
      const [px, pz] = [cx + dx * reach, cz + dz * reach];
      const [hw, hd] = dx !== 0 ? [0.15, 0.45] : [0.45, 0.15];
      top = { min: [r3(px - hw), r3(y0 + STOREY - RISE), r3(pz - hd)], max: [r3(px + hw), r3(y0 + STOREY), r3(pz + hd)] };
      break;
    }
    case "l": {
      flight(8, W, 0.5, -1.5, 1.5, RISE);
      lbox(W + 4, 2 * BAY - W, -1.5, 1.5, 0, 9 * RISE);
      const t2 = (BAY + 2 - 1.5) / 7;
      flight(7, 1.5, t2, BAY + W, 2 * BAY - W, 10 * RISE, (i) => i === 6, true, BAY + 2);
      break;
    }
    case "u": {
      flight(8, W, 0.5, -1.5, 1.5, RISE);
      lbox(W + 4, 2 * BAY - W, -1.5, BAY + 1.5, 0, 9 * RISE);
      flight(7, W + 4, -4.5 / 7, BAY - 1.5, BAY + 1.5, 10 * RISE, (i) => i === 6, false, 0);
      break;
    }
    case "spiral": {
      const sweep = 3 * Math.PI / 2;
      const d = sweep / STAIR.steps;
      const r0 = 0.15;
      const r1 = BAY - W - 0.25;
      const [ccx, ccz] = P(BAY, BAY / 2);
      parts.push(block(ccx, y0, ccz, 0.3, STOREY, 0.3, "stone"));
      const world = (t) => [dx * Math.cos(t) + rx * Math.sin(t), dz * Math.cos(t) + rz * Math.sin(t)];
      for (let k = 1; k <= STAIR.steps; k++) {
        const t = Math.PI + (k - 0.5) * d;
        const [ex, ez] = world(t);
        const a = Math.atan2(ez, ex);
        const h = k * RISE;
        for (let i = 0; i < 3; i++) {
          const ra = r0 + (r1 - r0) * i / 3;
          const rb = r0 + (r1 - r0) * (i + 1) / 3;
          const len = 2 * rb * Math.sin(d / 2) + 0.04;
          const rm = (ra + rb) / 2;
          parts.push(block(ccx + rm * ex, y0, ccz + rm * ez, len, h, rb - ra + 0.02, "stone", { yaw: r3(-(a + Math.PI / 2)) }));
        }
        if (k === STAIR.steps) {
          const rm = (r0 + r1) / 2;
          const hw = (r1 - r0) / 2;
          const [mx, mz] = [ccx + rm * ex, ccz + rm * ez];
          top = { min: [r3(mx - hw), r3(y0 + h - RISE), r3(mz - hw)], max: [r3(mx + hw), r3(y0 + h), r3(mz + hw)] };
        }
      }
      break;
    }
    case "ramp": {
      const run = 2 * BAY - W;
      const tread = run / STAIR.steps;
      for (let i = 1; i < STAIR.steps; i++) lbox(W + i * tread, W + (i + 1) * tread, -3 / 2, STAIR.width / 2, 0, i * RISE - 0.04);
      const [ax, az] = P(W, 0);
      const [bx2, bz2] = P(2 * BAY, 0);
      parts.push(slopeSlab([ax, y0, az], [bx2, y0 + STOREY, bz2], STAIR.width, SKIN, dx !== 0 ? "x" : "z", "stone"));
      const [tx, tz] = P(2 * BAY - 0.25, 0);
      const [hw, hd] = dx !== 0 ? [0.25, STAIR.width / 2] : [STAIR.width / 2, 0.25];
      top = { min: [r3(tx - hw), r3(y0 + STOREY - RISE), r3(tz - hd)], max: [r3(tx + hw), r3(y0 + STOREY), r3(tz + hd)] };
      break;
    }
    case "straight":
    default: {
      const run = 2 * BAY - W;
      flight(STAIR.steps, W, run / STAIR.steps, -3 / 2, STAIR.width / 2, RISE);
    }
  }
  return { parts, top };
}
const SUPPORT = { post: 0.3, beam: [0.3, 0.25], brace: 0.16, footing: [0.7, 0.3], kneeDrop: 3, braceClear: 2.25, knee: 1.2 };
function stairRail(o, line, a, b, side, y, h) {
  const t = 0.2;
  const [c0, c1] = side === 1 ? [line - t, line] : [line, line + t];
  const mid = (a + b) / 2;
  const across = (c0 + c1) / 2;
  const doorways = [{ style: "railing", at: 0, half: r3(Math.max(0.5, (b - a) / 2)) }];
  return o === "h" ? block(mid, y, across, b - a, h, t, "stone", { doorways }) : block(across, y, mid, t, h, b - a, "stone", { doorways });
}
const MAX_PARTS = 1024;
const WHOLE_SIDE = /* @__PURE__ */ new Set(["half", "railing", "high", "tower", "fence", "bars"]);
const LOW_EDGES = /* @__PURE__ */ new Set(["half", "railing"]);
const CAPS = { half: { y: [1.1, 1.18], proud: 0.04 }, railing: { y: [0.95, 1.08], proud: 0.05 } };
const COPING = { height: 0.1, proud: 0.05 };
const POST_RISE = 0.14;
const POST_BUDGET = 320;
function joinEnds(r, runs, proudOf) {
  let lo = r.a;
  let hi = r.b;
  const e = 1e-6;
  for (const p of runs) {
    if (p.o === r.o) continue;
    const pr = proudOf(p);
    if (!pr) continue;
    const across = p.a <= r.c0 + e && p.b >= r.c1 - e;
    const endsOnMe = Math.abs(p.a - r.c1) < 1e-4 || Math.abs(p.b - r.c0) < 1e-4;
    if (across && Math.abs(p.c1 - r.a) < 1e-4) lo = Math.max(lo, r.a + pr);
    if (across && Math.abs(p.c0 - r.b) < 1e-4) hi = Math.min(hi, r.b - pr);
    if (endsOnMe && Math.abs(p.c0 - r.a) < 1e-4) lo = Math.min(lo, r.a - pr);
    if (endsOnMe && Math.abs(p.c1 - r.b) < 1e-4) hi = Math.max(hi, r.b + pr);
  }
  return [lo, hi];
}
function capEnds(r, runs) {
  const me = CAPS[r.style];
  if (!me) return null;
  const [lo, hi] = joinEnds(r, runs, (p) => {
    const o = CAPS[p.style];
    return o && o.y[0] < me.y[1] && o.y[1] > me.y[0] ? o.proud : 0;
  });
  return Math.abs(lo - r.a) < 1e-6 && Math.abs(hi - r.b) < 1e-6 ? null : [lo, hi];
}
const cornerBays = (X, Y) => [bayKey(X - 1, Y - 1), bayKey(X, Y - 1), bayKey(X - 1, Y), bayKey(X, Y)];
function storeyJoints(bays, runs, inside) {
  const out = /* @__PURE__ */ new Map();
  const at = (X, Y) => {
    const key = bayKey(X, Y);
    let j = out.get(key);
    if (!j) out.set(key, j = { key, X, Y, arms: [], auto: false, inOpening: false, inside: cornerBays(X, Y).filter((q) => bays.has(q) && inside(q)) });
    return j;
  };
  const idx = (m) => Math.round(m / BAY) + 1;
  for (const r of runs) {
    const L = idx(r.line);
    const [A, B] = [idx(r.ga), idx(r.gb)];
    if (r.o === "h") {
      at(A, L).arms.push({ dir: "E", r });
      at(B, L).arms.push({ dir: "W", r });
      for (let k = A + 1; k < B; k++) at(k, L).inOpening = true;
    } else {
      at(L, A).arms.push({ dir: "N", r });
      at(L, B).arms.push({ dir: "S", r });
      for (let k = A + 1; k < B; k++) at(L, k).inOpening = true;
    }
  }
  for (const j of out.values()) {
    const dirs = new Set(j.arms.map((a) => a.dir));
    const h = dirs.has("E") || dirs.has("W");
    const v = dirs.has("N") || dirs.has("S");
    const n = dirs.size;
    j.auto = n === 1 || n >= 3 || n === 2 && h && v && j.inside.length <= 2;
    if (!j.arms.length) out.delete(j.key);
  }
  return out;
}
function buildingPostLook(b) {
  if (b.posts) return b.posts;
  const s = b.style ?? "";
  if (/timber|wood|log/.test(s)) return "timber";
  if (/brick|gothic|stone|ashlar|collegiate/.test(s)) return "quoin";
  return "square";
}
function cornerFit(X, Y, has) {
  const [px, pz] = [(X - 1) * BAY, (Y - 1) * BAY];
  const e = 1e-6;
  return (r, base) => {
    let best = base;
    let area = -1;
    for (let m = 0; m < 16; m++) {
      const q = { x0: m & 1 ? Math.max(r.x0, px) : r.x0, x1: m & 2 ? Math.min(r.x1, px) : r.x1, z0: m & 4 ? Math.max(r.z0, pz) : r.z0, z1: m & 8 ? Math.min(r.z1, pz) : r.z1 };
      if (q.x1 - q.x0 < 0.05 || q.z1 - q.z0 < 0.05) continue;
      if (q.x0 > base.x0 + e || q.x1 < base.x1 - e || q.z0 > base.z0 + e || q.z1 < base.z1 - e) continue;
      const cols = [...q.x0 < px - e ? [X - 1] : [], ...q.x1 > px + e ? [X] : []];
      const rows = [...q.z0 < pz - e ? [Y - 1] : [], ...q.z1 > pz + e ? [Y] : []];
      if (!cols.every((c) => rows.every((w) => has(bayKey(c, w))))) continue;
      const a = (q.x1 - q.x0) * (q.z1 - q.z0);
      if (a > area + e) {
        best = q;
        area = a;
      }
    }
    return best;
  };
}
function postSpec(j, look, y0, slab, has, topY) {
  const T = BUILD_WALL;
  const [px, pz] = [(j.X - 1) * BAY, (j.Y - 1) * BAY];
  const v = j.arms.filter((a) => a.dir === "N" || a.dir === "S");
  const h = j.arms.filter((a) => a.dir === "E" || a.dir === "W");
  const dirs = [...new Set(j.arms.map((a) => a.dir))];
  const hasDir = (d) => dirs.includes(d);
  const lone = (inside, axis, at, hiDir, loDir) => {
    if (hasDir(hiDir) && !hasDir(loDir)) return [at, at + T];
    if (hasDir(loDir) && !hasDir(hiDir)) return [at - T, at];
    if (!j.arms.length && inside.length === 1) {
      const q = parseBay(inside[0])[axis];
      return q === (axis === 0 ? j.X : j.Y) ? [at, at + T] : [at - T, at];
    }
    return [at - T / 2, at + T / 2];
  };
  const [x0, x1] = v.length ? [Math.min(...v.map((a) => a.r.c0)), Math.max(...v.map((a) => a.r.c1))] : lone(j.inside, 0, px, "E", "W");
  const [z0, z1] = h.length ? [Math.min(...h.map((a) => a.r.c0)), Math.max(...h.map((a) => a.r.c1))] : lone(j.inside, 1, pz, "N", "S");
  let height;
  if (!j.arms.length) height = cornerBays(j.X, j.Y).some(slab) ? STOREY - BUILD_SLAB : STOREY;
  else if (j.arms.some((a) => !LOW_EDGES.has(a.r.style) && a.r.h < STOREY)) height = STOREY - BUILD_SLAB;
  else if (j.arms.some((a) => !LOW_EDGES.has(a.r.style))) height = STOREY + POST_RISE;
  else height = Math.max(...j.arms.map((a) => CAPS[a.r.style]?.y[1] ?? 1)) + POST_RISE;
  height = Math.min(height, topY - y0);
  const arms = dirs.map((dir) => ({ dir, full: j.arms.some((a) => a.dir === dir && !LOW_EDGES.has(a.r.style)) }));
  return { key: j.key, core: { x0, x1, z0, z1 }, y: y0, h: height, look, arms, fit: cornerFit(j.X, j.Y, has) };
}
function buildPost(p, lookOverride) {
  const look = lookOverride ?? p.look;
  const c = p.core;
  const armed = (d) => p.arms.some((a) => a.dir === d);
  const grown = (g, along) => p.fit({ x0: c.x0 - (armed("W") ? along : g), x1: c.x1 + (armed("E") ? along : g), z0: c.z0 - (armed("S") ? along : g), z1: c.z1 + (armed("N") ? along : g) }, c);
  const box = (r, y0, y1, role, extra = {}) => block((r.x0 + r.x1) / 2, y0, (r.z0 + r.z1) / 2, r.x1 - r.x0, y1 - y0, r.z1 - r.z0, role, extra);
  const top = p.y + p.h;
  const tall = p.h >= 2;
  const simple = (g, role) => {
    const r = grown(g, g);
    return { pieces: [box(r, p.y, top, role)], reach: r, plan: r };
  };
  switch (look) {
    case "square":
      return simple(0.1, "trim");
    case "timber":
      return simple(0.06, "wood");
    case "pillar": {
      if (!tall) return buildPost(p, "square");
      const shaft = grown(0.08, 0.2);
      const foot = grown(0.2, 0.2);
      return { pieces: [box(foot, p.y, p.y + 0.3, "trim"), box(shaft, p.y + 0.3, top - 0.25, "stone"), box(foot, top - 0.25, top, "trim")], reach: foot, plan: foot };
    }
    case "round": {
      const cx = (c.x0 + c.x1) / 2;
      const cz = (c.z0 + c.z1) / 2;
      const s = Math.max(c.x1 - c.x0, c.z1 - c.z0) + 0.1;
      const half = s * Math.SQRT2 / 2 + (tall ? 0.04 : 0);
      const all = { x0: cx - half, x1: cx + half, z0: cz - half, z1: cz + half };
      const room = p.fit(all, c);
      if (room.x0 > all.x0 + 1e-6 || room.x1 < all.x1 - 1e-6 || room.z0 > all.z0 + 1e-6 || room.z1 < all.z1 - 1e-6) return buildPost(p, "square");
      const foot = tall ? 0.3 : 0;
      const head = tall ? 0.25 : 0;
      const shaft = [0, 1, 2, 3].map((k) => block(cx, p.y + foot, cz, s, p.h - foot - head, s, "stone", k ? { yaw: r3(k * Math.PI / 8) } : {}));
      const core = { x0: cx - s / 2, x1: cx + s / 2, z0: cz - s / 2, z1: cz + s / 2 };
      if (!tall) return { pieces: shaft, reach: core, plan: all };
      return { pieces: [box(all, p.y, p.y + foot, "trim"), ...shaft, box(all, top - head, top, "trim")], reach: core, plan: all };
    }
    case "quoin": {
      const g = 0.05;
      const L = 0.45;
      const core = grown(g, g);
      const pieces = [box(core, p.y, top, "trim")];
      const reach = { ...core };
      const n = Math.max(2, Math.round(p.h / 0.5));
      const step = p.h / n;
      p.arms.forEach((a, ai) => {
        if (!a.full) return;
        const band = a.dir === "E" ? { x0: core.x1, x1: core.x1 + L, z0: c.z0, z1: c.z1 } : a.dir === "W" ? { x0: core.x0 - L, x1: core.x0, z0: c.z0, z1: c.z1 } : a.dir === "N" ? { x0: c.x0, x1: c.x1, z0: core.z1, z1: core.z1 + L } : { x0: c.x0, x1: c.x1, z0: core.z0 - L, z1: core.z0 };
        if (a.dir === "E") reach.x1 = band.x1;
        if (a.dir === "W") reach.x0 = band.x0;
        if (a.dir === "N") reach.z1 = band.z1;
        if (a.dir === "S") reach.z0 = band.z0;
        const across = a.dir === "E" || a.dir === "W" ? { ...band, z0: band.z0 - g, z1: band.z1 + g } : { ...band, x0: band.x0 - g, x1: band.x1 + g };
        const stone = p.fit(across, band);
        for (let i = 0; i < n; i++) {
          const y0 = p.y + i * step;
          const y1 = i === n - 1 ? top : y0 + step;
          pieces.push((i + ai) % 2 === 0 ? box(stone, y0, y1, "trim") : box(band, y0, y1, "stone"));
        }
      });
      return { pieces, reach, plan: reach };
    }
  }
}
function buildPosts(specs, budget) {
  if (budget <= 0) return [];
  const full = specs.map((p) => buildPost(p));
  if (full.reduce((n, p) => n + p.pieces.length, 0) <= budget) return full;
  return specs.slice(0, budget).map((p) => buildPost(p, p.look === "timber" ? "timber" : "square"));
}
const PARAPET = { height: 1, thickness: 0.3 };
const bayKey = (x, y) => `${x},${y}`;
const parseBay = (k) => k.split(",").map(Number);
const OPPOSITE = { N: "S", E: "W", S: "N", W: "E" };
const SIDES$1 = ["N", "E", "S", "W"];
const mapBayAt = (x, z) => [Math.floor(x / BAY) + 1, Math.floor(z / BAY) + 1];
const mapBayCentre = (bx, by) => [bx * BAY - BAY / 2, by * BAY - BAY / 2];
function mapBayEdgeAt(x, z) {
  const bay = mapBayAt(x, z);
  const [cx, cz] = mapBayCentre(bay[0], bay[1]);
  const dx = x - cx;
  const dz = z - cz;
  const side = Math.abs(dx) > Math.abs(dz) ? dx > 0 ? "E" : "W" : dz > 0 ? "N" : "S";
  const along = side === "N" || side === "S" ? dx : dz;
  return { bay, side, along };
}
const mapBayCornerAt = (x, z) => [Math.round(x / BAY) + 1, Math.round(z / BAY) + 1];
const gridEdgeOf = (bx, by, side) => side === "N" ? { o: "h", x: bx, y: by + 1 } : side === "S" ? { o: "h", x: bx, y: by } : side === "E" ? { o: "v", x: bx + 1, y: by } : { o: "v", x: bx, y: by };
const gridEdgeKey = (e) => `${e.o}${e.x},${e.y}`;
function parseGridEdgeKey(k) {
  const [x, y] = k.slice(1).split(",").map(Number);
  return { o: k[0], x, y };
}
const gridEdgeBays = (e) => e.o === "h" ? [[e.x, e.y - 1, "N"], [e.x, e.y, "S"]] : [[e.x - 1, e.y, "E"], [e.x, e.y, "W"]];
function parseEdgeKey(k) {
  const [b, s] = k.split(":");
  const [x, y] = parseBay(b);
  return gridEdgeOf(x, y, s);
}
function canonicalEdgeKey(bays, e) {
  const [a, b] = gridEdgeBays(e);
  const inA = bays.has(bayKey(a[0], a[1]));
  const inB = bays.has(bayKey(b[0], b[1]));
  if (inA) return `${bayKey(a[0], a[1])}:${a[2]}`;
  if (inB) return `${bayKey(b[0], b[1])}:${b[2]}`;
  return null;
}
const edgeStyleOf = (e) => typeof e === "string" ? { style: e, corner: false } : { style: e.style, corner: true };
function rekeyEdges(bays, edges) {
  const out = {};
  for (const [k, v] of Object.entries(edges ?? {})) {
    const key = canonicalEdgeKey(bays, parseEdgeKey(k));
    if (key) out[key] = v;
  }
  return sortRecord(out);
}
function sortRecord(r) {
  return Object.fromEntries(Object.entries(r).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}
function isOutline(bays, e) {
  const [a, b] = gridEdgeBays(e);
  return bays.has(bayKey(a[0], a[1])) !== bays.has(bayKey(b[0], b[1]));
}
function edgeAt(storey, bays, e) {
  const key = canonicalEdgeKey(bays, e);
  if (!key) return { style: "none", corner: false, stored: false };
  const v = storey.edges?.[key];
  if (v !== void 0) {
    const s = edgeStyleOf(v);
    return { style: s.style === "open" ? "none" : s.style, corner: s.corner, stored: true };
  }
  return { style: isOutline(bays, e) ? "wall" : "none", corner: false, stored: false };
}
const nextAlong = (e) => e.o === "h" ? { o: "h", x: e.x + 1, y: e.y } : { o: "v", x: e.x, y: e.y + 1 };
function insideOf(bays, e) {
  const [a, b] = gridEdgeBays(e);
  const inA = bays.has(bayKey(a[0], a[1]));
  const inB = bays.has(bayKey(b[0], b[1]));
  return inA && inB ? 0 : inA ? 1 : -1;
}
function styleFits(style, half) {
  if (style === "open" || style === "wall") return true;
  return edgeSegments(style, half, STOREY).every(([u0, u1]) => u1 - u0 > -1e-6);
}
function openingRefusal(storey, e, style, corner, buildsWall = false) {
  const bays = new Set(storey.bays);
  const here = edgeAt(storey, bays, e);
  if (!canonicalEdgeKey(bays, e)) return "Openings go in a building’s walls: draw a Room or Floor first";
  if (here.style === "none" && !isOutline(bays, e) && !buildsWall) return "No wall here: draw a Wall first, then the opening in it";
  if (corner) {
    const n = nextAlong(e);
    const there = edgeAt(storey, bays, n);
    if (!canonicalEdgeKey(bays, n) || insideOf(bays, n) !== insideOf(bays, e) || there.style === "none" && !isOutline(bays, n) && !buildsWall) return "At a corner the wall must go on past it: this one ends here";
  }
  if (!styleFits(style, corner ? BAY : BAY / 2)) return corner ? "Too wide for two bays of wall" : "Too wide for one bay: put it at a bay corner (it then spans two bays)";
  if (storey.z < 0 && isOutline(bays, e) && WINDOW_STYLES.has(style)) return "A basement’s outer walls hold back the ground: no windows (a door or arch leads to a basement beside it)";
  return null;
}
const WINDOW_STYLES = /* @__PURE__ */ new Set(["window", "window_arched", "window_sash", "windows", "slit"]);
const passable = (style) => !!PORT_KIND[style] || style === "open";
function stairBays(s) {
  return socketBays(s);
}
function stairwells(b) {
  const out = /* @__PURE__ */ new Map();
  for (const st of b.storeys)
    for (const s of st.stairs ?? [])
      for (let k = 1; k <= (s.storeys ?? 1); k++) {
        const set = out.get(st.z + k) ?? /* @__PURE__ */ new Set();
        for (const [x, y] of wellBays(s)) set.add(bayKey(x, y));
        out.set(st.z + k, set);
      }
  return out;
}
function bayRects(bays) {
  const left = new Set(bays);
  const sorted = [...left].map(parseBay).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const out = [];
  for (const [x, y] of sorted) {
    if (!left.has(bayKey(x, y))) continue;
    let x1 = x;
    while (left.has(bayKey(x1 + 1, y))) x1++;
    let y1 = y;
    const rowFull = (yy) => {
      for (let xx = x; xx <= x1; xx++) if (!left.has(bayKey(xx, yy))) return false;
      return true;
    };
    while (rowFull(y1 + 1)) y1++;
    for (let yy = y; yy <= y1; yy++) for (let xx = x; xx <= x1; xx++) left.delete(bayKey(xx, yy));
    out.push([x, y, x1, y1]);
  }
  return out;
}
const TRIM_PROUD = 0.2;
function trimReaches(style, half, h, wall) {
  if (style === "open") return [];
  return edgeTrimBoxes(style, half, h, true, "all", { wall, bare: true, frames: "both" }).map((p) => {
    const t = p.tilt ?? 0;
    return { mid: (p.u0 + p.u1) / 2, reach: (p.u1 - p.u0) / 2 * Math.abs(Math.cos(t)) + (p.y1 - p.y0) / 2 * Math.abs(Math.sin(t)) };
  });
}
function fitAlong(o, a, b, h, wall) {
  if (o.style === "open") return o.at;
  let reach = 0;
  for (const p of trimReaches(o.style, o.half, h, wall)) reach = Math.max(reach, Math.abs(p.mid) + p.reach);
  return 2 * reach <= b - a ? Math.min(Math.max(o.at, a + reach), b - reach) : (a + b) / 2;
}
const DOOR_LEAF = { door: void 0, door_arched: "arched" };
const PORT_KIND = {
  door: "door",
  door_arched: "door",
  door_room: "door",
  wide: "opening",
  arch: "opening",
  arch_segmental: "opening",
  arch_round: "opening",
  arch_twin: "opening",
  arch_grand: "opening",
  gate_arch: "opening",
  broken: "opening",
  none: "opening"
};
const ruleOn = (b, rule) => !b.off?.includes(rule);
function deriveBuilding(b, leave) {
  const parts = [];
  const rules = [];
  const add = (rule, ...ps) => {
    for (const q of ps) {
      parts.push(q);
      rules.push(rule);
    }
  };
  const wells = stairwells(b);
  const byZ = new Map(b.storeys.map((s) => [s.z, s]));
  const baysOf = (z) => new Set(byZ.get(z)?.bays ?? []);
  const ports = /* @__PURE__ */ new Map();
  const T = BUILD_WALL;
  const postPieces = [];
  const postList = [];
  const zsAll = b.storeys.filter((s) => s.bays.length).map((s) => s.z);
  const topY = (Math.max(...zsAll, 0) + 1 + (b.roof === "none" ? 0 : 1)) * STOREY;
  for (const st of [...b.storeys].sort((p, q) => p.z - q.z)) {
    const bays = new Set(st.bays);
    if (!bays.size) continue;
    const left = leave?.get(st.z);
    const y0 = st.z * STOREY;
    const above = baysOf(st.z + 1);
    const aboveBare = new Set(byZ.get(st.z + 1)?.noFloor ?? []);
    const aboveFloored = (k) => above.has(k) && !aboveBare.has(k);
    const well = wells.get(st.z) ?? /* @__PURE__ */ new Set();
    const bare = new Set(st.noFloor ?? []);
    for (const [x0, yy0, x1, yy1] of bayRects([...bays].filter((k) => !well.has(k) && !bare.has(k)))) {
      const w = (x1 - x0 + 1) * BAY;
      const d = (yy1 - yy0 + 1) * BAY;
      add("floor", block((x0 - 1) * BAY + w / 2, y0 - BUILD_SLAB, (yy0 - 1) * BAY + d / 2, w, BUILD_SLAB, d, "floor"));
    }
    const covered = ceilingBays(st, bays, b.roof !== "none" && ruleOn(b, "ceilings"));
    const slabOver = (k) => aboveFloored(k) ? !(wells.get(st.z + 1)?.has(k) ?? false) : covered.has(k);
    const edges = /* @__PURE__ */ new Map();
    for (const k of bays) {
      const [x, y] = parseBay(k);
      for (const s of SIDES$1) {
        const e = gridEdgeOf(x, y, s);
        edges.set(gridEdgeKey(e), e);
      }
    }
    const runs = [];
    const taken = /* @__PURE__ */ new Set();
    const sortedEdges = [...edges.values()].sort((p, q) => p.o === q.o ? p.y - q.y || p.x - q.x : p.o === "h" ? -1 : 1);
    for (const e of sortedEdges) {
      const gk = gridEdgeKey(e);
      if (taken.has(gk)) continue;
      const here = edgeAt(st, bays, e);
      if (here.style === "none") continue;
      if (left?.has(gk)) continue;
      const side = insideOf(bays, e);
      let span = [e, e];
      let opening;
      if (here.style !== "wall") {
        const half = here.corner ? BAY : BAY / 2;
        const n = nextAlong(e);
        const ok = here.corner ? !openingRefusal(st, e, here.style, true) : styleFits(here.style, half);
        if (ok && here.corner) {
          span = [e, n];
          taken.add(gridEdgeKey(n));
        }
        if (ok) opening = { style: here.style, at: 0, half };
      }
      taken.add(gk);
      const [first, last] = span;
      const line = (first.o === "h" ? first.y : first.x) * BAY - BAY;
      const a = ((first.o === "h" ? first.x : first.y) - 1) * BAY;
      const bEnd = (last.o === "h" ? last.x : last.y) * BAY;
      const [c0, c1] = side === 1 ? [line - T, line] : side === -1 ? [line, line + T] : [line - T / 2, line + T / 2];
      if (opening) opening.at = (a + bEnd) / 2;
      const [ba, bb] = gridEdgeBays(first);
      const [ba2, bb2] = gridEdgeBays(last);
      const under = [ba, bb, ba2, bb2].filter(([x, y]) => bays.has(bayKey(x, y))).some(([x, y]) => slabOver(bayKey(x, y)));
      runs.push({ o: first.o, a, b: bEnd, c0, c1, y: y0, h: under ? STOREY - BUILD_SLAB : STOREY, style: opening ? opening.style : "wall", ga: a, gb: bEnd, line, ...opening ? { opening } : {} });
      if (side !== 0) {
        const kind = PORT_KIND[opening ? opening.style : here.style];
        if (kind) {
          for (const g of span) {
            const [inBay] = gridEdgeBays(g).filter(([x, y]) => bays.has(bayKey(x, y)));
            if (!inBay) continue;
            const cell = [Math.floor(inBay[0] / 2), Math.floor(inBay[1] / 2)];
            const key = `${cell.join()},${st.z}:${inBay[2]}`;
            const prev = ports.get(key);
            if (!prev || prev.kind === "opening" && kind === "door") ports.set(key, { side: inBay[2], cell, level: st.z, kind });
          }
        }
      }
    }
    const hRuns = runs.filter((r) => r.o === "h");
    const cut = /* @__PURE__ */ new Map();
    for (const r of runs) {
      if (r.o !== "v") continue;
      const [a0, b0] = [r.a, r.b];
      for (const h of hRuns) {
        if (!(h.a < r.c1 - 1e-6 && h.b > r.c0 + 1e-6)) continue;
        if (LOW_EDGES.has(h.style) && !LOW_EDGES.has(r.style)) {
          const [ha, hb] = [h.a, h.b];
          if (r.c0 <= h.a + 1e-6 && r.c1 > h.a + 1e-6 && r.a < h.c1 - 1e-6 && r.b > h.c0 + 1e-6) h.a = Math.max(h.a, r.c1);
          if (r.c1 >= h.b - 1e-6 && r.c0 < h.b - 1e-6 && r.a < h.c1 - 1e-6 && r.b > h.c0 + 1e-6) h.b = Math.min(h.b, r.c0);
          if (h.a > ha || h.b < hb) cut.set(h, { a: h.a > ha || !!cut.get(h)?.a, b: h.b < hb || !!cut.get(h)?.b });
          continue;
        }
        if (h.c0 <= r.a + 1e-6 && h.c1 > r.a + 1e-6) r.a = Math.max(r.a, h.c1);
        if (h.c1 >= r.b - 1e-6 && h.c0 < r.b - 1e-6) r.b = Math.min(r.b, h.c0);
      }
      if (r.a > a0 || r.b < b0) cut.set(r, { a: r.a > a0, b: r.b < b0 });
    }
    const joints = storeyJoints(bays, runs, (k) => !bare.has(k) || covered.has(k));
    const look = buildingPostLook(b);
    const specs = [];
    const has = (k) => bays.has(k);
    for (const j of joints.values()) {
      const chosen = st.posts?.[j.key] ?? (j.auto ? look : void 0);
      if (j.inOpening) continue;
      postList.push({ z: st.z, key: j.key, look: chosen && chosen !== "none" ? chosen : null, auto: j.auto, joint: true });
      if (!chosen || chosen === "none") continue;
      specs.push(postSpec(j, chosen, y0, (k) => slabOver(k), has, topY));
    }
    for (const [k, v] of Object.entries(st.posts ?? {})) {
      if (v === "none" || joints.has(k)) continue;
      const [X, Y] = parseBay(k);
      const quads = cornerBays(X, Y);
      if (!quads.some((q) => bays.has(q))) continue;
      postList.push({ z: st.z, key: k, look: v, auto: false, joint: false });
      specs.push(postSpec({ key: k, X, Y, arms: [], inside: quads.filter((q) => bays.has(q)) }, v, y0, (q) => bays.has(q) && slabOver(q), has, topY));
    }
    const built = buildPosts(specs, Math.min(POST_BUDGET - postPieces.length, MAX_PARTS - parts.length - (b.things?.length ?? 0) - 64));
    built.forEach((q, i) => {
      for (const a of joints.get(specs[i].key)?.arms ?? []) {
        if (a.dir === "E") a.r.a = Math.max(a.r.a, q.reach.x1);
        if (a.dir === "W") a.r.b = Math.min(a.r.b, q.reach.x0);
        if (a.dir === "N") a.r.a = Math.max(a.r.a, q.reach.z1);
        if (a.dir === "S") a.r.b = Math.min(a.r.b, q.reach.z0);
      }
      postPieces.push(...q.pieces);
    });
    const posts = built.map((q) => q.plan);
    for (const r of runs) {
      if (!r.opening || WHOLE_SIDE.has(r.opening.style)) continue;
      let lo = r.a;
      let hi = r.b;
      for (const p of runs) {
        if (p.o === r.o || !(p.a < r.c1 + TRIM_PROUD && p.b > r.c0 - TRIM_PROUD)) continue;
        if (!(p.c1 > lo + 1e-6 && p.c0 < hi - 1e-6)) continue;
        if (r.opening.at >= (p.c0 + p.c1) / 2) lo = Math.max(lo, p.c1);
        else hi = Math.min(hi, p.c0);
      }
      for (const q of posts) {
        const [u0, u1, v0, v1] = r.o === "h" ? [q.x0, q.x1, q.z0, q.z1] : [q.z0, q.z1, q.x0, q.x1];
        if (!(v0 < r.c1 + TRIM_PROUD && v1 > r.c0 - TRIM_PROUD) || !(u1 > lo + 1e-6 && u0 < hi - 1e-6)) continue;
        if (r.opening.at >= (u0 + u1) / 2) lo = Math.max(lo, u1);
        else hi = Math.min(hi, u0);
      }
      if (cut.has(r) || lo > r.a || hi < r.b) {
        r.opening.at = r3(fitAlong(r.opening, lo, hi, r.h, r.c1 - r.c0));
      }
      const ends = cut.get(r);
      const atLo = lo > r.a || !!ends?.a;
      const atHi = hi < r.b || !!ends?.b;
      let cutLo = r.a;
      let cutHi = r.b;
      for (const p of trimReaches(r.opening.style, r.opening.half, r.h, r.c1 - r.c0)) {
        const m = r.opening.at + p.mid;
        if (atLo && m - p.reach < lo - 1e-3 && m < r.opening.at) cutLo = Math.max(cutLo, Math.min(m + 0.01, r.opening.at));
        if (atHi && m + p.reach > hi + 1e-3 && m > r.opening.at) cutHi = Math.min(cutHi, Math.max(m - 0.01, r.opening.at));
      }
      if (cutLo > r.a || cutHi < r.b) r.split = [Math.ceil(cutLo * 500 - 1e-6) / 500, Math.floor(cutHi * 500 + 1e-6) / 500];
    }
    for (const r of runs) {
      const len = r.b - r.a;
      if (len <= 1e-6) continue;
      const mid = (r.a + r.b) / 2;
      const across = (r.c0 + r.c1) / 2;
      const thick = r.c1 - r.c0;
      const [px, pz, w, d] = r.o === "h" ? [mid, across, len, thick] : [across, mid, thick, len];
      const opening = r.opening;
      const [s0, s1] = r.split ?? [r.a, r.b];
      const piece = (u0, u1, extra = {}) => {
        const m2 = (u0 + u1) / 2;
        const [x, z, bw, bd] = r.o === "h" ? [m2, across, u1 - u0, thick] : [across, m2, thick, u1 - u0];
        add(r.opening ? "opening" : "wall", block(x, r.y, z, bw, r.h, bd, "stone", extra));
        return m2;
      };
      if (s0 > r.a + 1e-6) piece(r.a, s0);
      const m = r.split ? (s0 + s1) / 2 : mid;
      const whole = opening && WHOLE_SIDE.has(opening.style);
      const ends = whole ? capEnds(r, runs) : null;
      const doorways = opening ? [whole ? { style: opening.style, at: 0, half: r3(Math.max(0.5, len / 2)), ...ends ? { ends: [r3(ends[0] - m), r3(ends[1] - m)] } : {} } : { style: opening.style, at: r3(opening.at - m), half: opening.half }] : void 0;
      if (r.split) piece(s0, s1, doorways ? { doorways } : {});
      else add(r.opening ? "opening" : "wall", block(px, r.y, pz, w, r.h, d, "stone", doorways ? { doorways } : {}));
      if (s1 < r.b - 1e-6) piece(s1, r.b);
      if (opening && opening.style in DOOR_LEAF) {
        const [dx, dz] = r.o === "h" ? [opening.at, across] : [across, opening.at];
        const style = DOOR_LEAF[opening.style];
        const door = { kind: "door", position: [r3(dx), r3(r.y), r3(dz)], yaw: r.o === "h" ? 0 : Math.PI / 2, startOpen: false, locked: false, auto: true, ...style ? { style } : {} };
        add("door", door);
      }
    }
    const roof = [...bays].filter((k) => !aboveFloored(k) && covered.has(k));
    if (roof.length) {
      const top = y0 + STOREY;
      const rects = bayRects(roof);
      for (const [x0, yy0, x1, yy1] of rects) {
        const w = (x1 - x0 + 1) * BAY;
        const d = (yy1 - yy0 + 1) * BAY;
        add("ceiling", block((x0 - 1) * BAY + w / 2, top - BUILD_SLAB, (yy0 - 1) * BAY + d / 2, w, BUILD_SLAB, d, "roof"));
      }
      const pitched = b.roof === "gable" || b.roof === "hip" || b.roof === "lean_to" || b.roof === "cone" ? b.roof : null;
      if (b.roof !== "none" && (!pitched || pitched === "cone")) add("parapet", ...parapets(roof, above, top, left));
      if (pitched) {
        for (const [x0, yy0, x1, yy1] of rects) add("roof", ...roofShape(pitched, { x0: (x0 - 1) * BAY, x1: x1 * BAY, z0: (yy0 - 1) * BAY, z1: yy1 * BAY }, top));
      }
    }
    for (const s of st.stairs ?? []) add("stair", ...stairLayout(s, y0).parts);
    if (ruleOn(b, "rails")) add("rail", ...wellRails(b, st, bays, y0, (k) => slabOver(k)));
  }
  add("corner", ...postPieces);
  const props = ruleOn(b, "supports") ? supportParts(b) : { parts: [], low: Infinity };
  add("support", ...props.parts);
  for (const t of b.things ?? []) add("thing", structuredClone(t));
  const cells = /* @__PURE__ */ new Map();
  for (const st of b.storeys) for (const k of st.bays) {
    const [x, y] = parseBay(k);
    const c = [Math.floor(x / 2), Math.floor(y / 2)];
    cells.set(c.join(), c);
  }
  const zs = b.storeys.filter((s) => s.bays.length).map((s) => s.z);
  return {
    parts,
    // (The roof's parapet stands on the level above the top storey: the levels reach it. The cells claimed on the map
    // are the storeys' own, setPieceFootprint.)
    // (Supports reach down to the datum under a storey standing in the air: the levels they stand in too.)
    footprint: { cells: [...cells.values()].sort((p, q) => p[1] - q[1] || p[0] - q[0]), levels: [Math.min(...zs, Math.floor(props.low / STOREY + 1e-6)), Math.max(...zs) + (b.roof === "none" ? 0 : 1)] },
    ports: [...ports.values()].sort((p, q) => p.level - q.level || p.cell[1] - q.cell[1] || p.cell[0] - q.cell[0] || p.side.localeCompare(q.side)),
    posts: postList,
    rules
  };
}
function ceilingBays(st, bays, rooms = true) {
  const out = rooms ? enclosedBays(st, bays) : /* @__PURE__ */ new Set();
  for (const k of st.noFloor ?? []) out.delete(k);
  for (const k of st.ceiling ?? []) if (bays.has(k)) out.add(k);
  for (const k of st.noCeiling ?? []) out.delete(k);
  return out;
}
function enclosedBays(st, bays) {
  const out = /* @__PURE__ */ new Set();
  const seen = /* @__PURE__ */ new Set();
  for (const start of [...bays].sort()) {
    if (seen.has(start)) continue;
    const room = [];
    let walled = false;
    const todo = [start];
    seen.add(start);
    while (todo.length) {
      const k = todo.pop();
      room.push(k);
      const [x, y] = parseBay(k);
      for (const s of SIDES$1) {
        const e = gridEdgeOf(x, y, s);
        const style = edgeAt(st, bays, e).style;
        if (isOutline(bays, e)) {
          if (style !== "none" && !LOW_EDGES.has(style)) walled = true;
          continue;
        }
        if (style !== "none") continue;
        const n = bayKey(x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1]);
        if (!seen.has(n)) {
          seen.add(n);
          todo.push(n);
        }
      }
    }
    if (walled) for (const k of room) out.add(k);
  }
  return out;
}
function parapets(roof, above, top, left) {
  const t = PARAPET.thickness;
  const roofSet = new Set(roof);
  const bays = roofSet;
  const segs = [];
  for (const k of roofSet) {
    const [x, y] = parseBay(k);
    for (const s of SIDES$1) {
      const e = gridEdgeOf(x, y, s);
      if (!isOutline(bays, e) || above.has(bayKey(x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1])) || left?.has(gridEdgeKey(e))) continue;
      const side = insideOf(bays, e);
      segs.push({ o: e.o, line: e.o === "h" ? e.y : e.x, side, from: e.o === "h" ? e.x : e.y });
    }
  }
  const runs = [];
  const groups = /* @__PURE__ */ new Map();
  for (const s of segs) {
    const k = `${s.o}|${s.line}|${s.side}`;
    (groups.get(k) ?? groups.set(k, []).get(k)).push(s.from);
  }
  for (const [k, froms] of [...groups].sort(([a], [b]) => a < b ? -1 : 1)) {
    const [o, lineS, sideS] = k.split("|");
    const line = Number(lineS) * BAY - BAY;
    const side = Number(sideS);
    const [c0, c1] = side === 1 ? [line - t, line] : [line, line + t];
    froms.sort((a, b) => a - b);
    let start = froms[0];
    let prev = start;
    const flush = () => runs.push({ o, a: (start - 1) * BAY, b: prev * BAY, c0, c1, side });
    for (const f of froms.slice(1)) {
      if (f === prev + 1) prev = f;
      else {
        flush();
        start = prev = f;
      }
    }
    flush();
  }
  const hRuns = runs.filter((r) => r.o === "h");
  for (const r of runs) {
    if (r.o !== "v") continue;
    for (const h of hRuns) {
      if (!(h.a < r.c1 - 1e-6 && h.b > r.c0 + 1e-6)) continue;
      if (h.c0 <= r.a + 1e-6 && h.c1 > r.a + 1e-6) r.a = Math.max(r.a, h.c1);
      if (h.c1 >= r.b - 1e-6 && h.c0 < r.b - 1e-6) r.b = Math.min(r.b, h.c0);
    }
  }
  const kept = runs.filter((r) => r.b - r.a > 1e-6);
  return kept.flatMap((r) => {
    const mid = (r.a + r.b) / 2;
    const across = (r.c0 + r.c1) / 2;
    const [lo0, hi0] = joinEnds(r, kept, () => COPING.proud);
    const [lo, hi] = [Math.max(lo0, r.a), Math.min(hi0, r.b)];
    const [k0, k1] = r.side === 1 ? [r.c0 - COPING.proud, r.c1] : [r.c0, r.c1 + COPING.proud];
    const cm = (lo + hi) / 2;
    const ca = (k0 + k1) / 2;
    const [ct, cl] = [k1 - k0, hi - lo];
    const yc = top + PARAPET.height;
    return r.o === "h" ? [block(mid, top, across, r.b - r.a, PARAPET.height, r.c1 - r.c0, "stone"), block(cm, yc, ca, cl, COPING.height, ct, "trim")] : [block(across, top, mid, r.c1 - r.c0, PARAPET.height, r.b - r.a, "stone"), block(ca, yc, cm, ct, COPING.height, cl, "trim")];
  });
}
function flooredOn(st, well, k) {
  return !!st && st.bays.includes(k) && !(st.noFloor ?? []).includes(k) && !(well?.has(k) ?? false);
}
function stairArrival(b, from, s) {
  const top = from + (s.storeys ?? 1);
  const st = b.storeys.find((q) => q.z === top);
  const well = stairwells(b).get(top);
  for (const [x, y] of stairExits(s)) if (flooredOn(st, well, bayKey(x, y))) return bayKey(x, y);
  return null;
}
function wellRails(b, st, bays, y0, slabOver) {
  const out = [];
  const well = stairwells(b).get(st.z);
  if (!well?.size) return out;
  const bare = new Set(st.noFloor ?? []);
  const arrivals = /* @__PURE__ */ new Set();
  for (const s2 of b.storeys)
    for (const s of s2.stairs ?? []) {
      if (s2.z + (s.storeys ?? 1) !== st.z) continue;
      const a = stairArrival(b, s2.z, s);
      if (!a) continue;
      const [tx, ty] = stairTopBay(s);
      const from = [[tx, ty], ...stairBays(s)];
      for (const [x, y] of from) {
        const side = SIDES$1.find((q) => bayKey(x + SIDE_DIRS[q][0], y + SIDE_DIRS[q][1]) === a);
        if (!side) continue;
        arrivals.add(gridEdgeKey(gridEdgeOf(x, y, side)));
        break;
      }
    }
  const seen = /* @__PURE__ */ new Set();
  for (const k of [...well].sort()) {
    const [x, y] = parseBay(k);
    for (const side of SIDES$1) {
      const n = bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]);
      if (!bays.has(n) || well.has(n) || bare.has(n)) continue;
      const e = gridEdgeOf(x, y, side);
      const gk = gridEdgeKey(e);
      if (seen.has(gk) || arrivals.has(gk)) continue;
      seen.add(gk);
      if (edgeAt(st, bays, e).style !== "none") continue;
      const line = (e.o === "h" ? e.y : e.x) * BAY - BAY;
      const a = ((e.o === "h" ? e.x : e.y) - 1) * BAY;
      const [first] = gridEdgeBays(e);
      const side1 = bayKey(first[0], first[1]) === n ? 1 : -1;
      out.push(stairRail(e.o, line, a + 0.1, a + BAY - 0.1, side1, y0, slabOver(n) ? STOREY - BUILD_SLAB : STOREY));
    }
  }
  return out;
}
function supportParts(b) {
  const out = [];
  let low = Infinity;
  const byZ = new Map(b.storeys.map((s) => [s.z, s]));
  const wells = stairwells(b);
  const timber = buildingPostLook(b) === "timber";
  const role = timber ? "wood" : "stone";
  const P = timber ? SUPPORT.post : 0.45;
  const minZ = Math.min(...b.storeys.filter((s) => s.bays.length).map((s) => s.z));
  for (const st of [...b.storeys].sort((p, q) => p.z - q.z)) {
    if (st.z < 1 || !st.bays.length) continue;
    const below = new Set(byZ.get(st.z - 1)?.bays ?? []);
    const hanging = new Set(st.bays.filter((k) => !below.has(k) && flooredOn(st, wells.get(st.z), k)));
    if (!hanging.size) continue;
    const under = st.z * STOREY - BUILD_SLAB;
    const corners = /* @__PURE__ */ new Map();
    for (const k of hanging) {
      const [x, y] = parseBay(k);
      for (const X of [x, x + 1]) for (const Y of [y, y + 1]) corners.set(bayKey(X, Y), [X, Y]);
    }
    const hang = (X, Y) => hanging.has(bayKey(X, Y));
    for (const [X, Y] of [...corners.values()].sort((p, q) => p[1] - q[1] || p[0] - q[0])) {
      const quad = cornerBays(X, Y);
      const n = quad.filter((q) => hanging.has(q)).length;
      if (n === 4 || quad.some((q) => below.has(q))) continue;
      const east = hang(X, Y - 1) || hang(X, Y);
      const west = hang(X - 1, Y - 1) || hang(X - 1, Y);
      const north = hang(X - 1, Y) || hang(X, Y);
      const south = hang(X - 1, Y - 1) || hang(X, Y - 1);
      const I = Math.max(P, SUPPORT.footing[0]);
      const px = (X - 1) * BAY + (east && !west ? 1 : west && !east ? -1 : 0) * I / 2;
      const pz = (Y - 1) * BAY + (north && !south ? 1 : south && !north ? -1 : 0) * I / 2;
      let foot = 0;
      for (let z2 = st.z - 2; z2 >= Math.max(0, minZ); z2--) {
        if (quad.some((q) => flooredOn(byZ.get(z2), wells.get(z2), q))) {
          foot = z2 * STOREY;
          break;
        }
      }
      const drop = under - foot;
      if (drop < 0.3) continue;
      low = Math.min(low, foot);
      out.push(block(px, foot, pz, P, drop, P, role));
      if (foot === 0) out.push(block(px, 0, pz, SUPPORT.footing[0], 0.15, SUPPORT.footing[0], "stone"));
      const kneeLow = under - SUPPORT.beam[1] - SUPPORT.knee;
      if (drop > SUPPORT.kneeDrop && kneeLow - foot >= SUPPORT.braceClear) {
        const arms = [
          [1, 0, hang(X, Y - 1) !== hang(X, Y)],
          [-1, 0, hang(X - 1, Y - 1) !== hang(X - 1, Y)],
          [0, 1, hang(X - 1, Y) !== hang(X, Y)],
          [0, -1, hang(X - 1, Y - 1) !== hang(X, Y - 1)]
        ];
        for (const [ax, az, on] of arms) {
          if (!on) continue;
          const t = SUPPORT.brace;
          const a = [px + ax * (P / 2), kneeLow, pz + az * (P / 2)];
          const e = [px + ax * (P / 2 + SUPPORT.knee), under - SUPPORT.beam[1], pz + az * (P / 2 + SUPPORT.knee)];
          out.push(slopeSlab(a, e, t, t, ax ? "x" : "z", role));
        }
      }
    }
    const runs = /* @__PURE__ */ new Map();
    for (const k of hanging) {
      const [x, y] = parseBay(k);
      for (const side of SIDES$1) {
        if (hang(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1])) continue;
        const e = gridEdgeOf(x, y, side);
        const key = `${e.o}|${e.o === "h" ? e.y : e.x}|${side}`;
        (runs.get(key) ?? runs.set(key, []).get(key)).push(e.o === "h" ? e.x : e.y);
      }
    }
    const [bw, bh] = [SUPPORT.beam[0], SUPPORT.beam[1]];
    for (const [key, froms] of [...runs].sort(([p], [q]) => p < q ? -1 : 1)) {
      const [o, lineS, side] = key.split("|");
      const line = Number(lineS) * BAY - BAY;
      const inset = Math.max(P, SUPPORT.footing[0]) / 2;
      const c = side === "N" || side === "E" ? line - inset : line + inset;
      froms.sort((p, q) => p - q);
      let start = froms[0];
      let prev = start;
      const flush = () => {
        const [a, e] = [(start - 1) * BAY, prev * BAY];
        out.push(o === "h" ? block((a + e) / 2, under - bh, c, e - a, bh, bw, role) : block(c, under - bh, (a + e) / 2, bw, bh, e - a, role));
      };
      for (const f of froms.slice(1)) {
        if (f === prev + 1) prev = f;
        else {
          flush();
          start = prev = f;
        }
      }
      flush();
    }
  }
  return { parts: out, low };
}
function buildingDefinition(id, displayName, building) {
  const d = deriveBuilding(building);
  return {
    id,
    displayName,
    family: "building",
    category: "My buildings",
    packs: [],
    footprint: d.footprint,
    mirror: "free",
    ports: d.ports,
    parts: d.parts,
    building
  };
}
const isBuilding = (def) => !!def?.building;
function buildingSize(b) {
  const all = b.storeys.flatMap((s) => s.bays.map(parseBay));
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  return { bays: all.length, storeys: b.storeys.filter((s) => s.bays.length).length, width: all.length ? Math.max(...xs) - Math.min(...xs) + 1 : 0, depth: all.length ? Math.max(...ys) - Math.min(...ys) + 1 : 0 };
}
const CELL = 2 * BAY;
const SIDES = ["N", "E", "S", "W"];
function bayOnMap(p, fx, fy) {
  const [ox, oy] = p.bay ?? [0, 0];
  const [rx, rz] = rotateXZ(fx * BAY - BAY / 2, fy * BAY - BAY / 2, p.rotation);
  return [Math.round((p.x * CELL + ox * BAY + rx + BAY / 2) / BAY), Math.round((p.y * CELL + oy * BAY + rz + BAY / 2) / BAY)];
}
function edgeKind(st, bays, e) {
  const here = edgeAt(st, bays, e);
  if (here.style === "none") return "none";
  if (here.style !== "wall") return "opening";
  const prev = e.o === "h" ? { o: "h", x: e.x - 1, y: e.y } : { o: "v", x: e.x, y: e.y - 1 };
  const there = edgeAt(st, bays, prev);
  return there.corner && there.style !== "wall" && there.style !== "none" && gridEdgeKey(nextAlong(prev)) === gridEdgeKey(e) ? "opening" : "wall";
}
function edgesLeftToNeighbours(placements, pieces) {
  const out = /* @__PURE__ */ new Map();
  const owners = /* @__PURE__ */ new Map();
  const buildings = [];
  placements.forEach((p, index) => {
    const b = pieces.get(p.piece)?.building;
    if (!b || p.mirror) return;
    buildings.push({ index, p, b });
    for (const st of b.storeys) {
      const bays = new Set(st.bays);
      for (const k of st.bays) {
        const [mx, my] = bayOnMap(p, ...parseBay(k));
        const key = `${mx},${my},${p.z + st.z}`;
        if (!owners.has(key)) owners.set(key, { index, p, st, bays, frame: k });
      }
    }
  });
  if (buildings.length < 2) return out;
  for (const { index, p, b } of buildings) {
    for (const st of b.storeys) {
      const bays = new Set(st.bays);
      for (const k of st.bays) {
        const [x, y] = parseBay(k);
        for (const s of SIDES) {
          const [dx, dy] = SIDE_DIRS[s];
          if (bays.has(bayKey(x + dx, y + dy))) continue;
          const [mx, my] = bayOnMap(p, x, y);
          const ms = rotateSide(s, p.rotation);
          const n = owners.get(`${mx + SIDE_DIRS[ms][0]},${my + SIDE_DIRS[ms][1]},${p.z + st.z}`);
          if (!n || n.p.id === p.id) continue;
          const e = gridEdgeOf(x, y, s);
          const mine = edgeKind(st, bays, e);
          if (mine === "none") continue;
          const [nx, ny] = parseBay(n.frame);
          const back = rotateSide(rotateSide(ms, 2), (4 - n.p.rotation) % 4);
          const theirs = edgeKind(n.st, n.bays, gridEdgeOf(nx, ny, back));
          const leave = theirs === "none" ? false : mine === theirs ? n.index < index : theirs === "opening";
          if (!leave) continue;
          const byZ = out.get(p.id) ?? out.set(p.id, /* @__PURE__ */ new Map()).get(p.id);
          (byZ.get(st.z) ?? byZ.set(st.z, /* @__PURE__ */ new Set()).get(st.z)).add(gridEdgeKey(e));
        }
      }
    }
  }
  return out;
}
const leftCache = /* @__PURE__ */ new WeakMap();
function withEdgesLeft(def, left) {
  if (!left?.size || !def.building) return def;
  const key = [...left].sort(([a], [b]) => a - b).map(([z, s]) => `${z}:${[...s].sort().join(";")}`).join("|");
  let byKey = leftCache.get(def);
  if (!byKey) leftCache.set(def, byKey = /* @__PURE__ */ new Map());
  let hit = byKey.get(key);
  if (!hit) {
    hit = { ...def, parts: deriveBuilding(def.building, left).parts };
    byKey.set(key, hit);
  }
  return hit;
}
const STRUCTURE_FIT_BLEND = 6;
const BANK = 2;
const BANK_MAX = 40;
const STRUCTURE_UNDER = 0.05;
const LIFT_STEP = 0.05;
const LEVEL_CATCH = 0.16;
const smooth = (u) => u * u * (3 - 2 * u);
const isBuilt = (def) => !!def?.building;
const hasBasement = (def) => !!def?.building?.storeys.some((s) => s.z < 0 && s.bays.length);
const shapesGround = (p, def) => (p.ground === "fit" || p.ground === "cut") && isBuilt(def) || hasBasement(def);
const structureDatum = (p) => p.z * SET_PIECE_GRID.levelHeight + (p.lift ?? 0);
function seatAt(p, datum) {
  const L = SET_PIECE_GRID.levelHeight;
  const steps = Math.round(datum / LIFT_STEP);
  let z = Math.floor(steps * LIFT_STEP / L + 1e-9);
  let lift = Math.round(steps - z * L / LIFT_STEP) * LIFT_STEP;
  if (lift >= L - 1e-6) {
    z += 1;
    lift = 0;
  }
  lift = Math.round(lift * 100) / 100 + 0;
  const { lift: _old, ...rest } = p;
  return lift > 0 ? { ...rest, z, lift } : { ...rest, z };
}
function groundStorey(b) {
  const zero = b.storeys.filter((s) => s.z === 0 && s.bays.length);
  if (zero.length) return zero;
  const up = b.storeys.filter((s) => s.z >= 0 && s.bays.length).sort((p, q) => p.z - q.z);
  return up.length ? [up[0]] : b.storeys.filter((s) => s.bays.length);
}
function rectsOf(p, def, bays) {
  const B = SET_PIECE_GRID.cellSize / 2;
  return bayRects(bays).map(([x0, y0, x1, y1]) => {
    const a = placePoint(p, def, [(x0 - 1) * B, 0, (y0 - 1) * B]);
    const b = placePoint(p, def, [x1 * B, 0, y1 * B]);
    return [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])];
  });
}
function structureFootprint(p, def) {
  const ground = groundStorey(def.building).flatMap((s) => rectsOf(p, def, s.bays));
  const basements = def.building.storeys.filter((s) => s.z < 0 && s.bays.length).map((s) => ({ z: s.z, rects: rectsOf(p, def, s.bays) }));
  return { ground, basements };
}
function seatCorners(p, def) {
  const B = SET_PIECE_GRID.cellSize / 2;
  const seen = /* @__PURE__ */ new Map();
  for (const s of groundStorey(def.building))
    for (const k of s.bays) {
      const [bx, by] = parseBay(k);
      for (const [cx, cy] of [[bx - 1, by - 1], [bx, by - 1], [bx - 1, by], [bx, by]]) {
        const key = `${cx},${cy}`;
        if (seen.has(key)) continue;
        const w = placePoint(p, def, [cx * B, 0, cy * B]);
        seen.set(key, [w[0], w[2]]);
      }
    }
  return [...seen.values()];
}
function snapHeight(t, p, def, at) {
  let sum = 0;
  let n = 0;
  let low = Infinity;
  let high = -Infinity;
  for (const [x, z] of seatCorners(p, def)) {
    const h = terrainHeightAt(t, x, z);
    if (h === null) continue;
    sum += h;
    n++;
    low = Math.min(low, h);
    high = Math.max(high, h);
  }
  if (!n) return null;
  const datum = at === "lowest" ? low : sum / n;
  const L = SET_PIECE_GRID.levelHeight;
  const level = Math.round(datum / L) * L;
  return { datum: Math.abs(datum - level) <= LEVEL_CATCH ? level + 0 : datum, low, high };
}
function reseated(t, p, def) {
  if (!t || p.seat?.mode !== "snap" || !isBuilt(def)) return p;
  const h = snapHeight(t, p, def, p.seat.at);
  if (!h) return p;
  const next = seatAt(p, h.datum);
  return next.z === p.z && (next.lift ?? 0) === (p.lift ?? 0) ? p : next;
}
function rectDistance(rects, x, z) {
  let best = Infinity;
  for (const [x0, z0, x1, z1] of rects) {
    const dx = Math.max(x0 - x, 0, x - x1);
    const dz = Math.max(z0 - z, 0, z - z1);
    best = Math.min(best, Math.hypot(dx, dz));
    if (best === 0) return 0;
  }
  return best;
}
function structurePad(t, p, def) {
  const out = { idx: [], h: [], cuts: [] };
  const mode = p.ground;
  const datum = structureDatum(p);
  const fp = structureFootprint(p, def);
  const L = SET_PIECE_GRID.levelHeight;
  for (const b of fp.basements) for (const [ax, az, bx, bz] of b.rects) out.cuts.push({ min: [ax, datum + b.z * L - 0.55, az], max: [bx, datum - 0.01, bz] });
  if (mode !== "fit" && mode !== "cut") return out;
  const rects = [...fp.ground, ...fp.basements.flatMap((b) => b.rects)];
  if (!rects.length) return out;
  const want = Math.floor((datum - STRUCTURE_UNDER - t.baseY) * 100);
  const s = t.spacing;
  const reach = mode === "fit" ? BANK_MAX : 0;
  const x0 = Math.min(...rects.map((r) => r[0])) - reach;
  const z0 = Math.min(...rects.map((r) => r[1])) - reach;
  const x1 = Math.max(...rects.map((r) => r[2])) + reach;
  const z1 = Math.max(...rects.map((r) => r[3])) + reach;
  const c0 = Math.max(0, Math.ceil((x0 - 1e-6 - t.origin[0]) / s));
  const c1 = Math.min(t.cols - 1, Math.floor((x1 + 1e-6 - t.origin[0]) / s));
  const r0 = Math.max(0, Math.ceil((z0 - 1e-6 - t.origin[1]) / s));
  const r1 = Math.min(t.rows - 1, Math.floor((z1 + 1e-6 - t.origin[1]) / s));
  for (let r = r0; r <= r1; r++) {
    const z = t.origin[1] + r * s;
    for (let c = c0; c <= c1; c++) {
      const x = t.origin[0] + c * s;
      const i = r * t.cols + c;
      const h = t.heights[i];
      const d = rectDistance(rects, x, z);
      let to = h;
      if (d <= 1e-6) to = mode === "fit" ? want : Math.min(h, want);
      else if (mode === "fit") {
        const over = Math.min(BANK_MAX, Math.max(STRUCTURE_FIT_BLEND, BANK * Math.abs(want - h) / 100));
        if (d >= over) continue;
        to = Math.round(h + (want - h) * smooth(1 - d / over));
      }
      if (to === h) continue;
      out.idx.push(i);
      out.h.push(to);
    }
  }
  return out;
}
const padCache = /* @__PURE__ */ new WeakMap();
function cachedPad(t, p, def) {
  const hit = padCache.get(p);
  if (hit && hit.def === def && hit.t === t) return hit.pad;
  const pad = structurePad(t, p, def);
  padCache.set(p, { def, t, pad });
  return pad;
}
const shapedCache = /* @__PURE__ */ new WeakMap();
function withStructureGround(t, placements, pieces) {
  const pads = [];
  for (const p of placements) {
    const def = pieces.get(p.piece);
    if (!isBuilt(def) || !shapesGround(p, def)) continue;
    const pad = cachedPad(t, p, def);
    if (pad.idx.length || pad.cuts.length) pads.push(pad);
  }
  if (!pads.length) return { terrain: t, cuts: [] };
  const key = pads.map((d) => `${d.idx.join(",")}|${d.h.join(",")}|${d.cuts.map((c) => `${c.min.join(",")},${c.max.join(",")}`).join(";")}`).join("#");
  const hit = shapedCache.get(t);
  if (hit?.key === key) return { terrain: hit.terrain, cuts: hit.cuts };
  let heights = null;
  const cuts = [];
  for (const d of pads) {
    if (d.idx.length) heights ??= [...t.heights];
    for (let k = 0; k < d.idx.length; k++) heights[d.idx[k]] = d.h[k];
    cuts.push(...d.cuts);
  }
  const terrain = heights ? { ...t, heights } : t;
  shapedCache.set(t, { key, terrain, cuts });
  return { terrain, cuts };
}
function groundThroughFloor(t, p, def) {
  const datum = structureDatum(p);
  const rects = structureFootprint(p, def).ground;
  const s = t.spacing;
  let most = 0;
  for (const [x0, z0, x1, z1] of rects) {
    const c0 = Math.max(0, Math.floor((x0 - t.origin[0]) / s) + 1);
    const c1 = Math.min(t.cols - 1, Math.ceil((x1 - t.origin[0]) / s) - 1);
    const r0 = Math.max(0, Math.floor((z0 - t.origin[1]) / s) + 1);
    const r1 = Math.min(t.rows - 1, Math.ceil((z1 - t.origin[1]) / s) - 1);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) most = Math.max(most, t.baseY + t.heights[r * t.cols + c] / 100 - datum);
  }
  return Math.round(most * 100) / 100;
}
function structureIssues(doc, pieces) {
  const out = [];
  for (const p of doc.setPieces ?? []) {
    const def = pieces.get(p.piece);
    if (!def) continue;
    if (p.lift && def.parts.some((x) => x.kind === "tile"))
      out.push({ severity: "warning", code: "structure.lift_tiles", message: `set piece ${p.id}: ${def.displayName}'s tiles stand on whole levels; its lift of ${p.lift} m moves only its other parts`, targetId: p.id });
    if (!doc.terrain || !isBuilt(def) || (p.ground ?? "none") !== "none" || !p.seat && p.ground !== "none") continue;
    const up = groundThroughFloor(doc.terrain, p, def);
    if (up > 0.1) out.push({ severity: "warning", code: "structure.ground", message: `${def.displayName} (${p.id}): the ground comes up through its ground floor by ${up.toFixed(2)} m (Ground: Leave). Ground Cut or Fit fixes it`, targetId: p.id });
  }
  return out;
}
function bakedTerrain(t, p, def) {
  if (!isBuilt(def)) return null;
  const pad = structurePad(t, { ...p, ground: "fit" }, def);
  if (!pad.idx.length) return null;
  const heights = [...t.heights];
  for (let k = 0; k < pad.idx.length; k++) heights[pad.idx[k]] = pad.h[k];
  return { ...t, heights };
}
const lookAsPack = (look) => ({ id: look.id, displayName: look.displayName, themes: [], roles: look.roles });
const lookCache = /* @__PURE__ */ new WeakMap();
function withMapLooks(doc, library2) {
  const looks = doc.lookDefs;
  if (!looks?.length) return library2;
  const hit = lookCache.get(looks);
  if (hit?.library === library2) return hit.out;
  const packs = new Map(library2.packs);
  for (const l of looks) if (!packs.has(l.id)) packs.set(l.id, lookAsPack(l));
  const out = { ...library2, packs };
  lookCache.set(looks, { library: library2, out });
  return out;
}
const SET_PIECE_GRID = { cellSize: 8, levelHeight: 4 };
const SET_PIECE_PLAYED_MAX = { tiles: 4096, entities: RESOURCE_BUDGETS.entities };
const setPiecePartId = (placementId, index) => `sp_${placementId}_${index}`;
function piecesFor(doc, library2) {
  if (!doc.setPieceDefs?.length) return library2.pieces;
  const out = new Map(library2.pieces);
  for (const d of doc.setPieceDefs) if (!out.has(d.id)) out.set(d.id, d);
  return out;
}
function mirrorWidth(def) {
  const xs = def.footprint.cells.map((c) => c[0]);
  return Math.min(...xs) + Math.max(...xs);
}
const MIRROR_SIDE = { N: "N", E: "W", S: "S", W: "E" };
function placeCell(p, def, dx, dy) {
  const mx = p.mirror ? mirrorWidth(def) - dx : dx;
  const [rx, ry] = rotateXZ(mx, dy, p.rotation);
  return [p.x + rx, p.y + ry];
}
const placeSide = (p, side) => rotateSide(p.mirror ? MIRROR_SIDE[side] : side, p.rotation);
const round6 = (v) => Math.round(v * 1e6) / 1e6 + 0;
const QUARTER = Math.PI / 2;
function snapYaw(yaw) {
  let y = yaw % (2 * Math.PI);
  if (y > Math.PI) y -= 2 * Math.PI;
  if (y <= -Math.PI) y += 2 * Math.PI;
  const k = Math.round(y / QUARTER);
  if (Math.abs(y - k * QUARTER) < 1e-6) return k === -2 ? Math.PI : k === 0 ? 0 : k * QUARTER;
  return round6(y);
}
function placePoint(p, def, at) {
  const { cellSize, levelHeight } = SET_PIECE_GRID;
  const mx = p.mirror ? mirrorWidth(def) * cellSize - at[0] : at[0];
  const [rx, rz] = rotateXZ(mx, at[2], p.rotation);
  const [ox, oz] = p.bay ?? [0, 0];
  const bay = cellSize / 2;
  return [round6(p.x * cellSize + rx + ox * bay), round6(p.z * levelHeight + (p.lift ?? 0) + at[1]), round6(p.y * cellSize + rz + oz * bay)];
}
const placeYaw = (p, yaw) => snapYaw((p.mirror ? -yaw : yaw) + p.rotation * QUARTER);
function setPieceFootprint(p, def) {
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  const claim = (x, y, z) => {
    const k = `${x},${y},${z}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push([x, y, z]);
  };
  if (def.building) {
    const { cellSize } = SET_PIECE_GRID;
    for (const s of def.building.storeys)
      for (const key of s.bays) {
        const [bx, by] = key.split(",").map(Number);
        const [x, , z] = placePoint(p, def, [(bx - 0.5) * (cellSize / 2), 0, (by - 0.5) * (cellSize / 2)]);
        claim(Math.round(x / cellSize), Math.round(z / cellSize), p.z + s.z);
      }
    if (out.length) return out;
  }
  const [l0, l1] = def.footprint.levels;
  const [ox, oy] = p.bay ?? [0, 0];
  for (const [dx, dy] of def.footprint.cells) {
    const [x0, y0] = placeCell(p, def, dx, dy);
    for (let ix = 0; ix <= ox; ix++) for (let iy = 0; iy <= oy; iy++) for (let dz = Math.min(l0, l1); dz <= Math.max(l0, l1); dz++) claim(x0 + ix, y0 + iy, p.z + dz);
  }
  return out;
}
function setPiecePorts(p, def) {
  return def.ports.map((port) => {
    const [x, y] = placeCell(p, def, port.cell[0], port.cell[1]);
    return { x, y, z: p.z + port.level, side: placeSide(p, port.side), kind: port.kind };
  });
}
const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
const boxKey = (b) => [b.min.map(r4).join(","), b.max.map(r4).join(","), r4(b.yaw ?? 0), r4(b.pitch ?? 0), r4(b.roll ?? 0), b.kind ?? "solid", b.surface ? `${b.surface.material}|${b.surface.tint ?? "-"}` : "-"].join(" ");
const mirrorBox = (b, axis) => ({
  ...b,
  min: [2 * axis - b.max[0], b.min[1], b.min[2]],
  max: [2 * axis - b.min[0], b.max[1], b.max[2]],
  ...b.yaw ? { yaw: -b.yaw } : {},
  ...b.roll ? { roll: -b.roll } : {}
});
const sameBag = (a, b) => a.length === b.length && [...a].sort().join("\n") === [...b].sort().join("\n");
const mirrorAxes = /* @__PURE__ */ new WeakMap();
function tileMirrorAxis(def) {
  const known = mirrorAxes.get(def);
  if (known !== void 0) return known;
  const result = (() => {
    if (def.model) return null;
    const xs = def.cells.map((c) => c[0]);
    const a2 = Math.min(...xs) + Math.max(...xs);
    const cell = (c) => `${c[0]},${c[1]},${c[2]}`;
    if (!sameBag(def.cells.map(cell), def.cells.map((c) => cell([a2 - c[0], c[1], c[2]])))) return null;
    const port = (p, m) => {
      const [cx, cy] = p.cell ?? [0, 0];
      return `${m ? MIRROR_SIDE[p.side] : p.side} ${p.level} ${m ? a2 - cx : cx},${cy}`;
    };
    if (!sameBag(def.ports.map((p) => port(p, false)), def.ports.map((p) => port(p, true)))) return null;
    const edges = Object.entries(def.edgeDefaults ?? {});
    const edge = ([k, v], m) => {
      if (!m) return `${k}=${v}`;
      const [c, s] = k.split(":");
      const [x, y, z] = c.split(",").map(Number);
      return `${a2 - x},${y},${z}:${MIRROR_SIDE[s]}=${v}`;
    };
    if (!sameBag(edges.map((e) => edge(e, false)), edges.map((e) => edge(e, true)))) return null;
    const axis = a2 * SET_PIECE_GRID.cellSize / 2;
    for (const list of [def.solids ?? [], def.extraFloors ?? []]) {
      if (!sameBag(list.map(boxKey), list.map((b) => boxKey(mirrorBox(b, axis))))) return null;
    }
    return a2;
  })();
  mirrorAxes.set(def, result);
  return result;
}
const DIAGONAL_SIDE = { N: "E", E: "N", S: "W", W: "S" };
const diagonalAxes = /* @__PURE__ */ new WeakMap();
const cornerKey = (corners) => corners.map((c) => c.map((v) => (Math.round(v * 1e3) / 1e3 + 0).toFixed(3)).join(",")).sort().join(" ");
const boxShape = (b, swap) => {
  const corners = boxCorners({ ...b, min: [...b.min], max: [...b.max] }).map(([x, y, z]) => swap ? [z, y, x] : [x, y, z]);
  return `${cornerKey(corners)} ${b.kind ?? "solid"} ${b.paint ?? "-"} ${b.surface ? `${b.surface.material}|${b.surface.tint ?? "-"}` : "-"}`;
};
function tileDiagonalMirror(def) {
  const known = diagonalAxes.get(def);
  if (known !== void 0) return known;
  const result = (() => {
    if (def.model) return false;
    const cell = (c) => `${c[0]},${c[1]},${c[2]}`;
    if (!sameBag(def.cells.map(cell), def.cells.map((c) => cell([c[1], c[0], c[2]])))) return false;
    const port = (p, m) => {
      const [cx, cy] = p.cell ?? [0, 0];
      return m ? `${DIAGONAL_SIDE[p.side]} ${p.level} ${cy},${cx}` : `${p.side} ${p.level} ${cx},${cy}`;
    };
    if (!sameBag(def.ports.map((p) => port(p, false)), def.ports.map((p) => port(p, true)))) return false;
    const edges = Object.entries(def.edgeDefaults ?? {});
    if (!sameBag(edges.map(([k, v]) => `${k}=${v}`), edges.map(([k, v]) => `${diagonalKey(k)}=${v}`))) return false;
    for (const list of [def.solids ?? [], def.extraFloors ?? []]) {
      if (!sameBag(list.map((b) => boxShape(b, false)), list.map((b) => boxShape(b, true)))) return false;
    }
    return true;
  })();
  diagonalAxes.set(def, result);
  return result;
}
function diagonalKey(key) {
  const [c, s] = key.split(":");
  const [x, y, z] = c.split(",").map(Number);
  const cell = `${y},${x},${z}`;
  return s ? `${cell}:${DIAGONAL_SIDE[s]}` : cell;
}
const mirrorProblems = /* @__PURE__ */ new WeakMap();
function setPieceMirrorProblem(def, catalog = coreCatalog) {
  const known = catalog === coreCatalog ? mirrorProblems.get(def) : void 0;
  if (known !== void 0) return known;
  let out = null;
  for (const part of def.parts) {
    if (part.kind !== "tile") continue;
    const t = catalog.get(part.tile);
    if (!t) out = `${part.tile} is not a tile`;
    else if (tileMirrorAxis(t) === null && !tileDiagonalMirror(t)) out = `${t.displayName} (${t.id}) isn't its own mirror image`;
    if (out) break;
  }
  if (catalog === coreCatalog) mirrorProblems.set(def, out);
  return out;
}
function mirrorKey(key, a2) {
  const [c, s] = key.split(":");
  const [x, y, z] = c.split(",").map(Number);
  const cell = `${a2 - x + 0},${y},${z}`;
  return s ? `${cell}:${MIRROR_SIDE[s]}` : cell;
}
const ROLE_THEME_SLOT = { stone: "walls", trim: "trim", floor: "floor", paving: "floor", roof: "roof", wood: "solids", metal: "metal" };
function placementPack(p, theme, library2) {
  if (p.pack) return library2.packs.get(p.pack) ?? null;
  for (const pack of library2.packs.values()) if (pack.themes.includes(theme)) return pack;
  return null;
}
function roleValue(role, p, def, pack) {
  return p.overrides?.roles?.[role] ?? pack?.roles[role] ?? def.roles?.[role];
}
function placementOptions(p, def) {
  const out = {};
  for (const o of def.options ?? []) {
    const v = p.overrides?.options?.[o.name];
    out[o.name] = v !== void 0 && o.choices.some((c) => c.value === v) ? v : o.choices[0].value;
  }
  return out;
}
function partInPlay(part, options) {
  if (!part.when) return true;
  for (const [k, v] of Object.entries(part.when)) if (typeof v === "string" ? options[k] !== v : !v.includes(options[k])) return false;
  return true;
}
function setPieceParts(p, def, theme, library2, catalog = coreCatalog) {
  const pack = placementPack(p, theme, library2);
  const hidden = new Set(p.overrides?.hide ?? []);
  const metal = () => {
    const m = coreThemes.get(theme)?.slots.metal;
    return { material: m?.material ?? DEFAULT_METAL, tint: m?.tint ?? null };
  };
  const themed = (role) => {
    if (role === "metal") return metal();
    if (!def.building && def.family !== "building") return void 0;
    const slot = ROLE_THEME_SLOT[role];
    const m = coreThemes.get(theme)?.slots[slot === "roof" ? "floor" : slot];
    return m ? { material: m.material, tint: m.tint ?? null } : void 0;
  };
  const material = (v) => "role" in v ? roleValue(v.role, p, def, pack) ?? themed(v.role) : v;
  const glass = (v) => {
    const k = typeof v === "string" ? v : roleValue("glass", p, def, pack);
    return k === "breakable" || k === "reinforced" ? k : void 0;
  };
  const tiles = [];
  const entities = [];
  const options = placementOptions(p, def);
  def.parts.forEach((part, i) => {
    if (hidden.has(i) || !partInPlay(part, options)) return;
    const id = setPiecePartId(p.id, i);
    const paint = p.overrides?.paint?.[String(i)];
    if (part.kind === "tile") {
      const t = placeTilePart(p, def, part, id, material, glass, (v) => typeof v === "string" ? v : roleValue("facade", p, def, pack), catalog);
      if (p.family) {
        const own = catalog.get(t.tile)?.familyOf;
        if (own && own.family !== p.family && catalog.familiesOf(t.tile).some((d) => d.familyOf.family === p.family)) t.family = p.family;
        else if (own && own.family === p.family) delete t.family;
      }
      if (p.breakWalls) t.breakWalls = { ...p.breakWalls };
      if (paint && !("material" in paint)) {
        const s = { ...t.surfaces };
        for (const [slot, v] of Object.entries(paint)) if (v) s[slot] = { material: v.material, tint: v.tint ?? null };
        if (Object.keys(s).length) t.surfaces = s;
      }
      tiles.push(TilePlacement.parse(t));
    } else {
      const e = placeEntityPart(p, def, part, id, material, glass, (v) => typeof v === "string" ? v : roleValue("door", p, def, pack));
      if (paint && "material" in paint && e.kind === "block" && !e.glass) {
        e.material = paint.material;
        e.tint = paint.tint ?? null;
      }
      entities.push(MapEntity.parse(e));
    }
  });
  return { tiles, entities };
}
function placeTilePart(p, def, part, id, material, glass, facade, catalog) {
  const { kind: _k, when: _w, surfaces, glass: glassIn, options, edges, upperFloors, x, y, z, rotation, tile } = part;
  let ax = x;
  let ay = y;
  let rot = rotation;
  let key = (k) => k;
  if (p.mirror) {
    const tileDef = catalog.get(tile);
    const a2 = tileDef ? tileMirrorAxis(tileDef) : null;
    if (a2 === null && tileDef && tileDiagonalMirror(tileDef)) {
      rot = (7 - rotation) % 4;
      ax = mirrorWidth(def) - x;
      key = diagonalKey;
    } else {
      rot = (4 - rotation) % 4;
      const [sx, sy] = rotateXZ(a2 ?? 0, 0, rot);
      ax = mirrorWidth(def) - x - sx;
      ay = y - sy;
      key = (k) => mirrorKey(k, a2 ?? 0);
    }
  }
  const [rx, ry] = rotateXZ(ax, ay, p.rotation);
  const out = { id, tile, x: p.x + rx, y: p.y + ry, z: p.z + z, rotation: (rot + p.rotation) % 4 };
  if (surfaces) {
    const s = {};
    for (const [slot, v] of Object.entries(surfaces)) {
      const m = v && material(v);
      if (m) s[slot] = { material: m.material, tint: m.tint ?? null };
    }
    if (Object.keys(s).length) out.surfaces = s;
  }
  if (edges && Object.keys(edges).length) out.edges = Object.fromEntries(Object.entries(edges).map(([k, v]) => [key(k), v]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  if (glassIn) {
    const g = Object.entries(glassIn).flatMap(([k, v]) => {
      const kind = glass(v);
      return kind ? [[key(k), kind]] : [];
    });
    if (g.length) out.glass = Object.fromEntries(g.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  }
  if (upperFloors?.length) out.upperFloors = upperFloors.map(key).sort();
  if (options) {
    const { facade: f, ...rest } = options;
    const o = { ...rest };
    const look = f !== void 0 ? facade(f) : void 0;
    if (look) o.facade = look;
    if (Object.keys(o).length) out.options = o;
  }
  return out;
}
function placeEntityPart(p, def, partIn, id, material, glass, doorStyle) {
  const { when: _w, ...part } = partIn;
  const position = placePoint(p, def, part.position);
  const yaw = placeYaw(p, "yaw" in part ? part.yaw : 0);
  if (part.kind === "block") {
    const { material: m, glass: g, tint, size, pitch, roll, ...rest } = part;
    const surface = m === null ? void 0 : typeof m === "string" ? { material: m, tint: null } : material(m);
    const tilted = !!(pitch || roll);
    const r = p.rotation % 2 === 1;
    const block2 = {
      ...rest,
      id,
      position,
      size: !tilted && r ? [size[2], size[1], size[0]] : [size[0], size[1], size[2]],
      yaw: tilted ? yaw : snapYaw(p.mirror ? -part.yaw : part.yaw),
      material: surface?.material ?? null,
      tint: tint ?? surface?.tint ?? null,
      ...pitch ? { pitch } : {},
      ...roll ? { roll: p.mirror ? -roll : roll } : {}
    };
    const kind = g === void 0 ? void 0 : glass(g);
    if (kind) block2.glass = kind;
    else delete block2.glass;
    return block2;
  }
  if (part.kind === "water") {
    const r = p.rotation % 2 === 1;
    const { size, ...rest } = part;
    return { ...rest, id, position, size: r ? [size[2], size[1], size[0]] : [size[0], size[1], size[2]] };
  }
  if (part.kind === "door") {
    const { style, ...rest } = part;
    const s = style === void 0 ? void 0 : doorStyle(style);
    const door = { ...rest, id, position, yaw };
    if (s) door.style = s;
    return door;
  }
  if (part.kind === "prop") {
    const { mirrorModel, ...rest } = part;
    return { ...rest, ...p.mirror && mirrorModel ? { model: mirrorModel } : {}, id, position, yaw };
  }
  return { ...part, id, position, yaw };
}
const cache = /* @__PURE__ */ new WeakMap();
const partsCache = /* @__PURE__ */ new WeakMap();
function cachedParts(p, def, theme, library2, catalog) {
  const hit = partsCache.get(p);
  if (hit && hit.def === def && hit.theme === theme && hit.packs === library2.packs && hit.catalog === catalog) return hit.parts;
  const parts = setPieceParts(p, def, theme, library2, catalog);
  partsCache.set(p, { def, theme, packs: library2.packs, catalog, parts });
  return parts;
}
function expandSetPieces(doc, library2, catalog = coreCatalog) {
  const hit = cache.get(doc);
  if (hit && hit.library === library2 && hit.catalog === catalog) return hit.result;
  const result = expand(doc, library2, catalog);
  cache.set(doc, { library: library2, catalog, result });
  return result;
}
function expand(doc, library2, catalog) {
  const placements = doc.setPieces ?? [];
  const issues = [];
  const partOf = /* @__PURE__ */ new Map();
  const footprints = /* @__PURE__ */ new Map();
  if (doc.setPieces === void 0 && doc.setPieceDefs === void 0 && doc.lookDefs === void 0) return { map: doc, issues, partOf, footprints };
  const pieces = piecesFor(doc, library2);
  library2 = withMapLooks(doc, library2);
  const { setPieces: _p, setPieceDefs: _d, lookDefs: _l, basementCuts: _c, ...rest } = doc;
  const lookIds = /* @__PURE__ */ new Set();
  for (const l of doc.lookDefs ?? []) {
    if (lookIds.has(l.id)) issues.push({ severity: "error", code: "setpiece.look_id", message: `the map defines look ${l.id} twice` });
    lookIds.add(l.id);
  }
  for (const d of doc.setPieceDefs ?? []) {
    if (!d.id.startsWith("local.")) issues.push({ severity: "error", code: "setpiece.def_id", message: `the map's own set piece ${d.id} must be named local.<name> (setpiece.* are the shipped ones)` });
    else if ((doc.setPieceDefs ?? []).filter((o) => o.id === d.id).length > 1) issues.push({ severity: "error", code: "setpiece.def_id", message: `the map defines set piece ${d.id} twice` });
  }
  const grid = doc.classicStructure.cellSize === SET_PIECE_GRID.cellSize && doc.classicStructure.levelHeight === SET_PIECE_GRID.levelHeight;
  const tiles = [];
  const entities = [];
  const left = edgesLeftToNeighbours(placements, pieces);
  for (const p of placements) {
    const piece = pieces.get(p.piece);
    const def = piece && withEdgesLeft(piece, left.get(p.id));
    if (!def) {
      issues.push({ severity: "error", code: "setpiece.unknown", message: `set piece ${p.id} names an unknown piece "${p.piece}"`, targetId: p.id });
      continue;
    }
    if (!grid) {
      issues.push({ severity: "error", code: "setpiece.grid", message: `set piece ${p.id}: set pieces need the standard grid (8 m cells, 4 m levels)`, targetId: p.id });
      continue;
    }
    const asymmetric = p.mirror ? def.mirror === "none" ? def.displayName : setPieceMirrorProblem(def, catalog) : null;
    if (asymmetric) {
      issues.push({ severity: "error", code: "setpiece.mirror", message: `set piece ${p.id}: ${def.displayName} can't be mirrored (${def.mirror === "none" ? "it says so" : asymmetric}); place it unmirrored`, targetId: p.id });
      continue;
    }
    if (p.pack && !library2.packs.has(p.pack)) issues.push({ severity: "warning", code: "setpiece.pack", message: `set piece ${p.id} names an unknown role pack "${p.pack}": it takes the map's theme`, targetId: p.id });
    const bad = (p.overrides?.hide ?? []).filter((i) => i >= def.parts.length);
    if (bad.length) issues.push({ severity: "warning", code: "setpiece.hide", message: `set piece ${p.id} hides part ${bad.join(", ")}, which ${def.displayName} doesn't have (it has ${def.parts.length})`, targetId: p.id });
    const misfit = Object.entries(p.overrides?.paint ?? {}).filter(([k, v]) => {
      const part = def.parts[Number(k)];
      return !part || (part.kind === "tile" ? "material" in v : part.kind !== "block" || !("material" in v));
    });
    if (misfit.length) issues.push({ severity: "warning", code: "setpiece.paint", message: `set piece ${p.id} paints part ${misfit.map(([k]) => k).join(", ")}, which ${def.displayName} has no such surface on (it is left as it is)`, targetId: p.id });
    const odd = Object.entries(p.overrides?.options ?? {}).filter(([k, v]) => !def.options?.some((o) => o.name === k && o.choices.some((c) => c.value === v)));
    if (odd.length) issues.push({ severity: "warning", code: "setpiece.option", message: `set piece ${p.id} sets ${odd.map(([k, v]) => `${k} "${v}"`).join(", ")}, which ${def.displayName} doesn't offer (it takes the first choice)`, targetId: p.id });
    const cells = setPieceFootprint(p, def);
    footprints.set(p.id, cells);
    if (cells.some(([x, y, z]) => Math.abs(x) > MAX_TILE_CELL || Math.abs(y) > MAX_TILE_CELL || Math.abs(z) > MAX_TILE_LEVEL)) {
      issues.push({ severity: "error", code: "setpiece.limit", message: `set piece ${p.id} reaches past the build limit`, targetId: p.id });
      continue;
    }
    const parts = cachedParts(p, def, doc.classicStructure.theme, library2, catalog);
    for (const t of parts.tiles) partOf.set(t.id, p.id);
    for (const e of parts.entities) partOf.set(e.id, p.id);
    tiles.push(...parts.tiles);
    entities.push(...parts.entities);
  }
  const allTiles = doc.classicStructure.tiles.length + tiles.length;
  const allEntities = doc.entities.length + entities.length;
  if (allTiles > SET_PIECE_PLAYED_MAX.tiles || allEntities > SET_PIECE_PLAYED_MAX.entities) {
    issues.push({
      severity: "error",
      code: "budget.setpieces",
      message: `as played the map has ${allTiles} tiles and ${allEntities} entities (its set pieces add ${tiles.length} and ${entities.length}): at most ${SET_PIECE_PLAYED_MAX.tiles} and ${SET_PIECE_PLAYED_MAX.entities}. Remove some set pieces or other pieces`
    });
  }
  const map = { ...rest, classicStructure: { ...doc.classicStructure, tiles: [...doc.classicStructure.tiles, ...tiles] }, entities: [...doc.entities, ...entities] };
  if (doc.terrain && placements.some((p) => shapesGround(p, pieces.get(p.piece)))) {
    const shaped = withStructureGround(doc.terrain, placements, pieces);
    map.terrain = shaped.terrain;
    if (shaped.cuts.length) map.basementCuts = shaped.cuts;
  }
  issues.push(...structureIssues(doc, pieces));
  return { map, issues, partOf, footprints };
}
function setPieceOverlapIssues(doc, expansion, cells) {
  const out = [];
  const claimed = /* @__PURE__ */ new Map();
  for (const [id, fp] of expansion.footprints) {
    let reported = false;
    for (const [x, y, z] of fp) {
      const key = cellKey(x, y, z);
      const tile = cells.get(key);
      if (tile && !reported) {
        out.push({ severity: "error", code: "setpiece.overlap", message: `set piece ${id} and tile ${tile.placement.id} overlap at cell ${key}`, targetId: id });
        reported = true;
      }
      const other = claimed.get(key);
      if (other && other !== id && !reported) {
        out.push({ severity: "error", code: "setpiece.overlap", message: `set pieces ${other} and ${id} overlap at cell ${key}`, targetId: id });
        reported = true;
      }
      claimed.set(key, id);
    }
  }
  return out;
}
function setPieceCells(doc, pieces, ignore = /* @__PURE__ */ new Set()) {
  const out = /* @__PURE__ */ new Map();
  for (const p of doc.setPieces ?? []) {
    if (ignore.has(p.id)) continue;
    const def = pieces.get(p.piece);
    if (!def) continue;
    for (const [x, y, z] of setPieceFootprint(p, def)) if (!out.has(cellKey(x, y, z))) out.set(cellKey(x, y, z), p);
  }
  return out;
}
function parseSetPiece(raw) {
  const r = SetPieceDefinition.safeParse(raw);
  if (!r.success) return { ok: false, problems: r.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  return { ok: true, def: r.data };
}
const SET_PIECE_DEFS = [
  // design: Two Rooms open to each other and at both ends; the hall straddles the line between them (z 2.8 to 5.2 m from the anchor cell's centre). Its walls are blocks 0.72 m thick, a closet deep: three piers a side to the doors' heads (2.6 m) and one beam over them, so each room's 2 m doorway is a reveal 0.6 m deep between two built-in closets (2 m: bots keep 0.8 m off walls). The closets are the wall: a Built-in Closet Front (a still prop, 12 mm proud, no collision) in its face either side of the doorway. A partition 0.12 m thick between the two rooms of a side, and half a partition at each end, so two bays side by side make a whole one. Rooms are 3.88 m wide and 6.18 m from the hall wall to the window (5.58 m past the closets). Each: an Oak Door standing open in the reveal (a still prop, no collision), a sink unit on the left 0.9 m past the closet's front (the closet door has room), two desks with hutches along the left wall (the second by the window), a chair pushed in at each (not solid), a bunk on the right by the window (Twin sash windows, one a room). Clear floor: 2.08 m between the desks and the bunk, 1.93 m between a chair's back and the bunk. One light, in the hall. A room's pieces are in one order for the four rooms, so a placement can hide a room's furniture by part index.
  {
    id: "setpiece.dorm_bay",
    displayName: "Dorm Bay",
    family: "academy",
    category: "Interiors",
    blurb: "8 m of a dormitory floor, 1 × 2 cells: a hall down the middle, two rooms each side, each with an oak door between two built-in closets, a sink, two desks with hutches, a bunk and a sash window. Place bays end to end.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "roomDoors", label: "Room doors", choices: [{ value: "wide", label: "Wide (2 m)", blurb: "The oak door fills the room's 2 m doorway, as first built." }, { value: "slim", label: "Slim (1.5 m)", blurb: "The doorway brought in by a jamb either side, a 1.5 m oak door in it (bots walk through on a link: sim/passages.ts)." }] }, { name: "furniture", label: "Room furniture", choices: [{ value: "paired", label: "Paired (lighter)", blurb: "Each room's two desks and their chairs are one piece, its two closet fronts another: the same rooms in fewer of the map's entities (a map as played holds at most 8,192)." }, { value: "separate", label: "Separate pieces", blurb: "Every desk, chair and closet front its own prop, as first built (hide one by its part index)." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "windows_sash", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Entry wall", position: [-3.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [0, 0, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [3.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0, 2.6, 5.56], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Entry wall", position: [-3.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [0, 0, 2.44], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [3.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0, 2.6, 2.44], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [0, 0, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [0, 0, -0.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-0.637, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-3.61, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [3.363, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [0.39, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2, 0, 1.82], yaw: -3.141593, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [3.611, 0, -1.38], yaw: -1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [3.611, 0, -2.78], yaw: -1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [0.637, 0, -2.155], yaw: -3.141593, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [3.61, 0, 0.705], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [3.338, 0, -1.165], yaw: 1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [3.338, 0, -2.565], yaw: 1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 0, 1.82], yaw: -3.141593, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-0.389, 0, -1.38], yaw: -1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-0.389, 0, -2.78], yaw: -1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-3.363, 0, -2.155], yaw: -3.141593, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-0.39, 0, 0.705], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [-0.662, 0, -1.165], yaw: 1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [-0.662, 0, -2.565], yaw: 1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "light", position: [0, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [2, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [2, 0, 2.07], yaw: -3.141593, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 0, 2.07], yaw: -3.141593, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 0, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [3.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 0, 2.44], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 0, 2.44], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [3.375, 0, 2.44], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [-3.536, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [0.464, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [3.536, 0, -2.08], yaw: -1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [-0.464, 0, -2.08], yaw: -1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "paired" } }
    ]
  },
  // design: The Dorm Bay with its north rooms closed: an Oak Door shut and one ajar (both collide as the doorway's slab), the rooms seen through their windows (the bunk, the two desks and the closets' fronts; no chairs, no sink) behind reinforced glass, so nobody climbs in. Turn a bay half round to shut the other side.
  {
    id: "setpiece.dorm_bay_closed",
    displayName: "Dorm Bay (two rooms shut)",
    family: "academy",
    category: "Interiors",
    blurb: "A Dorm Bay with the two north rooms shut: one door closed, one ajar, bulletproof glass in their windows. Half the rooms of a floor to duck into, half not.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "roomDoors", label: "Room doors", choices: [{ value: "wide", label: "Wide (2 m)", blurb: "The oak door fills the room's 2 m doorway, as first built." }, { value: "slim", label: "Slim (1.5 m)", blurb: "The doorway brought in by a jamb either side, a 1.5 m oak door in it (bots walk through on a link: sim/passages.ts)." }] }, { name: "furniture", label: "Room furniture", choices: [{ value: "paired", label: "Paired (lighter)", blurb: "Each room's two desks and their chairs are one piece, its two closet fronts another: the same rooms in fewer of the map's entities (a map as played holds at most 8,192)." }, { value: "separate", label: "Separate pieces", blurb: "Every desk, chair and closet front its own prop, as first built (hide one by its part index)." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "windows_sash", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": "reinforced" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Entry wall", position: [-3.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [0, 0, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [3.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0, 2.6, 5.56], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Entry wall", position: [-3.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [0, 0, 2.44], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [3.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0, 2.6, 2.44], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [0, 0, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [0, 0, -0.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak", position: [-2, 0, 5.26], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-0.637, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_ajar", position: [2, 0, 5.26], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [3.363, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2, 0, 1.82], yaw: -3.141593, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [3.611, 0, -1.38], yaw: -1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [3.611, 0, -2.78], yaw: -1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [0.637, 0, -2.155], yaw: -3.141593, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [3.61, 0, 0.705], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [3.338, 0, -1.165], yaw: 1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [3.338, 0, -2.565], yaw: 1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 0, 1.82], yaw: -3.141593, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-0.389, 0, -1.38], yaw: -1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-0.389, 0, -2.78], yaw: -1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-3.363, 0, -2.155], yaw: -3.141593, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-0.39, 0, 0.705], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [-0.662, 0, -1.165], yaw: 1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [-0.662, 0, -2.565], yaw: 1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "light", position: [0, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.door.oak_slim", position: [-2, 0, 5.26], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_ajar", position: [2, 0, 5.26], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [2, 0, 2.07], yaw: -3.141593, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 0, 2.07], yaw: -3.141593, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 0, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [3.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 0, 2.44], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 0, 2.44], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [3.375, 0, 2.44], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [-3.536, 0, 10.08], yaw: 1.570796, scale: 1, variant: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [0.464, 0, 10.08], yaw: 1.570796, scale: 1, variant: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [3.536, 0, -2.08], yaw: -1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [-0.464, 0, -2.08], yaw: -1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 0, 2.074], yaw: -3.141593, scale: 1, when: { furniture: "paired" } }
    ]
  },
  // design: St. John's step 10 (owner, 2026-11-22: the clock tower moved onto Welles's west stair; 'the freed stair cell continues Welles's hall as a dorm-bay end'). A Dorm Bay's hall straddles the line between its two cells (z 2.8 to 5.2 from the anchor's centre); where a tower takes the north cell, the hall's end is this one cell south of it. Its hall runs along the north side from z 1.4 to the cell's edge (2.6 m, and the tower's wall 0.1 m past it: 2.7 m, so bots keep their 0.8 m off both walls), open north (the Clock Tower with floors' corner opening) and east (the next Dorm Bay's hall, which meets it at z 2.8 to 4). Its closet wall (0.72 m, z 0.68 to 1.4) and doors are a Dorm Bay's south ones moved 1.4 m north, so the room behind them is 4.18 m deep instead of 5.58: one room the width of the cell (two small rooms left too little open floor for the navmesh, whose regions under about 2.6 m² are dropped), two bunks end to end along the window wall with a pair of desks between them under the window, a sink on the west wall by the closets; a half partition east as a bay's, the tile's wall west. Hall's end: a window in the west room (the tile's sash window), or a door out of the hall's end in stone blocks 0.5 m thick (the tile's west wall open), for a ground floor.
  {
    id: "setpiece.dorm_bay_end",
    displayName: "Dorm Bay End",
    family: "academy",
    category: "Interiors",
    blurb: "The end of a dorm hall beside a tower or stair, 1 cell: the hall along its north side, open north and east; south, one room through two doors (two bunks, paired desks, a sink); a window or a door out at the end.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "roomDoors", label: "Room doors", choices: [{ value: "wide", label: "Wide (2 m)", blurb: "The oak door fills the room's 2 m doorway, as first built." }, { value: "slim", label: "Slim (1.5 m)", blurb: "The doorway brought in by a jamb either side, a 1.5 m oak door in it (bots walk through on a link: sim/passages.ts)." }] }, { name: "furniture", label: "Room furniture", choices: [{ value: "paired", label: "Paired (lighter)", blurb: "Each room's two desks and their chairs are one piece, its two closet fronts another: the same rooms in fewer of the map's entities (a map as played holds at most 8,192)." }, { value: "separate", label: "Separate pieces", blurb: "Every desk, chair and closet front its own prop, as first built (hide one by its part index)." }] }, { name: "end", label: "Hall's end", choices: [{ value: "window", label: "Window", blurb: "The west wall closed, a sash window in the west room." }, { value: "door", label: "Door out", blurb: "A 1.5 m oak door out at the hall's end (stone walls round it, no window in the west room): a way in from outside on the ground floor." }] }, { name: "room", label: "Room", choices: [{ value: "dorm", label: "Dorm room", blurb: "Two bunks, paired desks, closets and a sink with a mirror." }, { value: "washroom", label: "Washroom", blurb: "Two toilet stalls, two showers and two sinks with mirrors, through the same doors." }, { value: "closed", label: "Closed", blurb: "No room and no hall: the cell walled on every side and filled (a ground floor nobody needs to reach)." }] }],
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "windows_sash", "0,0,0:W": "window_sash", "0,0,0:N": "open", "0,0,0:E": "open" }, glass: { "0,0,0:S": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { end: "window", room: ["dorm", "washroom"] } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "windows_sash", "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { end: "door", room: ["dorm", "washroom"] } },
      { kind: "block", name: "Entry wall", position: [-3.5, 0, 1.04], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide", room: ["dorm", "washroom"] } },
      { kind: "block", name: "Entry wall", position: [0, 0, 1.04], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide", room: ["dorm", "washroom"] } },
      { kind: "block", name: "Entry wall", position: [3.5, 0, 1.04], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide", room: ["dorm", "washroom"] } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 0, 1.04], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim", room: ["dorm", "washroom"] } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 0, 1.04], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim", room: ["dorm", "washroom"] } },
      { kind: "block", name: "Entry wall (slim doors)", position: [3.375, 0, 1.04], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim", room: ["dorm", "washroom"] } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0, 2.6, 1.04], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white", when: { room: ["dorm", "washroom"] } },
      { kind: "block", name: "End partition", position: [3.97, 0, -1.41], size: [0.06, 3.5, 4.18], material: "core.pbr_plaster_white", when: { room: ["dorm", "washroom"] } },
      { kind: "block", name: "End wall", position: [-3.75, 0, -1.025], size: [0.5, 3.5, 5.95], material: { role: "stone" }, when: { end: "door", room: ["dorm", "washroom"] } },
      { kind: "block", name: "End wall", position: [-3.75, 0, 3.725], size: [0.5, 3.5, 0.55], material: { role: "stone" }, when: { end: "door", room: ["dorm", "washroom"] } },
      { kind: "block", name: "End wall (over the door)", position: [-3.75, 2.6, 2.7], size: [0.5, 0.9, 1.5], material: { role: "stone" }, when: { end: "door", room: ["dorm", "washroom"] } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-3.25, 0, 2.7], yaw: 1.570796, scale: 1, when: { end: "door", room: ["dorm", "washroom"] } },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 0, 0.42], yaw: -3.141593, scale: 1, when: { roomDoors: "wide", room: ["dorm", "washroom"] } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 0, 0.67], yaw: -3.141593, scale: 1, when: { roomDoors: "slim", room: ["dorm", "washroom"] } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 0, 0.674], yaw: -3.141593, scale: 1, when: { furniture: "separate", room: "dorm" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 0, 0.674], yaw: -3.141593, scale: 1, when: { furniture: "separate", room: "dorm" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 0, 0.674], yaw: -3.141593, scale: 1, when: { furniture: "paired", room: "dorm" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2, 0, 0.42], yaw: -3.141593, scale: 1, when: { roomDoors: "wide", room: ["dorm", "washroom"] } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [2, 0, 0.67], yaw: -3.141593, scale: 1, when: { roomDoors: "slim", room: ["dorm", "washroom"] } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 0, 0.674], yaw: -3.141593, scale: 1, when: { furniture: "separate", room: "dorm" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 0, 0.674], yaw: -3.141593, scale: 1, when: { furniture: "separate", room: "dorm" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 0, 0.674], yaw: -3.141593, scale: 1, when: { furniture: "paired", room: "dorm" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-2.155, 0, -2.9], yaw: -1.570796, scale: 1, variant: 1, unbreakable: true, when: { room: "dorm" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [2.595, 0, -2.9], yaw: 1.570796, scale: 1, variant: 1, unbreakable: true, when: { room: "dorm" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [3.53, 0, -0.75], yaw: -1.570796, scale: 1, when: { room: "dorm" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-3.52, 0, -0.5], yaw: 1.570796, scale: 1, when: { room: "dorm" } },
      { kind: "light", position: [0, 3.3, 2.7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9, when: { room: ["dorm", "washroom"] } },
      { kind: "block", name: "Stall partition", position: [-3.25, 0, -2.6], size: [1.1, 2, 0.05], material: "core.pbr_plaster_white", tint: "#e6e2d8", when: { room: "washroom" } },
      { kind: "block", name: "Stall front", position: [-2.7, 0, -3.675], size: [0.05, 2, 0.25], material: "core.pbr_plaster_white", tint: "#e6e2d8", when: { room: "washroom" } },
      { kind: "block", name: "Stall front", position: [-2.7, 0, -2.725], size: [0.05, 2, 0.25], material: "core.pbr_plaster_white", tint: "#e6e2d8", when: { room: "washroom" } },
      { kind: "prop", model: "prop.hh_toilet", position: [-3.45, 0, -3.2], yaw: 1.570796, scale: 1, when: { room: "washroom" } },
      { kind: "block", name: "Stall partition", position: [-3.25, 0, -1.4], size: [1.1, 2, 0.05], material: "core.pbr_plaster_white", tint: "#e6e2d8", when: { room: "washroom" } },
      { kind: "block", name: "Stall front", position: [-2.7, 0, -2.475], size: [0.05, 2, 0.25], material: "core.pbr_plaster_white", tint: "#e6e2d8", when: { room: "washroom" } },
      { kind: "block", name: "Stall front", position: [-2.7, 0, -1.525], size: [0.05, 2, 0.25], material: "core.pbr_plaster_white", tint: "#e6e2d8", when: { room: "washroom" } },
      { kind: "prop", model: "prop.hh_toilet", position: [-3.45, 0, -2], yaw: 1.570796, scale: 1, when: { room: "washroom" } },
      { kind: "prop", model: "prop.hm_shower", position: [3.3, 0, -3.15], yaw: -1.570796, scale: 1, when: { room: "washroom" } },
      { kind: "prop", model: "prop.hm_shower", position: [3.3, 0, -1.9], yaw: -1.570796, scale: 1, when: { room: "washroom" } },
      { kind: "prop", model: "prop.hh_cupboard_sink", position: [-0.55, 0, 0.354], yaw: 3.141593, scale: 1, when: { room: "washroom" } },
      { kind: "prop", model: "kit.cabinet.mirror_wall", position: [-0.55, 1.1, 0.64], yaw: 3.141593, scale: 1, solid: false, when: { room: "washroom" } },
      { kind: "prop", model: "prop.hh_cupboard_sink", position: [0.55, 0, 0.354], yaw: 3.141593, scale: 1, when: { room: "washroom" } },
      { kind: "prop", model: "kit.cabinet.mirror_wall", position: [0.55, 1.1, 0.64], yaw: 3.141593, scale: 1, solid: false, when: { room: "washroom" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:E": "wall", "0,0,0:S": "wall", "0,0,0:W": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { room: "closed" } },
      { kind: "block", name: "Fill (closed)", position: [0, 0, 0], size: [7.5, 3.5, 7.5], material: "core.pbr_plaster_white", tint: "#b8b4aa", when: { room: "closed" } }
    ]
  },
  // design: A Stairwell turned so its foot and its upper landing open north onto the lobby (no wall between them), the lobby a Room with a Room doorway west and an Oak Door standing open in it. The east side is closed by walls of its own but for the hall's mouth (z 2.8 to 5.2 m), which a Dorm Bay's hall meets on both floors. The Stairwell's upper landing leaves a corner open; a floor block closes it and a rail stands over the flight. The stairwell wears the hall's facade (plinth, buttresses, battlements) as the rooms do: a facade is the one room option a piece may give a tile that is not a Room (map/setPieceCheck.ts); its inner walls are in the stone role, its steps in the trim's, and a plaster ceiling under a roof block closes its top (stairs take no ceiling option). Turn it half round for a hall's other end.
  {
    id: "setpiece.stair_end_bay",
    displayName: "Stair End Bay",
    family: "academy",
    category: "Interiors",
    blurb: "The end of a two-floor hall, 1 × 2 cells: a half-turn stairwell south, a lobby with the outside door north, the hall's mouth east on both floors.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 1] },
    mirror: "none",
    options: [{ name: "rails", label: "Stair rails", choices: [{ value: "wood", label: "Wood", blurb: "A solid wooden rail over each flight, as first built." }, { value: "metal", label: "Black metal", blurb: "A black metal Stair Railing over each flight: slim bars under a flat handrail (a dormitory stairwell)." }] }],
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "wall", "0,0,1:W": "open", "0,0,1:N": "open", "0,0,1:E": "window_sash", "0,0,1:S": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:W": "door_room", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:W": "window_sash", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:W": { role: "glass" }, "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "East wall", position: [3.75, 0, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 0, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Landing", position: [-2.5, 3.75, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [-2.5, 3.5, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [-1.75, 4, 1.95], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Stair ceiling", position: [0, 7.5, 0], size: [8, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair roof", position: [0, 7.7, 0], size: [8, 0.3, 8], material: { role: "roof" } },
      { kind: "prop", model: "kit.door.oak_open", position: [-2.83, 0, 8], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.bench", position: [0, 0, 11.3], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "light", position: [0, 3.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 7.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.fence.stair_rail", position: [-1.75, 4, 1.95], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } }
    ]
  },
  // design: As the Stair End Bay, a floor taller: a Stairwell takes two levels of its cell, so the second one stands in the other cell (over the lobby), turned to open south onto the first one's upper landing; the top floor's landing room is over the first. Floor blocks close the landings' open corners (the second at the hall's mouth), rails stand over the flights.
  {
    id: "setpiece.stair_end_bay_3",
    displayName: "Stair End Bay (3 floors)",
    family: "academy",
    category: "Interiors",
    blurb: "The end of a three-floor hall, 1 × 2 cells: half-turn stairwells, the first south, the second north over the lobby, a landing room at the top; the hall's mouth east on every floor.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 2] },
    mirror: "none",
    options: [{ name: "upperDoor", label: "First-floor door", choices: [{ value: "none", label: "None", blurb: "The first floor's end is the second stair's wall, as first built." }, { value: "end", label: "At the hall's end", blurb: "A 1.5 m oak door in the first floor's outer wall beside the hall's mouth, over the lobby's door: where a bridge's upper door meets a three-floor hall (bots go through on a link)." }, { value: "double", label: "Double door", blurb: "A 3 m double oak door in the same wall, its second leaf under the second stair's upper flight (open beneath, 2.75 m up): where a bridge's way through is a main one (St. John's skyway)." }] }, { name: "rails", label: "Stair rails", choices: [{ value: "wood", label: "Wood", blurb: "A solid wooden rail over each flight, as first built." }, { value: "metal", label: "Black metal", blurb: "A black metal Stair Railing over each flight: slim bars under a flat handrail (a dormitory stairwell)." }] }, { name: "lobbySide", label: "Lobby's side wall", choices: [{ value: "window", label: "Sash window", blurb: "A sash window in the lobby's north wall and a bench under it, as first built." }, { value: "door", label: "Doorway", blurb: "A 2 m oak doorway in the lobby's north wall, its dark door standing open, the bench gone: a second way in beside the hall (an Entrance Porch stands against it)." }] }, { name: "topDoor", label: "Top-floor door", choices: [{ value: "none", label: "None", blurb: "The top floor's landing room has a sash window in its west wall, as first built." }, { value: "end", label: "At the landing room", blurb: "A 2 m oak doorway in the top floor's west wall, in the landing room: where a hall round the corner joins this one on the top floor (its bay there leaves its side open: the Dorm Entry Bay's Way in, Open)." }] }],
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "E", cell: [0, 0], level: 2, kind: "opening" },
      { side: "E", cell: [0, 1], level: 2, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "wall", "0,0,1:W": "open", "0,0,1:N": "open", "0,0,1:E": "window_sash", "0,0,1:S": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:W": "door_room", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { lobbySide: "window" } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 1, rotation: 3, edges: { "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,1:W": "open", "0,0,1:S": "open", "0,0,1:E": "window_sash", "0,0,1:N": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { upperDoor: "none" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 2, rotation: 0, edges: { "0,0,0:S": "window_sash", "0,0,0:W": "window_sash", "0,0,0:E": "open", "0,0,0:N": "open" }, glass: { "0,0,0:S": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { topDoor: "none" } },
      { kind: "block", name: "East wall", position: [3.75, 0, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 0, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 8, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 8, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Landing", position: [-2.5, 3.75, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [-2.5, 3.5, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [-1.75, 4, 1.95], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Landing", position: [2.75, 7.75, 5.05], size: [2.5, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [2.75, 7.5, 5.05], size: [2.5, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [1.75, 8, 6.05], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Stair ceiling", position: [0, 11.5, 8], size: [8, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair roof", position: [0, 11.7, 8], size: [8, 0.3, 8], material: { role: "roof" } },
      { kind: "prop", model: "kit.door.oak_open", position: [-2.83, 0, 8], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.bench", position: [0, 0, 11.3], yaw: 3.141593, scale: 1, unbreakable: true, when: { lobbySide: "window" } },
      { kind: "light", position: [0, 3.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 7.3, 3], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 11.3, 1], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 1, rotation: 3, edges: { "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:N": "open", "0,0,1:W": "open", "0,0,1:S": "open", "0,0,1:E": "window_sash", "0,0,1:N": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { upperDoor: "end" } },
      { kind: "block", name: "Upper door wall", position: [-3.75, 4, 9.025], size: [0.5, 3.5, 5.95], material: { role: "stone" }, when: { upperDoor: "end" } },
      { kind: "block", name: "Upper door wall", position: [-3.75, 4, 4.275], size: [0.5, 3.5, 0.55], material: { role: "stone" }, when: { upperDoor: ["end", "double"] } },
      { kind: "block", name: "Upper door wall (over the door)", position: [-3.75, 6.6, 5.3], size: [0.5, 0.9, 1.5], material: { role: "stone" }, when: { upperDoor: "end" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-3.25, 4, 5.3], yaw: 1.570796, scale: 1, when: { upperDoor: "end" } },
      { kind: "prop", model: "kit.fence.stair_rail", position: [-1.75, 4, 1.95], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } },
      { kind: "prop", model: "kit.fence.stair_rail", position: [1.75, 8, 6.05], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:W": "door_room", "0,0,0:N": "door_room", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { lobbySide: "door" } },
      { kind: "prop", model: "kit.door.oak_open", position: [0, 0, 10.83], yaw: 3.141593, scale: 1, variant: 3, when: { lobbySide: "door" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 2, rotation: 0, edges: { "0,0,0:S": "window_sash", "0,0,0:W": "door_room", "0,0,0:E": "open", "0,0,0:N": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { topDoor: "end" } },
      { kind: "prop", model: "kit.door.oak_open", position: [-2.83, 8, 0], yaw: 1.570796, scale: 1, when: { topDoor: "end" } },
      { kind: "tile", tile: "core.stairwell_open_under", x: 0, y: 1, z: 1, rotation: 3, edges: { "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:N": "open", "0,0,1:W": "open", "0,0,1:S": "open", "0,0,1:E": "window_sash", "0,0,1:N": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { upperDoor: "double" } },
      { kind: "block", name: "Upper door wall", position: [-3.75, 4, 9.775], size: [0.5, 3.5, 4.45], material: { role: "stone" }, when: { upperDoor: "double" } },
      { kind: "block", name: "Upper door wall (over the door)", position: [-3.75, 6.6, 6.05], size: [0.5, 0.9, 3], material: { role: "stone" }, when: { upperDoor: "double" } },
      { kind: "prop", model: "kit.door.oak_slim_open_pair", position: [-3.25, 4, 5.3], yaw: 1.570796, scale: 1, when: { upperDoor: "double" } },
      { kind: "prop", model: "kit.door.oak_slim_open_pair_left", position: [-3.25, 4, 6.8], yaw: 1.570796, scale: 1, when: { upperDoor: "double" } }
    ]
  },
  // design: A straight Stairs tile fills its cell (a 7 m flight, 8 m long) and takes two levels, with its foot in the cell west of it and its head in the cell east: so the bay is three cells long and two floors high, and the hall beside the stair runs north of the cells' line (z 4 to 6.4 m), 3.6 m wide at the two ends where it meets a Dorm Bay's hall (z 2.8 to 5.2 m). North of the hall on each floor: a bathroom (toilets in stalls, basins), the office (an Oak Door with a glazed leaf standing open, a desk, bookcases) directly across from the stair, a bathroom (showers, basins). South: the stair hall at the foot (ground floor, west) and at the head (upstairs, east); the officer's quarters behind a shut diamond-panelled Oak Door under the stair's head on the ground floor and over its foot upstairs, seen through reinforced glass. A third floor goes over it as Dorm Bays, reached by the end stairs (a second straight flight cannot stand over the first: a Stairs tile claims both levels of its cell).
  {
    id: "setpiece.dorm_office_bay",
    displayName: "Dorm Office Bay",
    family: "academy",
    category: "Interiors",
    blurb: "The middle of a dormitory hall, 3 × 2 cells, two floors: a straight stair south, the officer's quarters door beside it, and across the hall an office behind a half-glazed door between two bathrooms.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], levels: [0, 1] },
    mirror: "none",
    options: [{ name: "roomDoors", label: "Room doors", choices: [{ value: "wide", label: "Wide (2 m)", blurb: "The oak door fills the room's 2 m doorway, as first built." }, { value: "slim", label: "Slim (1.5 m)", blurb: "The doorway brought in by a jamb either side, a 1.5 m oak door in it (bots walk through on a link: sim/passages.ts)." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [2, 0], level: 0, kind: "opening" },
      { side: "E", cell: [2, 1], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 1, kind: "opening" },
      { side: "E", cell: [2, 0], level: 1, kind: "opening" },
      { side: "E", cell: [2, 1], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_sash", "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.stairs", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,0:E": "wall", "0,0,1:W": "wall", "0,0,1:N": "half", "0,0,1:S": "windows_sash", "0,0,1:E": "open" }, glass: { "0,0,1:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_sash", "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "open" }, glass: { "0,0,0:S": "reinforced" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:S": "window_sash", "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "open" }, glass: { "0,0,0:S": "reinforced" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:S": "window_sash", "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Stair ceiling", position: [8, 7.5, 0], size: [8, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair roof", position: [8, 7.7, 0], size: [8, 0.3, 8], material: { role: "roof" } },
      { kind: "block", name: "Hall wall", position: [-2.5, 0, 6.46], size: [3, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall (over the door)", position: [0, 2.6, 6.46], size: [2, 0.9, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall", position: [4, 0, 6.46], size: [6, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall (over the door)", position: [8, 2.6, 6.46], size: [2, 0.9, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall", position: [12, 0, 6.46], size: [6, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall (over the door)", position: [16, 2.6, 6.46], size: [2, 0.9, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall", position: [18.5, 0, 6.46], size: [3, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [4, 0, 9.01], size: [0.12, 3.5, 4.98], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [12, 0, 9.01], size: [0.12, 3.5, 4.98], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.35], size: [0.06, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [19.97, 0, -0.35], size: [0.06, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.35], size: [0.06, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [19.97, 0, 8.35], size: [0.06, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Quarters wall", position: [13.5, 0, 2.74], size: [3, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Quarters wall (over the door)", position: [16, 2.6, 2.74], size: [2, 0.9, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Quarters wall", position: [18.5, 0, 2.74], size: [3, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak", position: [16, 0, 2.74], yaw: 3.141593, scale: 1, variant: 2, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.sofa.two_seat", position: [14.4, 0, -3.11], yaw: 0, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.table.round", position: [17.2, 0, -1.2], yaw: 0, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.door.oak_open", position: [8, 0, 7.38], yaw: 0, scale: 1, variant: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk", position: [8.3, 0, 9.7], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.seat.office", position: [8.3, 0, 10.55], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.seat.chair", position: [4.266, 0, 7.4], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true },
      { kind: "prop", model: "kit.seat.chair", position: [4.266, 0, 8.1], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true },
      { kind: "prop", model: "kit.bookcase.tall", position: [11.652, 0, 9.4], yaw: -1.570796, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.bookcase.tall", position: [4.348, 0, 10.3], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true },
      { kind: "prop", model: "kit.door.oak_open", position: [0, 0, 7.38], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.door.oak_open", position: [16, 0, 7.38], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "prop.hm_toilet", position: [-3.58, 0, 8.05], yaw: 1.570796, scale: 1 },
      { kind: "block", name: "Stall", position: [-3.12, 0, 7.35], size: [1.64, 2, 0.06], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hm_toilet", position: [-3.58, 0, 9.45], yaw: 1.570796, scale: 1 },
      { kind: "block", name: "Stall", position: [-3.12, 0, 8.75], size: [1.64, 2, 0.06], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hm_toilet", position: [-3.58, 0, 10.85], yaw: 1.570796, scale: 1 },
      { kind: "block", name: "Stall", position: [-3.12, 0, 10.15], size: [1.64, 2, 0.06], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hh_basin", position: [3.754, 0, 7.9], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [3.754, 0, 9.1], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [3.754, 0, 10.3], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hm_shower", position: [19.348, 0, 7.7], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hm_shower", position: [19.348, 0, 8.9], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hm_shower", position: [19.348, 0, 10.1], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [12.246, 0, 7.9], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [12.246, 0, 9.1], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [12.246, 0, 10.3], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.bench", position: [-3.74, 0, -0.5], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "light", position: [0, 3.3, 4.6], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 3.3, 5.2], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [16, 3.3, 4.6], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 3.3, 9.2], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "block", name: "Hall wall", position: [-2.5, 4, 6.46], size: [3, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall (over the door)", position: [0, 6.6, 6.46], size: [2, 0.9, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall", position: [4, 4, 6.46], size: [6, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall (over the door)", position: [8, 6.6, 6.46], size: [2, 0.9, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall", position: [12, 4, 6.46], size: [6, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall (over the door)", position: [16, 6.6, 6.46], size: [2, 0.9, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Hall wall", position: [18.5, 4, 6.46], size: [3, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [4, 4, 9.01], size: [0.12, 3.5, 4.98], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [12, 4, 9.01], size: [0.12, 3.5, 4.98], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 4, -0.35], size: [0.06, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [19.97, 4, -0.35], size: [0.06, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 4, 8.35], size: [0.06, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [19.97, 4, 8.35], size: [0.06, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Quarters wall", position: [-2.5, 4, 2.74], size: [3, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Quarters wall (over the door)", position: [0, 6.6, 2.74], size: [2, 0.9, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Quarters wall", position: [2.5, 4, 2.74], size: [3, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak", position: [0, 4, 2.74], yaw: 3.141593, scale: 1, variant: 2, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.sofa.two_seat", position: [-1.6, 4, -3.11], yaw: 0, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.table.round", position: [1.2, 4, -1.2], yaw: 0, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.door.oak_open", position: [8, 4, 7.38], yaw: 0, scale: 1, variant: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk", position: [8.3, 4, 9.7], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.seat.office", position: [8.3, 4, 10.55], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.seat.chair", position: [4.266, 4, 7.4], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true },
      { kind: "prop", model: "kit.seat.chair", position: [4.266, 4, 8.1], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true },
      { kind: "prop", model: "kit.bookcase.tall", position: [11.652, 4, 9.4], yaw: -1.570796, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.bookcase.tall", position: [4.348, 4, 10.3], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true },
      { kind: "prop", model: "kit.door.oak_open", position: [0, 4, 7.38], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.door.oak_open", position: [16, 4, 7.38], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "prop.hm_toilet", position: [-3.58, 4, 8.05], yaw: 1.570796, scale: 1 },
      { kind: "block", name: "Stall", position: [-3.12, 4, 7.35], size: [1.64, 2, 0.06], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hm_toilet", position: [-3.58, 4, 9.45], yaw: 1.570796, scale: 1 },
      { kind: "block", name: "Stall", position: [-3.12, 4, 8.75], size: [1.64, 2, 0.06], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hm_toilet", position: [-3.58, 4, 10.85], yaw: 1.570796, scale: 1 },
      { kind: "block", name: "Stall", position: [-3.12, 4, 10.15], size: [1.64, 2, 0.06], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hh_basin", position: [3.754, 4, 7.9], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [3.754, 4, 9.1], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [3.754, 4, 10.3], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hm_shower", position: [19.348, 4, 7.7], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hm_shower", position: [19.348, 4, 8.9], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hm_shower", position: [19.348, 4, 10.1], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [12.246, 4, 7.9], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [12.246, 4, 9.1], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [12.246, 4, 10.3], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.bench", position: [19.74, 4, -0.5], yaw: -1.570796, scale: 1, unbreakable: true },
      { kind: "light", position: [0, 7.3, 4.6], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 7.3, 5.2], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [16, 7.3, 4.6], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 7.3, 9.2], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "block", name: "Slim door jamb", position: [16.875, 0, 2.74], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [15.125, 0, 2.74], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim", position: [16, 0, 2.74], yaw: 3.141593, scale: 1, variant: 2, when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [7.125, 0, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [8.875, 0, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [8, 0, 7.13], yaw: 0, scale: 1, variant: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [-0.875, 0, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [0.875, 0, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [0, 0, 7.13], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [15.125, 0, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [16.875, 0, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [16, 0, 7.13], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [0.875, 4, 2.74], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [-0.875, 4, 2.74], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim", position: [0, 4, 2.74], yaw: 3.141593, scale: 1, variant: 2, when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [7.125, 4, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [8.875, 4, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [8, 4, 7.13], yaw: 0, scale: 1, variant: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [-0.875, 4, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [0.875, 4, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [0, 4, 7.13], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [15.125, 4, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Slim door jamb", position: [16.875, 4, 6.46], size: [0.25, 2.6, 0.12], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [16, 4, 7.13], yaw: 0, scale: 1, when: { roomDoors: "slim" } }
    ]
  },
  // design: The hall of a Dorm Bay (2.4 m wide, z 2.8 to 5.2 m, its walls a closet deep) comes in at the west and turns south at x 2.8 to 5.2 m, so the south mouth meets a Dorm Bay turned a quarter (anchored on this piece's anchor cell): the long arm of an L. North of the west leg, the Dorm Bay's two north rooms as they are; east of the south leg, one room (a north room turned a quarter); in the outer corner a lounge (a sofa and two armchairs on a round rug, a fireplace between the windows, a wide cabinet), entered by an Oak Door standing open on the south leg; in the inner corner a washroom (two toilets in stalls, two showers, three basins) through a doorway on the west leg. The inner corner's west and south sides and the north rooms' west end are half partitions, so the bays beside it close them. Two lights: the hall's turn and the lounge.
  {
    id: "setpiece.dorm_corner_bay",
    displayName: "Dorm Corner Bay",
    family: "academy",
    category: "Interiors",
    blurb: "Where a dormitory hall turns a corner (an L), 2 × 2 cells: the hall comes in from the west and leaves south; two rooms north, one east, a lounge in the outer corner, a washroom in the inner one.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "roomDoors", label: "Room doors", choices: [{ value: "wide", label: "Wide (2 m)", blurb: "The oak door fills the room's 2 m doorway, as first built." }, { value: "slim", label: "Slim (1.5 m)", blurb: "The doorway brought in by a jamb either side, a 1.5 m oak door in it (bots walk through on a link: sim/passages.ts)." }] }, { name: "furniture", label: "Room furniture", choices: [{ value: "paired", label: "Paired (lighter)", blurb: "Each room's two desks and their chairs are one piece, its two closet fronts another: the same rooms in fewer of the map's entities (a map as played holds at most 8,192)." }, { value: "separate", label: "Separate pieces", blurb: "Every desk, chair and closet front its own prop, as first built (hide one by its part index)." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:E": "windows_sash", "0,0,0:S": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" }, "0,0,0:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "windows_sash", "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, glass: { "0,0,0:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Entry wall", position: [-3.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [0, 0, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [4.46, 0, 5.56], size: [2.92, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0.96, 2.6, 5.56], size: [9.92, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Entry wall", position: [5.56, 0, -3.5], size: [0.72, 2.6, 1], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [5.56, 0, 0], size: [0.72, 2.6, 2], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [5.56, 0, 4.1], size: [0.72, 2.6, 2.2], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [5.56, 2.6, 0.6], size: [0.72, 0.9, 9.2], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Washroom wall", position: [-3.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Washroom wall", position: [0.9, 0, 2.44], size: [3.8, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Washroom wall (over the door)", position: [-0.6, 2.6, 2.44], size: [6.8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Washroom wall", position: [2.44, 0, -0.96], size: [0.72, 3.5, 6.08], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [0, 0, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Lounge partition", position: [4, 0, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Lounge partition", position: [8.71, 0, 0], size: [5.58, 3.5, 0.12], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [8.71, 0, -3.97], size: [5.58, 3.5, 0.06], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-0.71, 0, -3.97], size: [5.58, 3.5, 0.06], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-0.637, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-3.61, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [3.363, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [0.39, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [6.18, 0, -2], yaw: 1.570796, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [9.38, 0, -0.389], yaw: 3.141592, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [10.78, 0, -0.389], yaw: 3.141592, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [10.155, 0, -3.363], yaw: 1.570796, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [5.926, 0, -0.53], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [5.926, 0, -3.47], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [7.295, 0, -0.39], yaw: 3.141592, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [9.165, 0, -0.662], yaw: 0, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [10.565, 0, -0.662], yaw: 0, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [6.18, 0, 2], yaw: 1.570796, scale: 1, variant: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "prop.hm_rug_round", position: [8.7, 0, 3.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.hm_couch_large", position: [8.7, 0, 0.58], yaw: 0, scale: 1, unbreakable: true },
      { kind: "prop", model: "prop.hm_armchair", position: [7, 0, 4.5], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "prop", model: "prop.hm_armchair", position: [10.4, 0, 4.5], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "prop", model: "prop.hm_fireplace", position: [8, 0, 11.18], yaw: 3.141593, scale: 1 },
      { kind: "prop", model: "kit.bookcase.wide", position: [4.38, 0, 9], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "prop.hm_houseplant_tall", position: [11.1, 0, 11.1], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.hm_toilet", position: [-3.58, 0, -3.3], yaw: 1.570796, scale: 1 },
      { kind: "block", name: "Stall", position: [-3.12, 0, -2.55], size: [1.64, 2, 0.06], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hm_toilet", position: [-3.58, 0, -1.9], yaw: 1.570796, scale: 1 },
      { kind: "block", name: "Stall", position: [-3.12, 0, -1.15], size: [1.64, 2, 0.06], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hm_shower", position: [-1, 0, -3.35], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.hm_shower", position: [0.4, 0, -3.35], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [1.898, 0, -1.2], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [1.898, 0, 0], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.hh_basin", position: [1.898, 0, 1.2], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 0, 1.82], yaw: 3.141593, scale: 1, when: { roomDoors: "wide" } },
      { kind: "light", position: [4, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [8.7, 3.3, 6], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [2, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [5.93, 0, -2], yaw: 1.570796, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [5.93, 0, 2], yaw: 1.570796, scale: 1, variant: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 0, 2.07], yaw: 3.141593, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 0, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [4.335, 0, 5.56], size: [3.17, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [5.56, 0, -3.375], size: [0.72, 2.6, 1.25], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [5.56, 0, 0], size: [0.72, 2.6, 2.5], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [5.56, 0, 3.975], size: [0.72, 2.6, 2.45], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Washroom wall (slim doors)", position: [-3.375, 0, 2.44], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Washroom wall (slim doors)", position: [0.775, 0, 2.44], size: [4.05, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [-3.536, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [0.464, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [10.08, 0, -0.464], yaw: 3.141592, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [5.926, 0, -2], yaw: 1.570796, scale: 1, when: { furniture: "paired" } }
    ]
  },
  // design: A side entry for a hall's long side (photo 16 of the brief): the south half of a Dorm Bay is an entrance hall, 8 m across, under a Round arch (3.2 m, voussoirs on both faces) in the outer wall, its walls the look's stone inside and out (an arch has no facade to clad it), open to the hall through a 6 m opening between two short piers (the hall's wall is a closet deep, as in a Dorm Bay); benches either side, a rug, two plants. North of the hall, the Dorm Bay's two rooms as they are. Half partitions at its ends, as a Dorm Bay's. Turn it half round for an entry on the other side; a Dorm Bay goes over it on the floor above.
  {
    id: "setpiece.dorm_entry_bay",
    displayName: "Dorm Entry Bay",
    family: "academy",
    category: "Interiors",
    blurb: "A Dorm Bay with a way in from outside on its south side: an entrance hall under a round stone arch where its two south rooms would be, open to the hall; the two north rooms as in a Dorm Bay.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "roomDoors", label: "Room doors", choices: [{ value: "wide", label: "Wide (2 m)", blurb: "The oak door fills the room's 2 m doorway, as first built." }, { value: "slim", label: "Slim (1.5 m)", blurb: "The doorway brought in by a jamb either side, a 1.5 m oak door in it (bots walk through on a link: sim/passages.ts)." }] }, { name: "furniture", label: "Room furniture", choices: [{ value: "paired", label: "Paired (lighter)", blurb: "Each room's two desks and their chairs are one piece, its two closet fronts another: the same rooms in fewer of the map's entities (a map as played holds at most 8,192)." }, { value: "separate", label: "Separate pieces", blurb: "Every desk, chair and closet front its own prop, as first built (hide one by its part index)." }] }, { name: "wayIn", label: "Way in", choices: [{ value: "arch", label: "Round arch", blurb: "A round stone arch in the outer wall, a plant either side of it, as first built." }, { value: "open", label: "Open (a door beside it)", blurb: "No wall on the entrance hall's outer side: for a door built by the piece beside it (a Stair End Bay's upper doors, where a hall turns a corner into this one). The two plants are left out." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "arch_round", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { wayIn: "arch" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Entry wall", position: [-3.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [0, 0, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [3.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0, 2.6, 5.56], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [0, 0, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall", position: [-3.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall", position: [3.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall (over the opening)", position: [0, 2.6, 2.44], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-0.637, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-3.61, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [3.363, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [0.39, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "prop.hm_rug", position: [0, 0, -0.7], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.seat.bench", position: [-3.55, 0, -1.2], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.seat.bench", position: [-3.55, 0, 0], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.seat.bench", position: [3.55, 0, -1.2], yaw: -1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.seat.bench", position: [3.55, 0, 0], yaw: -1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "prop.hm_houseplant_tall", position: [-3.4, 0, -3.1], yaw: 0, scale: 1, when: { wayIn: "arch" } },
      { kind: "prop", model: "prop.hm_houseplant_tall", position: [3.4, 0, -3.1], yaw: 0, scale: 1, when: { wayIn: "arch" } },
      { kind: "light", position: [0, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 3.3, -0.6], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [2, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 0, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [3.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [-3.536, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [0.464, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "open", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { wayIn: "open" } }
    ]
  },
  // design: The Stair End Bay with a Round arch (3.2 m, voussoirs and a keystone on both faces) for the lobby's outside door instead of a Room doorway, and no door leaf in it; the lobby's walls are the look's stone inside and out (an arch has no facade to clad it). Everything else as the Stair End Bay.
  {
    id: "setpiece.stair_end_bay_arched",
    displayName: "Stair End Bay (arched door)",
    family: "academy",
    category: "Interiors",
    blurb: "A Stair End Bay whose outside door is a round stone arch: the far end of a two-floor hall.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 1] },
    mirror: "none",
    options: [{ name: "rails", label: "Stair rails", choices: [{ value: "wood", label: "Wood", blurb: "A solid wooden rail over each flight, as first built." }, { value: "metal", label: "Black metal", blurb: "A black metal Stair Railing over each flight: slim bars under a flat handrail (a dormitory stairwell)." }] }],
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "wall", "0,0,1:W": "open", "0,0,1:N": "open", "0,0,1:E": "window_sash", "0,0,1:S": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:W": "arch_round", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:W": "window_sash", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:W": { role: "glass" }, "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "East wall", position: [3.75, 0, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 0, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Landing", position: [-2.5, 3.75, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [-2.5, 3.5, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [-1.75, 4, 1.95], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Stair ceiling", position: [0, 7.5, 0], size: [8, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair roof", position: [0, 7.7, 0], size: [8, 0.3, 8], material: { role: "roof" } },
      { kind: "prop", model: "kit.seat.bench", position: [0, 0, 11.3], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "light", position: [0, 3.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 7.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.fence.stair_rail", position: [-1.75, 4, 1.95], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } }
    ]
  },
  // design: The Stair End Bay with a Room doorway (an Oak Door standing open in it) in the upper landing room's outer wall, over the lobby's door, in place of its sash window: a skybridge or walkway on the first floor comes in there. Everything else as the Stair End Bay.
  {
    id: "setpiece.stair_end_bay_bridge",
    displayName: "Stair End Bay (upper door)",
    family: "academy",
    category: "Interiors",
    blurb: "A Stair End Bay with a second outside door on the upper floor, over the lobby's: where a bridge or a walkway meets the hall's end.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 1] },
    mirror: "none",
    options: [{ name: "rails", label: "Stair rails", choices: [{ value: "wood", label: "Wood", blurb: "A solid wooden rail over each flight, as first built." }, { value: "metal", label: "Black metal", blurb: "A black metal Stair Railing over each flight: slim bars under a flat handrail (a dormitory stairwell)." }] }],
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "door" },
      { side: "W", cell: [0, 1], level: 1, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "wall", "0,0,1:W": "open", "0,0,1:N": "open", "0,0,1:E": "window_sash", "0,0,1:S": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:W": "door_room", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:W": "door_room", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "East wall", position: [3.75, 0, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 0, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Landing", position: [-2.5, 3.75, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [-2.5, 3.5, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [-1.75, 4, 1.95], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Stair ceiling", position: [0, 7.5, 0], size: [8, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair roof", position: [0, 7.7, 0], size: [8, 0.3, 8], material: { role: "roof" } },
      { kind: "prop", model: "kit.door.oak_open", position: [-2.83, 0, 8], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.bench", position: [0, 0, 11.3], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "light", position: [0, 3.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 7.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.door.oak_open", position: [-2.83, 4, 8], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.fence.stair_rail", position: [-1.75, 4, 1.95], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } }
    ]
  },
  // design: A tower of blocks in the cell's south-east corner (x -1.5 to 3.9, z -3.82 to 1.58 m), so it stands flush against a hall on the cell's east side and flush with that hall's south front: walls 0.5 m thick of the look's stone, a dressed plinth, string courses at each floor, a cornice under a parapet with merlons at the corners and the middle of each side, to 13.75 m. A door 2 m wide (bots keep 0.8 m off walls) under a stepped round head to 2.85 m, dressed with jambs, ring stones and a keystone, opens into a room 4.4 m square; a ladder in it climbs 11.8 m through a hatch to the lookout behind the parapet (the deck is behind the ladder, where a ladder's top lands). Two firing slits 0.22 m wide, one over the other, in the south, west and north faces of the shaft (the east face stands against the hall). Its east face stops 0.1 m short of the cell's edge so it does not share a face with the hall's wall.
  {
    id: "setpiece.corner_tower_square",
    displayName: "Square Corner Tower",
    family: "academy",
    category: "Towers",
    blurb: "A slim square stone tower to stand against a hall's corner, 5.4 m across and 13 m to its battlements: firing slits up three faces, a small round-headed door at its foot, a ladder inside to a lookout on top.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 3] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "block", name: "South wall", position: [-0.65, 0, -3.57], size: [1.7, 4, 0.5], material: { role: "stone" } },
      { kind: "block", name: "South wall", position: [3.05, 0, -3.57], size: [1.7, 4, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Door head", position: [0.35, 2.2, -3.57], size: [0.3, 1.8, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Door head", position: [2.05, 2.2, -3.57], size: [0.3, 1.8, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Door head", position: [0.675, 2.6, -3.57], size: [0.35, 1.4, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Door head", position: [1.725, 2.6, -3.57], size: [0.35, 1.4, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Door head", position: [1.2, 2.85, -3.57], size: [0.7, 1.15, 0.5], material: { role: "stone" } },
      { kind: "block", name: "North wall", position: [1.2, 0, 1.33], size: [5.4, 4, 0.5], material: { role: "stone" } },
      { kind: "block", name: "West wall", position: [-1.25, 0, -1.12], size: [0.5, 4, 4.4], material: { role: "stone" } },
      { kind: "block", name: "East wall", position: [3.65, 0, -1.12], size: [0.5, 4, 4.4], material: { role: "stone" } },
      { kind: "block", name: "South wall", position: [-0.205, 4, -3.57], size: [2.59, 9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "South wall", position: [2.605, 4, -3.57], size: [2.59, 9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "South wall", position: [1.2, 4, -3.57], size: [0.22, 1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "South wall", position: [1.2, 6.6, -3.57], size: [0.22, 2, 0.5], material: { role: "stone" } },
      { kind: "block", name: "South wall", position: [1.2, 10.2, -3.57], size: [0.22, 2.8, 0.5], material: { role: "stone" } },
      { kind: "block", name: "North wall", position: [-0.205, 4, 1.33], size: [2.59, 9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "North wall", position: [2.605, 4, 1.33], size: [2.59, 9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "North wall", position: [1.2, 4, 1.33], size: [0.22, 1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "North wall", position: [1.2, 6.6, 1.33], size: [0.22, 2, 0.5], material: { role: "stone" } },
      { kind: "block", name: "North wall", position: [1.2, 10.2, 1.33], size: [0.22, 2.8, 0.5], material: { role: "stone" } },
      { kind: "block", name: "West wall", position: [-1.25, 4, -2.275], size: [0.5, 9, 2.09], material: { role: "stone" } },
      { kind: "block", name: "West wall", position: [-1.25, 4, 0.035], size: [0.5, 9, 2.09], material: { role: "stone" } },
      { kind: "block", name: "West wall", position: [-1.25, 4, -1.12], size: [0.5, 1, 0.22], material: { role: "stone" } },
      { kind: "block", name: "West wall", position: [-1.25, 6.6, -1.12], size: [0.5, 2, 0.22], material: { role: "stone" } },
      { kind: "block", name: "West wall", position: [-1.25, 10.2, -1.12], size: [0.5, 2.8, 0.22], material: { role: "stone" } },
      { kind: "block", name: "East wall", position: [3.65, 4, -1.12], size: [0.5, 9, 4.4], material: { role: "stone" } },
      { kind: "block", name: "Door jamb", position: [0.09, 0, -3.845], size: [0.22, 2.2, 0.05], material: { role: "trim" } },
      { kind: "block", name: "Door jamb", position: [2.31, 0, -3.845], size: [0.22, 2.2, 0.05], material: { role: "trim" } },
      { kind: "block", name: "Arch stone", position: [0.24, 2.2, -3.845], size: [0.52, 0.4, 0.05], material: { role: "trim" } },
      { kind: "block", name: "Arch stone", position: [2.16, 2.2, -3.845], size: [0.52, 0.4, 0.05], material: { role: "trim" } },
      { kind: "block", name: "Arch stone", position: [0.565, 2.6, -3.845], size: [0.57, 0.25, 0.05], material: { role: "trim" } },
      { kind: "block", name: "Arch stone", position: [1.835, 2.6, -3.845], size: [0.57, 0.25, 0.05], material: { role: "trim" } },
      { kind: "block", name: "Arch stone", position: [1.2, 2.85, -3.845], size: [1.1, 0.25, 0.05], material: { role: "trim" } },
      { kind: "block", name: "Keystone", position: [1.2, 2.85, -3.855], size: [0.28, 0.4, 0.07], material: { role: "trim" } },
      { kind: "block", name: "Plinth", position: [-0.8, 0, -3.86], size: [1.56, 0.5, 0.08], material: { role: "trim" } },
      { kind: "block", name: "Plinth", position: [3.16, 0, -3.86], size: [1.48, 0.5, 0.08], material: { role: "trim" } },
      { kind: "block", name: "Plinth", position: [1.16, 0, 1.62], size: [5.48, 0.5, 0.08], material: { role: "trim" } },
      { kind: "block", name: "Plinth", position: [-1.54, 0, -1.12], size: [0.08, 0.5, 5.4], material: { role: "trim" } },
      { kind: "block", name: "String course", position: [1.165, 4, -3.855], size: [5.47, 0.18, 0.07], material: { role: "trim" } },
      { kind: "block", name: "String course", position: [1.165, 4, 1.615], size: [5.47, 0.18, 0.07], material: { role: "trim" } },
      { kind: "block", name: "String course", position: [-1.535, 4, -1.12], size: [0.07, 0.18, 5.4], material: { role: "trim" } },
      { kind: "block", name: "String course", position: [1.165, 8, -3.855], size: [5.47, 0.18, 0.07], material: { role: "trim" } },
      { kind: "block", name: "String course", position: [1.165, 8, 1.615], size: [5.47, 0.18, 0.07], material: { role: "trim" } },
      { kind: "block", name: "String course", position: [-1.535, 8, -1.12], size: [0.07, 0.18, 5.4], material: { role: "trim" } },
      { kind: "block", name: "Cornice", position: [1.14, 11.75, -3.88], size: [5.52, 0.25, 0.12], material: { role: "trim" } },
      { kind: "block", name: "Cornice", position: [1.14, 11.75, 1.64], size: [5.52, 0.25, 0.12], material: { role: "trim" } },
      { kind: "block", name: "Cornice", position: [-1.56, 11.75, -1.12], size: [0.12, 0.25, 5.4], material: { role: "trim" } },
      { kind: "block", name: "Floor", position: [1.2, 0, -1.12], size: [4.4, 0.1, 4.4], material: "core.pbr_flagstone" },
      { kind: "block", name: "Deck", position: [1.2, 11.4, -0.46], size: [4.4, 0.4, 3.08], material: "core.pbr_flagstone" },
      { kind: "block", name: "Deck", position: [-0.25, 11.4, -2.66], size: [1.5, 0.4, 1.32], material: "core.pbr_flagstone" },
      { kind: "block", name: "Deck", position: [2.65, 11.4, -2.66], size: [1.5, 0.4, 1.32], material: "core.pbr_flagstone" },
      { kind: "ladder", name: "Tower ladder", position: [1.2, 0.1, -2.05], yaw: 3.141593, height: 11.7, width: 0.9 },
      { kind: "block", name: "Merlon", position: [-1.05, 13, -3.57], size: [0.9, 0.75, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [1.2, 13, -3.57], size: [0.9, 0.75, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [3.45, 13, -3.57], size: [0.9, 0.75, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [-1.05, 13, 1.33], size: [0.9, 0.75, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [1.2, 13, 1.33], size: [0.9, 0.75, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [3.45, 13, 1.33], size: [0.9, 0.75, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [-1.25, 13, -1.12], size: [0.5, 0.75, 0.9], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [3.65, 13, -1.12], size: [0.5, 0.75, 0.9], material: { role: "stone" } },
      { kind: "block", name: "Coping", position: [1.18, 12.88, -3.58], size: [5.44, 0.12, 0.56], material: { role: "trim" } },
      { kind: "block", name: "Coping", position: [1.18, 12.88, 1.34], size: [5.44, 0.12, 0.56], material: { role: "trim" } },
      { kind: "block", name: "Coping", position: [-1.26, 12.88, -1.12], size: [0.56, 0.12, 4.36], material: { role: "trim" } },
      { kind: "block", name: "Coping", position: [3.64, 12.88, -1.12], size: [0.52, 0.12, 4.36], material: { role: "trim" } }
    ]
  },
  // design: Scott Johnston / Hazelwood's centre (docs/map-briefs/st_johns, PLAN_2026-11-12.md 3.2, step 3): two cells of hall on three floors with the block in front of them. North of the hall on each floor the Dorm Bay's two rooms a cell (doors wide or slim, the Room doors option); south of it an open landing the width of both cells, through a 6 m opening between short piers on each cell (as the Dorm Entry Bay's). The forward block (the cells a cell south): a half-turn Stairwell west from the ground to the first floor, the entrance hall east under a Round arch (benches, plants), a second Stairwell over the entrance hall from the first floor to the second (a Stairwell takes two levels of its cell, so they alternate cells, as in the Stair End Bay (3 floors)), and a room over the first with twin sashes south. Every stair opens north onto the landings. The forward block wears the hall's facade on its three outer sides, its top floor a twin sash and an arched window. Ends: half partitions at the landings' ends, so the Dorm Bays beside it close them; the hall's mouths meet theirs on every floor. Turrets: a Round Corner Turret in the cell either side of the forward block.
  {
    id: "setpiece.hall_centre",
    displayName: "Hall Centre (3 floors)",
    family: "academy",
    category: "Interiors",
    blurb: "The middle of a three-floor dormitory hall, 2 × 3 cells: a block standing a cell forward with a round-arched entrance, a stair to every floor, open landings off the hall, two rooms each side behind.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, -1], [1, -1], [0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 2] },
    mirror: "none",
    options: [{ name: "roomDoors", label: "Room doors", choices: [{ value: "wide", label: "Wide (2 m)", blurb: "The oak door fills the room's 2 m doorway, as first built." }, { value: "slim", label: "Slim (1.5 m)", blurb: "The doorway brought in by a jamb either side, a 1.5 m oak door in it (bots walk through on a link: sim/passages.ts)." }] }, { name: "furniture", label: "Room furniture", choices: [{ value: "paired", label: "Paired (lighter)", blurb: "Each room's two desks and their chairs are one piece, its two closet fronts another: the same rooms in fewer of the map's entities (a map as played holds at most 8,192)." }, { value: "separate", label: "Separate pieces", blurb: "Every desk, chair and closet front its own prop, as first built (hide one by its part index)." }] }, { name: "rails", label: "Stair rails", choices: [{ value: "wood", label: "Wood", blurb: "A solid wooden rail over each flight, as first built." }, { value: "metal", label: "Black metal", blurb: "A black metal Stair Railing over each flight: slim bars under a flat handrail (a dormitory stairwell)." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [1, 0], level: 0, kind: "opening" },
      { side: "E", cell: [1, 1], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 1, kind: "opening" },
      { side: "E", cell: [1, 0], level: 1, kind: "opening" },
      { side: "E", cell: [1, 1], level: 1, kind: "opening" },
      { side: "W", cell: [0, 0], level: 2, kind: "opening" },
      { side: "W", cell: [0, 1], level: 2, kind: "opening" },
      { side: "E", cell: [1, 0], level: 2, kind: "opening" },
      { side: "E", cell: [1, 1], level: 2, kind: "opening" },
      { side: "S", cell: [1, -1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 2, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 2, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 2, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 2, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: -1, z: 0, rotation: 1, edges: { "0,0,0:W": "open", "0,0,1:W": "open", "0,0,0:N": "wall", "0,0,1:N": "wall", "0,0,0:E": "window_sash", "0,0,1:E": "windows_sash", "0,0,0:S": "wall", "0,0,1:S": "window_sash" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,1:E": { role: "glass" }, "0,0,1:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: -1, z: 0, rotation: 0, edges: { "0,0,0:S": "arch_round", "0,0,0:E": "window_sash", "0,0,0:N": "open" }, glass: { "0,0,0:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.stairwell", x: 1, y: -1, z: 1, rotation: 1, edges: { "0,0,0:W": "open", "0,0,1:W": "open", "0,0,0:N": "window_sash", "0,0,1:N": "window_sash", "0,0,0:E": "windows_sash", "0,0,1:E": "window_arched", "0,0,0:S": "wall", "0,0,1:S": "wall" }, glass: { "0,0,0:N": { role: "glass" }, "0,0,1:N": { role: "glass" }, "0,0,0:E": { role: "glass" }, "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: -1, z: 2, rotation: 0, edges: { "0,0,0:S": "windows_sash", "0,0,0:W": "window_sash", "0,0,0:N": "open" }, glass: { "0,0,0:S": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Entry wall", position: [-3.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [0, 0, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [3.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0, 2.6, 5.56], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [0, 0, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-0.637, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-3.61, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [3.363, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [0.39, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [2, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 0, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [3.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Vestibule wall", position: [-3.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall", position: [3.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall (over the opening)", position: [0, 2.6, 2.44], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "light", position: [0, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "block", name: "Entry wall", position: [4.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [8, 0, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [11.5, 0, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [8, 2.6, 5.56], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [8, 0, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [4.03, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [11.97, 0, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [6, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [4.389, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [4.389, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [7.363, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [4.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [7.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [4.39, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [4.662, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [4.662, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [10, 0, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [8.389, 0, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [8.389, 0, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [11.363, 0, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [8.53, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [11.47, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [8.39, 0, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [8.662, 0, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [8.662, 0, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [6, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [10, 0, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [4.625, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [8, 0, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [11.375, 0, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Vestibule wall", position: [4.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall", position: [11.5, 0, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall (over the opening)", position: [8, 2.6, 2.44], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "light", position: [8, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [11.97, 0, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Entry wall", position: [-3.5, 4, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [0, 4, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [3.5, 4, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0, 6.6, 5.56], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [0, 4, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 4, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 4, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 4, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 4, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 4, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-0.637, 4, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-3.61, 4, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 4, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 4, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2, 4, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 4, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 4, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [3.363, 4, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [0.39, 4, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 4, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 4, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 4, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [2, 4, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 4, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 4, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [3.375, 4, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Vestibule wall", position: [-3.5, 4, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall", position: [3.5, 4, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall (over the opening)", position: [0, 6.6, 2.44], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "light", position: [0, 7.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "block", name: "Entry wall", position: [4.5, 4, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [8, 4, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [11.5, 4, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [8, 6.6, 5.56], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [8, 4, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [4.03, 4, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [11.97, 4, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [6, 4, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [4.389, 4, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [4.389, 4, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [7.363, 4, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [4.53, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [7.47, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [4.39, 4, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [4.662, 4, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [4.662, 4, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [10, 4, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [8.389, 4, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [8.389, 4, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [11.363, 4, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [8.53, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [11.47, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [8.39, 4, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [8.662, 4, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [8.662, 4, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [6, 4, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [10, 4, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [4.625, 4, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [8, 4, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [11.375, 4, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Vestibule wall", position: [4.5, 4, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall", position: [11.5, 4, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall (over the opening)", position: [8, 6.6, 2.44], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "light", position: [8, 7.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "block", name: "End partition", position: [-3.97, 4, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [11.97, 4, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Entry wall", position: [-3.5, 8, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [0, 8, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [3.5, 8, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [0, 10.6, 5.56], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [0, 8, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 8, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 8, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [-2, 8, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 8, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [-3.611, 8, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [-0.637, 8, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-3.47, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [-0.53, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-3.61, 8, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 8, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [-3.338, 8, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2, 8, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 8, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [0.389, 8, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [3.363, 8, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [0.53, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [3.47, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [0.39, 8, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 8, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [0.662, 8, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-2, 8, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [2, 8, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [-3.375, 8, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [0, 8, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [3.375, 8, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Vestibule wall", position: [-3.5, 8, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall", position: [3.5, 8, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall (over the opening)", position: [0, 10.6, 2.44], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "light", position: [0, 11.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "block", name: "Entry wall", position: [4.5, 8, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [8, 8, 5.56], size: [2, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall", position: [11.5, 8, 5.56], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "wide" } },
      { kind: "block", name: "Entry wall (over the doors)", position: [8, 10.6, 5.56], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Room partition", position: [8, 8, 8.71], size: [0.12, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [4.03, 8, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [11.97, 8, 8.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [6, 8, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [4.389, 8, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [4.389, 8, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [7.363, 8, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [4.53, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [7.47, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [4.39, 8, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [4.662, 8, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [4.662, 8, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_open", position: [10, 8, 6.18], yaw: 0, scale: 1, when: { roomDoors: "wide" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [8.389, 8, 9.38], yaw: 1.570796, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.table.desk_hutch", position: [8.389, 8, 10.78], yaw: 1.570796, scale: 1, variant: 3, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.bed.bunk_chest", position: [11.363, 8, 10.155], yaw: 0, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [8.53, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.closet_front", position: [11.47, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [8.39, 8, 7.295], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [8.662, 8, 9.165], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.seat.chair", position: [8.662, 8, 10.565], yaw: -1.570796, scale: 1, solid: false, when: { furniture: "separate" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [6, 8, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [10, 8, 5.93], yaw: 0, scale: 1, when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [4.625, 8, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [8, 8, 5.56], size: [2.5, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Entry wall (slim doors)", position: [11.375, 8, 5.56], size: [1.25, 2.6, 0.72], material: "core.pbr_plaster_white", when: { roomDoors: "slim" } },
      { kind: "block", name: "Vestibule wall", position: [4.5, 8, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall", position: [11.5, 8, 2.44], size: [1, 2.6, 0.72], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall (over the opening)", position: [8, 10.6, 2.44], size: [8, 0.9, 0.72], material: "core.pbr_plaster_white" },
      { kind: "light", position: [8, 11.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "block", name: "End partition", position: [-3.97, 8, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [11.97, 8, -0.71], size: [0.06, 3.5, 5.58], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Landing", position: [-2.5, 3.75, -5.05], size: [2, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [-2.5, 3.5, -5.05], size: [2, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [-1.75, 4, -6.05], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Landing", position: [5.5, 7.75, -5.05], size: [2, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [5.5, 7.5, -5.05], size: [2, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [6.25, 8, -6.05], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Stair ceiling", position: [8, 11.5, -8], size: [8, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair roof", position: [8, 11.7, -8], size: [8, 0.3, 8], material: { role: "roof" } },
      { kind: "prop", model: "prop.hm_rug", position: [8, 0, -7.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.seat.bench", position: [11.45, 0, -9.6], yaw: -1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.seat.bench", position: [11.45, 0, -6.4], yaw: -1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "prop.hm_houseplant_tall", position: [5, 0, -11], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.hm_houseplant_tall", position: [11, 0, -11], yaw: 0, scale: 1 },
      { kind: "light", position: [8, 3.3, -8], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 3.3, -6], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 7.3, -6], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 11.3, -8], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [-3.536, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [0.464, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [4.464, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [8.464, 0, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [-3.536, 4, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [0.464, 4, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [4.464, 4, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [8.464, 4, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [-3.536, 8, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [0.464, 8, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [4.464, 8, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.table.desk_hutch_pair", position: [8.464, 8, 10.08], yaw: 1.570796, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [6, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [10, 0, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [6, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [10, 4, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [-2, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [2, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [6, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.cabinet.closet_front_pair", position: [10, 8, 5.926], yaw: 0, scale: 1, when: { furniture: "paired" } },
      { kind: "prop", model: "kit.fence.stair_rail", position: [-1.75, 4, -6.05], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } },
      { kind: "prop", model: "kit.fence.stair_rail", position: [6.25, 8, -6.05], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } }
    ]
  },
  // design: A solid round turret of blocks in the cell's south-east corner (its centre 1.75 m in from the cell's east and south edges, so its cone's eaves stay in the cell: it stands 0.25 m off a hall on the cell's east side, over the facade's corner buttress, and 0.25 m behind that hall's south front): twelve wall faces of the look's stone 0.5 m thick, a dressed cornice at 14 m and a cap over the hollow inside: 25 blocks and its top, kept few because a map as played holds at most 8,192 entities (St. John's is near it). Top (an option): merlons on every other face of the cornice, or the Conical Turret Roof (kit.roof.cone) in slate or red shingle. Nobody gets in: it is a landmark and cover.
  {
    id: "setpiece.corner_turret_round",
    displayName: "Round Corner Turret",
    family: "academy",
    category: "Towers",
    blurb: "A round stone turret 3 m across to stand against a hall's corner, 14 m to its cornice, with merlons, a slate cone or a red shingle cone on top.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 4] },
    mirror: "free",
    options: [{ name: "top", label: "Top", choices: [{ value: "battlements", label: "Battlements" }, { value: "slate", label: "Slate cone" }, { value: "red", label: "Red shingle cone" }] }],
    ports: [],
    parts: [
      { kind: "block", name: "Shaft", position: [3.457, 0, -1.926], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: -1.832596 },
      { kind: "block", name: "Shaft", position: [3.134, 0, -1.366], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: -2.356194 },
      { kind: "block", name: "Shaft", position: [2.574, 0, -1.043], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: -2.879793 },
      { kind: "block", name: "Shaft", position: [1.926, 0, -1.043], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: 2.879793 },
      { kind: "block", name: "Shaft", position: [1.366, 0, -1.366], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: 2.356194 },
      { kind: "block", name: "Shaft", position: [1.043, 0, -1.926], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: 1.832596 },
      { kind: "block", name: "Shaft", position: [1.043, 0, -2.574], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: 1.308997 },
      { kind: "block", name: "Shaft", position: [1.366, 0, -3.134], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: 0.785398 },
      { kind: "block", name: "Shaft", position: [1.926, 0, -3.457], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: 0.261799 },
      { kind: "block", name: "Shaft", position: [2.574, 0, -3.457], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: -0.261799 },
      { kind: "block", name: "Shaft", position: [3.134, 0, -3.134], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: -0.785398 },
      { kind: "block", name: "Shaft", position: [3.457, 0, -2.574], size: [0.824, 14.2, 0.5], material: { role: "stone" }, yaw: -1.308997 },
      { kind: "block", name: "Cornice", position: [3.602, 13.9, -1.888], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: -1.832596 },
      { kind: "block", name: "Cornice", position: [3.24, 13.9, -1.26], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: -2.356194 },
      { kind: "block", name: "Cornice", position: [2.612, 13.9, -0.898], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: -2.879793 },
      { kind: "block", name: "Cornice", position: [1.888, 13.9, -0.898], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: 2.879793 },
      { kind: "block", name: "Cornice", position: [1.26, 13.9, -1.26], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: 2.356194 },
      { kind: "block", name: "Cornice", position: [0.898, 13.9, -1.888], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: 1.832596 },
      { kind: "block", name: "Cornice", position: [0.898, 13.9, -2.612], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: 1.308997 },
      { kind: "block", name: "Cornice", position: [1.26, 13.9, -3.24], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: 0.785398 },
      { kind: "block", name: "Cornice", position: [1.888, 13.9, -3.602], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: 0.261799 },
      { kind: "block", name: "Cornice", position: [2.612, 13.9, -3.602], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: -0.261799 },
      { kind: "block", name: "Cornice", position: [3.24, 13.9, -3.24], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: -0.785398 },
      { kind: "block", name: "Cornice", position: [3.602, 13.9, -2.612], size: [0.931, 0.3, 0.5], material: { role: "trim" }, yaw: -1.308997 },
      { kind: "block", name: "Cap", position: [2.25, 13.9, -2.25], size: [2.2, 0.3, 2.2], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [3.602, 14.2, -1.888], size: [0.877, 0.8, 0.4], material: { role: "stone" }, yaw: -1.832596, when: { top: "battlements" } },
      { kind: "block", name: "Merlon", position: [2.612, 14.2, -0.898], size: [0.877, 0.8, 0.4], material: { role: "stone" }, yaw: -2.879793, when: { top: "battlements" } },
      { kind: "block", name: "Merlon", position: [1.26, 14.2, -1.26], size: [0.877, 0.8, 0.4], material: { role: "stone" }, yaw: 2.356194, when: { top: "battlements" } },
      { kind: "block", name: "Merlon", position: [0.898, 14.2, -2.612], size: [0.877, 0.8, 0.4], material: { role: "stone" }, yaw: 1.308997, when: { top: "battlements" } },
      { kind: "block", name: "Merlon", position: [1.888, 14.2, -3.602], size: [0.877, 0.8, 0.4], material: { role: "stone" }, yaw: 0.261799, when: { top: "battlements" } },
      { kind: "block", name: "Merlon", position: [3.24, 14.2, -3.24], size: [0.877, 0.8, 0.4], material: { role: "stone" }, yaw: -0.785398, when: { top: "battlements" } },
      { kind: "prop", model: "kit.roof.cone", position: [2.25, 14.2, -2.25], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { top: "slate" } },
      { kind: "prop", model: "kit.roof.cone", position: [2.25, 14.2, -2.25], yaw: 0, scale: 1, variant: 1, unbreakable: true, when: { top: "red" } }
    ]
  },
  // design: Two Rooms open to each other and at both ends; the hall straddles the line between them (z 2.8 to 5.2 m from the anchor cell's centre) between plastered walls 0.3 m thick, each with a 2 m doorway at the back of its classroom (x 1.3 to 3.3: bots keep 0.8 m off walls) and an Oak Door standing open in it. A half partition at each end, so two bays side by side make a whole one. Each classroom is 7.9 m long and 6 m from the hall wall to the windows (Classroom windows: four sashes). It faces west: a Chalkboard hung 0.85 m up on the west partition with a Projector Screen above it, the teacher's Desk before it, then three School Desks rows (four desks and their chairs each, one prop a row, two each side of an aisle), from the windows to 0.3 m short of the hall's side; the aisle along the hall wall (2.3 m) and the back (2.6 m) are clear for bots. The row nearest the door is a row of three (School Desks, row of three; owner 2026-11-26), its hall-end desk left out and the row 0.18 m nearer the windows: the open door's leaf stands across the aisle along the hall wall (in the south room, and the north one mirrored), and without that desk a body and a bot's route get past it. Mirrored, each row of three is its twin (`mirrorModel`), so the free end stays at the hall. One light, in the hall. East end Closed swaps the east side's open edges for an outer wall and stops the hall's walls at it (the top floor over a lower end bay). Props a bay: 14.
  {
    id: "setpiece.classroom_bay",
    displayName: "Classroom Bay",
    family: "academy",
    category: "Interiors",
    blurb: "8 m of a school floor, 1 × 2 cells: a hall down the middle, a classroom each side with a wall of sash windows, twelve desks facing a chalkboard and a screen, the teacher's desk. Place bays end to end.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "end", label: "East end", choices: [{ value: "open", label: "Open (the hall goes on)", blurb: "The hall and the rooms run on into the next bay east, as every bay but the last." }, { value: "east", label: "Closed (the hall's end)", blurb: "An outer wall across the east end: the last bay of a floor that ends here (the top floor over a lower end bay)." }] }, { name: "pennants", label: "Pennants", choices: [{ value: "none", label: "None", blurb: "Bare walls under the ceiling." }, { value: "south", label: "South classroom", blurb: "A string of pennants along the south classroom's hall wall and windows." }, { value: "north", label: "North classroom", blurb: "A string of pennants along the north classroom's hall wall and windows." }, { value: "both", label: "Both classrooms", blurb: "Pennants in both classrooms." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "windows_school", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { end: "open" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_school", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { end: "open" } },
      { kind: "block", name: "Corridor wall", position: [-1.35, 0, 2.65], size: [5.3, 2.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wall", position: [-1.35, 0, 5.35], size: [5.3, 2.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wall", position: [3.65, 0, 2.65], size: [0.7, 2.6, 0.3], material: "core.pbr_plaster_white", when: { end: "open" } },
      { kind: "block", name: "Corridor wall (over the door)", position: [0, 2.6, 2.65], size: [8, 0.9, 0.3], material: "core.pbr_plaster_white", when: { end: "open" } },
      { kind: "block", name: "Corridor wall", position: [3.65, 0, 5.35], size: [0.7, 2.6, 0.3], material: "core.pbr_plaster_white", when: { end: "open" } },
      { kind: "block", name: "Corridor wall (over the door)", position: [0, 2.6, 5.35], size: [8, 0.9, 0.3], material: "core.pbr_plaster_white", when: { end: "open" } },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, -0.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white", when: { end: "open" } },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, 8.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white", when: { end: "open" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2.3, 0, 1.82], yaw: -3.141593, scale: 1 },
      { kind: "prop", model: "kit.table.school_desks", position: [-1.765, 0, -1.55], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.school_desks", position: [-0.465, 0, -1.55], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.school_desks_three_left", mirrorModel: "kit.table.school_desks_three_right", position: [0.835, 0, -1.73], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.desk", position: [-3.24, 0, -1.55], yaw: -1.570796, scale: 1, variant: 1 },
      { kind: "prop", model: "kit.board.chalk", position: [-3.89, 0.85, -1.55], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.board.screen", position: [-3.87, 2.1, -1.55], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.door.oak_open", position: [2.3, 0, 6.18], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.table.school_desks", position: [-1.765, 0, 9.55], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.school_desks", position: [-0.465, 0, 9.55], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.school_desks_three_right", mirrorModel: "kit.table.school_desks_three_left", position: [0.835, 0, 9.73], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.desk", position: [-3.24, 0, 9.55], yaw: -1.570796, scale: 1, variant: 1 },
      { kind: "prop", model: "kit.board.chalk", position: [-3.89, 0.85, 9.55], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.board.screen", position: [-3.87, 2.1, 9.55], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "light", position: [0, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "windows_school", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:W": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { end: "east" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_school", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" }, when: { end: "east" } },
      { kind: "block", name: "Corridor wall", position: [3.4, 0, 2.65], size: [0.2, 2.6, 0.3], material: "core.pbr_plaster_white", when: { end: "east" } },
      { kind: "block", name: "Corridor wall (over the door)", position: [-0.25, 2.6, 2.65], size: [7.5, 0.9, 0.3], material: "core.pbr_plaster_white", when: { end: "east" } },
      { kind: "block", name: "Corridor wall", position: [3.4, 0, 5.35], size: [0.2, 2.6, 0.3], material: "core.pbr_plaster_white", when: { end: "east" } },
      { kind: "block", name: "Corridor wall (over the door)", position: [-0.25, 2.6, 5.35], size: [7.5, 0.9, 0.3], material: "core.pbr_plaster_white", when: { end: "east" } },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, 2.45], yaw: 3.141593, scale: 1, unbreakable: true, when: { pennants: "south" } },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, -3.38], yaw: 0, scale: 1, unbreakable: true, when: { pennants: "south" } },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, 5.55], yaw: 0, scale: 1, unbreakable: true, when: { pennants: "north" } },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, 11.38], yaw: 3.141593, scale: 1, unbreakable: true, when: { pennants: "north" } },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, 2.45], yaw: 3.141593, scale: 1, unbreakable: true, when: { pennants: "both" } },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, -3.38], yaw: 0, scale: 1, unbreakable: true, when: { pennants: "both" } },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, 5.55], yaw: 0, scale: 1, unbreakable: true, when: { pennants: "both" } },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, 11.38], yaw: 3.141593, scale: 1, unbreakable: true, when: { pennants: "both" } }
    ]
  },
  // design: A side entry for a school hall's long side (St. John's step 5b, Stangeland / Cord's court door): the south half of a Classroom Bay is an entrance hall, 8 m across, under a Round arch (3.2 m, voussoirs on both faces) in the outer wall, its walls the look's stone inside and out, open to the hall through a 6 m opening between two short piers; a bench either side. North of the hall, the Classroom Bay's north classroom as it is. Half partitions at its ends, as a Classroom Bay's. Turn it half round for an entry on the other side; a Classroom Bay goes over it on the floor above.
  {
    id: "setpiece.classroom_entry_bay",
    displayName: "Classroom Entry Bay",
    family: "academy",
    category: "Interiors",
    blurb: "A Classroom Bay with a way in from outside on its south side: an entrance hall under a round stone arch where its south classroom would be, open to the hall; the north classroom as in a Classroom Bay.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "pennants", label: "Pennants", choices: [{ value: "none", label: "None", blurb: "Bare walls under the ceiling." }, { value: "north", label: "North classroom", blurb: "A string of pennants along the north classroom's hall wall and windows." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "arch_round", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_school", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Corridor wall", position: [-1.35, 0, 5.35], size: [5.3, 2.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wall", position: [3.65, 0, 5.35], size: [0.7, 2.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wall (over the door)", position: [0, 2.6, 5.35], size: [8, 0.9, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule pier", position: [-3.5, 0, 2.65], size: [1, 2.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule pier", position: [3.5, 0, 2.65], size: [1, 2.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Vestibule wall (over the opening)", position: [0, 2.6, 2.65], size: [8, 0.9, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, -0.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, 8.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [2.3, 0, 6.18], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.table.school_desks", position: [-1.765, 0, 9.55], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.school_desks", position: [-0.465, 0, 9.55], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.school_desks_three_right", mirrorModel: "kit.table.school_desks_three_left", position: [0.835, 0, 9.73], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.desk", position: [-3.24, 0, 9.55], yaw: -1.570796, scale: 1, variant: 1 },
      { kind: "prop", model: "kit.board.chalk", position: [-3.89, 0.85, 9.55], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.board.screen", position: [-3.87, 2.1, 9.55], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "light", position: [0, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.seat.bench", position: [-2.9, 0, -1], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.seat.bench", position: [2.9, 0, -1], yaw: -1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, 5.55], yaw: 0, scale: 1, unbreakable: true, when: { pennants: "north" } },
      { kind: "prop", model: "kit.board.pennants", position: [-0.25, 2.9, 11.38], yaw: 3.141593, scale: 1, unbreakable: true, when: { pennants: "north" } }
    ]
  },
  // design: St. John's step 6 (PLAN 3.2 D, Welles's mess hall): the room is the two cells of the bay with no wall between them (16 m across, 8 m along), so bays end to end make one long hall; the hall's ends are what it meets (a Stair End Bay's mouth). The long walls are a choice (option Long walls): arched windows (the default), a round-arched way in on one side or both, or a solid wall with the fireplace (a cold hearth of blocks: nothing burns, glows or flickers). The piers stand at the bay's west end, so a row of bays has one every 8 m. Step 7a: Main entrance north / south (the Twin arches wall style, format v49) is the hall's door from outside, two arches on a middle pier; the south banner hangs only where the south wall is not that entrance (a `when` list). The plan's floor sunk half a metre is not built (MapMaker's sunken centre is refused on the ground: no room under it); the hall is the level's 3.5 m.
  // step7d: St. John's step 7d (the owner's sketch and photos 6 and 7, OWNER_NOTES_2026-11-21). Every new option's first choice is the bay as it was, so placements made before keep their look. Floor Sunk 0.5 m: the tiles are Sunk Rooms (core.room_sunk: the slab half a metre down, the ground cut out of the cell), a footing 0.6 m wide under each long wall whose top is the doorways' threshold, one step of 0.25 m, half a metre deep, inside every doorway (4 m wide at a round arch, 7 m at the twin arches), the wall piers and the long walls' fireplaces on feet; furniture stands half a metre lower (each floor-standing part is listed for both floors). Ceiling Timber beams: kit.roof.timber_bay under the ceiling (beams over the bay's ends and its middle: over the arcade's piers). Side aisle Arcade south: kit.wall.arcade along z = 0 (half a pier at each end of the bay and a whole one in its middle, arches 3 m: a round-arched south door faces the middle pier, the twin arches face the two arches), its foot 0.45 m under the floor so one model serves both floors; the aisle is 3.1 m deep, the main hall 11.1 m. Furniture Rows (and Rows with a podium: a kit.table.lectern and a kit.monument.bell_stand against the north wall): kit.table.mess, four rows at z 1.85, 4.66, 7.47 and 10.28, evenly spaced as the photographs show them, with three aisles of 2.05 m between them (what bots need; the middle one is on the fireplace), 1.07 m between the first row and the arcade and the last row's chairs by the north wall's piers: bots keep to those aisles and reach the side aisle only through a bay whose aisle has no small tables (one with a way in on its south side, by its cross aisle), players walk in anywhere; two tables a row; the west table of each row is left out unless the West end is Open. Rows with a cross aisle: kit.table.mess_small at each end of the bay. The aisle's small tables stand only where the south wall has no way in. West end: Steps up is one step across the end between the footings; the end walls are blocks (0.45 m, a hair under the ceiling); the fireplace wall is kit.wall.fireplace between two kit.wall.panel_window, centred on the main hall (z 5.95 with the arcade, 4 without), scaled 0.96 on a level floor to stand under a 3.5 m ceiling, with one steady light at the hearth. Parts under the level's floor: map/setPieceCheck.ts allows a part up to 1 m under the piece's lowest floor.
  // piers: Owner, 2026-11-22 (the reference photos: a square limestone pier with a plain capital under each beam on the window side). Ceiling Timber beams on piers: on the north side half a pier at each end of the bay (two bays make a whole one, 1 m wide) and a whole one in the middle, 0.45 m deep (the old wall pier's face, so the aisles and the north row's chairs are where they were), each with a capital block under the beam at 3.06 m; blocks in the walls' own stone (no new model). A pier under the middle beam stands where the bay's one arched window is, so with this choice the north wall's window is the Twin sash windows (one either side of the middle pier); a bay with a way in or a fireplace in its north wall has no middle pier. The old north wall pier is left out; the south side is as it was (the arcade's piers are there, or the old wall pier).
  {
    id: "setpiece.refectory_bay",
    displayName: "Refectory Bay",
    family: "academy",
    category: "Interiors",
    blurb: "8 m of a mess hall, 1 × 2 cells: one room 16 m across, dressed stone walls, arched windows, piers, tables, a chandelier. Place bays end to end. Options: ways in, a sunk floor, a timber ceiling, an arcade, mess tables, flags, an end wall.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "walls", label: "Long walls", choices: [{ value: "windows", label: "Arched windows", blurb: "An arched window in each long wall, as every bay but the ones with a way in or the fireplace." }, { value: "door_south", label: "A door south", blurb: "A round-arched doorway in the south wall (an open way in from outside); arched window north." }, { value: "door_north", label: "A door north", blurb: "A round-arched doorway in the north wall; arched window south." }, { value: "doors", label: "Doors both sides", blurb: "Round-arched doorways in both long walls: a way through the hall." }, { value: "fire_north", label: "Fireplace north", blurb: "The north wall solid with a stone fireplace against it (a cold hearth: nothing burns or flickers); arched window south." }, { value: "fire_south", label: "Fireplace south", blurb: "The south wall solid with the fireplace; arched window north." }, { value: "main_north", label: "Main entrance north", blurb: "Twin round arches on a middle pier in the north wall: the hall's main way in from outside; arched window south." }, { value: "main_south", label: "Main entrance south", blurb: "Twin round arches on a middle pier in the south wall: the hall's main way in from outside; arched window north." }] }, { name: "floor", label: "Floor", choices: [{ value: "level", label: "Level", blurb: "The floor at the level of its doorways, as every room." }, { value: "sunk", label: "Sunk 0.5 m", blurb: "The whole floor half a metre down (a hall you step down into), a step at every doorway; 4 m to the ceiling. Needs nothing built below. Give every bay of the hall the same floor, and Steps up at an end that meets a level floor." }] }, { name: "ceiling", label: "Ceiling", choices: [{ value: "plain", label: "Plain", blurb: "The floor above, or the roof, as it comes." }, { value: "timber", label: "Timber beams", blurb: "A dark timber ceiling hung under it: two heavy beams across the hall on stone corbels, joists along it, boards over them (0.44 m deep at the beams)." }, { value: "timber_piers", label: "Timber beams on piers", blurb: "The timber ceiling, and on the north side a square stone pier with a plain capital under every beam (every 4 m, as the arcade's); the north wall's window becomes two sash windows between the piers." }] }, { name: "aisle", label: "Side aisle", choices: [{ value: "none", label: "None", blurb: "One room, 16 m across." }, { value: "arcade", label: "Arcade south", blurb: "A row of stone piers with small round arches along the hall, 4 m from the south wall: a side aisle behind it, the main hall 12 m across. Mirror the bay for an aisle on the other side." }] }, { name: "furniture", label: "Furniture", choices: [{ value: "benches", label: "Two tables with benches", blurb: "Two long tables across the bay with a bench either side." }, { value: "rows", label: "Rows of mess tables", blurb: "Four rows of long mess tables with chairs along the hall, an aisle between each row and the next; small tables turned the other way in the side aisle, if there is one." }, { value: "rows_gap", label: "Rows with a cross aisle", blurb: "The four rows broken in the bay's middle by a cross aisle 4 m wide: for a bay with doors, and between the two halves of each row." }, { value: "rows_podium", label: "Rows with a podium", blurb: "The four rows, and a wooden lectern and a brass bell on a stand against the north wall by the pier." }, { value: "none", label: "None", blurb: "No tables." }] }, { name: "lights", label: "Chandelier", choices: [{ value: "iron", label: "Iron ring", blurb: "One iron chandelier in the middle." }, { value: "bowls", label: "Two with pale bowls", blurb: "Two round iron chandeliers with pale bowls hung on chains, side by side across the hall. One steady light a bay either way." }] }, { name: "flags", label: "Flags", choices: [{ value: "none", label: "None", blurb: "No flags." }, { value: "hung", label: "Hung along both sides", blurb: "A row of four flags hung out over the hall on each side: colour fields of our own, no country's and no school's." }] }, { name: "end", label: "West end", choices: [{ value: "open", label: "Open", blurb: "The hall runs on into the next bay." }, { value: "steps", label: "Steps up", blurb: "For a sunk floor: a step across the whole west end, up to what the hall meets there (a Stair End Bay's mouth, a level floor)." }, { value: "wall", label: "End wall", blurb: "A stone wall closes the west end." }, { value: "fireplace", label: "Fireplace wall", blurb: "The end wall with a stone fireplace in its middle under a picture, dark panelling and a tall window either side; a steady warm light at the hearth (nothing burns or flickers)." }, { value: "drinks", label: "Drink stations", blurb: "The end wall with three drink stations along it." }, { value: "fire_drinks", label: "Fireplace and drink stations", blurb: "The fireplace wall with a drink station before the panelling either side of the hearth." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_arched", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "windows", floor: "level" }, glass: { "0,0,0:S": { role: "glass" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "windows", floor: "level", ceiling: ["plain", "timber"] }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "arch_round", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "door_south", floor: "level" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "door_south", floor: "level", ceiling: ["plain", "timber"] }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_arched", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "door_north", floor: "level" }, glass: { "0,0,0:S": { role: "glass" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "door_north", floor: "level" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "arch_round", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "doors", floor: "level" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "doors", floor: "level" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_arched", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "fire_north", floor: "level" }, glass: { "0,0,0:S": { role: "glass" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "fire_north", floor: "level" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "wall", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "fire_south", floor: "level" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "fire_south", floor: "level", ceiling: ["plain", "timber"] }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "block", name: "Pier", position: [-3.62, 0, -3.4], size: [0.76, 3.5, 0.7], material: { role: "trim" } },
      { kind: "block", name: "Pier", position: [-3.62, 0, 11.4], size: [0.76, 3.5, 0.7], material: { role: "trim" }, when: { ceiling: ["plain", "timber"] } },
      { kind: "prop", model: "prop.dg_table_long", position: [0.3, 0, 1.55], yaw: 1.570796, scale: 1, when: { furniture: "benches", floor: "level" } },
      { kind: "prop", model: "kit.seat.bench", position: [0.3, 0, 0.6], yaw: 3.141593, scale: 1, variant: 0, when: { furniture: "benches", floor: "level" } },
      { kind: "prop", model: "kit.seat.bench", position: [0.3, 0, 2.5], yaw: 0, scale: 1, variant: 0, when: { furniture: "benches", floor: "level" } },
      { kind: "prop", model: "prop.dg_table_long", position: [0.3, 0, 6.45], yaw: 1.570796, scale: 1, when: { furniture: "benches", floor: "level" } },
      { kind: "prop", model: "kit.seat.bench", position: [0.3, 0, 5.5], yaw: 3.141593, scale: 1, variant: 0, when: { furniture: "benches", floor: "level" } },
      { kind: "prop", model: "kit.seat.bench", position: [0.3, 0, 7.4], yaw: 0, scale: 1, variant: 0, when: { furniture: "benches", floor: "level" } },
      { kind: "prop", model: "prop.hm_chandelier", position: [0.3, 2.5, 4], yaw: 0, scale: 1, unbreakable: true, when: { lights: "iron" } },
      { kind: "light", position: [0.3, 2.9, 4], fixture: "none", color: "#ffdcae", intensity: 1, range: 11 },
      { kind: "prop", model: "prop.dg_banner", position: [-2.4, 0.9, -3.66], yaw: 0, scale: 0.9, unbreakable: true, when: { walls: ["windows", "door_south", "door_north", "doors", "fire_north", "fire_south", "main_north"] } },
      { kind: "block", name: "Hearth", position: [0, 0, 11.1], size: [3.2, 0.12, 1.3], material: "core.pbr_flagstone", tint: "#7d776e", when: { walls: "fire_north" } },
      { kind: "block", name: "Fireplace jamb", position: [-1.15, 0, 11.475], size: [0.45, 1.55, 0.55], material: { role: "trim" }, when: { walls: "fire_north" } },
      { kind: "block", name: "Fireplace jamb", position: [1.15, 0, 11.475], size: [0.45, 1.55, 0.55], material: { role: "trim" }, when: { walls: "fire_north" } },
      { kind: "block", name: "Mantel", position: [0, 1.55, 11.4], size: [3.1, 0.22, 0.7], material: { role: "trim" }, when: { walls: "fire_north" } },
      { kind: "block", name: "Firebox", position: [0, 0.12, 11.65], size: [1.9, 1.43, 0.4], material: "core.pbr_charred_wood", tint: "#3a3632", when: { walls: "fire_north" } },
      { kind: "block", name: "Chimney breast", position: [0, 1.77, 11.525], size: [2.5, 1.73, 0.45], material: { role: "stone" }, when: { walls: "fire_north" } },
      { kind: "block", name: "Hearth", position: [0, 0, -3.1], size: [3.2, 0.12, 1.3], material: "core.pbr_flagstone", tint: "#7d776e", when: { walls: "fire_south" } },
      { kind: "block", name: "Fireplace jamb", position: [-1.15, 0, -3.475], size: [0.45, 1.55, 0.55], material: { role: "trim" }, when: { walls: "fire_south" } },
      { kind: "block", name: "Fireplace jamb", position: [1.15, 0, -3.475], size: [0.45, 1.55, 0.55], material: { role: "trim" }, when: { walls: "fire_south" } },
      { kind: "block", name: "Mantel", position: [0, 1.55, -3.4], size: [3.1, 0.22, 0.7], material: { role: "trim" }, when: { walls: "fire_south" } },
      { kind: "block", name: "Firebox", position: [0, 0.12, -3.65], size: [1.9, 1.43, 0.4], material: "core.pbr_charred_wood", tint: "#3a3632", when: { walls: "fire_south" } },
      { kind: "block", name: "Chimney breast", position: [0, 1.77, -3.525], size: [2.5, 1.73, 0.45], material: { role: "stone" }, when: { walls: "fire_south" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_arched", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "main_north", floor: "level" }, glass: { "0,0,0:S": { role: "glass" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_twin", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "main_north", floor: "level" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "arch_twin", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "main_south", floor: "level" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "main_south", floor: "level", ceiling: ["plain", "timber"] }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_arched", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk", walls: ["windows", "door_north", "fire_north", "main_north"] }, glass: { "0,0,0:S": { role: "glass" } } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "arch_round", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk", walls: ["door_south", "doors"] } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "wall", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk", walls: ["fire_south"] } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "arch_twin", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk", walls: ["main_south"] } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk", walls: ["windows", "door_south", "fire_south", "main_south"], ceiling: ["plain", "timber"] }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk", walls: ["door_north", "doors"] } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk", walls: ["fire_north"] } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_twin", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk", walls: ["main_north"] } },
      { kind: "block", name: "Footing", position: [0, -0.5, -3.7], size: [8, 0.5, 0.6], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Footing", position: [0, -0.5, 11.7], size: [8, 0.5, 0.6], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Pier foot", position: [-3.62, -0.5, -3.225], size: [0.76, 0.5, 0.35], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Pier foot", position: [-3.62, -0.5, 11.225], size: [0.76, 0.5, 0.35], material: { role: "trim" }, when: { floor: "sunk", ceiling: ["plain", "timber"] } },
      { kind: "block", name: "Door step", position: [0, -0.5, -3.15], size: [4, 0.25, 0.5], material: { role: "trim" }, when: { floor: "sunk", walls: ["door_south", "doors"] } },
      { kind: "block", name: "Door step", position: [0, -0.5, 11.15], size: [4, 0.25, 0.5], material: { role: "trim" }, when: { floor: "sunk", walls: ["door_north", "doors"] } },
      { kind: "block", name: "Door step", position: [0, -0.5, -3.15], size: [7, 0.25, 0.5], material: { role: "trim" }, when: { floor: "sunk", walls: "main_south" } },
      { kind: "block", name: "Door step", position: [0, -0.5, 11.15], size: [7, 0.25, 0.5], material: { role: "trim" }, when: { floor: "sunk", walls: "main_north" } },
      { kind: "block", name: "Hearth plinth", position: [0, -0.5, 10.925], size: [3.2, 0.5, 0.95], material: { role: "trim" }, when: { floor: "sunk", walls: "fire_north" } },
      { kind: "block", name: "Hearth plinth", position: [0, -0.5, -2.925], size: [3.2, 0.5, 0.95], material: { role: "trim" }, when: { floor: "sunk", walls: "fire_south" } },
      { kind: "prop", model: "prop.dg_table_long", position: [0.3, -0.5, 1.55], yaw: 1.570796, scale: 1, when: { furniture: "benches", floor: "sunk" } },
      { kind: "prop", model: "kit.seat.bench", position: [0.3, -0.5, 0.6], yaw: 3.141593, scale: 1, variant: 0, when: { furniture: "benches", floor: "sunk" } },
      { kind: "prop", model: "kit.seat.bench", position: [0.3, -0.5, 2.5], yaw: 0, scale: 1, variant: 0, when: { furniture: "benches", floor: "sunk" } },
      { kind: "prop", model: "prop.dg_table_long", position: [0.3, -0.5, 6.45], yaw: 1.570796, scale: 1, when: { furniture: "benches", floor: "sunk" } },
      { kind: "prop", model: "kit.seat.bench", position: [0.3, -0.5, 5.5], yaw: 3.141593, scale: 1, variant: 0, when: { furniture: "benches", floor: "sunk" } },
      { kind: "prop", model: "kit.seat.bench", position: [0.3, -0.5, 7.4], yaw: 0, scale: 1, variant: 0, when: { furniture: "benches", floor: "sunk" } },
      { kind: "prop", model: "kit.roof.timber_bay", position: [0, 2.8, 4], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { ceiling: ["timber", "timber_piers"] } },
      { kind: "prop", model: "kit.wall.arcade", position: [0, -0.45, 0], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { aisle: "arcade" } },
      { kind: "prop", model: "kit.table.mess", position: [-1.95, 0, 1.85], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "level", end: "open" } },
      { kind: "prop", model: "kit.table.mess", position: [1.95, 0, 1.85], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "level" } },
      { kind: "prop", model: "kit.table.mess", position: [-1.95, 0, 4.66], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "level", end: "open" } },
      { kind: "prop", model: "kit.table.mess", position: [1.95, 0, 4.66], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "level" } },
      { kind: "prop", model: "kit.table.mess", position: [-1.95, 0, 7.47], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "level", end: "open" } },
      { kind: "prop", model: "kit.table.mess", position: [1.95, 0, 7.47], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "level" } },
      { kind: "prop", model: "kit.table.mess", position: [-1.95, 0, 10.28], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "level", end: "open" } },
      { kind: "prop", model: "kit.table.mess", position: [1.95, 0, 10.28], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "level" } },
      { kind: "prop", model: "kit.table.mess", position: [-1.95, -0.5, 1.85], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "sunk", end: "open" } },
      { kind: "prop", model: "kit.table.mess", position: [1.95, -0.5, 1.85], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "sunk" } },
      { kind: "prop", model: "kit.table.mess", position: [-1.95, -0.5, 4.66], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "sunk", end: "open" } },
      { kind: "prop", model: "kit.table.mess", position: [1.95, -0.5, 4.66], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "sunk" } },
      { kind: "prop", model: "kit.table.mess", position: [-1.95, -0.5, 7.47], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "sunk", end: "open" } },
      { kind: "prop", model: "kit.table.mess", position: [1.95, -0.5, 7.47], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "sunk" } },
      { kind: "prop", model: "kit.table.mess", position: [-1.95, -0.5, 10.28], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "sunk", end: "open" } },
      { kind: "prop", model: "kit.table.mess", position: [1.95, -0.5, 10.28], yaw: 0, scale: 1, variant: 0, when: { furniture: ["rows", "rows_podium"], floor: "sunk" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.05, 0, 1.85], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "level", end: "open" } },
      { kind: "prop", model: "kit.table.mess_small", position: [3.05, 0, 1.85], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "level" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.05, 0, 4.66], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "level", end: "open" } },
      { kind: "prop", model: "kit.table.mess_small", position: [3.05, 0, 4.66], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "level" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.05, 0, 7.47], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "level", end: "open" } },
      { kind: "prop", model: "kit.table.mess_small", position: [3.05, 0, 7.47], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "level" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.05, 0, 10.28], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "level", end: "open" } },
      { kind: "prop", model: "kit.table.mess_small", position: [3.05, 0, 10.28], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "level" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.05, -0.5, 1.85], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "sunk", end: "open" } },
      { kind: "prop", model: "kit.table.mess_small", position: [3.05, -0.5, 1.85], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "sunk" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.05, -0.5, 4.66], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "sunk", end: "open" } },
      { kind: "prop", model: "kit.table.mess_small", position: [3.05, -0.5, 4.66], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "sunk" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.05, -0.5, 7.47], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "sunk", end: "open" } },
      { kind: "prop", model: "kit.table.mess_small", position: [3.05, -0.5, 7.47], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "sunk" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.05, -0.5, 10.28], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "sunk", end: "open" } },
      { kind: "prop", model: "kit.table.mess_small", position: [3.05, -0.5, 10.28], yaw: 0, scale: 1, variant: 0, when: { furniture: "rows_gap", floor: "sunk" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.2, 0, -2.1], yaw: 1.570796, scale: 1, variant: 0, when: { aisle: "arcade", furniture: ["rows", "rows_gap", "rows_podium"], walls: ["windows", "door_north", "fire_north", "main_north"], floor: "level" } },
      { kind: "prop", model: "kit.table.mess_small", position: [0, 0, -2.1], yaw: 1.570796, scale: 1, variant: 0, when: { aisle: "arcade", furniture: ["rows", "rows_gap", "rows_podium"], walls: ["windows", "door_north", "fire_north", "main_north"], floor: "level" } },
      { kind: "prop", model: "kit.table.mess_small", position: [-3.2, -0.5, -2.1], yaw: 1.570796, scale: 1, variant: 0, when: { aisle: "arcade", furniture: ["rows", "rows_gap", "rows_podium"], walls: ["windows", "door_north", "fire_north", "main_north"], floor: "sunk" } },
      { kind: "prop", model: "kit.table.mess_small", position: [0, -0.5, -2.1], yaw: 1.570796, scale: 1, variant: 0, when: { aisle: "arcade", furniture: ["rows", "rows_gap", "rows_podium"], walls: ["windows", "door_north", "fire_north", "main_north"], floor: "sunk" } },
      { kind: "prop", model: "kit.lamp.chandelier_bowl", position: [0, 1.9, 3.2], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { lights: "bowls" } },
      { kind: "prop", model: "kit.lamp.chandelier_bowl", position: [0, 1.9, 8.8], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { lights: "bowls" } },
      { kind: "prop", model: "kit.board.flags", position: [0, 1.78, 10.8], yaw: 3.141593, scale: 1, variant: 0, unbreakable: true, when: { flags: "hung" } },
      { kind: "prop", model: "kit.board.flags", position: [0, 1.78, -2.8], yaw: 0, scale: 1, variant: 1, unbreakable: true, when: { flags: "hung", aisle: "none" } },
      { kind: "prop", model: "kit.board.flags", position: [0, 1.78, 1], yaw: 0, scale: 1, variant: 1, unbreakable: true, when: { flags: "hung", aisle: "arcade" } },
      { kind: "prop", model: "kit.table.lectern", position: [-2.2, 0, 11.27], yaw: 3.141593, scale: 1, variant: 0, when: { furniture: "rows_podium", floor: "level" } },
      { kind: "prop", model: "kit.monument.bell_stand", position: [-2.9, 0, 11.27], yaw: 0, scale: 0.65, variant: 0, when: { furniture: "rows_podium", floor: "level" } },
      { kind: "prop", model: "kit.table.lectern", position: [-2.2, -0.5, 11.27], yaw: 3.141593, scale: 1, variant: 0, when: { furniture: "rows_podium", floor: "sunk" } },
      { kind: "prop", model: "kit.monument.bell_stand", position: [-2.9, -0.5, 11.27], yaw: 0, scale: 0.65, variant: 0, when: { furniture: "rows_podium", floor: "sunk" } },
      { kind: "block", name: "End step", position: [-3.75, -0.5, 4], size: [0.5, 0.25, 14.8], material: { role: "trim" }, when: { end: "steps", floor: "sunk" } },
      { kind: "block", name: "End wall", position: [-3.725, 0, 4], size: [0.45, 3.48, 15], material: { role: "trim" }, when: { end: ["wall", "fireplace", "drinks", "fire_drinks"], floor: "level" } },
      { kind: "block", name: "End wall", position: [-3.725, -0.5, 4], size: [0.45, 3.98, 15], material: { role: "trim" }, when: { end: ["wall", "fireplace", "drinks", "fire_drinks"], floor: "sunk" } },
      { kind: "prop", model: "kit.wall.fireplace", position: [-3.116, 0, 4], yaw: 1.570796, scale: 0.96, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "none", floor: "level" } },
      { kind: "prop", model: "kit.wall.panel_window", position: [-3.423, 0, 0.736], yaw: 1.570796, scale: 0.96, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "none", floor: "level" } },
      { kind: "prop", model: "kit.wall.panel_window", position: [-3.423, 0, 7.264], yaw: 1.570796, scale: 0.96, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "none", floor: "level" } },
      { kind: "prop", model: "kit.wall.fireplace", position: [-3.1, -0.5, 4], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "none", floor: "sunk" } },
      { kind: "prop", model: "kit.wall.panel_window", position: [-3.42, -0.5, 0.6], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "none", floor: "sunk" } },
      { kind: "prop", model: "kit.wall.panel_window", position: [-3.42, -0.5, 7.4], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "none", floor: "sunk" } },
      { kind: "light", position: [-2.5, 0.5, 4], fixture: "none", color: "#ff9a55", intensity: 0.5, range: 5, when: { end: ["fireplace", "fire_drinks"], aisle: "none" } },
      { kind: "prop", model: "kit.wall.fireplace", position: [-3.116, 0, 5.95], yaw: 1.570796, scale: 0.96, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "arcade", floor: "level" } },
      { kind: "prop", model: "kit.wall.panel_window", position: [-3.423, 0, 2.686], yaw: 1.570796, scale: 0.96, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "arcade", floor: "level" } },
      { kind: "prop", model: "kit.wall.panel_window", position: [-3.423, 0, 9.214], yaw: 1.570796, scale: 0.96, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "arcade", floor: "level" } },
      { kind: "prop", model: "kit.wall.fireplace", position: [-3.1, -0.5, 5.95], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "arcade", floor: "sunk" } },
      { kind: "prop", model: "kit.wall.panel_window", position: [-3.42, -0.5, 2.55], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "arcade", floor: "sunk" } },
      { kind: "prop", model: "kit.wall.panel_window", position: [-3.42, -0.5, 9.35], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { end: ["fireplace", "fire_drinks"], aisle: "arcade", floor: "sunk" } },
      { kind: "light", position: [-2.5, 0.5, 5.95], fixture: "none", color: "#ff9a55", intensity: 0.5, range: 5, when: { end: ["fireplace", "fire_drinks"], aisle: "arcade" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-3.15, 0, 2.2], yaw: 1.570796, scale: 1, variant: 0, when: { end: "drinks", floor: "level" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-3.15, 0, 6], yaw: 1.570796, scale: 1, variant: 0, when: { end: "drinks", floor: "level" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-3.15, 0, 9.8], yaw: 1.570796, scale: 1, variant: 0, when: { end: "drinks", floor: "level" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-3.15, -0.5, 2.2], yaw: 1.570796, scale: 1, variant: 0, when: { end: "drinks", floor: "sunk" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-3.15, -0.5, 6], yaw: 1.570796, scale: 1, variant: 0, when: { end: "drinks", floor: "sunk" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-3.15, -0.5, 9.8], yaw: 1.570796, scale: 1, variant: 0, when: { end: "drinks", floor: "sunk" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-2.97, 0, 0.736], yaw: 1.570796, scale: 1, variant: 0, when: { end: "fire_drinks", aisle: "none", floor: "level" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-2.97, 0, 7.264], yaw: 1.570796, scale: 1, variant: 0, when: { end: "fire_drinks", aisle: "none", floor: "level" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-2.97, -0.5, 0.6], yaw: 1.570796, scale: 1, variant: 0, when: { end: "fire_drinks", aisle: "none", floor: "sunk" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-2.97, -0.5, 7.4], yaw: 1.570796, scale: 1, variant: 0, when: { end: "fire_drinks", aisle: "none", floor: "sunk" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-2.97, 0, 2.686], yaw: 1.570796, scale: 1, variant: 0, when: { end: "fire_drinks", aisle: "arcade", floor: "level" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-2.97, 0, 9.214], yaw: 1.570796, scale: 1, variant: 0, when: { end: "fire_drinks", aisle: "arcade", floor: "level" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-2.97, -0.5, 2.55], yaw: 1.570796, scale: 1, variant: 0, when: { end: "fire_drinks", aisle: "arcade", floor: "sunk" } },
      { kind: "prop", model: "kit.shop.drink_station", position: [-2.97, -0.5, 9.35], yaw: 1.570796, scale: 1, variant: 0, when: { end: "fire_drinks", aisle: "arcade", floor: "sunk" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "level", walls: ["windows", "door_south", "fire_south", "main_south"], ceiling: "timber_piers" }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk", walls: ["windows", "door_south", "fire_south", "main_south"], ceiling: "timber_piers" }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "block", name: "Beam pier", position: [-3.75, 0, 11.275], size: [0.5, 2.78, 0.45], material: { role: "trim" }, when: { ceiling: "timber_piers" } },
      { kind: "block", name: "Capital", position: [-3.7, 2.78, 11.225], size: [0.6, 0.28, 0.55], material: { role: "trim" }, when: { ceiling: "timber_piers" } },
      { kind: "block", name: "Pier foot", position: [-3.75, -0.5, 11.225], size: [0.5, 0.5, 0.35], material: { role: "trim" }, when: { ceiling: "timber_piers", floor: "sunk" } },
      { kind: "block", name: "Beam pier", position: [3.75, 0, 11.275], size: [0.5, 2.78, 0.45], material: { role: "trim" }, when: { ceiling: "timber_piers" } },
      { kind: "block", name: "Capital", position: [3.7, 2.78, 11.225], size: [0.6, 0.28, 0.55], material: { role: "trim" }, when: { ceiling: "timber_piers" } },
      { kind: "block", name: "Pier foot", position: [3.75, -0.5, 11.225], size: [0.5, 0.5, 0.35], material: { role: "trim" }, when: { ceiling: "timber_piers", floor: "sunk" } },
      { kind: "block", name: "Beam pier", position: [0, 0, 11.275], size: [1, 2.78, 0.45], material: { role: "trim" }, when: { ceiling: "timber_piers", walls: ["windows", "door_south", "fire_south", "main_south"] } },
      { kind: "block", name: "Capital", position: [0, 2.78, 11.225], size: [1.2, 0.28, 0.55], material: { role: "trim" }, when: { ceiling: "timber_piers", walls: ["windows", "door_south", "fire_south", "main_south"] } },
      { kind: "block", name: "Pier foot", position: [0, -0.5, 11.225], size: [1, 0.5, 0.35], material: { role: "trim" }, when: { ceiling: "timber_piers", walls: ["windows", "door_south", "fire_south", "main_south"], floor: "sunk" } }
    ]
  },
  // design: St. John's step 7d (the owner's sketch: "line and cafeteria food" in a strip between the kitchen and the hall). A Refectory Bay's shell (the same arched windows, wall piers, floors and footings) with three kit.shop.serving_line across the hall at x 0.45 to 1.55, from the north wall to z 0.7: diners queue along their west side, the servers' strip is 2.45 m to the bay's east end (the kitchen's wall), reached round the line's south end (4.2 m). Both ends are open: west to the hall, east to the Refectory Kitchen, whose wall and doorway are its own.
  {
    id: "setpiece.refectory_servery",
    displayName: "Refectory Serving Bay",
    family: "academy",
    category: "Interiors",
    blurb: "8 m of a mess hall with the serving line across it, 1 × 2 cells: three serving counters from the north wall (tray rail, hot wells, sneeze guard), a way round their south end. Place it between a Refectory Bay and a Refectory Kitchen.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "floor", label: "Floor", choices: [{ value: "level", label: "Level", blurb: "The floor at the level of its doorways." }, { value: "sunk", label: "Sunk 0.5 m", blurb: "The floor half a metre down, as a mess hall's sunk bays beside it (Sunk Rooms; footings under the walls). Needs nothing built below." }] }, { name: "ceiling", label: "Ceiling", choices: [{ value: "plain", label: "Plain", blurb: "The floor above, or the roof, as it comes." }, { value: "timber", label: "Timber beams", blurb: "The mess hall's timber ceiling carried on over the line." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_arched", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "level" }, glass: { "0,0,0:S": { role: "glass" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "level" }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_arched", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk" }, glass: { "0,0,0:S": { role: "glass" } } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk" }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "block", name: "Footing", position: [0, -0.5, -3.7], size: [8, 0.5, 0.6], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Footing", position: [0, -0.5, 11.7], size: [8, 0.5, 0.6], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Pier", position: [-3.62, 0, -3.4], size: [0.76, 3.5, 0.7], material: { role: "trim" } },
      { kind: "block", name: "Pier", position: [-3.62, 0, 11.4], size: [0.76, 3.5, 0.7], material: { role: "trim" } },
      { kind: "block", name: "Pier foot", position: [-3.62, -0.5, -3.225], size: [0.76, 0.5, 0.35], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Pier foot", position: [-3.62, -0.5, 11.225], size: [0.76, 0.5, 0.35], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.shop.serving_line", position: [1, 0, 9.6], yaw: 1.570796, scale: 1, variant: 0, when: { floor: "level" } },
      { kind: "prop", model: "kit.shop.serving_line", position: [1, 0, 6], yaw: 1.570796, scale: 1, variant: 0, when: { floor: "level" } },
      { kind: "prop", model: "kit.shop.serving_line", position: [1, 0, 2.4], yaw: 1.570796, scale: 1, variant: 0, when: { floor: "level" } },
      { kind: "prop", model: "kit.shop.serving_line", position: [1, -0.5, 9.6], yaw: 1.570796, scale: 1, variant: 0, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.shop.serving_line", position: [1, -0.5, 6], yaw: 1.570796, scale: 1, variant: 0, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.shop.serving_line", position: [1, -0.5, 2.4], yaw: 1.570796, scale: 1, variant: 0, when: { floor: "sunk" } },
      { kind: "light", position: [-0.5, 2.9, 4], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 11 },
      { kind: "prop", model: "kit.roof.timber_bay", position: [0, 2.8, 4], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { ceiling: "timber" } }
    ]
  },
  // design: St. John's step 7d (the owner's sketch: the kitchen at the far left, the full depth of the room, behind the line). A Refectory Bay's shell (arched windows both sides, so a hall's outside keeps its rhythm) between two cross walls of blocks: the west one 0.3 m thick with a doorway 2.4 m wide and 2.4 m high at the bay's middle (z 2.8 to 5.2) onto the serving line's staff side; the east one 0.45 m thick, solid, or with the same doorway (East end, Back door: where a Stair End Bay's mouth is; a step in the doorway over a sunk floor). Cross walls are blocks so the piece works in the middle of a hall's cells (a side's wall style would stand on the floor's own level and leave a gap under it over a sunk floor). Equipment, all models the kit had: three Stoves and two Fridges along the east wall, three Kitchen Cabinets as a prep counter, two Shelf Ends (boxes) on the south wall either side of the window; new: the walk-in cooler's door (kit.door.walk_in, a still prop on the east wall). One ceiling light.
  {
    id: "setpiece.refectory_kitchen",
    displayName: "Refectory Kitchen",
    family: "academy",
    category: "Interiors",
    blurb: "A mess hall's kitchen closing the hall's east end, 1 × 2 cells: a wall with a doorway to the serving line, ranges and fridges, a prep counter, shelving, a walk-in cooler's door. Mirror it for a west end.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "floor", label: "Floor", choices: [{ value: "level", label: "Level", blurb: "The floor at the level of its doorways." }, { value: "sunk", label: "Sunk 0.5 m", blurb: "The floor half a metre down, as a mess hall's sunk bays beside it (Sunk Rooms; footings under the walls). Needs nothing built below." }] }, { name: "end", label: "East end", choices: [{ value: "wall", label: "Wall", blurb: "A solid wall closes the hall's end." }, { value: "door", label: "Back door", blurb: "The end wall with a doorway 2.4 m wide in its middle (a Stair End Bay's mouth is there), a step up to it over a sunk floor." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_arched", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "level" }, glass: { "0,0,0:S": { role: "glass" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_flagstone", tint: "#b9b3a7" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "level" }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "window_arched", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk" }, glass: { "0,0,0:S": { role: "glass" } } },
      { kind: "tile", tile: "core.room_sunk", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#6b4636" }, walls: { role: "trim" }, solids: { role: "wood" }, underside: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { floor: "sunk" }, glass: { "0,0,0:N": { role: "glass" } } },
      { kind: "block", name: "Footing", position: [0, -0.5, -3.7], size: [8, 0.5, 0.6], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Footing", position: [0, -0.5, 11.7], size: [8, 0.5, 0.6], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Kitchen wall", position: [-3.85, 0, -0.35], size: [0.3, 3.48, 6.3], material: { role: "trim" }, when: { floor: "level" } },
      { kind: "block", name: "Kitchen wall", position: [-3.85, 0, 8.35], size: [0.3, 3.48, 6.3], material: { role: "trim" }, when: { floor: "level" } },
      { kind: "block", name: "Kitchen wall", position: [-3.85, -0.5, -0.35], size: [0.3, 3.98, 6.3], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Kitchen wall", position: [-3.85, -0.5, 8.35], size: [0.3, 3.98, 6.3], material: { role: "trim" }, when: { floor: "sunk" } },
      { kind: "block", name: "Lintel", position: [-3.85, 2.4, 4], size: [0.3, 1.08, 2.4], material: { role: "trim" } },
      { kind: "block", name: "End wall", position: [3.725, 0, 4], size: [0.45, 3.48, 15], material: { role: "trim" }, when: { end: "wall", floor: "level" } },
      { kind: "block", name: "End wall", position: [3.725, 0, -0.35], size: [0.45, 3.48, 6.3], material: { role: "trim" }, when: { end: "door", floor: "level" } },
      { kind: "block", name: "End wall", position: [3.725, 0, 8.35], size: [0.45, 3.48, 6.3], material: { role: "trim" }, when: { end: "door", floor: "level" } },
      { kind: "block", name: "End wall", position: [3.725, -0.5, 4], size: [0.45, 3.98, 15], material: { role: "trim" }, when: { end: "wall", floor: "sunk" } },
      { kind: "block", name: "End wall", position: [3.725, -0.5, -0.35], size: [0.45, 3.98, 6.3], material: { role: "trim" }, when: { end: "door", floor: "sunk" } },
      { kind: "block", name: "End wall", position: [3.725, -0.5, 8.35], size: [0.45, 3.98, 6.3], material: { role: "trim" }, when: { end: "door", floor: "sunk" } },
      { kind: "block", name: "Lintel", position: [3.725, 2.4, 4], size: [0.45, 1.08, 2.4], material: { role: "trim" }, when: { end: "door" } },
      { kind: "block", name: "Door step", position: [3.75, -0.5, 4], size: [0.5, 0.25, 2.4], material: { role: "trim" }, when: { end: "door", floor: "sunk" } },
      { kind: "prop", model: "kit.appliance.stove", position: [3.02, 0, 8.2], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "level" } },
      { kind: "prop", model: "kit.appliance.stove", position: [3.02, 0, 9.15], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "level" } },
      { kind: "prop", model: "kit.appliance.stove", position: [3.02, 0, 10.1], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "level" } },
      { kind: "prop", model: "kit.appliance.fridge", position: [3.1, 0, 6], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "level" } },
      { kind: "prop", model: "kit.appliance.fridge", position: [3.1, 0, 7.05], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "level" } },
      { kind: "prop", model: "kit.cabinet.kitchen", position: [-0.2, 0, 6.5], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "level" } },
      { kind: "prop", model: "kit.cabinet.kitchen", position: [-0.2, 0, 7.41], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "level" } },
      { kind: "prop", model: "kit.cabinet.kitchen", position: [-0.2, 0, 8.32], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "level" } },
      { kind: "prop", model: "kit.shelf.end", position: [-2.6, 0, -3], yaw: 0, scale: 1, variant: 2, when: { floor: "level" } },
      { kind: "prop", model: "kit.shelf.end", position: [2.2, 0, -3], yaw: 0, scale: 1, variant: 2, when: { floor: "level" } },
      { kind: "prop", model: "kit.door.walk_in", position: [3.43, 0, -0.6], yaw: -1.570796, scale: 1, variant: 0, unbreakable: true, when: { floor: "level" } },
      { kind: "prop", model: "kit.appliance.stove", position: [3.02, -0.5, 8.2], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.appliance.stove", position: [3.02, -0.5, 9.15], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.appliance.stove", position: [3.02, -0.5, 10.1], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.appliance.fridge", position: [3.1, -0.5, 6], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.appliance.fridge", position: [3.1, -0.5, 7.05], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.cabinet.kitchen", position: [-0.2, -0.5, 6.5], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.cabinet.kitchen", position: [-0.2, -0.5, 7.41], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.cabinet.kitchen", position: [-0.2, -0.5, 8.32], yaw: -1.570796, scale: 1, variant: 1, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.shelf.end", position: [-2.6, -0.5, -3], yaw: 0, scale: 1, variant: 2, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.shelf.end", position: [2.2, -0.5, -3], yaw: 0, scale: 1, variant: 2, when: { floor: "sunk" } },
      { kind: "prop", model: "kit.door.walk_in", position: [3.43, -0.5, -0.6], yaw: -1.570796, scale: 1, variant: 0, unbreakable: true, when: { floor: "sunk" } },
      { kind: "light", position: [0, 2.9, 4], fixture: "ceiling", color: "#f4f6ff", intensity: 1, range: 11 }
    ]
  },
  // design: St. John's step 6 (PLAN 3.2 D; Q4: beside the bridge at Welles's west end). The tower is the Clock Tower tile (map/packTiles2.ts, gothic.clock_tower: walls, stair, belfry and parapet are tile boxes, so the tower costs no entities); the piece dresses it in its pack's stone and trim and hangs a Clock Face (kit.sign.clock_face) on each side of the stage under the belfry, their feet 14 m up. One light lights the stair. The faces' hands are fixed: nothing moves, glows or blinks (Reduce flashing).
  {
    id: "setpiece.clock_tower",
    displayName: "Clock Tower",
    family: "academy",
    category: "Towers",
    blurb: "A square stone tower 24 m high, 1 cell: a door south, a stair round a stone core to a belfry perch 17.5 m up behind paired openings, four clock faces under it, a crenellated top.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 5] },
    mirror: "none",
    options: [{ name: "stair", label: "Stair", choices: [{ value: "court", label: "Court door only", blurb: "The door south and the stair round the core to the belfry, as first built: a tower standing on its own." }, { value: "floors", label: "Hall floors", blurb: "For a tower in a hall's end: the stair turns the other way and lands at the north-west corner at 4 and 8 m, the hall's way in there; the door at the south wall's west end." }] }, { name: "faces", label: "Clock faces", choices: [{ value: "cream", label: "Cream dials", blurb: "Four cream dials with black hands in stone rings, at ten past ten (the hands are fixed)." }, { value: "black", label: "Black dials", blurb: "Four black dials with gilt marks and hands." }, { value: "none", label: "None", blurb: "A plain stone stage under the belfry." }] }],
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "gothic.clock_tower", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { role: "trim" }, trim: { role: "trim" }, roof: { role: "roof" } }, when: { stair: "court" } },
      { kind: "tile", tile: "gothic.clock_tower_floors", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { role: "trim" }, trim: { role: "trim" }, roof: { role: "roof" } }, when: { stair: "floors" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [0, 14, 3.945], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { faces: "cream" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [0, 14, -3.945], yaw: 3.141593, scale: 1, variant: 0, unbreakable: true, when: { faces: "cream" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [3.945, 14, 0], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { faces: "cream" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [-3.945, 14, 0], yaw: -1.570796, scale: 1, variant: 0, unbreakable: true, when: { faces: "cream" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [0, 14, 3.945], yaw: 0, scale: 1, variant: 1, unbreakable: true, when: { faces: "black" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [0, 14, -3.945], yaw: 3.141593, scale: 1, variant: 1, unbreakable: true, when: { faces: "black" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [3.945, 14, 0], yaw: 1.570796, scale: 1, variant: 1, unbreakable: true, when: { faces: "black" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [-3.945, 14, 0], yaw: -1.570796, scale: 1, variant: 1, unbreakable: true, when: { faces: "black" } },
      { kind: "light", position: [2.2, 9.3, 0], fixture: "none", color: "#ffe2b8", intensity: 0.8, range: 12 },
      { kind: "light", position: [-2.3, 7, 2.3], fixture: "none", color: "#ffe2b8", intensity: 0.8, range: 9, when: { stair: "floors" } },
      { kind: "light", position: [-2.3, 11, 2.3], fixture: "none", color: "#ffe2b8", intensity: 0.8, range: 9, when: { stair: "floors" } }
    ]
  },
  // design: St. John's step 14 (owner, 2026-11-27, PLAN_STEP14_SKYWAY.md: the tower half a tile out, with no format change). Set pieces and tiles take whole cells, so this is its own tile, gothic.clock_tower_forward (map/packTiles2.ts): the Clock Tower with floors moved 4 m south over the front cell's back half (its door 4 m nearer the court), its north-west corner's landings at 4 and 8 m opening onto a back hall in the back cell's north half (z 7.9 to 12): solid to the 4 m floor, a floor at 8 m, a roof at 12 m, walled west 4 to 12 m and east 8 to 12 m, open north onto the hall's end behind it. Its first floor's east side is the piece's East option: a stone block, or open into a Carriageway's room (East side: Open). The tower's 0.6 m slot in its west wall is closed (it faced a dorm wall). The faces hang on the moved tower, the lights follow it, and two light the back hall.
  {
    id: "setpiece.clock_tower_forward",
    displayName: "Clock Tower, forward",
    family: "academy",
    category: "Towers",
    blurb: "The Clock Tower with hall floors half a cell out from a hall's end, 1 × 2 cells: its stair lands at 4 and 8 m on a back hall that meets the hall's end; the back hall solid at the ground, roofed at 12 m.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 5] },
    mirror: "none",
    options: [{ name: "east", label: "Back hall, east side", choices: [{ value: "wall", label: "Wall", blurb: "A stone wall on the back hall's first floor (4 m), east." }, { value: "open", label: "Open", blurb: "Open on the first floor, east: for a Carriageway's room with its east side Open there (St. John's skyway)." }] }, { name: "faces", label: "Clock faces", choices: [{ value: "cream", label: "Cream dials", blurb: "Four cream dials with black hands in stone rings, at ten past ten (the hands are fixed)." }, { value: "black", label: "Black dials", blurb: "Four black dials with gilt marks and hands." }, { value: "none", label: "None", blurb: "A plain stone stage under the belfry." }] }],
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 1], level: 1, kind: "opening" },
      { side: "N", cell: [0, 1], level: 2, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "gothic.clock_tower_forward", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { role: "trim" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "prop", model: "kit.sign.clock_face", position: [0, 14, 7.945], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { faces: "cream" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [0, 14, 0.055], yaw: 3.141593, scale: 1, variant: 0, unbreakable: true, when: { faces: "cream" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [3.945, 14, 4], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { faces: "cream" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [-3.945, 14, 4], yaw: -1.570796, scale: 1, variant: 0, unbreakable: true, when: { faces: "cream" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [0, 14, 7.945], yaw: 0, scale: 1, variant: 1, unbreakable: true, when: { faces: "black" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [0, 14, 0.055], yaw: 3.141593, scale: 1, variant: 1, unbreakable: true, when: { faces: "black" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [3.945, 14, 4], yaw: 1.570796, scale: 1, variant: 1, unbreakable: true, when: { faces: "black" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [-3.945, 14, 4], yaw: -1.570796, scale: 1, variant: 1, unbreakable: true, when: { faces: "black" } },
      { kind: "light", position: [2.2, 9.3, 4], fixture: "none", color: "#ffe2b8", intensity: 0.8, range: 12 },
      { kind: "light", position: [-2.3, 7, 6.3], fixture: "none", color: "#ffe2b8", intensity: 0.8, range: 9 },
      { kind: "light", position: [-2.3, 11, 6.3], fixture: "none", color: "#ffe2b8", intensity: 0.8, range: 9 },
      { kind: "block", name: "Back hall's east wall", position: [3.85, 4, 9.95], size: [0.3, 4, 4.1], material: { role: "stone" }, when: { east: "wall" } },
      { kind: "light", position: [0, 6.9, 10], fixture: "ceiling", color: "#fff1d6", intensity: 0.9, range: 8 },
      { kind: "light", position: [0, 10.9, 10], fixture: "ceiling", color: "#fff1d6", intensity: 0.9, range: 8 }
    ]
  },
  // design: St. John's step 7b (DeKoven's roof perch: PLAN_2026-11-12.md 3.3, a way up to the roof of a three-floor hall). The Stair End Bay (3 floors) with a third Stairwell where its top landing room was, over the first and turned the same way: its foot opens north on the top floor (where the second stair lands), its upper landing opens north at roof height onto the roof over the second stairwell, which is the piece's own roof block (its top at 12 m, level with the roofs of a hall's top-floor rooms: walk on east along the hall). The stair head is the Stairwell's upper storey: walls on its three other sides (a sash window south), a plaster ceiling and a roof block over it at 15.5 m, a floor block closing the landing's open corner and a rail over the flight, as on the floors below. It claims four levels (the head stands a storey above the roof). First-floor door as the three-floor bay's.
  {
    id: "setpiece.stair_end_bay_roof",
    displayName: "Stair End Bay (3 floors, roof stair)",
    family: "academy",
    category: "Interiors",
    blurb: "A three-floor Stair End Bay whose stair goes on up to the roof: a third half-turn stairwell over the first, under a stair head, out onto the roof over the lobby's side; the hall's mouth east on every floor.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 3] },
    mirror: "none",
    options: [{ name: "upperDoor", label: "First-floor door", choices: [{ value: "none", label: "None", blurb: "The first floor's end is the second stair's wall, as first built." }, { value: "end", label: "At the hall's end", blurb: "A 1.5 m oak door in the first floor's outer wall beside the hall's mouth, over the lobby's door: where a bridge's upper door meets a three-floor hall (bots go through on a link)." }] }, { name: "rails", label: "Stair rails", choices: [{ value: "wood", label: "Wood", blurb: "A solid wooden rail over each flight, as first built." }, { value: "metal", label: "Black metal", blurb: "A black metal Stair Railing over each flight: slim bars under a flat handrail (a dormitory stairwell)." }] }, { name: "front", label: "End front", choices: [{ value: "windows", label: "Windows on every floor", blurb: "Windows in the end wall on every floor round the lobby's door: a sash window on each floor beside it, a wide window over the door and a sash window over that (the owner's photo of DeKoven's north end)." }, { value: "solid", label: "Solid", blurb: "The end wall solid but for the lobby's door, as first built." }] }],
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "E", cell: [0, 0], level: 2, kind: "opening" },
      { side: "E", cell: [0, 1], level: 2, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "wall", "0,0,1:W": "open", "0,0,1:N": "open", "0,0,1:E": "window_sash", "0,0,1:S": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { front: "solid" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:W": "door_room", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 1, rotation: 3, edges: { "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,1:W": "open", "0,0,1:S": "open", "0,0,1:E": "window_sash", "0,0,1:N": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { upperDoor: "none", front: "solid" } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 2, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "wall", "0,0,1:W": "open", "0,0,1:N": "wall", "0,0,1:E": "window_sash", "0,0,1:S": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { front: "solid" } },
      { kind: "block", name: "East wall", position: [3.75, 0, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 0, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 4, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 8, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 8, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Landing", position: [-2.5, 3.75, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [-2.5, 3.5, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [-1.75, 4, 1.95], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Landing", position: [2.75, 7.75, 5.05], size: [2.5, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [2.75, 7.5, 5.05], size: [2.5, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [1.75, 8, 6.05], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Stair ceiling", position: [0, 11.5, 8], size: [8, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair roof", position: [0, 11.7, 8], size: [8, 0.3, 8], material: { role: "roof" } },
      { kind: "prop", model: "kit.door.oak_open", position: [-2.83, 0, 8], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.seat.bench", position: [0, 0, 11.3], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "light", position: [0, 3.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 7.3, 3], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 15.3, 0], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 1, rotation: 3, edges: { "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:N": "open", "0,0,1:W": "open", "0,0,1:S": "open", "0,0,1:E": "window_sash", "0,0,1:N": "wall" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { upperDoor: "end", front: "solid" } },
      { kind: "block", name: "Upper door wall", position: [-3.75, 4, 9.025], size: [0.5, 3.5, 5.95], material: { role: "stone" }, when: { upperDoor: "end" } },
      { kind: "block", name: "Upper door wall", position: [-3.75, 4, 4.275], size: [0.5, 3.5, 0.55], material: { role: "stone" }, when: { upperDoor: "end" } },
      { kind: "block", name: "Upper door wall (over the door)", position: [-3.75, 6.6, 5.3], size: [0.5, 0.9, 1.5], material: { role: "stone" }, when: { upperDoor: "end" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [-3.25, 4, 5.3], yaw: 1.570796, scale: 1, when: { upperDoor: "end" } },
      { kind: "block", name: "Roof landing", position: [-2.5, 11.75, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Roof landing ceiling", position: [-2.5, 11.5, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [-1.75, 12, 1.95], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Stair head ceiling", position: [0, 15.5, 0], size: [8, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair head roof", position: [0, 15.7, 0], size: [8, 0.3, 8], material: { role: "roof" } },
      { kind: "prop", model: "kit.fence.stair_rail", position: [-1.75, 4, 1.95], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } },
      { kind: "prop", model: "kit.fence.stair_rail", position: [1.75, 8, 6.05], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } },
      { kind: "prop", model: "kit.fence.stair_rail", position: [-1.75, 12, 1.95], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "window_sash", "0,0,1:W": "open", "0,0,1:N": "open", "0,0,1:E": "window_sash", "0,0,1:S": "window_sash" }, glass: { "0,0,1:E": { role: "glass" }, "0,0,0:S": { role: "glass" }, "0,0,1:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { front: "windows" } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 1, rotation: 3, edges: { "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:N": "window", "0,0,1:W": "open", "0,0,1:S": "open", "0,0,1:E": "window_sash", "0,0,1:N": "window_sash" }, glass: { "0,0,1:E": { role: "glass" }, "0,0,0:N": { role: "glass" }, "0,0,1:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { upperDoor: "none", front: "windows" } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 1, rotation: 3, edges: { "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:N": "open", "0,0,1:W": "open", "0,0,1:S": "open", "0,0,1:E": "window_sash", "0,0,1:N": "window_sash" }, glass: { "0,0,1:E": { role: "glass" }, "0,0,1:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { upperDoor: "end", front: "windows" } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 2, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "window_sash", "0,0,1:W": "open", "0,0,1:N": "wall", "0,0,1:E": "window_sash", "0,0,1:S": "wall" }, glass: { "0,0,1:E": { role: "glass" }, "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } }, when: { front: "windows" } },
      { kind: "block", name: "Front window mullion", position: [-3.74, 4.9, 7.57], size: [0.48, 1.6, 0.1], material: { role: "trim" }, when: { front: "windows" } },
      { kind: "block", name: "Front window mullion", position: [-3.74, 4.9, 8.43], size: [0.48, 1.6, 0.1], material: { role: "trim" }, when: { front: "windows" } },
      { kind: "block", name: "Front window transom", position: [-3.74, 6, 8], size: [0.48, 0.1, 2.6], material: { role: "trim" }, when: { front: "windows" } }
    ]
  },
  // design: St. John's step 7b (DeKoven's basement of offices: PLAN_2026-11-12.md 3.3, a stair down inside). The Stair End Bay's stairwell (as the Basement Stairwell tile, which cuts the ground out of its own cell) and lobby a level down, and the bay a way through on the ground floor: the Stairwell (turned so its foot and upper landing open north) climbs from the basement lobby to the ground floor, where its landing strip (z 1.9 to 4 m) and the room north of it carry the hall (z 2.8 to 5.2 m) from the west mouth to the east one; walls of its own close both ends but for the mouths, and the east end of the basement but for the basement hall's mouth. The landing's open corner is closed by a floor block out to the west wall, a rail stands over the flight. Basement walls are solid and wear no facade (they are in the ground; the lobby is a Basement Room, which like the stairwell cuts the ground out of its own cell). Over the stair (an option): a ceiling and roof of its own, or nothing, for a bay placed on the floor above. Place it at the ground floor's level; it claims the level below.
  {
    id: "setpiece.stair_down_bay",
    displayName: "Basement Stair Bay",
    family: "academy",
    category: "Interiors",
    blurb: "A hall's bay with the stair down to its basement, 1 × 2 cells: the hall runs through on the ground floor past a half-turn stairwell; below, a lobby with the basement hall's mouth east. Place it at the ground floor.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [-1, 0] },
    mirror: "none",
    options: [{ name: "top", label: "Over the stair", choices: [{ value: "roof", label: "A roof", blurb: "A ceiling and a roof over the stairwell: nothing is built on this bay." }, { value: "open", label: "Left for the floor above", blurb: "No ceiling of its own over the stairwell: a bay on the floor above closes it with its floor." }] }, { name: "rails", label: "Stair rails", choices: [{ value: "wood", label: "Wood", blurb: "A solid wooden rail over each flight, as first built." }, { value: "metal", label: "Black metal", blurb: "A black metal Stair Railing over each flight: slim bars under a flat handrail (a dormitory stairwell)." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: -1, kind: "opening" },
      { side: "E", cell: [0, 1], level: -1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell_basement", x: 0, y: 0, z: -1, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "wall", "0,0,1:W": "open", "0,0,1:N": "open", "0,0,1:E": "window_sash", "0,0,1:S": "open" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room_basement", x: 0, y: 1, z: -1, rotation: 0, edges: { "0,0,0:W": "wall", "0,0,0:N": "wall", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "East wall", position: [3.75, -4, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, -4, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 0, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "East wall", position: [3.75, 0, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "West wall", position: [-3.75, 0, -0.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "West wall", position: [-3.75, 0, 8.35], size: [0.5, 3.5, 6.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Landing", position: [-2.75, -0.25, 2.95], size: [2.5, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [-2.75, -0.5, 2.95], size: [2.5, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [-1.75, 0, 1.95], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Stair ceiling", position: [0, 3.5, 0], size: [8, 0.2, 8], material: "core.pbr_plaster_white", when: { top: "roof" } },
      { kind: "block", name: "Stair roof", position: [0, 3.7, 0], size: [8, 0.3, 8], material: { role: "roof" }, when: { top: "roof" } },
      { kind: "prop", model: "kit.seat.bench", position: [0, 0, 11.3], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "light", position: [0, -0.7, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 3.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.fence.stair_rail", position: [-1.75, 0, 1.95], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } }
    ]
  },
  // design: St. John's step 7c (the owner's photo of the corner where two halls meet: the main entrance is a projecting stone porch with a wide pointed arch, stepped buttresses and two blank shields). Blocks in the look's stone and trim on a Platform (the ground comes down to its paving): side walls 0.5 m thick 3.5 m out from the cell's north side (a hall's facade stands 0.64 m out from there, so the porch is 2.4 m deep inside), a front wall with a pointed arch 3.2 m wide (springing 1.7 m, point 3.9 m: two arcs struck from 0.7 m beyond the middle), the wall over it stepped behind a ring of eight dressed voussoirs and a keystone that stand 6 cm proud of both faces (rolled blocks, none more than 45 degrees), a flat roof at 4.6 m behind the front wall's stepped head (5 m, 5.6 m in the middle) under dressed copings, a buttress of three stages at each front corner. No door of its own: the doorway and its door are the wall's it stands against (the Stair End Bay (3 floors), Lobby's side wall: Doorway, a still Oak Door: no door of a hall thinks). Our own Crest Shield at half size either side of the arch; one light.
  {
    id: "setpiece.entrance_porch",
    displayName: "Entrance Porch (pointed arch)",
    family: "academy",
    category: "Towers",
    blurb: "A stone porch a storey and a half high to stand against a doorway on its north side: a wide pointed arch between stepped buttresses, a stepped head, our shield either side, a lantern inside. 1 cell; the porch is 5 m wide and 3.5 m deep.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 1] },
    mirror: "free",
    options: [{ name: "form", label: "Form", choices: [{ value: "porch", label: "Porch", blurb: "The porch a storey and a half high, 5 m wide, a 3.2 m pointed arch between stepped buttresses, as first built." }, { value: "bay", label: "Entrance bay", blurb: "A one-storey entrance bay 3.4 m wide with its own battlement and a 2 m pointed-arch doorway, a single dark oak door standing open in it (the owner's photo of DeKoven's north door)." }] }, { name: "doors", label: "Doors in the arch", choices: [{ value: "glazed", label: "Glazed double doors", blurb: "Glazed oak double doors standing open in the arch under a fanlight (the owner's photo of the corner)." }, { value: "open", label: "Open arch", blurb: "The arch open, as first built: the hall's own door behind it." }] }, { name: "windowOver", label: "Window over the porch", choices: [{ value: "three", label: "Three-light window", blurb: "A wide window of three lights in a brick surround on the hall's wall over the porch's roof (drawn on the wall: the stair behind keeps its wall)." }, { value: "none", label: "None", blurb: "The hall's wall bare over the porch, as first built." }] }, { name: "head", label: "Head", choices: [{ value: "stepped", label: "Stepped", blurb: "A stepped head over the arch under dressed copings, as first built (the corner's porch, photo 1)." }, { value: "crenellated", label: "Crenellated", blurb: "A string course and merlons over the front: a one-storey entrance bay with its own battlement (the owner's photo of DeKoven's north door)." }] }, { name: "sideDoor", label: "Small door beside", choices: [{ value: "none", label: "None", blurb: "Nothing on the wall beside the porch." }, { value: "hooded", label: "Hooded door", blurb: "A small single oak door under a pointed stone hood on the wall along the cell's south side (the hall the porch stands in the corner of), in the cell's middle: shut, nobody goes through (the owner's photo of the DeKoven-Welles corner)." }] }],
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.platform", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "block", name: "Side wall", position: [2.25, 0, 2.5], size: [0.5, 4.6, 3], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Side wall", position: [-2.25, 0, 2.5], size: [0.5, 4.6, 3], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Front wall", position: [2.05, 0, 0.75], size: [0.9, 5, 0.5], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Front wall", position: [-2.05, 0, 0.75], size: [0.9, 5, 0.5], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Front wall (over the arch)", position: [0, 3.911, 0.75], size: [1.64, 1.089, 0.5], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Front wall (over the arch)", position: [1.075, 3.446, 0.75], size: [0.509, 1.554, 0.5], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Front wall (over the arch)", position: [-1.075, 3.446, 0.75], size: [0.509, 1.554, 0.5], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Front wall (over the arch)", position: [1.465, 2.803, 0.75], size: [0.271, 2.197, 0.5], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Front wall (over the arch)", position: [-1.465, 2.803, 0.75], size: [0.271, 2.197, 0.5], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Arch ring", position: [1.741, 1.712, 0.75], size: [0.4, 0.752, 0.62], material: { role: "trim" }, roll: 0.157693, when: { form: "porch" } },
      { kind: "block", name: "Arch ring", position: [-1.741, 1.712, 0.75], size: [0.4, 0.752, 0.62], material: { role: "trim" }, roll: -0.157693, when: { form: "porch" } },
      { kind: "block", name: "Arch ring", position: [1.5, 2.45, 0.75], size: [0.4, 0.752, 0.62], material: { role: "trim" }, roll: 0.473078, when: { form: "porch" } },
      { kind: "block", name: "Arch ring", position: [-1.5, 2.45, 0.75], size: [0.4, 0.752, 0.62], material: { role: "trim" }, roll: -0.473078, when: { form: "porch" } },
      { kind: "block", name: "Arch ring", position: [1.042, 3.253, 0.75], size: [0.752, 0.4, 0.62], material: { role: "trim" }, roll: -0.782332, when: { form: "porch" } },
      { kind: "block", name: "Arch ring", position: [-1.042, 3.253, 0.75], size: [0.752, 0.4, 0.62], material: { role: "trim" }, roll: 0.782332, when: { form: "porch" } },
      { kind: "block", name: "Arch ring", position: [0.413, 3.707, 0.75], size: [0.752, 0.4, 0.62], material: { role: "trim" }, roll: -0.466947, when: { form: "porch" } },
      { kind: "block", name: "Arch ring", position: [-0.413, 3.707, 0.75], size: [0.752, 0.4, 0.62], material: { role: "trim" }, roll: 0.466947, when: { form: "porch" } },
      { kind: "block", name: "Arch ring (keystone)", position: [0, 3.811, 0.75], size: [0.34, 0.58, 0.68], material: { role: "trim" }, when: { form: "porch" } },
      { kind: "block", name: "Roof", position: [0, 4.6, 2.5], size: [4, 0.25, 3], material: { role: "roof" }, when: { form: "porch" } },
      { kind: "block", name: "Side wall (over the roof)", position: [-2.25, 4.6, 2.5], size: [0.5, 0.25, 3], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Side wall (over the roof)", position: [2.25, 4.6, 2.5], size: [0.5, 0.25, 3], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Front wall (head)", position: [0, 5, 0.75], size: [2.2, 0.6, 0.5], material: { role: "stone" }, when: { head: "stepped", form: "porch" } },
      { kind: "block", name: "Coping", position: [0, 5.6, 0.75], size: [2.32, 0.12, 0.62], material: { role: "trim" }, when: { head: "stepped", form: "porch" } },
      { kind: "block", name: "Coping", position: [1.83, 5, 0.75], size: [1.46, 0.12, 0.62], material: { role: "trim" }, when: { head: "stepped", form: "porch" } },
      { kind: "block", name: "Coping", position: [-1.83, 5, 0.75], size: [1.46, 0.12, 0.62], material: { role: "trim" }, when: { head: "stepped", form: "porch" } },
      { kind: "block", name: "Buttress", position: [2.25, 0, 0.1], size: [0.8, 2.2, 0.8], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Buttress", position: [-2.25, 0, 0.1], size: [0.8, 2.2, 0.8], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Buttress set-off", position: [2.25, 2.2, 0.1], size: [0.8, 0.12, 0.8], material: { role: "trim" }, when: { form: "porch" } },
      { kind: "block", name: "Buttress set-off (weathered)", position: [2.25, 2.3, -0.15], size: [0.84, 0.1, 0.46], material: { role: "trim" }, pitch: 0.785398, when: { form: "porch" } },
      { kind: "block", name: "Buttress set-off", position: [-2.25, 2.2, 0.1], size: [0.8, 0.12, 0.8], material: { role: "trim" }, when: { form: "porch" } },
      { kind: "block", name: "Buttress set-off (weathered)", position: [-2.25, 2.3, -0.15], size: [0.84, 0.1, 0.46], material: { role: "trim" }, pitch: 0.785398, when: { form: "porch" } },
      { kind: "block", name: "Buttress", position: [2.25, 2.32, 0.25], size: [0.7, 1.58, 0.5], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Buttress", position: [-2.25, 2.32, 0.25], size: [0.7, 1.58, 0.5], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Buttress set-off", position: [2.25, 3.9, 0.25], size: [0.7, 0.12, 0.5], material: { role: "trim" }, when: { form: "porch" } },
      { kind: "block", name: "Buttress set-off (weathered)", position: [2.25, 3.975, 0.125], size: [0.74, 0.1, 0.39], material: { role: "trim" }, pitch: 0.785398, when: { form: "porch" } },
      { kind: "block", name: "Buttress set-off", position: [-2.25, 3.9, 0.25], size: [0.7, 0.12, 0.5], material: { role: "trim" }, when: { form: "porch" } },
      { kind: "block", name: "Buttress set-off (weathered)", position: [-2.25, 3.975, 0.125], size: [0.74, 0.1, 0.39], material: { role: "trim" }, pitch: 0.785398, when: { form: "porch" } },
      { kind: "block", name: "Buttress", position: [2.25, 4.02, 0.375], size: [0.6, 0.98, 0.25], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "block", name: "Buttress", position: [-2.25, 4.02, 0.375], size: [0.6, 0.98, 0.25], material: { role: "stone" }, when: { form: "porch" } },
      { kind: "prop", model: "kit.door.oak_slim_open_pair", position: [0.65, 0, 1.33], yaw: 0, scale: 0.8667, variant: 1, when: { doors: "glazed", form: "porch" } },
      { kind: "prop", model: "kit.door.oak_slim_open_pair_left", position: [-0.65, 0, 1.33], yaw: 0, scale: 0.8667, variant: 1, when: { doors: "glazed", form: "porch" } },
      { kind: "block", name: "Door frame (side light post)", position: [1.45, 0, 0.75], size: [0.3, 2.25, 0.3], material: { role: "wood" }, when: { doors: "glazed", form: "porch" } },
      { kind: "block", name: "Door frame (side light post)", position: [-1.45, 0, 0.75], size: [0.3, 2.25, 0.3], material: { role: "wood" }, when: { doors: "glazed", form: "porch" } },
      { kind: "block", name: "Transom", position: [0, 2.25, 0.75], size: [3.2, 0.12, 0.24], material: { role: "wood" }, when: { doors: "glazed", form: "porch" } },
      { kind: "block", name: "Fanlight mullion", position: [0, 2.37, 0.75], size: [0.08, 1.42, 0.1], material: { role: "wood" }, when: { doors: "glazed", form: "porch" } },
      { kind: "block", name: "Fanlight glass", position: [0, 2.37, 0.75], size: [2.9, 0.37, 0.05], material: null, glass: "breakable", when: { doors: "glazed", form: "porch" } },
      { kind: "block", name: "Fanlight glass", position: [0, 2.74, 0.75], size: [2.64, 0.56, 0.05], material: null, glass: "breakable", when: { doors: "glazed", form: "porch" } },
      { kind: "block", name: "Fanlight glass", position: [0, 3.3, 0.75], size: [1.8, 0.42, 0.05], material: null, glass: "breakable", when: { doors: "glazed", form: "porch" } },
      { kind: "block", name: "Window over: sill", position: [0, 5.82, 3.31], size: [2.9, 0.1, 0.12], material: { role: "trim" }, when: { windowOver: "three", form: "porch" } },
      { kind: "block", name: "Window over: brick jamb", position: [1.45, 5.92, 3.32], size: [0.3, 1.38, 0.1], material: "core.pbr_brick_red", tint: "#b8705c", when: { windowOver: "three", form: "porch" } },
      { kind: "block", name: "Window over: brick jamb", position: [-1.45, 5.92, 3.32], size: [0.3, 1.38, 0.1], material: "core.pbr_brick_red", tint: "#b8705c", when: { windowOver: "three", form: "porch" } },
      { kind: "block", name: "Window over: brick head", position: [0, 7.3, 3.32], size: [3.2, 0.28, 0.1], material: "core.pbr_brick_red", tint: "#b8705c", when: { windowOver: "three", form: "porch" } },
      { kind: "block", name: "Window over: mullion", position: [0.435, 5.92, 3.31], size: [0.1, 1.38, 0.12], material: { role: "trim" }, when: { windowOver: "three", form: "porch" } },
      { kind: "block", name: "Window over: mullion", position: [-0.435, 5.92, 3.31], size: [0.1, 1.38, 0.12], material: { role: "trim" }, when: { windowOver: "three", form: "porch" } },
      { kind: "block", name: "Window over: light", position: [-0.865, 5.92, 3.335], size: [0.77, 1.38, 0.05], material: null, glass: "reinforced", when: { windowOver: "three", form: "porch" } },
      { kind: "block", name: "Window over: light", position: [0, 5.92, 3.335], size: [0.77, 1.38, 0.05], material: null, glass: "reinforced", when: { windowOver: "three", form: "porch" } },
      { kind: "block", name: "Window over: light", position: [0.865, 5.92, 3.335], size: [0.77, 1.38, 0.05], material: null, glass: "reinforced", when: { windowOver: "three", form: "porch" } },
      { kind: "prop", model: "kit.sign.crest_wall", position: [-1.62, 4.05, 0.47], yaw: 3.141593, scale: 0.5, variant: 0, unbreakable: true, when: { head: "stepped", form: "porch" } },
      { kind: "prop", model: "kit.sign.crest_wall", position: [1.62, 4.05, 0.47], yaw: 3.141593, scale: 0.5, variant: 0, unbreakable: true, when: { head: "stepped", form: "porch" } },
      { kind: "light", position: [0, 4.4, 2.4], fixture: "ceiling", color: "#ffd9a0", intensity: 0.9, range: 8, when: { form: "porch" } },
      { kind: "block", name: "String course", position: [0, 5, 0.75], size: [5, 0.12, 0.62], material: { role: "trim" }, when: { head: "crenellated", form: "porch" } },
      { kind: "block", name: "Merlon", position: [-2.1, 5.12, 0.75], size: [0.75, 0.55, 0.5], material: { role: "stone" }, when: { head: "crenellated", form: "porch" } },
      { kind: "block", name: "Merlon", position: [-0.7, 5.12, 0.75], size: [0.75, 0.55, 0.5], material: { role: "stone" }, when: { head: "crenellated", form: "porch" } },
      { kind: "block", name: "Merlon", position: [0.7, 5.12, 0.75], size: [0.75, 0.55, 0.5], material: { role: "stone" }, when: { head: "crenellated", form: "porch" } },
      { kind: "block", name: "Merlon", position: [2.1, 5.12, 0.75], size: [0.75, 0.55, 0.5], material: { role: "stone" }, when: { head: "crenellated", form: "porch" } },
      { kind: "block", name: "Side parapet", position: [-2.25, 4.85, 2.5], size: [0.5, 0.4, 3], material: { role: "stone" }, when: { head: "crenellated", form: "porch" } },
      { kind: "block", name: "Side parapet", position: [2.25, 4.85, 2.5], size: [0.5, 0.4, 3], material: { role: "stone" }, when: { head: "crenellated", form: "porch" } },
      { kind: "block", name: "Side door: leaf", position: [3.22, 0, -0.75], size: [0.08, 1.9, 1], material: "core.oak_planks", tint: null, when: { sideDoor: "hooded" } },
      { kind: "block", name: "Side door: frame", position: [3.22, 1.9, -0.75], size: [0.1, 0.1, 1.16], material: { role: "trim" }, when: { sideDoor: "hooded" } },
      { kind: "block", name: "Side door: hood", position: [3.12, 1.95, -1.02], size: [0.5, 0.14, 0.62], material: { role: "trim" }, pitch: 0.55, when: { sideDoor: "hooded" } },
      { kind: "block", name: "Side door: hood", position: [3.12, 1.95, -0.48], size: [0.5, 0.14, 0.62], material: { role: "trim" }, pitch: -0.55, when: { sideDoor: "hooded" } },
      { kind: "block", name: "Side door: step", position: [2.95, 0, -0.75], size: [0.6, 0.12, 1.1], material: { role: "trim" }, when: { sideDoor: "hooded" } },
      { kind: "block", name: "Bay: side wall", position: [1.5, 0, 2.8], size: [0.4, 3.6, 2.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: side wall", position: [-1.5, 0, 2.8], size: [0.4, 3.6, 2.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: front pier", position: [1.35, 0, 1.8], size: [0.7, 3.6, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: front pier", position: [-1.35, 0, 1.8], size: [0.7, 3.6, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: over the door", position: [0, 2.9, 1.8], size: [2, 0.7, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: roof", position: [0, 3.3, 3], size: [2.6, 0.25, 2], material: { role: "roof" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: string course", position: [0, 3.6, 1.8], size: [3.6, 0.12, 0.56], material: { role: "trim" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: merlon", position: [-1.4, 3.72, 1.8], size: [0.55, 0.5, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: merlon", position: [-0.47, 3.72, 1.8], size: [0.55, 0.5, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: merlon", position: [0.47, 3.72, 1.8], size: [0.55, 0.5, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: merlon", position: [1.4, 3.72, 1.8], size: [0.55, 0.5, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: side parapet", position: [-1.5, 3.6, 2.9], size: [0.4, 0.45, 2.2], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: side parapet", position: [1.5, 3.6, 2.9], size: [0.4, 0.45, 2.2], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "prop", model: "kit.door.oak_slim_open", position: [0, 0, 2.47], yaw: 0, scale: 1, variant: 3, when: { form: "bay" } },
      { kind: "light", position: [0, 3, 3], fixture: "ceiling", color: "#ffd9a0", intensity: 0.8, range: 6, when: { form: "bay" } },
      { kind: "block", name: "Bay: over the door", position: [0.8, 2.42, 1.8], size: [0.4, 0.48, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: over the door", position: [-0.8, 2.42, 1.8], size: [0.4, 0.48, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: over the door", position: [0.425, 2.7, 1.8], size: [0.35, 0.2, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: over the door", position: [-0.425, 2.7, 1.8], size: [0.35, 0.2, 0.4], material: { role: "stone" }, when: { form: "bay" } },
      { kind: "block", name: "Bay: arch ring", position: [0.5, 2.4726, 1.8], size: [1.2806, 0.25, 0.52], material: { role: "trim" }, roll: -0.6747, when: { form: "bay" } },
      { kind: "block", name: "Bay: arch ring", position: [-0.5, 2.4726, 1.8], size: [1.2806, 0.25, 0.52], material: { role: "trim" }, roll: 0.6747, when: { form: "bay" } }
    ]
  },
  // design: St. John's step 7c (the owner's photo of a hall's court entrance: a gate tower standing forward of the wings with two crenellated turrets above the roof, a pointed-arch door at ground level and over it a stone landing with a crenellated parapet; the owner: two stairs up to the landing, one each side, mirrored). Blocks in the look's stone and trim on three Platforms. The landing is 6 m wide and 4 m deep against the cells' north side (a hall's facade takes 0.64 m of it), its top 4 m up (the first floor's level), on two piers with a passage 3.4 m wide between them under a pointed arch (springing 1.15 m, point 3.45 m, its ring under the landing's top; ring and stepped wall as the Entrance Porch's): it leads to the hall's ground-floor way in (an Admin Entry Bay's Round arch), and the hall's first-floor bay has a door onto the landing (the Admin Entry Bay's Way in: Room doorway). Each stair runs along the wall from the landing's side: fifteen solid steps of 0.25 m, 0.45 m treads, 3.4 m out from the cells' side: 2.76 m clear of a facade and 2.46 m at its buttress by the stair's head (bots keep 0.8 m off walls; 2.2 m lost the stair), a stepped stone parapet on the outer side. The solid steps stand in front of the hall's nearest ground-floor window either side (nothing to climb into). Two eight-sided turrets 2 m across stand on corbels over the stairs' heads, 4 m either side of the middle (the pier between two bays' windows), from 7 m to a cornice 15.8 m up with four merlons each; between them a raised battlement over a corbel course from 11.3 m (a three-floor hall's roof is 12 m). One light under the landing.
  {
    id: "setpiece.gate_tower_front",
    displayName: "Gate Tower Front (twin stairs)",
    family: "academy",
    category: "Towers",
    blurb: "A gate tower's front against a three-floor hall on its north side, 3 × 1 cells: a crenellated landing 4 m up over a pointed-arch way in, two mirrored outside stairs up to it along the wall, two turrets and a battlement above the roof.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[-1, 0], [0, 0], [1, 0]], levels: [0, 5] },
    mirror: "free",
    options: [{ name: "tower", label: "Tower", choices: [{ value: "block", label: "Five-storey block", blurb: "The gate tower as a block standing forward of the hall, five storeys to its battlement (20.8 m), slit windows; its turrets a storey above it." }, { value: "front", label: "Over the roof", blurb: "A tower front on the hall: turrets on corbels and a battlement a storey over a three-floor hall's roof, as first built." }] }],
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 1, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.platform", x: -1, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.platform", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.platform", x: 1, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "block", name: "Landing pier", position: [2.35, 0, 2], size: [1.3, 3.7, 4], material: { role: "stone" } },
      { kind: "block", name: "Landing pier", position: [-2.35, 0, 2], size: [1.3, 3.7, 4], material: { role: "stone" } },
      { kind: "block", name: "Landing", position: [0, 3.7, 2], size: [6, 0.3, 4], material: { role: "trim" } },
      { kind: "block", name: "Landing front (over the arch)", position: [0, 3.466, 0.25], size: [1.544, 0.234, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Landing front (over the arch)", position: [1.014, 3.066, 0.25], size: [0.485, 0.634, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Landing front (over the arch)", position: [-1.014, 3.066, 0.25], size: [0.485, 0.634, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Landing front (over the arch)", position: [1.45, 2.56, 0.25], size: [0.386, 1.14, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Landing front (over the arch)", position: [-1.45, 2.56, 0.25], size: [0.386, 1.14, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Landing front (over the arch)", position: [1.671, 1.69, 0.25], size: [0.057, 2.01, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Landing front (over the arch)", position: [-1.671, 1.69, 0.25], size: [0.057, 2.01, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Arch ring", position: [1.817, 1.159, 0.25], size: [0.36, 0.792, 0.62], material: { role: "trim" }, roll: 0.159353 },
      { kind: "block", name: "Arch ring", position: [-1.817, 1.159, 0.25], size: [0.36, 0.792, 0.62], material: { role: "trim" }, roll: -0.159353 },
      { kind: "block", name: "Arch ring", position: [1.564, 1.927, 0.25], size: [0.36, 0.792, 0.62], material: { role: "trim" }, roll: 0.47806 },
      { kind: "block", name: "Arch ring", position: [-1.564, 1.927, 0.25], size: [0.36, 0.792, 0.62], material: { role: "trim" }, roll: -0.47806 },
      { kind: "block", name: "Arch ring", position: [1.082, 2.793, 0.25], size: [0.792, 0.36, 0.62], material: { role: "trim" }, roll: -0.774029 },
      { kind: "block", name: "Arch ring", position: [-1.082, 2.793, 0.25], size: [0.792, 0.36, 0.62], material: { role: "trim" }, roll: 0.774029 },
      { kind: "block", name: "Arch ring", position: [0.421, 3.26, 0.25], size: [0.792, 0.36, 0.62], material: { role: "trim" }, roll: -0.455322 },
      { kind: "block", name: "Arch ring", position: [-0.421, 3.26, 0.25], size: [0.792, 0.36, 0.62], material: { role: "trim" }, roll: 0.455322 },
      { kind: "block", name: "Arch ring (keystone)", position: [0, 3.366, 0.25], size: [0.34, 0.54, 0.68], material: { role: "trim" } },
      { kind: "block", name: "Parapet", position: [0, 4, 0.175], size: [6, 0.6, 0.35], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [-2.6, 4.6, 0.175], size: [0.8, 0.5, 0.35], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [-1.3, 4.6, 0.175], size: [0.8, 0.5, 0.35], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [0, 4.6, 0.175], size: [0.8, 0.5, 0.35], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [1.3, 4.6, 0.175], size: [0.8, 0.5, 0.35], material: { role: "stone" } },
      { kind: "block", name: "Merlon", position: [2.6, 4.6, 0.175], size: [0.8, 0.5, 0.35], material: { role: "stone" } },
      { kind: "block", name: "Parapet", position: [2.825, 4, 0.475], size: [0.35, 0.6, 0.25], material: { role: "stone" } },
      { kind: "block", name: "Parapet", position: [-2.825, 4, 0.475], size: [0.35, 0.6, 0.25], material: { role: "stone" } },
      { kind: "block", name: "Step", position: [3.225, 0, 2.3], size: [0.45, 3.75, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-3.225, 0, 2.3], size: [0.45, 3.75, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [3.675, 0, 2.3], size: [0.45, 3.5, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-3.675, 0, 2.3], size: [0.45, 3.5, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [4.125, 0, 2.3], size: [0.45, 3.25, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-4.125, 0, 2.3], size: [0.45, 3.25, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [4.575, 0, 2.3], size: [0.45, 3, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-4.575, 0, 2.3], size: [0.45, 3, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [5.025, 0, 2.3], size: [0.45, 2.75, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-5.025, 0, 2.3], size: [0.45, 2.75, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [5.475, 0, 2.3], size: [0.45, 2.5, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-5.475, 0, 2.3], size: [0.45, 2.5, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [5.925, 0, 2.3], size: [0.45, 2.25, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-5.925, 0, 2.3], size: [0.45, 2.25, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [6.375, 0, 2.3], size: [0.45, 2, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-6.375, 0, 2.3], size: [0.45, 2, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [6.825, 0, 2.3], size: [0.45, 1.75, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-6.825, 0, 2.3], size: [0.45, 1.75, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [7.275, 0, 2.3], size: [0.45, 1.5, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-7.275, 0, 2.3], size: [0.45, 1.5, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [7.725, 0, 2.3], size: [0.45, 1.25, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-7.725, 0, 2.3], size: [0.45, 1.25, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [8.175, 0, 2.3], size: [0.45, 1, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-8.175, 0, 2.3], size: [0.45, 1, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [8.625, 0, 2.3], size: [0.45, 0.75, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-8.625, 0, 2.3], size: [0.45, 0.75, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [9.075, 0, 2.3], size: [0.45, 0.5, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-9.075, 0, 2.3], size: [0.45, 0.5, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [9.525, 0, 2.3], size: [0.45, 0.25, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Step", position: [-9.525, 0, 2.3], size: [0.45, 0.25, 3.4], material: { role: "trim" } },
      { kind: "block", name: "Stair parapet", position: [3.675, 0, 0.45], size: [1.35, 4.7, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Stair parapet", position: [-3.675, 0, 0.45], size: [1.35, 4.7, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Stair parapet", position: [5.025, 0, 0.45], size: [1.35, 3.95, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Stair parapet", position: [-5.025, 0, 0.45], size: [1.35, 3.95, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Stair parapet", position: [6.375, 0, 0.45], size: [1.35, 3.2, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Stair parapet", position: [-6.375, 0, 0.45], size: [1.35, 3.2, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Stair parapet", position: [7.725, 0, 0.45], size: [1.35, 2.45, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Stair parapet", position: [-7.725, 0, 0.45], size: [1.35, 2.45, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Stair parapet", position: [9.075, 0, 0.45], size: [1.35, 1.7, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Stair parapet", position: [-9.075, 0, 0.45], size: [1.35, 1.7, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Turret corbel", position: [4, 6.2, 3.125], size: [1, 0.35, 1.25], material: { role: "trim" } },
      { kind: "block", name: "Turret corbel", position: [-4, 6.2, 3.125], size: [1, 0.35, 1.25], material: { role: "trim" } },
      { kind: "block", name: "Turret corbel", position: [4, 6.55, 2.95], size: [1.6, 0.4, 1.6], material: { role: "trim" } },
      { kind: "block", name: "Turret corbel", position: [-4, 6.55, 2.95], size: [1.6, 0.4, 1.6], material: { role: "trim" } },
      { kind: "block", name: "Turret", position: [4.825, 6.95, 2.75], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: -1.570796, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [-4.825, 6.95, 2.75], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: 1.570796, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [4.583, 6.95, 3.333], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: -2.356194, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [-4.583, 6.95, 3.333], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: 2.356194, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [4, 6.95, 3.575], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: 3.141593, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [-4, 6.95, 3.575], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: -3.141593, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [3.417, 6.95, 3.333], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: 2.356194, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [-3.417, 6.95, 3.333], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: -2.356194, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [3.175, 6.95, 2.75], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: 1.570796, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [-3.175, 6.95, 2.75], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: -1.570796, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [3.417, 6.95, 2.167], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: 0.785398, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [-3.417, 6.95, 2.167], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: -0.785398, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [4, 6.95, 1.925], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: 0, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [-4, 6.95, 1.925], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: 0, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [4.583, 6.95, 2.167], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: -0.785398, when: { tower: "front" } },
      { kind: "block", name: "Turret", position: [-4.583, 6.95, 2.167], size: [0.838, 8.85, 0.35], material: { role: "stone" }, yaw: 0.785398, when: { tower: "front" } },
      { kind: "block", name: "Turret cornice", position: [4, 15.8, 2.75], size: [2.1, 0.2, 2.1], material: { role: "trim" }, when: { tower: "front" } },
      { kind: "block", name: "Turret cornice", position: [-4, 15.8, 2.75], size: [2.1, 0.2, 2.1], material: { role: "trim" }, when: { tower: "front" } },
      { kind: "block", name: "Turret merlon", position: [4.825, 16, 2.75], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: -1.570796, when: { tower: "front" } },
      { kind: "block", name: "Turret merlon", position: [-4.825, 16, 2.75], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 1.570796, when: { tower: "front" } },
      { kind: "block", name: "Turret merlon", position: [4, 16, 3.575], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 3.141593, when: { tower: "front" } },
      { kind: "block", name: "Turret merlon", position: [-4, 16, 3.575], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: -3.141593, when: { tower: "front" } },
      { kind: "block", name: "Turret merlon", position: [3.175, 16, 2.75], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 1.570796, when: { tower: "front" } },
      { kind: "block", name: "Turret merlon", position: [-3.175, 16, 2.75], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: -1.570796, when: { tower: "front" } },
      { kind: "block", name: "Turret merlon", position: [4, 16, 1.925], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 0, when: { tower: "front" } },
      { kind: "block", name: "Turret merlon", position: [-4, 16, 1.925], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 0, when: { tower: "front" } },
      { kind: "block", name: "Tower head corbel", position: [0, 11.3, 3.15], size: [6.2, 0.3, 0.7], material: { role: "trim" }, when: { tower: "front" } },
      { kind: "block", name: "Tower head", position: [0, 11.6, 3.175], size: [6, 2.6, 0.65], material: { role: "stone" }, when: { tower: "front" } },
      { kind: "block", name: "Tower head merlon", position: [-2.4, 14.2, 3.175], size: [0.9, 0.6, 0.65], material: { role: "stone" }, when: { tower: "front" } },
      { kind: "block", name: "Tower head merlon", position: [-0.8, 14.2, 3.175], size: [0.9, 0.6, 0.65], material: { role: "stone" }, when: { tower: "front" } },
      { kind: "block", name: "Tower head merlon", position: [0.8, 14.2, 3.175], size: [0.9, 0.6, 0.65], material: { role: "stone" }, when: { tower: "front" } },
      { kind: "block", name: "Tower head merlon", position: [2.4, 14.2, 3.175], size: [0.9, 0.6, 0.65], material: { role: "stone" }, when: { tower: "front" } },
      { kind: "light", position: [0, 3.5, 2], fixture: "ceiling", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "block", name: "Turret (tower block)", position: [4.825, 6.95, 2.75], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: -1.570796, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [4.583, 6.95, 3.333], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: -2.356194, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [4, 6.95, 3.575], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: 3.141593, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [3.417, 6.95, 3.333], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: 2.356194, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [3.175, 6.95, 2.75], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: 1.570796, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [3.417, 6.95, 2.167], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: 0.785398, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [4, 6.95, 1.925], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: 0, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [4.583, 6.95, 2.167], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: -0.785398, when: { tower: "block" } },
      { kind: "block", name: "Turret cornice (tower block)", position: [4, 21.8, 2.75], size: [2.1, 0.2, 2.1], material: { role: "trim" }, when: { tower: "block" } },
      { kind: "block", name: "Turret merlon (tower block)", position: [4.825, 22, 2.75], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: -1.570796, when: { tower: "block" } },
      { kind: "block", name: "Turret merlon (tower block)", position: [4, 22, 3.575], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 3.141593, when: { tower: "block" } },
      { kind: "block", name: "Turret merlon (tower block)", position: [3.175, 22, 2.75], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 1.570796, when: { tower: "block" } },
      { kind: "block", name: "Turret merlon (tower block)", position: [4, 22, 1.925], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 0, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [-4.825, 6.95, 2.75], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: 1.570796, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [-4.583, 6.95, 3.333], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: 2.356194, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [-4, 6.95, 3.575], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: -3.141593, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [-3.417, 6.95, 3.333], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: -2.356194, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [-3.175, 6.95, 2.75], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: -1.570796, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [-3.417, 6.95, 2.167], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: -0.785398, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [-4, 6.95, 1.925], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: 0, when: { tower: "block" } },
      { kind: "block", name: "Turret (tower block)", position: [-4.583, 6.95, 2.167], size: [0.838, 14.85, 0.35], material: { role: "stone" }, yaw: 0.785398, when: { tower: "block" } },
      { kind: "block", name: "Turret cornice (tower block)", position: [-4, 21.8, 2.75], size: [2.1, 0.2, 2.1], material: { role: "trim" }, when: { tower: "block" } },
      { kind: "block", name: "Turret merlon (tower block)", position: [-4.825, 22, 2.75], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 1.570796, when: { tower: "block" } },
      { kind: "block", name: "Turret merlon (tower block)", position: [-4, 22, 3.575], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: -3.141593, when: { tower: "block" } },
      { kind: "block", name: "Turret merlon (tower block)", position: [-3.175, 22, 2.75], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: -1.570796, when: { tower: "block" } },
      { kind: "block", name: "Turret merlon (tower block)", position: [-4, 22, 1.925], size: [0.838, 0.6, 0.35], material: { role: "stone" }, yaw: 0, when: { tower: "block" } },
      { kind: "block", name: "Tower body", position: [0, 6.95, 2.85], size: [6.2, 11.35, 1.1], material: { role: "stone" }, when: { tower: "block" } },
      { kind: "block", name: "Tower string course", position: [0, 10.9, 2.8], size: [6.4, 0.15, 1.3], material: { role: "trim" }, when: { tower: "block" } },
      { kind: "block", name: "Tower string course", position: [0, 14.9, 2.8], size: [6.4, 0.15, 1.3], material: { role: "trim" }, when: { tower: "block" } },
      { kind: "block", name: "Tower slit window", position: [-1.6, 8, 2.27], size: [0.2, 1.4, 0.05], material: "core.pbr_marble_black", when: { tower: "block" } },
      { kind: "block", name: "Tower slit window", position: [0, 8, 2.27], size: [0.2, 1.4, 0.05], material: "core.pbr_marble_black", when: { tower: "block" } },
      { kind: "block", name: "Tower slit window", position: [1.6, 8, 2.27], size: [0.2, 1.4, 0.05], material: "core.pbr_marble_black", when: { tower: "block" } },
      { kind: "block", name: "Tower slit window", position: [-1.6, 12, 2.27], size: [0.2, 1.4, 0.05], material: "core.pbr_marble_black", when: { tower: "block" } },
      { kind: "block", name: "Tower slit window", position: [0, 12, 2.27], size: [0.2, 1.4, 0.05], material: "core.pbr_marble_black", when: { tower: "block" } },
      { kind: "block", name: "Tower slit window", position: [1.6, 12, 2.27], size: [0.2, 1.4, 0.05], material: "core.pbr_marble_black", when: { tower: "block" } },
      { kind: "block", name: "Tower slit window", position: [-1.6, 15.6, 2.27], size: [0.2, 1, 0.05], material: "core.pbr_marble_black", when: { tower: "block" } },
      { kind: "block", name: "Tower slit window", position: [1.6, 15.6, 2.27], size: [0.2, 1, 0.05], material: "core.pbr_marble_black", when: { tower: "block" } },
      { kind: "block", name: "Tower head corbel (tower block)", position: [0, 18.3, 2.8], size: [6.4, 0.3, 1.3], material: { role: "trim" }, when: { tower: "block" } },
      { kind: "block", name: "Tower head (tower block)", position: [0, 18.6, 2.85], size: [6.2, 1.6, 1.1], material: { role: "stone" }, when: { tower: "block" } },
      { kind: "block", name: "Tower head merlon (tower block)", position: [-2.4, 20.2, 2.85], size: [0.9, 0.6, 1.1], material: { role: "stone" }, when: { tower: "block" } },
      { kind: "block", name: "Tower head merlon (tower block)", position: [-0.8, 20.2, 2.85], size: [0.9, 0.6, 1.1], material: { role: "stone" }, when: { tower: "block" } },
      { kind: "block", name: "Tower head merlon (tower block)", position: [0.8, 20.2, 2.85], size: [0.9, 0.6, 1.1], material: { role: "stone" }, when: { tower: "block" } },
      { kind: "block", name: "Tower head merlon (tower block)", position: [2.4, 20.2, 2.85], size: [0.9, 0.6, 1.1], material: { role: "stone" }, when: { tower: "block" } }
    ]
  },
  // design: St. Jasper's Smythe Hall, the south front (the owner, 2026-12-01, photo 5: "the wall part that juts out, i think thats where the stairs is inside"). The Stair End Bay with the same stairwell, lobby, lights, bench and the oak door (dark leaf) on the same footprint, so a hall keeps its length and nothing in front of it moves: the front steps back instead of the tower stepping out. The stairwell's end wall is the piece's own (no facade on it): 0.42 m of stone with an 8 cm plinth and string courses at each floor, a tall slit lighting the stair's foot and a square window with a stone surround, transom and mullion at the first floor, rising past the hall's roof (8 m) to a coping at 9.8 m, 10.2 m over its middle 4 m, with seven tall merlons a side (0.9 m, 1 m in the middle) on all four sides; the hall's parapet runs into it. The lobby's ground-floor front is a porch wall half a metre behind the tower's face: a 2 m doorway (bots) under a round head, red brick jambs and nine brick voussoirs, a dark oak tympanum over the door's 2.6 m frame, a small dark name board beside it; the floor above overhangs it (a fascia on its edge) and carries a parapet with four merlons. The lobby's upper floor steps 2.7 m back behind its own wall (string course, coping, merlons) under its own ceiling and roof (the room's ceiling is Open): its front is where a round window sits (the Rose Window's deep-ring variant, placed on the map). Corner turret (option): 16 sides of 0.3 m stone round a hollow, 2.9 m across, on a corbel ring at the porch's roof, a cornice and eight merlons to 11.7 m, three slits. It claims three levels (the tower's top stands a storey over the roof).
  {
    id: "setpiece.stair_end_bay_tower",
    displayName: "Stair End Bay (tower front)",
    family: "academy",
    category: "Interiors",
    blurb: "A two-floor hall's end, 1 × 2 cells, its stair in a tower rising over the roof to tall stepped merlons; a low porch with a red-brick round-arched door beside it, the floor above stepped back, a round turret at the corner.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 2] },
    mirror: "none",
    options: [{ name: "rails", label: "Stair rails", choices: [{ value: "wood", label: "Wood", blurb: "A solid wooden rail over each flight, as first built." }, { value: "metal", label: "Black metal", blurb: "A black metal Stair Railing over each flight: slim bars under a flat handrail (a dormitory stairwell)." }] }, { name: "turret", label: "Corner turret", choices: [{ value: "round", label: "Round turret", blurb: "A round turret on corbels at the stepped-back corner, from the porch's roof to a crenellated top 11.7 m up, slits in it." }, { value: "none", label: "None", blurb: "The corner plain: the parapet and the stepped-back wall meet." }] }],
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 1, edges: { "0,0,0:W": "open", "0,0,0:N": "open", "0,0,0:E": "wall", "0,0,0:S": "open", "0,0,1:W": "open", "0,0,1:N": "open", "0,0,1:E": "window_sash", "0,0,1:S": "open" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { role: "trim" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" }, metal: { material: "core.pbr_steel", tint: "#1b1c1e" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:N": "window_sash", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { role: "trim" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:N": "wall", "0,0,0:E": "open", "0,0,0:S": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, walls: { role: "stone" }, solids: { material: "core.pbr_terrazzo", tint: "#b0b3b2" }, underside: { role: "trim" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "open" } },
      { kind: "block", name: "East wall", position: [3.75, 0, -0.35], size: [0.5, 3.5, 6.3], material: { role: "stone" } },
      { kind: "block", name: "East wall", position: [3.75, 0, 8.35], size: [0.5, 3.5, 6.3], material: { role: "stone" } },
      { kind: "block", name: "East wall", position: [3.75, 4, -0.35], size: [0.5, 3.5, 6.3], material: { role: "stone" } },
      { kind: "block", name: "East wall", position: [3.75, 4, 8.35], size: [0.5, 3.5, 6.3], material: { role: "stone" } },
      { kind: "block", name: "Landing", position: [-2.5, 3.75, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_terrazzo", tint: "#b0b3b2" },
      { kind: "block", name: "Landing ceiling", position: [-2.5, 3.5, 2.95], size: [2, 0.25, 2.1], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair rail", position: [-1.75, 4, 1.95], size: [3.5, 1, 0.1], material: { role: "wood" }, when: { rails: "wood" } },
      { kind: "block", name: "Stair ceiling", position: [0.25, 7.5, 0], size: [7.5, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Stair roof", position: [0.25, 7.7, 0], size: [7.5, 0.3, 8], material: { role: "roof" } },
      { kind: "prop", model: "kit.door.oak_open", position: [-2.23, 0, 8], yaw: 1.570796, scale: 1, variant: 3 },
      { kind: "prop", model: "kit.seat.bench", position: [0, 0, 11.3], yaw: 3.141593, scale: 1, unbreakable: true },
      { kind: "light", position: [0, 3.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "light", position: [0, 7.3, 7], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.fence.stair_rail", position: [-1.75, 4, 1.95], yaw: 0, scale: 1, unbreakable: true, when: { rails: "metal" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 0, -3], size: [0.42, 9.8, 2], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 0, -1.325], size: [0.42, 10.2, 1.35], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 0, -0.39], size: [0.42, 4.9, 0.52], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 6.5, -0.39], size: [0.42, 3.7, 0.52], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 0, 0], size: [0.42, 1, 0.26], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 2.7, 0], size: [0.42, 2.2, 0.26], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 6.5, 0], size: [0.42, 3.7, 0.26], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 0, 0.39], size: [0.42, 4.9, 0.52], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 6.5, 0.39], size: [0.42, 3.7, 0.52], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 0, 1.325], size: [0.42, 10.2, 1.35], material: { role: "stone" } },
      { kind: "block", name: "Tower: front wall", position: [-3.71, 0, 3], size: [0.42, 9.8, 2], material: { role: "stone" } },
      { kind: "block", name: "Tower: plinth", position: [-3.75, 0, 0], size: [0.5, 0.6, 8], material: { role: "trim" } },
      { kind: "block", name: "Tower: string course", position: [-3.96, 3.38, 0], size: [0.08, 0.12, 8], material: { role: "trim" } },
      { kind: "block", name: "Tower: string course", position: [-3.96, 7.38, 0], size: [0.08, 0.12, 8], material: { role: "trim" } },
      { kind: "block", name: "Tower: window glass", position: [-3.715, 4.9, 0], size: [0.05, 1.6, 1.3], material: null, glass: "breakable" },
      { kind: "block", name: "Tower: window mullion", position: [-3.715, 4.9, 0], size: [0.09, 1.6, 0.08], material: { role: "trim" } },
      { kind: "block", name: "Tower: window transom", position: [-3.715, 5.96, 0], size: [0.09, 0.1, 1.3], material: { role: "trim" } },
      { kind: "block", name: "Tower: window jamb", position: [-3.96, 4.9, -0.75], size: [0.08, 1.6, 0.2], material: { role: "trim" } },
      { kind: "block", name: "Tower: window jamb", position: [-3.96, 4.9, 0.75], size: [0.08, 1.6, 0.2], material: { role: "trim" } },
      { kind: "block", name: "Tower: window head", position: [-3.96, 6.5, 0], size: [0.08, 0.22, 1.7], material: { role: "trim" } },
      { kind: "block", name: "Tower: window sill", position: [-3.96, 4.76, 0], size: [0.08, 0.14, 1.9], material: { role: "trim" } },
      { kind: "block", name: "Tower: slit jamb", position: [-3.96, 1, -0.19], size: [0.08, 1.7, 0.12], material: { role: "trim" } },
      { kind: "block", name: "Tower: slit jamb", position: [-3.96, 1, 0.19], size: [0.08, 1.7, 0.12], material: { role: "trim" } },
      { kind: "block", name: "Tower: slit head", position: [-3.96, 2.7, 0], size: [0.08, 0.12, 0.5], material: { role: "trim" } },
      { kind: "block", name: "Tower: slit sill", position: [-3.96, 0.88, 0], size: [0.08, 0.12, 0.5], material: { role: "trim" } },
      { kind: "block", name: "Tower: high slit", position: [-3.935, 8.5, 0], size: [0.07, 1.1, 0.24], material: "core.pbr_marble_black" },
      { kind: "block", name: "Tower: east wall", position: [0.25, 8, -3.75], size: [7.5, 1.8, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: east wall (raised)", position: [0, 9.8, -3.75], size: [4, 0.4, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: back wall", position: [3.75, 8, 0], size: [0.5, 1.8, 7], material: { role: "stone" } },
      { kind: "block", name: "Tower: back wall (raised)", position: [3.75, 9.8, 0], size: [0.5, 0.4, 4], material: { role: "stone" } },
      { kind: "block", name: "Tower: north wall", position: [-2.35, 4, 3.75], size: [2.3, 5.8, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: north wall", position: [1.4, 8, 3.75], size: [5.2, 1.8, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: north wall (raised)", position: [0, 9.8, 3.75], size: [4, 0.4, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: north string course", position: [-2.35, 7.38, 4.04], size: [2.3, 0.12, 0.08], material: { role: "trim" } },
      { kind: "block", name: "Tower: coping", position: [-3.71, 9.8, -3], size: [0.58, 0.12, 2], material: { role: "trim" } },
      { kind: "block", name: "Tower: coping", position: [-3.71, 9.8, 3], size: [0.58, 0.12, 2], material: { role: "trim" } },
      { kind: "block", name: "Tower: coping", position: [-3.71, 10.2, 0], size: [0.58, 0.12, 4], material: { role: "trim" } },
      { kind: "block", name: "Tower: merlon", position: [-3.71, 9.92, -3.55], size: [0.42, 0.9, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-3.55, 9.92, -3.75], size: [0.7, 0.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [3.75, 9.92, -3.55], size: [0.5, 0.9, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-3.55, 9.92, 3.75], size: [0.7, 0.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-3.71, 9.92, -2.4], size: [0.42, 0.9, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-2.4, 9.92, -3.75], size: [0.7, 0.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [3.75, 9.92, -2.4], size: [0.5, 0.9, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-2.4, 9.92, 3.75], size: [0.7, 0.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-3.71, 10.32, -1.2], size: [0.42, 1, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-1.2, 10.32, -3.75], size: [0.7, 1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [3.75, 10.32, -1.2], size: [0.5, 1, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-1.2, 10.32, 3.75], size: [0.7, 1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-3.71, 10.32, 0], size: [0.42, 1, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [0, 10.32, -3.75], size: [0.7, 1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [3.75, 10.32, 0], size: [0.5, 1, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [0, 10.32, 3.75], size: [0.7, 1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-3.71, 10.32, 1.2], size: [0.42, 1, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [1.2, 10.32, -3.75], size: [0.7, 1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [3.75, 10.32, 1.2], size: [0.5, 1, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [1.2, 10.32, 3.75], size: [0.7, 1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-3.71, 9.92, 2.4], size: [0.42, 0.9, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [2.4, 9.92, -3.75], size: [0.7, 0.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [3.75, 9.92, 2.4], size: [0.5, 0.9, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [2.4, 9.92, 3.75], size: [0.7, 0.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [-3.71, 9.92, 3.55], size: [0.42, 0.9, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [3.55, 9.92, -3.75], size: [0.7, 0.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [3.75, 9.92, 3.55], size: [0.5, 0.9, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Tower: merlon", position: [3.55, 9.92, 3.75], size: [0.7, 0.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Porch: front wall", position: [-3.15, 0, 5.5], size: [0.5, 4, 3], material: { role: "stone" } },
      { kind: "block", name: "Porch: front wall", position: [-3.15, 0, 10.5], size: [0.5, 4, 3], material: { role: "stone" } },
      { kind: "block", name: "Porch: front wall (over the door)", position: [-3.15, 2.6, 8], size: [0.5, 1.4, 2], material: { role: "stone" } },
      { kind: "block", name: "Porch: plinth", position: [-3.2, 0, 5.33], size: [0.6, 0.6, 2.66], material: { role: "trim" } },
      { kind: "block", name: "Porch: plinth", position: [-3.2, 0, 10.67], size: [0.6, 0.6, 2.66], material: { role: "trim" } },
      { kind: "block", name: "Porch: brick jamb", position: [-3.45, 0, 6.83], size: [0.1, 2.6, 0.34], material: "core.pbr_brick_red", tint: "#b8705c" },
      { kind: "block", name: "Porch: brick jamb", position: [-3.45, 0, 9.17], size: [0.1, 2.6, 0.34], material: "core.pbr_brick_red", tint: "#b8705c" },
      { kind: "block", name: "Porch: brick arch", position: [-3.45, 2.589, 9.1621], size: [0.1, 0.4319, 0.36], material: "core.pbr_brick_red", tint: "#b8705c", pitch: 0.1745 },
      { kind: "block", name: "Porch: brick arch", position: [-3.45, 2.9741, 9.0219], size: [0.1, 0.4319, 0.36], material: "core.pbr_brick_red", tint: "#b8705c", pitch: 0.5236 },
      { kind: "block", name: "Porch: brick arch", position: [-3.45, 3.3239, 8.7585], size: [0.1, 0.36, 0.4319], material: "core.pbr_brick_red", tint: "#b8705c", pitch: -0.6981 },
      { kind: "block", name: "Porch: brick arch", position: [-3.45, 3.5288, 8.4036], size: [0.1, 0.36, 0.4319], material: "core.pbr_brick_red", tint: "#b8705c", pitch: -0.3491 },
      { kind: "block", name: "Porch: brick arch", position: [-3.45, 3.6, 8], size: [0.1, 0.36, 0.4319], material: "core.pbr_brick_red", tint: "#b8705c" },
      { kind: "block", name: "Porch: brick arch", position: [-3.45, 3.5288, 7.5964], size: [0.1, 0.36, 0.4319], material: "core.pbr_brick_red", tint: "#b8705c", pitch: 0.3491 },
      { kind: "block", name: "Porch: brick arch", position: [-3.45, 3.3239, 7.2415], size: [0.1, 0.36, 0.4319], material: "core.pbr_brick_red", tint: "#b8705c", pitch: 0.6981 },
      { kind: "block", name: "Porch: brick arch", position: [-3.45, 2.9741, 6.9781], size: [0.1, 0.4319, 0.36], material: "core.pbr_brick_red", tint: "#b8705c", pitch: -0.5236 },
      { kind: "block", name: "Porch: brick arch", position: [-3.45, 2.589, 6.8379], size: [0.1, 0.4319, 0.36], material: "core.pbr_brick_red", tint: "#b8705c", pitch: -0.1745 },
      { kind: "block", name: "Porch: tympanum", position: [-3.43, 2.6, 8], size: [0.06, 0.2, 1.99], material: "core.dark_wood" },
      { kind: "block", name: "Porch: tympanum", position: [-3.43, 2.8, 8], size: [0.06, 0.2, 1.9079], material: "core.dark_wood" },
      { kind: "block", name: "Porch: tympanum", position: [-3.43, 3, 8], size: [0.06, 0.2, 1.7321], material: "core.dark_wood" },
      { kind: "block", name: "Porch: tympanum", position: [-3.43, 3.2, 8], size: [0.06, 0.2, 1.4283], material: "core.dark_wood" },
      { kind: "block", name: "Porch: tympanum", position: [-3.43, 3.4, 8], size: [0.06, 0.2, 0.8718], material: "core.dark_wood" },
      { kind: "block", name: "Porch: name board", position: [-3.43, 1.45, 10.15], size: [0.06, 0.4, 0.8], material: "core.dark_wood" },
      { kind: "block", name: "Porch: name board (letters)", position: [-3.445, 1.6, 10.15], size: [0.05, 0.1, 0.6], material: { role: "trim" } },
      { kind: "block", name: "Porch: canopy fascia", position: [-3.7, 3.7, 8], size: [0.6, 0.3, 8], material: { role: "trim" } },
      { kind: "block", name: "Porch: parapet", position: [-3.75, 4, 6.7], size: [0.5, 0.8, 5.4], material: { role: "stone" } },
      { kind: "block", name: "Porch: parapet coping", position: [-3.72, 4.8, 6.7], size: [0.56, 0.12, 5.4], material: { role: "trim" } },
      { kind: "block", name: "Porch: merlon", position: [-3.75, 4.92, 4.75], size: [0.5, 0.68, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Porch: merlon", position: [-3.75, 4.92, 6.05], size: [0.5, 0.68, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Porch: merlon", position: [-3.75, 4.92, 7.35], size: [0.5, 0.68, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Porch: merlon", position: [-3.75, 4.92, 8.65], size: [0.5, 0.68, 0.7], material: { role: "stone" } },
      { kind: "block", name: "Porch roof", position: [-2.35, 4, 7.875], size: [2.3, 0.1, 7.75], material: { role: "roof" } },
      { kind: "block", name: "Upper front wall", position: [-0.95, 4, 8], size: [0.5, 4, 8], material: { role: "stone" } },
      { kind: "block", name: "Upper front wall: string course", position: [-1.25, 7.38, 8], size: [0.1, 0.12, 8], material: { role: "trim" } },
      { kind: "block", name: "Upper front wall: coping", position: [-0.95, 8, 8], size: [0.66, 0.3, 8], material: { role: "trim" } },
      { kind: "block", name: "Upper front wall: merlon", position: [-0.95, 8.3, 5], size: [0.5, 0.65, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Upper front wall: merlon", position: [-0.95, 8.3, 6.2], size: [0.5, 0.65, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Upper front wall: merlon", position: [-0.95, 8.3, 7.4], size: [0.5, 0.65, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Upper front wall: merlon", position: [-0.95, 8.3, 8.6], size: [0.5, 0.65, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Upper front wall: merlon", position: [-0.95, 8.3, 11.5], size: [0.5, 0.65, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Upper lobby ceiling", position: [1.65, 7.5, 8], size: [4.7, 0.2, 8], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Upper lobby roof", position: [1.65, 7.7, 8], size: [4.7, 0.3, 8], material: { role: "roof" } },
      { kind: "block", name: "Turret", position: [-1.05, 4, 10.25], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: -1.5708, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-1.149, 4, 10.7475], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: -1.9635, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-1.4308, 4, 11.1692], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: -2.3562, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-1.8525, 4, 11.451], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: -2.7489, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-2.35, 4, 11.55], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: -3.1416, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-2.8475, 4, 11.451], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: 2.7489, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-3.2692, 4, 11.1692], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: 2.3562, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-3.551, 4, 10.7475], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: 1.9635, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-3.65, 4, 10.25], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: 1.5708, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-3.551, 4, 9.7525], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: 1.1781, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-3.2692, 4, 9.3308], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: 0.7854, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-2.8475, 4, 9.049], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: 0.3927, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-2.35, 4, 8.95], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: 0, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-1.8525, 4, 9.049], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: -0.3927, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-1.4308, 4, 9.3308], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: -0.7854, when: { turret: "round" } },
      { kind: "block", name: "Turret", position: [-1.149, 4, 9.7525], size: [0.5768, 6.75, 0.3], material: { role: "stone" }, yaw: -1.1781, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-0.9, 4, 10.25], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: -1.5708, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-1.0104, 4, 10.8049], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: -1.9635, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-1.3247, 4, 11.2753], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: -2.3562, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-1.7951, 4, 11.5896], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: -2.7489, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-2.35, 4, 11.7], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: -3.1416, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-2.9049, 4, 11.5896], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: 2.7489, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-3.3753, 4, 11.2753], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: 2.3562, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-3.6896, 4, 10.8049], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: 1.9635, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-3.8, 4, 10.25], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: 1.5708, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-3.6896, 4, 9.6951], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: 1.1781, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-3.3753, 4, 9.2247], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: 0.7854, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-2.9049, 4, 8.9104], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: 0.3927, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-2.35, 4, 8.8], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: 0, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-1.7951, 4, 8.9104], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: -0.3927, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-1.3247, 4, 9.2247], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: -0.7854, when: { turret: "round" } },
      { kind: "block", name: "Turret corbel", position: [-1.0104, 4, 9.6951], size: [0.6365, 0.4, 0.3], material: { role: "trim" }, yaw: -1.1781, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-0.9, 10.75, 10.25], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: -1.5708, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-1.0104, 10.75, 10.8049], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: -1.9635, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-1.3247, 10.75, 11.2753], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: -2.3562, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-1.7951, 10.75, 11.5896], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: -2.7489, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-2.35, 10.75, 11.7], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: -3.1416, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-2.9049, 10.75, 11.5896], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: 2.7489, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-3.3753, 10.75, 11.2753], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: 2.3562, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-3.6896, 10.75, 10.8049], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: 1.9635, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-3.8, 10.75, 10.25], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: 1.5708, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-3.6896, 10.75, 9.6951], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: 1.1781, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-3.3753, 10.75, 9.2247], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: 0.7854, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-2.9049, 10.75, 8.9104], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: 0.3927, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-2.35, 10.75, 8.8], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: 0, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-1.7951, 10.75, 8.9104], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: -0.3927, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-1.3247, 10.75, 9.2247], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: -0.7854, when: { turret: "round" } },
      { kind: "block", name: "Turret cornice", position: [-1.0104, 10.75, 9.6951], size: [0.6365, 0.25, 0.3], material: { role: "trim" }, yaw: -1.1781, when: { turret: "round" } },
      { kind: "block", name: "Turret merlon", position: [-1.05, 11, 10.25], size: [0.5768, 0.7, 0.3], material: { role: "stone" }, yaw: -1.5708, when: { turret: "round" } },
      { kind: "block", name: "Turret merlon", position: [-1.4308, 11, 11.1692], size: [0.5768, 0.7, 0.3], material: { role: "stone" }, yaw: -2.3562, when: { turret: "round" } },
      { kind: "block", name: "Turret merlon", position: [-2.35, 11, 11.55], size: [0.5768, 0.7, 0.3], material: { role: "stone" }, yaw: -3.1416, when: { turret: "round" } },
      { kind: "block", name: "Turret merlon", position: [-3.2692, 11, 11.1692], size: [0.5768, 0.7, 0.3], material: { role: "stone" }, yaw: 2.3562, when: { turret: "round" } },
      { kind: "block", name: "Turret merlon", position: [-3.65, 11, 10.25], size: [0.5768, 0.7, 0.3], material: { role: "stone" }, yaw: 1.5708, when: { turret: "round" } },
      { kind: "block", name: "Turret merlon", position: [-3.2692, 11, 9.3308], size: [0.5768, 0.7, 0.3], material: { role: "stone" }, yaw: 0.7854, when: { turret: "round" } },
      { kind: "block", name: "Turret merlon", position: [-2.35, 11, 8.95], size: [0.5768, 0.7, 0.3], material: { role: "stone" }, yaw: 0, when: { turret: "round" } },
      { kind: "block", name: "Turret merlon", position: [-1.4308, 11, 9.3308], size: [0.5768, 0.7, 0.3], material: { role: "stone" }, yaw: -0.7854, when: { turret: "round" } },
      { kind: "block", name: "Turret roof", position: [-2.35, 10.55, 10.25], size: [2, 0.2, 2], material: { role: "roof" }, when: { turret: "round" } },
      { kind: "block", name: "Turret slit", position: [-3.79, 5.2, 10.25], size: [0.06, 1, 0.16], material: "core.pbr_marble_black", when: { turret: "round" } },
      { kind: "block", name: "Turret slit", position: [-3.79, 7.8, 10.25], size: [0.06, 1, 0.16], material: "core.pbr_marble_black", when: { turret: "round" } },
      { kind: "block", name: "Turret slit", position: [-2.35, 6.5, 11.69], size: [0.16, 1, 0.06], material: "core.pbr_marble_black", when: { turret: "round" } }
    ]
  },
  {
    id: "setpiece.arena_bay_podium",
    displayName: "Arena Bay (Podium)",
    family: "arena",
    category: "Arena",
    blurb: "The lowest bay of the stands: the 2 m podium wall over the sand, its walkway and the first seats, a vaulted gallery behind under the second tier of seats (8 m up at the back).",
    packs: ["imperial", "desert"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 2] },
    mirror: "free",
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "N", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 1, kind: "opening" },
      { side: "N", cell: [0, 1], level: 2, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "imperial.seating", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 1, edges: { "0,0,0:E": "wall", "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:W": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "vault" } },
      { kind: "tile", tile: "core.cavea", x: 0, y: 1, z: 1, rotation: 0, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "light", position: [-2.6, 2.3, 4.53], yaw: 0, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 }
    ]
  },
  {
    id: "setpiece.arena_bay_tier",
    displayName: "Arena Bay (Upper Tier)",
    family: "arena",
    category: "Arena",
    blurb: "A bay of the upper stands: two cells of seats rising two levels, a vaulted gallery under the back half. Place it two cells behind and two levels above the bay in front, on Grand Arcades.",
    packs: ["imperial", "desert"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 2] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "N", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 1, kind: "opening" },
      { side: "N", cell: [0, 1], level: 2, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.cavea", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 1, edges: { "0,0,0:E": "wall", "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:W": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "vault" } },
      { kind: "tile", tile: "core.cavea", x: 0, y: 1, z: 1, rotation: 0, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "light", position: [-2.6, 2.3, 4.53], yaw: 0, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 }
    ]
  },
  {
    id: "setpiece.arena_vomitorium",
    displayName: "Arena Bay (Vomitorium)",
    family: "arena",
    category: "Arena",
    blurb: "An upper-tier bay with a vomitorium: from the gallery a passage runs out under the top rows onto the walkway in front, with aisle stairs either side of its mouth up the seats.",
    packs: ["imperial", "desert"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 2] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "N", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 1, kind: "opening" },
      { side: "N", cell: [0, 1], level: 2, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.cavea_vomitorium", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 1, edges: { "0,0,0:E": "arch_round", "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:W": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "vault" } },
      { kind: "tile", tile: "core.cavea", x: 0, y: 1, z: 1, rotation: 0, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "light", position: [-2.6, 2.3, 4.53], yaw: 0, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 }
    ]
  },
  {
    id: "setpiece.arena_arcade",
    displayName: "Grand Arcade",
    family: "arena",
    category: "Arena",
    blurb: "Two storeys of the colosseum's arcades: a vaulted gallery with a grand round arch in each long side (north and south). Stack them up the outside as the facade, and under the upper tiers of seats.",
    packs: ["imperial", "desert"],
    footprint: { cells: [[0, 0]], levels: [0, 1] },
    mirror: "free",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.gallery_grand", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_grand", "0,0,0:S": "arch_grand" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } }
    ]
  },
  {
    id: "setpiece.arena_attic",
    displayName: "Arena Attic",
    family: "arena",
    category: "Arena",
    blurb: "The attic storey that tops the facade: a walkway behind the highest seats (open to the south), small windows in the outer wall, a roof.",
    packs: ["imperial", "desert"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 1, edges: { "0,0,0:E": "open", "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:W": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "light", position: [0, 3.3, 0], fixture: "chandelier", color: "#fff1d6", intensity: 0.8, range: 8 }
    ]
  },
  {
    id: "setpiece.arena_corner",
    displayName: "Arena Corner",
    family: "arena",
    category: "Arena",
    blurb: "A 45° corner of the stands for an octagonal arena: podium, rows round the corner with aisles up the mitres and centre, galleries at levels 0, 2 and 4, the facade's arcades and attic. Anchor on the sand's corner cell; turn with R.",
    packs: ["imperial", "desert"],
    footprint: { cells: [[2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [0, 8], [1, 8], [2, 8], [3, 8]], levels: [0, 7] },
    mirror: "free",
    ports: [
      { side: "W", cell: [0, 3], level: 0, kind: "opening" },
      { side: "S", cell: [3, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 5], level: 2, kind: "opening" },
      { side: "S", cell: [5, 0], level: 2, kind: "opening" },
      { side: "W", cell: [0, 7], level: 4, kind: "opening" },
      { side: "S", cell: [7, 0], level: 4, kind: "opening" },
      { side: "W", cell: [0, 8], level: 0, kind: "opening" },
      { side: "S", cell: [8, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 8], level: 2, kind: "opening" },
      { side: "S", cell: [8, 0], level: 2, kind: "opening" },
      { side: "W", cell: [0, 8], level: 4, kind: "opening" },
      { side: "S", cell: [8, 0], level: 4, kind: "opening" },
      { side: "W", cell: [0, 8], level: 6, kind: "opening" },
      { side: "S", cell: [8, 0], level: 6, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.arena_corner_ground", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_corner_mid", x: 0, y: 0, z: 2, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_corner_upper", x: 0, y: 0, z: 4, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_corner_attic", x: 0, y: 0, z: 6, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "light", position: [-2.5, 2.3, 20.53], yaw: 0, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [20.53, 2.3, -2.5], yaw: 1.5707963267948966, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [10.032, 2.3, 10.032], yaw: 0.7853981633974483, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [1, 10.3, 36.53], yaw: 0, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [36.53, 10.3, 1], yaw: 1.5707963267948966, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [21.345, 10.3, 21.345], yaw: 0.7853981633974483, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [4, 18.3, 52.53], yaw: 0, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [52.53, 18.3, 4], yaw: 1.5707963267948966, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [28.77, 18.3, 36.548], yaw: 0.7853981633974483, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [36.548, 18.3, 28.77], yaw: 0.7853981633974483, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [4, 27.3, 64], fixture: "chandelier", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [64, 27.3, 4], fixture: "chandelier", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [40.77, 27.3, 40.77], fixture: "chandelier", color: "#fff1d6", intensity: 0.8, range: 8 }
    ]
  },
  {
    id: "setpiece.arena_corner_gate",
    displayName: "Arena Corner (Gate)",
    family: "arena",
    category: "Arena",
    blurb: "The Arena Corner with its gate: a Gladiator Gate on the diagonal (its portcullis in the mouth), stair wells down a level, podium stairs beside it, the gatehouse tower over its outer end. Anchor on the sand's corner cell.",
    packs: ["imperial", "desert"],
    footprint: { cells: [[2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [0, 8], [1, 8], [2, 8], [3, 8], [7, 5], [6, 6], [7, 6], [5, 7], [6, 7]], levels: [0, 8] },
    mirror: "free",
    ports: [
      { side: "W", cell: [0, 3], level: 0, kind: "opening" },
      { side: "S", cell: [3, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 5], level: 2, kind: "opening" },
      { side: "S", cell: [5, 0], level: 2, kind: "opening" },
      { side: "W", cell: [0, 7], level: 4, kind: "opening" },
      { side: "S", cell: [7, 0], level: 4, kind: "opening" },
      { side: "W", cell: [0, 8], level: 0, kind: "opening" },
      { side: "S", cell: [8, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 8], level: 2, kind: "opening" },
      { side: "S", cell: [8, 0], level: 2, kind: "opening" },
      { side: "W", cell: [0, 8], level: 4, kind: "opening" },
      { side: "S", cell: [8, 0], level: 4, kind: "opening" },
      { side: "W", cell: [0, 8], level: 6, kind: "opening" },
      { side: "S", cell: [8, 0], level: 6, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.arena_corner_ground_gate", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_corner_mid", x: 0, y: 0, z: 2, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_corner_upper", x: 0, y: 0, z: 4, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_corner_attic_gate", x: 0, y: 0, z: 6, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_corner_tower", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "door", name: "Gate", position: [4.707, 0, 4.707], yaw: 0.7853981633974483, style: "portcullis", startOpen: true, auto: false },
      { kind: "light", position: [-2.5, 2.3, 20.53], yaw: 0, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [20.53, 2.3, -2.5], yaw: 1.5707963267948966, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [10.032, 3.6, 10.032], yaw: 0.7853981633974483, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [1, 10.3, 36.53], yaw: 0, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [36.53, 10.3, 1], yaw: 1.5707963267948966, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [21.345, 10.3, 21.345], yaw: 0.7853981633974483, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [4, 18.3, 52.53], yaw: 0, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [52.53, 18.3, 4], yaw: 1.5707963267948966, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [28.77, 18.3, 36.548], yaw: 0.7853981633974483, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [36.548, 18.3, 28.77], yaw: 0.7853981633974483, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [4, 27.3, 64], fixture: "chandelier", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [64, 27.3, 4], fixture: "chandelier", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [40.77, 27.3, 40.77], fixture: "chandelier", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [30.87, 3, 30.87], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [22.194, 2.3, 28.515], yaw: 2.356194490192345, fixture: "candle", color: "#ffb070", intensity: 1, range: 9 },
      { kind: "light", position: [28.515, 2.3, 22.194], yaw: -0.7853981633974483, fixture: "candle", color: "#ffb070", intensity: 1, range: 9 },
      { kind: "light", position: [45.556, 10.3, 45.556], yaw: -2.356194490192345, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 },
      { kind: "light", position: [45.556, 26.3, 45.556], yaw: -2.356194490192345, fixture: "candle", color: "#ffd9a0", intensity: 1, range: 9 }
    ]
  },
  // design: Each Atrium climbs one level on its own stair (ground to first, second to third); the Stairwell in the east column joins the lower atrium's balcony (level 1) to the upper atrium's floor (level 2), so every floor is reached. Offices on levels 1-3 open onto the balconies. It can't be mirrored (the stairs): turn it.
  {
    id: "setpiece.atrium_tower",
    displayName: "Atrium Tower",
    family: "atrium",
    category: "Towers",
    blurb: "A four-storey tower round a glazed atrium (two Atriums stacked, balconies all round), a lobby, offices up the east side and a stairwell joining the first floor to the second: 3 × 2 cells, levels 0-3.",
    packs: ["neon", "suburban", "harbor", "orbital", "military", "collegiate", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], levels: [0, 3] },
    mirror: "none",
    roles: { glass: "breakable" },
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "W", cell: [0, 1], level: 0, kind: "door" },
      { side: "E", cell: [2, 0], level: 0, kind: "door" },
      { side: "N", cell: [2, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.atrium", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "door", "0,1,0:W": "door", "0,0,0:W": "wall", "0,1,0:N": "wall", "1,1,0:N": "wall", "1,0,0:S": "wall", "0,0,1:S": "windows", "1,0,1:S": "windows", "0,0,1:W": "windows", "0,1,1:W": "windows", "0,1,1:N": "windows", "1,1,1:N": "windows" }, glass: { "0,0,1:S": { role: "glass" }, "1,0,1:S": { role: "glass" }, "0,0,1:W": { role: "glass" }, "0,1,1:W": { role: "glass" }, "0,1,1:N": { role: "glass" }, "1,1,1:N": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.atrium", x: 0, y: 0, z: 2, rotation: 0, edges: { "0,0,0:S": "windows", "1,0,0:S": "windows", "0,0,0:W": "windows", "0,1,0:W": "windows", "0,1,0:N": "windows", "1,1,0:N": "windows", "0,0,1:S": "windows", "1,0,1:S": "windows", "0,0,1:W": "windows", "0,1,1:W": "windows", "0,1,1:N": "windows", "1,1,1:N": "windows" }, glass: { "0,0,0:S": { role: "glass" }, "1,0,0:S": { role: "glass" }, "0,0,0:W": { role: "glass" }, "0,1,0:W": { role: "glass" }, "0,1,0:N": { role: "glass" }, "1,1,0:N": { role: "glass" }, "0,0,1:S": { role: "glass" }, "1,0,1:S": { role: "glass" }, "0,0,1:W": { role: "glass" }, "0,1,1:W": { role: "glass" }, "0,1,1:N": { role: "glass" }, "1,1,1:N": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:S": "windows", "0,0,0:N": "open", "0,0,0:W": "wide" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "door", "0,0,0:E": "windows", "0,0,0:S": "open", "0,0,0:W": "wide" }, glass: { "0,0,0:E": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:E": "wall", "0,0,1:N": "wall", "0,0,1:E": "wall" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:S": "windows", "0,0,0:N": "wall", "0,0,0:W": "door" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:S": "windows", "0,0,0:N": "wall", "0,0,0:W": "door" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 3, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:S": "windows", "0,0,0:N": "door", "0,0,0:W": "door" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 3, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:N": "windows", "0,0,0:S": "door", "0,0,0:W": "door" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:N": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "door", name: "South door", position: [0, 0, -4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "West door", position: [-4, 0, 8], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "East door", position: [20, 0, 0], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "North door", position: [16, 0, 12], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "light", position: [4, 3.3, 4], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [4, 7.3, 4], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [4, 11.3, 4], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [4, 15.3, 4], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [16, 3.3, 4], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 9 },
      { kind: "light", position: [16, 15.3, 8], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 9 },
      { kind: "prop", model: "kit.seat.bench", position: [4, 0, 7], yaw: 0, scale: 1 },
      { kind: "block", name: "Atrium roof", position: [4, 15.6, 4], size: [15.5, 0.4, 15.5], material: { role: "roof" } }
    ]
  },
  // design: Rooms with slits on three sides and a door onto the yard (roofed, in the pack's facade), a Courtyard between them and a Courtyard (Low Wall) as the way in. Sandbags in the yard. Everything is its own mirror image.
  {
    id: "setpiece.bunker_cluster",
    displayName: "Bunker Cluster",
    family: "bunkercluster",
    category: "Fortifications",
    blurb: "Three bunkers with firing slits round a sandbagged yard, a low wall across its way in: hold it from inside, or fight into the yard (a cross of five cells in a 3 × 3 square).",
    packs: ["military", "snow", "harbor", "desert", "jungle"],
    footprint: { cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "W", cell: [1, 0], level: 0, kind: "opening" },
      { side: "E", cell: [1, 0], level: 0, kind: "opening" }
    ],
    markers: [{ name: "yard", kind: "spot", parts: [0] }],
    parts: [
      { kind: "tile", tile: "core.yard", x: 1, y: 1, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "slit", "0,0,0:E": "door", "0,0,0:S": "slit", "0,0,0:W": "slit" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "slit", "0,0,0:E": "slit", "0,0,0:S": "slit", "0,0,0:W": "door" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "slit", "0,0,0:E": "slit", "0,0,0:S": "door", "0,0,0:W": "slit" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.yard_wall", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "door", name: "West bunker door", position: [4, 0, 8], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "East bunker door", position: [12, 0, 8], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "North bunker door", position: [8, 0, 12], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "prop", model: "prop.sandbag_wall", position: [5.6, 0, 5.2], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_wall", position: [10.4, 0, 5.2], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.ammo_crate", position: [8, 0, 9], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_corner", position: [5.6, 0, 10.4], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_corner", position: [10.4, 0, 10.4], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.ammo_stack", position: [-2.5, 0, 10.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.ammo_stack", position: [18.5, 0, 10.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.table.dining", position: [8, 0, 18], yaw: 0, scale: 1 },
      { kind: "light", position: [0, 3, 8], fixture: "bulb", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [16, 3, 8], fixture: "bulb", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [8, 3, 16], fixture: "bulb", color: "#ffd9a0", intensity: 0.9, range: 8 }
    ]
  },
  // design: Set pieces part 6 (owner: swap the Bunker tile for a set piece of its own size): two Rooms open to each other, the Bunker's doorways (west, east, south) and slits elsewhere, roofed, in the look's facade; its centre pillar and its cover as blocks where the tile has them.
  {
    id: "setpiece.bunker",
    displayName: "Bunker",
    family: "bunkercluster",
    category: "Fortifications",
    blurb: "Two cells of thick concrete with firing slits, a centre pillar and sandbag cover inside the doors (west, east and south): the Bunker tile as a set piece, in the look of the map.",
    packs: ["military", "snow", "harbor", "desert", "jungle"],
    footprint: { cells: [[0, 0], [1, 0]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "door" },
      { side: "E", cell: [1, 0], level: 0, kind: "door" },
      { side: "S", cell: [0, 0], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:W": "door", "0,0,0:S": "door", "0,0,0:N": "slit", "0,0,0:E": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:S": "slit", "0,0,0:N": "slit", "0,0,0:W": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "block", name: "Centre pillar", position: [4, 0, 0], size: [1.2, 4, 1.2], material: { role: "stone" } },
      { kind: "block", name: "Cover", position: [-1.3, 0, -1.5], size: [0.6, 1.1, 1.8], material: "core.sandbags" },
      { kind: "block", name: "Cover", position: [-1.6, 0, -1.1], size: [2, 1.1, 0.6], material: "core.sandbags" },
      { kind: "block", name: "Cover", position: [9.3, 0, 1.5], size: [0.6, 1.1, 1.8], material: "core.sandbags" },
      { kind: "block", name: "Cover", position: [7.75, 0, 3.1], size: [3.5, 0.9, 1], material: { role: "stone" } },
      { kind: "light", position: [0, 3, 0], fixture: "bulb", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [8, 3, 0], fixture: "bulb", color: "#ffd9a0", intensity: 0.9, range: 8 }
    ]
  },
  // design: St. John's step 7 (DeKoven Hall, photo 10: dark wood wainscot and door frames, panelled doors with a diamond pattern, framed pictures, a wood plank ceiling; plaques, trophies and the crest in the floor, docs/map-briefs/st_johns). Laid out as the Classroom Bay: two Rooms open to each other and at both ends, the hall down the middle (z 2.8 to 5.2) between walls 0.3 m thick whose lower metre is Walnut (the wainscot) under plaster, each with a 2 m doorway at an office's back (x 1.3 to 3.3) and an open diamond-panelled Oak Door in it; half partitions at the ends, so bays side by side make one hall. Each office 7.9 x 6 m: a Desk, an Office Chair behind it, a tall Bookcase on its west partition. Beamed ceilings, Twin sash windows. Corridor: Trophies and portraits (a Trophy Case and an Honours Board, 1.9 m of hall left for bots), Plain, or Reception (our Crest Roundel at 0.75, the Crest Shield, an Honours Board). Offices: North one shut swaps its furniture and open door for a shut door (St. John's is near its entity limit). One light, in the hall. Props: 11 (display), 9 (plain), 12 (reception); 8 with the north office shut and a plain hall. Fittings (St. Jasper's step 4, the owner's photo 8 of DeKoven's offices): Office fronts, the default, so every placed bay has them: the south office's corridor wall a panelled partition (the wainscot under an oak sill) with four panes of breakable glass (the reeded band) between oak posts under an oak head; the north office's door the half-glazed leaf (its reeded light); a moulded cap on the other wainscot, a picture rail at 2.8 m, an oak post at the bay's west end on both walls, a grey-green floor down the hall (a slab 2 cm proud), framed pictures on the north wall's plaster. No caps or pictures on the north wall beside a trophy case (bots need the 1.9 m it leaves). Plain walls: as first built.
  {
    id: "setpiece.admin_bay",
    displayName: "Admin Bay",
    family: "campus",
    category: "Interiors",
    blurb: "An office hall: a corridor with dark wood wainscot between two offices (a desk, a chair, a bookcase each), one behind a reeded glass front, the other a panelled door; a trophy case and an honours board, or our crest in the floor.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "hall", label: "Corridor", choices: [{ value: "display", label: "Trophies and portraits", blurb: "A trophy case on the south wall, an honours board (a portrait between plaques) on the north." }, { value: "plain", label: "Plain", blurb: "Bare walls over the wainscot." }, { value: "reception", label: "Reception (the crest)", blurb: "Our own crest set in the floor (a roundel 2.25 m across), the crest shield and an honours board on the walls." }] }, { name: "offices", label: "Offices", choices: [{ value: "open", label: "Both open", blurb: "Both offices furnished, their doors standing open." }, { value: "shut", label: "North one shut", blurb: "The north office's door shut (nobody goes in; it costs one prop instead of four)." }] }, { name: "walls", label: "Outer walls", choices: [{ value: "windows", label: "Twin sash windows", blurb: "Twin sash windows in both outer walls, in the look's facade." }, { value: "solid", label: "Solid (a basement)", blurb: "Solid outer walls with no facade, in Basement Rooms (the ground cut out of them): offices below ground." }] }, { name: "end", label: "East end", choices: [{ value: "open", label: "Open", blurb: "The hall runs on: another bay or a stair end stands there." }, { value: "east", label: "Closed", blurb: "A wall closes the east end: the last bay of a hall with nothing beyond it (a basement's end)." }] }, { name: "fit", label: "Fittings", choices: [{ value: "fronts", label: "Office fronts (DeKoven)", blurb: "DeKoven as photographed: the south office behind a panelled partition and reeded glass in oak frames (breakable), the north door half-glazed, a capped wainscot, picture rail, oak posts, framed pictures, a grey-green floor." }, { value: "plain", label: "Plain walls", blurb: "Plaster over the wainscot both sides, both doors diamond-panelled, as first built." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "windows_sash", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "windows", end: "open" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "windows", end: "open" } },
      { kind: "block", name: "Corridor wainscot", position: [-1.35, 0, 2.65], size: [5.3, 1, 0.3], material: "core.pbr_walnut" },
      { kind: "block", name: "Corridor wall", position: [-1.35, 1, 2.65], size: [5.3, 1.6, 0.3], material: "core.pbr_plaster_white", when: { fit: "plain" } },
      { kind: "block", name: "Corridor wainscot", position: [3.65, 0, 2.65], size: [0.7, 1, 0.3], material: "core.pbr_walnut" },
      { kind: "block", name: "Corridor wall", position: [3.65, 1, 2.65], size: [0.7, 1.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wall (over the door)", position: [0, 2.6, 2.65], size: [8, 0.9, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wainscot", position: [-1.35, 0, 5.35], size: [5.3, 1, 0.3], material: "core.pbr_walnut" },
      { kind: "block", name: "Corridor wall", position: [-1.35, 1, 5.35], size: [5.3, 1.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wainscot", position: [3.65, 0, 5.35], size: [0.7, 1, 0.3], material: "core.pbr_walnut" },
      { kind: "block", name: "Corridor wall", position: [3.65, 1, 5.35], size: [0.7, 1.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wall (over the door)", position: [0, 2.6, 5.35], size: [8, 0.9, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, -0.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, 8.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [2.3, 0, 1.82], yaw: 3.141593, scale: 1, variant: 2 },
      { kind: "prop", model: "kit.door.oak_open", position: [2.3, 0, 6.18], yaw: 0, scale: 1, variant: 2, when: { offices: "open", fit: "plain" } },
      { kind: "prop", model: "kit.table.desk", position: [-1.6, 0, -0.9], yaw: 0, scale: 1, variant: 1 },
      { kind: "prop", model: "kit.seat.office", position: [-1.6, 0, -1.75], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.bookcase.tall", position: [-3.65, 0, -1.6], yaw: 1.570796, scale: 1, variant: 1 },
      { kind: "prop", model: "kit.table.desk", position: [-1.6, 0, 8.9], yaw: 3.141593, scale: 1, variant: 1, when: { offices: "open" } },
      { kind: "prop", model: "kit.seat.office", position: [-1.6, 0, 9.75], yaw: 3.141593, scale: 1, when: { offices: "open" } },
      { kind: "prop", model: "kit.bookcase.tall", position: [-3.65, 0, 9.6], yaw: 1.570796, scale: 1, variant: 1, when: { offices: "open" } },
      { kind: "light", position: [0, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.cabinet.trophy", position: [-1.6, 0, 3.05], yaw: 0, scale: 1, unbreakable: true, when: { hall: "display" } },
      { kind: "prop", model: "kit.sign.honours", position: [-1.6, 1, 5.15], yaw: 3.141593, scale: 1, unbreakable: true, when: { hall: "display" } },
      { kind: "prop", model: "kit.sign.crest_floor", position: [0, 0, 4], yaw: 0, scale: 0.75, variant: 0, unbreakable: true, when: { hall: "reception" } },
      { kind: "prop", model: "kit.sign.honours", position: [-1.6, 1, 5.15], yaw: 3.141593, scale: 1, unbreakable: true, when: { hall: "reception" } },
      { kind: "prop", model: "kit.sign.crest_wall", position: [-1.6, 1, 2.83], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { hall: "reception" } },
      { kind: "prop", model: "kit.door.oak", position: [2.3, 0, 5.35], yaw: 0, scale: 1, variant: 2, when: { offices: "shut", fit: "plain" } },
      { kind: "tile", tile: "core.room_basement", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { walls: "solid", end: "open" } },
      { kind: "tile", tile: "core.room_basement", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { walls: "solid", end: "open" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "windows_sash", "0,0,0:E": "wall", "0,0,0:W": "open" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "windows", end: "east" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { walls: "windows", end: "east" } },
      { kind: "tile", tile: "core.room_basement", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "wall", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { walls: "solid", end: "east" } },
      { kind: "tile", tile: "core.room_basement", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { walls: "solid", end: "east" } },
      { kind: "block", name: "Office front: sill", position: [-1.35, 1, 2.65], size: [5.3, 0.1, 0.36], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: post", position: [-3.76, 1.1, 2.65], size: [0.08, 1.35, 0.3], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: post", position: [-2.505, 1.1, 2.65], size: [0.08, 1.35, 0.3], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: post", position: [-1.25, 1.1, 2.65], size: [0.08, 1.35, 0.3], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: post", position: [5e-3, 1.1, 2.65], size: [0.08, 1.35, 0.3], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: post", position: [1.26, 1.1, 2.65], size: [0.08, 1.35, 0.3], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: reeded glass", position: [-3.1325, 1.1, 2.65], size: [1.175, 1.35, 0.05], material: null, glass: "breakable", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: reeded glass", position: [-1.8775, 1.1, 2.65], size: [1.175, 1.35, 0.05], material: null, glass: "breakable", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: reeded glass", position: [-0.6225, 1.1, 2.65], size: [1.175, 1.35, 0.05], material: null, glass: "breakable", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: reeded glass", position: [0.6325, 1.1, 2.65], size: [1.175, 1.35, 0.05], material: null, glass: "breakable", when: { fit: "fronts" } },
      { kind: "block", name: "Office front: head", position: [-1.35, 2.45, 2.65], size: [5.3, 0.15, 0.3], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Wainscot cap", position: [3.65, 1, 2.665], size: [0.7, 0.1, 0.33], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Wainscot cap", position: [-1.35, 1, 5.335], size: [5.3, 0.1, 0.33], material: "core.pbr_walnut", when: { fit: "fronts", hall: ["plain", "reception"] } },
      { kind: "block", name: "Wainscot cap", position: [3.65, 1, 5.335], size: [0.7, 0.1, 0.33], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Picture rail", position: [0, 2.8, 2.825], size: [8, 0.1, 0.05], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Picture rail", position: [0, 2.8, 5.175], size: [8, 0.1, 0.05], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Oak post", position: [-3.9, 0, 2.65], size: [0.2, 3.5, 0.36], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Oak post", position: [-3.9, 0, 5.17], size: [0.2, 3.5, 0.06], material: "core.pbr_walnut", when: { fit: "fronts" } },
      { kind: "block", name: "Hall floor (grey-green)", position: [0, -0.08, 4], size: [8, 0.1, 2.4], material: "core.pbr_terrazzo", tint: "#4f6152", when: { fit: "fronts" } },
      { kind: "block", name: "Framed picture: frame", position: [-3.2, 1.55, 5.175], size: [0.6, 0.75, 0.05], material: "core.pbr_walnut", when: { fit: "fronts", hall: ["plain", "reception"] } },
      { kind: "block", name: "Framed picture", position: [-3.2, 1.61, 5.165], size: [0.5, 0.63, 0.05], material: "core.pbr_plaster_white", tint: "#d9cfb4", when: { fit: "fronts", hall: ["plain", "reception"] } },
      { kind: "block", name: "Framed picture: frame", position: [0.55, 1.55, 5.175], size: [0.5, 0.65, 0.05], material: "core.pbr_walnut", when: { fit: "fronts", hall: ["plain", "reception"] } },
      { kind: "block", name: "Framed picture", position: [0.55, 1.61, 5.165], size: [0.4, 0.53, 0.05], material: "core.pbr_plaster_white", tint: "#8a9a8c", when: { fit: "fronts", hall: ["plain", "reception"] } },
      { kind: "block", name: "Framed picture: frame", position: [-1.6, 1.55, 5.175], size: [0.7, 0.85, 0.05], material: "core.pbr_walnut", when: { fit: "fronts", hall: "plain" } },
      { kind: "block", name: "Framed picture", position: [-1.6, 1.61, 5.165], size: [0.6, 0.73, 0.05], material: "core.pbr_plaster_white", tint: "#c9b48e", when: { fit: "fronts", hall: "plain" } },
      { kind: "prop", model: "kit.door.oak_open", position: [2.3, 0, 6.18], yaw: 0, scale: 1, variant: 1, when: { offices: "open", fit: "fronts" } },
      { kind: "prop", model: "kit.door.oak", position: [2.3, 0, 5.35], yaw: 0, scale: 1, variant: 1, when: { offices: "shut", fit: "fronts" } }
    ]
  },
  // design: St. John's step 8 (Memorial Hall, the library: one tall storey, a real library inside, docs/map-briefs/st_johns). Two Tall Halls (two storeys, no column) open to each other and at both ends: solid walls on the ground storey with two wide library Bookcases against each long wall (1.6 m clear of the middle, so the South door's Round arch fits between them), Arched windows (glass) in the storey above, a Beamed roof in dark wood. Two walnut Dining Tables as reading tables down the middle (aisles 2.5 m either side). One light. Props: 6, blocks: none.
  {
    id: "setpiece.library_bay",
    displayName: "Library Bay",
    family: "campus",
    category: "Interiors",
    blurb: "One 8 m bay of a library's reading room, one tall storey: bookcases along the walls, round-arched windows high in them, two reading tables, a beamed roof; a round-arched door south if asked.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 1] },
    mirror: "free",
    options: [{ name: "door", label: "South door", choices: [{ value: "none", label: "None", blurb: "A wall of bookcases." }, { value: "south", label: "Round arch", blurb: "A 3.2 m round-arched doorway in the south wall between the bookcases (where the Round Porch meets the hall)." }] }, { name: "end", label: "East end", choices: [{ value: "open", label: "Open (the hall goes on)", blurb: "The room runs on into the next bay east." }, { value: "east", label: "Closed", blurb: "An outer wall across the east end, a round-arched window high in it." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "window_arched", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { door: "none", end: "open" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "window_arched", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:N": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { end: "open" } },
      { kind: "prop", model: "kit.bookcase.wide", position: [-2.6, 0, -3.18], yaw: 0, scale: 1, variant: 2 },
      { kind: "prop", model: "kit.bookcase.wide", position: [2.6, 0, -3.18], yaw: 0, scale: 1, variant: 2 },
      { kind: "prop", model: "kit.bookcase.wide", position: [-2.6, 0, 11.18], yaw: 3.141593, scale: 1, variant: 2 },
      { kind: "prop", model: "kit.bookcase.wide", position: [2.6, 0, 11.18], yaw: 3.141593, scale: 1, variant: 2 },
      { kind: "prop", model: "kit.table.dining", position: [0, 0, 2], yaw: 0, scale: 1, variant: 3 },
      { kind: "prop", model: "kit.table.dining", position: [0, 0, 6], yaw: 0, scale: 1, variant: 3 },
      { kind: "light", position: [0, 7.2, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 14 },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "arch_round", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "window_arched", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { door: "south", end: "open" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "window_arched", "0,0,1:E": "window_arched", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" }, "0,0,1:E": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { door: "none", end: "east" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "arch_round", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "window_arched", "0,0,1:E": "window_arched", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" }, "0,0,1:E": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { door: "south", end: "east" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "window_arched", "0,0,1:S": "open", "0,0,1:E": "window_arched", "0,0,1:W": "open" }, glass: { "0,0,1:N": { role: "glass" }, "0,0,1:E": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { end: "east" } }
    ]
  },
  // design: St. John's step 8 (photo 14: a low stone building under a tall red conical roof over a round-arched entrance; Q7 its entrance faces east / north-east to the grounds). The Round Porch tile (a round room, 2.6 m doorways south and north, windows east and west, a flat roof on the wall at 4 m) under the red Cone Roof at scale 2.1 (7.1 m across, 9.7 m tall, its top 13.7 m up). Put it against a Library Bay whose South door is a Round arch, turned so its south door faces the grounds. Turns only (the round wall's pieces are not their own mirror image). Two parts: one prop, one light.
  {
    id: "setpiece.library_porch",
    displayName: "Library Porch",
    family: "campus",
    category: "Interiors",
    blurb: "A round stone porch 6.5 m across under a tall red cone: a doorway in from the south, one on into the hall north, windows east and west (photo 14).",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 3] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.porch_round", x: 0, y: 0, z: 0, rotation: 0, edges: {}, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {} },
      { kind: "prop", model: "kit.roof.cone", position: [0, 4, 0], yaw: 0, scale: 2.1, variant: 1, unbreakable: true },
      { kind: "light", position: [0, 3.2, 0], fixture: "ceiling", color: "#ffe9c4", intensity: 0.8, range: 7 }
    ]
  },
  // design: St. John's step 9 (the chapel, photos 11, 13, 21, 22: tall arched stained windows between buttresses, low side aisles behind arcades, dark wood pews either side of a centre aisle, a dark timber roof; docs/map-briefs/st_johns). Two Tall Halls across the nave (16 m), open to each other and at both ends: their long walls solid both storeys in the look's stone, the Collegiate facade's buttresses at each bay's ends and its battlements on top, a Beamed roof in dark wood. A Stained Glass Window (2.2 x 6.1 m, drawn on both faces of the wall: it is solid behind) in the middle of each long wall from 1.9 m up. An arcade 2.1 m in from each wall (a pier at each end of the bay, half of one where bays meet, and a stone lintel at 2.8 to 3.6 m) makes the side aisles (2.1 m clear: bots walk them). Two Pew Rows (seven pews each, one prop) face east either side of a centre aisle 2 m wide. Bays in a row make the nave; the Chapel Narthex goes at the west end, the Chapel Chancel at the east. One light. Parts as placed: 6 blocks, 4 props, 1 light.
  {
    id: "setpiece.chapel_bay",
    displayName: "Chapel Nave Bay",
    family: "campus",
    category: "Chapel",
    blurb: "One 8 m bay of a chapel's nave, two storeys tall: a tall stained-glass window in each side wall over a low arcade, side aisles behind it, pews either side of a centre aisle, a dark timber roof.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 2] },
    mirror: "free",
    options: [{ name: "height", label: "Height", choices: [{ value: "three", label: "Three storeys", blurb: "Three storeys high, its roof at 12 m, level with a chapel's west front (the owner, 2026-12-01)." }, { value: "two", label: "Two storeys", blurb: "Two storeys high, its roof at 8 m, as first built." }] }, { name: "glass", label: "Stained glass", choices: [{ value: "blue", label: "Blue", blurb: "Deep blues with flecks of gold, red and green (photo 21)." }, { value: "amber", label: "Amber", blurb: "Golds and reds." }] }, { name: "aisles", label: "Side aisles", choices: [{ value: "inside", label: "Inside, behind an arcade", blurb: "Side aisles inside the nave behind a low arcade, its long walls solid, as first built." }, { value: "outside", label: "Outside, through low arches", blurb: "A low segmental arch in each long wall at the floor under the window, into a Chapel Lean-to Aisle along each side (photo 21; the owner, 2026-12-01): no arcade inside." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "window_arched", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "window_arched", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,0:S": "reinforced", "0,0,1:S": "reinforced" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "two", aisles: "inside" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "window_arched", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,0:N": "reinforced", "0,0,1:N": "reinforced" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "two", aisles: "inside" } },
      { kind: "block", name: "Arcade pier", position: [-3.8, 0, -1.2], size: [0.4, 2.8, 0.4], material: { role: "stone" }, when: { aisles: "inside" } },
      { kind: "block", name: "Arcade pier", position: [3.8, 0, -1.2], size: [0.4, 2.8, 0.4], material: { role: "stone" }, when: { aisles: "inside" } },
      { kind: "block", name: "Arcade lintel", position: [0, 2.8, -1.2], size: [8, 0.8, 0.4], material: { role: "trim" }, when: { aisles: "inside" } },
      { kind: "block", name: "Arcade pier", position: [-3.8, 0, 9.2], size: [0.4, 2.8, 0.4], material: { role: "stone" }, when: { aisles: "inside" } },
      { kind: "block", name: "Arcade pier", position: [3.8, 0, 9.2], size: [0.4, 2.8, 0.4], material: { role: "stone" }, when: { aisles: "inside" } },
      { kind: "block", name: "Arcade lintel", position: [0, 2.8, 9.2], size: [8, 0.8, 0.4], material: { role: "trim" }, when: { aisles: "inside" } },
      { kind: "prop", model: "kit.seat.pew_rows", position: [0, 0, 1.2], yaw: 1.570796, scale: 1, variant: 0, when: { aisles: "inside" } },
      { kind: "prop", model: "kit.seat.pew_rows", position: [0, 0, 6.8], yaw: 1.570796, scale: 1, variant: 0, when: { aisles: "inside" } },
      { kind: "light", position: [0, 6.8, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.8, range: 14 },
      { kind: "prop", model: "kit.window.stained", position: [0, 1.9, -3.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { glass: "blue", height: "two", aisles: "inside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 1.9, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { glass: "blue", height: "two", aisles: "inside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 1.9, -3.75], yaw: 0, scale: 1, variant: 1, unbreakable: true, when: { glass: "amber", height: "two", aisles: "inside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 1.9, 11.75], yaw: 0, scale: 1, variant: 1, unbreakable: true, when: { glass: "amber", height: "two", aisles: "inside" } },
      { kind: "tile", tile: "core.hall_tall_3", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "window_arched", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "window_arched", "0,0,1:E": "open", "0,0,1:W": "open", "0,0,2:S": "window_arched", "0,0,2:E": "open", "0,0,2:W": "open", "0,0,2:N": "open" }, glass: { "0,0,0:S": "reinforced", "0,0,1:S": "reinforced", "0,0,2:S": "reinforced" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "three", aisles: "inside" } },
      { kind: "tile", tile: "core.hall_tall_3", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "window_arched", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "window_arched", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open", "0,0,2:N": "window_arched", "0,0,2:E": "open", "0,0,2:W": "open", "0,0,2:S": "open" }, glass: { "0,0,0:N": "reinforced", "0,0,1:N": "reinforced", "0,0,2:N": "reinforced" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "three", aisles: "inside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 1.9, -3.58], yaw: 0, scale: 1.5, variant: 0, unbreakable: true, when: { glass: "blue", height: "three", aisles: "inside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 1.9, 11.58], yaw: 0, scale: 1.5, variant: 0, unbreakable: true, when: { glass: "blue", height: "three", aisles: "inside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 1.9, -3.58], yaw: 0, scale: 1.5, variant: 1, unbreakable: true, when: { glass: "amber", height: "three", aisles: "inside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 1.9, 11.58], yaw: 0, scale: 1.5, variant: 1, unbreakable: true, when: { glass: "amber", height: "three", aisles: "inside" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "arch_segmental", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "window_arched", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:S": "reinforced" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "two", aisles: "outside" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "window_arched", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:N": "reinforced" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "two", aisles: "outside" } },
      { kind: "tile", tile: "core.hall_tall_3", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "arch_segmental", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "window_arched", "0,0,1:E": "open", "0,0,1:W": "open", "0,0,2:S": "window_arched", "0,0,2:E": "open", "0,0,2:W": "open", "0,0,2:N": "open" }, glass: { "0,0,1:S": "reinforced", "0,0,2:S": "reinforced" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "three", aisles: "outside" } },
      { kind: "tile", tile: "core.hall_tall_3", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "window_arched", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open", "0,0,2:N": "window_arched", "0,0,2:E": "open", "0,0,2:W": "open", "0,0,2:S": "open" }, glass: { "0,0,1:N": "reinforced", "0,0,2:N": "reinforced" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "three", aisles: "outside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 3.7, -3.58], yaw: 0, scale: 1.3, variant: 0, unbreakable: true, when: { glass: "blue", height: "three", aisles: "outside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 3.7, 11.58], yaw: 0, scale: 1.3, variant: 0, unbreakable: true, when: { glass: "blue", height: "three", aisles: "outside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 3.7, -3.58], yaw: 0, scale: 1.3, variant: 1, unbreakable: true, when: { glass: "amber", height: "three", aisles: "outside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 3.7, 11.58], yaw: 0, scale: 1.3, variant: 1, unbreakable: true, when: { glass: "amber", height: "three", aisles: "outside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 3.6, -3.75], yaw: 0, scale: 0.7, variant: 0, unbreakable: true, when: { glass: "blue", height: "two", aisles: "outside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 3.6, 11.75], yaw: 0, scale: 0.7, variant: 0, unbreakable: true, when: { glass: "blue", height: "two", aisles: "outside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 3.6, -3.75], yaw: 0, scale: 0.7, variant: 1, unbreakable: true, when: { glass: "amber", height: "two", aisles: "outside" } },
      { kind: "prop", model: "kit.window.stained", position: [0, 3.6, 11.75], yaw: 0, scale: 0.7, variant: 1, unbreakable: true, when: { glass: "amber", height: "two", aisles: "outside" } },
      { kind: "prop", model: "kit.seat.pew_rows", position: [0, 0, 1.2], yaw: 1.570796, scale: 0.85, variant: 0, when: { aisles: "outside" } },
      { kind: "prop", model: "kit.seat.pew_rows", position: [0, 0, 6.8], yaw: 1.570796, scale: 0.85, variant: 0, when: { aisles: "outside" } }
    ]
  },
  // design: St. Jasper's step 9 (the owner's photo of the chapel, images-3: along the foot of the long side a low one-storey aisle with a sloped roof between the buttresses; heavily inspired). Stands against a hall's wall on its north side (a Chapel Nave Bay's long wall, whose facade's buttresses meet its roof). A paved Platform; three stone piers 0.5 m square at the front (3.25 m clear between them) under capitals and a beam to 3.3 m; a lean-to roof sloping from 4.45 m at the wall to 3.25 m at the front. Open along its front and at both ends, so bays in a row make a covered walk the length of the nave. No light, no props.
  {
    id: "setpiece.chapel_aisle",
    displayName: "Chapel Lean-to Aisle",
    family: "campus",
    category: "Chapel",
    blurb: "A low one-storey aisle along the foot of a chapel's long side, 1 cell: a lean-to roof on three stone piers, open along its front and both ends: a covered walk (and cover) by the wall.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 1] },
    mirror: "free",
    options: [{ name: "form", label: "Form", choices: [{ value: "open", label: "Open walk", blurb: "Open along its front and both ends: a covered walk, as first built." }, { value: "enclosed", label: "Enclosed aisle", blurb: "An outer wall along its front with two small openings, the chapel's side aisle (photo 21, the owner): its way into the nave is the Nave Bay's low arch." }] }, { name: "door", label: "Outside door", choices: [{ value: "none", label: "None", blurb: "No door in the front wall." }, { value: "middle", label: "In the middle", blurb: "A doorway in the middle of the front wall (enclosed form)." }] }, { name: "ends", label: "Ends", choices: [{ value: "open", label: "Open", blurb: "Open at both ends: the aisle runs on into the next bay." }, { value: "west", label: "West end walled", blurb: "A wall across the west end." }, { value: "east", label: "East end walled", blurb: "A wall across the east end." }, { value: "west_door", label: "West end door", blurb: "A wall across the west end with a doorway in it, a way in from outside." }, { value: "east_door", label: "East end door", blurb: "A wall across the east end with a doorway in it, a way out at the aisle's end." }] }, { name: "room", label: "Room", choices: [{ value: "none", label: "None", blurb: "An aisle or a walk, nothing in it." }, { value: "organ", label: "Organ chamber", blurb: "The chapel's organ against the front wall, facing the chancel's arch (the owner, 2026-12-01: the organ area on the left, beside the chancel and in line with the left aisle)." }] }],
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.platform", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "block", name: "Pier", position: [-3.75, 0, 0.75], size: [0.5, 2.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Pier cap", position: [-3.69, 2.9, 0.75], size: [0.62, 0.12, 0.62], material: { role: "trim" } },
      { kind: "block", name: "Pier", position: [0, 0, 0.75], size: [0.5, 2.9, 0.5], material: { role: "stone" }, when: { door: "none" } },
      { kind: "block", name: "Pier cap", position: [0, 2.9, 0.75], size: [0.62, 0.12, 0.62], material: { role: "trim" }, when: { door: "none" } },
      { kind: "block", name: "Pier", position: [3.75, 0, 0.75], size: [0.5, 2.9, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Pier cap", position: [3.69, 2.9, 0.75], size: [0.62, 0.12, 0.62], material: { role: "trim" } },
      { kind: "block", name: "Beam", position: [0, 3.02, 0.75], size: [8, 0.3, 0.5], material: { role: "trim" } },
      { kind: "block", name: "Lean-to roof", position: [0, 3.725, 2.025], size: [7.9, 0.2, 3.6366], material: { role: "roof" }, pitch: 0.3218 },
      { kind: "block", name: "Aisle wall", position: [-3.1, 0, 0.75], size: [0.8, 3.02, 0.4], material: { role: "stone" }, when: { form: "enclosed" } },
      { kind: "block", name: "Aisle wall (under the opening)", position: [-2.2, 0, 0.75], size: [1, 1.1, 0.4], material: { role: "stone" }, when: { form: "enclosed" } },
      { kind: "block", name: "Aisle wall (over the opening)", position: [-2.2, 2.3, 0.75], size: [1, 0.72, 0.4], material: { role: "stone" }, when: { form: "enclosed" } },
      { kind: "block", name: "Aisle wall", position: [0, 0, 0.75], size: [3.4, 3.02, 0.4], material: { role: "stone" }, when: { form: "enclosed", door: "none" } },
      { kind: "block", name: "Aisle wall", position: [-1.35, 0, 0.75], size: [0.7, 3.02, 0.4], material: { role: "stone" }, when: { form: "enclosed", door: "middle" } },
      { kind: "block", name: "Aisle wall (over the door)", position: [0, 2.5, 0.75], size: [2, 0.52, 0.4], material: { role: "stone" }, when: { form: "enclosed", door: "middle" } },
      { kind: "block", name: "Aisle wall", position: [1.35, 0, 0.75], size: [0.7, 3.02, 0.4], material: { role: "stone" }, when: { form: "enclosed", door: "middle" } },
      { kind: "block", name: "Aisle wall (under the opening)", position: [2.2, 0, 0.75], size: [1, 1.1, 0.4], material: { role: "stone" }, when: { form: "enclosed" } },
      { kind: "block", name: "Aisle wall (over the opening)", position: [2.2, 2.3, 0.75], size: [1, 0.72, 0.4], material: { role: "stone" }, when: { form: "enclosed" } },
      { kind: "block", name: "Aisle wall", position: [3.1, 0, 0.75], size: [0.8, 3.02, 0.4], material: { role: "stone" }, when: { form: "enclosed" } },
      { kind: "block", name: "Aisle end wall (west)", position: [-3.8, 0, 2.15], size: [0.4, 3.02, 2.4], material: { role: "stone" }, when: { form: "enclosed", ends: "west" } },
      { kind: "block", name: "Aisle end wall (west)", position: [-3.8, 0, 1.05], size: [0.4, 3.02, 0.2], material: { role: "stone" }, when: { form: "enclosed", ends: "west_door" } },
      { kind: "block", name: "Aisle end wall (over the door, west)", position: [-3.8, 2.5, 2.15], size: [0.4, 0.52, 2], material: { role: "stone" }, when: { form: "enclosed", ends: "west_door" } },
      { kind: "block", name: "Aisle end wall (west)", position: [-3.8, 0, 3.25], size: [0.4, 3.02, 0.2], material: { role: "stone" }, when: { form: "enclosed", ends: "west_door" } },
      { kind: "block", name: "Aisle end gable (west)", position: [-3.8, 3.02, 2.475], size: [0.4, 0.73, 1.75], material: { role: "stone" }, when: { form: "enclosed", ends: "west" } },
      { kind: "block", name: "Aisle end gable (west)", position: [-3.8, 3.02, 2.475], size: [0.4, 0.73, 1.75], material: { role: "stone" }, when: { form: "enclosed", ends: "west_door" } },
      { kind: "block", name: "Aisle end wall (east)", position: [3.8, 0, 2.15], size: [0.4, 3.02, 2.4], material: { role: "stone" }, when: { form: "enclosed", ends: "east" } },
      { kind: "block", name: "Aisle end wall (east)", position: [3.8, 0, 1.05], size: [0.4, 3.02, 0.2], material: { role: "stone" }, when: { form: "enclosed", ends: "east_door" } },
      { kind: "block", name: "Aisle end wall (over the door, east)", position: [3.8, 2.5, 2.15], size: [0.4, 0.52, 2], material: { role: "stone" }, when: { form: "enclosed", ends: "east_door" } },
      { kind: "block", name: "Aisle end wall (east)", position: [3.8, 0, 3.25], size: [0.4, 3.02, 0.2], material: { role: "stone" }, when: { form: "enclosed", ends: "east_door" } },
      { kind: "block", name: "Aisle end gable (east)", position: [3.8, 3.02, 2.475], size: [0.4, 0.73, 1.75], material: { role: "stone" }, when: { form: "enclosed", ends: "east" } },
      { kind: "block", name: "Aisle end gable (east)", position: [3.8, 3.02, 2.475], size: [0.4, 0.73, 1.75], material: { role: "stone" }, when: { form: "enclosed", ends: "east_door" } },
      { kind: "prop", model: "kit.cabinet.organ", position: [0, 0, 1.51], yaw: 0, scale: 0.7, variant: 0, when: { room: "organ" } },
      { kind: "light", position: [0, 2.9, 2.4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.6, range: 7, when: { room: "organ" } }
    ]
  },
  // design: St. John's step 9 (photo 11: a great round arch before the chancel, a round stained-glass rose window high in the end wall, the altar; the owner: behind the altar a room and an office, reached from the back or from a door at the end of the left aisle before the altar steps; the right aisle's end door leads outside). Two Tall Halls, their east wall solid. Across the west side a wall 0.6 m thick with the chancel opening in its middle (6 m wide, 6.4 m high: a stone band over it) and a 2 m doorway at the end of each side aisle (the Chapel Nave Bay's aisles). Inside: the sanctuary in the middle, two white marble steps up (0.5 m), the Altar before its reredos against the east wall, the Rose Window over it; south of it the sacristy (a Desk and an Office Chair) behind a 4 m wall, the back door in the south wall; north of it the vestry with the Pipe Organ and a door out in the north wall. Two lights. Parts: 9 blocks, 5 props, 2 lights. (The basement stair the owner describes is left for the map: the kit has no stair down yet.)
  {
    id: "setpiece.chapel_chancel",
    displayName: "Chapel Chancel",
    family: "campus",
    category: "Chapel",
    blurb: "A chapel's east end: the chancel arch, steps up to the altar before its reredos, a rose window high in the end wall, the organ in a vestry north with a door out, a sacristy south with the back door.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 2] },
    mirror: "free",
    options: [{ name: "height", label: "Height", choices: [{ value: "three", label: "Three storeys", blurb: "Three storeys high, its roof at 12 m, level with a chapel's west front (the owner, 2026-12-01)." }, { value: "two", label: "Two storeys", blurb: "Two storeys high, its roof at 8 m, as first built." }] }, { name: "sacristy", label: "Sacristy", choices: [{ value: "south", label: "South", blurb: "The sacristy (desk and chair) south of the sanctuary, the organ's vestry north, as first built." }, { value: "north", label: "North", blurb: "The sacristy north, on the left aisle's side (the owner: its door at the end of the left aisle), the organ's vestry south." }] }, { name: "rooms", label: "Side rooms", choices: [{ value: "inside", label: "Inside", blurb: "A sacristy and the organ's vestry either side of the sanctuary, as first built." }, { value: "wings", label: "Out in the wings", blurb: "No rooms inside: the sanctuary its full width, a low arch north to an organ chamber in line with the left aisle (a Lean-to Aisle, Room: Organ chamber), a door south to the right aisle's way out." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "door", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "wall", "0,0,1:W": "open", "0,0,0:E": "wall", "0,0,1:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "two", rooms: "inside" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "door", "0,0,0:S": "open", "0,0,0:W": "open", "0,0,1:N": "wall", "0,0,1:S": "open", "0,0,1:W": "open", "0,0,0:E": "wall", "0,0,1:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "two", rooms: "inside" } },
      { kind: "block", name: "Chancel wall", position: [-3.6, 0, -0.2], size: [0.6, 8, 2.4], material: { role: "stone" } },
      { kind: "block", name: "Chancel wall (over the aisle door)", position: [-3.6, 2.6, -2.45], size: [0.6, 5.4, 2.1], material: { role: "stone" } },
      { kind: "block", name: "Chancel arch (over it)", position: [-3.6, 6.4, 4], size: [0.6, 1.6, 6], material: { role: "trim" } },
      { kind: "block", name: "Chancel wall", position: [-3.6, 0, 8.2], size: [0.6, 8, 2.4], material: { role: "stone" } },
      { kind: "block", name: "Chancel wall (over the aisle door)", position: [-3.6, 2.6, 10.45], size: [0.6, 5.4, 2.1], material: { role: "stone" } },
      { kind: "block", name: "Sanctuary step", position: [0.1, 0, 4], size: [6.8, 0.25, 6], material: "core.pbr_white_marble", when: { rooms: "inside" } },
      { kind: "block", name: "Sanctuary step", position: [0.35, 0.25, 4], size: [6.3, 0.25, 6], material: "core.pbr_white_marble", when: { rooms: "inside" } },
      { kind: "block", name: "Sacristy wall", position: [0.1, 0, 0.85], size: [6.8, 4, 0.3], material: { role: "stone" }, when: { rooms: "inside" } },
      { kind: "block", name: "Vestry wall", position: [0.1, 0, 7.15], size: [6.8, 4, 0.3], material: { role: "stone" }, when: { rooms: "inside" } },
      { kind: "prop", model: "kit.table.altar", position: [2.88, 0.5, 4], yaw: -1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.window.rose", position: [3.75, 4.4, 4], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.organ", position: [2.7, 0, 9.4], yaw: -1.570796, scale: 1, variant: 0, when: { sacristy: "south", rooms: "inside" } },
      { kind: "prop", model: "kit.table.desk", position: [1.6, 0, -1.4], yaw: -1.570796, scale: 1, variant: 1, when: { sacristy: "south", rooms: "inside" } },
      { kind: "prop", model: "kit.seat.office", position: [2.4, 0, -1.4], yaw: -1.570796, scale: 1, when: { sacristy: "south", rooms: "inside" } },
      { kind: "light", position: [1.5, 6.2, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 12 },
      { kind: "light", position: [0, 3.3, -1.4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.7, range: 7, when: { sacristy: "south", rooms: "inside" } },
      { kind: "tile", tile: "core.hall_tall_3", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "door", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "wall", "0,0,1:W": "open", "0,0,0:E": "wall", "0,0,1:E": "wall", "0,0,2:N": "open", "0,0,2:S": "wall", "0,0,2:W": "open", "0,0,2:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "three", rooms: "inside" } },
      { kind: "tile", tile: "core.hall_tall_3", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "door", "0,0,0:S": "open", "0,0,0:W": "open", "0,0,1:N": "wall", "0,0,1:S": "open", "0,0,1:W": "open", "0,0,0:E": "wall", "0,0,1:E": "wall", "0,0,2:N": "wall", "0,0,2:S": "open", "0,0,2:W": "open", "0,0,2:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "three", rooms: "inside" } },
      { kind: "prop", model: "kit.cabinet.organ", position: [2.7, 0, -1.4], yaw: -1.570796, scale: 1, variant: 0, when: { sacristy: "north", rooms: "inside" } },
      { kind: "prop", model: "kit.table.desk", position: [1.6, 0, 9.4], yaw: -1.570796, scale: 1, variant: 1, when: { sacristy: "north", rooms: "inside" } },
      { kind: "prop", model: "kit.seat.office", position: [2.4, 0, 9.4], yaw: -1.570796, scale: 1, when: { sacristy: "north", rooms: "inside" } },
      { kind: "light", position: [0, 3.3, 9.4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.7, range: 7, when: { sacristy: "north", rooms: "inside" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "door", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "wall", "0,0,1:W": "open", "0,0,0:E": "wall", "0,0,1:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "two", rooms: "wings" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "open", "0,0,0:W": "open", "0,0,1:N": "wall", "0,0,1:S": "open", "0,0,1:W": "open", "0,0,0:E": "wall", "0,0,1:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "two", rooms: "wings" } },
      { kind: "block", name: "Sanctuary step", position: [0.1, 0, 4], size: [6.8, 0.25, 14], material: "core.pbr_white_marble", when: { rooms: "wings" } },
      { kind: "block", name: "Sanctuary step", position: [0.35, 0.25, 4], size: [6.3, 0.25, 14], material: "core.pbr_white_marble", when: { rooms: "wings" } },
      { kind: "tile", tile: "core.hall_tall_3", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "door", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "wall", "0,0,1:W": "open", "0,0,0:E": "wall", "0,0,1:E": "wall", "0,0,2:N": "open", "0,0,2:S": "wall", "0,0,2:W": "open", "0,0,2:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "three", rooms: "wings" } },
      { kind: "tile", tile: "core.hall_tall_3", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "open", "0,0,0:W": "open", "0,0,1:N": "wall", "0,0,1:S": "open", "0,0,1:W": "open", "0,0,0:E": "wall", "0,0,1:E": "wall", "0,0,2:N": "wall", "0,0,2:S": "open", "0,0,2:W": "open", "0,0,2:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" }, when: { height: "three", rooms: "wings" } },
      { kind: "light", position: [1.5, 3.5, -1], fixture: "ceiling", color: "#ffe9c4", intensity: 0.6, range: 9, when: { rooms: "wings" } },
      { kind: "light", position: [1.5, 3.5, 9], fixture: "ceiling", color: "#ffe9c4", intensity: 0.6, range: 9, when: { rooms: "wings" } }
    ]
  },
  // design: St. John's step 9 (the owner: when you first come in, a spiral cobble staircase on the left and on the right up to the upper seating, the gallery over the entrance from which photo 21 was taken; photo 22: red double doors in the end wall under a great window). Two Spiral Stairs, the south one as it comes, the north one turned half round, so their shafts stand against the outer walls and both their doors face the way in: a passage 2 m wide from the red doors (a 2 m doorway in the middle of the west wall, an open Painted Door in it) to the nave, the stairs' doors either side of it. Upstairs, the stairs' floors make the gallery over the entrance (between the shafts and over the passage), a railing along its east edge over the nave. A Rose Window (amber) over the doors. Turns only (a spiral stair is not its own mirror image). Two lights. Parts: 3 blocks, 2 props, 2 lights.
  {
    id: "setpiece.chapel_narthex",
    displayName: "Chapel Narthex",
    family: "campus",
    category: "Chapel",
    blurb: "A chapel's west end: red doors in the end wall under a rose window, a spiral stone stair each side of the way in, up to a gallery over the entrance that looks down the nave.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 2] },
    mirror: "none",
    options: [{ name: "height", label: "Height", choices: [{ value: "three", label: "Three storeys", blurb: "Three storeys high, its roof at 12 m, level with a chapel's west front (the owner, 2026-12-01)." }, { value: "two", label: "Two storeys", blurb: "Two storeys high, its roof at 8 m, as first built." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "door" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stair_spiral", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:W": "open", "0,0,1:W": "wall", "0,0,0:S": "wall", "0,0,1:S": "wall", "0,0,0:N": "open", "0,0,1:N": "open", "0,0,0:E": "open", "0,0,1:E": "railing" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { material: "core.cobblestones" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {} },
      { kind: "tile", tile: "core.stair_spiral", x: 0, y: 1, z: 0, rotation: 2, edges: { "0,0,0:E": "open", "0,0,1:E": "wall", "0,0,0:S": "wall", "0,0,1:S": "wall", "0,0,0:N": "open", "0,0,1:N": "open", "0,0,0:W": "open", "0,0,1:W": "railing" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { material: "core.cobblestones" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {} },
      { kind: "block", name: "Front wall", position: [-3.75, 0, -0.5], size: [0.5, 4, 7], material: { role: "stone" } },
      { kind: "block", name: "Front wall", position: [-3.75, 0, 8.5], size: [0.5, 4, 7], material: { role: "stone" } },
      { kind: "block", name: "Front wall (over the door)", position: [-3.75, 3, 4], size: [0.5, 1, 2], material: { role: "stone" } },
      { kind: "prop", model: "kit.door.painted_open", position: [-2.92, 0, 4], yaw: 1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.window.rose", position: [-3.75, 4.4, 4], yaw: 1.570796, scale: 1, variant: 1, unbreakable: true },
      { kind: "light", position: [0, 3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.8, range: 8 },
      { kind: "light", position: [2, 7, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.7, range: 8 },
      { kind: "block", name: "Upper wall (west)", position: [-3.75, 8, 4], size: [0.5, 4, 16], material: { role: "stone" }, when: { height: "three" } },
      { kind: "block", name: "Upper wall (south)", position: [0, 8, -3.75], size: [7, 4, 0.5], material: { role: "stone" }, when: { height: "three" } },
      { kind: "block", name: "Upper wall (north)", position: [0, 8, 11.75], size: [7, 4, 0.5], material: { role: "stone" }, when: { height: "three" } },
      { kind: "block", name: "Upper wall (over the gallery)", position: [3.75, 8, 4], size: [0.5, 4, 16], material: { role: "stone" }, when: { height: "three" } },
      { kind: "block", name: "Roof", position: [0, 11.75, 4], size: [8, 0.25, 16], material: { role: "roof" }, when: { height: "three" } },
      { kind: "block", name: "Gallery parapet", position: [3.78, 4, 4], size: [0.18, 1.05, 15], material: { role: "trim" }, when: { height: "three" } }
    ]
  },
  // design: St. Jasper's chapel (the owner, 2026-12-01: "You enter the main hall from the right and left beyond and around each side"; with the side aisles outside the nave's walls the west end is as wide as nave and aisles). 1 x 4 cells, for a three-storey chapel: the two middle cells an entrance hall (Rooms, a 2 m doorway in the middle of the west wall with an open Painted Door), the gallery over it (Rooms a level up, a railing along its east edge over the nave); a Spiral Stair in each end cell, its shaft against the outer wall and its door into the hall, up to the gallery. The nave's west end is a screen wall 11 m wide (a small stained window in it) with a 2.5 m way at each end into the nave's sides beside the pews, and from there the low arches into the aisles: no straight way in. (A spiral shaft is 6.5 m across in an 8 m cell, so there is no 2 m way past a stair's outer side.) Upper walls and the roof to 12 m. Parts: blocks, 3 props, 2 lights.
  {
    id: "setpiece.chapel_narthex_wide",
    displayName: "Chapel Narthex (wide)",
    family: "campus",
    category: "Chapel",
    blurb: "A chapel's west end as wide as its nave and both aisles: red doors into an entrance hall, a spiral stair at each end up to the gallery over it, and the way on left and right round a screen into the nave's sides.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], levels: [0, 2] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 1], level: 0, kind: "door" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 2], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stair_spiral", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:W": "slit", "0,0,1:W": "slit", "0,0,0:S": "slit", "0,0,1:S": "slit", "0,0,0:N": "open", "0,0,1:N": "open", "0,0,0:E": "wall", "0,0,1:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { material: "core.cobblestones" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone" } },
      { kind: "tile", tile: "core.stair_spiral", x: 0, y: 3, z: 0, rotation: 2, edges: { "0,0,0:E": "slit", "0,0,1:E": "slit", "0,0,0:S": "slit", "0,0,1:S": "slit", "0,0,0:N": "open", "0,0,1:N": "open", "0,0,0:W": "wall", "0,0,1:W": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { material: "core.cobblestones" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:N": "open" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" } },
      { kind: "tile", tile: "core.room", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:N": "open" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:W": "wall", "0,0,0:E": "railing", "0,0,0:S": "open", "0,0,0:N": "open" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" } },
      { kind: "tile", tile: "core.room", x: 0, y: 2, z: 1, rotation: 0, edges: { "0,0,0:W": "wall", "0,0,0:E": "railing", "0,0,0:S": "open", "0,0,0:N": "open" }, surfaces: { floor: { material: "core.pbr_flagstone" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.dark_wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "collegiate_fieldstone", ceiling: "beams" } },
      { kind: "block", name: "Front wall", position: [-3.75, 0, 7.5], size: [0.5, 4, 7], material: { role: "stone" } },
      { kind: "block", name: "Front wall", position: [-3.75, 0, 16.5], size: [0.5, 4, 7], material: { role: "stone" } },
      { kind: "block", name: "Front wall (over the door)", position: [-3.75, 3, 12], size: [0.5, 1, 2], material: { role: "stone" } },
      { kind: "prop", model: "kit.door.painted_open", position: [-2.92, 0, 12], yaw: 1.570796, scale: 1, variant: 0 },
      { kind: "block", name: "Screen wall (the nave's west end)", position: [3.8, 0, 12], size: [0.4, 4, 11], material: { role: "stone" } },
      { kind: "prop", model: "kit.window.stained", position: [3.8, 0.9, 12], yaw: 1.570796, scale: 0.45, variant: 0, unbreakable: true },
      { kind: "light", position: [0, 3, 12], fixture: "ceiling", color: "#ffe9c4", intensity: 0.8, range: 10 },
      { kind: "light", position: [1, 7, 12], fixture: "ceiling", color: "#ffe9c4", intensity: 0.7, range: 10 },
      { kind: "block", name: "Upper wall (west)", position: [-3.75, 8, 12], size: [0.5, 4, 16], material: { role: "stone" } },
      { kind: "block", name: "Upper wall (south, over the stair)", position: [0, 8, 4.25], size: [7, 4, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Upper wall (north, over the stair)", position: [0, 8, 19.75], size: [7, 4, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Upper wall (over the gallery)", position: [3.75, 8, 12], size: [0.5, 4, 16], material: { role: "stone" } },
      { kind: "block", name: "Roof", position: [0, 11.75, 12], size: [8, 0.25, 16], material: { role: "roof" } }
    ]
  },
  // design: St. Jasper's step 9 (the owner's photo of the chapel, images-3: a tall crenellated front with a broad pointed window filled with tracery, a big round crenellated stair tower on one corner and a square crenellated tower on the other, a deep pointed-arch porch with red double doors and a crenellated parapet; heavily inspired, not copied). Stands west of a Chapel Narthex (its east side on the narthex's west wall; the porch's middle on the narthex's red doors, between its two cells). The porch is the Entrance Porch's at 1.3 times (a 4.2 m pointed arch to 5.1 m, 6.5 m wide, 4.5 m deep, stepped buttresses with weathered set-offs) turned to face west, a string course and four merlons over its front; one light. Over it a screen wall to 14 m with battlements round a broad pointed window: three Stained Glass Windows at 0.75 (lancets 1.65 x 4.6 m) in a dressed surround of jambs and rolled arc stones to 13.7 m. An eight-sided turret 2.7 m across at the south corner to a cornice at 17.6 m, a square tower 3.2 m at the north corner to 16 m, both crenellated with slit windows west; shells (nobody goes in). Two Platforms make the forecourt (paving). The owner, 2026-12-01 ("truly look at the structure, pretty sure its mirrored on both sides") and the lead's review: the front is symmetric: two matching round turrets (16 sides) 3.8 m across to a cornice at 17 m (crenellated, slit windows west) at the two corners, the screen wall between them to 15 m with battlements, and one great pointed window 7.6 m wide from 7.6 m to 14 m nearly filling it: dark stained glass in five panels between four stone mullions running up into the arch head, a dressed surround. (The square tower and the narrow turret it had before were the photo's perspective; it was three lancets with wall between them before.)
  {
    id: "setpiece.chapel_west_front",
    displayName: "Chapel West Front",
    family: "campus",
    category: "Chapel",
    blurb: "A chapel's west front before its narthex, 1 x 2 cells, symmetric: a deep pointed-arch porch with a crenellated parapet, one great pointed window with stone mullions nearly filling the wall, a matching round turret at each corner.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 4] },
    mirror: "free",
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "door" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.platform", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.platform", x: 0, y: 1, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "block", name: "Porch: Side wall", position: [2.05, 0, 6.925], size: [3.9, 5.98, 0.65], material: { role: "stone" } },
      { kind: "block", name: "Porch: Side wall", position: [2.05, 0, 1.075], size: [3.9, 5.98, 0.65], material: { role: "stone" } },
      { kind: "block", name: "Porch: Front wall", position: [-0.225, 0, 6.665], size: [0.65, 6.5, 1.17], material: { role: "stone" } },
      { kind: "block", name: "Porch: Front wall", position: [-0.225, 0, 1.335], size: [0.65, 6.5, 1.17], material: { role: "stone" } },
      { kind: "block", name: "Porch: Front wall (over the arch)", position: [-0.225, 5.0843, 4], size: [0.65, 1.4157, 2.132], material: { role: "stone" } },
      { kind: "block", name: "Porch: Front wall (over the arch)", position: [-0.225, 4.4798, 5.3975], size: [0.65, 2.0202, 0.6617], material: { role: "stone" } },
      { kind: "block", name: "Porch: Front wall (over the arch)", position: [-0.225, 4.4798, 2.6025], size: [0.65, 2.0202, 0.6617], material: { role: "stone" } },
      { kind: "block", name: "Porch: Front wall (over the arch)", position: [-0.225, 3.6439, 5.9045], size: [0.65, 2.8561, 0.3523], material: { role: "stone" } },
      { kind: "block", name: "Porch: Front wall (over the arch)", position: [-0.225, 3.6439, 2.0955], size: [0.65, 2.8561, 0.3523], material: { role: "stone" } },
      { kind: "block", name: "Porch: Arch ring", position: [-0.225, 2.2256, 6.2633], size: [0.78, 0.9776, 0.52], material: { role: "trim" }, pitch: 0.157693 },
      { kind: "block", name: "Porch: Arch ring", position: [-0.225, 2.2256, 1.7367], size: [0.78, 0.9776, 0.52], material: { role: "trim" }, pitch: -0.157693 },
      { kind: "block", name: "Porch: Arch ring", position: [-0.225, 3.185, 5.95], size: [0.78, 0.9776, 0.52], material: { role: "trim" }, pitch: 0.473078 },
      { kind: "block", name: "Porch: Arch ring", position: [-0.225, 3.185, 2.05], size: [0.78, 0.9776, 0.52], material: { role: "trim" }, pitch: -0.473078 },
      { kind: "block", name: "Porch: Arch ring", position: [-0.225, 4.2289, 5.3546], size: [0.78, 0.52, 0.9776], material: { role: "trim" }, pitch: -0.782332 },
      { kind: "block", name: "Porch: Arch ring", position: [-0.225, 4.2289, 2.6454], size: [0.78, 0.52, 0.9776], material: { role: "trim" }, pitch: 0.782332 },
      { kind: "block", name: "Porch: Arch ring", position: [-0.225, 4.8191, 4.5369], size: [0.78, 0.52, 0.9776], material: { role: "trim" }, pitch: -0.466947 },
      { kind: "block", name: "Porch: Arch ring", position: [-0.225, 4.8191, 3.4631], size: [0.78, 0.52, 0.9776], material: { role: "trim" }, pitch: 0.466947 },
      { kind: "block", name: "Porch: Arch ring (keystone)", position: [-0.225, 4.9543, 4], size: [0.884, 0.754, 0.442], material: { role: "trim" } },
      { kind: "block", name: "Porch: Roof", position: [2.05, 5.98, 4], size: [3.9, 0.325, 5.2], material: { role: "roof" } },
      { kind: "block", name: "Porch: Side wall (over the roof)", position: [2.05, 5.98, 1.075], size: [3.9, 0.325, 0.65], material: { role: "stone" } },
      { kind: "block", name: "Porch: Side wall (over the roof)", position: [2.05, 5.98, 6.925], size: [3.9, 0.325, 0.65], material: { role: "stone" } },
      { kind: "block", name: "Porch: Buttress", position: [-1.07, 0, 6.925], size: [1.04, 2.86, 1.04], material: { role: "stone" } },
      { kind: "block", name: "Porch: Buttress", position: [-1.07, 0, 1.075], size: [1.04, 2.86, 1.04], material: { role: "stone" } },
      { kind: "block", name: "Porch: Buttress set-off", position: [-1.07, 2.86, 6.925], size: [1.04, 0.156, 1.04], material: { role: "trim" } },
      { kind: "block", name: "Porch: Buttress set-off (weathered)", position: [-1.395, 2.99, 6.925], size: [0.598, 0.13, 1.092], material: { role: "trim" }, roll: 0.785398 },
      { kind: "block", name: "Porch: Buttress set-off", position: [-1.07, 2.86, 1.075], size: [1.04, 0.156, 1.04], material: { role: "trim" } },
      { kind: "block", name: "Porch: Buttress set-off (weathered)", position: [-1.395, 2.99, 1.075], size: [0.598, 0.13, 1.092], material: { role: "trim" }, roll: 0.785398 },
      { kind: "block", name: "Porch: Buttress", position: [-0.875, 3.016, 6.925], size: [0.65, 2.054, 0.91], material: { role: "stone" } },
      { kind: "block", name: "Porch: Buttress", position: [-0.875, 3.016, 1.075], size: [0.65, 2.054, 0.91], material: { role: "stone" } },
      { kind: "block", name: "Porch: Buttress set-off", position: [-0.875, 5.07, 6.925], size: [0.65, 0.156, 0.91], material: { role: "trim" } },
      { kind: "block", name: "Porch: Buttress set-off (weathered)", position: [-1.0375, 5.1675, 6.925], size: [0.507, 0.13, 0.962], material: { role: "trim" }, roll: 0.785398 },
      { kind: "block", name: "Porch: Buttress set-off", position: [-0.875, 5.07, 1.075], size: [0.65, 0.156, 0.91], material: { role: "trim" } },
      { kind: "block", name: "Porch: Buttress set-off (weathered)", position: [-1.0375, 5.1675, 1.075], size: [0.507, 0.13, 0.962], material: { role: "trim" }, roll: 0.785398 },
      { kind: "block", name: "Porch: Buttress", position: [-0.7125, 5.226, 6.925], size: [0.325, 1.274, 0.78], material: { role: "stone" } },
      { kind: "block", name: "Porch: Buttress", position: [-0.7125, 5.226, 1.075], size: [0.325, 1.274, 0.78], material: { role: "stone" } },
      { kind: "block", name: "Porch: string course", position: [-0.225, 6.5, 4], size: [0.806, 0.14, 6.5], material: { role: "trim" } },
      { kind: "block", name: "Porch: merlon", position: [-0.225, 6.64, 1.3], size: [0.65, 0.7, 0.95], material: { role: "stone" } },
      { kind: "block", name: "Porch: merlon", position: [-0.225, 6.64, 3.1], size: [0.65, 0.7, 0.95], material: { role: "stone" } },
      { kind: "block", name: "Porch: merlon", position: [-0.225, 6.64, 4.9], size: [0.65, 0.7, 0.95], material: { role: "stone" } },
      { kind: "block", name: "Porch: merlon", position: [-0.225, 6.64, 6.7], size: [0.65, 0.7, 0.95], material: { role: "stone" } },
      { kind: "light", position: [1.92, 5.460000000000001, 4], fixture: "ceiling", color: "#ffd9a0", intensity: 0.9, range: 10 },
      { kind: "block", name: "Front wall (over the narthex)", position: [3.72, 6.23, 4], size: [0.4, 8.77, 12], material: { role: "stone" } },
      { kind: "block", name: "Front string course", position: [3.7, 15, 4], size: [0.54, 0.14, 12], material: { role: "trim" } },
      { kind: "block", name: "Front merlon", position: [3.72, 15.14, 0], size: [0.5, 0.7, 0.9], material: { role: "stone" } },
      { kind: "block", name: "Front merlon", position: [3.72, 15.14, 1.6], size: [0.5, 0.7, 0.9], material: { role: "stone" } },
      { kind: "block", name: "Front merlon", position: [3.72, 15.14, 3.2], size: [0.5, 0.7, 0.9], material: { role: "stone" } },
      { kind: "block", name: "Front merlon", position: [3.72, 15.14, 4.8], size: [0.5, 0.7, 0.9], material: { role: "stone" } },
      { kind: "block", name: "Front merlon", position: [3.72, 15.14, 6.4], size: [0.5, 0.7, 0.9], material: { role: "stone" } },
      { kind: "block", name: "Front merlon", position: [3.72, 15.14, 8], size: [0.5, 0.7, 0.9], material: { role: "stone" } },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 0.435], size: [0.05, 2.4571, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 0.785], size: [0.05, 3.6425, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 1.135], size: [0.05, 4.2939, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 1.485], size: [0.05, 4.7722, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 1.955], size: [0.05, 5.2626, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 2.305], size: [0.05, 5.5508, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 2.655], size: [0.05, 5.789, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 3.005], size: [0.05, 5.9855, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 3.475], size: [0.05, 6.1934, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 3.825], size: [0.05, 6.3112, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: mullion", position: [3.48, 7.6, 1.72], size: [0.12, 5.2074, 0.12], material: { role: "trim" } },
      { kind: "block", name: "Great window: mullion", position: [3.48, 7.6, 3.24], size: [0.12, 6.1702, 0.12], material: { role: "trim" } },
      { kind: "block", name: "Great window: mullion", position: [3.48, 7.6, 4.76], size: [0.12, 6.1702, 0.12], material: { role: "trim" } },
      { kind: "block", name: "Great window: mullion", position: [3.48, 7.6, 6.28], size: [0.12, 5.2074, 0.12], material: { role: "trim" } },
      { kind: "block", name: "Great window: sill", position: [3.5, 7.4799999999999995, 4], size: [0.16, 0.12, 7.8999999999999995], material: { role: "trim" } },
      { kind: "block", name: "Great window: jamb", position: [3.5, 7.6, 7.95], size: [0.12, 1.7, 0.3], material: { role: "trim" } },
      { kind: "block", name: "Great window: jamb", position: [3.5, 7.6, 0.05], size: [0.12, 1.7, 0.3], material: { role: "trim" } },
      { kind: "block", name: "Great window: arch", position: [3.5, 9.2478, 7.7548], size: [0.12, 1.0323, 0.3], material: { role: "trim" }, pitch: 0.0971 },
      { kind: "block", name: "Great window: arch", position: [3.5, 10.1582, 7.5757], size: [0.12, 1.0323, 0.3], material: { role: "trim" }, pitch: 0.2914 },
      { kind: "block", name: "Great window: arch", position: [3.5, 11.0169, 7.2242], size: [0.12, 1.0323, 0.3], material: { role: "trim" }, pitch: 0.4856 },
      { kind: "block", name: "Great window: arch", position: [3.5, 11.7916, 6.7135], size: [0.12, 1.0323, 0.3], material: { role: "trim" }, pitch: 0.6799 },
      { kind: "block", name: "Great window: arch", position: [3.5, 12.8193, 6.063], size: [0.12, 0.3, 1.0323], material: { role: "trim" }, pitch: -0.6966 },
      { kind: "block", name: "Great window: arch", position: [3.5, 13.3428, 5.2969], size: [0.12, 0.3, 1.0323], material: { role: "trim" }, pitch: -0.5024 },
      { kind: "block", name: "Great window: arch", position: [3.5, 13.7086, 4.4442], size: [0.12, 0.3, 1.0323], material: { role: "trim" }, pitch: -0.3081 },
      { kind: "block", name: "Great window: arch", position: [3.5, 9.2478, 0.2452], size: [0.12, 1.0323, 0.3], material: { role: "trim" }, pitch: -0.0971 },
      { kind: "block", name: "Great window: arch", position: [3.5, 10.1582, 0.4243], size: [0.12, 1.0323, 0.3], material: { role: "trim" }, pitch: -0.2914 },
      { kind: "block", name: "Great window: arch", position: [3.5, 11.0169, 0.7758], size: [0.12, 1.0323, 0.3], material: { role: "trim" }, pitch: -0.4856 },
      { kind: "block", name: "Great window: arch", position: [3.5, 11.7916, 1.2865], size: [0.12, 1.0323, 0.3], material: { role: "trim" }, pitch: -0.6799 },
      { kind: "block", name: "Great window: arch", position: [3.5, 12.8193, 1.937], size: [0.12, 0.3, 1.0323], material: { role: "trim" }, pitch: 0.6966 },
      { kind: "block", name: "Great window: arch", position: [3.5, 13.3428, 2.7031], size: [0.12, 0.3, 1.0323], material: { role: "trim" }, pitch: 0.5024 },
      { kind: "block", name: "Great window: arch", position: [3.5, 13.7086, 3.5558], size: [0.12, 0.3, 1.0323], material: { role: "trim" }, pitch: 0.3081 },
      { kind: "block", name: "Turret (south)", position: [3.765, 0, -2], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -1.5708 },
      { kind: "block", name: "Turret (south)", position: [3.6337, 0, -1.3399], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -1.9635 },
      { kind: "block", name: "Turret (south)", position: [3.2598, 0, -0.7802], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -2.3562 },
      { kind: "block", name: "Turret (south)", position: [2.7001, 0, -0.4063], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -2.7489 },
      { kind: "block", name: "Turret (south)", position: [2.04, 0, -0.275], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -3.1416 },
      { kind: "block", name: "Turret (south)", position: [1.3799, 0, -0.4063], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 2.7489 },
      { kind: "block", name: "Turret (south)", position: [0.8202, 0, -0.7802], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 2.3562 },
      { kind: "block", name: "Turret (south)", position: [0.4463, 0, -1.3399], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 1.9635 },
      { kind: "block", name: "Turret (south)", position: [0.315, 0, -2], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 1.5708 },
      { kind: "block", name: "Turret (south)", position: [0.4463, 0, -2.6601], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 1.1781 },
      { kind: "block", name: "Turret (south)", position: [0.8202, 0, -3.2198], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 0.7854 },
      { kind: "block", name: "Turret (south)", position: [1.3799, 0, -3.5937], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 0.3927 },
      { kind: "block", name: "Turret (south)", position: [2.04, 0, -3.725], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 0 },
      { kind: "block", name: "Turret (south)", position: [2.7001, 0, -3.5937], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -0.3927 },
      { kind: "block", name: "Turret (south)", position: [3.2598, 0, -3.2198], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -0.7854 },
      { kind: "block", name: "Turret (south)", position: [3.6337, 0, -2.6601], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -1.1781 },
      { kind: "block", name: "Turret cornice (south)", position: [3.74, 17, -2], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -1.5708 },
      { kind: "block", name: "Turret cornice (south)", position: [3.6106, 17, -1.3494], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -1.9635 },
      { kind: "block", name: "Turret cornice (south)", position: [3.2421, 17, -0.7979], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -2.3562 },
      { kind: "block", name: "Turret cornice (south)", position: [2.6906, 17, -0.4294], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -2.7489 },
      { kind: "block", name: "Turret cornice (south)", position: [2.04, 17, -0.3], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -3.1416 },
      { kind: "block", name: "Turret cornice (south)", position: [1.3894, 17, -0.4294], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 2.7489 },
      { kind: "block", name: "Turret cornice (south)", position: [0.8379, 17, -0.7979], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 2.3562 },
      { kind: "block", name: "Turret cornice (south)", position: [0.4694, 17, -1.3494], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 1.9635 },
      { kind: "block", name: "Turret cornice (south)", position: [0.34, 17, -2], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 1.5708 },
      { kind: "block", name: "Turret cornice (south)", position: [0.4694, 17, -2.6506], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 1.1781 },
      { kind: "block", name: "Turret cornice (south)", position: [0.8379, 17, -3.2021], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 0.7854 },
      { kind: "block", name: "Turret cornice (south)", position: [1.3894, 17, -3.5706], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 0.3927 },
      { kind: "block", name: "Turret cornice (south)", position: [2.04, 17, -3.7], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 0 },
      { kind: "block", name: "Turret cornice (south)", position: [2.6906, 17, -3.5706], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -0.3927 },
      { kind: "block", name: "Turret cornice (south)", position: [3.2421, 17, -3.2021], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -0.7854 },
      { kind: "block", name: "Turret cornice (south)", position: [3.6106, 17, -2.6506], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -1.1781 },
      { kind: "block", name: "Turret merlon (south)", position: [3.765, 17.25, -2], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: -1.5708 },
      { kind: "block", name: "Turret merlon (south)", position: [3.2598, 17.25, -0.7802], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: -2.3562 },
      { kind: "block", name: "Turret merlon (south)", position: [2.04, 17.25, -0.275], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: -3.1416 },
      { kind: "block", name: "Turret merlon (south)", position: [0.8202, 17.25, -0.7802], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: 2.3562 },
      { kind: "block", name: "Turret merlon (south)", position: [0.315, 17.25, -2], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: 1.5708 },
      { kind: "block", name: "Turret merlon (south)", position: [0.8202, 17.25, -3.2198], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: 0.7854 },
      { kind: "block", name: "Turret merlon (south)", position: [2.04, 17.25, -3.725], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: 0 },
      { kind: "block", name: "Turret merlon (south)", position: [3.2598, 17.25, -3.2198], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: -0.7854 },
      { kind: "block", name: "Turret slit (south)", position: [0.12, 3, -2], size: [0.06, 1.2, 0.18], material: "core.pbr_marble_black" },
      { kind: "block", name: "Turret slit (south)", position: [0.12, 7, -2], size: [0.06, 1.2, 0.18], material: "core.pbr_marble_black" },
      { kind: "block", name: "Turret slit (south)", position: [0.12, 11, -2], size: [0.06, 1.2, 0.18], material: "core.pbr_marble_black" },
      { kind: "block", name: "Turret slit (south)", position: [0.12, 15, -2], size: [0.06, 1.2, 0.18], material: "core.pbr_marble_black" },
      { kind: "block", name: "Turret (north)", position: [3.765, 0, 10], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -1.5708 },
      { kind: "block", name: "Turret (north)", position: [3.6337, 0, 10.6601], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -1.9635 },
      { kind: "block", name: "Turret (north)", position: [3.2598, 0, 11.2198], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -2.3562 },
      { kind: "block", name: "Turret (north)", position: [2.7001, 0, 11.5937], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -2.7489 },
      { kind: "block", name: "Turret (north)", position: [2.04, 0, 11.725], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -3.1416 },
      { kind: "block", name: "Turret (north)", position: [1.3799, 0, 11.5937], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 2.7489 },
      { kind: "block", name: "Turret (north)", position: [0.8202, 0, 11.2198], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 2.3562 },
      { kind: "block", name: "Turret (north)", position: [0.4463, 0, 10.6601], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 1.9635 },
      { kind: "block", name: "Turret (north)", position: [0.315, 0, 10], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 1.5708 },
      { kind: "block", name: "Turret (north)", position: [0.4463, 0, 9.3399], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 1.1781 },
      { kind: "block", name: "Turret (north)", position: [0.8202, 0, 8.7802], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 0.7854 },
      { kind: "block", name: "Turret (north)", position: [1.3799, 0, 8.4063], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 0.3927 },
      { kind: "block", name: "Turret (north)", position: [2.04, 0, 8.275], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: 0 },
      { kind: "block", name: "Turret (north)", position: [2.7001, 0, 8.4063], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -0.3927 },
      { kind: "block", name: "Turret (north)", position: [3.2598, 0, 8.7802], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -0.7854 },
      { kind: "block", name: "Turret (north)", position: [3.6337, 0, 9.3399], size: [0.7759, 17, 0.35], material: { role: "stone" }, yaw: -1.1781 },
      { kind: "block", name: "Turret cornice (north)", position: [3.74, 17, 10], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -1.5708 },
      { kind: "block", name: "Turret cornice (north)", position: [3.6106, 17, 10.6506], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -1.9635 },
      { kind: "block", name: "Turret cornice (north)", position: [3.2421, 17, 11.2021], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -2.3562 },
      { kind: "block", name: "Turret cornice (north)", position: [2.6906, 17, 11.5706], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -2.7489 },
      { kind: "block", name: "Turret cornice (north)", position: [2.04, 17, 11.7], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -3.1416 },
      { kind: "block", name: "Turret cornice (north)", position: [1.3894, 17, 11.5706], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 2.7489 },
      { kind: "block", name: "Turret cornice (north)", position: [0.8379, 17, 11.2021], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 2.3562 },
      { kind: "block", name: "Turret cornice (north)", position: [0.4694, 17, 10.6506], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 1.9635 },
      { kind: "block", name: "Turret cornice (north)", position: [0.34, 17, 10], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 1.5708 },
      { kind: "block", name: "Turret cornice (north)", position: [0.4694, 17, 9.3494], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 1.1781 },
      { kind: "block", name: "Turret cornice (north)", position: [0.8379, 17, 8.7979], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 0.7854 },
      { kind: "block", name: "Turret cornice (north)", position: [1.3894, 17, 8.4294], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 0.3927 },
      { kind: "block", name: "Turret cornice (north)", position: [2.04, 17, 8.3], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: 0 },
      { kind: "block", name: "Turret cornice (north)", position: [2.6906, 17, 8.4294], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -0.3927 },
      { kind: "block", name: "Turret cornice (north)", position: [3.2421, 17, 8.7979], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -0.7854 },
      { kind: "block", name: "Turret cornice (north)", position: [3.6106, 17, 9.3494], size: [0.7759, 0.25, 0.4], material: { role: "trim" }, yaw: -1.1781 },
      { kind: "block", name: "Turret merlon (north)", position: [3.765, 17.25, 10], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: -1.5708 },
      { kind: "block", name: "Turret merlon (north)", position: [3.2598, 17.25, 11.2198], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: -2.3562 },
      { kind: "block", name: "Turret merlon (north)", position: [2.04, 17.25, 11.725], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: -3.1416 },
      { kind: "block", name: "Turret merlon (north)", position: [0.8202, 17.25, 11.2198], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: 2.3562 },
      { kind: "block", name: "Turret merlon (north)", position: [0.315, 17.25, 10], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: 1.5708 },
      { kind: "block", name: "Turret merlon (north)", position: [0.8202, 17.25, 8.7802], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: 0.7854 },
      { kind: "block", name: "Turret merlon (north)", position: [2.04, 17.25, 8.275], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: 0 },
      { kind: "block", name: "Turret merlon (north)", position: [3.2598, 17.25, 8.7802], size: [0.7759, 0.75, 0.35], material: { role: "stone" }, yaw: -0.7854 },
      { kind: "block", name: "Turret slit (north)", position: [0.12, 3, 10], size: [0.06, 1.2, 0.18], material: "core.pbr_marble_black" },
      { kind: "block", name: "Turret slit (north)", position: [0.12, 7, 10], size: [0.06, 1.2, 0.18], material: "core.pbr_marble_black" },
      { kind: "block", name: "Turret slit (north)", position: [0.12, 11, 10], size: [0.06, 1.2, 0.18], material: "core.pbr_marble_black" },
      { kind: "block", name: "Turret slit (north)", position: [0.12, 15, 10], size: [0.06, 1.2, 0.18], material: "core.pbr_marble_black" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 4.175], size: [0.05, 6.3112, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 4.525], size: [0.05, 6.1934, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 4.995], size: [0.05, 5.9855, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 5.345], size: [0.05, 5.789, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 5.695], size: [0.05, 5.5508, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 6.045], size: [0.05, 5.2626, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 6.515], size: [0.05, 4.7722, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 6.865], size: [0.05, 4.2939, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 7.215], size: [0.05, 3.6425, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" },
      { kind: "block", name: "Great window: glass", position: [3.495, 7.6, 7.565], size: [0.05, 2.4571, 0.35], material: "core.pbr_glass_facade", tint: "#4d6ea6" }
    ]
  },
  // design: St. John's step 10 (Farrand Hall gym, photos 2 and 3: a full basketball court under a long arched truss roof, rows of hanging lights, glass-block windows down both long walls, bleacher-height brick side walls, a maple floor). Three Tall Halls across (24 m), open to each other and at both ends, Ceiling Open: the Vault Bay (truss) roofs them (boards under a sheet roof springing at 8 m, rising 2.3 m; its truss's four pendant lamps). Old Brick walls, the Brick facade; the ground storey's long walls solid, Twin windows (glass) in the storey above (frosted when cracked, if the look's glass is reinforced). Oak Planks floor; lay a Basketball Court Lines prop over three or four bays. Bleachers (four tiers, walked up as stairs) against either wall. East end Closed puts a brick wall across the east end with a Basketball Hoop (wall) on it and the vault's end variant over it (its gable) (turn the bay half round for a closed west end). Parts as placed: 1 prop (the vault) and a light; bleachers 1 or 2 more, the hoop 1. The Gym Entrance is the west end.
  {
    id: "setpiece.gym_bay",
    displayName: "Gym Bay",
    family: "campus",
    category: "Sports",
    blurb: "One 8 m bay of a gym 24 m across under a barrel vault on a steel truss: brick walls, a band of windows over them, a maple floor; bleachers along either wall if asked, a closed end wall with a hoop.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2]], levels: [0, 2] },
    mirror: "free",
    options: [{ name: "look", label: "Look", choices: [{ value: "arches", label: "Arches and padded walls", blurb: "Pale arched ribs on pilasters, a band of large windows high in the long walls, red pads along the walls' foot (the owner's photo of the gym)." }, { value: "trusses", label: "Steel trusses", blurb: "A steel bowstring truss under the vault, small windows, bare brick, as first built." }] }, { name: "bleachers", label: "Bleachers", choices: [{ value: "none", label: "None", blurb: "Clear floor to both walls." }, { value: "south", label: "South wall", blurb: "Four tiers of bleachers (8 m) against the south wall." }, { value: "north", label: "North wall", blurb: "Bleachers against the north wall." }, { value: "both", label: "Both walls", blurb: "Bleachers against both long walls." }] }, { name: "end", label: "East end", choices: [{ value: "open", label: "Open (the hall goes on)", blurb: "The gym runs on into the next bay east." }, { value: "east", label: "Closed, with a hoop", blurb: "A brick wall across the east end, a basketball hoop on it." }] }, { name: "scoreboard", label: "Scoreboard", choices: [{ value: "none", label: "None", blurb: "Nothing hung from the vault." }, { value: "hung", label: "Hung over the court", blurb: "A four-sided scoreboard hung on rods over the middle of the court (looks only)." }] }, { name: "court", label: "Court paint", choices: [{ value: "lines", label: "Sidelines", blurb: "The court's white sidelines across the bay and the red apron outside them (the owner's gym photo)." }, { value: "centre", label: "Centre", blurb: "The sidelines, the centre line and circle (a red centre)." }, { value: "key_west", label: "Key west", blurb: "The sidelines, the baseline at the bay's west end and the key before it, painted black." }, { value: "key_east", label: "Key east", blurb: "The key at the bay's east end." }, { value: "none", label: "Bare floor", blurb: "No paint." }] }, { name: "hoops", label: "Hoops", choices: [{ value: "none", label: "None", blurb: "No hoops hung." }, { value: "side", label: "Side courts", blurb: "Two hoops hung from the vault near the long walls, facing across the hall (backboards collide: cover, nothing to get caught in)." }, { value: "west", label: "Main court, west", blurb: "A hoop hung from the vault at the bay's west end, facing east down the court." }, { value: "east", label: "Main court, east", blurb: "A hoop hung at the bay's east end, facing west." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "W", cell: [0, 2], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 2], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "windows", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "open", look: "trusses" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "open", look: "trusses" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "windows", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:N": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "open", look: "trusses" } },
      { kind: "prop", model: "kit.roof.vault_bay", position: [0, 6.4, 8], yaw: -1.570796, scale: 1, variant: 0, unbreakable: true, when: { end: "open", look: "trusses" } },
      { kind: "light", position: [0, 6, 8], fixture: "ceiling", color: "#ffe9c4", intensity: 1, range: 16 },
      { kind: "prop", model: "kit.seat.bleacher", position: [0, 0, -1.9], yaw: 0, scale: 1, variant: 0, when: { bleachers: "south" } },
      { kind: "prop", model: "kit.seat.bleacher", position: [0, 0, 17.9], yaw: 3.141593, scale: 1, variant: 0, when: { bleachers: "north" } },
      { kind: "prop", model: "kit.seat.bleacher", position: [0, 0, -1.9], yaw: 0, scale: 1, variant: 0, when: { bleachers: "both" } },
      { kind: "prop", model: "kit.seat.bleacher", position: [0, 0, 17.9], yaw: 3.141593, scale: 1, variant: 0, when: { bleachers: "both" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "windows", "0,0,1:E": "wall", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "east", look: "trusses" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "wall", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "east", look: "trusses" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "windows", "0,0,1:S": "open", "0,0,1:E": "wall", "0,0,1:W": "open" }, glass: { "0,0,1:N": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "east", look: "trusses" } },
      { kind: "prop", model: "kit.sport.hoop_wall", position: [2.55, 0, 8], yaw: -1.570796, scale: 1, variant: 0, unbreakable: true, when: { end: "east" } },
      { kind: "prop", model: "kit.roof.vault_bay", position: [0, 6.4, 8], yaw: -1.570796, scale: 1, variant: 1, unbreakable: true, when: { end: "east", look: "trusses" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "windows_school", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "open", look: "arches" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "open", look: "arches" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "windows_school", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:N": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "open", look: "arches" } },
      { kind: "prop", model: "kit.roof.vault_bay", position: [0, 6.4, 8], yaw: -1.570796, scale: 1, variant: 2, unbreakable: true, when: { end: "open", look: "arches" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "windows_school", "0,0,1:E": "wall", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "east", look: "arches" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "wall", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "east", look: "arches" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "windows_school", "0,0,1:S": "open", "0,0,1:E": "wall", "0,0,1:W": "open" }, glass: { "0,0,1:N": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { end: "east", look: "arches" } },
      { kind: "prop", model: "kit.roof.vault_bay", position: [0, 6.4, 8], yaw: -1.570796, scale: 1, variant: 3, unbreakable: true, when: { end: "east", look: "arches" } },
      { kind: "block", name: "Pilaster", position: [0, 0, -3.375], size: [0.4, 8, 0.25], material: "core.paint_matte", tint: "#e6e1d6", when: { look: "arches" } },
      { kind: "block", name: "Wall pad", position: [0, 0.3, -3.46], size: [8, 1.8, 0.08], material: "core.paint_matte", tint: "#b3322b", when: { look: "arches" } },
      { kind: "block", name: "Pilaster", position: [0, 0, 19.375], size: [0.4, 8, 0.25], material: "core.paint_matte", tint: "#e6e1d6", when: { look: "arches" } },
      { kind: "block", name: "Wall pad", position: [0, 0.3, 19.46], size: [8, 1.8, 0.08], material: "core.paint_matte", tint: "#b3322b", when: { look: "arches" } },
      { kind: "block", name: "Scoreboard", position: [0, 5.6, 8], size: [2.6, 1.5, 2.6], material: "core.paint_matte", tint: "#b3322b", when: { scoreboard: "hung" } },
      { kind: "block", name: "Scoreboard face", position: [0, 5.9, 6.68], size: [2, 0.8, 0.05], material: "core.pbr_marble_black", when: { scoreboard: "hung" } },
      { kind: "block", name: "Scoreboard face", position: [0, 5.9, 9.32], size: [2, 0.8, 0.05], material: "core.pbr_marble_black", when: { scoreboard: "hung" } },
      { kind: "block", name: "Scoreboard face", position: [-1.32, 5.9, 8], size: [0.05, 0.8, 2], material: "core.pbr_marble_black", when: { scoreboard: "hung" } },
      { kind: "block", name: "Scoreboard face", position: [1.32, 5.9, 8], size: [0.05, 0.8, 2], material: "core.pbr_marble_black", when: { scoreboard: "hung" } },
      { kind: "block", name: "Scoreboard rod", position: [-0.9, 7.1, 8], size: [0.06, 3, 0.06], material: { role: "metal" }, when: { scoreboard: "hung" } },
      { kind: "block", name: "Scoreboard rod", position: [0.9, 7.1, 8], size: [0.06, 3, 0.06], material: { role: "metal" }, when: { scoreboard: "hung" } },
      { kind: "block", name: "Court sideline", position: [0, -0.09, 1], size: [8, 0.1, 0.08], material: "core.paint_matte", tint: "#f2efe6", when: { court: ["lines", "centre", "key_west", "key_east"] } },
      { kind: "block", name: "Court sideline", position: [0, -0.09, 15], size: [8, 0.1, 0.08], material: "core.paint_matte", tint: "#f2efe6", when: { court: ["lines", "centre", "key_west", "key_east"] } },
      { kind: "block", name: "Court apron", position: [0, -0.091, -1.22], size: [8, 0.1, 4.36], material: "core.paint_matte", tint: "#b3322b", when: { court: ["lines", "centre", "key_west", "key_east"] } },
      { kind: "block", name: "Court apron", position: [0, -0.091, 17.22], size: [8, 0.1, 4.36], material: "core.paint_matte", tint: "#b3322b", when: { court: ["lines", "centre", "key_west", "key_east"] } },
      { kind: "block", name: "Court centre line", position: [0, -0.088, 8], size: [0.08, 0.1, 13.9], material: "core.paint_matte", tint: "#f2efe6", when: { court: "centre" } },
      { kind: "block", name: "Court centre spot", position: [0, -0.089, 8], size: [2.6, 0.1, 2.6], material: "core.paint_matte", tint: "#b3322b", yaw: 0.785398, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [1.8, -0.087, 8], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -0, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [1.663, -0.087, 8.6888], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -0.3927, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [1.2728, -0.087, 9.2728], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -0.7854, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [0.6888, -0.087, 9.663], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -1.1781, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [0, -0.087, 9.8], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -1.5708, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [-0.6888, -0.087, 9.663], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -1.9635, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [-1.2728, -0.087, 9.2728], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -2.3562, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [-1.663, -0.087, 8.6888], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -2.7489, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [-1.8, -0.087, 8], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -3.1416, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [-1.663, -0.087, 7.3112], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -3.5343, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [-1.2728, -0.087, 6.7272], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -3.927, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [-0.6888, -0.087, 6.337], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -4.3197, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [-0, -0.087, 6.2], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -4.7124, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [0.6888, -0.087, 6.337], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -5.1051, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [1.2728, -0.087, 6.7272], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -5.4978, when: { court: "centre" } },
      { kind: "block", name: "Court centre circle", position: [1.663, -0.087, 7.3112], size: [0.08, 0.1, 0.72], material: "core.paint_matte", tint: "#f2efe6", yaw: -5.8905, when: { court: "centre" } },
      { kind: "block", name: "Court baseline", position: [-3.96, -0.088, 8], size: [0.08, 0.1, 13.9], material: "core.paint_matte", tint: "#f2efe6", when: { court: "key_west" } },
      { kind: "block", name: "Court key", position: [-1.1, -0.089, 8], size: [5.8, 0.1, 4.9], material: "core.paint_matte", tint: "#1e1f22", when: { court: "key_west" } },
      { kind: "block", name: "Court free-throw line", position: [1.8, -0.088, 8], size: [0.08, 0.1, 4.9], material: "core.paint_matte", tint: "#f2efe6", when: { court: "key_west" } },
      { kind: "block", name: "Court baseline", position: [3.96, -0.088, 8], size: [0.08, 0.1, 13.9], material: "core.paint_matte", tint: "#f2efe6", when: { court: "key_east" } },
      { kind: "block", name: "Court key", position: [1.1, -0.089, 8], size: [5.8, 0.1, 4.9], material: "core.paint_matte", tint: "#1e1f22", when: { court: "key_east" } },
      { kind: "block", name: "Court free-throw line", position: [-1.8, -0.088, 8], size: [0.08, 0.1, 4.9], material: "core.paint_matte", tint: "#f2efe6", when: { court: "key_east" } },
      { kind: "block", name: "Side hoop south: backboard", position: [0, 2.9, -1.6], size: [1.8, 1.05, 0.06], material: "core.paint_matte", tint: "#f4f4f2", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop south: target", position: [0, 3.05, -1.565], size: [0.6, 0.45, 0.05], material: "core.paint_matte", tint: "#b3322b", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop south: rim", position: [0.2, 3, -1.125], size: [0.05, 0.1, 0.45], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop south: rim", position: [-0.2, 3, -1.125], size: [0.05, 0.1, 0.45], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop south: rim", position: [0, 3, -0.925], size: [0.45, 0.1, 0.05], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop south: rim", position: [0, 3, -1.325], size: [0.45, 0.1, 0.05], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop south: rod", position: [-0.6, 3.95, -1.6], size: [0.06, 4.65, 0.06], material: { role: "metal" }, when: { hoops: "side" } },
      { kind: "block", name: "Side hoop south: rod", position: [0.6, 3.95, -1.6], size: [0.06, 4.65, 0.06], material: { role: "metal" }, when: { hoops: "side" } },
      { kind: "block", name: "Side hoop north: backboard", position: [0, 2.9, 17.6], size: [1.8, 1.05, 0.06], material: "core.paint_matte", tint: "#f4f4f2", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop north: target", position: [0, 3.05, 17.565], size: [0.6, 0.45, 0.05], material: "core.paint_matte", tint: "#b3322b", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop north: rim", position: [0.2, 3, 17.125], size: [0.05, 0.1, 0.45], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop north: rim", position: [-0.2, 3, 17.125], size: [0.05, 0.1, 0.45], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop north: rim", position: [0, 3, 17.325], size: [0.45, 0.1, 0.05], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop north: rim", position: [0, 3, 16.925], size: [0.45, 0.1, 0.05], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "side" } },
      { kind: "block", name: "Side hoop north: rod", position: [-0.6, 3.95, 17.6], size: [0.06, 4.65, 0.06], material: { role: "metal" }, when: { hoops: "side" } },
      { kind: "block", name: "Side hoop north: rod", position: [0.6, 3.95, 17.6], size: [0.06, 4.65, 0.06], material: { role: "metal" }, when: { hoops: "side" } },
      { kind: "block", name: "Main hoop west: backboard", position: [-3, 2.9, 8], size: [0.06, 1.05, 1.8], material: "core.paint_matte", tint: "#f4f4f2", when: { hoops: "west" } },
      { kind: "block", name: "Main hoop west: target", position: [-2.965, 3.05, 8], size: [0.05, 0.45, 0.6], material: "core.paint_matte", tint: "#b3322b", when: { hoops: "west" } },
      { kind: "block", name: "Main hoop west: rim", position: [-2.325, 3, 8], size: [0.05, 0.1, 0.45], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "west" } },
      { kind: "block", name: "Main hoop west: rim", position: [-2.725, 3, 8], size: [0.05, 0.1, 0.45], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "west" } },
      { kind: "block", name: "Main hoop west: rim", position: [-2.525, 3, 8.2], size: [0.45, 0.1, 0.05], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "west" } },
      { kind: "block", name: "Main hoop west: rim", position: [-2.525, 3, 7.8], size: [0.45, 0.1, 0.05], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "west" } },
      { kind: "block", name: "Main hoop west: rod", position: [-3, 3.95, 7.4], size: [0.06, 4.65, 0.06], material: { role: "metal" }, when: { hoops: "west" } },
      { kind: "block", name: "Main hoop west: rod", position: [-3, 3.95, 8.6], size: [0.06, 4.65, 0.06], material: { role: "metal" }, when: { hoops: "west" } },
      { kind: "block", name: "Main hoop east: backboard", position: [3, 2.9, 8], size: [0.06, 1.05, 1.8], material: "core.paint_matte", tint: "#f4f4f2", when: { hoops: "east" } },
      { kind: "block", name: "Main hoop east: target", position: [2.965, 3.05, 8], size: [0.05, 0.45, 0.6], material: "core.paint_matte", tint: "#b3322b", when: { hoops: "east" } },
      { kind: "block", name: "Main hoop east: rim", position: [2.725, 3, 8], size: [0.05, 0.1, 0.45], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "east" } },
      { kind: "block", name: "Main hoop east: rim", position: [2.325, 3, 8], size: [0.05, 0.1, 0.45], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "east" } },
      { kind: "block", name: "Main hoop east: rim", position: [2.525, 3, 8.2], size: [0.45, 0.1, 0.05], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "east" } },
      { kind: "block", name: "Main hoop east: rim", position: [2.525, 3, 7.8], size: [0.45, 0.1, 0.05], material: "core.paint_matte", tint: "#e0601e", when: { hoops: "east" } },
      { kind: "block", name: "Main hoop east: rod", position: [3, 3.95, 7.4], size: [0.06, 4.65, 0.06], material: { role: "metal" }, when: { hoops: "east" } },
      { kind: "block", name: "Main hoop east: rod", position: [3, 3.95, 8.6], size: [0.06, 4.65, 0.06], material: { role: "metal" }, when: { hoops: "east" } }
    ]
  },
  // design: St. John's step 10 (photo 2: a brick end wall about one storey high under the barrel-vault roof, a double-door opening in its middle to a lit corridor, a balcony rail above the brick; Q9: the entrance is the west end). As the Gym Bay, its west side walled: a Wide doorway in the middle cell's ground storey, brick both storeys. A balcony 3 m deep along the wall at 4 m over the doors (a wood slab, a steel rail along its edge), a ladder up at each end (the rail stops short of them); the Vault Bay's end variant closes the vault's gable over the wall; our Crest Shield on the wall above the balcony (banners of our own, Q12). Parts: 2 blocks, 2 ladders, 2 props, 1 light. Upper door (St. Jasper's step 14): a Doorway in the middle cell's upper storey, behind the balcony, onto a Pool Locker Wing's gallery beyond.
  {
    id: "setpiece.gym_entrance",
    displayName: "Gym Entrance",
    family: "campus",
    category: "Sports",
    blurb: "A gym's entrance end, 24 m across: a one-storey brick wall with a wide doorway in its middle, a balcony with a rail over it (ladders up at each end), our crest on the wall above, the vault's gable.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2]], levels: [0, 2] },
    mirror: "free",
    options: [{ name: "look", label: "Look", choices: [{ value: "arches", label: "Arches", blurb: "A pale arched rib under the vault's end (the owner's photo of the gym), to go with Gym Bays in Arches and padded walls." }, { value: "trusses", label: "Steel truss", blurb: "A steel truss under the vault's end, as first built." }] }, { name: "upper", label: "Upper door", choices: [{ value: "wall", label: "None", blurb: "The wall behind the balcony is solid (as first built)." }, { value: "door", label: "Through to the west", blurb: "A doorway in the middle of the wall behind the balcony, on the upper storey: onto a Pool Locker Wing's gallery, or a building's upper floor, beyond." }] }],
    ports: [
      { side: "W", cell: [0, 1], level: 0, kind: "door" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 2], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 1, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,1:N": "open", "0,0,1:S": "windows", "0,0,1:E": "open", "0,0,1:W": "wall" }, glass: { "0,0,1:S": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "wide", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "wall" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { upper: "wall" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,1:N": "windows", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "wall" }, glass: { "0,0,1:N": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" } },
      { kind: "block", name: "Balcony", position: [-2, 3.6, 8], size: [3, 0.4, 23], material: { role: "wood" } },
      { kind: "block", name: "Balcony rail", position: [-0.55, 4, 8], size: [0.1, 1, 21], material: { role: "metal" } },
      { kind: "ladder", name: "Balcony ladder", position: [-0.45, 0, -2.95], yaw: 1.5707963267948966, height: 4, width: 0.9 },
      { kind: "ladder", name: "Balcony ladder", position: [-0.45, 0, 18.95], yaw: 1.5707963267948966, height: 4, width: 0.9 },
      { kind: "prop", model: "kit.roof.vault_bay", position: [0, 6.4, 8], yaw: 1.570796, scale: 1, variant: 1, unbreakable: true, when: { look: "trusses" } },
      { kind: "prop", model: "kit.sign.crest_wall", position: [-3.47, 5, 8], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "light", position: [0, 3.2, 8], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 10 },
      { kind: "prop", model: "kit.roof.vault_bay", position: [0, 6.4, 8], yaw: 1.570796, scale: 1, variant: 3, unbreakable: true, when: { look: "arches" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "wide", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "door" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" }, when: { upper: "door" } }
    ]
  },
  // design: St. John's step 10 (Gerber Pool: its own wing running north-south off the gym's east end; the old map's water 19 x 39 m with a ladder). Eight Tall Halls, 16 x 32 m, Old Brick walls with Twin windows (glass) in the upper storey down both long sides, a flat roof. The pool is the hall's floor (Pool Tiles) inside a tiled deck 1.5 m high round it (2.5 m wide along the sides, 6 m at the south end, 3 m at the north), so it needs no hole in the ground and works on any map; Water fills the basin 1.4 m deep (22 x 10 m) and Pool Lanes (four lanes, three floating ropes) lie in it. In at the south door (a Doorway in the south-west cell) onto a landing at the floor (2 x 3 m, the deck's face ahead), six steps up east from it onto the south deck; a ladder out of the water at the north end. Bots walk the deck all round. Parts: 11 blocks, water, a ladder, 1 prop, 2 lights. Water is a set piece part only shipped pieces have (map/schema.ts). Step 14 (the owner, 2026-12-01: "the pool in general needs more to it"; every door onto the dry deck): the deck and its steps in white tile, so the dry deck reads apart from the pool's blue. Entry West leaves the west wall out on both storeys for a Pool Locker Wing (its own wall and wide doorway onto the deck, its gallery's half wall over the pool), walls the south end and lays the deck full width there and under the west wall. Set for matches: two pairs of Starting Blocks at the north end (Gym and Pool Fittings), a Diving Board at the south end over the fourth lane (a block under it to stand on), a Lifeguard Chair on the east deck, a pace clock (the Tower Clock Face at 0.4) on the north wall, two strings of Pennants across the lanes 5 m from each end on white poles (backstroke flags), two Benches on the east deck, three Banners with our crest on the east wall's upper storey.
  {
    id: "setpiece.pool_hall",
    displayName: "Pool Hall",
    family: "campus",
    category: "Sports",
    blurb: "An indoor pool 22 x 10 m with four lanes, its water 1.4 m deep below a tiled deck all round; brick walls, a band of windows; in at a south door, or from a locker wing on its west side; set for matches if asked.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3]], levels: [0, 1] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "door", "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,1:N": "open", "0,0,1:S": "wall", "0,0,1:E": "open", "0,0,1:W": "windows" }, glass: { "0,0,1:W": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" }, when: { entry: "south" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "windows" }, glass: { "0,0,1:W": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" }, when: { entry: "south" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "windows" }, glass: { "0,0,1:W": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" }, when: { entry: "south" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 3, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,1:N": "wall", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "windows" }, glass: { "0,0,1:W": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" }, when: { entry: "south" } },
      { kind: "tile", tile: "core.hall_tall", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "wall", "0,0,1:E": "windows", "0,0,1:W": "open" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" } },
      { kind: "tile", tile: "core.hall_tall", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "windows", "0,0,1:W": "open" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" } },
      { kind: "tile", tile: "core.hall_tall", x: 1, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "windows", "0,0,1:W": "open" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" } },
      { kind: "tile", tile: "core.hall_tall", x: 1, y: 3, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "wall", "0,0,1:S": "open", "0,0,1:E": "windows", "0,0,1:W": "open" }, glass: { "0,0,1:E": { role: "glass" } }, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" } },
      { kind: "block", name: "Deck", position: [-2.25, 0, 12], size: [2.5, 1.5, 31], material: "core.white_tiles" },
      { kind: "block", name: "Deck", position: [10.25, 0, 12], size: [2.5, 1.5, 31], material: "core.white_tiles" },
      { kind: "block", name: "Deck", position: [6.5, 0, -0.5], size: [5, 1.5, 6], material: "core.white_tiles" },
      { kind: "block", name: "Deck", position: [1.5, 0, 1], size: [5, 1.5, 3], material: "core.white_tiles" },
      { kind: "block", name: "Deck", position: [4, 0, 26], size: [10, 1.5, 3], material: "core.white_tiles" },
      { kind: "block", name: "Deck step", position: [2.5, 0, -2], size: [3, 0.25, 3], material: "core.white_tiles", when: { entry: "south" } },
      { kind: "block", name: "Deck step", position: [2.75, 0, -2], size: [2.5, 0.5, 3], material: "core.white_tiles", when: { entry: "south" } },
      { kind: "block", name: "Deck step", position: [3, 0, -2], size: [2, 0.75, 3], material: "core.white_tiles", when: { entry: "south" } },
      { kind: "block", name: "Deck step", position: [3.25, 0, -2], size: [1.5, 1, 3], material: "core.white_tiles", when: { entry: "south" } },
      { kind: "block", name: "Deck step", position: [3.5, 0, -2], size: [1, 1.25, 3], material: "core.white_tiles", when: { entry: "south" } },
      { kind: "block", name: "Deck step", position: [3.75, 0, -2], size: [0.5, 1.5, 3], material: "core.white_tiles", when: { entry: "south" } },
      { kind: "water", position: [4, 0, 13.5], size: [10, 1.4, 22], liquid: "water" },
      { kind: "ladder", name: "Pool ladder", position: [2, 0, 24.45], yaw: 3.141592653589793, height: 1.5, width: 0.9 },
      { kind: "prop", model: "kit.sport.pool_lanes", position: [4, 0, 13.5], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "light", position: [4, 6.6, 6], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 14 },
      { kind: "light", position: [4, 6.6, 21], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 14 },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "wall", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" }, when: { entry: "west" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" }, when: { entry: "west" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" }, when: { entry: "west" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 3, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "wall", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.pbr_pool_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_pool_tiles" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" }, when: { entry: "west" } },
      { kind: "block", name: "Deck", position: [1.5, 0, -2], size: [5, 1.5, 3], material: "core.white_tiles", when: { entry: "west" } },
      { kind: "block", name: "Deck", position: [-3.75, 0, 12], size: [0.5, 1.5, 31], material: "core.white_tiles", when: { entry: "west" } },
      { kind: "prop", model: "kit.sport.fittings", position: [1.5, 1.5, 24.85], yaw: 3.141593, scale: 1, variant: 6, unbreakable: true, when: { fit: "matches" } },
      { kind: "prop", model: "kit.sport.fittings", position: [6.5, 1.5, 24.85], yaw: 3.141593, scale: 1, variant: 6, unbreakable: true, when: { fit: "matches" } },
      { kind: "prop", model: "kit.sport.fittings", position: [7.75, 1.5, 2.3], yaw: -1.570796, scale: 1, variant: 8, unbreakable: true, when: { fit: "matches" } },
      { kind: "block", name: "Diving board (to stand on)", position: [7.75, 2.01, 2.3], size: [0.46, 0.1, 3.5], material: "core.paint_matte", tint: "#eef0ee", when: { fit: "matches" } },
      { kind: "prop", model: "kit.sport.fittings", position: [9.75, 1.5, 13.5], yaw: -1.570796, scale: 1, variant: 7, unbreakable: true, when: { fit: "matches" } },
      { kind: "prop", model: "kit.sign.clock_face", position: [4, 4.2, 27.48], yaw: 3.141593, scale: 0.4, variant: 1, unbreakable: true, when: { fit: "matches" } },
      { kind: "prop", model: "kit.board.pennants", position: [4, 2.55, 7.5], yaw: 0, scale: 1.5, variant: 0, unbreakable: true, when: { fit: "matches" } },
      { kind: "block", name: "Backstroke flags: pole", position: [-1.3, 1.5, 7.5], size: [0.08, 1.85, 0.08], material: "core.paint_gloss", tint: "#eef0ee", when: { fit: "matches" } },
      { kind: "block", name: "Backstroke flags: pole", position: [9.3, 1.5, 7.5], size: [0.08, 1.85, 0.08], material: "core.paint_gloss", tint: "#eef0ee", when: { fit: "matches" } },
      { kind: "prop", model: "kit.board.pennants", position: [4, 2.55, 19.5], yaw: 0, scale: 1.5, variant: 0, unbreakable: true, when: { fit: "matches" } },
      { kind: "block", name: "Backstroke flags: pole", position: [-1.3, 1.5, 19.5], size: [0.08, 1.85, 0.08], material: "core.paint_gloss", tint: "#eef0ee", when: { fit: "matches" } },
      { kind: "block", name: "Backstroke flags: pole", position: [9.3, 1.5, 19.5], size: [0.08, 1.85, 0.08], material: "core.paint_gloss", tint: "#eef0ee", when: { fit: "matches" } },
      { kind: "prop", model: "kit.seat.bench", position: [11.25, 1.5, 6], yaw: -1.570796, scale: 1, variant: 0, when: { fit: "matches" } },
      { kind: "prop", model: "kit.seat.bench", position: [11.25, 1.5, 21], yaw: -1.570796, scale: 1, variant: 0, when: { fit: "matches" } },
      { kind: "prop", model: "kit.sport.fittings", position: [10.9, 4.6, 4], yaw: -1.570796, scale: 1, variant: 9, unbreakable: true, when: { fit: "matches" } },
      { kind: "prop", model: "kit.sport.fittings", position: [10.9, 4.6, 12], yaw: -1.570796, scale: 1, variant: 9, unbreakable: true, when: { fit: "matches" } },
      { kind: "prop", model: "kit.sport.fittings", position: [10.9, 4.6, 20], yaw: -1.570796, scale: 1, variant: 9, unbreakable: true, when: { fit: "matches" } }
    ],
    options: [{ name: "entry", label: "Entry", choices: [{ value: "south", label: "South door", blurb: "In at a door in the south end onto a dry landing, up six tiled steps onto the deck (as first built)." }, { value: "west", label: "From a locker wing (west)", blurb: "The west wall left open on both storeys for a Pool Locker Wing (its wall, its door onto the deck, its gallery over the pool); the south end walled, the deck full width." }] }, { name: "fit", label: "Fittings", choices: [{ value: "plain", label: "Plain", blurb: "The pool, its lanes and the deck." }, { value: "matches", label: "Set for matches", blurb: "Starting blocks at the north end, backstroke flags across the lanes, a pace clock, a diving board, a lifeguard chair, deck benches and banners with our crest." }] }]
  },
  // design: St. John's step 7b (DeKoven's "Reception" on its court face: PLAN_2026-11-12.md 3.3). As the Classroom Entry Bay is to the Classroom Bay: the south half of an Admin Bay is a reception hall 8 m across under a Round arch (3.2 m) in the outer wall (the hall's walls the look's stone inside and out, as the Classroom Entry Bay's: the arch wears no facade), open to the corridor through a 6 m opening between two short piers with the corridor's walnut wainscot. Our own Crest Roundel (2.25 m) is in the corridor's floor facing the way in, the Crest Shield on the corridor's north wall opposite it; a Trophy Case stands against the hall's west partition, an Honours Board hangs on the east one, a Desk and an Office Chair stand east of the way through. The north office and its Offices option as the Admin Bay's. Turn it half round for a way in on the other side; an Admin Bay goes over it on the floor above.
  {
    id: "setpiece.admin_entry_bay",
    displayName: "Admin Entry Bay (Reception)",
    family: "campus",
    category: "Interiors",
    blurb: "An Admin Bay with a way in on its south side: a reception hall under a round stone arch where the south office would be, our crest in the floor, the crest shield, a trophy case, an honours board and a desk.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    options: [{ name: "offices", label: "Offices", choices: [{ value: "open", label: "Both open", blurb: "Both offices furnished, their doors standing open." }, { value: "shut", label: "North one shut", blurb: "The north office's door shut (nobody goes in; it costs one prop instead of four)." }] }, { name: "wayIn", label: "Way in", choices: [{ value: "arch", label: "Round arch", blurb: "A round stone arch 3.2 m wide in the outer wall, as first built." }, { value: "door", label: "Room doorway", blurb: "A 2 m oak doorway in the outer wall, its door standing open: a way in off an outside landing on an upper floor (the Gate Tower Front's)." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "arch_round", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { wayIn: "arch" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "windows_sash", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_plaster_white" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" } },
      { kind: "block", name: "Reception pier wainscot", position: [-3.5, 0, 2.65], size: [1, 1, 0.3], material: "core.pbr_walnut" },
      { kind: "block", name: "Reception pier", position: [-3.5, 1, 2.65], size: [1, 1.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Reception pier wainscot", position: [3.5, 0, 2.65], size: [1, 1, 0.3], material: "core.pbr_walnut" },
      { kind: "block", name: "Reception pier", position: [3.5, 1, 2.65], size: [1, 1.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wall (over the opening)", position: [0, 2.6, 2.65], size: [8, 0.9, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wainscot", position: [-1.35, 0, 5.35], size: [5.3, 1, 0.3], material: "core.pbr_walnut" },
      { kind: "block", name: "Corridor wall", position: [-1.35, 1, 5.35], size: [5.3, 1.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wainscot", position: [3.65, 0, 5.35], size: [0.7, 1, 0.3], material: "core.pbr_walnut" },
      { kind: "block", name: "Corridor wall", position: [3.65, 1, 5.35], size: [0.7, 1.6, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "Corridor wall (over the door)", position: [0, 2.6, 5.35], size: [8, 0.9, 0.3], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, -0.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [-3.97, 0, 8.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, -0.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "block", name: "End partition", position: [3.97, 0, 8.5], size: [0.06, 3.5, 6], material: "core.pbr_plaster_white" },
      { kind: "prop", model: "kit.door.oak_open", position: [2.3, 0, 6.18], yaw: 0, scale: 1, variant: 2, when: { offices: "open" } },
      { kind: "prop", model: "kit.table.desk", position: [-1.6, 0, 8.9], yaw: 3.141593, scale: 1, variant: 1, when: { offices: "open" } },
      { kind: "prop", model: "kit.seat.office", position: [-1.6, 0, 9.75], yaw: 3.141593, scale: 1, when: { offices: "open" } },
      { kind: "prop", model: "kit.bookcase.tall", position: [-3.65, 0, 9.6], yaw: 1.570796, scale: 1, variant: 1, when: { offices: "open" } },
      { kind: "light", position: [0, 3.3, 4], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9 },
      { kind: "prop", model: "kit.door.oak", position: [2.3, 0, 5.35], yaw: 0, scale: 1, variant: 2, when: { offices: "shut" } },
      { kind: "prop", model: "kit.sign.crest_floor", position: [0, 0, 4], yaw: 0, scale: 0.75, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.sign.crest_wall", position: [-1.6, 1, 5.17], yaw: 3.141593, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.cabinet.trophy", position: [-3.69, 0, -0.6], yaw: 1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.sign.honours", position: [3.89, 1, -0.6], yaw: -1.570796, scale: 1, unbreakable: true },
      { kind: "prop", model: "kit.table.desk", position: [2.2, 0, -1.3], yaw: 0, scale: 1, variant: 1 },
      { kind: "prop", model: "kit.seat.office", position: [2.2, 0, -2.15], yaw: 0, scale: 1 },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "door_room", "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_walnut" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "beams" }, when: { wayIn: "door" } },
      { kind: "prop", model: "kit.door.oak_open", position: [0, 0, -2.83], yaw: 0, scale: 1, variant: 2, when: { wayIn: "door" } }
    ]
  },
  // design: St. John's step 8b (Memorial Hall, the library, to the owner's direction: two storeys, alcoves on the ground floor as in one interior photo, rows upstairs under the open roof as in the other; docs/map-briefs/st_johns, OWNER_NOTES_2026-11-21). Ground storey: two Rooms open to each other and at both ends, fieldstone walls (the stone role), a ceiling of pale plaster (the upper floor's underside) with three dark beams across it; four Bookcase Presses standing out 3 m from the long walls, 4 m apart, each with its bench and reading ledge in the alcove west of it; a square Leaded Window in the middle alcove of each wall, its sill 1 m up; a Worn Rug and the Globe in the middle (4.5 m of floor either side of it); two Hanging Lanterns. Upper storey: two Rooms with no roof (ceiling Open), their walls hung with tiles as shingles (Clay Roof Tiles, tinted; a wall of one material shows it on both faces, so inside a pale plaster lining 2.35 m high stands against each, up to the windows' sills); the Ridge Roof Bay over them at the walls' top (its foot 1.8 m under it), two trusses a bay; four Double-sided Bookcases in two rows either side of a 4 m aisle with the Carpet Runner down it (2.3 m of floor between a row and its wall); two wide Leaded Windows a wall, tight under the eaves and close together; two lanterns hung from the trusses. Arch porch (the owner's exterior photo: the arch stands in the ground storey's own wall, the upper storey and its windows run on above it, the porch is a recess into the building): that wall's side is left open and built as blocks stepped behind the Parabolic Stone Arch's band (the opening 4.5 m wide at the ground, 3.15 m at the crown), the game's own crest on the crown; behind it Dark Wood Panels close a porch 6 m wide and 3 m deep with a 2 m doorway on into the library; that wall's two presses and its window are left out. Lights: two, and one in the porch. The roof collides as nothing: nobody reaches it, a grenade thrown high leaves through it.
  {
    id: "setpiece.library_bay_2",
    displayName: "Library Bay (two storeys)",
    family: "campus",
    category: "Interiors",
    blurb: "One 8 m bay of a two-storey library 16 m across: bookcase alcoves with benches below, rows of double-sided bookcases either side of a red runner upstairs under an open timber roof on arch-braced trusses.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 3] },
    mirror: "free",
    options: [{ name: "door", label: "Arch porch", choices: [{ value: "none", label: "None", blurb: "Alcoves along both walls." }, { value: "south", label: "South", blurb: "A big pale stone arch in the south wall and a panelled porch recessed 3 m into the hall behind it, its door on into the library; our crest on the arch's crown." }, { value: "north", label: "North", blurb: "The same in the north wall." }] }],
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 1, kind: "opening" },
      { side: "W", cell: [0, 1], level: 1, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { door: ["none", "north"] } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { door: ["none", "south"] } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_roof", tint: "#ecd6cb" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "open" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_roof", tint: "#ecd6cb" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "open" } },
      { kind: "prop", model: "kit.roof.ridge_bay", position: [0, 6.2, 4], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.window.leaded", position: [0, 1, -3.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { door: ["none", "north"] } },
      { kind: "prop", model: "kit.window.leaded", position: [0, 1, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { door: ["none", "south"] } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-1.75, 6.4, -3.75], yaw: 0, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.window.leaded_band", position: [1.75, 6.4, -3.75], yaw: 0, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.window.leaded_band", position: [-1.75, 6.4, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.window.leaded_band", position: [1.75, 6.4, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.bookcase.press", position: [-2.62, 0, -2], yaw: -1.570796, scale: 1, variant: 0, when: { door: ["none", "north"] } },
      { kind: "prop", model: "kit.bookcase.press", position: [1.38, 0, -2], yaw: -1.570796, scale: 1, variant: 0, when: { door: ["none", "north"] } },
      { kind: "prop", model: "kit.bookcase.press", position: [-1.38, 0, 10], yaw: 1.570796, scale: 1, variant: 0, when: { door: ["none", "south"] } },
      { kind: "prop", model: "kit.bookcase.press", position: [2.62, 0, 10], yaw: 1.570796, scale: 1, variant: 0, when: { door: ["none", "south"] } },
      { kind: "prop", model: "kit.library.rug", position: [0, 0, 4], yaw: 1.570796, scale: 1, variant: 0, solid: false },
      { kind: "prop", model: "kit.library.globe", position: [0, 0, 4], yaw: 0.4, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [-2, 2.1, 4], yaw: 0, scale: 1, variant: 0, solid: false },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [2, 2.1, 4], yaw: 0, scale: 1, variant: 0, solid: false },
      { kind: "light", position: [0, 3, 4], fixture: "none", color: "#ffdcae", intensity: 1.5, range: 13 },
      { kind: "prop", model: "kit.bookcase.double", position: [-2, 4, 0.4], yaw: 1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.bookcase.double", position: [2, 4, 0.4], yaw: 1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.bookcase.double", position: [-2, 4, 7.6], yaw: 1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.bookcase.double", position: [2, 4, 7.6], yaw: 1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.library.runner", position: [0, 4, 4], yaw: 1.570796, scale: 1, variant: 0, solid: false },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [-2, 8.5, 4], yaw: 0, scale: 1.8, variant: 0, solid: false },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [2, 8.5, 4], yaw: 0, scale: 1.8, variant: 0, solid: false },
      { kind: "light", position: [0, 7.4, 4], fixture: "none", color: "#ffdcae", intensity: 1.6, range: 16 },
      { kind: "block", name: "Wall lining", position: [0, 4, -3.47], size: [8, 2.35, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc" },
      { kind: "block", name: "Wall lining", position: [0, 4, 11.47], size: [8, 2.35, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc" },
      { kind: "block", name: "Ceiling beam", position: [-2.667, 3.2, 4], size: [0.3, 0.3, 15], material: "core.dark_wood" },
      { kind: "block", name: "Ceiling beam", position: [0, 3.2, 4], size: [0.3, 0.3, 15], material: "core.dark_wood" },
      { kind: "block", name: "Ceiling beam", position: [2.667, 3.2, 4], size: [0.3, 0.3, 15], material: "core.dark_wood" },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { door: "south" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall", position: [-3.4, 0, -3.75], size: [1.2, 4, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall", position: [3.4, 0, -3.75], size: [1.2, 4, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-2.529, 0, -3.75], size: [0.542, 1.28, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [2.529, 0, -3.75], size: [0.542, 1.28, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-2.271, 1.28, -3.75], size: [1.058, 0.98, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [2.271, 1.28, -3.75], size: [1.058, 0.98, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-2.002, 2.26, -3.75], size: [1.596, 0.75, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [2.002, 2.26, -3.75], size: [1.596, 0.75, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-1.641, 3.01, -3.75], size: [2.318, 0.57, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [1.641, 3.01, -3.75], size: [2.318, 0.57, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "block", name: "Arch wall (over the arch)", position: [0, 3.58, -3.75], size: [5.6, 0.42, 0.5], material: { role: "stone" }, when: { door: "south" } },
      { kind: "prop", model: "kit.wall.arch_parabola", position: [0, 0, -3.66], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { door: "south" } },
      { kind: "prop", model: "kit.sign.crest_wall", position: [0, 3.28, -4.025], yaw: 3.141593, scale: 0.45, variant: 0, solid: false, when: { door: "south" } },
      { kind: "block", name: "Porch side (panelled)", position: [-3.1, 0, -1.9], size: [0.2, 3.5, 3.2], material: "core.dark_wood", when: { door: "south" } },
      { kind: "block", name: "Porch side (panelled)", position: [3.1, 0, -1.9], size: [0.2, 3.5, 3.2], material: "core.dark_wood", when: { door: "south" } },
      { kind: "block", name: "Porch back (panelled)", position: [-2.1, 0, -0.4], size: [2.2, 3.5, 0.2], material: "core.dark_wood", when: { door: "south" } },
      { kind: "block", name: "Porch back (panelled)", position: [2.1, 0, -0.4], size: [2.2, 3.5, 0.2], material: "core.dark_wood", when: { door: "south" } },
      { kind: "block", name: "Porch back (over the door)", position: [0, 2.6, -0.4], size: [2, 0.9, 0.2], material: "core.dark_wood", when: { door: "south" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [0, 2.1, -2], yaw: 0, scale: 1, variant: 0, solid: false, when: { door: "south" } },
      { kind: "light", position: [0, 2.9, -2], fixture: "none", color: "#ffdcae", intensity: 1.2, range: 8, when: { door: "south" } },
      { kind: "block", name: "Arch wall", position: [-3.4, 0, 11.75], size: [1.2, 4, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall", position: [3.4, 0, 11.75], size: [1.2, 4, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-2.529, 0, 11.75], size: [0.542, 1.28, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [2.529, 0, 11.75], size: [0.542, 1.28, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-2.271, 1.28, 11.75], size: [1.058, 0.98, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [2.271, 1.28, 11.75], size: [1.058, 0.98, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-2.002, 2.26, 11.75], size: [1.596, 0.75, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [2.002, 2.26, 11.75], size: [1.596, 0.75, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-1.641, 3.01, 11.75], size: [2.318, 0.57, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [1.641, 3.01, 11.75], size: [2.318, 0.57, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "block", name: "Arch wall (over the arch)", position: [0, 3.58, 11.75], size: [5.6, 0.42, 0.5], material: { role: "stone" }, when: { door: "north" } },
      { kind: "prop", model: "kit.wall.arch_parabola", position: [0, 0, 11.66], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { door: "north" } },
      { kind: "prop", model: "kit.sign.crest_wall", position: [0, 3.28, 12.025], yaw: 0, scale: 0.45, variant: 0, solid: false, when: { door: "north" } },
      { kind: "block", name: "Porch side (panelled)", position: [-3.1, 0, 9.9], size: [0.2, 3.5, 3.2], material: "core.dark_wood", when: { door: "north" } },
      { kind: "block", name: "Porch side (panelled)", position: [3.1, 0, 9.9], size: [0.2, 3.5, 3.2], material: "core.dark_wood", when: { door: "north" } },
      { kind: "block", name: "Porch back (panelled)", position: [-2.1, 0, 8.4], size: [2.2, 3.5, 0.2], material: "core.dark_wood", when: { door: "north" } },
      { kind: "block", name: "Porch back (panelled)", position: [2.1, 0, 8.4], size: [2.2, 3.5, 0.2], material: "core.dark_wood", when: { door: "north" } },
      { kind: "block", name: "Porch back (over the door)", position: [0, 2.6, 8.4], size: [2, 0.9, 0.2], material: "core.dark_wood", when: { door: "north" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [0, 2.1, 10], yaw: 0, scale: 1, variant: 0, solid: false, when: { door: "north" } },
      { kind: "light", position: [0, 2.9, 10], fixture: "none", color: "#ffdcae", intensity: 1.2, range: 8, when: { door: "north" } }
    ]
  },
  // design: St. John's step 8b (the owner: two levels, spiral stairs to go up and down; docs/map-briefs/st_johns). The Library Bay (two storeys)'s west end: the Spiral Stair tile in the south cell, its shaft against the south wall and its doors north on both floors (its own sides left open: the outer walls there are four blocks, fieldstone below and shingles above, since a two-level tile's walls are one material), a Room north of it on each storey with walls north and west; the Ridge Roof Bay's end variant (its gable over the west wall). Ground: two Bookcase Presses on the north wall, square Leaded Windows north, west (two) and south (two, in the wall behind the stair's drum: they show outside only), a rug before the stair's door, a lantern. Upstairs: two Double-sided Bookcases along the north side, the runner, wide Leaded Windows in pairs north, south and west, two lanterns; the game's own crest (the Crest Shield) on the east truss's collar, facing the hall. Turns only (the stair is not its own mirror image). Two lights. Blocks 4.
  {
    id: "setpiece.library_end_bay_2",
    displayName: "Library End Bay (two storeys, spiral stair)",
    family: "campus",
    category: "Interiors",
    blurb: "The closed west end of a two-storey library: a spiral stair in a round stone drum in the south corner, alcoves along the north wall, bookcases and the runner upstairs under the open timber roof; our crest on a truss.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 3] },
    mirror: "none",
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" }
    ],
    options: [{ name: "plan", label: "Plan", choices: [{ value: "square", label: "Square corners", blurb: "A gable end, the spiral stair in its south cell, windows drawn on the walls (to look at)." }, { value: "rounded", label: "Rounded corners", blurb: "The end's corners rounded under a Rounded Hip End, the stair's drum in its south corner, taller bookcases; real windows of breakable glass, clear both ways (a shot breaks a pane and the window is open)." }] }],
    parts: [
      { kind: "tile", tile: "core.stair_spiral", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_walnut" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {}, when: { plan: "square" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "wall" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { plan: "square" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "wall" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_roof", tint: "#ecd6cb" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "open" }, when: { plan: "square" } },
      { kind: "block", name: "South wall", position: [0, 0, -3.75], size: [8, 4, 0.5], material: { role: "stone" }, when: { plan: "square" } },
      { kind: "block", name: "South wall (upper)", position: [0, 4, -3.75], size: [8, 4, 0.5], material: "core.pbr_roof", tint: "#ecd6cb", when: { plan: "square" } },
      { kind: "block", name: "West wall", position: [-3.75, 0, 0.25], size: [0.5, 4, 7.5], material: { role: "stone" }, when: { plan: "square" } },
      { kind: "block", name: "West wall (upper)", position: [-3.75, 4, 0.25], size: [0.5, 4, 7.5], material: "core.pbr_roof", tint: "#ecd6cb", when: { plan: "square" } },
      { kind: "prop", model: "kit.roof.ridge_bay", position: [0, 6.2, 4], yaw: 1.570796, scale: 1, variant: 1, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded", position: [0, 1, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded", position: [-3.75, 1, 8], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded", position: [-3.75, 1, 0], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded", position: [-2, 1, -3.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded", position: [2, 1, -3.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-1.75, 6.4, -3.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [1.75, 6.4, -3.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-1.75, 6.4, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [1.75, 6.4, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 6.4, -1.75], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 6.4, 1.75], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 6.4, 6.25], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 6.4, 9.75], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "square" } },
      { kind: "prop", model: "kit.bookcase.press", position: [-1.38, 0, 10], yaw: 1.570796, scale: 1, variant: 0, when: { plan: "square" } },
      { kind: "prop", model: "kit.bookcase.press", position: [2.62, 0, 10], yaw: 1.570796, scale: 1, variant: 0, when: { plan: "square" } },
      { kind: "prop", model: "kit.library.rug", position: [0, 0, 5.6], yaw: 1.570796, scale: 1, variant: 0, solid: false },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [0, 2.1, 5.2], yaw: 0, scale: 1, variant: 0, solid: false },
      { kind: "light", position: [0, 3, 5], fixture: "none", color: "#ffdcae", intensity: 1.5, range: 13 },
      { kind: "prop", model: "kit.bookcase.double", position: [-2, 4, 7.6], yaw: 1.570796, scale: 1, variant: 0, when: { plan: "square" } },
      { kind: "prop", model: "kit.bookcase.double", position: [2, 4, 7.6], yaw: 1.570796, scale: 1, variant: 0, when: { plan: "square" } },
      { kind: "prop", model: "kit.library.runner", position: [0, 4, 4], yaw: 1.570796, scale: 1, variant: 0, solid: false },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [-2, 8.5, 4], yaw: 0, scale: 1.8, variant: 0, solid: false, when: { plan: "square" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [2, 8.5, 4], yaw: 0, scale: 1.8, variant: 0, solid: false, when: { plan: "square" } },
      { kind: "light", position: [0, 7.4, 4], fixture: "none", color: "#ffdcae", intensity: 1.6, range: 16 },
      { kind: "prop", model: "kit.sign.crest_wall", position: [2.17, 10.54, 4], yaw: 1.570796, scale: 0.8, variant: 0, solid: false, when: { plan: "square" } },
      { kind: "block", name: "Ceiling beam", position: [-2.667, 3.2, 7.9], size: [0.3, 0.3, 7.2], material: "core.dark_wood", when: { plan: "square" } },
      { kind: "block", name: "Ceiling beam", position: [0, 3.2, 7.9], size: [0.3, 0.3, 7.2], material: "core.dark_wood", when: { plan: "square" } },
      { kind: "block", name: "Ceiling beam", position: [2.667, 3.2, 7.9], size: [0.3, 0.3, 7.2], material: "core.dark_wood", when: { plan: "square" } },
      { kind: "block", name: "Wall lining", position: [0, 4, 11.47], size: [8, 2.35, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "square" } },
      { kind: "block", name: "Wall lining", position: [-3.47, 4, 4.25], size: [0.06, 2.35, 15.5], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "square" } },
      { kind: "block", name: "Wall lining", position: [0.25, 4, -3.47], size: [7.5, 2.35, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "square" } },
      { kind: "tile", tile: "core.hall_end_round_stair", x: 0, y: 0, z: 0, rotation: 3, edges: {}, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {}, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [2, 1, 11.75], yaw: 0, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [2, 1.23, 11.75], size: [1.18, 1.11, 0.06], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [2, 5.7, 11.75], yaw: 0, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [2, 5.93, 11.75], size: [1.18, 1.11, 0.06], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [-3.75, 1, 3.2], yaw: -1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [-3.75, 1.23, 3.2], size: [0.06, 1.11, 1.18], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [-3.75, 1, 6.4], yaw: -1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [-3.75, 1.23, 6.4], size: [0.06, 1.11, 1.18], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 5.85, 5.75], yaw: -1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [-3.75, 5.97, 5.75], size: [0.06, 1.06, 2.76], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.roof.hip_round", position: [-0.35, 8, 4], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [1.9, 0, 8.6], yaw: -1.570796, scale: 1, variant: 1, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [1.9, 4, 8.6], yaw: -1.570796, scale: 1, variant: 0, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [-1.9, 0, 8.6], yaw: -1.570796, scale: 1, variant: 1, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [-1.9, 4, 8.6], yaw: -1.570796, scale: 1, variant: 0, when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [2, 4, 11.47], size: [4, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [-3.47, 4, 5.5], size: [0.06, 1.95, 5], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [-0.898, 4, 11.352], size: [1.836, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: 2.879794, when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [-2.454, 4, 10.454], size: [1.836, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: 2.356195, when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [-3.352, 4, 8.898], size: [1.836, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: 1.832596, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [2, 7.6, 4], yaw: 0, scale: 1.4, variant: 0, solid: false, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [-1.5, 7.6, 4], yaw: 0, scale: 1.4, variant: 0, solid: false, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [-0, 7.6, 8.6], yaw: 0, scale: 1.2, variant: 0, solid: false, when: { plan: "rounded" } },
      { kind: "block", name: "Ceiling beam", position: [-2.667, 3.2, 7.15], size: [0.3, 0.3, 5.7], material: "core.dark_wood", when: { plan: "rounded" } },
      { kind: "block", name: "Ceiling beam", position: [-0, 3.2, 7.85], size: [0.3, 0.3, 7.1], material: "core.dark_wood", when: { plan: "rounded" } },
      { kind: "block", name: "Ceiling beam", position: [2.667, 3.2, 7.15], size: [0.3, 0.3, 5.7], material: "core.dark_wood", when: { plan: "rounded" } }
    ]
  },
  // design: St. John's step 8b (the owner's photo of Memorial Hall: a many-sided two-storey body, fieldstone with pale-surrounded square windows and a pale band course below, dark red-brown shingles with a band of wide cream-framed windows above, under a tall steep faceted shingle roof with a flared eave and a small metal cap, a lower roof over the long body behind, a big pale arch in the ground storey's wall beside the faceted end; docs/map-briefs/st_johns). The octagon's whole square, 16 by 16 m: its south half is the Library Bay (two storeys) turned so the hall runs north-south (its parts, part for part; Arch porch: west or east), its north half the Faceted Hall End (spiral stair) tile. The Faceted Spire's hall variant stands on the walls' top centred on the octagon's centre (the middle of the square), cut away where the bay's Ridge Roof Bay runs in under it: inside, the two roofs are one space. A square Leaded Window in every face of the ground storey (two in the north face, one in each diagonal face and each side wall); two wide Leaded Windows in each of the three upper faces and one in each side wall, close under the eave. The stair's drum stands in the middle of the end: the hall's aisle and the runner upstairs lead to its door on both floors, a passage 4 m wide goes round it each side on the ground floor (a rug and a lantern in each), the upper floor is open to the spire. Turns only.
  {
    id: "setpiece.library_faceted_end",
    displayName: "Library Faceted End (spire, spiral stair)",
    family: "campus",
    category: "Interiors",
    blurb: "The many-sided end of a two-storey library under a tall faceted spire: fieldstone below, shingles above with a band of wide windows under the flared eave, a spiral stair in a stone drum in its middle; the hall's last bay with it.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 5] },
    mirror: "none",
    options: [{ name: "door", label: "Arch porch", choices: [{ value: "none", label: "None", blurb: "Alcoves along both walls of the bay." }, { value: "west", label: "West", blurb: "A big pale stone arch in the bay's west wall and a panelled porch recessed 3 m into the hall behind it, its door on into the library; our crest on the arch's crown." }, { value: "east", label: "East", blurb: "The same in the east wall." }] }, { name: "plan", label: "Plan", choices: [{ value: "faceted", label: "Faceted, spiral stair", blurb: "Half an octagon under the Faceted Spire, a spiral stair in its middle; windows drawn on the walls (to look at)." }, { value: "rounded", label: "Rounded corners", blurb: "The end's corners rounded under the Rounded Spire, no stair: more and taller bookcases instead; real windows of breakable glass, clear both ways (a shot breaks a pane and the window is open)." }] }, { name: "annex", label: "Annex door", choices: [{ value: "none", label: "None", blurb: "The end closed." }, { value: "north", label: "North", blurb: "With Rounded corners: a doorway 2 m wide in the end's middle, into a Gable Annex built against it (the annex is a piece of its own)." }] }, { name: "bench", label: "Window bench", choices: [{ value: "none", label: "None", blurb: "No bench." }, { value: "east", label: "East", blurb: "With Rounded corners: a dark oak bench up four steps of 0.25 m along the upper storey's east wall, under its windows: stand on it (1 m) to look and shoot out." }, { value: "west", label: "West", blurb: "The same along the west wall." }] }],
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 1, kind: "opening" },
      { side: "S", cell: [1, 0], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,0:S": "open", "0,0,0:N": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { door: ["none", "east"], plan: "faceted" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:N": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { door: ["none", "west"], plan: "faceted" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,0:S": "open", "0,0,0:N": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_roof", tint: "#ecd6cb" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "open" }, when: { plan: "faceted" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:N": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { material: "core.pbr_roof", tint: "#ecd6cb" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "open" }, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.roof.ridge_bay", position: [4, 6.2, 0], yaw: 3.141592, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.roof.ridge_bay", position: [4, 6.2, 0], yaw: 3.141592, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [-3.75, 1, 0], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { door: ["none", "east"], plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded", position: [11.75, 1, 0], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { door: ["none", "west"], plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 6.4, 1.75], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 6.4, -1.75], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [11.75, 6.4, 1.75], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [11.75, 6.4, -1.75], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.bookcase.press", position: [-2, 0, 2.62], yaw: 0, scale: 1, variant: 0, when: { door: ["none", "east"], plan: "faceted" } },
      { kind: "prop", model: "kit.bookcase.press", position: [-2, 0, -1.38], yaw: 0, scale: 1, variant: 0, when: { door: ["none", "east"], plan: "faceted" } },
      { kind: "prop", model: "kit.bookcase.press", position: [10, 0, 1.38], yaw: 3.141592, scale: 1, variant: 0, when: { door: ["none", "west"], plan: "faceted" } },
      { kind: "prop", model: "kit.bookcase.press", position: [10, 0, -2.62], yaw: 3.141592, scale: 1, variant: 0, when: { door: ["none", "west"], plan: "faceted" } },
      { kind: "prop", model: "kit.library.rug", position: [4, 0, 0], yaw: 3.141592, scale: 1, variant: 0, solid: false },
      { kind: "prop", model: "kit.library.globe", position: [4, 0, 0], yaw: 1.970796, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [4, 2.1, 2], yaw: 1.570796, scale: 1, variant: 0, solid: false },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [4, 2.1, -2], yaw: 1.570796, scale: 1, variant: 0, solid: false },
      { kind: "light", position: [4, 3, 0], fixture: "none", color: "#ffdcae", intensity: 1.5, range: 13 },
      { kind: "prop", model: "kit.bookcase.double", position: [0.4, 4, 2], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.bookcase.double", position: [0.4, 4, -2], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.bookcase.double", position: [7.6, 4, 2], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.bookcase.double", position: [7.6, 4, -2], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.library.runner", position: [4, 4, 0], yaw: 3.141592, scale: 1, variant: 0, solid: false },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [4, 8.5, 2], yaw: 1.570796, scale: 1.8, variant: 0, solid: false },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [4, 8.5, -2], yaw: 1.570796, scale: 1.8, variant: 0, solid: false },
      { kind: "light", position: [4, 7.4, 0], fixture: "none", color: "#ffdcae", intensity: 1.6, range: 16 },
      { kind: "block", name: "Wall lining", position: [-3.47, 4, 0], size: [0.06, 2.35, 8], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "faceted" } },
      { kind: "block", name: "Wall lining", position: [11.47, 4, 0], size: [0.06, 2.35, 8], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "faceted" } },
      { kind: "block", name: "Ceiling beam", position: [4, 3.2, 2.667], size: [15, 0.3, 0.3], material: "core.dark_wood" },
      { kind: "block", name: "Ceiling beam", position: [4, 3.2, 0], size: [15, 0.3, 0.3], material: "core.dark_wood" },
      { kind: "block", name: "Ceiling beam", position: [4, 3.2, -2.667], size: [15, 0.3, 0.3], material: "core.dark_wood" },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "open", "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:N": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { door: "west", plan: "faceted" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "open", "0,0,0:W": "open", "0,0,0:S": "open", "0,0,0:N": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "none", ceiling: "beams" }, when: { door: "east", plan: "faceted" } },
      { kind: "block", name: "Arch wall", position: [-3.75, 0, 3.4], size: [0.5, 4, 1.2], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall", position: [-3.75, 0, -3.4], size: [0.5, 4, 1.2], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-3.75, 0, 2.529], size: [0.5, 1.28, 0.542], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-3.75, 0, -2.529], size: [0.5, 1.28, 0.542], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-3.75, 1.28, 2.271], size: [0.5, 0.98, 1.058], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-3.75, 1.28, -2.271], size: [0.5, 0.98, 1.058], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-3.75, 2.26, 2.002], size: [0.5, 0.75, 1.596], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-3.75, 2.26, -2.002], size: [0.5, 0.75, 1.596], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-3.75, 3.01, 1.641], size: [0.5, 0.57, 2.318], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [-3.75, 3.01, -1.641], size: [0.5, 0.57, 2.318], material: { role: "stone" }, when: { door: "west" } },
      { kind: "block", name: "Arch wall (over the arch)", position: [-3.75, 3.58, 0], size: [0.5, 0.42, 5.6], material: { role: "stone" }, when: { door: "west" } },
      { kind: "prop", model: "kit.wall.arch_parabola", position: [-3.66, 0, 0], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { door: "west" } },
      { kind: "prop", model: "kit.sign.crest_wall", position: [-4.025, 3.28, 0], yaw: 4.712389, scale: 0.45, variant: 0, solid: false, when: { door: "west" } },
      { kind: "block", name: "Porch side (panelled)", position: [-1.9, 0, 3.1], size: [3.2, 3.5, 0.2], material: "core.dark_wood", when: { door: "west" } },
      { kind: "block", name: "Porch side (panelled)", position: [-1.9, 0, -3.1], size: [3.2, 3.5, 0.2], material: "core.dark_wood", when: { door: "west" } },
      { kind: "block", name: "Porch back (panelled)", position: [-0.4, 0, 2.1], size: [0.2, 3.5, 2.2], material: "core.dark_wood", when: { door: "west" } },
      { kind: "block", name: "Porch back (panelled)", position: [-0.4, 0, -2.1], size: [0.2, 3.5, 2.2], material: "core.dark_wood", when: { door: "west" } },
      { kind: "block", name: "Porch back (over the door)", position: [-0.4, 2.6, 0], size: [0.2, 0.9, 2], material: "core.dark_wood", when: { door: "west" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [-2, 2.1, 0], yaw: 1.570796, scale: 1, variant: 0, solid: false, when: { door: "west" } },
      { kind: "light", position: [-2, 2.9, 0], fixture: "none", color: "#ffdcae", intensity: 1.2, range: 8, when: { door: "west" } },
      { kind: "block", name: "Arch wall", position: [11.75, 0, 3.4], size: [0.5, 4, 1.2], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall", position: [11.75, 0, -3.4], size: [0.5, 4, 1.2], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [11.75, 0, 2.529], size: [0.5, 1.28, 0.542], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [11.75, 0, -2.529], size: [0.5, 1.28, 0.542], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [11.75, 1.28, 2.271], size: [0.5, 0.98, 1.058], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [11.75, 1.28, -2.271], size: [0.5, 0.98, 1.058], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [11.75, 2.26, 2.002], size: [0.5, 0.75, 1.596], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [11.75, 2.26, -2.002], size: [0.5, 0.75, 1.596], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [11.75, 3.01, 1.641], size: [0.5, 0.57, 2.318], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall (behind the arch)", position: [11.75, 3.01, -1.641], size: [0.5, 0.57, 2.318], material: { role: "stone" }, when: { door: "east" } },
      { kind: "block", name: "Arch wall (over the arch)", position: [11.75, 3.58, 0], size: [0.5, 0.42, 5.6], material: { role: "stone" }, when: { door: "east" } },
      { kind: "prop", model: "kit.wall.arch_parabola", position: [11.66, 0, 0], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { door: "east" } },
      { kind: "prop", model: "kit.sign.crest_wall", position: [12.025, 3.28, 0], yaw: 1.570796, scale: 0.45, variant: 0, solid: false, when: { door: "east" } },
      { kind: "block", name: "Porch side (panelled)", position: [9.9, 0, 3.1], size: [3.2, 3.5, 0.2], material: "core.dark_wood", when: { door: "east" } },
      { kind: "block", name: "Porch side (panelled)", position: [9.9, 0, -3.1], size: [3.2, 3.5, 0.2], material: "core.dark_wood", when: { door: "east" } },
      { kind: "block", name: "Porch back (panelled)", position: [8.4, 0, 2.1], size: [0.2, 3.5, 2.2], material: "core.dark_wood", when: { door: "east" } },
      { kind: "block", name: "Porch back (panelled)", position: [8.4, 0, -2.1], size: [0.2, 3.5, 2.2], material: "core.dark_wood", when: { door: "east" } },
      { kind: "block", name: "Porch back (over the door)", position: [8.4, 2.6, 0], size: [0.2, 0.9, 2], material: "core.dark_wood", when: { door: "east" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [10, 2.1, 0], yaw: 1.570796, scale: 1, variant: 0, solid: false, when: { door: "east" } },
      { kind: "light", position: [10, 2.9, 0], fixture: "none", color: "#ffdcae", intensity: 1.2, range: 8, when: { door: "east" } },
      { kind: "tile", tile: "core.hall_end_faceted_stair", x: 0, y: 1, z: 0, rotation: 0, edges: {}, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {}, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.roof.spire_faceted", position: [4, 8, 4], yaw: 0, scale: 1, variant: 1, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded", position: [3, 1, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded", position: [5.9, 1, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded", position: [-1.48, 1, 9.48], yaw: -0.785398, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded", position: [9.48, 1, 9.48], yaw: 0.785398, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded", position: [-3.75, 1, 5.66], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded", position: [11.75, 1, 5.66], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [2.4, 6.4, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [5.6, 6.4, 11.75], yaw: 0, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-2.611, 6.4, 8.349], yaw: -0.785398, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-0.349, 6.4, 10.611], yaw: -0.785398, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [8.349, 6.4, 10.611], yaw: 0.785398, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [10.611, 6.4, 8.349], yaw: 0.785398, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 6.4, 5.66], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [11.75, 6.4, 5.66], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true, when: { plan: "faceted" } },
      { kind: "block", name: "Wall lining", position: [-3.47, 4, 5.66], size: [0.06, 2.35, 3.4], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "faceted" } },
      { kind: "block", name: "Wall lining", position: [11.47, 4, 5.66], size: [0.06, 2.35, 3.4], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "faceted" } },
      { kind: "block", name: "Wall lining", position: [4, 4, 11.47], size: [6.2, 2.35, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "faceted" } },
      { kind: "block", name: "Wall lining", position: [-1.282, 4, 9.282], size: [6.4, 2.35, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: -0.785398, when: { plan: "faceted" } },
      { kind: "block", name: "Wall lining", position: [9.282, 4, 9.282], size: [6.4, 2.35, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: 0.785398, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.library.rug", position: [-1.2, 0, 6.1], yaw: 0, scale: 1, variant: 0, solid: false, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.library.rug", position: [9.2, 0, 6.1], yaw: 0, scale: 1, variant: 0, solid: false, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [-1.2, 2.1, 6.5], yaw: 0, scale: 1, variant: 0, solid: false, when: { plan: "faceted" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [9.2, 2.1, 6.5], yaw: 0, scale: 1, variant: 0, solid: false, when: { plan: "faceted" } },
      { kind: "light", position: [-1.2, 3, 6.5], fixture: "none", color: "#ffdcae", intensity: 1.3, range: 10, when: { plan: "faceted" } },
      { kind: "light", position: [9.2, 3, 6.5], fixture: "none", color: "#ffdcae", intensity: 1.3, range: 10, when: { plan: "faceted" } },
      { kind: "light", position: [4, 8.5, 5.5], fixture: "none", color: "#ffdcae", intensity: 1.6, range: 18, when: { plan: "faceted" } },
      { kind: "tile", tile: "core.hall_bay_2", x: 0, y: 0, z: 0, rotation: 0, edges: {}, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {}, when: { plan: "rounded", door: "none" } },
      { kind: "tile", tile: "core.hall_bay_2_porch", x: 0, y: 0, z: 0, rotation: 0, edges: {}, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {}, when: { plan: "rounded", door: "east" } },
      { kind: "tile", tile: "core.hall_bay_2_porch", x: 1, y: 0, z: 0, rotation: 2, edges: {}, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {}, when: { plan: "rounded", door: "west" } },
      { kind: "tile", tile: "core.hall_end_round", x: 0, y: 1, z: 0, rotation: 0, edges: {}, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {}, when: { plan: "rounded", annex: "none" } },
      { kind: "tile", tile: "core.hall_end_round_door", x: 0, y: 1, z: 0, rotation: 0, edges: {}, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { material: "core.pbr_roof", tint: "#ecd6cb" }, underside: { material: "core.pbr_plaster_white", tint: "#e4dcc8" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: {}, when: { plan: "rounded", annex: "north" } },
      { kind: "prop", model: "kit.window.leaded", position: [-3.75, 1, 0], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded", door: ["none", "east"] } },
      { kind: "block", name: "Window glass", position: [-3.75, 1.23, 0], size: [0.06, 1.11, 1.18], material: null, glass: "breakable", when: { plan: "rounded", door: ["none", "east"] } },
      { kind: "prop", model: "kit.window.leaded", position: [11.75, 1, 0], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded", door: ["none", "west"] } },
      { kind: "block", name: "Window glass", position: [11.75, 1.23, 0], size: [0.06, 1.11, 1.18], material: null, glass: "breakable", when: { plan: "rounded", door: ["none", "west"] } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 5.85, -1.75], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [-3.75, 5.97, -1.75], size: [0.06, 1.06, 2.76], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [-3.75, 5.85, 1.75], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [-3.75, 5.97, 1.75], size: [0.06, 1.06, 2.76], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [11.75, 5.85, -1.75], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [11.75, 5.97, -1.75], size: [0.06, 1.06, 2.76], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [11.75, 5.85, 1.75], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [11.75, 5.97, 1.75], size: [0.06, 1.06, 2.76], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [-3.75, 1, 6], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [-3.75, 1.23, 6], size: [0.06, 1.11, 1.18], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [-3.75, 5.7, 6], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [-3.75, 5.93, 6], size: [0.06, 1.11, 1.18], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [11.75, 1, 6], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [11.75, 1.23, 6], size: [0.06, 1.11, 1.18], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [11.75, 5.7, 6], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [11.75, 5.93, 6], size: [0.06, 1.11, 1.18], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [2, 1, 11.75], yaw: 0, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [2, 1.23, 11.75], size: [1.18, 1.11, 0.06], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded", position: [6, 1, 11.75], yaw: 0, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [6, 1.23, 11.75], size: [1.18, 1.11, 0.06], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [2.25, 5.85, 11.75], yaw: 0, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [2.25, 5.97, 11.75], size: [2.76, 1.06, 0.06], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.window.leaded_band", position: [5.75, 5.85, 11.75], yaw: 0, scale: 1, variant: 2, unbreakable: true, when: { plan: "rounded" } },
      { kind: "block", name: "Window glass", position: [5.75, 5.97, 11.75], size: [2.76, 1.06, 0.06], material: null, glass: "breakable", when: { plan: "rounded" } },
      { kind: "prop", model: "kit.roof.spire_round", position: [4, 8, 4], yaw: 0, scale: 1, variant: 1, unbreakable: true, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.press_tall", position: [-2, 0, 2.62], yaw: 0, scale: 1, variant: 0, when: { plan: "rounded", door: ["none", "east"] } },
      { kind: "prop", model: "kit.bookcase.press_tall", position: [-2, 0, -1.38], yaw: 0, scale: 1, variant: 0, when: { plan: "rounded", door: ["none", "east"] } },
      { kind: "prop", model: "kit.bookcase.press_tall", position: [10, 0, 1.38], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "rounded", door: ["none", "west"] } },
      { kind: "prop", model: "kit.bookcase.press_tall", position: [10, 0, -2.62], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "rounded", door: ["none", "west"] } },
      { kind: "prop", model: "kit.bookcase.press_tall", position: [4, 0, 10], yaw: 1.570796, scale: 1, variant: 1, when: { plan: "rounded", annex: "none" } },
      { kind: "prop", model: "kit.library.rug", position: [4, 0, 10.2], yaw: 1.570796, scale: 0.8, variant: 1, solid: false, when: { plan: "rounded", annex: "north" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [0.6, 0, 6], yaw: 0, scale: 1, variant: 1, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [7.4, 0, 6], yaw: 0, scale: 1, variant: 1, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [0.8, 4, -2.6], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [0.8, 4, 0], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [0.8, 4, 2.6], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [0.8, 4, 5.4], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [7.2, 4, 5.4], yaw: 3.141592, scale: 1, variant: 0, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.bookcase.double_tall", position: [4, 4, 9.6], yaw: 0, scale: 1, variant: 1, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.library.rug", position: [4, 0, 7.6], yaw: 3.141592, scale: 1, variant: 0, solid: false, when: { plan: "rounded" } },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [4, 2.1, 7.6], yaw: 1.570796, scale: 1, variant: 0, solid: false, when: { plan: "rounded" } },
      { kind: "light", position: [4, 3, 7.6], fixture: "none", color: "#ffdcae", intensity: 1.4, range: 12, when: { plan: "rounded" } },
      { kind: "light", position: [4, 8.5, 8], fixture: "none", color: "#ffdcae", intensity: 1.6, range: 18, when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [-3.47, 4, 0], size: [0.06, 1.95, 8], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [11.47, 4, 0], size: [0.06, 1.95, 8], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [-3.47, 4, 6], size: [0.06, 1.95, 4], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [11.47, 4, 6], size: [0.06, 1.95, 4], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [4, 4, 11.47], size: [8, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [-0.898, 4, 11.352], size: [1.836, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: 2.879794, when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [-2.454, 4, 10.454], size: [1.836, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: 2.356195, when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [-3.352, 4, 8.898], size: [1.836, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: 1.832596, when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [11.352, 4, 8.898], size: [1.836, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: -1.832596, when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [10.454, 4, 10.454], size: [1.836, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: -2.356194, when: { plan: "rounded" } },
      { kind: "block", name: "Wall lining", position: [8.898, 4, 11.352], size: [1.836, 1.95, 0.06], material: "core.pbr_plaster_white", tint: "#e6dfcc", yaw: -2.879793, when: { plan: "rounded" } },
      { kind: "block", name: "Window bench (seat)", position: [10.9, 4, 0], size: [1.2, 1, 7.8], material: "core.dark_wood", when: { plan: "rounded", bench: "east" } },
      { kind: "block", name: "Window bench (step)", position: [10.05, 4, 0], size: [0.5, 0.75, 7.8], material: "core.dark_wood", when: { plan: "rounded", bench: "east" } },
      { kind: "block", name: "Window bench (step)", position: [9.55, 4, 0], size: [0.5, 0.5, 7.8], material: "core.dark_wood", when: { plan: "rounded", bench: "east" } },
      { kind: "block", name: "Window bench (step)", position: [9.05, 4, 0], size: [0.5, 0.25, 7.8], material: "core.dark_wood", when: { plan: "rounded", bench: "east" } },
      { kind: "block", name: "Window bench (seat)", position: [-2.9, 4, 0], size: [1.2, 1, 7.8], material: "core.dark_wood", when: { plan: "rounded", bench: "west" } },
      { kind: "block", name: "Window bench (step)", position: [-2.05, 4, 0], size: [0.5, 0.75, 7.8], material: "core.dark_wood", when: { plan: "rounded", bench: "west" } },
      { kind: "block", name: "Window bench (step)", position: [-1.55, 4, 0], size: [0.5, 0.5, 7.8], material: "core.dark_wood", when: { plan: "rounded", bench: "west" } },
      { kind: "block", name: "Window bench (step)", position: [-1.05, 4, 0], size: [0.5, 0.25, 7.8], material: "core.dark_wood", when: { plan: "rounded", bench: "west" } }
    ]
  },
  // design: St. John's step 8b (the owner's photo: on the right of the library's faceted end a small wing about 5 m wide in pale stucco with a little half-timber in its gable, its steep roof with a swept, kicked-out eave tucked in under the main roof's eave; a red door up a few concrete steps with a black handrail; a tall narrow window on its side; docs/map-briefs/st_johns). Blocks, no tile (it is narrower than a cell): a concrete base 0.6 m high, plaster walls 0.3 m thick and 3.2 m high round a room 4.4 by 5.4 m, a 2 m doorway in the north wall with an open red Painted Door, three concrete steps of 0.15 m and a black handrail (two posts and a sloped rail) before it. The Swept Gable Roof on the walls' top: its ridge 7.3 m up (under an 8 m eave), its half-timbered gable north; its south end is open (it goes against the taller building's wall). It stands in the cell's west and south part (x -3 to 2, z -4 to 2), against the cell's south side. A tall narrow window in its east wall (two small Leaded Windows, one over the other), a rug and a Bookcase inside, a lantern and a light. Blocks 13, props 6, lights 1.
  {
    id: "setpiece.gable_wing",
    displayName: "Small Stucco Wing (steps)",
    family: "campus",
    category: "Interiors",
    blurb: "A small wing in pale stucco, 5 by 6 m, under a steep roof with swept eaves that tucks in under a taller building's eave: a half-timbered gable north with a red door up three concrete steps and a black handrail.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "block", name: "Base", position: [-0.5, 0, -1], size: [5, 0.6, 6], material: "core.pbr_concrete" },
      { kind: "block", name: "Side wall", position: [-2.85, 0.6, -1], size: [0.3, 3.2, 6], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Side wall", position: [1.85, 0.6, -1], size: [0.3, 3.2, 6], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Back wall", position: [-0.5, 0.6, -3.85], size: [4.4, 3.2, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Front wall", position: [-2.1, 0.6, 1.85], size: [1.2, 3.2, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Front wall", position: [1.1, 0.6, 1.85], size: [1.2, 3.2, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Front wall (over the door)", position: [-0.5, 3.2, 1.85], size: [2, 0.6, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Step", position: [-0.5, 0, 2.15], size: [2.4, 0.45, 0.3], material: "core.pbr_concrete" },
      { kind: "block", name: "Step", position: [-0.5, 0, 2.45], size: [2.4, 0.3, 0.3], material: "core.pbr_concrete" },
      { kind: "block", name: "Step", position: [-0.5, 0, 2.75], size: [2.4, 0.15, 0.3], material: "core.pbr_concrete" },
      { kind: "block", name: "Handrail post", position: [0.65, 0.45, 2.1], size: [0.1, 1.05, 0.1], material: "core.pbr_steel", tint: "#1c1c1e" },
      { kind: "block", name: "Handrail post", position: [0.65, 0, 2.85], size: [0.1, 1.05, 0.1], material: "core.pbr_steel", tint: "#1c1c1e" },
      { kind: "block", name: "Handrail", position: [0.65, 1.2, 2.475], size: [0.1, 0.1, 0.9], material: "core.pbr_steel", tint: "#1c1c1e", pitch: -0.5 },
      { kind: "prop", model: "kit.roof.gable_swept", position: [-0.5, 3.8, -1], yaw: 0, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.door.painted_open", position: [-0.5, 0.6, 1.02], yaw: 3.141593, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.window.leaded", position: [1.85, 1.35, -1], yaw: 1.570796, scale: 0.55, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.window.leaded", position: [1.85, 2.17, -1], yaw: 1.570796, scale: 0.55, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.library.rug", position: [-0.5, 0.6, -1.4], yaw: 0, scale: 0.8, variant: 1, solid: false },
      { kind: "prop", model: "kit.bookcase.tall", position: [-2.35, 0.6, -2.6], yaw: 1.570796, scale: 1, variant: 1 },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [-0.5, 4.4, -1], yaw: 0, scale: 1.4, variant: 0, solid: false },
      { kind: "light", position: [-0.5, 3.2, -1], fixture: "none", color: "#ffdcae", intensity: 1.3, range: 9 }
    ]
  },
  // design: St. John's Memorial Hall pass (owner, 2026-11-23: the library's small gabled annex moved over so it is part of the hall: you can go in, and it opens into the library). The Small Stucco Wing's walls, gable roof, red door, steps, handrail, windows and furniture, centred on the line between two cells (x 1.5 to 6.5 from the anchor cell's middle, z -4 to 2) so it meets the middle of a hall end 16 m across; its back wall open in a doorway 2 m wide and 2.4 m high at ground level, the 0.6 m base stopping 1.5 m short of it with two steps of 0.2 m (0.5 m treads) down inside to a sill at the ground. Put it against a Rounded Hall End (doorway) (the Library Faceted End's Annex door option): the two doorways line up. Blocks and props, no tile.
  {
    id: "setpiece.gable_annex",
    displayName: "Gable Annex (into the building behind)",
    family: "campus",
    category: "Interiors",
    blurb: "The Small Stucco Wing on a building's side, centred on two cells: in at its red door up three steps, down two inside and through a doorway in its back into the building behind (a hall with a doorway there).",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [1, 0]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "door" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "block", name: "Base", position: [4, 0, -0.25], size: [5, 0.6, 4.5], material: "core.pbr_concrete" },
      { kind: "block", name: "Step down", position: [4, 0, -2.75], size: [4.4, 0.4, 0.5], material: "core.pbr_concrete" },
      { kind: "block", name: "Step down", position: [4, 0, -3.25], size: [4.4, 0.2, 0.5], material: "core.pbr_concrete" },
      { kind: "block", name: "Floor at the doorway", position: [4, -0.1, -3.75], size: [5, 0.12, 0.5], material: "core.pbr_concrete" },
      { kind: "block", name: "Back wall", position: [2.25, 0, -3.85], size: [1.2, 3.8, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Back wall", position: [5.75, 0, -3.85], size: [1.2, 3.8, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Back wall (over the doorway)", position: [4, 2.4, -3.85], size: [2.3, 1.4, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Side wall", position: [1.65, 0, -1], size: [0.3, 3.8, 6], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Side wall", position: [6.35, 0, -1], size: [0.3, 3.8, 6], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Front wall", position: [2.4, 0.6, 1.85], size: [1.2, 3.2, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Front wall", position: [5.6, 0.6, 1.85], size: [1.2, 3.2, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Front wall (over the door)", position: [4, 3.2, 1.85], size: [2, 0.6, 0.3], material: "core.pbr_plaster_white", tint: "#c2c0b6" },
      { kind: "block", name: "Step", position: [4, 0, 2.15], size: [2.4, 0.45, 0.3], material: "core.pbr_concrete" },
      { kind: "block", name: "Step", position: [4, 0, 2.45], size: [2.4, 0.3, 0.3], material: "core.pbr_concrete" },
      { kind: "block", name: "Step", position: [4, 0, 2.75], size: [2.4, 0.15, 0.3], material: "core.pbr_concrete" },
      { kind: "block", name: "Handrail post", position: [5.15, 0.45, 2.1], size: [0.1, 1.05, 0.1], material: "core.pbr_steel", tint: "#1c1c1e" },
      { kind: "block", name: "Handrail post", position: [5.15, 0, 2.85], size: [0.1, 1.05, 0.1], material: "core.pbr_steel", tint: "#1c1c1e" },
      { kind: "block", name: "Handrail", position: [5.15, 1.2, 2.475], size: [0.1, 0.1, 0.9], material: "core.pbr_steel", tint: "#1c1c1e", pitch: -0.5 },
      { kind: "prop", model: "kit.roof.gable_swept", position: [4, 3.8, -1], yaw: 0, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.door.painted_open", position: [4, 0.6, 1.02], yaw: 3.141593, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.window.leaded", position: [6.35, 1.35, -1], yaw: 1.570796, scale: 0.55, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.window.leaded", position: [6.35, 2.17, -1], yaw: 1.570796, scale: 0.55, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.library.rug", position: [4, 0.6, -1.4], yaw: 0, scale: 0.8, variant: 1, solid: false },
      { kind: "prop", model: "kit.bookcase.tall", position: [2.15, 0.6, -2], yaw: 1.570796, scale: 1, variant: 1 },
      { kind: "prop", model: "kit.lamp.lantern_hanging", position: [4, 4.4, -1], yaw: 0, scale: 1.4, variant: 0, solid: false },
      { kind: "light", position: [4, 3.2, -1], fixture: "none", color: "#ffdcae", intensity: 1.3, range: 9 }
    ]
  },
  // design: St. Jasper's step 14 (the owner's photo 15, the court end seen from the court, and photo 12, the front outside; OWNER_NOTES_2026-11-21 "The gym's entrance end"; the lead's review of the first pictures). Three Tall Halls (24 m), their east and west sides left open for blocks. From the court a brick end wall one storey (3 m) high: a Doorway-sized opening into the washroom at its south end (photo 15's single door at the left), a wide opening in its middle into a short hallway (4.9 m, brick walls, lit) straight to the front doors, a doorway into the weight room at its north end; four banners with our crest hung along its top (Gym and Pool Fittings, Banner (front)). Off the hallway: the weight room north (right, leaving the court: a power rack, a bench press, dumbbells, ROTC-style bars) and the office south (a desk, a chair, a bookcase); the washroom two toilets in stalls and a sink. Over all of it, open to the court behind a steel rail (posts every 2 m, a mid rail: shot through), the mezzanine at 3 m (oak, blocks) with wrestling mats, folded mats and storage, lit by the front's window walls, up eleven oak steps along the weight room's front wall, behind a brick wall, onto the floor over the hallway (a rail along the stair's opening). The front (blocks, in the footprint): pale stone (Marble, the palest stone in the library: the scanned limestone read dark brown in the front's shade, west, away from the sun) at the ends, round the entrance and in bands under, between and over the glass; big dark-framed window walls upstairs and big windows below; the entrance a tall round arch lined in red brick with the doors and side lights set back in it, a red brick panel beside it. At the south-west corner a round stone tower 5 m across (sixteen sides: eight turned slabs) flush with the front and the side, a storey over the eaves, under the Conical Turret Roof's louvred grey dome at 1.47. Over it the Vault Bay's arched end in colour (a lunette in red and purple strips, a dark fascia on the curve). Lights: every room, or Main ones only (the vault's alone). Place it at a row of Gym Bays' west end, as the Gym Entrance.
  {
    id: "setpiece.gym_front",
    displayName: "Gym Front",
    family: "campus",
    category: "Sports",
    blurb: "A gym's front end, 24 m across: a lit hallway from the court to the front doors, a weight room, an office and a washroom; a mezzanine over them behind a rail; a limestone front with an arched entrance and a round corner tower.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2]], levels: [0, 4] },
    mirror: "free",
    options: [{ name: "lights", label: "Lights", choices: [{ value: "full", label: "Every room", blurb: "A light in every room." }, { value: "few", label: "Main ones only", blurb: "Only the main light (for a map near its light budget)." }] }],
    ports: [
      { side: "W", cell: [0, 1], level: 0, kind: "door" },
      { side: "E", cell: [0, 0], level: 0, kind: "door" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 2], level: 0, kind: "door" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "E", cell: [0, 2], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" } },
      { kind: "tile", tile: "core.hall_tall", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "windows", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:N": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_brick_old" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "open" } },
      { kind: "prop", model: "kit.roof.vault_bay", position: [0, 6.4, 8], yaw: 1.570796, scale: 1, variant: 4, unbreakable: true },
      { kind: "light", position: [0, 6, 8], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 12 },
      { kind: "block", name: "Corner tower", position: [-1.5, 0, -1.5], size: [0.9942, 11.6, 4.998], material: "core.marble" },
      { kind: "block", name: "Corner tower", position: [-1.5, 0, -1.5], size: [0.9942, 11.6, 4.998], yaw: 0.392699, material: "core.marble" },
      { kind: "block", name: "Corner tower", position: [-1.5, 0, -1.5], size: [0.9942, 11.6, 4.998], yaw: 0.785398, material: "core.marble" },
      { kind: "block", name: "Corner tower", position: [-1.5, 0, -1.5], size: [0.9942, 11.6, 4.998], yaw: 1.178097, material: "core.marble" },
      { kind: "block", name: "Corner tower", position: [-1.5, 0, -1.5], size: [0.9942, 11.6, 4.998], yaw: 1.570796, material: "core.marble" },
      { kind: "block", name: "Corner tower", position: [-1.5, 0, -1.5], size: [0.9942, 11.6, 4.998], yaw: 1.963495, material: "core.marble" },
      { kind: "block", name: "Corner tower", position: [-1.5, 0, -1.5], size: [0.9942, 11.6, 4.998], yaw: 2.356194, material: "core.marble" },
      { kind: "block", name: "Corner tower", position: [-1.5, 0, -1.5], size: [0.9942, 11.6, 4.998], yaw: 2.748894, material: "core.marble" },
      { kind: "prop", model: "kit.roof.cone", position: [-1.5, 11.6, -1.5], yaw: 0, scale: 1.47, variant: 2, unbreakable: true },
      { kind: "block", name: "South wall", position: [1.75, 0, -3.8], size: [4.5, 8, 0.4], material: "core.pbr_brick_old" },
      { kind: "block", name: "Front: limestone pier", position: [-3.8, 0, 0.55], size: [0.4, 8, 2.1], material: "core.marble" },
      { kind: "block", name: "Front: limestone base", position: [-3.8, 0, 3.3], size: [0.4, 0.6, 3.4], material: "core.marble" },
      { kind: "block", name: "Front: limestone", position: [-3.8, 0.6, 1.75], size: [0.4, 1.8, 0.3], material: "core.marble" },
      { kind: "block", name: "Front: limestone", position: [-3.8, 0.6, 4.85], size: [0.4, 1.8, 0.3], material: "core.marble" },
      { kind: "block", name: "Front: limestone band", position: [-3.8, 2.4, 3.3], size: [0.4, 1.2, 3.4], material: "core.marble" },
      { kind: "block", name: "Front: limestone band", position: [-3.8, 7.6, 3.3], size: [0.4, 0.4, 3.4], material: "core.marble" },
      { kind: "block", name: "Front: glazing", position: [-3.8, 0.6, 3.3], size: [0.05, 1.8, 2.8], material: null, glass: "breakable" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 0.6, 3.3], size: [0.12, 1.8, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: frame", position: [-3.94, 0.6, 3.3], size: [0.12, 0.1, 2.8], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: frame", position: [-3.94, 2.3, 3.3], size: [0.12, 0.1, 2.8], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: glazing", position: [-3.8, 3.6, 3.3], size: [0.05, 4, 3.4], material: null, glass: "breakable" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 3.6, 2.7333], size: [0.12, 4, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 3.6, 3.8667], size: [0.12, 4, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: frame", position: [-3.94, 3.6, 3.3], size: [0.12, 0.1, 3.4], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: frame", position: [-3.94, 7.5, 3.3], size: [0.12, 0.1, 3.4], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Entrance: limestone pier", position: [-3.8, 0, 5.65], size: [0.4, 8, 1.3], material: "core.marble" },
      { kind: "block", name: "Entrance: limestone pier", position: [-3.8, 0, 10.35], size: [0.4, 8, 1.3], material: "core.marble" },
      { kind: "block", name: "Entrance: limestone over the arch", position: [-3.8, 6.6, 8], size: [0.4, 1.4, 3.4], material: "core.marble" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 4.95, 6.375], size: [0.4, 1.65, 0.15], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 4.95, 9.625], size: [0.4, 1.65, 0.15], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 5.43, 6.525], size: [0.4, 1.17, 0.15], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 5.43, 9.475], size: [0.4, 1.17, 0.15], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 5.68, 6.7], size: [0.4, 0.92, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 5.68, 9.3], size: [0.4, 0.92, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 5.89, 6.9], size: [0.4, 0.71, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 5.89, 9.1], size: [0.4, 0.71, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 6.04, 7.1], size: [0.4, 0.56, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 6.04, 8.9], size: [0.4, 0.56, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 6.15, 7.3], size: [0.4, 0.45, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 6.15, 8.7], size: [0.4, 0.45, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 6.22, 7.5], size: [0.4, 0.38, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 6.22, 8.5], size: [0.4, 0.38, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 6.27, 7.7], size: [0.4, 0.33, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 6.27, 8.3], size: [0.4, 0.33, 0.2], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: arch, red brick", position: [-3.8, 6.3, 8], size: [0.4, 0.3, 0.4], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: recess wall over the doors", position: [-3.45, 2.6, 8], size: [0.3, 4, 3.4], material: "core.pbr_brick_red" },
      { kind: "block", name: "Entrance: side light", position: [-3.45, 0, 6.65], size: [0.05, 2.6, 0.7], material: null, glass: "breakable" },
      { kind: "block", name: "Entrance: side light", position: [-3.45, 0, 9.35], size: [0.05, 2.6, 0.7], material: null, glass: "breakable" },
      { kind: "block", name: "Front: red brick panel", position: [-3.8, 0, 11.8], size: [0.4, 8, 1.6], material: "core.pbr_brick_red" },
      { kind: "block", name: "Front: limestone base", position: [-3.8, 0, 16], size: [0.4, 0.6, 6.8], material: "core.marble" },
      { kind: "block", name: "Front: limestone", position: [-3.8, 0.6, 12.75], size: [0.4, 1.8, 0.3], material: "core.marble" },
      { kind: "block", name: "Front: limestone", position: [-3.8, 0.6, 19.25], size: [0.4, 1.8, 0.3], material: "core.marble" },
      { kind: "block", name: "Front: limestone band", position: [-3.8, 2.4, 16], size: [0.4, 1.2, 6.8], material: "core.marble" },
      { kind: "block", name: "Front: limestone band", position: [-3.8, 7.6, 16], size: [0.4, 0.4, 6.8], material: "core.marble" },
      { kind: "block", name: "Front: glazing", position: [-3.8, 0.6, 16], size: [0.05, 1.8, 6.2], material: null, glass: "breakable" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 0.6, 14.45], size: [0.12, 1.8, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 0.6, 16], size: [0.12, 1.8, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 0.6, 17.55], size: [0.12, 1.8, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: frame", position: [-3.94, 0.6, 16], size: [0.12, 0.1, 6.2], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: frame", position: [-3.94, 2.3, 16], size: [0.12, 0.1, 6.2], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: glazing", position: [-3.8, 3.6, 16], size: [0.05, 4, 6.8], material: null, glass: "breakable" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 3.6, 13.7333], size: [0.12, 4, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 3.6, 14.8667], size: [0.12, 4, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 3.6, 16], size: [0.12, 4, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 3.6, 17.1333], size: [0.12, 4, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: mullion", position: [-3.94, 3.6, 18.2667], size: [0.12, 4, 0.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: frame", position: [-3.94, 3.6, 16], size: [0.12, 0.1, 6.8], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: frame", position: [-3.94, 7.5, 16], size: [0.12, 0.1, 6.8], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Front: limestone pier", position: [-3.8, 0, 19.7], size: [0.4, 8, 0.6], material: "core.marble" },
      { kind: "block", name: "Court end wall", position: [3.7, 0, -2.55], size: [0.3, 3, 2.1], material: "core.pbr_brick_old" },
      { kind: "block", name: "Court end wall", position: [3.7, 0, 3.5], size: [0.3, 3, 4], material: "core.pbr_brick_old" },
      { kind: "block", name: "Court end wall", position: [3.7, 0, 12.5], size: [0.3, 3, 4], material: "core.pbr_brick_old" },
      { kind: "block", name: "Court end wall", position: [3.7, 0, 18.5], size: [0.3, 3, 2], material: "core.pbr_brick_old" },
      { kind: "block", name: "Court end wall over the doorway", position: [3.7, 2.4, 0], size: [0.3, 0.6, 3], material: "core.pbr_brick_old" },
      { kind: "block", name: "Court end wall over the doorway", position: [3.7, 2.6, 8], size: [0.3, 0.4, 5], material: "core.pbr_brick_old" },
      { kind: "block", name: "Court end wall over the doorway", position: [3.7, 2.4, 16], size: [0.3, 0.6, 3], material: "core.pbr_brick_old" },
      { kind: "prop", model: "kit.sport.fittings", position: [3.4, 0.52, -1.98], yaw: 1.570796, scale: 1, variant: 11, unbreakable: true },
      { kind: "prop", model: "kit.sport.fittings", position: [3.4, 0.52, 3.5], yaw: 1.570796, scale: 1, variant: 11, unbreakable: true },
      { kind: "prop", model: "kit.sport.fittings", position: [3.4, 0.52, 12.5], yaw: 1.570796, scale: 1, variant: 11, unbreakable: true },
      { kind: "prop", model: "kit.sport.fittings", position: [3.4, 0.52, 17.98], yaw: 1.570796, scale: 1, variant: 11, unbreakable: true },
      { kind: "block", name: "Mezzanine rail", position: [3.96, 3.95, 7.95], size: [0.08, 0.1, 23.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail", position: [3.96, 3.45, 7.95], size: [0.06, 0.1, 23.1], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, -3.5], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, -1.409], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 0.682], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 2.773], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 4.864], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 6.955], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 9.045], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 11.136], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 13.227], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 15.318], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 17.409], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine rail post", position: [3.96, 3, 19.5], size: [0.08, 0.95, 0.06], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Mezzanine floor", position: [0.2, 2.75, 0.2], size: [7.6, 0.25, 7.6], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine floor", position: [0.2, 2.75, 5.15], size: [7.6, 0.25, 2.3], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine floor", position: [0.35, 2.75, 8], size: [7.3, 0.25, 3.4], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine floor", position: [0.2, 2.75, 10.175], size: [7.6, 0.25, 0.95], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine floor", position: [1.35, 2.75, 15.075], size: [5.3, 0.25, 8.85], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine floor: the stair head", position: [-2.45, 2.75, 11.7], size: [2.3, 0.25, 2.1], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine rail over the stair", position: [-1.25, 3, 16.125], size: [0.1, 1.05, 6.75], material: "core.pbr_steel", tint: "#2a2c30" },
      { kind: "block", name: "Hallway wall", position: [-3.2, 0, 5.45], size: [0.8, 2.75, 0.2], material: "core.pbr_brick_old" },
      { kind: "block", name: "Hallway wall", position: [1.375, 0, 5.45], size: [4.35, 2.75, 0.2], material: "core.pbr_brick_old" },
      { kind: "block", name: "Hallway wall over the office door", position: [-1.8, 2.3, 5.45], size: [2, 0.45, 0.2], material: "core.pbr_brick_old" },
      { kind: "block", name: "Hallway wall", position: [-1.65, 0, 10.55], size: [3.9, 2.75, 0.2], material: "core.pbr_brick_old" },
      { kind: "block", name: "Hallway wall", position: [2.925, 0, 10.55], size: [1.25, 2.75, 0.2], material: "core.pbr_brick_old" },
      { kind: "block", name: "Hallway wall over the weight room door", position: [1.3, 2.3, 10.55], size: [2, 0.45, 0.2], material: "core.pbr_brick_old" },
      { kind: "block", name: "Office and washroom wall", position: [0, 0, 0.875], size: [0.2, 2.75, 8.95], material: "core.pbr_brick_old" },
      { kind: "light", position: [-0.3, 2.45, 8], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9, when: { lights: "full" } },
      { kind: "prop", model: "kit.table.desk", position: [-2.1, 0, 2.2], yaw: 0, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.seat.office", position: [-2.1, 0, 3.1], yaw: 3.141593, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.bookcase.tall", position: [-0.4, 0, 2.6], yaw: -1.570796, scale: 1, variant: 0 },
      { kind: "light", position: [-1.9, 2.45, 3], fixture: "ceiling", color: "#ffe9c4", intensity: 0.8, range: 6, when: { lights: "full" } },
      { kind: "prop", model: "prop.hm_toilet", position: [0.5, 0, 2.6], yaw: 1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "prop.hm_toilet", position: [0.5, 0, 4.3], yaw: 1.570796, scale: 1, variant: 0 },
      { kind: "block", name: "Toilet stall", position: [0.8, 0, 1.75], size: [1.4, 1.9, 0.06], material: "core.paint_matte", tint: "#8c2430" },
      { kind: "block", name: "Toilet stall", position: [0.8, 0, 3.45], size: [1.4, 1.9, 0.06], material: "core.paint_matte", tint: "#8c2430" },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [1.8, 0, -3.27], yaw: 0, scale: 1, variant: 0, unbreakable: true },
      { kind: "light", position: [2.2, 2.45, 0.5], fixture: "ceiling", color: "#ffe9c4", intensity: 0.8, range: 6, when: { lights: "full" } },
      { kind: "prop", model: "kit.sport.fittings", position: [2, 0, 13.4], yaw: 0, scale: 1, variant: 3, unbreakable: true },
      { kind: "prop", model: "kit.sport.fittings", position: [0.2, 0, 15.3], yaw: 1.570796, scale: 1, variant: 2, unbreakable: true },
      { kind: "prop", model: "kit.sport.fittings", position: [1.5, 0, 18.9], yaw: 3.141593, scale: 1, variant: 1, unbreakable: true },
      { kind: "prop", model: "kit.sport.fittings", position: [0.9, 0, 17.4], yaw: 0, scale: 1, variant: 4, unbreakable: true },
      { kind: "light", position: [0.8, 2.45, 15], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 9, when: { lights: "full" } },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 17.16], size: [2.3, 0.25, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 16.74], size: [2.3, 0.5, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 16.32], size: [2.3, 0.75, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 15.9], size: [2.3, 1, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 15.48], size: [2.3, 1.25, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 15.06], size: [2.3, 1.5, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 14.64], size: [2.3, 1.75, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 14.22], size: [2.3, 2, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 13.8], size: [2.3, 2.25, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 13.38], size: [2.3, 2.5, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Mezzanine stair", position: [-2.45, 0, 12.96], size: [2.3, 2.75, 0.42], material: "core.oak_planks" },
      { kind: "block", name: "Stair wall", position: [-1.24, 0, 15.06], size: [0.12, 2.75, 4.62], material: "core.pbr_brick_old" },
      { kind: "block", name: "Wrestling mat", position: [0.4, 3, 8], size: [6, 0.1, 5], material: "core.pbr_canvas", tint: "#a3272f" },
      { kind: "prop", model: "kit.sport.fittings", position: [-2.9, 3, 3.4], yaw: 1.570796, scale: 1, variant: 5, unbreakable: true },
      { kind: "prop", model: "kit.sport.fittings", position: [1.5, 3, 18.9], yaw: 3.141593, scale: 1, variant: 10, unbreakable: true },
      { kind: "prop", model: "kit.sport.fittings", position: [1.2, 3, 14.6], yaw: 0, scale: 1, variant: 5, unbreakable: true }
    ]
  },
  // design: St. Jasper's step 14 (the owner, 2026-12-01: "the pool should be flush and connected and you can add locker rooms to fill gap"; "it also had upper seating in the pool for matches. the upper seating was over the bathrooms/lockerooms, and those lockerooms extended between the current gap"). One cell wide and four long, to stand between a gym's east end and a Pool Hall in Entry West, flush with both. Ground storey (Rooms): in the second cell a hall (terrazzo) from the gym's wide doorway (its west side is left to the gym's wall: auto) up six steps of 0.25 m to the deck's height and out through a Wide doorway onto the pool's deck; a locker room each side of it through a Doorway (white tile: a bank of lockers on the west wall with a bench before it and one facing it across the room, a solid block inside each bank; two showers behind a tiled wall; a toilet; a sink with a mirror), the south one with a door outside too. The fourth cell a Stairwell turned so its doors face south: in from outside on its west side at the foot (a wall block beside the way in), out at the top into the gallery. Upper storey: the spectators' gallery over the locker rooms and the hall, lined in oak (so it reads apart from the pool's brick), two runs of bleachers rising back from the front (an aisle 0.8 m wide along the front, a walkway behind them), its east side a Half wall (1.1 m: shoot over it standing, covered crouching) open to the pool hall; its west side the gym's wall (auto: a Gym Entrance with Upper door gives a door onto its balcony). Parts: 7 tiles, a block wall, 6 steps; per locker room 2 lockers, 2 showers, a toilet, a sink, 4 blocks and a light; 2 bleachers, 2 lights.
  {
    id: "setpiece.pool_locker_wing",
    displayName: "Pool Locker Wing",
    family: "campus",
    category: "Sports",
    blurb: "Locker rooms between a gym and a pool, 8 x 32 m: a hall from the gym up six steps to the pool deck, a locker room each side (lockers, showers, a toilet), and over them a spectators' gallery open to the pool, up a stair from outside.",
    packs: ["collegiate", "gothic"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], levels: [0, 1] },
    mirror: "none",
    options: [{ name: "lights", label: "Lights", choices: [{ value: "full", label: "Every room", blurb: "A light in every room." }, { value: "few", label: "Main ones only", blurb: "Only the main light (for a map near its light budget)." }] }],
    ports: [
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [0, 1], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "W", cell: [0, 3], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 1, kind: "door" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 1], level: 1, kind: "opening" },
      { side: "E", cell: [0, 2], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "door", "0,0,0:S": "door", "0,0,0:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.white_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "door", "0,0,0:S": "door", "0,0,0:E": "wide" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick" } },
      { kind: "tile", tile: "core.room", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "door", "0,0,0:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.white_tiles" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick" } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 3, z: 0, rotation: 3, edges: { "0,0,0:N": "open", "0,0,0:W": "open", "0,0,0:S": "wall", "0,0,0:E": "wall", "0,0,1:W": "door", "0,0,1:N": "wall", "0,0,1:S": "wall", "0,0,1:E": "wall" }, glass: {}, surfaces: { floor: { material: "core.pbr_terrazzo" }, walls: { material: "core.pbr_brick_old" }, solids: { material: "core.pbr_terrazzo" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick" } },
      { kind: "block", name: "Stair foot: wall beside the way in", position: [-3.8, 0, 25.05], size: [0.4, 4, 5.9], material: "core.pbr_brick_old" },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "windows", "0,0,0:E": "half" }, glass: { "0,0,0:S": { role: "glass" } }, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.oak_planks" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "half" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.oak_planks" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 2, z: 1, rotation: 0, edges: { "0,0,0:S": "open", "0,0,0:E": "half" }, glass: {}, surfaces: { floor: { material: "core.oak_planks" }, walls: { material: "core.oak_planks" }, solids: { material: "core.pbr_brick_old" }, underside: { material: "core.pbr_plaster_white" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: "brick", ceiling: "roof" } },
      { kind: "prop", model: "kit.seat.bleacher", position: [1.1, 4, 0.5], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "prop", model: "kit.seat.bleacher", position: [1.1, 4, 13.5], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "light", position: [1, 7.4, 8], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 14 },
      { kind: "block", name: "Steps up to the pool deck", position: [1.225, 0, 8], size: [0.45, 0.25, 5], material: "core.pbr_terrazzo" },
      { kind: "block", name: "Steps up to the pool deck", position: [1.675, 0, 8], size: [0.45, 0.5, 5], material: "core.pbr_terrazzo" },
      { kind: "block", name: "Steps up to the pool deck", position: [2.125, 0, 8], size: [0.45, 0.75, 5], material: "core.pbr_terrazzo" },
      { kind: "block", name: "Steps up to the pool deck", position: [2.575, 0, 8], size: [0.45, 1, 5], material: "core.pbr_terrazzo" },
      { kind: "block", name: "Steps up to the pool deck", position: [3.025, 0, 8], size: [0.45, 1.25, 5], material: "core.pbr_terrazzo" },
      { kind: "block", name: "Steps up to the pool deck", position: [3.625, 0, 8], size: [0.75, 1.5, 5], material: "core.pbr_terrazzo" },
      { kind: "light", position: [0, 3.4, 8], fixture: "ceiling", color: "#ffe9c4", intensity: 0.9, range: 8, when: { lights: "full" } },
      { kind: "prop", model: "kit.sport.fittings", position: [-2.9, 0, 0], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "block", name: "Boys' locker room: lockers (solid)", position: [-3.275, 0, 0], size: [0.43, 1.94, 3.58], material: "core.paint_gloss", tint: "#7a2730" },
      { kind: "prop", model: "kit.sport.fittings", position: [0.6, 0, -1.3], yaw: -1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "block", name: "Boys' locker room: lockers (solid)", position: [0.975, 0, -1.3], size: [0.43, 1.94, 3.58], material: "core.paint_gloss", tint: "#7a2730" },
      { kind: "block", name: "Boys' locker room: bench", position: [-2.575, 0, 0], size: [0.35, 0.45, 3.2], material: "core.oak_planks" },
      { kind: "block", name: "Boys' locker room: shower wall", position: [1.275, 0, -1.25], size: [0.15, 2.2, 4.5], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hm_shower", position: [2.85, 0, -2.75], yaw: -1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "prop.hm_shower", position: [2.85, 0, -0.75], yaw: -1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "prop.hm_toilet", position: [3.1, 0, 2.6], yaw: -1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-2.6, 0, 3.17], yaw: 3.141593, scale: 1, variant: 0, unbreakable: true },
      { kind: "light", position: [-1, 3.4, 0], fixture: "ceiling", color: "#ffe9c4", intensity: 0.8, range: 7, when: { lights: "full" } },
      { kind: "prop", model: "kit.sport.fittings", position: [-2.9, 0, 16], yaw: 1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "block", name: "Girls' locker room: lockers (solid)", position: [-3.275, 0, 16], size: [0.43, 1.94, 3.58], material: "core.paint_gloss", tint: "#7a2730" },
      { kind: "prop", model: "kit.sport.fittings", position: [0.6, 0, 17.3], yaw: -1.570796, scale: 1, variant: 0, unbreakable: true },
      { kind: "block", name: "Girls' locker room: lockers (solid)", position: [0.975, 0, 17.3], size: [0.43, 1.94, 3.58], material: "core.paint_gloss", tint: "#7a2730" },
      { kind: "block", name: "Girls' locker room: bench", position: [-2.575, 0, 16], size: [0.35, 0.45, 3.2], material: "core.oak_planks" },
      { kind: "block", name: "Girls' locker room: shower wall", position: [1.275, 0, 17.25], size: [0.15, 2.2, 4.5], material: "core.white_tiles" },
      { kind: "prop", model: "prop.hm_shower", position: [2.85, 0, 18.75], yaw: -1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "prop.hm_shower", position: [2.85, 0, 16.75], yaw: -1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "prop.hm_toilet", position: [3.1, 0, 13.4], yaw: -1.570796, scale: 1, variant: 0 },
      { kind: "prop", model: "kit.cabinet.sink_mirror", position: [-2.6, 0, 12.83], yaw: 0, scale: 1, variant: 0, unbreakable: true },
      { kind: "light", position: [-1, 3.4, 16], fixture: "ceiling", color: "#ffe9c4", intensity: 0.8, range: 7, when: { lights: "full" } }
    ]
  },
  {
    id: "setpiece.carriageway_1",
    displayName: "Carriageway",
    family: "carriageway",
    category: "Gateways",
    blurb: "A vaulted passage one cell wide under a building, a segmental stone arch at each end, a door each side into the buildings it joins and a room over the arch.",
    packs: ["collegiate", "gothic", "medieval", "imperial", "desert", "harbor"],
    footprint: { cells: [[0, 0]], levels: [0, 1] },
    mirror: "free",
    roles: { glass: "breakable" },
    options: [{ name: "east", label: "East side", choices: [{ value: "door", label: "Door", blurb: "A door into the building on the east side, as first built." }, { value: "wall", label: "Wall", blurb: "A stone wall instead, where the east side's neighbour has no way in (St. John's clock tower)." }, { value: "open", label: "Open", blurb: "The ground floor walled, the room over the arch open east: the first floor runs on into the building beside it (St. John's skyway into the Clock Tower, forward's back hall)." }] }],
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "door" },
      { side: "E", cell: [0, 0], level: 0, kind: "door" },
      { side: "W", cell: [0, 0], level: 1, kind: "door" },
      { side: "E", cell: [0, 0], level: 1, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "arch_segmental", "0,0,0:E": "door", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } }, options: { ceiling: "vault" }, when: { east: "door" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "windows", "0,0,0:S": "windows" }, glass: { "0,0,0:N": { role: "glass" }, "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } }, when: { east: ["door", "wall"] } },
      { kind: "door", name: "West door", position: [-4, 0, 0], yaw: 1.5707963267948966, style: { role: "door" }, auto: true },
      { kind: "door", name: "East door", position: [4, 0, 0], yaw: 1.5707963267948966, style: { role: "door" }, auto: true, when: { east: "door" } },
      { kind: "light", position: [-3.47, 2.3, 2.5], yaw: 1.5707963267948966, fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9 },
      { kind: "light", position: [3.47, 2.3, -2.5], yaw: -1.5707963267948966, fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9 },
      { kind: "block", name: "Guard stone", position: [-2.3, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [2.3, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [-2.3, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [2.3, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "light", position: [0, 7.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "arch_segmental", "0,0,0:E": "wall", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } }, options: { ceiling: "vault" }, when: { east: ["wall", "open"] } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "windows", "0,0,0:S": "windows", "0,0,0:E": "open" }, glass: { "0,0,0:N": { role: "glass" }, "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } }, when: { east: "open" } }
    ],
    markers: [{ name: "passage_doors", kind: "doorPair", parts: [2, 3] }]
  },
  {
    id: "setpiece.carriageway_2",
    displayName: "Wide Carriageway",
    family: "carriageway",
    category: "Gateways",
    blurb: "A vaulted passage two cells wide under a building: twin segmental arches at each end on a central pier, a column under the vaults' middle beam, a door each side and two rooms over the arches.",
    packs: ["collegiate", "gothic", "medieval", "imperial", "desert", "harbor"],
    footprint: { cells: [[0, 0], [1, 0]], levels: [0, 1] },
    mirror: "free",
    roles: { glass: "breakable" },
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "door" },
      { side: "E", cell: [1, 0], level: 0, kind: "door" },
      { side: "W", cell: [0, 0], level: 1, kind: "door" },
      { side: "E", cell: [1, 0], level: 1, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "arch_segmental", "0,0,0:E": "open", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } }, options: { ceiling: "vault" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "arch_segmental", "0,0,0:E": "door", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } }, options: { ceiling: "vault" } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "windows", "0,0,0:S": "windows", "0,0,0:E": "open" }, glass: { "0,0,0:N": { role: "glass" }, "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "windows", "0,0,0:S": "windows", "0,0,0:W": "open" }, glass: { "0,0,0:N": { role: "glass" }, "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "door", name: "West door", position: [-4, 0, 0], yaw: 1.5707963267948966, style: { role: "door" }, auto: true },
      { kind: "door", name: "East door", position: [12, 0, 0], yaw: 1.5707963267948966, style: { role: "door" }, auto: true },
      { kind: "block", name: "Column", position: [4, 0, 0], size: [0.8, 2.57, 0.8], material: { role: "stone" } },
      { kind: "light", position: [-3.47, 2.3, 2.5], yaw: 1.5707963267948966, fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9 },
      { kind: "light", position: [-3.47, 2.3, -2.5], yaw: 1.5707963267948966, fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9 },
      { kind: "light", position: [11.47, 2.3, 2.5], yaw: -1.5707963267948966, fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9 },
      { kind: "light", position: [11.47, 2.3, -2.5], yaw: -1.5707963267948966, fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9 },
      { kind: "block", name: "Guard stone", position: [-2.3, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [2.3, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [5.7, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [10.3, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [-2.3, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [2.3, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [5.7, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [10.3, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "light", position: [0, 7.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [8, 7.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 }
    ],
    markers: [{ name: "passage_doors", kind: "doorPair", parts: [4, 5] }]
  },
  // design: Clear it at close quarters: in by the rear door (north) or the side door (east), round the loop gun room - ammunition room - crew room - hall. The embrasure (3.5 m by 1.1 m, sill 0.9 m) and the slit are for shooting, not for getting in. The front cells (the anchor row) are the apron: the flanking walls and the canopy over the embrasure stand there, the ground in front is the map's. Its roof is 1.5 m of concrete under 0.6 m of sod.
  {
    id: "setpiece.casemate",
    displayName: "Gun Casemate",
    family: "casemate",
    category: "Fortifications",
    blurb: "A concrete gun casemate under a sod roof: the embrasure faces south between flanking walls under a canopy; ammunition room (slit, side door), hall (rear door) and crew room make a loop.",
    packs: ["military", "snow", "harbor"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]], levels: [0, 1] },
    mirror: "free",
    ports: [
      { side: "N", cell: [0, 2], level: 0, kind: "door" },
      { side: "E", cell: [1, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "open", "0,0,0:N": "door", "0,0,0:S": "embrasure", "0,0,0:W": "wall" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "slit", "0,0,0:W": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "door", "0,0,0:W": "wall" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 2, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "door", "0,0,0:W": "door" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "door", name: "Rear door", position: [0, 0, 20], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "Side door", position: [12, 0, 8], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "block", name: "Roof slab", position: [4, 4, 12], size: [16, 1, 16], material: { role: "stone" } },
      { kind: "block", name: "Canopy", position: [0, 4, 2.5], size: [8, 1, 3], material: { role: "stone" } },
      { kind: "block", name: "Flanking wall", position: [-3.6, 0, 2.5], size: [0.8, 4, 3], material: { role: "stone" } },
      { kind: "block", name: "Flanking wall", position: [3.6, 0, 2.5], size: [0.8, 4, 3], material: { role: "stone" } },
      { kind: "block", name: "Sod roof", position: [4, 5, 12], size: [15.4, 0.6, 15.4], material: "core.pbr_forest" },
      { kind: "block", name: "Gun pedestal", position: [0, 0, 6.45], size: [2, 0.5, 2], material: { role: "stone" } },
      { kind: "block", name: "Gun pedestal", position: [0, 0, 6.45], size: [2, 0.48, 2], material: { role: "stone" }, yaw: 0.785398 },
      { kind: "block", name: "Gun carriage", position: [0, 0.5, 6.05], size: [1.2, 0.6, 1.8], material: { role: "metal" } },
      { kind: "block", name: "Gun shield", position: [0, 0.5, 5.1], size: [2.4, 1.5, 0.1], material: { role: "metal" } },
      { kind: "block", name: "Gun barrel", position: [0, 1.25, 3.4], size: [0.22, 0.22, 4.2], material: { role: "metal" } },
      { kind: "block", name: "Recoil cylinder", position: [0, 1, 5.65], size: [0.3, 0.3, 1.2], material: { role: "metal" } },
      { kind: "block", name: "Gun breech", position: [0, 1, 6.4], size: [0.5, 0.55, 0.8], material: { role: "metal" } },
      { kind: "prop", model: "prop.ammo_stack", position: [10.9, 0, 5.2], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.ammo_stack", position: [10.9, 0, 10.8], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.ammo_crate", position: [-2.9, 0, 8.6], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.ammo_crate", position: [-2.9, 0, 9.9], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.bed.bunk", position: [10.7, 0, 17.4], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.table.dining", position: [6.4, 0, 18.6], yaw: 0, scale: 1 },
      { kind: "light", position: [-3.47, 2.3, 6.8], yaw: 1.570796, fixture: "wall", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [8, 3.3, 8], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [0, 3.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [8, 3.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 8 }
    ],
    markers: [{ name: "ways_in", kind: "doorPair", parts: [4, 5] }]
  },
  // design: The cell in front (the anchor) is the cave mouth: no floor of its own, rock round the embrasure, the cliff ledge under it in terrain. The gun room has two ways out (the sally port and the hall), the hall three.
  {
    id: "setpiece.casemate_cave",
    displayName: "Cliff Casemate",
    family: "casemate",
    category: "Fortifications",
    blurb: "A casemate set into the cliff: its embrasure looks out through a rock cave mouth (south), a sally port onto the cliff face (west), a hall behind with the rear and side doors. Bury it in the cliff with the terrain tools.",
    packs: ["military", "snow", "harbor"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2]], levels: [0, 1] },
    mirror: "free",
    ports: [
      { side: "W", cell: [0, 1], level: 0, kind: "door" },
      { side: "N", cell: [0, 2], level: 0, kind: "door" },
      { side: "E", cell: [0, 2], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "door", "0,0,0:S": "embrasure", "0,0,0:W": "door" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "door", "0,0,0:W": "wall" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "door", name: "Sally port", position: [-4, 0, 8], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "Rear door", position: [0, 0, 20], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "Side door", position: [4, 0, 16], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "block", name: "Gun pedestal", position: [0, 0, 6.45], size: [2, 0.5, 2], material: { role: "stone" } },
      { kind: "block", name: "Gun pedestal", position: [0, 0, 6.45], size: [2, 0.48, 2], material: { role: "stone" }, yaw: 0.785398 },
      { kind: "block", name: "Gun carriage", position: [0, 0.5, 6.05], size: [1.2, 0.6, 1.8], material: { role: "metal" } },
      { kind: "block", name: "Gun shield", position: [0, 0.5, 5.1], size: [2.4, 1.5, 0.1], material: { role: "metal" } },
      { kind: "block", name: "Gun barrel", position: [0, 1.25, 3.4], size: [0.22, 0.22, 4.2], material: { role: "metal" } },
      { kind: "block", name: "Recoil cylinder", position: [0, 1, 5.65], size: [0.3, 0.3, 1.2], material: { role: "metal" } },
      { kind: "block", name: "Gun breech", position: [0, 1, 6.4], size: [0.5, 0.55, 0.8], material: { role: "metal" } },
      { kind: "prop", model: "prop.mc_cave_entrance", position: [0, 0, 3.4], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.mc_cave_rock_wall", position: [-2.7, 0, 3], yaw: 0.15, scale: 1 },
      { kind: "prop", model: "prop.mc_cave_rock_wall", position: [2.7, 0, 3], yaw: -0.15, scale: 1 },
      { kind: "prop", model: "prop.mc_cave_rocks_a", position: [-2.8, 0, 1.2], yaw: 0.6, scale: 1 },
      { kind: "prop", model: "prop.rock_pile", position: [2.6, 0, 1], yaw: 2.1, scale: 1 },
      { kind: "prop", model: "prop.ammo_crate", position: [2.9, 0, 9.5], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.ammo_stack", position: [1.4, 0, 18.8], yaw: 0, scale: 1 },
      { kind: "light", position: [3.47, 2.3, 9], yaw: -1.570796, fixture: "wall", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [0, 3.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 8 }
    ]
  },
  // design: Open Stairs turned to climb north, Bridge decks (3 m, railed, nothing underneath) on level 1 over open ground, and steel legs and cross-beams of blocks under each deck. The two-cell piece is the Catwalk Gantry (military.gantry) as a set piece.
  {
    id: "setpiece.catwalk_bridge_2",
    displayName: "Catwalk Bridge (Up)",
    family: "catwalk",
    category: "Bridges",
    blurb: "Open steel stairs up to a railed catwalk 4 m up on legs, meeting the level above at its north end (1 × 2 cells; the Catwalk Gantry's footprint, levels and ways in).",
    packs: ["military", "orbital", "neon", "snow", "harbor", "suburban", "industrial", "urban"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 1], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairs_open", x: 0, y: 0, z: 0, rotation: 3, surfaces: { floor: { role: "paving" }, solids: { role: "metal" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.yard", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.bridge", x: 0, y: 1, z: 1, rotation: 0, surfaces: { floor: { role: "metal" }, solids: { role: "metal" }, trim: { role: "trim" } } },
      { kind: "block", name: "Leg", position: [-1.3, 0, 6], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [1.3, 0, 6], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Cross-beam", position: [0, 3.2, 6], size: [2.35, 0.3, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [-1.3, 0, 10], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [1.3, 0, 10], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Cross-beam", position: [0, 3.2, 10], size: [2.35, 0.3, 0.25], material: { role: "metal" } }
    ]
  },
  // design: Open Stairs turned to climb north, Bridge decks (3 m, railed, nothing underneath) on level 1 over open ground, and steel legs and cross-beams of blocks under each deck. The two-cell piece is the Catwalk Gantry (military.gantry) as a set piece.
  {
    id: "setpiece.catwalk_bridge_3",
    displayName: "Catwalk Bridge (3 cells)",
    family: "catwalk",
    category: "Bridges",
    blurb: "A railed catwalk 4 m up on legs with open steel stairs down at both ends, 3 cells long: walk under it or over it.",
    packs: ["military", "orbital", "neon", "snow", "harbor", "suburban", "industrial", "urban"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 2], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairs_open", x: 0, y: 0, z: 0, rotation: 3, surfaces: { floor: { role: "paving" }, solids: { role: "metal" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.yard", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.bridge", x: 0, y: 1, z: 1, rotation: 0, surfaces: { floor: { role: "metal" }, solids: { role: "metal" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.stairs_open", x: 0, y: 2, z: 0, rotation: 1, surfaces: { floor: { role: "paving" }, solids: { role: "metal" }, trim: { role: "trim" } } },
      { kind: "block", name: "Leg", position: [-1.3, 0, 6], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [1.3, 0, 6], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Cross-beam", position: [0, 3.2, 6], size: [2.35, 0.3, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [-1.3, 0, 10], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [1.3, 0, 10], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Cross-beam", position: [0, 3.2, 10], size: [2.35, 0.3, 0.25], material: { role: "metal" } }
    ]
  },
  // design: Open Stairs turned to climb north, Bridge decks (3 m, railed, nothing underneath) on level 1 over open ground, and steel legs and cross-beams of blocks under each deck. The two-cell piece is the Catwalk Gantry (military.gantry) as a set piece.
  {
    id: "setpiece.catwalk_bridge_4",
    displayName: "Catwalk Bridge (4 cells)",
    family: "catwalk",
    category: "Bridges",
    blurb: "A railed catwalk 4 m up on legs with open steel stairs down at both ends, 4 cells long: walk under it or over it.",
    packs: ["military", "orbital", "neon", "snow", "harbor", "suburban", "industrial", "urban"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 3], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairs_open", x: 0, y: 0, z: 0, rotation: 3, surfaces: { floor: { role: "paving" }, solids: { role: "metal" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.yard", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.bridge", x: 0, y: 1, z: 1, rotation: 0, surfaces: { floor: { role: "metal" }, solids: { role: "metal" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.yard", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.bridge", x: 0, y: 2, z: 1, rotation: 0, surfaces: { floor: { role: "metal" }, solids: { role: "metal" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.stairs_open", x: 0, y: 3, z: 0, rotation: 1, surfaces: { floor: { role: "paving" }, solids: { role: "metal" }, trim: { role: "trim" } } },
      { kind: "block", name: "Leg", position: [-1.3, 0, 6], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [1.3, 0, 6], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Cross-beam", position: [0, 3.2, 6], size: [2.35, 0.3, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [-1.3, 0, 10], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [1.3, 0, 10], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Cross-beam", position: [0, 3.2, 10], size: [2.35, 0.3, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [-1.3, 0, 14], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [1.3, 0, 14], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Cross-beam", position: [0, 3.2, 14], size: [2.35, 0.3, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [-1.3, 0, 18], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Leg", position: [1.3, 0, 18], size: [0.25, 3.5, 0.25], material: { role: "metal" } },
      { kind: "block", name: "Cross-beam", position: [0, 3.2, 18], size: [2.35, 0.3, 0.25], material: { role: "metal" } }
    ]
  },
  // design: Steps 0.25 m by 0.5 m, 15.2 m wide, so a squad climbs abreast; the landing's sandbag walls and the terrace's nests leave the middle and the sides clear.
  {
    id: "setpiece.cliff_stair_grand",
    displayName: "Grand Cliff Stair",
    family: "cliffstair",
    category: "Stairs",
    blurb: "Two levels up a cliff face, 15 m wide: a grand flight, a landing with sandbag cover, a second flight and a terrace at the top, parapets along both sides. Stack another one at the terrace for a taller cliff.",
    packs: ["military", "harbor", "imperial", "medieval", "desert", "jungle"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3]], levels: [0, 2] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 3], level: 2, kind: "opening" },
      { side: "N", cell: [1, 3], level: 2, kind: "opening" },
      { side: "W", cell: [0, 3], level: 2, kind: "opening" },
      { side: "E", cell: [1, 3], level: 2, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairs_grand", x: 0, y: 0, z: 0, rotation: 0, surfaces: { solids: { role: "paving" }, walls: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.platform", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:W": "half" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.platform", x: 1, y: 1, z: 1, rotation: 0, edges: { "0,0,0:E": "half" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairs_grand", x: 0, y: 2, z: 1, rotation: 0, surfaces: { solids: { role: "paving" }, walls: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.platform", x: 0, y: 3, z: 2, rotation: 0, edges: { "0,0,0:W": "half" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.platform", x: 1, y: 3, z: 2, rotation: 0, edges: { "0,0,0:E": "half" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "block", name: "Landing base", position: [4, 0, 8], size: [16, 3.5, 8], material: { role: "stone" } },
      { kind: "block", name: "Flight base", position: [4, 0, 16], size: [16, 3.5, 8], material: { role: "stone" } },
      { kind: "block", name: "Terrace base", position: [4, 0, 24], size: [16, 7.5, 8], material: { role: "stone" } },
      { kind: "prop", model: "prop.sandbag_wall", position: [-0.6, 4, 9.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_wall", position: [8.6, 4, 9.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_nest", position: [-1.2, 8, 25.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_nest", position: [9.2, 8, 25.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.barrier.concrete", position: [4, 4, 6.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.barrier.concrete", position: [4, 8, 22.6], yaw: 0, scale: 1 }
    ]
  },
  // design: Switchbacks in two columns (each stairwell climbs one level; the next starts beside it), so it is 16 m by 8 m for three levels: in at the foot room, out at the head room.
  {
    id: "setpiece.cliff_stair_side",
    displayName: "Cliff Stair Tower",
    family: "cliffstair",
    category: "Stairs",
    blurb: "A narrow way up a cliff: a concrete stair tower of switchback stairs three levels high, firing slits facing south, a door in at the foot (south) and out at the head (north).",
    packs: ["military", "harbor", "imperial", "medieval", "desert", "jungle"],
    footprint: { cells: [[0, 0], [1, 0]], levels: [0, 3] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 0], level: 3, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "door", "0,0,0:W": "wall" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "slit", "0,0,1:E": "wall", "0,0,1:N": "wall", "0,0,1:S": "slit" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 1, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "slit", "0,0,0:S": "wall", "0,0,1:E": "wall", "0,0,1:N": "slit", "0,0,1:S": "wall" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 1, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "slit", "0,0,1:E": "wall", "0,0,1:N": "wall", "0,0,1:S": "slit" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 3, rotation: 0, edges: { "0,0,0:N": "door", "0,0,0:S": "slit", "0,0,0:W": "wall" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "door", name: "Foot door", position: [0, 0, -4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "Head door", position: [0, 12, 4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "light", position: [0, 3.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [0, 15.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 8 }
    ],
    markers: [{ name: "foot_head", kind: "doorPair", parts: [5, 6] }]
  },
  // design: The Grand Cliff Stair as it is (the same flights, landing, terrace and bases, one for one), with a gatehouse on its landing: the landing's head is a twin Gate arch (two storeys of wall 1.2 m thick on both sides of the line, so the gateway is 2.4 m deep: two arches 5 m wide and 5.7 m to the crown on a central pier 3 m wide, crenellated at 12 m), its sides High walls (8 m) instead of parapets, and a pier 1.4 m wide at each end of the gate rising over the battlements. The landing's sandbags stand 1 m further back to clear the gate. A squad still climbs abreast: each arch takes four.
  {
    id: "setpiece.cliff_stair_gate",
    displayName: "Grand Cliff Stair (Gatehouse)",
    family: "cliffstair",
    category: "Stairs",
    blurb: "The Grand Cliff Stair with a gatehouse between its flights: a twin arched gate across the head of the landing, two storeys of crenellated wall, high flanking walls down both sides of the landing and a pier at each end.",
    packs: ["military", "harbor", "imperial", "medieval", "desert", "jungle"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3]], levels: [0, 3] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 3], level: 2, kind: "opening" },
      { side: "N", cell: [1, 3], level: 2, kind: "opening" },
      { side: "W", cell: [0, 3], level: 2, kind: "opening" },
      { side: "E", cell: [1, 3], level: 2, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairs_grand", x: 0, y: 0, z: 0, rotation: 0, surfaces: { solids: { role: "paving" }, walls: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.platform", x: 0, y: 1, z: 1, rotation: 0, edges: { "0,0,0:W": "high", "0,0,0:N": "gate_arch" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.platform", x: 1, y: 1, z: 1, rotation: 0, edges: { "0,0,0:E": "high", "0,0,0:N": "gate_arch" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairs_grand", x: 0, y: 2, z: 1, rotation: 0, surfaces: { solids: { role: "paving" }, walls: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.platform", x: 0, y: 3, z: 2, rotation: 0, edges: { "0,0,0:W": "half" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.platform", x: 1, y: 3, z: 2, rotation: 0, edges: { "0,0,0:E": "half" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "block", name: "Landing base", position: [4, 0, 8], size: [16, 3.5, 8], material: { role: "stone" } },
      { kind: "block", name: "Flight base", position: [4, 0, 16], size: [16, 3.5, 8], material: { role: "stone" } },
      { kind: "block", name: "Terrace base", position: [4, 0, 24], size: [16, 7.5, 8], material: { role: "stone" } },
      { kind: "prop", model: "prop.sandbag_wall", position: [-0.6, 4, 8.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_wall", position: [8.6, 4, 8.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_nest", position: [-1.2, 8, 25.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_nest", position: [9.2, 8, 25.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.barrier.concrete", position: [4, 4, 6.2], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.barrier.concrete", position: [4, 8, 22.6], yaw: 0, scale: 1 },
      { kind: "block", name: "Gate pier", position: [-3.25, 4, 11.4], size: [1.3, 9.1, 2.8], material: { role: "stone" } },
      { kind: "block", name: "Gate pier", position: [11.25, 4, 11.4], size: [1.3, 9.1, 2.8], material: { role: "stone" } },
      { kind: "block", name: "Pier cap", position: [-3.25, 13.1, 11.4], size: [1.5, 0.25, 3], material: { role: "trim" } },
      { kind: "block", name: "Pier cap", position: [11.25, 13.1, 11.4], size: [1.5, 0.25, 3], material: { role: "trim" } },
      { kind: "light", position: [0, 7.2, 10.2], yaw: 3.141593, fixture: "wall", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 7.2, 10.2], yaw: 3.141593, fixture: "wall", color: "#ffd9a0", intensity: 0.9, range: 9 }
    ]
  },
  // design: The carriageway's passage (segmental arches, the vault) between a Stairwell (west, turned so its doors face the passage on both floors) and a guard room, with the gate room over the arch joining the stair to the east tower's upper room and its wall-walk door. Put town wall either side. It can't be mirrored (the stairwell): turn it.
  {
    id: "setpiece.courtyard_gate",
    displayName: "Courtyard Gate",
    family: "courtyardgate",
    category: "Gateways",
    blurb: "A gatehouse: a vaulted passage under a segmental arch at each end, a stair tower and a guard room either side with doors off the passage, the gate room over the arch, and a door out east onto a wall-walk: 3 × 1 cells.",
    packs: ["medieval", "collegiate", "gothic", "desert", "imperial", "jungle", "military"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0]], levels: [0, 1] },
    mirror: "none",
    roles: { glass: "none" },
    ports: [
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "E", cell: [2, 0], level: 1, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "arch_segmental", "0,0,0:E": "door", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } }, options: { ceiling: "vault" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "windows", "0,0,0:S": "windows", "0,0,0:E": "door", "0,0,0:W": "door" }, glass: { "0,0,0:N": { role: "glass" }, "0,0,0:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 2, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:W": "door", "0,0,0:E": "slit", "0,0,0:N": "slit", "0,0,0:S": "slit" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:W": "door", "0,0,0:E": "door", "0,0,0:N": "slit", "0,0,0:S": "slit" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "door", name: "Tower door", position: [4, 0, 0], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "Guard room door", position: [12, 0, 0], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "Wall-walk door", position: [20, 4, 0], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "block", name: "Guard stone", position: [5.7, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [10.3, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [5.7, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [10.3, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "light", position: [4.53, 2.3, 2.5], fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9, yaw: 1.570796 },
      { kind: "light", position: [11.47, 2.3, -2.5], fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9, yaw: -1.570796 },
      { kind: "light", position: [8, 7.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [16, 3.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 8 }
    ]
  },
  // design: Set pieces part 6: the Town Gate (medieval.town_gate) as a set piece, in its place: the same cells and levels, Town Wall tiles either side, the passage north to south (5 m under segmental arches, the Town Gate's 4 m), the guard room (4-8 m) open by arches west and east onto the wall-walks, a roof over it behind a parapet, a ladder up through a hatch in its north-east corner (as the Town Gate has). No stair to the walk of its own: the wall's Wall Stairs climb to it.
  {
    id: "setpiece.courtyard_gate_wall",
    displayName: "Town Wall Gatehouse",
    family: "courtyardgate",
    category: "Gateways",
    blurb: "A gate tower in a town wall: Town Wall either side (its walk runs through the tower), a vaulted passage under segmental arches, the guard room over it, a battlemented roof up a ladder: 3 × 1 cells.",
    packs: ["medieval"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0]], levels: [0, 2] },
    mirror: "none",
    roles: { glass: "none" },
    ports: [
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [2, 0], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "medieval.town_wall", x: 0, y: 0, z: 0, rotation: 0 },
      { kind: "tile", tile: "medieval.town_wall", x: 2, y: 0, z: 0, rotation: 0 },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "arch_segmental", "0,0,0:E": "wall", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { material: "core.stone_trim" } }, options: { ceiling: "vault", facade: "none" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "slit", "0,0,0:E": "arch", "0,0,0:W": "arch" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "open", facade: "none" } },
      { kind: "block", name: "Roof", position: [8, 7.6, -1.25], size: [7, 0.4, 4.5], material: { role: "roof" } },
      { kind: "block", name: "Roof", position: [6.75, 7.6, 2.25], size: [4.5, 0.4, 2.5], material: { role: "roof" } },
      { kind: "block", name: "Roof", position: [10.95, 7.6, 2.25], size: [1.1, 0.4, 2.5], material: { role: "roof" } },
      { kind: "block", name: "Roof", position: [9.7, 7.6, 2.95], size: [1.4, 0.4, 1.1], material: { role: "roof" } },
      { kind: "block", name: "Parapet", position: [8, 8, 3.75], size: [8, 1.1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Parapet", position: [8, 8, -3.75], size: [8, 1.1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Parapet", position: [4.25, 8, 0], size: [0.5, 1.1, 7], material: { role: "stone" } },
      { kind: "block", name: "Parapet", position: [11.75, 8, 0], size: [0.5, 1.1, 7], material: { role: "stone" } },
      { kind: "ladder", name: "Roof ladder", position: [9.7, 4, 1.1], yaw: 0, height: 4, width: 0.9 },
      { kind: "block", name: "Guard stone", position: [5.7, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [10.3, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [5.7, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [10.3, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "light", position: [4.53, 2.3, 2.5], fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9, yaw: 1.570796 },
      { kind: "light", position: [11.47, 2.3, -2.5], fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9, yaw: -1.570796 },
      { kind: "light", position: [8, 6.6, -2.6], fixture: "bulb", color: "#ffd9a0", intensity: 0.8, range: 8 }
    ]
  },
  // design: Set pieces part 6: the City Gate (desert.city_gate) as a set piece, in its place: the same cells and levels, City Wall tiles either side, the passage north to south (5 m under segmental arches, the Town Gate's 4 m), the guard room (4-8 m) open by arches west and east onto the wall-walks, a roof over it behind a parapet, a ladder up through a hatch in its north-east corner (as the Town Gate has). No stair to the walk of its own: the wall's Wall Stairs climb to it.
  {
    id: "setpiece.city_gate_wall",
    displayName: "City Wall Gatehouse",
    family: "courtyardgate",
    category: "Gateways",
    blurb: "A gate tower in a city wall: City Wall either side (its walk runs through the tower), a vaulted passage under segmental arches, the guard room over it, a battlemented roof up a ladder: 3 × 1 cells.",
    packs: ["desert"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0]], levels: [0, 2] },
    mirror: "none",
    roles: { glass: "none" },
    ports: [
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [2, 0], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "desert.city_wall", x: 0, y: 0, z: 0, rotation: 0 },
      { kind: "tile", tile: "desert.city_wall", x: 2, y: 0, z: 0, rotation: 0 },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_segmental", "0,0,0:S": "arch_segmental", "0,0,0:E": "wall", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { material: "core.stone_trim" } }, options: { ceiling: "vault", facade: "none" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "slit", "0,0,0:E": "arch", "0,0,0:W": "arch" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "open", facade: "none" } },
      { kind: "block", name: "Roof", position: [8, 7.6, -1.25], size: [7, 0.4, 4.5], material: { role: "roof" } },
      { kind: "block", name: "Roof", position: [6.75, 7.6, 2.25], size: [4.5, 0.4, 2.5], material: { role: "roof" } },
      { kind: "block", name: "Roof", position: [10.95, 7.6, 2.25], size: [1.1, 0.4, 2.5], material: { role: "roof" } },
      { kind: "block", name: "Roof", position: [9.7, 7.6, 2.95], size: [1.4, 0.4, 1.1], material: { role: "roof" } },
      { kind: "block", name: "Parapet", position: [8, 8, 3.75], size: [8, 1.1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Parapet", position: [8, 8, -3.75], size: [8, 1.1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Parapet", position: [4.25, 8, 0], size: [0.5, 1.1, 7], material: { role: "stone" } },
      { kind: "block", name: "Parapet", position: [11.75, 8, 0], size: [0.5, 1.1, 7], material: { role: "stone" } },
      { kind: "ladder", name: "Roof ladder", position: [9.7, 4, 1.1], yaw: 0, height: 4, width: 0.9 },
      { kind: "block", name: "Guard stone", position: [5.7, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [10.3, 0, 3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [5.7, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Guard stone", position: [10.3, 0, -3.3], size: [0.4, 0.7, 0.4], material: { role: "stone" } },
      { kind: "light", position: [4.53, 2.3, 2.5], fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9, yaw: 1.570796 },
      { kind: "light", position: [11.47, 2.3, -2.5], fixture: "wall", color: "#ffd9a0", intensity: 1.1, range: 9, yaw: -1.570796 },
      { kind: "light", position: [8, 6.6, -2.6], fixture: "bulb", color: "#ffd9a0", intensity: 0.8, range: 8 }
    ]
  },
  // design: Set pieces part 6: the Temple Pylon tile (egypt.pylon) as a set piece in its place, the same cells and levels: Platforms for its floor and its own masonry, stairs, gilding and reliefs as blocks in their own materials (a relief 2 cm proud of the face is 5 cm here: a block is at least 5 cm deep). It plays as the tile did; explode it to edit the masonry.
  {
    id: "setpiece.temple_pylon",
    displayName: "Temple Pylon",
    family: "courtyardgate",
    category: "Gateways",
    blurb: "Two massive battered towers either side of a 3.2 m gate (north to south), painted reliefs on the front, stairs at the back of each up to a terrace 4 m up behind the battlements: 3 × 1 cells.",
    packs: ["desert", "imperial"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0]], levels: [0, 2] },
    mirror: "free",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [2, 0], level: 0, kind: "opening" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [2, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.platform", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.platform", x: 1, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.platform", x: 2, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "block", name: "Tower masonry", position: [1.2, 0, -1.15], size: [10.4, 4, 5.5], material: "core.pbr_sandstone_blocks" },
      { kind: "block", name: "Tower masonry", position: [14.8, 0, -1.15], size: [10.4, 4, 5.5], material: "core.pbr_sandstone_blocks" },
      { kind: "block", name: "Tower masonry", position: [1.2, 4, -2.7], size: [10.4, 2, 2.4], material: "core.pbr_sandstone_blocks" },
      { kind: "block", name: "Tower masonry", position: [14.8, 4, -2.7], size: [10.4, 2, 2.4], material: "core.pbr_sandstone_blocks" },
      { kind: "block", name: "Tower masonry", position: [1.35, 6, -2.6], size: [10.1, 2, 2.2], material: "core.pbr_sandstone_blocks" },
      { kind: "block", name: "Tower masonry", position: [14.65, 6, -2.6], size: [10.1, 2, 2.2], material: "core.pbr_sandstone_blocks" },
      { kind: "block", name: "Tower masonry", position: [8, 3.6, -2.7], size: [3.2, 4.4, 2.4], material: "core.pbr_sandstone_blocks" },
      { kind: "block", name: "Stair", position: [8, 3.6, 0.05], size: [3.2, 0.4, 3.1], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Gilded band", position: [8, 3.4, -2.7], size: [3.2, 0.2, 2.5], material: "core.gold_leaf" },
      { kind: "block", name: "Gilded band", position: [8, 7.75, -3.6], size: [23.4, 0.25, 0.2], material: "core.gold_leaf", tint: "#c8a050" },
      { kind: "block", name: "Tower masonry", position: [8, 8, -3.6], size: [23.9, 0.5, 0.7], material: "core.pbr_sandstone_blocks" },
      { kind: "block", name: "Painted relief", position: [1.3, 0.8, -3.925], size: [9, 2.8, 0.05], material: "core.hieroglyphs_painted" },
      { kind: "block", name: "Painted relief", position: [14.7, 0.8, -3.925], size: [9, 2.8, 0.05], material: "core.hieroglyphs_painted" },
      { kind: "block", name: "Relief", position: [1.4, 4.6, -3.725], size: [8.8, 2.8, 0.05], material: "core.hieroglyphs" },
      { kind: "block", name: "Relief", position: [14.6, 4.6, -3.725], size: [8.8, 2.8, 0.05], material: "core.hieroglyphs" },
      { kind: "block", name: "Painted relief", position: [8, 4.4, -3.925], size: [2.8, 3.2, 0.05], material: "core.hieroglyphs_painted" },
      { kind: "block", name: "Pilaster", position: [0, 0, -3.94], size: [0.5, 6, 0.08], material: "core.pbr_rough_sandstone", tint: "#a08060" },
      { kind: "block", name: "Pilaster", position: [3, 0, -3.94], size: [0.5, 6, 0.08], material: "core.pbr_rough_sandstone", tint: "#a08060" },
      { kind: "block", name: "Pilaster", position: [13, 0, -3.94], size: [0.5, 6, 0.08], material: "core.pbr_rough_sandstone", tint: "#a08060" },
      { kind: "block", name: "Pilaster", position: [16, 0, -3.94], size: [0.5, 6, 0.08], material: "core.pbr_rough_sandstone", tint: "#a08060" },
      { kind: "block", name: "Stair", position: [-3.75, 0, 2.8], size: [0.5, 0.25, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [-3.25, 0, 2.8], size: [0.5, 0.5, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [-2.75, 0, 2.8], size: [0.5, 0.75, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [-2.25, 0, 2.8], size: [0.5, 1, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [-1.75, 0, 2.8], size: [0.5, 1.25, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [-1.25, 0, 2.8], size: [0.5, 1.5, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [-0.75, 0, 2.8], size: [0.5, 1.75, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [-0.25, 0, 2.8], size: [0.5, 2, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [0.25, 0, 2.8], size: [0.5, 2.25, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [0.75, 0, 2.8], size: [0.5, 2.5, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [1.25, 0, 2.8], size: [0.5, 2.75, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [1.75, 0, 2.8], size: [0.5, 3, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [2.25, 0, 2.8], size: [0.5, 3.25, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [2.75, 0, 2.8], size: [0.5, 3.5, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [3.25, 0, 2.8], size: [0.5, 3.75, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [3.75, 0, 2.8], size: [0.5, 4, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [5.2, 0, 2.8], size: [2.4, 4, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [19.75, 0, 2.8], size: [0.5, 0.25, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [19.25, 0, 2.8], size: [0.5, 0.5, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [18.75, 0, 2.8], size: [0.5, 0.75, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [18.25, 0, 2.8], size: [0.5, 1, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [17.75, 0, 2.8], size: [0.5, 1.25, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [17.25, 0, 2.8], size: [0.5, 1.5, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [16.75, 0, 2.8], size: [0.5, 1.75, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [16.25, 0, 2.8], size: [0.5, 2, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [15.75, 0, 2.8], size: [0.5, 2.25, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [15.25, 0, 2.8], size: [0.5, 2.5, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [14.75, 0, 2.8], size: [0.5, 2.75, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [14.25, 0, 2.8], size: [0.5, 3, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [13.75, 0, 2.8], size: [0.5, 3.25, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [13.25, 0, 2.8], size: [0.5, 3.5, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [12.75, 0, 2.8], size: [0.5, 3.75, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [12.25, 0, 2.8], size: [0.5, 4, 2.4], material: "core.pbr_rough_sandstone" },
      { kind: "block", name: "Stair", position: [10.8, 0, 2.8], size: [2.4, 4, 2.4], material: "core.pbr_rough_sandstone" }
    ]
  },
  // design: The ring is four Fort Ring quarters (kit tiles: a wall 1.6 m thick and 3.6 m high, 15 m to its middle from the fort's centre, firing slits at eye height) round a 2 x 2 keep: gates at the south-west, south-east and north-west (where the courtyard is narrowest, 2.9 m to the keep's corner, so nobody sees straight in), the north-east quarter whole. The keep's ground floor is the command room, big enough for a final hold zone (6 m round its middle stays inside it and under its ceiling), with two doors south and one west and slits east and west; over it the radio room (north-west) and a roof terrace behind parapets that sees over the ring, reached by a stair along the keep's north wall from the courtyard. It can't be mirrored (the ring's quarters are L-shaped): turn it so its gates face the attack.
  {
    id: "setpiece.command_bunker",
    displayName: "Command Bunker",
    family: "fort",
    category: "Fortifications",
    blurb: "A round fort 31.6 m across round a square keep: three gates in a thick wall with firing slits, the command room (16 m square) in the keep, the radio room and a roof terrace over it, a stair to the roof.",
    packs: ["military", "harbor", "snow"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [0, 3], [1, 3], [2, 3], [3, 3]], levels: [0, 1] },
    mirror: "none",
    ports: [],
    parts: [
      { kind: "tile", tile: "core.fort_ring_gate", x: 0, y: 0, z: 0, rotation: 0, edges: { "1,0,0:N": "open", "0,1,0:E": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.fort_ring_gate", x: 3, y: 0, z: 0, rotation: 3, edges: { "1,0,0:N": "open", "0,1,0:E": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.fort_ring_gate", x: 0, y: 3, z: 0, rotation: 1, edges: { "1,0,0:N": "open", "0,1,0:E": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.fort_ring", x: 3, y: 3, z: 0, rotation: 2, edges: { "1,0,0:N": "open", "0,1,0:E": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.room_large", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:S": "door", "1,0,0:S": "door", "0,1,0:W": "door", "0,0,0:W": "slit", "1,0,0:E": "slit", "1,1,0:E": "slit", "0,1,0:N": "wall", "1,1,0:N": "slit" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 2, z: 1, rotation: 0, edges: { "0,0,0:S": "door", "0,0,0:E": "door", "0,0,0:N": "window", "0,0,0:W": "window" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.platform", x: 1, y: 1, z: 1, rotation: 0, edges: { "0,0,0:S": "half", "0,0,0:W": "half" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.platform", x: 2, y: 1, z: 1, rotation: 0, edges: { "0,0,0:S": "half", "0,0,0:E": "half" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.platform", x: 2, y: 2, z: 1, rotation: 0, edges: { "0,0,0:E": "half" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "block", name: "Roof stair", position: [4.25, 0, 21], size: [0.5, 0.25, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [4.75, 0, 21], size: [0.5, 0.5, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [5.25, 0, 21], size: [0.5, 0.75, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [5.75, 0, 21], size: [0.5, 1, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [6.25, 0, 21], size: [0.5, 1.25, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [6.75, 0, 21], size: [0.5, 1.5, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [7.25, 0, 21], size: [0.5, 1.75, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [7.75, 0, 21], size: [0.5, 2, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [8.25, 0, 21], size: [0.5, 2.25, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [8.75, 0, 21], size: [0.5, 2.5, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [9.25, 0, 21], size: [0.5, 2.75, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [9.75, 0, 21], size: [0.5, 3, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [10.25, 0, 21], size: [0.5, 3.25, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [10.75, 0, 21], size: [0.5, 3.5, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [11.25, 0, 21], size: [0.5, 3.75, 2], material: { role: "stone" } },
      { kind: "block", name: "Roof stair", position: [11.75, 0, 21], size: [0.5, 4, 2], material: { role: "stone" } },
      { kind: "block", name: "Stair head", position: [13.75, 0, 21], size: [3.5, 4, 2], material: { role: "stone" } },
      { kind: "block", name: "Terrace parapet", position: [17.75, 4, 19.8], size: [4.5, 1.1, 0.4], material: { role: "stone" } },
      { kind: "door", name: "South door", position: [8, 0, 4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "South door", position: [16, 0, 4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "West door", position: [4, 0, 16], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "prop", model: "kit.table.dining", position: [12, 0, 12], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [12, 0, 10.8], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [12, 0, 13.2], yaw: 3.141593, scale: 1 },
      { kind: "prop", model: "prop.ammo_stack", position: [6.4, 0, 18.7], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.ammo_stack", position: [17.6, 0, 18.7], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.ammo_crate", position: [18.7, 0, 12], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.desk", position: [8, 4, 18.7], yaw: 3.141593, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [8, 4, 17.5], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.ammo_crate", position: [5.3, 4, 18.8], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_wall", position: [9, 4, 5.2], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_wall", position: [18.8, 4, 9], yaw: 1.570796, scale: 1 },
      { kind: "light", position: [8, 3.3, 8], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 9 },
      { kind: "light", position: [16, 3.3, 8], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 9 },
      { kind: "light", position: [8, 3.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 9 },
      { kind: "light", position: [16, 3.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 9 },
      { kind: "light", position: [8, 7.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [1.39, 2.7, 1.39], fixture: "bulb", color: "#ffd9a0", intensity: 0.9, range: 7 },
      { kind: "light", position: [22.61, 2.7, 1.39], fixture: "bulb", color: "#ffd9a0", intensity: 0.9, range: 7 },
      { kind: "light", position: [1.39, 2.7, 22.61], fixture: "bulb", color: "#ffd9a0", intensity: 0.9, range: 7 }
    ],
    markers: [{ name: "command_room", kind: "spot", parts: [4] }, { name: "radio_room", kind: "spot", parts: [5] }, { name: "gates", kind: "spot", parts: [0, 1, 2] }, { name: "keep_doors", kind: "spot", parts: [27, 28, 29] }]
  },
  {
    id: "setpiece.tunnel_straight",
    displayName: "Hypogeum Tunnel",
    family: "hypogeum",
    category: "Hypogeum",
    blurb: "A barrel-vaulted tunnel north–south under the arena, a torch on its wall.",
    packs: ["imperial", "desert", "medieval", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.tunnel_vault", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" } } },
      { kind: "light", position: [-1.77, 2, 0], yaw: 1.570796, fixture: "candle", color: "#ffb070", intensity: 1.1, range: 8 }
    ]
  },
  {
    id: "setpiece.tunnel_bend",
    displayName: "Hypogeum Tunnel Bend",
    family: "hypogeum",
    category: "Hypogeum",
    blurb: "The vaulted tunnel comes in from the south and turns east.",
    packs: ["imperial", "desert", "medieval", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.tunnel_vault_bend", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" } } },
      { kind: "light", position: [-1.77, 2, -1], yaw: 1.570796, fixture: "candle", color: "#ffb070", intensity: 1.1, range: 8 }
    ]
  },
  {
    id: "setpiece.tunnel_junction",
    displayName: "Hypogeum Tunnel Junction",
    family: "hypogeum",
    category: "Hypogeum",
    blurb: "The vaulted tunnel runs east–west with a branch south, a groin vault over the crossing.",
    packs: ["imperial", "desert", "medieval", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.tunnel_vault_t", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" } } },
      { kind: "light", position: [0, 2, 1.77], yaw: 3.141593, fixture: "candle", color: "#ffb070", intensity: 1.1, range: 8 }
    ]
  },
  {
    id: "setpiece.tunnel_cross",
    displayName: "Hypogeum Tunnel Crossing",
    family: "hypogeum",
    category: "Hypogeum",
    blurb: "Two vaulted tunnels crossing under a groin vault.",
    packs: ["imperial", "desert", "medieval", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.tunnel_vault_cross", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" } } },
      { kind: "light", position: [0, 3, 0], fixture: "none", color: "#ffb070", intensity: 1, range: 8 }
    ]
  },
  {
    id: "setpiece.tunnel_hatch",
    displayName: "Hatch Riser",
    family: "hypogeum",
    category: "Hypogeum",
    blurb: "A shaft room under an arena hatch (the hatch centred on the cell above): a ladder up through the hatch's rim into the arena; doorways round the room meet the tunnels.",
    packs: ["imperial", "desert", "medieval", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "door" },
      { side: "E", cell: [0, 0], level: 0, kind: "door" },
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "W", cell: [0, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "S", cell: [0, 0], level: 1, kind: "opening" },
      { side: "W", cell: [0, 0], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "imperial.hypogeum_lift", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" } } },
      { kind: "tile", tile: "imperial.arena_hatch", x: 0, y: 0, z: 1, rotation: 0 },
      { kind: "ladder", position: [0, 0, 1.15], yaw: 3.141593, height: 4, width: 0.9 },
      { kind: "light", position: [3.47, 2.2, 3], yaw: -1.570796, fixture: "candle", color: "#ffb070", intensity: 1.1, range: 8 }
    ]
  },
  // design: The 4 m question (docs/SET_PIECES_PLAN.md): with the board centred on a cell, its four hatches fall on cell corners; this piece puts its hatch there, the Hatch Riser one at a cell centre.
  {
    id: "setpiece.tunnel_hatch_corner",
    displayName: "Hatch Riser (Corner)",
    family: "hypogeum",
    category: "Hypogeum",
    blurb: "A hall 2 × 2 cells under the arena with the hatch on the corner its four cells share (a 4 m board square there): a ladder up through it; doorways round the hall.",
    packs: ["imperial", "desert", "medieval", "gothic"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "S", cell: [1, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 1], level: 0, kind: "door" },
      { side: "N", cell: [1, 1], level: 0, kind: "door" },
      { side: "W", cell: [0, 0], level: 0, kind: "door" },
      { side: "W", cell: [0, 1], level: 0, kind: "door" },
      { side: "E", cell: [1, 0], level: 0, kind: "door" },
      { side: "E", cell: [1, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room_large", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.hatch_corner", x: 0, y: 0, z: 1, rotation: 0 },
      { kind: "tile", tile: "core.hatch_corner", x: 1, y: 0, z: 1, rotation: 3 },
      { kind: "tile", tile: "core.hatch_corner", x: 1, y: 1, z: 1, rotation: 2 },
      { kind: "tile", tile: "core.hatch_corner", x: 0, y: 1, z: 1, rotation: 1 },
      { kind: "ladder", position: [4, 0, 2.9], yaw: 3.141593, height: 4, width: 0.9 },
      { kind: "light", position: [4, 3, 8.5], fixture: "chandelier", color: "#ffb070", intensity: 1.1, range: 10 }
    ]
  },
  {
    id: "setpiece.cage_block",
    displayName: "Cage Block",
    family: "hypogeum",
    category: "Hypogeum",
    blurb: "Two beast pens along a vaulted passage (2 × 2 cells): barred fronts with portcullis gates on the passage (north side), bars between the pens; the passage runs on east and west.",
    packs: ["imperial", "desert", "medieval", "gothic"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [1, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 1, edges: { "0,0,0:E": "wall", "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "vault" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 1, edges: { "0,0,0:E": "wall", "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "vault" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "bars", "0,0,0:N": "wall", "0,0,0:S": "bars_gate", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "bars_gate", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "door", name: "Pen gate", position: [0, 0, 4], yaw: 0, style: "portcullis", auto: false },
      { kind: "door", name: "Pen gate", position: [8, 0, 4], yaw: 0, style: "portcullis", auto: false },
      { kind: "prop", model: "prop.straw_bale", position: [-2, 0, 9.6], yaw: 0.3, scale: 1 },
      { kind: "prop", model: "prop.straw_bale", position: [9.8, 0, 10.4], yaw: -0.4, scale: 1 },
      { kind: "prop", model: "prop.water_trough", position: [2.4, 0, 10.9], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.water_trough", position: [5.6, 0, 10.9], yaw: 0, scale: 1 },
      { kind: "light", position: [0, 2.3, -3.47], yaw: 0, fixture: "candle", color: "#ffb070", intensity: 1.1, range: 8 },
      { kind: "light", position: [8, 2.3, -3.47], yaw: 0, fixture: "candle", color: "#ffb070", intensity: 1.1, range: 8 }
    ],
    markers: [{ name: "pen_gates", kind: "doorPair", parts: [4, 5] }]
  },
  {
    id: "setpiece.cage_lift",
    displayName: "Lift-Cage Riser",
    family: "hypogeum",
    category: "Hypogeum",
    blurb: "The shaft a beast's cage rises from: a room under an arena hatch, the cage at the bottom, the capstan, a ladder up the hatch's rim. For a cage that rises, hide the cage and put a Lift Cage from the Scenario palette on the shaft floor.",
    packs: ["imperial", "desert", "medieval", "gothic"],
    footprint: { cells: [[0, 0]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "door" },
      { side: "E", cell: [0, 0], level: 0, kind: "door" },
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "W", cell: [0, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "S", cell: [0, 0], level: 1, kind: "opening" },
      { side: "W", cell: [0, 0], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "imperial.hypogeum_lift", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, walls: { role: "stone" } } },
      { kind: "tile", tile: "imperial.arena_hatch", x: 0, y: 0, z: 1, rotation: 0 },
      { kind: "prop", model: "prop.im_lift_cage", position: [0, 0, -0.5], yaw: 0, scale: 1 },
      { kind: "ladder", position: [0, 0, 1.15], yaw: 3.141593, height: 4, width: 0.9 },
      { kind: "light", position: [3.47, 2.2, 3], yaw: -1.570796, fixture: "candle", color: "#ffb070", intensity: 1.1, range: 8 }
    ]
  },
  {
    id: "setpiece.insula",
    displayName: "Insula",
    family: "insula",
    category: "Village",
    blurb: "A Roman apartment block, 3 × 2 cells and three storeys under a tiled roof: two shops on the street (south) either side of the entrance passage, a stair hall with a landing on every floor, flats over.",
    packs: ["imperial", "desert", "medieval"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], levels: [0, 3] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "door" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wide", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "door", "0,0,0:S": "door", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wide", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 0, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "wall", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 1, z: 1, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "windows", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "window", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "windows", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "window", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 2, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 2, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "window", "0,0,0:S": "wall", "0,0,0:W": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Stair roof", position: [16, 11.5, 8], size: [8, 0.5, 8], material: { role: "roof" } },
      { kind: "block", name: "Roof slope", position: [8, 13.189, 0.1], size: [24, 0.3, 8.2], material: { role: "roof" }, pitch: 0.291457 },
      { kind: "block", name: "Roof slope", position: [8, 13.189, 7.9], size: [24, 0.3, 8.2], material: { role: "roof" }, pitch: -0.291457 },
      { kind: "block", name: "Gable", position: [-3.85, 12, 4], size: [0.3, 0.6, 14], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [-3.85, 12.6, 4], size: [0.3, 0.7, 10], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [-3.85, 13.3, 4], size: [0.3, 0.7, 5.4], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [19.85, 12, 4], size: [0.3, 0.6, 14], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [19.85, 12.6, 4], size: [0.3, 0.7, 10], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [19.85, 13.3, 4], size: [0.3, 0.7, 5.4], material: { role: "stone" } },
      { kind: "block", name: "Shop counter", position: [0, 0, 1.6], size: [3.4, 1, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Shop counter", position: [16, 0, 1.6], size: [3.4, 1, 0.6], material: { role: "stone" } },
      { kind: "prop", model: "prop.im_amphorae", position: [-2.4, 0, 2.4], yaw: 0.4, scale: 1 },
      { kind: "prop", model: "prop.im_amphorae", position: [18.4, 0, 2.4], yaw: -0.3, scale: 1 },
      { kind: "prop", model: "prop.im_amphorae", position: [18.6, 0, 9.5], yaw: 1.2, scale: 1 },
      { kind: "prop", model: "prop.cargo_wooden_crate", position: [13.6, 0, 10.6], yaw: 0.2, scale: 1 },
      { kind: "door", name: "Street door", position: [8, 0, -4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "light", position: [0, 3.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [16, 3.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [8, 3.3, 8], fixture: "chandelier", color: "#ffd9a0", intensity: 0.8, range: 8 }
    ]
  },
  {
    id: "setpiece.insula_corner",
    displayName: "Insula (Corner)",
    family: "insula",
    category: "Village",
    blurb: "A corner apartment block, three storeys: the west shop opens on two streets (south and west) round an L-shaped counter (a thermopolium), windows on both street fronts.",
    packs: ["imperial", "desert", "medieval"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], levels: [0, 3] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "door" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wide", "0,0,0:W": "wide" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "door", "0,0,0:S": "door", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wide", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 0, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "wall", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 1, z: 1, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "windows" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "windows", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "window", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "windows" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "windows", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "window", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 2, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 2, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "window", "0,0,0:S": "wall", "0,0,0:W": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Stair roof", position: [16, 11.5, 8], size: [8, 0.5, 8], material: { role: "roof" } },
      { kind: "block", name: "Roof slope", position: [8, 13.189, 0.1], size: [24, 0.3, 8.2], material: { role: "roof" }, pitch: 0.291457 },
      { kind: "block", name: "Roof slope", position: [8, 13.189, 7.9], size: [24, 0.3, 8.2], material: { role: "roof" }, pitch: -0.291457 },
      { kind: "block", name: "Gable", position: [-3.85, 12, 4], size: [0.3, 0.6, 14], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [-3.85, 12.6, 4], size: [0.3, 0.7, 10], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [-3.85, 13.3, 4], size: [0.3, 0.7, 5.4], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [19.85, 12, 4], size: [0.3, 0.6, 14], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [19.85, 12.6, 4], size: [0.3, 0.7, 10], material: { role: "stone" } },
      { kind: "block", name: "Gable", position: [19.85, 13.3, 4], size: [0.3, 0.7, 5.4], material: { role: "stone" } },
      { kind: "block", name: "Shop counter", position: [0, 0, 1.6], size: [3.4, 1, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Shop counter", position: [16, 0, 1.6], size: [3.4, 1, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Shop counter", position: [-1.5, 0, 0.2], size: [0.6, 1, 2.2], material: { role: "stone" } },
      { kind: "prop", model: "prop.im_amphorae", position: [-2.4, 0, 2.4], yaw: 0.4, scale: 1 },
      { kind: "prop", model: "prop.im_amphorae", position: [18.4, 0, 2.4], yaw: -0.3, scale: 1 },
      { kind: "prop", model: "prop.im_amphorae", position: [18.6, 0, 9.5], yaw: 1.2, scale: 1 },
      { kind: "prop", model: "prop.cargo_wooden_crate", position: [13.6, 0, 10.6], yaw: 0.2, scale: 1 },
      { kind: "door", name: "Street door", position: [8, 0, -4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "light", position: [0, 3.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [16, 3.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [8, 3.3, 8], fixture: "chandelier", color: "#ffd9a0", intensity: 0.8, range: 8 }
    ]
  },
  {
    id: "setpiece.insula_tall",
    displayName: "Insula (Tall)",
    family: "insula",
    category: "Village",
    blurb: "A taller apartment block, four storeys with a flat roof: shops on the street, the stair hall climbing past three floors of flats.",
    packs: ["imperial", "desert", "medieval"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], levels: [0, 3] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "door" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wide", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "door", "0,0,0:S": "door", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wide", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 0, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "wall", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 1, z: 1, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 1, z: 2, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "wall", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "windows", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "window", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 1, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "windows", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 2, rotation: 0, edges: { "0,0,0:E": "window", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 2, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 3, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 3, rotation: 0, edges: { "0,0,0:E": "door", "0,0,0:N": "door", "0,0,0:S": "windows", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 3, rotation: 0, edges: { "0,0,0:E": "window", "0,0,0:N": "wall", "0,0,0:S": "window", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 3, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 3, rotation: 0, edges: { "0,0,0:E": "window", "0,0,0:N": "window", "0,0,0:S": "wall", "0,0,0:W": "door" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Stair roof", position: [0, 15.5, 8], size: [8, 0.5, 8], material: { role: "roof" } },
      { kind: "block", name: "Shop counter", position: [0, 0, 1.6], size: [3.4, 1, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Shop counter", position: [16, 0, 1.6], size: [3.4, 1, 0.6], material: { role: "stone" } },
      { kind: "prop", model: "prop.im_amphorae", position: [-2.4, 0, 2.4], yaw: 0.4, scale: 1 },
      { kind: "prop", model: "prop.im_amphorae", position: [18.4, 0, 2.4], yaw: -0.3, scale: 1 },
      { kind: "prop", model: "prop.im_amphorae", position: [18.6, 0, 9.5], yaw: 1.2, scale: 1 },
      { kind: "prop", model: "prop.cargo_wooden_crate", position: [13.6, 0, 10.6], yaw: 0.2, scale: 1 },
      { kind: "door", name: "Street door", position: [8, 0, -4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "light", position: [0, 3.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [16, 3.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 8 },
      { kind: "light", position: [8, 3.3, 8], fixture: "chandelier", color: "#ffd9a0", intensity: 0.8, range: 8 }
    ]
  },
  // design: The craft is 10.7 m long and 3.3 m wide (sized to an LCVP), collides as voxels (its well, ramp and gunwales as modelled: walk up the ramp into the well, shoot over the sides).
  {
    id: "setpiece.landing_craft_beached",
    displayName: "Beached Landing Craft",
    family: "landing",
    category: "Beach",
    blurb: "A landing craft run up on the sand, its ramp down (local north) and its well open: cover to fight from and through, beach obstacles and spilled crates round it. It never moves.",
    packs: ["military", "harbor"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 0] },
    mirror: "free",
    parts: [
      { kind: "prop", model: "prop.lcvp_beached", position: [4, 0, 4], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.hedgehog_beach", position: [-2.2, 0, -1.4], yaw: 0.5, scale: 1 },
      { kind: "prop", model: "prop.hedgehog_beach", position: [10.4, 0, 0.6], yaw: 1.2, scale: 1 },
      { kind: "prop", model: "prop.ww2_ammo_crate", position: [6.6, 0, 10.6], yaw: 0.35, scale: 1 },
      { kind: "prop", model: "prop.ww2_ammo_crate", position: [1.4, 0, 10.9], yaw: -0.6, scale: 1 },
      { kind: "prop", model: "prop.timber_baulk", position: [9.6, 0, 9.4], yaw: 1.1, scale: 1 }
    ]
  },
  // design: Three Terraces make the apron and the dock edge (their 1 m step-up along the back); three Rooms open to the south and to each other make the shed, with a block floor 1 m up so the dock runs straight in. A truck and crates for cover.
  {
    id: "setpiece.loading_dock",
    displayName: "Loading Dock",
    family: "loadingdock",
    category: "Industrial",
    blurb: "An open-fronted goods shed with its floor 1 m up, a dock edge the length of it with three sets of steps, a truck backed up on the apron and cargo on the dock: 3 × 2 cells.",
    packs: ["military", "harbor", "snow", "suburban", "neon", "frontier", "industrial", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [2, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:S": "open", "0,0,0:N": "wall", "0,0,0:E": "open", "0,0,0:W": "wall" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "beams" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:S": "open", "0,0,0:N": "wall", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "beams" } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:S": "open", "0,0,0:N": "wall", "0,0,0:E": "wall", "0,0,0:W": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "beams" } },
      { kind: "tile", tile: "core.terrace", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.terrace", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "open" }, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.terrace", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "open", "0,0,0:E": "open" }, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "block", name: "Dock floor", position: [8, 0, 7.875], size: [23.5, 1, 7.75], material: { role: "stone" } },
      { kind: "block", name: "Dock bumper", position: [-2.8, 0.2, 0.85], size: [0.6, 0.6, 0.3], material: { role: "metal" } },
      { kind: "block", name: "Dock bumper", position: [4, 0.2, 0.85], size: [0.6, 0.6, 0.3], material: { role: "metal" } },
      { kind: "block", name: "Dock bumper", position: [12, 0.2, 0.85], size: [0.6, 0.6, 0.3], material: { role: "metal" } },
      { kind: "block", name: "Dock bumper", position: [18.8, 0.2, 0.85], size: [0.6, 0.6, 0.3], material: { role: "metal" } },
      { kind: "prop", model: "prop.supply_truck", position: [12, 0, -1.25], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.pallet", position: [1, 1, 7], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.crate.wood_long", position: [1, 1, 7], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.cargo_crate_stack", position: [14.5, 1, 9.5], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.crate.wood_long", position: [17.5, 1, 6], yaw: 0.3, scale: 1 },
      { kind: "prop", model: "kit.drum.steel", position: [-2.6, 1, 10.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.drum.steel", position: [-1.6, 1, 10.7], yaw: 0, scale: 1 },
      { kind: "light", position: [0, 3.3, 8], fixture: "bulb", color: "#ffe2b0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 3.3, 8], fixture: "bulb", color: "#ffe2b0", intensity: 0.9, range: 9 },
      { kind: "light", position: [16, 3.3, 8], fixture: "bulb", color: "#ffe2b0", intensity: 0.9, range: 9 }
    ]
  },
  // design: Open Stairs climb from both ends onto a Platform on level 1; under it a Room with no ceiling of its own (the platform is its roof), arches north and south. The piece is its own mirror image, so it says mirror "none" (its stairs are not): turn it instead.
  {
    id: "setpiece.twin_stair_overlook",
    displayName: "Twin-Stair Overlook",
    family: "overlook",
    category: "Stairs & Overlooks",
    blurb: "A lookout platform 4 m up between two open stairs, a half wall to the north to fight over, a railing to the south, and an arched passage under it: 3 × 1 cells.",
    packs: ["military", "imperial", "medieval", "desert", "jungle", "harbor", "collegiate", "gothic", "suburban", "neon", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [2, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairs_open", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.stairs_open", x: 2, y: 0, z: 0, rotation: 2, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch", "0,0,0:S": "arch", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" } }, options: { ceiling: "open" } },
      { kind: "tile", tile: "core.platform", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "half", "0,0,0:S": "railing", "0,0,0:E": "open", "0,0,0:W": "open" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "prop", model: "prop.sandbag_wall_low", position: [6, 4, 2.6], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.sandbag_wall_low", position: [10, 4, 2.6], yaw: 0, scale: 1 },
      { kind: "light", position: [0, 2.6, 0], fixture: "bulb", color: "#ffd9a0", intensity: 0.8, range: 8 }
    ]
  },
  // design: An Intersection and four Streets (their sidewalks and lamps), four Courtyards on the corners with a kerb block 0.15 m up (level with the sidewalks), planters (blocks 0.75 m, waist-high cover) set back from the streets with a gap at the corner, a bench and a lamppost.
  {
    id: "setpiece.crossroads_plaza",
    displayName: "Crossroads Plaza",
    family: "plaza",
    category: "Arenas & Plazas",
    blurb: "Two streets crossing, with a paved square a kerb up on each corner: planter walls along the streets for cover, a bench and a lamp on each, four ways in and out: 3 × 3 cells.",
    packs: ["suburban", "neon", "harbor", "collegiate", "medieval", "desert", "military", "snow", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 2], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [2, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.intersection", x: 1, y: 1, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.street", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "open" }, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.street", x: 1, y: 2, z: 0, rotation: 2, edges: { "0,0,0:S": "open" }, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.street", x: 0, y: 1, z: 0, rotation: 1, edges: { "0,0,0:S": "open" }, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.street", x: 2, y: 1, z: 0, rotation: 3, edges: { "0,0,0:S": "open" }, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.yard", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:S": "open" }, surfaces: { floor: { role: "paving" } } },
      { kind: "block", name: "Kerb", position: [0, 0, 0], size: [8, 0.15, 8], material: { role: "paving" } },
      { kind: "block", name: "Planter", position: [3.4, 0.15, -1.2], size: [1.2, 0.75, 5.6], material: { role: "stone" } },
      { kind: "block", name: "Planter", position: [-1.2, 0.15, 3.4], size: [5.6, 0.75, 1.2], material: { role: "stone" } },
      { kind: "prop", model: "kit.seat.bench", position: [-1.5, 0.15, -1.5], yaw: 0.785, scale: 1 },
      { kind: "prop", model: "prop.yard_lamp", position: [-3.2, 0.15, -3.2], yaw: 0.785, scale: 1 },
      { kind: "tile", tile: "core.yard", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "open", "0,0,0:S": "open" }, surfaces: { floor: { role: "paving" } } },
      { kind: "block", name: "Kerb", position: [16, 0, 0], size: [8, 0.15, 8], material: { role: "paving" } },
      { kind: "block", name: "Planter", position: [12.6, 0.15, -1.2], size: [1.2, 0.75, 5.6], material: { role: "stone" } },
      { kind: "block", name: "Planter", position: [17.2, 0.15, 3.4], size: [5.6, 0.75, 1.2], material: { role: "stone" } },
      { kind: "prop", model: "kit.seat.bench", position: [17.5, 0.15, -1.5], yaw: -0.785, scale: 1 },
      { kind: "prop", model: "prop.yard_lamp", position: [19.2, 0.15, -3.2], yaw: -0.785, scale: 1 },
      { kind: "tile", tile: "core.yard", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:N": "open" }, surfaces: { floor: { role: "paving" } } },
      { kind: "block", name: "Kerb", position: [0, 0, 16], size: [8, 0.15, 8], material: { role: "paving" } },
      { kind: "block", name: "Planter", position: [3.4, 0.15, 17.2], size: [1.2, 0.75, 5.6], material: { role: "stone" } },
      { kind: "block", name: "Planter", position: [-1.2, 0.15, 12.6], size: [5.6, 0.75, 1.2], material: { role: "stone" } },
      { kind: "prop", model: "kit.seat.bench", position: [-1.5, 0.15, 17.5], yaw: 2.356, scale: 1 },
      { kind: "prop", model: "prop.yard_lamp", position: [-3.2, 0.15, 19.2], yaw: 2.356, scale: 1 },
      { kind: "tile", tile: "core.yard", x: 2, y: 2, z: 0, rotation: 0, edges: { "0,0,0:E": "open", "0,0,0:N": "open" }, surfaces: { floor: { role: "paving" } } },
      { kind: "block", name: "Kerb", position: [16, 0, 16], size: [8, 0.15, 8], material: { role: "paving" } },
      { kind: "block", name: "Planter", position: [12.6, 0.15, 17.2], size: [1.2, 0.75, 5.6], material: { role: "stone" } },
      { kind: "block", name: "Planter", position: [17.2, 0.15, 12.6], size: [5.6, 0.75, 1.2], material: { role: "stone" } },
      { kind: "prop", model: "kit.seat.bench", position: [17.5, 0.15, 17.5], yaw: -2.356, scale: 1 },
      { kind: "prop", model: "prop.yard_lamp", position: [19.2, 0.15, 19.2], yaw: -2.356, scale: 1 }
    ]
  },
  // design: Nine Tall Rooms open to each other make the hall (their middle column stands inside the core). The gallery is free blocks at 4 m (the level above's floor height), 4.5 m deep so it covers the columns along the walls and meets the gallery doors; the stairs are block flights (16 steps of 0.25 m) landing on the west and east decks through gaps in the rail. It mirrors freely: the flights sit half a turn apart.
  {
    id: "setpiece.power_core_hall",
    displayName: "Power Core Hall",
    family: "powercore",
    category: "Industrial",
    blurb: "A hall 24 m square and two storeys high round a glowing power core: eight columns, a railed gallery all round at 4 m with two stairs up, doors on all four sides and onto the gallery east and west.",
    packs: ["orbital", "military", "neon", "snow", "harbor", "industrial"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], levels: [0, 1] },
    mirror: "free",
    roles: { glass: "reinforced" },
    ports: [
      { side: "S", cell: [1, 0], level: 0, kind: "door" },
      { side: "N", cell: [1, 2], level: 0, kind: "door" },
      { side: "W", cell: [0, 1], level: 0, kind: "door" },
      { side: "E", cell: [2, 1], level: 0, kind: "door" },
      { side: "W", cell: [0, 1], level: 1, kind: "door" },
      { side: "E", cell: [2, 1], level: 1, kind: "door" }
    ],
    markers: [{ name: "core", kind: "spot", parts: [52] }, { name: "gallery", kind: "spot", parts: [9, 10, 11, 12] }, { name: "gallery_doors", kind: "doorPair", parts: [65, 66] }],
    parts: [
      { kind: "tile", tile: "core.room_tall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,1:N": "open", "0,0,1:S": "windows", "0,0,1:E": "open", "0,0,1:W": "windows" }, glass: { "0,0,1:S": { role: "glass" }, "0,0,1:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room_tall", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "door", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "windows", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room_tall", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "wall", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "windows", "0,0,1:E": "windows", "0,0,1:W": "open" }, glass: { "0,0,1:S": { role: "glass" }, "0,0,1:E": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room_tall", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "door", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "door" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room_tall", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room_tall", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:S": "open", "0,0,0:E": "door", "0,0,0:W": "open", "0,0,1:N": "open", "0,0,1:S": "open", "0,0,1:E": "door", "0,0,1:W": "open" }, glass: {}, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room_tall", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "wall", "0,0,1:N": "windows", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "windows" }, glass: { "0,0,1:N": { role: "glass" }, "0,0,1:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room_tall", x: 1, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "door", "0,0,0:S": "open", "0,0,0:E": "open", "0,0,0:W": "open", "0,0,1:N": "windows", "0,0,1:S": "open", "0,0,1:E": "open", "0,0,1:W": "open" }, glass: { "0,0,1:N": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room_tall", x: 2, y: 2, z: 0, rotation: 0, edges: { "0,0,0:N": "wall", "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,1:N": "windows", "0,0,1:S": "open", "0,0,1:E": "windows", "0,0,1:W": "open" }, glass: { "0,0,1:N": { role: "glass" }, "0,0,1:E": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "block", name: "Gallery (south)", position: [8, 3.7, -1.475], size: [23.5, 0.3, 4.55], material: { role: "metal" } },
      { kind: "block", name: "Gallery (north)", position: [8, 3.7, 17.475], size: [23.5, 0.3, 4.55], material: { role: "metal" } },
      { kind: "block", name: "Gallery (west)", position: [-1.475, 3.7, 8], size: [4.55, 0.3, 14.4], material: { role: "metal" } },
      { kind: "block", name: "Gallery (east)", position: [17.475, 3.7, 8], size: [4.55, 0.3, 14.4], material: { role: "metal" } },
      { kind: "block", name: "Gallery rail", position: [8, 4, 0.75], size: [14.4, 1, 0.1], material: { role: "trim" } },
      { kind: "block", name: "Gallery rail", position: [8, 4, 15.25], size: [14.4, 1, 0.1], material: { role: "trim" } },
      { kind: "block", name: "Gallery rail", position: [0.75, 4, 1.4], size: [0.1, 1, 1.2], material: { role: "trim" } },
      { kind: "block", name: "Gallery rail", position: [0.75, 4, 9.6], size: [0.1, 1, 11.2], material: { role: "trim" } },
      { kind: "block", name: "Gallery rail", position: [15.25, 4, 6.4], size: [0.1, 1, 11.2], material: { role: "trim" } },
      { kind: "block", name: "Gallery rail", position: [15.25, 4, 14.6], size: [0.1, 1, 1.2], material: { role: "trim" } },
      { kind: "block", name: "Gallery stair", position: [8.55, 0, 3], size: [0.5, 0.25, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [8.05, 0, 3], size: [0.5, 0.5, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [7.55, 0, 3], size: [0.5, 0.75, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [7.05, 0, 3], size: [0.5, 1, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [6.55, 0, 3], size: [0.5, 1.25, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [6.05, 0, 3], size: [0.5, 1.5, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [5.55, 0, 3], size: [0.5, 1.75, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [5.05, 0, 3], size: [0.5, 2, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [4.55, 0, 3], size: [0.5, 2.25, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [4.05, 0, 3], size: [0.5, 2.5, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [3.55, 0, 3], size: [0.5, 2.75, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [3.05, 0, 3], size: [0.5, 3, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [2.55, 0, 3], size: [0.5, 3.25, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [2.05, 0, 3], size: [0.5, 3.5, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [1.55, 0, 3], size: [0.5, 3.75, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [1.05, 0, 3], size: [0.5, 4, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [7.45, 0, 13], size: [0.5, 0.25, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [7.95, 0, 13], size: [0.5, 0.5, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [8.45, 0, 13], size: [0.5, 0.75, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [8.95, 0, 13], size: [0.5, 1, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [9.45, 0, 13], size: [0.5, 1.25, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [9.95, 0, 13], size: [0.5, 1.5, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [10.45, 0, 13], size: [0.5, 1.75, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [10.95, 0, 13], size: [0.5, 2, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [11.45, 0, 13], size: [0.5, 2.25, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [11.95, 0, 13], size: [0.5, 2.5, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [12.45, 0, 13], size: [0.5, 2.75, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [12.95, 0, 13], size: [0.5, 3, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [13.45, 0, 13], size: [0.5, 3.25, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [13.95, 0, 13], size: [0.5, 3.5, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [14.45, 0, 13], size: [0.5, 3.75, 2], material: { role: "metal" } },
      { kind: "block", name: "Gallery stair", position: [14.95, 0, 13], size: [0.5, 4, 2], material: { role: "metal" } },
      { kind: "block", name: "Core plinth", position: [8, 0, 8], size: [5, 0.5, 5], material: { role: "metal" } },
      { kind: "block", name: "Core drum", position: [8, 0.5, 8], size: [3, 6, 3], material: "core.circuit", tint: "#6a7a8a" },
      { kind: "block", name: "Core rib", position: [8, 0.8, 6.45], size: [0.6, 5.4, 0.1], material: "core.glow_trim", tint: "#7fe0ff" },
      { kind: "block", name: "Core rib", position: [8, 0.8, 9.55], size: [0.6, 5.4, 0.1], material: "core.glow_trim", tint: "#7fe0ff" },
      { kind: "block", name: "Core rib", position: [6.45, 0.8, 8], size: [0.1, 5.4, 0.6], material: "core.glow_trim", tint: "#7fe0ff" },
      { kind: "block", name: "Core rib", position: [9.55, 0.8, 8], size: [0.1, 5.4, 0.6], material: "core.glow_trim", tint: "#7fe0ff" },
      { kind: "block", name: "Core cap", position: [8, 6.5, 8], size: [4, 0.5, 4], material: { role: "metal" } },
      { kind: "block", name: "Roof", position: [8, 7.6, 8], size: [23.5, 0.4, 23.5], material: { role: "roof" } },
      { kind: "prop", model: "prop.os_terminal", position: [3.2, 0, 8], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.os_terminal", position: [12.8, 0, 8], yaw: -1.570796, scale: 1 },
      { kind: "door", name: "South door", position: [8, 0, -4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "North door", position: [8, 0, 20], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "West door", position: [-4, 0, 8], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "East door", position: [20, 0, 8], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "West gallery door", position: [-4, 4, 8], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "door", name: "East gallery door", position: [20, 4, 8], yaw: 1.570796, style: { role: "door" }, auto: true },
      { kind: "light", position: [8, 3, 4.6], fixture: "none", color: "#7fe0ff", intensity: 1.3, range: 14 },
      { kind: "light", position: [8, 3, 11.4], fixture: "none", color: "#7fe0ff", intensity: 1.3, range: 14 },
      { kind: "light", position: [0, 7.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 0.9, range: 12 },
      { kind: "light", position: [16, 7.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 0.9, range: 12 },
      { kind: "light", position: [0, 7.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 0.9, range: 12 },
      { kind: "light", position: [16, 7.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 0.9, range: 12 }
    ]
  },
  // design: Two Long Ramps (one level over two cells each) wind up round a pair of railed Platforms on level 1; under the platforms a Room with arches on its outer sides, under the upper ramp a corridor out west. It can't be mirrored (the ramps): turn it.
  {
    id: "setpiece.ramp_junction",
    displayName: "Ramp Junction",
    family: "rampjunction",
    category: "Stairs & Overlooks",
    blurb: "Three levels meet: a long ramp from the ground to a railed junction deck on level 1, a second ramp on up to level 2, and an arched passage and a corridor under them at ground level: 3 × 2 cells, levels 0-2.",
    packs: ["military", "neon", "orbital", "snow", "imperial", "suburban", "harbor", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], levels: [0, 2] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 2, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" },
      { side: "N", cell: [2, 1], level: 0, kind: "opening" },
      { side: "E", cell: [2, 0], level: 0, kind: "opening" },
      { side: "E", cell: [2, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.ramp", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:W": "open", "1,0,1:E": "open", "0,0,1:S": "railing", "1,0,1:S": "railing" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.platform_rail", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:N": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.platform_rail", x: 2, y: 1, z: 1, rotation: 0, edges: { "0,0,0:W": "open", "0,0,0:S": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.ramp", x: 1, y: 1, z: 1, rotation: 2, edges: { "0,0,0:W": "open", "1,0,1:E": "arch", "0,0,0:S": "railing", "1,0,0:S": "railing", "0,0,1:S": "railing", "1,0,1:S": "railing", "0,0,1:N": "railing", "1,0,1:N": "railing" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "arch", "0,0,0:E": "arch", "0,0,0:N": "open", "0,0,0:W": "wall" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "open" } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "arch", "0,0,0:E": "arch", "0,0,0:S": "open", "0,0,0:W": "arch" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "open" } },
      { kind: "tile", tile: "core.corridor_clear", x: 1, y: 1, z: 0, rotation: 1, edges: { "0,0,0:S": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.corridor_clear", x: 0, y: 1, z: 0, rotation: 1, edges: { "0,0,0:N": "open", "0,0,0:S": "arch" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "stone" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "light", position: [16, 3.3, 4], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 9 },
      { kind: "light", position: [4, 3.3, 8], fixture: "strip", color: "#fff1d6", intensity: 0.7, range: 9 }
    ]
  },
  // design: The Reactor Hall tile with the Reactor Core prop; the east column is the airlock (a Corridor with a door at each end), the pump room and, over them, the control room: armoured windows west onto the hall's catwalk and east outside, its door onto the catwalk. It can't be mirrored (the hall's stair): turn it.
  {
    id: "setpiece.reactor_room",
    displayName: "Reactor Room",
    family: "reactor",
    category: "Industrial",
    blurb: "A two-storey reactor hall (the Reactor Hall, its core glowing in the middle, a catwalk all round) behind an airlock, with a pump room beside it and a control room over the airlock looking down through armoured glass: 3 × 2 cells.",
    packs: ["orbital", "military", "neon", "snow", "industrial"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], levels: [0, 1] },
    mirror: "none",
    roles: { glass: "reinforced" },
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "E", cell: [2, 0], level: 0, kind: "door" },
      { side: "N", cell: [2, 1], level: 0, kind: "door" }
    ],
    markers: [{ name: "airlock", kind: "doorPair", parts: [14, 15] }, { name: "reactor", kind: "spot", parts: [5] }],
    parts: [
      { kind: "tile", tile: "orbital.reactor_hall", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "door", "1,0,0:S": "wall", "0,0,0:W": "wall", "0,1,0:W": "wall", "0,1,0:N": "wall", "1,1,0:N": "wall", "1,0,0:E": "door", "1,1,0:E": "door", "0,0,1:S": "wall", "1,0,1:S": "wall", "0,0,1:W": "wall", "0,1,1:W": "wall", "0,1,1:N": "wall", "1,1,1:N": "wall", "1,0,1:E": "windows", "1,1,1:E": "door" }, glass: { "1,0,1:E": "reinforced" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.corridor_clear", x: 2, y: 0, z: 0, rotation: 1, edges: { "0,0,0:N": "door", "0,0,0:S": "door" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 0, rotation: 0, edges: { "0,0,0:N": "door", "0,0,0:E": "wall", "0,0,0:S": "wall", "0,0,0:W": "door" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "open", "0,0,0:E": "windows", "0,0,0:S": "wall", "0,0,0:W": "windows" }, glass: { "0,0,0:E": "reinforced", "0,0,0:W": "reinforced" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 1, z: 1, rotation: 0, edges: { "0,0,0:S": "open", "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:W": "door" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "prop", model: "prop.os_reactor_core", position: [4, 0, 4], yaw: 0, scale: 1 },
      { kind: "block", name: "Hall roof", position: [4, 7.6, 4], size: [15.5, 0.4, 15.5], material: { role: "roof" } },
      { kind: "prop", model: "prop.os_generator", position: [17.4, 0, 8.4], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.drum.steel", position: [13.2, 0, 10.8], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.drum.steel", position: [14.1, 0, 10.9], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.computer_bank", position: [17.9, 4, 1.8], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.computer_wide", position: [18.4, 4, 6.2], yaw: -1.570796, scale: 1 },
      { kind: "prop", model: "prop.computer", position: [13.8, 4, 0], yaw: 1.570796, scale: 1 },
      { kind: "door", name: "South door", position: [0, 0, -4], yaw: 0, style: "blast", auto: true },
      { kind: "door", name: "Airlock (outer)", position: [20, 0, 0], yaw: 1.570796, style: "blast", auto: true },
      { kind: "door", name: "Airlock (inner)", position: [12, 0, 0], yaw: 1.570796, style: "sliding", auto: true },
      { kind: "door", name: "Pump room door", position: [16, 0, 12], yaw: 0, style: "sliding", auto: true },
      { kind: "door", name: "Control room door", position: [12, 4, 8], yaw: 1.570796, style: "sliding", auto: true },
      { kind: "light", position: [4, 2.5, 4], fixture: "none", color: "#7fffb0", intensity: 1.5, range: 12 },
      { kind: "light", position: [4, 7.3, -1], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 10 },
      { kind: "light", position: [4, 7.3, 9], fixture: "ceiling", color: "#fff1d6", intensity: 0.8, range: 10 },
      { kind: "light", position: [16, 7.3, 4], fixture: "strip", color: "#fff1d6", intensity: 0.8, range: 8 },
      { kind: "light", position: [16, 3.3, 8], fixture: "ceiling", color: "#fff1d6", intensity: 0.7, range: 8 }
    ]
  },
  // design: MAP 21 (Iron Coast): free blocks on the standard grid, so bays line up east to west. Standing on the fire step a player's eyes clear the wall top (3.4 m) by about 0.3 m; on the beach the wall and its lip shut them out. Blocks only: on a beach, flatten the ground under it first.
  {
    id: "setpiece.sea_wall",
    displayName: "Sea Wall",
    family: "seawall",
    category: "Fortifications",
    blurb: "An 8 m bay of concrete sea wall, the sea to the south: a footing, a wall 3.4 m high with a stepped wave lip, a fire step 2 m up behind it to shoot over the top from, a stair up to it. Line bays up along a beach.",
    packs: ["military", "harbor", "snow"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "block", name: "Footing", position: [0, 0, -3.5], size: [8, 0.4, 1], material: { role: "stone" } },
      { kind: "block", name: "Sea wall", position: [0, 0, -2.2], size: [8, 3.4, 1.6], material: { role: "stone" } },
      { kind: "block", name: "Wave lip", position: [0, 3, -3.3], size: [8, 0.4, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Wave lip", position: [0, 2.6, -3.15], size: [8, 0.4, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Fire step", position: [0, 0, -0.4], size: [8, 2, 2], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 3.6], size: [1.5, 0.25, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 3.2], size: [1.5, 0.5, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 2.8], size: [1.5, 0.75, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 2.4], size: [1.5, 1, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 2], size: [1.5, 1.25, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 1.6], size: [1.5, 1.5, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 1.2], size: [1.5, 1.75, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 0.8], size: [1.5, 2, 0.4], material: { role: "stone" } },
      { kind: "prop", model: "prop.sandbag_wall_low", position: [-1.5, 2, -0.5], yaw: 0, scale: 1 }
    ]
  },
  // design: MAP 21 (Iron Coast) sea wall, breached: the Sea Wall's parts kept either side of the gap, and a rubble mound through it in 0.25 m steps from the beach to the land side, so players and bots go through without a jump. Place it in a line of Sea Walls.
  {
    id: "setpiece.sea_wall_breach",
    displayName: "Sea Wall (Breached)",
    family: "seawall",
    category: "Fortifications",
    blurb: "A bay of sea wall blown open: a gap 4.4 m wide with a rubble ramp you walk straight up and over, broken slabs and torn reinforcing either side; the fire step and its stair stay on the stubs.",
    packs: ["military", "harbor", "snow"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "block", name: "Footing", position: [-3.1, 0, -3.5], size: [1.8, 0.4, 1], material: { role: "stone" } },
      { kind: "block", name: "Sea wall", position: [-3.1, 0, -2.2], size: [1.8, 3.4, 1.6], material: { role: "stone" } },
      { kind: "block", name: "Wave lip", position: [-3.1, 3, -3.3], size: [1.8, 0.4, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Wave lip", position: [-3.1, 2.6, -3.15], size: [1.8, 0.4, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Fire step", position: [-3.1, 0, -0.4], size: [1.8, 2, 2], material: { role: "stone" } },
      { kind: "block", name: "Footing", position: [3.1, 0, -3.5], size: [1.8, 0.4, 1], material: { role: "stone" } },
      { kind: "block", name: "Sea wall", position: [3.1, 0, -2.2], size: [1.8, 3.4, 1.6], material: { role: "stone" } },
      { kind: "block", name: "Wave lip", position: [3.1, 3, -3.3], size: [1.8, 0.4, 0.6], material: { role: "stone" } },
      { kind: "block", name: "Wave lip", position: [3.1, 2.6, -3.15], size: [1.8, 0.4, 0.3], material: { role: "stone" } },
      { kind: "block", name: "Fire step", position: [3.1, 0, -0.4], size: [1.8, 2, 2], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 3.6], size: [1.5, 0.25, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 3.2], size: [1.5, 0.5, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 2.8], size: [1.5, 0.75, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 2.4], size: [1.5, 1, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 2], size: [1.5, 1.25, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 1.6], size: [1.5, 1.5, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 1.2], size: [1.5, 1.75, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Fire-step stair", position: [2.95, 0, 0.8], size: [1.5, 2, 0.4], material: { role: "stone" } },
      { kind: "block", name: "Rubble", position: [0, 0, -2.2], size: [4.4, 0.25, 3.6], material: { role: "stone" } },
      { kind: "block", name: "Rubble", position: [0, 0.25, -2.2], size: [3.2, 0.25, 2], material: { role: "stone" } },
      { kind: "block", name: "Broken slab", position: [-2.9, 0, 2.8], size: [1.6, 0.5, 1.2], material: { role: "stone" }, yaw: 0.35, roll: 0.3 },
      { kind: "block", name: "Torn reinforcing", position: [-2.1, 1.2, -2.2], size: [0.1, 1.6, 1.4], material: "core.rusty_metal", roll: 0.4 },
      { kind: "block", name: "Torn reinforcing", position: [2.1, 1, -2.2], size: [0.1, 1.8, 1.4], material: "core.rusty_metal", roll: -0.4 }
    ]
  },
  // design: Four Rooms: the lobby (its door south, the vault door north), the guard post (armoured windows onto the lobby, its own door onto the server floor) and two server rooms open to each other on a raised floor. The racks stand on the raised floor at 0.5 m.
  {
    id: "setpiece.server_vault",
    displayName: "Server Vault",
    family: "servervault",
    category: "Interiors",
    blurb: "A secure server floor behind a vault door: a lobby and a guard post behind armoured glass, then two rows of racks on a raised floor, a fire exit out the far side: 2 × 2 cells.",
    packs: ["neon", "orbital", "military", "suburban", "snow", "industrial", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "E", cell: [1, 1], level: 0, kind: "door" }
    ],
    markers: [{ name: "server_floor", kind: "spot", parts: [2, 3] }],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "door", "0,0,0:W": "wall", "0,0,0:E": "windows", "0,0,0:N": "door" }, glass: { "0,0,0:E": "reinforced" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:S": "wall", "0,0,0:E": "wall", "0,0,0:W": "windows", "0,0,0:N": "door" }, glass: { "0,0,0:W": "reinforced" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:S": "door", "0,0,0:W": "wall", "0,0,0:N": "wall", "0,0,0:E": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, edges: { "0,0,0:S": "door", "0,0,0:E": "door", "0,0,0:N": "wall", "0,0,0:W": "open" }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "metal" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof" } },
      { kind: "prop", model: "prop.computer_bank", position: [4, 0, 6.3], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.computer_bank", position: [4, 0, 9.7], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.computer_bank", position: [-2.1, 0, 9.4], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "prop.computer_bank", position: [10.1, 0, 9.4], yaw: 1.570796, scale: 1 },
      { kind: "prop", model: "kit.table.desk", position: [8, 0, -1.5], yaw: 3.141593, scale: 1 },
      { kind: "prop", model: "kit.seat.chair", position: [8, 0, -0.4], yaw: 0, scale: 1 },
      { kind: "prop", model: "prop.computer", position: [8, 0.8, -1.7], yaw: 3.141593, scale: 1 },
      { kind: "door", name: "Vault door", position: [0, 0, 4], yaw: 0, style: "vault", auto: true },
      { kind: "door", name: "Lobby door", position: [0, 0, -4], yaw: 0, style: "sliding", auto: true },
      { kind: "door", name: "Guard post door", position: [8, 0, 4], yaw: 0, style: "sliding", auto: true },
      { kind: "door", name: "Fire exit", position: [12, 0, 8], yaw: 1.570796, style: "blast", auto: true },
      { kind: "light", position: [0, 3.3, 0], fixture: "strip", color: "#e8f0ff", intensity: 0.8, range: 8 },
      { kind: "light", position: [8, 3.3, 0], fixture: "strip", color: "#e8f0ff", intensity: 0.7, range: 8 },
      { kind: "light", position: [0, 3.3, 8], fixture: "strip", color: "#8fc8ff", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 3.3, 8], fixture: "strip", color: "#8fc8ff", intensity: 0.9, range: 9 }
    ]
  },
  {
    id: "setpiece.skybridge_2",
    displayName: "Skybridge (2 cells)",
    family: "skybridge",
    category: "Bridges",
    blurb: "An enclosed bridge 2 cells long between two buildings' upper floors: windows down both sides, a roof, a door at each end, nothing underneath (streets pass below). Place it on level 1 or 2.",
    packs: ["collegiate", "gothic", "military", "neon", "snow", "suburban", "harbor", "orbital", "industrial", "urban"],
    footprint: { cells: [[0, 0], [0, 1]], levels: [0, 0] },
    mirror: "free",
    roles: { glass: "breakable" },
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:W": "windows", "0,0,0:S": "door", "0,0,0:N": "open" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:W": "windows", "0,0,0:S": "open", "0,0,0:N": "door" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "door", name: "South door", position: [0, 0, -4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "North door", position: [0, 0, 12], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "light", position: [0, 3.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [0, 3.3, 8], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 }
    ],
    markers: [{ name: "end_doors", kind: "doorPair", parts: [2, 3] }]
  },
  {
    id: "setpiece.skybridge_3",
    displayName: "Skybridge (3 cells)",
    family: "skybridge",
    category: "Bridges",
    blurb: "An enclosed bridge 3 cells long between two buildings' upper floors: windows down both sides, a roof, a door at each end, nothing underneath (streets pass below). Place it on level 1 or 2.",
    packs: ["collegiate", "gothic", "military", "neon", "snow", "suburban", "harbor", "orbital", "industrial", "urban"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2]], levels: [0, 0] },
    mirror: "free",
    roles: { glass: "breakable" },
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 2], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:W": "windows", "0,0,0:S": "door", "0,0,0:N": "open" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:W": "windows", "0,0,0:S": "open", "0,0,0:N": "open" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:W": "windows", "0,0,0:S": "open", "0,0,0:N": "door" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "door", name: "South door", position: [0, 0, -4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "North door", position: [0, 0, 20], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "light", position: [0, 3.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [0, 3.3, 8], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [0, 3.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 }
    ],
    markers: [{ name: "end_doors", kind: "doorPair", parts: [3, 4] }]
  },
  {
    id: "setpiece.skybridge_4",
    displayName: "Skybridge (4 cells)",
    family: "skybridge",
    category: "Bridges",
    blurb: "An enclosed bridge 4 cells long between two buildings' upper floors: windows down both sides, a roof, a door at each end, nothing underneath (streets pass below). Place it on level 1 or 2.",
    packs: ["collegiate", "gothic", "military", "neon", "snow", "suburban", "harbor", "orbital", "industrial", "urban"],
    footprint: { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], levels: [0, 0] },
    mirror: "free",
    roles: { glass: "breakable" },
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "door" },
      { side: "N", cell: [0, 3], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:W": "windows", "0,0,0:S": "door", "0,0,0:N": "open" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:W": "windows", "0,0,0:S": "open", "0,0,0:N": "open" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 2, z: 0, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:W": "windows", "0,0,0:S": "open", "0,0,0:N": "open" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 3, z: 0, rotation: 0, edges: { "0,0,0:E": "windows", "0,0,0:W": "windows", "0,0,0:S": "open", "0,0,0:N": "door" }, glass: { "0,0,0:E": { role: "glass" }, "0,0,0:W": { role: "glass" } }, surfaces: { floor: { role: "floor" }, walls: { role: "stone" }, solids: { role: "wood" }, underside: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "door", name: "South door", position: [0, 0, -4], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "door", name: "North door", position: [0, 0, 28], yaw: 0, style: { role: "door" }, auto: true },
      { kind: "light", position: [0, 3.3, 0], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [0, 3.3, 8], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [0, 3.3, 16], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 },
      { kind: "light", position: [0, 3.3, 24], fixture: "ceiling", color: "#fff1d6", intensity: 1, range: 10 }
    ],
    markers: [{ name: "end_doors", kind: "doorPair", parts: [4, 5] }]
  },
  {
    id: "setpiece.stair_tower_4",
    displayName: "Stair Tower (4 levels)",
    family: "stairtower",
    category: "Stairs",
    blurb: "Switchback stairs 4 levels up, 3 × 1 cells: a stairwell either side of a hall that has a landing on every level, arches out of the hall north and south on each one (into the stands' galleries).",
    packs: ["imperial", "desert", "medieval", "gothic", "military", "industrial", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0]], levels: [0, 4] },
    mirror: "none",
    ports: [
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 0], level: 1, kind: "opening" },
      { side: "S", cell: [1, 0], level: 1, kind: "opening" },
      { side: "N", cell: [1, 0], level: 2, kind: "opening" },
      { side: "S", cell: [1, 0], level: 2, kind: "opening" },
      { side: "N", cell: [1, 0], level: 3, kind: "opening" },
      { side: "S", cell: [1, 0], level: 3, kind: "opening" },
      { side: "N", cell: [1, 0], level: 4, kind: "opening" },
      { side: "S", cell: [1, 0], level: 4, kind: "opening" },
      { side: "N", cell: [2, 0], level: 0, kind: "opening" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 2, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 0, z: 3, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 2, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 3, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 4, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 4, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "window", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Stair roof", position: [16, 19.5, 0], size: [8, 0.5, 8], material: { role: "roof" } },
      { kind: "light", position: [8, 3.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 11.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 19.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 }
    ]
  },
  {
    id: "setpiece.stair_tower_6",
    displayName: "Stair Tower (6 levels)",
    family: "stairtower",
    category: "Stairs",
    blurb: "Switchback stairs 6 levels up, 3 × 1 cells: a stairwell either side of a hall that has a landing on every level, arches out of the hall north and south on each one (into the stands' galleries).",
    packs: ["imperial", "desert", "medieval", "gothic", "military", "industrial", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0]], levels: [0, 6] },
    mirror: "none",
    ports: [
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 0], level: 1, kind: "opening" },
      { side: "S", cell: [1, 0], level: 1, kind: "opening" },
      { side: "N", cell: [1, 0], level: 2, kind: "opening" },
      { side: "S", cell: [1, 0], level: 2, kind: "opening" },
      { side: "N", cell: [1, 0], level: 3, kind: "opening" },
      { side: "S", cell: [1, 0], level: 3, kind: "opening" },
      { side: "N", cell: [1, 0], level: 4, kind: "opening" },
      { side: "S", cell: [1, 0], level: 4, kind: "opening" },
      { side: "N", cell: [1, 0], level: 5, kind: "opening" },
      { side: "S", cell: [1, 0], level: 5, kind: "opening" },
      { side: "N", cell: [1, 0], level: 6, kind: "opening" },
      { side: "S", cell: [1, 0], level: 6, kind: "opening" },
      { side: "N", cell: [2, 0], level: 0, kind: "opening" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 2, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 0, z: 3, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 4, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 0, z: 5, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 2, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 3, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 4, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 5, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 6, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 6, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "window", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Stair roof", position: [16, 27.5, 0], size: [8, 0.5, 8], material: { role: "roof" } },
      { kind: "light", position: [8, 3.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 11.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 19.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 27.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 }
    ]
  },
  {
    id: "setpiece.stair_tower_8",
    displayName: "Stair Tower (8 levels)",
    family: "stairtower",
    category: "Stairs",
    blurb: "Switchback stairs 8 levels up, 3 × 1 cells: a stairwell either side of a hall that has a landing on every level, arches out of the hall north and south on each one (into the stands' galleries).",
    packs: ["imperial", "desert", "medieval", "gothic", "military", "industrial", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0]], levels: [0, 8] },
    mirror: "none",
    ports: [
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 0], level: 1, kind: "opening" },
      { side: "S", cell: [1, 0], level: 1, kind: "opening" },
      { side: "N", cell: [1, 0], level: 2, kind: "opening" },
      { side: "S", cell: [1, 0], level: 2, kind: "opening" },
      { side: "N", cell: [1, 0], level: 3, kind: "opening" },
      { side: "S", cell: [1, 0], level: 3, kind: "opening" },
      { side: "N", cell: [1, 0], level: 4, kind: "opening" },
      { side: "S", cell: [1, 0], level: 4, kind: "opening" },
      { side: "N", cell: [1, 0], level: 5, kind: "opening" },
      { side: "S", cell: [1, 0], level: 5, kind: "opening" },
      { side: "N", cell: [1, 0], level: 6, kind: "opening" },
      { side: "S", cell: [1, 0], level: 6, kind: "opening" },
      { side: "N", cell: [1, 0], level: 7, kind: "opening" },
      { side: "S", cell: [1, 0], level: 7, kind: "opening" },
      { side: "N", cell: [1, 0], level: 8, kind: "opening" },
      { side: "S", cell: [1, 0], level: 8, kind: "opening" },
      { side: "N", cell: [2, 0], level: 0, kind: "opening" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 0, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 0, z: 1, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 2, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 0, z: 3, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 4, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 0, z: 5, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 0, y: 0, z: 6, rotation: 2, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.stairwell", x: 2, y: 0, z: 7, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "wall", "0,0,0:S": "wall", "0,0,1:E": "window", "0,0,1:N": "window", "0,0,1:S": "window" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 2, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 3, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 4, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 5, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 6, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 7, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 8, rotation: 0, edges: { "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 2, y: 0, z: 0, rotation: 0, edges: { "0,0,0:E": "wall", "0,0,0:N": "arch_round", "0,0,0:S": "arch_round" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 8, rotation: 0, edges: { "0,0,0:N": "window", "0,0,0:S": "window", "0,0,0:W": "wall" }, surfaces: { floor: { role: "paving" }, walls: { role: "stone" }, solids: { role: "stone" }, trim: { role: "trim" }, roof: { role: "roof" } }, options: { facade: { role: "facade" }, ceiling: "roof" } },
      { kind: "block", name: "Stair roof", position: [16, 35.5, 0], size: [8, 0.5, 8], material: { role: "roof" } },
      { kind: "light", position: [8, 3.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 11.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 19.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 27.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 },
      { kind: "light", position: [8, 35.3, 0], fixture: "chandelier", color: "#ffd9a0", intensity: 0.9, range: 9 }
    ]
  },
  // design: New kit tiles (any map): Arena Pit, Arena Tiers and Arena Tiers (Corner), their floors 0.5 m apart down to 2 m, so on terrain they carve their own hollow (settle.ts terrainUnderFloors, as the sunken trenches). The tiers are 0.5 m (a jump up, a step down); each side has a stair of 0.25 m steps in its middle. The corner tile isn't its own mirror image (its tiers turn the corner), so the piece says mirror "none"; it is symmetric anyway.
  {
    id: "setpiece.sunken_arena",
    displayName: "Sunken Arena",
    family: "sunkenarena",
    category: "Arenas & Plazas",
    blurb: "A fighting pit 14 m square sunk 2 m into the ground, three tiers of steps down to it on every side, a stair down the middle of each, low walls and pillars on its floor: 3 × 3 cells.",
    packs: ["imperial", "military", "medieval", "desert", "jungle", "neon", "orbital", "collegiate", "gothic", "suburban", "harbor", "snow", "frontier", "urban"],
    footprint: { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], levels: [-1, 0] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 2], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [2, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 2], level: 0, kind: "opening" },
      { side: "W", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [2, 1], level: 0, kind: "opening" },
      { side: "S", cell: [2, 0], level: 0, kind: "opening" },
      { side: "N", cell: [2, 2], level: 0, kind: "opening" },
      { side: "W", cell: [0, 2], level: 0, kind: "opening" },
      { side: "E", cell: [2, 2], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.arena_pit", x: 1, y: 1, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_tiers", x: 1, y: 2, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_tiers", x: 2, y: 1, z: 0, rotation: 1, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_tiers", x: 1, y: 0, z: 0, rotation: 2, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_tiers", x: 0, y: 1, z: 0, rotation: 3, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_tiers_corner", x: 2, y: 2, z: 0, rotation: 0, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_tiers_corner", x: 2, y: 0, z: 0, rotation: 1, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_tiers_corner", x: 0, y: 0, z: 0, rotation: 2, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "tile", tile: "core.arena_tiers_corner", x: 0, y: 2, z: 0, rotation: 3, surfaces: { floor: { role: "paving" }, solids: { role: "stone" }, trim: { role: "trim" } } },
      { kind: "block", name: "Low wall", position: [8, -2, 4.8], size: [3.2, 1.1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Low wall", position: [8, -2, 11.2], size: [3.2, 1.1, 0.5], material: { role: "stone" } },
      { kind: "block", name: "Low wall", position: [4.8, -2, 8], size: [0.5, 1.1, 3.2], material: { role: "stone" } },
      { kind: "block", name: "Low wall", position: [11.2, -2, 8], size: [0.5, 1.1, 3.2], material: { role: "stone" } },
      { kind: "block", name: "Pillar", position: [5.5, -2, 10.5], size: [1, 3, 1], material: { role: "stone" } },
      { kind: "block", name: "Pillar", position: [10.5, -2, 5.5], size: [1, 3, 1], material: { role: "stone" } },
      { kind: "prop", model: "kit.crate.wood_long", position: [12.8, -2, 3.5], yaw: 0, scale: 1 },
      { kind: "prop", model: "kit.crate.wood_long", position: [3.5, -2, 12.8], yaw: 1.570796, scale: 1 }
    ]
  },
  {
    id: "setpiece.trench_straight",
    displayName: "Trench",
    family: "trench",
    category: "Trenches",
    blurb: "A straight fire bay of sunken trench (east–west): a fire step under the sandbag parapet on the south side, revetted walls, duckboards. Timber revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0]], levels: [-1, 0] },
    mirror: "free",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { role: "wood" } } },
      { kind: "prop", model: "prop.ammo_crate", position: [3.2, -0.75, -1.7], yaw: 0, scale: 1 }
    ]
  },
  {
    id: "setpiece.trench_straight_sandbag",
    displayName: "Trench (Sandbags)",
    family: "trench",
    category: "Trenches",
    blurb: "A straight fire bay of sunken trench (east–west): a fire step under the sandbag parapet on the south side, revetted walls, duckboards. Sandbag revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0]], levels: [-1, 0] },
    mirror: "free",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { material: "core.sandbags" } } },
      { kind: "prop", model: "prop.ammo_crate", position: [3.2, -0.75, -1.7], yaw: 0, scale: 1 }
    ]
  },
  {
    id: "setpiece.trench_bend",
    displayName: "Trench Bend",
    family: "trench",
    category: "Trenches",
    blurb: "The sunken trench turns from west to north, a fire step and parapet all round the outside of the bend. Timber revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0]], levels: [-1, 0] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk_corner", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { role: "wood" } } }
    ]
  },
  {
    id: "setpiece.trench_bend_sandbag",
    displayName: "Trench Bend (Sandbags)",
    family: "trench",
    category: "Trenches",
    blurb: "The sunken trench turns from west to north, a fire step and parapet all round the outside of the bend. Sandbag revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0]], levels: [-1, 0] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk_corner", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { material: "core.sandbags" } } }
    ]
  },
  {
    id: "setpiece.trench_junction",
    displayName: "Trench Junction",
    family: "trench",
    category: "Trenches",
    blurb: "The sunken trench runs east–west with a communication trench branching north; fire step along the south. Timber revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0]], levels: [-1, 0] },
    mirror: "free",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk_t", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { role: "wood" } } }
    ]
  },
  {
    id: "setpiece.trench_junction_sandbag",
    displayName: "Trench Junction (Sandbags)",
    family: "trench",
    category: "Trenches",
    blurb: "The sunken trench runs east–west with a communication trench branching north; fire step along the south. Sandbag revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0]], levels: [-1, 0] },
    mirror: "free",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk_t", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { material: "core.sandbags" } } }
    ]
  },
  {
    id: "setpiece.trench_end",
    displayName: "Trench End",
    family: "trench",
    category: "Trenches",
    blurb: "The sunken trench ends in timber steps up to the ground (east): the way in and out. Timber revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0]], levels: [-1, 0] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk_end", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { role: "wood" } } }
    ]
  },
  {
    id: "setpiece.trench_end_sandbag",
    displayName: "Trench End (Sandbags)",
    family: "trench",
    category: "Trenches",
    blurb: "The sunken trench ends in timber steps up to the ground (east): the way in and out. Sandbag revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0]], levels: [-1, 0] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk_end", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { material: "core.sandbags" } } }
    ]
  },
  {
    id: "setpiece.trench_jog",
    displayName: "Trench Jog",
    family: "trench",
    category: "Trenches",
    blurb: "The sunken trench jogs one cell north round a traverse (the ground at the south-east is left as it is): a bend, a bend and a fire bay. Turn it the other way for the next jog. Timber revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0], [0, 1], [1, 1]], levels: [-1, 0] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [1, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk_corner", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { role: "wood" } } },
      { kind: "tile", tile: "core.trench_sunk_corner", x: 0, y: 1, z: 0, rotation: 2, surfaces: { walls: { role: "wood" } } },
      { kind: "tile", tile: "core.trench_sunk", x: 1, y: 1, z: 0, rotation: 0, surfaces: { walls: { role: "wood" } } }
    ]
  },
  {
    id: "setpiece.trench_jog_sandbag",
    displayName: "Trench Jog (Sandbags)",
    family: "trench",
    category: "Trenches",
    blurb: "The sunken trench jogs one cell north round a traverse (the ground at the south-east is left as it is): a bend, a bend and a fire bay. Turn it the other way for the next jog. Sandbag revetment.",
    packs: ["military", "snow", "harbor", "frontier"],
    footprint: { cells: [[0, 0], [0, 1], [1, 1]], levels: [-1, 0] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [1, 1], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.trench_sunk_corner", x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { material: "core.sandbags" } } },
      { kind: "tile", tile: "core.trench_sunk_corner", x: 0, y: 1, z: 0, rotation: 2, surfaces: { walls: { material: "core.sandbags" } } },
      { kind: "tile", tile: "core.trench_sunk", x: 1, y: 1, z: 0, rotation: 0, surfaces: { walls: { material: "core.sandbags" } } }
    ]
  },
  {
    id: "setpiece.tunnel_lit_run",
    displayName: "Lit Tunnel Run",
    family: "tunnels",
    category: "Tunnels",
    blurb: "Three concrete tunnel modules in a row, north–south (24 m), a real light at each strip fixture: 3 lights. Buried like the modules; put a portal on each end.",
    footprint: { cells: [[0, 0], [0, 1], [0, 2]], levels: [0, 0] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 2], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.tunnel_concrete_straight", x: 0, y: 0, z: 0, rotation: 0 },
      { kind: "tile", tile: "core.tunnel_concrete_straight", x: 0, y: 1, z: 0, rotation: 0 },
      { kind: "tile", tile: "core.tunnel_concrete_straight", x: 0, y: 2, z: 0, rotation: 0 },
      { kind: "light", position: [0, 3.1, 0], fixture: "none", color: "#ffe6b8", intensity: 1, range: 9 },
      { kind: "light", position: [0, 3.1, 8], fixture: "none", color: "#ffe6b8", intensity: 1, range: 9 },
      { kind: "light", position: [0, 3.1, 16], fixture: "none", color: "#ffe6b8", intensity: 1, range: 9 }
    ]
  },
  {
    id: "setpiece.tunnel_shaft",
    displayName: "Tunnel Shaft",
    family: "tunnels",
    category: "Tunnels",
    blurb: "A tunnel module with a hatch to the surface and the ladder up to it (3.85 m, on the west wall), concrete or any family (Family in the inspector). For a tunnel a level under flat ground: the hatch comes out level with the ground.",
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.tunnel_concrete_shaft", x: 0, y: 0, z: 0, rotation: 0 },
      { kind: "ladder", position: [-1.75, 0, 0], yaw: 1.570796, height: 3.85, width: 0.9 }
    ]
  },
  {
    id: "setpiece.tunnel_riser",
    displayName: "Tunnel Riser",
    family: "tunnels",
    category: "Tunnels",
    blurb: "A capped concrete well joining a tunnel (south) to one a level up (north), the ladder between them (4 m) and a real light at the top: 1 light.",
    footprint: { cells: [[0, 0]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.tunnel_concrete_riser", x: 0, y: 0, z: 0, rotation: 0 },
      { kind: "ladder", position: [0, 0, 1.75], yaw: 3.141593, height: 4, width: 0.9 },
      { kind: "light", position: [0, 7, 0], fixture: "none", color: "#ffe6b8", intensity: 1, range: 9 }
    ]
  },
  {
    id: "setpiece.tunnel_lit_chamber",
    displayName: "Lit Tunnel Chamber",
    family: "tunnels",
    category: "Tunnels",
    blurb: "The 2 x 2 tunnel chamber (14 m inside, four columns, an opening on each side) with a real light under each outer fixture: 4 lights. Join tunnels to its openings, or close the rest (Close open ends).",
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 0] },
    mirror: "none",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 1], level: 0, kind: "opening" },
      { side: "E", cell: [1, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.tunnel_concrete_chamber", x: 0, y: 0, z: 0, rotation: 0 },
      { kind: "light", position: [4, 3.1, 0.5], fixture: "none", color: "#ffe6b8", intensity: 1, range: 10 },
      { kind: "light", position: [4, 3.1, 7.5], fixture: "none", color: "#ffe6b8", intensity: 1, range: 10 },
      { kind: "light", position: [0.5, 3.1, 4], fixture: "none", color: "#ffe6b8", intensity: 1, range: 10 },
      { kind: "light", position: [7.5, 3.1, 4], fixture: "none", color: "#ffe6b8", intensity: 1, range: 10 }
    ]
  },
  // design: The deck is 7.24 m wide and 2.56 m deep, against the cell's north edge, its top 0.3 m up: a 0.15 m step in front, so a player walks up and down without jumping and the house's door at ground level stays in reach. Posts 0.2 m square (a block is at least that wide) carry a roof tilted 12 degrees, high at the house, 2.9 m over the deck at its eaves. The rail is eight Board Fence panels (pickets), 1.2 m: cover for a crouching player on the deck. Wood and roof are roles.
  {
    id: "setpiece.porch",
    displayName: "Porch",
    family: "urban",
    category: "Town",
    blurb: "A covered porch for the front of a house, one cell: a plank deck one step up (two low risers, walked both ways), four posts, a picket rail with a gap at the steps and a lean-to roof. The house stands to its north; turn it to suit.",
    packs: ["urban", "suburban"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    parts: [
      { kind: "block", position: [0, 0, 2.72], size: [7.24, 0.3, 2.56], material: { role: "wood" } },
      { kind: "block", position: [0, 0, 1.14], size: [1.8, 0.15, 0.6], material: { role: "wood" } },
      { kind: "block", position: [-3.52, 0.3, 1.56], size: [0.2, 2.64, 0.2], material: { role: "wood" } },
      { kind: "block", position: [-1, 0.3, 1.56], size: [0.2, 2.64, 0.2], material: { role: "wood" } },
      { kind: "block", position: [1, 0.3, 1.56], size: [0.2, 2.64, 0.2], material: { role: "wood" } },
      { kind: "block", position: [3.52, 0.3, 1.56], size: [0.2, 2.64, 0.2], material: { role: "wood" } },
      { kind: "prop", position: [-2.84, 0.3, 1.56], model: "kit.fence.board", yaw: 0, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [-1.68, 0.3, 1.56], model: "kit.fence.board", yaw: 0, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [1.68, 0.3, 1.56], model: "kit.fence.board", yaw: 0, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [2.84, 0.3, 1.56], model: "kit.fence.board", yaw: 0, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [-3.52, 0.3, 2.24], model: "kit.fence.board", yaw: 1.571, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [-3.52, 0.3, 3.4], model: "kit.fence.board", yaw: 1.571, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [3.52, 0.3, 2.24], model: "kit.fence.board", yaw: 1.571, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [3.52, 0.3, 3.4], model: "kit.fence.board", yaw: 1.571, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "block", position: [0, 3.1, 2.3], size: [7.6, 0.14, 3.3], material: { role: "roof" }, pitch: 0.20944 }
    ]
  },
  // design: 4.2 m wide, 1.55 m deep, the canopy 2.45 m up with a slight fall to the back. The three panes are glass blocks (the glass role: breakable in a town, so shots open it; players do not pass an unbroken pane). Platform Seats from the town pack and a Bus Stop Sign (kit.street.bus_stop: a pole with a flag, a plain picture of a bus, no words or marks), which took the place of the street-name sign that stood there (the same part, in the same place). Posts and canopy are the metal role.
  {
    id: "setpiece.bus_shelter",
    displayName: "Bus Shelter",
    family: "urban",
    category: "Town",
    blurb: "A bus stop, one cell: a steel canopy on four posts, glass at the back and both ends (it shatters when shot), a row of seats under it and a stop sign beside it. Open to the south.",
    packs: ["urban", "suburban"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    parts: [
      { kind: "block", position: [-2, 0, 1.3], size: [0.2, 2.45, 0.2], material: { role: "metal" } },
      { kind: "block", position: [-2, 0, -0.05], size: [0.2, 2.45, 0.2], material: { role: "metal" } },
      { kind: "block", position: [2, 0, 1.3], size: [0.2, 2.45, 0.2], material: { role: "metal" } },
      { kind: "block", position: [2, 0, -0.05], size: [0.2, 2.45, 0.2], material: { role: "metal" } },
      { kind: "block", position: [0, 0.25, 1.3], size: [3.9, 2.05, 0.06], material: null, trigger: "logic", respawnSeconds: null, glass: { role: "glass" } },
      { kind: "block", position: [-2, 0.25, 0.65], size: [0.06, 2.05, 1.2], yaw: 1.570796, material: null, trigger: "logic", respawnSeconds: null, glass: { role: "glass" } },
      { kind: "block", position: [2, 0.25, 0.65], size: [0.06, 2.05, 1.2], yaw: 1.570796, material: null, trigger: "logic", respawnSeconds: null, glass: { role: "glass" } },
      { kind: "prop", position: [0, 0, 0.85], model: "prop.mt_bench", yaw: 0, scale: 1, solid: true, tint: null },
      { kind: "prop", position: [3.1, 0, -0.3], model: "kit.street.bus_stop", yaw: 0, scale: 1, solid: true, tint: null },
      { kind: "block", position: [0, 2.45, 0.55], size: [4.5, 0.12, 2], material: { role: "metal" }, pitch: -0.087266 }
    ]
  },
  // design: Two Platforms (the deck's south wall style Half Wall, 1.1 m: cover to crouch behind, shot over standing), both floored with Parking Bays (kept in every look). Columns 0.6 m square under the deck's west edge, so a row of bays has one pair every 8 m; the last bay's east edge hangs free. Columns and parapet are the trim role (pale concrete in a town).
  {
    id: "setpiece.parking_deck_bay",
    displayName: "Parking Deck Bay",
    family: "urban",
    category: "Town",
    blurb: "One bay of a parking deck, one cell, two levels: marked bays on the ground and on an open deck 4 m up, on two columns, a half-wall parapet along its south side, two bollards. Place bays side by side; the Parking Deck Ramp climbs to them.",
    packs: ["urban", "industrial"],
    footprint: { cells: [[0, 0]], levels: [0, 1] },
    mirror: "free",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [0, 0], level: 1, kind: "opening" },
      { side: "E", cell: [0, 0], level: 1, kind: "opening" },
      { side: "W", cell: [0, 0], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.platform", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { material: "core.parking_bays", tint: null } } },
      { kind: "tile", tile: "core.platform", x: 0, y: 0, z: 1, rotation: 0, surfaces: { floor: { material: "core.parking_bays", tint: null }, walls: { role: "trim" } }, edges: { "0,0,0:S": "half" } },
      { kind: "block", position: [-3.7, 0, -2.4], size: [0.6, 3.5, 0.6], material: { role: "trim" } },
      { kind: "block", position: [-3.7, 0, 2.4], size: [0.6, 3.5, 0.6], material: { role: "trim" } },
      { kind: "prop", position: [-3.7, 0, -1.5], model: "kit.barrier.bollard", yaw: 0, scale: 1, solid: true, tint: null },
      { kind: "prop", position: [-3.7, 0, 1.5], model: "kit.barrier.bollard", yaw: 0, scale: 1, solid: true, tint: null }
    ]
  },
  // design: A tilted block (MapMaker's Roll, 16 degrees), 7 m wide, 6.5 m between its parapets: it leaves the ground 1.65 m inside the west edge and reaches 4.0 m 0.4 m short of the east edge, where a level strip carries on to the edge. Walked up and down on foot and by the vehicle probe (setPiecesUrban.test.ts). The parapets are 1 m, tilted with it. The footprint claims the level above as well (the parapets' heads stand in it). Open underneath: the space under the slab is walked into from either side and narrows to nothing, never shut. The slab and the ground under it are asphalt in every look.
  {
    id: "setpiece.parking_deck_ramp",
    displayName: "Parking Deck Ramp",
    family: "urban",
    category: "Town",
    blurb: "A ramp up to a parking deck, two cells: an asphalt slab climbing east from the ground to 4 m, a parapet each side, two columns under its head. Its top meets a Parking Deck Bay (or any floor one level up) placed against its east end.",
    packs: ["urban", "industrial"],
    footprint: { cells: [[0, 0], [1, 0]], levels: [0, 1] },
    mirror: "free",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "E", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.platform", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { material: "core.pbr_asphalt", tint: null } } },
      { kind: "tile", tile: "core.platform", x: 1, y: 0, z: 0, rotation: 0, surfaces: { floor: { material: "core.pbr_asphalt", tint: null } } },
      { kind: "block", position: [10.4, 0, -2.9], size: [0.5, 3.25, 0.5], material: { role: "trim" } },
      { kind: "block", position: [10.4, 0, 2.9], size: [0.5, 3.25, 0.5], material: { role: "trim" } },
      { kind: "block", position: [4.68, 1.608, 0], size: [14.5, 0.4, 7], material: "core.pbr_asphalt", roll: 0.279253 },
      { kind: "block", position: [11.7, 3.6, 0], size: [0.6, 0.4, 7], material: "core.pbr_asphalt" },
      { kind: "block", position: [4.487, 1.981, -3.375], size: [14.5, 1, 0.25], material: { role: "trim" }, roll: 0.279253 },
      { kind: "block", position: [4.487, 1.981, 3.375], size: [14.5, 1, 0.25], material: { role: "trim" }, roll: 0.279253 }
    ]
  },
  // design: A Room with every wall style Open, the Column rows layout and a roof slab; floor and columns the trim role (pale concrete in a town). Walk and shoot through it in every direction; the columns (0.7 m) are the cover.
  {
    id: "setpiece.concrete_frame",
    displayName: "Concrete Frame",
    family: "urban",
    category: "Town",
    blurb: "A bare concrete frame, one cell, one storey: a slab on four columns, every side open, a cable spool and a pallet left on the floor. Place frames side by side for a building site.",
    packs: ["urban", "industrial", "military"],
    footprint: { cells: [[0, 0]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "N", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [0, 0], level: 0, kind: "opening" },
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.room", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "trim" }, solids: { role: "trim" } }, edges: { "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, options: { layout: "column_rows", ceiling: "roof" } },
      { kind: "prop", position: [2.6, 0, -0.2], model: "kit.spool.cable", yaw: 0.349, scale: 1, solid: true, tint: null },
      { kind: "prop", position: [-2.7, 0, 2.9], model: "prop.pallet", yaw: 0, scale: 1, solid: true, tint: null }
    ]
  },
  // design: Open Stairs and two Rooms, one over the other, as the Concrete Frame. The upper floor is reached by the stair and left by it or by dropping 4 m off an open side.
  {
    id: "setpiece.concrete_frame_2",
    displayName: "Concrete Frame (2 storeys)",
    family: "urban",
    category: "Town",
    blurb: "A bare concrete frame of two storeys with its stair, two cells: Open Stairs climb east onto the upper floor of a two-storey frame, slabs on columns, every side open (mind the edge). A site fence panel on the ground floor.",
    packs: ["urban", "industrial", "military"],
    footprint: { cells: [[0, 0], [1, 0]], levels: [0, 1] },
    mirror: "none",
    ports: [
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 0], level: 0, kind: "opening" },
      { side: "E", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 0], level: 1, kind: "opening" },
      { side: "E", cell: [1, 0], level: 1, kind: "opening" },
      { side: "S", cell: [1, 0], level: 1, kind: "opening" }
    ],
    parts: [
      { kind: "tile", tile: "core.stairs_open", x: 0, y: 0, z: 0, rotation: 0, surfaces: { solids: { role: "trim" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "trim" }, solids: { role: "trim" } }, edges: { "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, options: { layout: "column_rows", ceiling: "roof" } },
      { kind: "tile", tile: "core.room", x: 1, y: 0, z: 1, rotation: 0, surfaces: { floor: { role: "trim" }, solids: { role: "trim" } }, edges: { "0,0,0:N": "open", "0,0,0:E": "open", "0,0,0:S": "open", "0,0,0:W": "open" }, options: { layout: "column_rows", ceiling: "roof" } },
      { kind: "prop", position: [8.2, 0, 2.9], model: "kit.fence.site_panel", yaw: 0, scale: 1, solid: true, tint: null }
    ]
  },
  // design: Reshaped (it was a ring of Round Arcades under a stepped slab roof, which read as a squat concrete pavilion). The stage is four plank blocks turned 0, 45, 90 and 135 degrees, which together make an octagon 9 m across its flats; their tops are 1 cm apart, so no two share a plane. A step 0.25 m high stands at the north, east, south and west sides (two rises of 0.25 m, walked without jumping). Eight posts 0.2 m square (a block is at least that wide) stand just inside the corners; a Town Fence panel (pickets, 2.9 m long and 1.1 m high) closes each diagonal side. The roof is four thin slabs tilted 22 degrees, each high along the middle and low at its outer edge and turned to one side, so they cross: a ridge runs out to a gable peak over each open side (4.8 m) and the corners come down to 2.6 m over the railed sides, outside the stage. Blocks cannot make a cone or a hipped roof; this is the pitched roof they can make. The posts meet the lower slab. Wood, metal (the posts) and roof are roles. 24 parts.
  {
    id: "setpiece.bandstand",
    displayName: "Bandstand",
    family: "urban",
    category: "Town",
    blurb: "A bandstand for a park or a square, 2 x 2 cells: an eight-sided plank stage 0.5 m up with a step on four sides, slender posts, a picket rail between them, and a light pitched roof with a gable over each way in.",
    packs: ["urban", "suburban", "gothic"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 1] },
    mirror: "free",
    parts: [
      { kind: "block", position: [4, 0, 4], size: [9, 0.5, 3.728], material: { role: "wood" } },
      { kind: "block", position: [4, 0, 4], size: [9, 0.49, 3.728], yaw: 0.785, material: { role: "wood" } },
      { kind: "block", position: [4, 0, 4], size: [9, 0.48, 3.728], yaw: 1.571, material: { role: "wood" } },
      { kind: "block", position: [4, 0, 4], size: [9, 0.47, 3.728], yaw: 2.356, material: { role: "wood" } },
      { kind: "block", position: [4, 0, 8.85], size: [2.6, 0.25, 0.7], material: { role: "wood" } },
      { kind: "block", position: [8.85, 0, 4], size: [0.7, 0.25, 2.6], material: { role: "wood" } },
      { kind: "block", position: [4, 0, -0.85], size: [2.6, 0.25, 0.7], material: { role: "wood" } },
      { kind: "block", position: [-0.85, 0, 4], size: [0.7, 0.25, 2.6], material: { role: "wood" } },
      { kind: "block", position: [5.76, 0.47, 8.25], size: [0.2, 2.54, 0.2], material: { role: "metal" } },
      { kind: "block", position: [8.25, 0.47, 5.76], size: [0.2, 2.54, 0.2], material: { role: "metal" } },
      { kind: "block", position: [8.25, 0.47, 2.24], size: [0.2, 2.54, 0.2], material: { role: "metal" } },
      { kind: "block", position: [5.76, 0.47, -0.25], size: [0.2, 2.54, 0.2], material: { role: "metal" } },
      { kind: "block", position: [2.24, 0.47, -0.25], size: [0.2, 2.54, 0.2], material: { role: "metal" } },
      { kind: "block", position: [-0.25, 0.47, 2.24], size: [0.2, 2.54, 0.2], material: { role: "metal" } },
      { kind: "block", position: [-0.25, 0.47, 5.76], size: [0.2, 2.54, 0.2], material: { role: "metal" } },
      { kind: "block", position: [2.24, 0.47, 8.25], size: [0.2, 2.54, 0.2], material: { role: "metal" } },
      { kind: "prop", position: [7.041, 0.47, 7.041], model: "kit.fence.town", yaw: 2.356, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [7.041, 0.47, 0.959], model: "kit.fence.town", yaw: 0.785, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [0.959, 0.47, 0.959], model: "kit.fence.town", yaw: 2.356, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [0.959, 0.47, 7.041], model: "kit.fence.town", yaw: 0.785, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "block", position: [4, 3.64, 6.7], size: [10.8, 0.1, 5.824], material: { role: "roof" }, pitch: -0.383972 },
      { kind: "block", position: [6.7, 3.64, 4], size: [10.8, 0.1, 5.824], yaw: 1.571, material: { role: "roof" }, pitch: -0.383972 },
      { kind: "block", position: [4, 3.64, 1.3], size: [10.8, 0.1, 5.824], yaw: 3.142, material: { role: "roof" }, pitch: -0.383972 },
      { kind: "block", position: [1.3, 3.64, 4], size: [10.8, 0.1, 5.824], yaw: -1.571, material: { role: "roof" }, pitch: -0.383972 }
    ]
  },
  // design: Two Rooms open to each other (wall styles Shopfront with glass and Door at the front, a doorway at the back of the second), a roof, the facade role; two Platforms of paving in front, which the awnings (no collision) and the sign hang over. The door is the door role, opening as a player comes close. Floors, facade, glass, door and paving are roles.
  {
    id: "setpiece.shop_unit",
    displayName: "Shop Unit",
    family: "urban",
    category: "Town",
    blurb: "A small shop and its pavement, 2 x 2 cells: a front of glass that shatters under striped awnings, a door beside it under a lit sign, a counter and a shelf inside, a back door; a newspaper box and two bollards outside. Street to the south.",
    packs: ["urban", "suburban"],
    footprint: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], levels: [0, 0] },
    mirror: "free",
    ports: [
      { side: "S", cell: [0, 0], level: 0, kind: "opening" },
      { side: "W", cell: [0, 0], level: 0, kind: "opening" },
      { side: "E", cell: [1, 0], level: 0, kind: "opening" },
      { side: "S", cell: [1, 0], level: 0, kind: "opening" },
      { side: "N", cell: [1, 1], level: 0, kind: "door" }
    ],
    parts: [
      { kind: "tile", tile: "core.platform", x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.platform", x: 1, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: "paving" } } },
      { kind: "tile", tile: "core.room", x: 0, y: 1, z: 0, rotation: 0, surfaces: { floor: { role: "floor" } }, edges: { "0,0,0:N": "wall", "0,0,0:W": "wall", "0,0,0:S": "shopfront" }, glass: { "0,0,0:S": { role: "glass" } }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "tile", tile: "core.room", x: 1, y: 1, z: 0, rotation: 0, surfaces: { floor: { role: "floor" } }, edges: { "0,0,0:N": "door", "0,0,0:E": "wall", "0,0,0:W": "open", "0,0,0:S": "door" }, options: { ceiling: "roof", facade: { role: "facade" } } },
      { kind: "door", position: [8, 0, 4], yaw: 0, style: { role: "door" }, startOpen: false, locked: false, auto: true },
      { kind: "prop", position: [-1, 0, 9], model: "kit.stall.counter", yaw: 1.571, scale: 1, solid: true, tint: null },
      { kind: "prop", position: [1.6, 0, 6.6], model: "kit.shelf.gondola", yaw: 0, scale: 1, solid: true, tint: null },
      { kind: "prop", position: [4.5, 0, 3.2], model: "kit.street.newsbox", yaw: 0, scale: 1, solid: true, tint: null },
      { kind: "prop", position: [-3, 0, -3.4], model: "kit.barrier.bollard", yaw: 0, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [3, 0, -3.4], model: "kit.barrier.bollard", yaw: 0, scale: 1, solid: true, variant: 1, tint: null },
      { kind: "prop", position: [-1.6, 3, 2.85], model: "kit.shop.awning", yaw: 3.142, scale: 1, solid: true, tint: null },
      { kind: "prop", position: [1.6, 3, 2.85], model: "kit.shop.awning", yaw: 3.142, scale: 1, solid: true, tint: null },
      { kind: "light", position: [8, 3.5, 3.49], yaw: 3.142, color: "#ff4fd8", intensity: 1.2, range: 8, fixture: "sign", text: "OPEN" }
    ]
  }
];
const SET_PIECE_PACKS = [
  // design: St. John's (theme Castle Keep), in the materials its halls are built of (maps/st_johns.json: 922 wall blocks of warm grey Grey Stone Blocks, 865 of dressed stone): grey lannonstone walls (dolomite, laid as rubble ashlar), dressed limestone trim, granite setts under the arches, oak floors, doors and beams, slate roofs, battlements (the Collegiate stone facade: lannonstone with a dressed limestone plinth, string course, hood moulds and pinnacles; the Argonne Gate is castellated).
  { id: "collegiate", displayName: "Collegiate Gothic", themes: ["core.castle"], roles: { stone: { material: "core.pbr_collegiate_rubble", tint: "#c8cad2" }, trim: { material: "core.stone_trim", tint: "#d8d3c6" }, floor: { material: "core.pbr_floorboards" }, paving: { material: "core.road_setts" }, roof: { material: "core.pbr_slate_roof" }, wood: { material: "core.oak_beam" }, metal: { material: "core.pbr_steel", tint: "#5a5c60" }, facade: "collegiate_stone", door: "oak", glass: "breakable" } },
  { id: "gothic", displayName: "Gothic Estate", stylePack: "gothic", themes: ["core.gothic_estate", "core.manor"], roles: { stone: { material: "core.pbr_castle_stone", tint: "#9a9aa4" }, trim: { material: "core.stone_trim" }, floor: { material: "core.pbr_floorboards" }, paving: { material: "core.pbr_mossy_cobble" }, roof: { material: "core.pbr_slate_roof" }, wood: { material: "core.dark_wood" }, metal: { material: "core.brass" }, facade: "gothic_stone", door: "oak", glass: "breakable" } },
  { id: "medieval", displayName: "Medieval Village", stylePack: "medieval", themes: ["core.medieval"], roles: { stone: { material: "core.pbr_castle_stone", tint: "#c8c2b0" }, trim: { material: "core.oak_beam" }, floor: { material: "core.pbr_floorboards" }, paving: { material: "core.cobblestones" }, roof: { material: "core.roof_tiles_red" }, wood: { material: "core.oak_beam" }, metal: { material: "core.pbr_steel", tint: "#5a5c60" }, facade: "timber_frame", door: "oak", glass: "none" } },
  { id: "imperial", displayName: "Imperial Arena", stylePack: "imperial", themes: ["core.imperial", "core.temple"], roles: { stone: { material: "core.pbr_limestone" }, trim: { material: "core.pbr_white_marble" }, floor: { material: "core.pbr_travertine" }, paving: { material: "core.pbr_travertine", tint: "#d8c8b0" }, roof: { material: "core.pbr_roof" }, wood: { material: "core.pbr_walnut" }, metal: { material: "core.brass" }, facade: "roman", door: "oak", glass: "none" } },
  { id: "military", displayName: "Military Compound", stylePack: "military", themes: ["core.military", "core.bunker"], roles: { stone: { material: "core.pbr_bunker_panels" }, trim: { material: "core.pbr_steel", tint: "#a8aca8" }, floor: { material: "core.pbr_concrete_dark", tint: "#b4b0a6" }, paving: { material: "core.pbr_concrete" }, roof: { material: "core.pbr_concrete" }, wood: { material: "core.crate_wood" }, metal: { material: "core.pbr_steel" }, facade: "concrete", door: "blast", glass: "reinforced" } },
  { id: "frontier", displayName: "Frontier Dust", stylePack: "frontier", themes: ["core.frontier", "core.saloon", "core.adobe"], roles: { stone: { material: "core.pbr_weathered_siding" }, trim: { material: "core.pbr_charred_wood" }, floor: { material: "core.pbr_weathered_planks" }, paving: { material: "core.pbr_dusty_road" }, roof: { material: "core.pbr_weathered_planks" }, wood: { material: "core.pbr_planks" }, metal: { material: "core.pbr_rusted_plate" }, facade: "false_front", door: "saloon", glass: "breakable" } },
  { id: "orbital", displayName: "Orbital Station", stylePack: "orbital", themes: ["core.orbital", "core.station"], roles: { stone: { material: "core.orbital_panel" }, trim: { material: "core.glow_trim" }, floor: { material: "core.grate", tint: "#b8c2cc" }, paving: { material: "core.pbr_tread_plate" }, roof: { material: "core.orbital_panel", tint: "#c8d0d8" }, wood: { material: "core.pbr_white_panel" }, metal: { material: "core.pbr_white_panel" }, facade: "hull", door: "sliding", glass: "reinforced" } },
  { id: "jungle", displayName: "Jungle Ruins", stylePack: "jungle", themes: ["core.jungle_temple", "core.ancient_temple", "core.ruins"], roles: { stone: { material: "core.carved_stone" }, trim: { material: "core.temple_sandstone" }, floor: { material: "core.mossy_stone" }, paving: { material: "core.pbr_mossy_cobble" }, roof: { material: "core.palm_thatch" }, wood: { material: "core.mossy_planks" }, metal: { material: "core.gold_leaf" }, facade: "temple", door: "oak", glass: "none" } },
  { id: "neon", displayName: "Neon Megacity", stylePack: "neon", themes: ["core.neon_megacity", "core.neon"], roles: { stone: { material: "core.pbr_concrete_dark", tint: "#8a80a0" }, trim: { material: "core.neon_tube" }, floor: { material: "core.pbr_terrazzo" }, paving: { material: "core.pbr_wet_asphalt" }, roof: { material: "core.pbr_concrete_dark" }, wood: { material: "core.pbr_steel" }, metal: { material: "core.pbr_steel" }, facade: "neon", door: "sliding", glass: "reinforced" } },
  { id: "suburban", displayName: "Suburban Chaos", stylePack: "suburban", themes: ["core.suburban", "core.garden"], roles: { stone: { material: "core.pbr_brick_red" }, trim: { material: "core.paint_matte", tint: "#f4f2ec" }, floor: { material: "core.oak_planks" }, paving: { material: "core.pbr_hex_paving" }, roof: { material: "core.pbr_slate_roof" }, wood: { material: "core.pbr_clapboard" }, metal: { material: "core.pbr_steel" }, facade: "suburban_brick", door: "oak", glass: "breakable" } },
  { id: "desert", displayName: "Desert City", stylePack: "desert", themes: ["core.desert_city", "core.egypt", "core.desert"], roles: { stone: { material: "core.ashlar" }, trim: { material: "core.sandstone_tiles", tint: "#e8d8b8" }, floor: { material: "core.sandstone_tiles" }, paving: { material: "core.worn_paving" }, roof: { material: "core.stucco", tint: "#f2e6cc" }, wood: { material: "core.cedar" }, metal: { material: "core.brass" }, facade: "desert_ashlar", door: "oak", glass: "none" } },
  { id: "harbor", displayName: "Coastal Harbor", stylePack: "harbor", themes: ["core.coastal", "core.harbour"], roles: { stone: { material: "core.quay_granite" }, trim: { material: "core.harbour_paint" }, floor: { material: "core.pier_decking" }, paving: { material: "core.harbour_setts" }, roof: { material: "core.pbr_slate_roof" }, wood: { material: "core.tarred_boards" }, metal: { material: "core.rusty_corrugated" }, facade: "harbour_render", door: "oak", glass: "breakable" } },
  { id: "snow", displayName: "Snow Outpost", stylePack: "snow", themes: ["core.snow_outpost", "core.arctic"], roles: { stone: { material: "core.prefab_red" }, trim: { material: "core.prefab_white" }, floor: { material: "core.steel_grating" }, paving: { material: "core.packed_snow" }, roof: { material: "core.snowy_concrete" }, wood: { material: "core.prefab_white" }, metal: { material: "core.pbr_steel", tint: "#b8c0c8" }, facade: "prefab", door: "blast", glass: "reinforced" } },
  { id: "industrial", displayName: "Industrial Factory", stylePack: "industrial", themes: ["core.industrial"], roles: { stone: { material: "core.pbr_grey_corrugated", tint: "#c8ccd0" }, trim: { material: "core.pbr_steel", tint: "#d8b040" }, floor: { material: "core.pbr_concrete_dark", tint: "#b0aca4" }, paving: { material: "core.pbr_concrete" }, roof: { material: "core.pbr_grey_corrugated", tint: "#9aa0a8" }, wood: { material: "core.crate_wood" }, metal: { material: "core.pbr_rusted_plate" }, facade: "corrugated", door: "blast", glass: "reinforced" } },
  // design: Tileset 11 (docs/map-briefs/urban/URBAN_PLAN.md, A2): an ordinary present-day town: old brick walls with pale concrete bands and sills, terrazzo floors, grey pavers, flat dark concrete roofs, plank and steel fittings, the brick facade, a wooden door, glass that breaks. It is the default for no theme (`themes` is empty): maps in City Block, Factory and Research Lab place set pieces with no pack named, and those keep the look their theme paints. A set piece takes this look when it is placed with the Urban & Civilian pack picked, or when its inspector names it.
  { id: "urban", displayName: "Urban & Civilian", stylePack: "urban", themes: [], roles: { stone: { material: "core.pbr_brick_old" }, trim: { material: "core.pbr_concrete", tint: "#d6d2c8" }, floor: { material: "core.pbr_terrazzo" }, paving: { material: "core.pbr_hex_paving", tint: "#c4c0b8" }, roof: { material: "core.pbr_concrete_dark" }, wood: { material: "core.pbr_planks" }, metal: { material: "core.pbr_steel", tint: "#7c8088" }, facade: "brick", door: "oak", glass: "breakable" } }
];
const SET_PIECE_TILE_ALIASES = [
  // design: The Catwalk Gantry (1 x 2 cells, levels 0-1: stairs up to a railed catwalk 4 m up on legs, meeting the level above at its north end) as the Catwalk Bridge (Up): the same cells, levels and ways in, open ground under the deck; its stair 4 m wide (the gantry's 2.4 m) and its deck 3 m (2.4 m).
  { tile: "military.gantry", piece: "setpiece.catwalk_bridge_2", since: "2026-11-08" }
];
let library;
function builtInSetPieces() {
  return library ??= {
    pieces: new Map(SET_PIECE_DEFS.map((d) => {
      const def = SetPieceDefinition.parse(d);
      return [def.id, def];
    })),
    packs: new Map(SET_PIECE_PACKS.map((p) => [p.id, { ...p, roles: SetPieceRoleValues.parse(p.roles) }]))
  };
}
export {
  stairExits as $,
  stairwells as A,
  BAY as B,
  wellBays as C,
  bayKey as D,
  stairArrival as E,
  passable as F,
  edgeAt as G,
  stairApproach as H,
  gridEdgeOf as I,
  canonicalEdgeKey as J,
  isOutline as K,
  sortRecord as L,
  ceilingBays as M,
  stairBays as N,
  cornerBays as O,
  openingRefusal as P,
  sameExitKinds as Q,
  ROLE_THEME_SLOT as R,
  SET_PIECE_TILE_ALIASES as S,
  isBuilding as T,
  gridEdgeKey as U,
  parseEdgeKey as V,
  nextAlong as W,
  gridEdgeBays as X,
  parseGridEdgeKey as Y,
  buildingDefinition as Z,
  OPPOSITE as _,
  setPieceMirrorProblem as a,
  styleFits as a0,
  rekeyEdges as a1,
  snapHeight as a2,
  seatAt as a3,
  structureDatum as a4,
  reseated as a5,
  bakedTerrain as a6,
  edgeStyleOf as a7,
  stairLayout as a8,
  STOREY as a9,
  setPiecePartId as aa,
  mirrorWidth as ab,
  tileDiagonalMirror as ac,
  mapBayEdgeAt as ad,
  mapBayCornerAt as ae,
  buildingSize as af,
  buildLimitRect as ag,
  BUILD_LEVELS as ah,
  bayRects as ai,
  placePoint as aj,
  parseSetPiece as ak,
  lookAsPack as al,
  structureIssues as am,
  placementOptions as an,
  partInPlay as ao,
  withStructureGround as ap,
  builtInSetPieces as b,
  setPieceFootprint as c,
  buildLimitShort as d,
  buildLimitReason as e,
  buildZone as f,
  SET_PIECE_GRID as g,
  expandSetPieces as h,
  insideBuildLimit as i,
  setPieceOverlapIssues as j,
  placementPack as k,
  setPieceParts as l,
  setPiecePorts as m,
  mapBayAt as n,
  playableRect as o,
  piecesFor as p,
  edgesLeftToNeighbours as q,
  withEdgesLeft as r,
  setPieceCells as s,
  tileMirrorAxis as t,
  deriveBuilding as u,
  parseBay as v,
  withMapLooks as w,
  buildingPostLook as x,
  ruleOn as y,
  ROOF_PITCH as z
};
