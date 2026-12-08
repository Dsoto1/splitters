import { C as CreatePlane } from "./shaderMaterial-CD3gKqrR.js";
import { T as TransformNode, g as Mesh, f as CreateDisc, b as StandardMaterial, c as Color3, k as Constants, l as Vector4, d as CreateBox, E as Effect } from "./babylon-ovio-Tqh.js";
import { C as CreateCylinder } from "./cylinderBuilder-BaS2IXRK.js";
import { C as CreateTorus } from "./torusBuilder-BYhb6Qri.js";
import { d as builtHousing, h as hasGlass, g as glassHalf, c as glassCentre, f as glassAt, o as opticOf, M as MARK_COLOUR, i as MARK_GAIN_CALM, j as MARK_GAIN, r as ringWidth, R as RING_TICK } from "./optics-D2_HQ7d9.js";
import { at as reduceFlashing } from "./index-C8O3weNP.js";
import { S as ShaderMaterial } from "./shaderMaterial.pure-Zwg4b1cD.js";
import "./optics.generated-CP5pKkmC.js";
import "./vendor-BdnktCrm.js";
Effect.ShadersStore.ttOpticGlassVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec4 vClip;
void main(void) {
  gl_Position = worldViewProjection * vec4(position, 1.0);
  vClip = gl_Position;
}`;
Effect.ShadersStore.ttOpticGlassFragmentShader = `
precision highp float;
uniform vec4 mark;
uniform vec4 lens;
uniform vec3 colour;
uniform vec3 tint;
varying vec4 vClip;
void main(void) {
  vec2 t = (vClip.xy / vClip.w) * lens.xy;
  float r = length(t);
  float px = mark.z;
  float a = 1.0 - smoothstep(mark.x - px * 0.5, mark.x + px * 0.5, r);
  if (mark.y > 0.0) {
    float w = max(px * 1.2, mark.y * ${ringWidth(1).toFixed(4)});
    float ring = 1.0 - smoothstep(w * 0.5 - px * 0.5, w * 0.5 + px * 0.5, abs(r - mark.y));
    float across = min(abs(t.x), abs(t.y));
    float tick = (1.0 - smoothstep(w * 0.5 - px * 0.5, w * 0.5 + px * 0.5, across)) * step(mark.y, r) * (1.0 - smoothstep(mark.y * ${RING_TICK.toFixed(3)} - px * 0.5, mark.y * ${RING_TICK.toFixed(3)} + px * 0.5, r));
    a = max(a, max(ring, tick));
  }
  a *= mark.w;
  gl_FragColor = vec4(mix(tint, colour, a), max(a, lens.z));
}`;
const markAudit = { off: false };
const bodies = /* @__PURE__ */ new WeakMap();
function bodyMaterial(scene) {
  let m = bodies.get(scene);
  if (!m) {
    m = new StandardMaterial("opticBody", scene);
    m.diffuseColor = new Color3(0.2, 0.21, 0.23);
    m.emissiveColor = new Color3(0.07, 0.074, 0.082);
    m.specularColor = new Color3(0.3, 0.3, 0.32);
    m.specularPower = 28;
    m.backFaceCulling = false;
    bodies.set(scene, m);
  }
  return m;
}
const CLIP_NAME = "opticClip";
const clips = /* @__PURE__ */ new WeakMap();
function clipMaterial(scene) {
  let m = clips.get(scene);
  if (!m) {
    m = new StandardMaterial("opticClipMat", scene);
    m.disableColorWrite = true;
    m.disableLighting = true;
    clips.set(scene, m);
  }
  return m;
}
const glasses = /* @__PURE__ */ new WeakMap();
function glassMaterial(scene, o) {
  let byKind = glasses.get(scene);
  if (!byKind) glasses.set(scene, byKind = /* @__PURE__ */ new Map());
  let m = byKind.get(o.id);
  if (m) return m;
  m = new ShaderMaterial(`opticGlass_${o.id}`, scene, { vertex: "ttOpticGlass", fragment: "ttOpticGlass" }, { attributes: ["position"], uniforms: ["worldViewProjection", "mark", "lens", "colour", "tint"], needAlphaBlending: true });
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  m.alphaMode = Constants.ALPHA_COMBINE;
  m.setColor3("colour", new Color3(...MARK_COLOUR));
  m.setColor3("tint", new Color3(0.2, 0.3, 0.34));
  const mark = new Vector4();
  const lens = new Vector4();
  const kind = o.kind;
  const mat = m;
  m.onBindObservable.add(() => {
    const cam = scene.activeCamera;
    if (!cam) return;
    const p = cam.getProjectionMatrix().m;
    const [sx, sy] = [Math.abs(p[0]) || 1, Math.abs(p[5]) || 1];
    const px = 2 / (sy * Math.max(1, scene.getEngine().getRenderHeight()));
    mark.set(Math.max(kind.mark.dot, px * 1.5), kind.reticle === "ring" ? kind.mark.ring ?? 0 : 0, px, markAudit.off ? 0 : reduceFlashing() ? MARK_GAIN_CALM : MARK_GAIN);
    lens.set(1 / sx, 1 / sy, 0.07, 0);
    const fx = mat.getEffect();
    fx.setVector4("mark", mark);
    fx.setVector4("lens", lens);
  });
  byKind.set(o.id, m);
  return m;
}
function box(scene, w, h, d, x, y, z) {
  const b = CreateBox("opticPart", { width: w, height: h, depth: d }, scene);
  b.position.set(x, y + h / 2, z);
  return b;
}
function tubeParts(scene, o) {
  const g = o.kind.glass;
  const r = g.half[1];
  const out = r + 25e-4;
  const parts = [];
  parts.push(box(scene, 0.024, 45e-4, g.length * 0.9, 0, 0, 0));
  const lift = g.rise - out + 2e-3 - 4e-3;
  const riser = CreateCylinder("opticPart", { height: lift, diameterTop: 0.014, diameterBottom: 0.021, tessellation: 16 }, scene);
  riser.scaling.z = g.length * 0.86 / 0.021;
  riser.position.set(0, 4e-3 + lift / 2, 0);
  parts.push(riser);
  const tube = CreateCylinder("opticPart", { height: g.length, diameter: out * 2, tessellation: 28, cap: Mesh.NO_CAP, sideOrientation: Mesh.DOUBLESIDE }, scene);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, g.rise, 0);
  parts.push(tube);
  for (const z of [-g.length / 2, g.length / 2]) {
    const rim = CreateTorus("opticPart", { diameter: (r + out) * 1, thickness: (out - r) * 1.2, tessellation: 28 }, scene);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, g.rise, z);
    parts.push(rim);
  }
  const top = CreateCylinder("opticPart", { height: 9e-3, diameter: 0.014, tessellation: 12 }, scene);
  top.position.set(0, g.rise + out + 3e-3, 4e-3);
  parts.push(top);
  const side = CreateCylinder("opticPart", { height: 9e-3, diameter: 0.014, tessellation: 12 }, scene);
  side.rotation.z = Math.PI / 2;
  side.position.set(out + 3e-3, g.rise, 4e-3);
  parts.push(side);
  return parts;
}
function scopeParts(scene, o) {
  const g = o.kind.glass;
  const r = g.half[1];
  const wall = r + 28e-4;
  const foot = g.foot ?? g.length;
  const parts = [];
  parts.push(box(scene, 0.026, 6e-3, foot * 0.92, 0, 0, 0));
  for (const z of [-foot * 0.32, foot * 0.32]) {
    parts.push(box(scene, 0.014, g.rise - wall - 4e-3, 0.012, 0, 5e-3, z));
    const ring = CreateTorus("opticPart", { diameter: wall * 2 + 3e-3, thickness: 4e-3, tessellation: 24 }, scene);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, g.rise, z);
    parts.push(ring);
  }
  const tube = CreateCylinder("opticPart", { height: g.length * 0.62, diameter: wall * 2, tessellation: 28, cap: Mesh.NO_CAP, sideOrientation: Mesh.DOUBLESIDE }, scene);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, g.rise, 0);
  parts.push(tube);
  const bell = (z, len, near, far) => {
    const c = CreateCylinder("opticPart", { height: len, diameterTop: far * 2, diameterBottom: near * 2, tessellation: 28, cap: Mesh.NO_CAP, sideOrientation: Mesh.DOUBLESIDE }, scene);
    c.rotation.x = Math.PI / 2;
    c.position.set(0, g.rise, z);
    return c;
  };
  const rear = g.length * 0.19;
  parts.push(bell(-g.length * 0.31 - rear / 2, rear, wall * 1.12, wall));
  const front = g.length * 0.19;
  parts.push(bell(g.length * 0.31 + front / 2, front, wall, wall * 1.3));
  for (const [z, d] of [[-g.length / 2, wall * 1.12], [g.length / 2, wall * 1.3]]) {
    const rim = CreateTorus("opticPart", { diameter: d * 2, thickness: 3e-3, tessellation: 28 }, scene);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, g.rise, z);
    parts.push(rim);
  }
  const top = CreateCylinder("opticPart", { height: 0.01, diameter: 0.016, tessellation: 14 }, scene);
  top.position.set(0, g.rise + wall + 4e-3, 2e-3);
  parts.push(top);
  return parts;
}
function frameParts(scene, o) {
  const g = o.kind.glass;
  const [hw, hh] = g.half;
  const bar = 45e-4;
  const sill = g.rise - hh;
  const zf = g.length * 0.22;
  const deep = g.length * 0.34;
  const parts = [];
  parts.push(box(scene, hw * 2 + bar * 2, sill, g.length, 0, 0, 0));
  for (const x of [-(hw + bar / 2), hw + bar / 2]) parts.push(box(scene, bar, hh * 2 + bar, deep, x, sill, zf));
  parts.push(box(scene, hw * 2 + bar * 2, bar, deep, 0, sill + hh * 2, zf));
  const cap = CreateCylinder("opticPart", { height: 0.012, diameter: sill * 0.7, tessellation: 12 }, scene);
  cap.rotation.z = Math.PI / 2;
  cap.position.set(hw + bar + 4e-3, sill * 0.5, -g.length * 0.2);
  parts.push(cap);
  return parts;
}
function attachScopeModel(scene, gun, def, own, optic, load, tier) {
  const sm = optic?.kind.scopeModel;
  const mount = optic?.mount;
  if (!sm || !mount) return null;
  const root = new TransformNode(`scope_${def.id}`, scene);
  root.parent = gun;
  root.position.set(mount.at[0], mount.at[1], mount.at[2]);
  root.scaling.setAll(mount.scale);
  const path = tier !== "low" && sm.held?.[tier] || sm.model;
  void load(path).then(
    (node) => {
      if (root.isDisposed()) return node.dispose();
      node.parent = root;
      node.position.set(-sm.foot[0], -sm.foot[1], -sm.foot[2]);
      for (const m of node.getChildMeshes()) {
        m.isPickable = false;
        if (own) m.renderingGroupId = 1;
      }
    },
    () => void 0
  );
  return root;
}
function attachOptic(scene, gun, def, own, optic = opticOf(def), load, tier = "low") {
  if (optic?.kind.scopeModel) return load ? attachScopeModel(scene, gun, def, own, optic, load, tier) : null;
  if (!builtHousing(optic)) return null;
  if (!own && optic.window) return null;
  const root = new TransformNode(`optic_${def.id}`, scene);
  root.parent = gun;
  const mount = optic.mount && !optic.window ? optic.mount : null;
  if (mount) {
    root.position.set(mount.at[0], mount.at[1], mount.at[2]);
    root.scaling.setAll(mount.scale);
    const parts = optic.kind.housing === "tube" ? tubeParts(scene, optic) : optic.kind.housing === "magtube" ? scopeParts(scene, optic) : frameParts(scene, optic);
    const body = Mesh.MergeMeshes(parts, true, true);
    body.name = "opticBody";
    body.material = bodyMaterial(scene);
    body.parent = root;
    body.isPickable = false;
    if (own) body.renderingGroupId = 1;
  }
  if (own && hasGlass(optic)) {
    const [hw, hh] = glassHalf(optic);
    const c = glassCentre(optic);
    const round = !!mount && optic.kind.housing === "tube" || !!optic.window?.round;
    const glass = round ? CreateDisc("opticGlass", { radius: hh, tessellation: 40, sideOrientation: Mesh.DOUBLESIDE }, scene) : CreatePlane("opticGlass", { width: hw * 2, height: hh * 2, sideOrientation: Mesh.DOUBLESIDE }, scene);
    glass.material = glassMaterial(scene, optic);
    glass.parent = gun;
    glass.position.set(...glassAt(optic));
    glass.renderingGroupId = 1;
    glass.isPickable = false;
    glass.metadata = { effect: true };
    if (optic.window) {
      const clip = round ? CreateDisc(CLIP_NAME, { radius: hh, tessellation: 40, sideOrientation: Mesh.DOUBLESIDE }, scene) : CreatePlane(CLIP_NAME, { width: hw * 2, height: hh * 2, sideOrientation: Mesh.DOUBLESIDE }, scene);
      clip.material = clipMaterial(scene);
      clip.parent = gun;
      clip.position.set(c[0], c[1], c[2] + 15e-4);
      clip.renderingGroupId = 1;
      clip.isPickable = false;
      clip.metadata = { effect: true };
      clip.setEnabled(false);
    }
  }
  return root;
}
export {
  CLIP_NAME,
  attachOptic,
  markAudit
};
