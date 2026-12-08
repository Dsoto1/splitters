import { n as VertexBuffer, V as Vector3, M as Matrix, Q as Quaternion, S as Scene, C as Color4, H as HemisphericLight, D as DirectionalLight, a as CreateGround, b as StandardMaterial, c as Color3, T as TransformNode } from "./babylon-ovio-Tqh.js";
import { A as ArcRotateCamera } from "./arcRotateCamera-DFjfE_gP.js";
import "./groundBuilder-Dx20EJnR.js";
import "./capsuleBuilder-B2Pnx_LJ.js";
import { a as CreateLines } from "./linesBuilder-DUv4olfZ.js";
import { c as createViewCamera, D as DEFAULT_FOV, i as fitFirstPersonBody, j as edgeAlongY, F as FirstPersonBodyRig, p as poseCamera, f as fitFirstPersonArms, k as isLongMelee, m as meleePlacement, l as firstPersonHold, n as muzzlePoint } from "./view-CQeC93VO.js";
import { a as CharacterLibrary, bV as setStandShare, bW as setPalmRule, b as CharacterAnimator, M as ModelLibrary, bX as setPistolTune, C as CORE_LOOKS, bY as PICKABLE_LOOKS, P as PLAYER, f as armsLookFor, bZ as fitPlayerSkin, e as CreatureAnimator, b_ as useShieldArm3p, d as CreatureLibrary, b$ as skinHandFrame, c0 as setCurlShare } from "./index-ooCRoUEi.js";
import { SHIELD_ARM_3P } from "./shieldArm3p-nncS4_bh.js";
import { g as getWeapon } from "./weaponTable-qFRFmUA6.js";
import { C as CreateSphere } from "./sphereBuilder.pure-BOU5xGRI.js";
import "./easing-Dsf7GgLT.js";
import "./shaderMaterial.pure-Zwg4b1cD.js";
import "./weatherVisuals-Cidbrl9O.js";
import "./shadowGenerator-TA67ojle.js";
import "./rapier-BmnBVapV.js";
import "./settle-CKvnYytC.js";
import "./kitProps-Dq_L4wNd.js";
import "./vendor-BdnktCrm.js";
import "./thinInstanceMesh.pure-Cp7mEkCK.js";
import "./envMaterials-JhCId8W0.js";
import "./materialPluginBase-fvN_d4CM.js";
import "./babylonFileParser.function-CbkFZ5Hm.js";
import "./cylinderBuilder-BaS2IXRK.js";
import "./torusBuilder-BYhb6Qri.js";
import "./items-BHjsZU41.js";
import "./weaponScale-CgVsQ0oJ.js";
import "./shaderMaterial-CD3gKqrR.js";
import "./gunplay-BPBINJUg.js";
import "./mapMeshes-CYhhdBNl.js";
import "./dynamicTexture.pure-ZsgNwIKl.js";
import "./scenarioDefs-COxoFbzP.js";
import "./combatRules-HCrTSLE7.js";
import "./mounts-p4MYijVk.js";
import "./mounts.generated-DD_y9mWa.js";
import "./geometryBufferRenderer.pure-BfF6h-hm.js";
import "./multiRenderTarget.pure-DN5Ok81z.js";
import "./zipline-CGpWEjBK.js";
import "./bakedVertexAnimation-BOPBLkFc.js";
import "./morphTargetsVertex-CUn9wSC-.js";
import "./clipPlaneVertex-CYNw6lH9.js";
import "./instancesDeclaration-__PogOtk.js";
import "./pointCloudVertex-DlGqIDZV.js";
import "./bonesVertex-Dv5DmO4Z.js";
import "./instancesVertex-C5Q69_QD.js";
import "./morphTargetsVertex-CKt3DVg5.js";
import "./instancesDeclaration-Bd5yK5qR.js";
import "./weaponFinish-C2z_swTU.js";
import "./mountVisuals-xUbqbzdj.js";
import "./insignia-BiG4vjX1.js";
import "./environmentVisuals-CqFtUEZG.js";
import "./optics.generated-CP5pKkmC.js";
import "./optics-eTLoF_66.js";
import "./opticHousing-DlQKS920.js";
import "./attachments-j-2AvABl.js";
import "./attachments-CZjijV6L.js";
import "./hitboxOverlay-DjRnmKhi.js";
import "./lookHitbox-Bl1cfJpC.js";
import "./blood-BC7ILvJ9.js";
const REACH = 0.04;
const TOUCH = 2e-3;
const HAND = (side) => new RegExp(`(?:^|_)(hand|index|middle|ring|pinky|thumb)(_0\\d)?_${side}$`);
function gunTriangles(weapon) {
  const out = [];
  for (const m of weapon.getChildMeshes(false)) {
    if (!m.isEnabled() || !m.isVisible) continue;
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    const idx = m.getIndices();
    if (!pos || !idx) continue;
    m.computeWorldMatrix(true);
    const w = m.getWorldMatrix();
    const at2 = (i) => Vector3.TransformCoordinates(new Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), w);
    const flip = w.determinant() < 0 ? -1 : 1;
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const a = at2(idx[t]);
      const b = at2(idx[t + 1]);
      const c = at2(idx[t + 2]);
      const n = Vector3.Cross(b.subtract(a), c.subtract(a)).scale(flip);
      const l = n.length();
      if (l < 1e-12) continue;
      out.push({ a, b, c, n: n.scale(1 / l) });
    }
  }
  return out;
}
function nearest(p, t) {
  const ab = t.b.subtract(t.a);
  const ac = t.c.subtract(t.a);
  const ap = p.subtract(t.a);
  const d1 = Vector3.Dot(ab, ap);
  const d2 = Vector3.Dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return t.a;
  const bp = p.subtract(t.b);
  const d3 = Vector3.Dot(ab, bp);
  const d4 = Vector3.Dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return t.b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return t.a.add(ab.scale(d1 / (d1 - d3)));
  const cp = p.subtract(t.c);
  const d5 = Vector3.Dot(ab, cp);
  const d6 = Vector3.Dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return t.c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return t.a.add(ac.scale(d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return t.b.add(t.c.subtract(t.b).scale((d4 - d3) / (d4 - d3 + (d5 - d6))));
  const den = 1 / (va + vb + vc);
  return t.a.add(ab.scale(vb * den)).add(ac.scale(vc * den));
}
function handSkin(meshes, side) {
  const re = HAND(side);
  const pts = [];
  const tris = [];
  for (const mesh of meshes) {
    if (!mesh.skeleton || mesh.isDisposed() || !mesh.isEnabled() || /_lod/i.test(mesh.name)) continue;
    const bi = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
    const bw = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
    const idx = mesh.getIndices();
    if (!bi || !bw || !pos) continue;
    const sk = mesh.skeleton;
    const on = sk.bones.map((b) => re.test(b.getTransformNode()?.name ?? b.name));
    const mats = sk.getTransformMatrices(mesh);
    mesh.computeWorldMatrix(true);
    const w = mesh.getWorldMatrix();
    const flip = w.determinant() < 0 ? -1 : 1;
    const count = Math.min(pos.length / 3, bw.length / 4);
    const drawn = /* @__PURE__ */ new Map();
    for (let v = 0; v < count; v++) {
      let held = 0;
      for (let k = 0; k < 4; k++) if (on[bi[v * 4 + k]]) held += bw[v * 4 + k];
      if (held < 0.5) continue;
      const x = pos[v * 3];
      const y = pos[v * 3 + 1];
      const z = pos[v * 3 + 2];
      let ax = 0;
      let ay = 0;
      let az = 0;
      for (let k = 0; k < 4; k++) {
        const wk = bw[v * 4 + k];
        if (!wk) continue;
        const o = bi[v * 4 + k] * 16;
        ax += wk * (mats[o] * x + mats[o + 4] * y + mats[o + 8] * z + mats[o + 12]);
        ay += wk * (mats[o + 1] * x + mats[o + 5] * y + mats[o + 9] * z + mats[o + 13]);
        az += wk * (mats[o + 2] * x + mats[o + 6] * y + mats[o + 10] * z + mats[o + 14]);
      }
      const p = Vector3.TransformCoordinates(new Vector3(ax, ay, az), w);
      drawn.set(v, p);
      pts.push(p);
    }
    if (!idx) continue;
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const a = drawn.get(idx[t]);
      const b = drawn.get(idx[t + 1]);
      const c = drawn.get(idx[t + 2]);
      if (!a || !b || !c) continue;
      const n = Vector3.Cross(b.subtract(a), c.subtract(a)).scale(flip);
      const l = n.length();
      if (l > 1e-12) tris.push({ a, b, c, n: n.scale(1 / l) });
    }
  }
  return { pts, tris };
}
function behind(points, faces) {
  const lo = new Vector3(Infinity, Infinity, Infinity);
  const hi = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const t of faces) for (const p of [t.a, t.b, t.c]) {
    lo.minimizeInPlace(p);
    hi.maximizeInPlace(p);
  }
  let verts = 0;
  let depth = 0;
  for (const p of points) {
    if (p.x < lo.x - REACH || p.y < lo.y - REACH || p.z < lo.z - REACH || p.x > hi.x + REACH || p.y > hi.y + REACH || p.z > hi.z + REACH) continue;
    let best = Infinity;
    let back = 0;
    for (const t of faces) {
      const q = nearest(p, t);
      const d = Vector3.DistanceSquared(p, q);
      if (d < best) {
        best = d;
        back = -Vector3.Dot(p.subtract(q), t.n);
      }
    }
    const dist = Math.sqrt(best);
    if (back > TOUCH && back > 0.7 * dist && dist < REACH) {
      verts++;
      depth = Math.max(depth, dist);
    }
  }
  return { verts, depth: Math.round(depth * 1e3) / 1e3 };
}
function crossings(o, d, tris) {
  let n = 0;
  for (const t of tris) {
    const e1 = t.b.subtract(t.a);
    const e2 = t.c.subtract(t.a);
    const p = Vector3.Cross(d, e2);
    const det = Vector3.Dot(e1, p);
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det;
    const s = o.subtract(t.a);
    const u = Vector3.Dot(s, p) * inv;
    if (u < 0 || u > 1) continue;
    const q = Vector3.Cross(s, e1);
    const v = Vector3.Dot(d, q) * inv;
    if (v < 0 || u + v > 1) continue;
    if (Vector3.Dot(e2, q) * inv > 1e-6) n++;
  }
  return n;
}
const RAYS = [new Vector3(0.577, 0.577, 0.577), new Vector3(-0.707, 0, 0.707), new Vector3(0, -0.894, -0.447)];
function gunInHand(gun, hand) {
  if (!hand.length) return { verts: 0, depth: 0 };
  const lo = new Vector3(Infinity, Infinity, Infinity);
  const hi = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const t of hand) for (const p of [t.a, t.b, t.c]) {
    lo.minimizeInPlace(p);
    hi.maximizeInPlace(p);
  }
  const seen = /* @__PURE__ */ new Set();
  let verts = 0;
  let depth = 0;
  for (const t of gun) {
    const mid = t.a.add(t.b).add(t.c).scale(1 / 3);
    for (const p of [t.a, t.b, t.c, mid, t.a.add(t.b).scale(0.5), t.b.add(t.c).scale(0.5), t.c.add(t.a).scale(0.5)]) {
      if (p.x < lo.x || p.y < lo.y || p.z < lo.z || p.x > hi.x || p.y > hi.y || p.z > hi.z) continue;
      const key = `${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      let odd = 0;
      for (const d of RAYS) if (crossings(p, d, hand) % 2 === 1) odd++;
      if (odd < 2) continue;
      let best = Infinity;
      for (const h of hand) best = Math.min(best, Vector3.DistanceSquared(p, nearest(p, h)));
      const dist = Math.sqrt(best);
      if (dist < TOUCH) continue;
      verts++;
      depth = Math.max(depth, dist);
    }
  }
  return { verts, depth: Math.round(depth * 1e3) / 1e3 };
}
function gripInside(meshes, weapon) {
  const gun = gunTriangles(weapon);
  const result = {};
  for (const side of ["l", "r"]) {
    const hand = handSkin(meshes, side);
    const inGun = behind(hand.pts, gun);
    const inHand = gunInHand(gun, hand.tris);
    result[side] = { verts: inGun.verts, depth: inGun.depth, of: hand.pts.length, gunVerts: inHand.verts, gunDepth: inHand.depth };
  }
  return result;
}
const FINGER = /(?:^|_)(index|middle|ring|pinky)_0\d_([lr])$/;
const HANDISH = (side) => new RegExp(`(?:^|_)(hand|index|middle|ring|pinky|thumb)(_0\\d)?_${side}$`);
const BODY_HEIGHT = 1.8;
const SUPPORT_AHEAD = 0.12;
function skinOf(ch) {
  let best = null;
  let most = 0;
  for (const m of ch.meshes) {
    if (!m.skeleton || m.isDisposed() || /_lod/i.test(m.name)) continue;
    const n = m.getTotalVertices();
    if (n > most) {
      most = n;
      best = m;
    }
  }
  if (!best?.skeleton) return null;
  const sk = best.skeleton;
  const bi = best.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const bw = best.getVerticesData(VertexBuffer.MatricesWeightsKind);
  const pos = best.getVerticesData(VertexBuffer.PositionKind);
  if (!bi || !bw || !pos) return null;
  const mats = sk.getTransformMatrices(best);
  const count = Math.min(pos.length / 3, bw.length / 4);
  const posed = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    const x = pos[v * 3];
    const y = pos[v * 3 + 1];
    const z = pos[v * 3 + 2];
    let ax = 0;
    let ay = 0;
    let az = 0;
    for (let k = 0; k < 4; k++) {
      const w = bw[v * 4 + k];
      if (!w) continue;
      const o = bi[v * 4 + k] * 16;
      ax += w * (mats[o] * x + mats[o + 4] * y + mats[o + 8] * z + mats[o + 12]);
      ay += w * (mats[o + 1] * x + mats[o + 5] * y + mats[o + 9] * z + mats[o + 13]);
      az += w * (mats[o + 2] * x + mats[o + 6] * y + mats[o + 10] * z + mats[o + 14]);
    }
    posed[v * 3] = ax;
    posed[v * 3 + 1] = ay;
    posed[v * 3 + 2] = az;
  }
  return { mesh: best, names: sk.bones.map((b) => b.getTransformNode()?.name ?? b.name), mats, bind: Float32Array.from(pos), posed, bi, bw, count };
}
const at = (a, v) => new Vector3(a[v * 3], a[v * 3 + 1], a[v * 3 + 2]);
const r3 = (n) => Math.round(n * 1e3) / 1e3;
function auditGrip(ch, weapon, hold) {
  const skin = skinOf(ch);
  if (!skin) return null;
  const { mesh, names, mats, bind, posed, bi, bw, count } = skin;
  mesh.computeWorldMatrix(true);
  const world = mesh.getWorldMatrix();
  const toLocal = world.clone().invert();
  let minY = Infinity;
  let maxY = -Infinity;
  for (let v = 0; v < count; v++) {
    minY = Math.min(minY, bind[v * 3 + 1]);
    maxY = Math.max(maxY, bind[v * 3 + 1]);
  }
  const k = BODY_HEIGHT / Math.max(1e-6, maxY - minY);
  const bone = (n) => names.indexOf(n);
  const M = (b) => Matrix.FromArray(mats, b * 16);
  const bindAt = (b) => skin.mesh.skeleton.bones[b].getAbsoluteInverseBindMatrix().clone().invert().getTranslation();
  const posedAt = (n) => {
    const b = bone(n);
    return b < 0 ? null : Vector3.TransformCoordinates(bindAt(b), M(b));
  };
  const front = new Vector3(0, 0, 1);
  const up = new Vector3(0, 1, 0);
  const left = Vector3.Cross(up, front).normalize();
  const handPoint = (side) => {
    if (!weapon || !hold) return null;
    const p = side === "r" ? hold.grip : hold.support;
    if (!p) return null;
    weapon.computeWorldMatrix(true);
    return Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(p[0], p[1], p[2]), weapon.getWorldMatrix()), toLocal);
  };
  const hands = {};
  for (const side of ["l", "r"]) {
    const re = HANDISH(side);
    const on = names.map((n) => re.test(n));
    const finger = names.map((n) => FINGER.exec(n)?.[2] === side);
    const used = /* @__PURE__ */ new Set();
    const pts = [];
    let fingered = 0;
    for (let v = 0; v < count; v++) {
      let w = 0;
      let fw = 0;
      for (let j = 0; j < 4; j++) {
        const b = bi[v * 4 + j];
        const wj = bw[v * 4 + j];
        if (on[b]) w += wj;
        if (finger[b]) {
          fw += wj;
          if (wj > 0.2) used.add(b);
        }
      }
      if (w < 0.5) continue;
      if (fw >= 0.3) fingered++;
      pts.push(at(posed, v));
    }
    if (pts.length < 6) {
      hands[side] = null;
      continue;
    }
    const wrist = posedAt(`hand_${side}`) ?? pts[0];
    const centre = pts.reduce((a, p) => a.addInPlace(p), Vector3.Zero()).scale(1 / pts.length);
    const far = pts.map((p) => ({ p, d: Vector3.Distance(p, wrist) })).sort((a, b) => b.d - a.d).slice(0, Math.max(3, Math.floor(pts.length * 0.15)));
    const tip = far.reduce((a, x) => a.addInPlace(x.p), Vector3.Zero()).scale(1 / far.length);
    const target = handPoint(side);
    const measured = ch.hands[side];
    const guard = side === "l" && hold?.style === "long" && hold.support ? [handPoint("r"), target] : null;
    const toGuard = (p) => {
      const [g, s2] = guard;
      const d = s2.subtract(g);
      const len = d.length();
      const t = Math.max(Math.min(SUPPORT_AHEAD / Math.max(1e-6, len * k), 1), Math.min(1, Vector3.Dot(p.subtract(g), d) / Math.max(1e-12, len * len)));
      return r3(Vector3.Distance(p, g.add(d.scale(t))) * k);
    };
    hands[side] = {
      fingerShare: r3(fingered / pts.length),
      fingerJoints: used.size,
      tips: target ? r3(Vector3.Distance(tip, target) * k) : null,
      centre: target ? r3(Vector3.Distance(centre, target) * k) : null,
      ...guard?.[0] && guard[1] ? { tipsGuard: toGuard(tip), centreGuard: toGuard(centre) } : {},
      measured: measured ? { curl: measured.curl, fingers: measured.fingers } : null
    };
  }
  const elbows = {};
  for (const side of ["l", "r"]) {
    const ub = bone(`upperarm_${side}`);
    const s = posedAt(`upperarm_${side}`);
    const e = posedAt(`lowerarm_${side}`);
    const w = posedAt(`hand_${side}`);
    if (ub < 0 || !s || !e || !w) {
      elbows[side] = null;
      continue;
    }
    const upper = e.subtract(s).normalize();
    const fore = w.subtract(e).normalize();
    const bend = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(upper, fore))));
    const flexDir = fore.subtract(upper.scale(Vector3.Dot(fore, upper)));
    const armFront = Vector3.TransformNormal(front, M(ub));
    armFront.subtractInPlace(upper.scale(Vector3.Dot(armFront, upper)));
    const flex = flexDir.lengthSquared() > 1e-10 && armFront.lengthSquared() > 1e-10 ? Vector3.Dot(flexDir.normalize(), armFront.normalize()) : 1;
    elbows[side] = { bend: Math.round(bend * 180 / Math.PI), flex: r3(flex) };
  }
  let gun = null;
  const head = posedAt("Head") ?? posedAt("head");
  const neck = posedAt("neck_01");
  const chest = posedAt("spine_03") ?? posedAt("spine_02");
  const pelvis = posedAt("pelvis");
  const sr = posedAt("upperarm_r");
  const sl = posedAt("upperarm_l");
  const grip = handPoint("r");
  if (weapon && hold && head && neck && chest && sr && sl && grip) {
    const g = (p) => Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(p[0], p[1], p[2]), weapon.getWorldMatrix()), toLocal);
    const a = hold.style === "long" && hold.shoulder ? g(hold.shoulder) : g(hold.grip);
    const b = hold.support && hold.style === "long" ? g(hold.support) : g([hold.grip[0], hold.grip[1], hold.grip[2] + 0.2]);
    const ab = b.subtract(a);
    const t = Math.max(0, Math.min(1, Vector3.Dot(head.subtract(a), ab) / Math.max(1e-9, ab.lengthSquared())));
    const headToGun = Vector3.Distance(head, a.add(ab.scale(t))) * k;
    const mid = (pelvis ?? chest).clone();
    const half = Math.max(1e-6, Math.abs(Vector3.Dot(sl.subtract(sr), left)) / 2);
    const sideOf = (p, s) => p ? r3(Vector3.Dot(p.subtract(mid), left) * (s === "l" ? 1 : -1) / half) : 0;
    const reach = (s) => {
      const u = bone(`upperarm_${s}`);
      const h = bone(`hand_${s}`);
      return u < 0 || h < 0 ? 0 : Vector3.Distance(bindAt(u), bindAt(h));
    };
    gun = {
      headToGun: r3(headToGun),
      gripAboveShoulder: r3(Vector3.Dot(grip.subtract(sr), up) * k),
      gripAhead: r3(Vector3.Dot(grip.subtract(chest), front) * k),
      elbowSide: { l: sideOf(posedAt("lowerarm_l"), "l"), r: sideOf(posedAt("lowerarm_r"), "r") },
      handSide: { l: sideOf(posedAt("hand_l"), "l"), r: sideOf(posedAt("hand_r"), "r") },
      armOverShoulders: r3((reach("l") + reach("r")) / 2 / (2 * half)),
      shoulderBelowNeck: r3(Vector3.Dot(neck.subtract(sr), up) * k)
    };
  }
  const idx = mesh.getIndices();
  let max = 1;
  let spikes = 0;
  let worst = null;
  const at_ = {};
  if (idx) {
    const seen = /* @__PURE__ */ new Set();
    for (let i = 0; i + 2 < idx.length; i += 3) {
      for (const [p, q] of [[idx[i], idx[i + 1]], [idx[i + 1], idx[i + 2]], [idx[i + 2], idx[i]]]) {
        const key = p < q ? p * count + q : q * count + p;
        if (seen.has(key)) continue;
        seen.add(key);
        const b0 = Vector3.Distance(at(bind, p), at(bind, q)) * k;
        const p0 = Vector3.Distance(at(posed, p), at(posed, q)) * k;
        if (b0 < 2e-3 || p0 < 0.04) continue;
        const ratio = p0 / b0;
        if (ratio > max) {
          max = ratio;
          let wb = -1;
          let ww = 0;
          for (let j = 0; j < 4; j++) if (bw[p * 4 + j] > ww) [ww, wb] = [bw[p * 4 + j], bi[p * 4 + j]];
          worst = wb >= 0 ? names[wb] ?? null : null;
        }
        if (ratio > 3 && p0 > 0.1) {
          spikes++;
          let wb = -1;
          let ww = 0;
          for (let j = 0; j < 4; j++) if (bw[p * 4 + j] > ww) [ww, wb] = [bw[p * 4 + j], bi[p * 4 + j]];
          const n = wb >= 0 ? names[wb] ?? "?" : "?";
          at_[n] = (at_[n] ?? 0) + 1;
        }
      }
    }
  }
  const tear = {};
  for (const side of ["l", "r"]) {
    const hb = bone(`hand_${side}`);
    if (!idx || hb < 0) {
      tear[side] = null;
      continue;
    }
    const re = HANDISH(side);
    const on = names.map((n) => re.test(n));
    const held = new Uint8Array(count);
    for (let v = 0; v < count; v++) {
      let w = 0;
      for (let j = 0; j < 4; j++) if (on[bi[v * 4 + j]]) w += bw[v * 4 + j];
      held[v] = w >= 0.5 ? 1 : 0;
    }
    const mats_ = /* @__PURE__ */ new Map();
    const turnOf = (v) => {
      let wb = hb;
      let ww = 0;
      for (let j = 0; j < 4; j++) if (bw[v * 4 + j] > ww) [ww, wb] = [bw[v * 4 + j], bi[v * 4 + j]];
      let m = mats_.get(wb);
      if (!m) mats_.set(wb, m = M(wb));
      return m;
    };
    let tmax = 1;
    let over2 = 0;
    let flipped = 0;
    let tris = 0;
    const seen = /* @__PURE__ */ new Set();
    for (let i = 0; i + 2 < idx.length; i += 3) {
      const a = idx[i];
      const b = idx[i + 1];
      const c = idx[i + 2];
      if (!held[a] || !held[b] || !held[c]) continue;
      tris++;
      const n0 = Vector3.Cross(at(bind, b).subtract(at(bind, a)), at(bind, c).subtract(at(bind, a)));
      const n1 = Vector3.Cross(at(posed, b).subtract(at(posed, a)), at(posed, c).subtract(at(posed, a)));
      if (n0.lengthSquared() > 1e-16 && n1.lengthSquared() > 1e-16 && Vector3.Dot(Vector3.TransformNormal(n0, turnOf(a)).normalize(), n1.normalize()) < -0.2) flipped++;
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        const key = p < q ? p * count + q : q * count + p;
        if (seen.has(key)) continue;
        seen.add(key);
        const b0 = Vector3.Distance(at(bind, p), at(bind, q)) * k;
        if (b0 < 1e-3) continue;
        const ratio = Vector3.Distance(at(posed, p), at(posed, q)) * k / b0;
        tmax = Math.max(tmax, ratio);
        if (ratio > 2) over2++;
      }
    }
    tear[side] = { max: Math.round(tmax * 10) / 10, over2, flipped, tris };
  }
  return { verts: count, hands, elbows, gun, stretch: { max: Math.round(max * 10) / 10, spikes, worst, by: at_ }, tear };
}
const LIMB_JOINTS = ["pelvis", "thigh_l", "calf_l", "foot_l", "ball_l", "thigh_r", "calf_r", "foot_r", "ball_r", "upperarm_l", "lowerarm_l", "hand_l", "upperarm_r", "lowerarm_r", "hand_r"];
const SKIN_BONES = ["calf_l", "calf_r", "foot_l", "foot_r", "ball_l", "ball_r"];
function limbSamples(ch) {
  const joints = {};
  for (const n of LIMB_JOINTS) {
    const j = ch.joints.get(n);
    if (!j) continue;
    j.computeWorldMatrix(true);
    const p = j.getAbsolutePosition();
    joints[n] = [p.x, p.y, p.z];
  }
  const pts = new Map(SKIN_BONES.map((b) => [b, []]));
  for (const m of ch.meshes) {
    if (/_lod/.test(m.name) || !m.skeleton || !m.isEnabled() || !m.getTotalVertices?.()) continue;
    const idx = m.getVerticesData(VertexBuffer.MatricesIndicesKind);
    const wts = m.getVerticesData(VertexBuffer.MatricesWeightsKind);
    const pos = m.getPositionData(true, true);
    if (!idx || !wts || !pos) continue;
    const bones = m.skeleton.bones;
    const world = m.computeWorldMatrix(true);
    for (let v = 0; v < pos.length / 3; v++) {
      let best = -1;
      let bw = 0;
      for (let k = 0; k < 4; k++) if (wts[v * 4 + k] > bw) bw = wts[v * 4 + k], best = idx[v * 4 + k];
      const name = best >= 0 ? bones[best]?.name : void 0;
      const into = name ? pts.get(name) : void 0;
      if (!into || bw < 0.6) continue;
      into.push(Vector3.TransformCoordinates(new Vector3(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]), world));
    }
  }
  const mean = (vs) => {
    const s = vs.reduce((a, b) => a.addInPlace(b), Vector3.Zero()).scale(1 / Math.max(1, vs.length));
    return [s.x, s.y, s.z];
  };
  const skin = {};
  for (const [bone, vs] of pts) {
    if (vs.length < 12) continue;
    const child = { calf_l: "foot_l", calf_r: "foot_r", foot_l: "ball_l", foot_r: "ball_r" }[bone];
    const a = joints[bone];
    const b = child ? joints[child] : void 0;
    const axis = a && b ? new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize() : new Vector3(0, 0, 1);
    const at2 = a ? new Vector3(...a) : Vector3.Zero();
    const sorted = [...vs].sort((p, q) => Vector3.Dot(p.subtract(at2), axis) - Vector3.Dot(q.subtract(at2), axis));
    const half = sorted.length >> 1;
    const byY = [...vs].sort((p, q) => p.y - q.y);
    const lowest = byY.slice(0, Math.max(4, Math.round(vs.length / 10)));
    const byX = [...lowest].sort((p, q) => p.x - q.x);
    const tenth = Math.max(1, Math.round(byX.length / 4));
    skin[bone] = { n: vs.length, upper: mean(sorted.slice(0, half)), lower: mean(sorted.slice(half)), low: mean(lowest), soleLeft: mean(byX.slice(0, tenth)), soleRight: mean(byX.slice(-tenth)) };
  }
  return { joints, skin };
}
const WRIST_JOINTS = ["lowerarm_l", "hand_l", "lowerarm_r", "hand_r"];
function restOfArms(ch) {
  const out = /* @__PURE__ */ new Map();
  for (const n of WRIST_JOINTS) {
    const q = ch.joints.get(n)?.rotationQuaternion;
    if (q) out.set(n, q.clone());
  }
  return out;
}
function swingTwist(local, rest, along, own) {
  const d = own ? Quaternion.Inverse(rest).multiply(local) : local.multiply(Quaternion.Inverse(rest));
  if (d.w < 0) d.scaleInPlace(-1);
  const axis = along.normalizeToNew();
  const p = d.x * axis.x + d.y * axis.y + d.z * axis.z;
  const twist = 2 * Math.atan2(p, d.w);
  const tw = Quaternion.RotationAxis(axis, twist);
  const sw = d.multiply(Quaternion.Inverse(tw));
  const deg = (r) => Math.round(r * 180 / Math.PI * 10) / 10;
  return { bend: deg(2 * Math.acos(Math.min(1, Math.abs(sw.w)))), twist: deg(twist) };
}
function wristMeasures(ch, rest) {
  const one = (s) => {
    const hand = ch.joints.get(`hand_${s}`);
    const lower = ch.joints.get(`lowerarm_${s}`);
    const rh = rest.get(`hand_${s}`);
    const rl = rest.get(`lowerarm_${s}`);
    if (!hand?.rotationQuaternion || !lower?.rotationQuaternion || !rh || !rl) return null;
    const w = swingTwist(hand.rotationQuaternion, rh, hand.position, false);
    const f = swingTwist(lower.rotationQuaternion, rl, hand.position, true);
    return { bend: w.bend, twist: w.twist, forearmTwist: f.twist };
  };
  const l = one("l");
  const r = one("r");
  return l && r ? { l, r } : null;
}
async function openGripSheet(engine) {
  useShieldArm3p(SHIELD_ARM_3P);
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.2, 0.22, 0.25, 1);
  new HemisphericLight("hemi", new Vector3(0.3, 1, 0.4), scene).intensity = 0.95;
  new DirectionalLight("sun", new Vector3(-0.4, -1, 0.6), scene).intensity = 0.8;
  const ground = CreateGround("ground", { width: 8, height: 8 }, scene);
  const gm = new StandardMaterial("groundMat", scene);
  gm.diffuseColor = new Color3(0.3, 0.32, 0.36);
  ground.material = gm;
  const orbit = new ArcRotateCamera("orbit", Math.PI / 2, 1.2, 1.2, new Vector3(0, 1.3, 0), scene);
  orbit.minZ = 0.02;
  const eye = createViewCamera("eye", scene);
  eye.minZ = 0.02;
  eye.fov = DEFAULT_FOV;
  scene.activeCamera = orbit;
  window.addEventListener("resize", () => engine.resize());
  const characters = new CharacterLibrary(scene, { atlas: true });
  const models = new ModelLibrary(scene);
  const still = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false };
  let eyePitch = 0;
  let eyeDrop = 0;
  let rig = null;
  let current = null;
  let joints = null;
  let posed = null;
  let frames = 0;
  let legsAtRest = false;
  let legRest = null;
  let wristOf = null;
  let fireRate = 0;
  let firedAt = 0;
  const crowd = [];
  let creature = null;
  let creatures = null;
  scene.onBeforeRenderObservable.add(() => {
    if (legsAtRest && legRest) for (const [j, q] of legRest) j.rotationQuaternion?.copyFrom(q);
  });
  engine.runRenderLoop(() => {
    current?.anim.update(1 / 30, { ...still, pitch: eyePitch });
    creature?.anim.update(1 / 30, { ...still, pitch: eyePitch });
    for (const a of crowd) a.update(1 / 30, { ...still, pitch: eyePitch });
    if (fireRate > 0 && current && frames - firedAt >= 30 / fireRate) {
      firedAt = frames;
      current.anim.trigger("shoot");
    }
    if (rig) {
      eye.position.set(0, PLAYER.eyeHeight - eyeDrop, 0);
      poseCamera(eye, 0, eyePitch);
      rig.eye.copyFrom(eye.position);
      rig.pitch = eyePitch;
    }
    scene.render();
    frames++;
  });
  let held = null;
  let heldWeapon = null;
  let marker = null;
  const tunes = /* @__PURE__ */ new Map();
  const tuned = (look, ch) => {
    const t = tunes.get(look);
    if (!t) return;
    if (t.grip) ch.grip = { ...ch.grip ?? {}, ...t.grip };
    for (const s of ["l", "r"]) if (t.hands?.[s] && ch.hands[s]) ch.hands[s] = { ...ch.hands[s], ...t.hands[s] };
  };
  const settle = async (n) => {
    const until = frames + n;
    while (frames < until) await new Promise((r) => setTimeout(r, 10));
  };
  let fpView = null;
  let fpSwingAt = null;
  let fpRaise = 0;
  const placeView = (root, weapon, tipZ, rearZ, edgeY = false) => {
    const def = getWeapon(weapon);
    fpView = { root, weapon, tipZ, rearZ, edgeY };
    if (!isLongMelee(def)) {
      const [vx, vy, vz] = def.view.viewOffset;
      root.position.set(vx, vy, vz);
      return def.view.hold;
    }
    const p = meleePlacement(def, { tipZ, edgeY, swing: fpSwingAt, raise: fpRaise });
    root.position.set(p.x, p.y, p.z);
    root.rotation.set(p.pitch, p.yaw, p.roll);
    return firstPersonHold(def, tipZ, rearZ, edgeY);
  };
  const replace = async () => {
    if (fpView) placeView(fpView.root, fpView.weapon, fpView.tipZ, fpView.rearZ, fpView.edgeY);
    await settle(4);
  };
  async function pose(look, weapon, view) {
    held = null;
    fpView = null;
    heldWeapon = weapon;
    marker?.dot.dispose();
    marker?.line.dispose();
    marker = null;
    creature?.dispose();
    creature = null;
    current?.dispose();
    current = null;
    joints = null;
    posed = null;
    rig = null;
    const def = getWeapon(weapon);
    if (view === "body") {
      ground.setEnabled(true);
      const holder = new TransformNode("grip_body", scene);
      const ch = await characters.create({ look }, "grip_char");
      tuned(look, ch);
      wristOf = { ch, rest: restOfArms(ch) };
      fitFirstPersonBody(ch, holder);
      const viewRoot = new TransformNode("grip_view", scene);
      viewRoot.parent = eye;
      const node = await models.instantiate(def.view.model, "grip_viewmodel");
      const bounds = node.getHierarchyBoundingVectors(true);
      const hold = placeView(viewRoot, weapon, bounds.max.z, bounds.min.z, edgeAlongY(bounds.max.subtract(bounds.min)));
      node.parent = viewRoot;
      held = node;
      for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
      const anim = new CharacterAnimator(scene, ch);
      anim.gripExternal(node, hold);
      const r = new FirstPersonBodyRig(scene, ch, anim, holder);
      rig = r;
      current = {
        anim,
        dispose: () => {
          r.dispose();
          anim.dispose();
          node.dispose();
          viewRoot.dispose();
          holder.dispose();
        }
      };
      joints = ch.joints;
      eye.position.set(0, PLAYER.eyeHeight - eyeDrop, 0);
      poseCamera(eye, 0, eyePitch);
      scene.activeCamera = eye;
      await settle(40);
    } else if (view === "third") {
      ground.setEnabled(true);
      const ch = await characters.create({ look }, "grip_char");
      tuned(look, ch);
      wristOf = { ch, rest: restOfArms(ch) };
      legRest = [...ch.joints].filter(([n, j]) => /^(thigh|calf|foot|ball)_/.test(n) && j.rotationQuaternion).map(([, j]) => [j, j.rotationQuaternion.clone()]);
      const { min, max } = ch.root.getHierarchyBoundingVectors(true);
      ch.root.scaling.scaleInPlace(PLAYER.height * ch.root.scaling.y / Math.max(0.5, max.y - min.y));
      const anim = new CharacterAnimator(scene, ch);
      const node = await models.instantiate(def.view.model, "grip_weapon");
      anim.hold(node, def.view.hold);
      held = node;
      current = { anim, dispose: () => anim.dispose() };
      joints = ch.joints;
      posed = { ch, weapon: node, hold: def.view.hold };
      scene.activeCamera = orbit;
      await settle(40);
      const at2 = (n) => {
        const j = ch.joints.get(n);
        j?.computeWorldMatrix(true);
        return j ? j.getAbsolutePosition().clone() : new Vector3(0, 1.2, 0.3);
      };
      const hr = at2("hand_r");
      const hl = at2("hand_l");
      const side = Math.sign(at2("upperarm_r").x) || 1;
      const target = def.view.hold.style === "melee" ? hr : hr.add(hl).scale(0.5);
      orbit.target.copyFrom(target);
      orbit.alpha = Math.PI / 2 - side * 0.75;
      orbit.beta = 1.25;
      orbit.radius = 0.95;
      await settle(4);
    } else {
      ground.setEnabled(false);
      const root = new TransformNode("grip_fp", scene);
      root.parent = eye;
      const viewRoot = new TransformNode("grip_view", scene);
      viewRoot.parent = eye;
      const ch = await characters.create({ look: armsLookFor(look), armsOnly: true }, "grip_arms");
      wristOf = { ch, rest: restOfArms(ch) };
      fitFirstPersonArms(ch, root);
      const node = await models.instantiate(def.view.model, "grip_viewmodel");
      const bounds = node.getHierarchyBoundingVectors(true);
      const hold = placeView(viewRoot, weapon, bounds.max.z, bounds.min.z, edgeAlongY(bounds.max.subtract(bounds.min)));
      node.parent = viewRoot;
      const anim = new CharacterAnimator(scene, ch);
      anim.gripExternal(node, hold);
      current = {
        anim,
        dispose: () => {
          anim.dispose();
          node.dispose();
          viewRoot.dispose();
          root.dispose();
        }
      };
      eye.position.set(0, PLAYER.eyeHeight, -3);
      poseCamera(eye, 0, 0);
      scene.activeCamera = eye;
      await settle(40);
    }
  }
  async function body(from) {
    orbit.target.set(0, from === "feet" ? 0.12 : PLAYER.height / 2, 0);
    orbit.alpha = from === "side" || from === "feet" ? 0 : from === "front" ? Math.PI / 2 : -Math.PI / 2;
    orbit.beta = from === "feet" ? Math.PI / 2 - 0.02 : Math.PI / 2 - 0.05;
    orbit.radius = from === "feet" ? 1.3 : 3.4;
    await settle(4);
  }
  async function upper(from) {
    const j = joints?.get("upperarm_r");
    j?.computeWorldMatrix(true);
    const side = Math.sign(j?.getAbsolutePosition().x ?? 1) || 1;
    orbit.target.set(0, PLAYER.height * 0.66, 0.12);
    orbit.alpha = from === "side" ? side > 0 ? 0 : Math.PI : from === "support" ? side > 0 ? Math.PI : 0 : Math.PI / 2;
    orbit.beta = Math.PI / 2 - 0.08;
    orbit.radius = 2.3;
    await settle(4);
  }
  async function head(alpha, radius, beta = Math.PI / 2 - 0.08) {
    const j = joints?.get("Head");
    j?.computeWorldMatrix(true);
    const p = j ? j.getAbsolutePosition() : new Vector3(0, PLAYER.eyeHeight, 0);
    orbit.target.set(p.x, p.y + 0.06, p.z);
    orbit.alpha = alpha;
    orbit.beta = beta;
    orbit.radius = radius;
    orbit.fov = radius > 2 ? DEFAULT_FOV : 0.8;
    await settle(4);
  }
  async function poseCreature(kind, weapon) {
    creature?.dispose();
    creature = null;
    current?.dispose();
    current = null;
    posed = null;
    rig = null;
    ground.setEnabled(true);
    creatures ??= new CreatureLibrary(scene);
    const ch = await creatures.create(kind, "grip_creature");
    fitPlayerSkin(ch, PLAYER.height);
    const anim = new CreatureAnimator(scene, ch, true);
    const def = getWeapon(weapon);
    const node = await models.instantiate(def.view.model, "grip_weapon");
    anim.hold(node, def.view.hold);
    creature = { anim, dispose: () => (anim.dispose(), ch.dispose(), node.dispose()) };
    joints = ch.joints;
    scene.activeCamera = orbit;
    await settle(40);
    const at2 = (n) => {
      const j = ch.joints.get(n);
      j?.computeWorldMatrix(true);
      return j ? j.getAbsolutePosition().clone() : new Vector3(0, 1.2, 0.3);
    };
    const side = Math.sign(at2("upperarm_r").x) || 1;
    orbit.target.copyFrom(at2("hand_r").add(at2("hand_l")).scale(0.5));
    orbit.alpha = Math.PI / 2 - side * 0.75;
    orbit.beta = 1.25;
    orbit.radius = 0.95;
    await settle(4);
  }
  const api = {
    creature: poseCreature,
    /** The posed creature's animator (`__grips.creature`). */
    creatureAnim: () => creature?.anim ?? null,
    looks: () => CORE_LOOKS.map((l) => ({ id: l.id, name: l.name, parts: l.parts, pickable: PICKABLE_LOOKS.includes(l) })),
    pose,
    head,
    /** First person: how far (model m) each palm is from its point on the gun (0: on it). */
    miss: () => current?.anim.gripMiss ?? null,
    /** The posed character's animator (tests: where its hands are drawn, gripCheck). */
    anim: () => current?.anim ?? null,
    /** Where the posed hands are drawn on the gun (model m from each hand's skin centre to its point; handProbe.ts). */
    /** Third person, a long gun: where the support hand went on the handguard (characterAnimator `supportHold`). */
    support: () => current?.anim.supportHold ?? null,
    /** The posed weapon's hold (its points on the gun, model m). */
    hold: () => posed?.hold ?? null,
    drawn: () => current?.anim.drawnGrip([...rig?.drawnMeshes ?? [], ...current?.anim.ch.meshes ?? []]) ?? null,
    body,
    upper,
    /**
     * After a third-person pose, a close look at one joint (a support hand on the handguard): the orbit camera on
     * that joint's position, `alpha`/`beta` round it (radians, Babylon's), `radius` away (m).
     */
    closeUp: async (joint, alpha, beta, radius = 0.35) => {
      const j = joints?.get(joint);
      j?.computeWorldMatrix(true);
      if (j) orbit.target.copyFrom(j.getAbsolutePosition());
      orbit.alpha = alpha;
      orbit.beta = beta;
      orbit.radius = radius;
      await settle(4);
    },
    /** How far the held gun goes into each hand as drawn (tools/gripInside.ts), third person or full-body first person. */
    tune: (look, t) => (t ? tunes.set(look, t) : tunes.delete(look), void 0),
    /**
     * The posed character's GripTune replaced as it stands (third person; null: none), redrawn, and where its hands are
     * then drawn (`drawn`): the grip fit (tools/content/grip-fit.mjs) tries offsets on one pose without reloading it.
     */
    retune: async (grip, frames2 = 6) => {
      if (!current) return null;
      current.anim.ch.grip = grip ?? void 0;
      await settle(frames2);
      return api.drawn();
    },
    /** Where the posed gun's tracers and flash start (world): its muzzle as drawn (game/muzzlePoint.ts). */
    muzzle: () => {
      if (!held || !heldWeapon) return null;
      const def = getWeapon(heldWeapon);
      held.computeWorldMatrix(true);
      const p = Vector3.TransformCoordinates(muzzlePoint(held, def.view.muzzleAt, def.view.model), held.getWorldMatrix());
      return [p.x, p.y, p.z];
    },
    /** Mark the posed gun's muzzle: a dot there and the first half metre of a tracer down the barrel (pictures). */
    markMuzzle: async () => {
      if (!held || !heldWeapon) return null;
      const def = getWeapon(heldWeapon);
      held.computeWorldMatrix(true);
      const wm = held.getWorldMatrix();
      const at2 = Vector3.TransformCoordinates(muzzlePoint(held, def.view.muzzleAt, def.view.model), wm);
      const fwd = Vector3.TransformNormal(new Vector3(0, 0, 1), wm).normalize();
      marker?.dot.dispose();
      marker?.line.dispose();
      const dot = CreateSphere("grip_muzzleDot", { diameter: 0.025, segments: 8 }, scene);
      const mat = new StandardMaterial("grip_muzzleDotMat", scene);
      mat.emissiveColor = new Color3(1, 0.15, 0.9);
      mat.disableLighting = true;
      dot.material = mat;
      dot.position.copyFrom(at2);
      dot.renderingGroupId = 2;
      const line = CreateLines("grip_tracer", { points: [at2, at2.add(fwd.scale(0.5))] }, scene);
      line.color = new Color3(1, 0.85, 0.2);
      line.renderingGroupId = 2;
      marker = { dot, line };
      await settle(2);
      return [at2.x, at2.y, at2.z];
    },
    /**
     * First person, a long melee weapon (game/meleeView.ts): hold it `u` (0..1) of the way through its swing (null:
     * at rest), or `raise` of its draw still to go (1: just switched to), as the game places it; redrawn.
     */
    fpSwing: async (u) => {
      fpSwingAt = u;
      await replace();
    },
    fpDraw: async (raise) => {
      fpRaise = raise;
      await replace();
    },
    /**
     * First person: where each hand joint is on screen (normalised device coordinates: -1..1 across and up, inside the
     * view when both are within) and how far ahead of the eye (m); the e2e checks that both hands show.
     */
    /**
     * Where each hand's finger and thumb joints are, in the held gun's axes (model m from its hold's grip point: right,
     * up, ahead), knuckle first: how the fingers lie on the grip (first person's pistol hold, characterAnimator PISTOL).
     */
    fingers: () => {
      const arms = current?.anim?.arms;
      if (!arms || !held || !heldWeapon) return null;
      const grip = getWeapon(heldWeapon).view.hold.grip;
      held.computeWorldMatrix(true);
      const inv = held.getWorldMatrix().clone().invert();
      const at2 = (n) => {
        n.computeWorldMatrix(true);
        const p = Vector3.TransformCoordinates(n.getAbsolutePosition(), inv);
        return [p.x - grip[0], p.y - grip[1], p.z - grip[2]].map((v) => Math.round(v * 1e3) / 1e3);
      };
      const hand = (a) => ({ wrist: at2(a.hand), fingers: a.fingers.map((c) => c.map(at2)), thumb: a.thumbs.map(at2) });
      return { r: hand(arms.r), l: hand(arms.l) };
    },
    handsOnScreen: () => {
      const arms = current?.anim?.arms;
      const cam = scene.activeCamera;
      if (!arms || !cam || cam !== eye) return null;
      const m = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
      const v = cam.getViewMatrix();
      const at2 = (n) => {
        n.computeWorldMatrix(true);
        const p = n.getAbsolutePosition();
        const s = Vector3.TransformCoordinates(p, m);
        return { x: s.x, y: s.y, ahead: Vector3.TransformCoordinates(p, v).z };
      };
      return { r: at2(arms.r.hand), l: at2(arms.l.hand) };
    },
    /** The posed character's measured hands (length, width, thickness in model m; null: the rig's own). */
    hands: () => {
      const h = current?.anim.ch.hands;
      const pick = (x) => x ? { length: x.length, width: x.width, thickness: x.thickness, curl: x.curl, fingers: x.fingers } : null;
      return h ? { r: pick(h.r), l: pick(h.l) } : null;
    },
    inside: () => held && current ? gripInside([...rig?.drawnMeshes ?? [], ...current.anim.ch.meshes], held) : null,
    /** Measurements of the third-person pose as drawn (tools/gripAudit.ts; tools/content/grip-audit.mjs ranks them). */
    audit: () => posed ? auditGrip(posed.ch, posed.weapon, posed.hold) : null,
    /** Curl test: close the hands by this share of their curl (1 as the game does; 0 open), and redraw. */
    curl: async (share) => {
      setCurlShare(share);
      await settle(4);
    },
    /** The first-person pistol hold, changed live (characterAnimator PISTOL; to tune it), and redrawn. Returns it. */
    pistol: async (tune = {}) => {
      const now = { ...setPistolTune(tune) };
      await settle(4);
      return now;
    },
    /**
     * Full-body first person (`pose(look, weapon, 'body')`): the view's pitch (radians, the game's: + looks up), and the
     * body's motion (speed m/s, stance 0 standing / 1 crouched, airborne); `drop` lowers the eye (m, a crouch).
     */
    /**
     * Full body: look at the posed body from outside (from its right side, `alpha` round), or back through its eyes (null).
     * `near`: close on the held gun instead (`radius` m off, `beta` from above), to see how the hands hold it.
     */
    outside: async (alpha, near) => {
      if (alpha === null) scene.activeCamera = eye;
      else {
        if (near && held) {
          held.computeWorldMatrix(true);
          orbit.target.copyFrom(held.getAbsolutePosition());
        } else orbit.target.set(0, 1.2, 0);
        orbit.alpha = alpha;
        orbit.beta = near?.beta ?? 1.3;
        orbit.radius = near ? near.radius ?? 0.45 : 2.4;
        scene.activeCamera = orbit;
      }
      await settle(4);
    },
    look: async (pitch, motion = {}) => {
      eyePitch = pitch;
      eyeDrop = motion.drop ?? 0;
      Object.assign(still, { speed: motion.speed ?? 0, stance: motion.stance ?? 0, airborne: !!motion.airborne, sprinting: !!motion.sprinting });
      await settle(30);
    },
    /**
     * Third person in motion (the legs step in place; the animator is fed 1/30 s a frame): the body's motion (speed,
     * moveAngle, stance, sprinting; `pitch` the aim) and `rate` shots a second fired meanwhile (0: none).
     */
    drive: async (motion, rate = 0, frames2 = 30) => {
      if (motion.pitch !== void 0) eyePitch = motion.pitch;
      const { pitch: _pitch, ...rest } = motion;
      Object.assign(still, { moveAngle: 0, speed: 0, ...rest });
      fireRate = rate;
      await settle(frames2);
    },
    /**
     * Animation cost: `n` more characters of `look` (each holding `weapon`, in a grid behind the posed one) driven by
     * the same motion (`drive`), or none (n 0; n < 0 keeps the crowd there is). Returns, over `seconds`, the mean milliseconds a frame spends
     * evaluating clips and in the animators' after-clip work (aim, IK, grip), and the playing animatables.
     */
    crowd: async (look, n, weapon = "core.rifle", seconds = 3) => {
      if (n >= 0) for (const a of crowd.splice(0)) a.dispose();
      for (let i = 0; i < n; i++) {
        const ch = await characters.create({ look }, `crowd_${i}`);
        ch.root.position.set(i % 12 * 1.2 - 6.6, 0, 3 + Math.floor(i / 12) * 1.5);
        const a = new CharacterAnimator(scene, ch);
        a.hold(await models.instantiate(getWeapon(weapon).view.model, `crowd_w${i}`), getWeapon(weapon).view.hold);
        crowd.push(a);
      }
      await settle(20);
      let t0 = 0;
      let anim = 0;
      let after = 0;
      let count = 0;
      const b = scene.onBeforeAnimationsObservable.add(() => t0 = performance.now());
      const m = scene.onAfterAnimationsObservable.add(() => {
        const t = performance.now();
        anim += t - t0;
        t0 = t;
      }, void 0, true);
      const e = scene.onAfterAnimationsObservable.add(() => {
        after += performance.now() - t0;
        count++;
      });
      const until = performance.now() + seconds * 1e3;
      while (performance.now() < until) await settle(1);
      scene.onBeforeAnimationsObservable.remove(b);
      scene.onAfterAnimationsObservable.remove(m);
      scene.onAfterAnimationsObservable.remove(e);
      return { frames: count, animMs: anim / Math.max(1, count), afterMs: after / Math.max(1, count), animatables: scene.animatables.length };
    },
    /**
     * Which way the posed character's palms were read (handProbe.skinHandFrame): per hand, the cue that decided and
     * each cue's vote (+ agrees), and `rig`: the rig's own reading in the pose as drawn (the thumb's side of the
     * knuckles; + agrees). Null for a hand without a frame of its own.
     */
    palms: () => {
      const ch = current?.anim.ch;
      if (!ch) return null;
      const out = {};
      for (const side of ["l", "r"]) {
        const f = skinHandFrame(ch.meshes, (n) => ch.joints.get(n), side, ch.hands[side]?.palmSide);
        const j = (n) => ch.joints.get(`${n}_${side}`);
        const [hand, knuckle, index, pinky, thumb] = [j("hand"), j("middle_01"), j("index_01"), j("pinky_01"), j("thumb_02")];
        let rig2 = null;
        if (f && hand && knuckle && index && pinky && thumb) {
          for (const n of [hand, knuckle, index, pinky, thumb]) n.computeWorldMatrix(true);
          const wrist = hand.getAbsolutePosition();
          const fwd = knuckle.getAbsolutePosition().subtract(wrist).normalize();
          const across = index.getAbsolutePosition().subtract(pinky.getAbsolutePosition()).normalize();
          const t = thumb.getAbsolutePosition().subtract(wrist);
          const side_ = t.subtract(fwd.scale(Vector3.Dot(t, fwd))).subtract(across.scale(Vector3.Dot(t, across)));
          const palm = Vector3.TransformNormal(f.palm, hand.getWorldMatrix()).normalize();
          rig2 = Math.round(Vector3.Dot(side_.normalize(), palm) * 100) / 100;
        }
        const own = (current?.anim).arms?.[side]?.frame;
        out[side] = f ? { by: f.by, votes: f.votes, rig: rig2, fingers: ch.hands[side]?.fingers ?? "rig", used: own ? Math.round(Vector3.Dot(own.palm, f.palm) * 100) / 100 : null } : null;
      }
      return out;
    },
    /** Before/after: hands built from now on read their palms by `rule` (`joints`, the default, or `old`). */
    palmRule: (rule) => setPalmRule(rule),
    /** The posed character's limbs, joints and skin (third person; tools/content/limb-audit.mjs). */
    limbs: () => posed ? limbSamples(posed.ch) : null,
    /** The limb audit's before/after: hold the posed legs at their rest rotations (true) or let the clips pose them (false). */
    legsAtRest: async (on) => (legsAtRest = on, await settle(4)),
    /** The limbs fix's before/after (docs/CHARACTER_LIMBS.md, "After"): off (false), the clips' standing legs, the old elbow pole and no forearm twist share. Pose again after. */
    limbFix: (on) => setStandShare(on ? 1 : 0),
    /** The posed character's wrists and forearms (any view): bend and twist off rest, degrees (tools/content/limb-audit.mjs `WRISTS=1`). */
    wrists: () => wristOf ? wristMeasures(wristOf.ch, wristOf.rest) : null,
    /** World positions of the posed character's joints (third person), by name. */
    joints: () => Object.fromEntries(
      [...joints ?? /* @__PURE__ */ new Map()].map(([n, j]) => {
        j.computeWorldMatrix(true);
        const p = j.getAbsolutePosition();
        return [n, [p.x, p.y, p.z]];
      })
    )
  };
  Object.assign(window, { __grips: api });
}
export {
  openGripSheet
};
