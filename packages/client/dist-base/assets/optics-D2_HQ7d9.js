import { O as OPTIC_NONE, W as WEAPON_OPTICS, a as OPTIC_KINDS } from "./optics.generated-CP5pKkmC.js";
import { bc as myOpticFor, bd as myOpticsNow } from "./index-C8O3weNP.js";
const LENS_SHARE = 0.62;
const DEFAULT_RELIEF = 0.12;
const OPTIC_IN = 0.12;
const OPTIC_OUT = 0.08;
const ease = (t) => t * t * (3 - 2 * t);
function opticFrame(optic, adsFov, hipFov, blend) {
  const e = ease(Math.max(0, Math.min(1, blend)));
  const relief = optic.relief ?? DEFAULT_RELIEF;
  const adsTan = Math.tan(adsFov / 2);
  const worldTan = adsTan + (Math.tan(hipFov / 2) / optic.mag - adsTan) * e;
  const gunTan = adsTan + (optic.radius / relief / LENS_SHARE - adsTan) * e;
  return {
    worldFov: 2 * Math.atan(worldTan),
    gunFov: 2 * Math.atan(gunTan),
    squash: worldTan / gunTan,
    lens: optic.radius / relief / gunTan,
    mag: Math.tan(hipFov / 2) / worldTan
  };
}
const HIP_FOV = 1.35;
function opticOf(def, choice) {
  const w = WEAPON_OPTICS[def.id];
  if (!w) return null;
  const id = choice && w.allowed.includes(choice) ? choice : w.default;
  const kind = OPTIC_KINDS[id];
  const mag = kind.housing === "magtube" ? kind.power : id === w.default ? w.mag : void 0;
  return { id, kind, ...mag ? { mag } : {}, ...w.mount ? { mount: w.mount } : {}, ...w.window ? { window: w.window } : {} };
}
function opticChoices(def) {
  const w = WEAPON_OPTICS[def.id];
  if (!w || w.allowed.length < 2) return [];
  return [w.default, ...w.allowed.filter((a) => a !== w.default)].map((id) => ({ id, name: OPTIC_KINDS[id].name }));
}
const rosterOptics = /* @__PURE__ */ new Map();
let ownSlot = -1;
let opticsSeen = 0;
function setRosterOptics(players, own) {
  ownSlot = own;
  let changed = players.length !== rosterOptics.size || players.some((p) => !rosterOptics.has(p.slot));
  const next = /* @__PURE__ */ new Map();
  for (const p of players) {
    const op = p.op ?? {};
    const was = rosterOptics.get(p.slot);
    if (!was || Object.keys(was).length !== Object.keys(op).length || Object.keys(op).some((k) => was[k] !== op[k])) changed = true;
    next.set(p.slot, op);
  }
  rosterOptics.clear();
  for (const [k, v] of next) rosterOptics.set(k, v);
  if (changed) opticsSeen++;
  return changed;
}
const opticsVersion = () => opticsSeen;
function ownOpticsChanged() {
  opticsSeen++;
}
function opticFor(def, slot) {
  if (slot === void 0 || slot === ownSlot) return opticOf(def, myOpticFor(def.id));
  return opticOf(def, rosterOptics.get(slot)?.[def.id]);
}
function picksFor(slot) {
  if (slot === void 0 || slot === ownSlot) return myOpticsNow();
  return rosterOptics.get(slot) ?? {};
}
function builtHousing(o) {
  return !!o && (o.kind.housing === "tube" || o.kind.housing === "frame" || o.kind.housing === "magtube") && (!!o.mount || !!o.window) && !!o.kind.glass;
}
function eyepieceOf(def, o) {
  if (def.view.optic) return def.view.optic;
  if (!o || o.kind.housing !== "magtube" || !o.mount || !o.kind.glass || !o.mag) return void 0;
  const g = o.kind.glass;
  const m = o.mount;
  return { mag: o.mag, eye: [m.at[0], m.at[1] + g.rise * m.scale, m.at[2] - g.length * m.scale / 2], radius: g.half[1] * m.scale, relief: DEFAULT_RELIEF, reticle: "chevron" };
}
const opticNone = (def) => OPTIC_NONE[def.id];
function hasGlass(o) {
  return !!o && (o.kind.housing === "tube" || o.kind.housing === "frame") && (!!o.mount || !!o.window) && !!o.kind.glass && !!o.kind.mark;
}
function glassCentre(o) {
  if (o.window) return [o.window.at[0], o.window.at[1], o.window.at[2]];
  const m = o.mount;
  return [m.at[0], m.at[1] + o.kind.glass.rise * m.scale, m.at[2]];
}
function glassAt(o) {
  const c = glassCentre(o);
  if (o.window || !o.mount) return c;
  return [c[0], c[1], c[2] + o.kind.glass.length * o.mount.scale * (o.kind.housing === "tube" ? 0.3 : 0.22)];
}
function glassHalf(o) {
  if (o.window) return [o.window.half[0], o.window.half[1]];
  const g = o.kind.glass;
  return [g.half[0] * o.mount.scale, g.half[1] * o.mount.scale];
}
function aimedFov(o) {
  if (!o) return null;
  if (o.mag) return 2 * Math.atan(Math.tan(HIP_FOV / 2) / o.mag);
  return HIP_FOV * (o.kind.adsFov ?? 1);
}
const GLASS_SHARE = 0.13;
const PICTURE_MAX = 2;
function pictureScale(o, depth, fov) {
  if (!hasGlass(o) || !(depth > 0)) return 1;
  const plain = glassHalf(o)[1] / depth / Math.tan(fov / 2);
  return Math.max(1, Math.min(PICTURE_MAX, GLASS_SHARE / plain));
}
const IRONS_DEPTH = 0.36;
const IRONS_MAX = 1.6;
function ironsPicture(rearDepth) {
  return Math.max(1, Math.min(IRONS_MAX, rearDepth / IRONS_DEPTH));
}
const MARK_GAIN = 0.92;
const MARK_GAIN_CALM = 0.8;
const MARK_COLOUR = [1, 0.16, 0.12];
function onMark(kind, t) {
  const m = kind.mark;
  if (!m) return false;
  const r = Math.hypot(t[0], t[1]);
  if (r <= m.dot) return true;
  if (kind.reticle !== "ring" || !m.ring) return false;
  const w = ringWidth(m.ring);
  if (Math.abs(r - m.ring) <= w / 2) return true;
  return r > m.ring && r <= m.ring * RING_TICK && Math.min(Math.abs(t[0]), Math.abs(t[1])) <= w / 2;
}
const ringWidth = (ring) => ring * 0.09;
const RING_TICK = 1.32;
const optics = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  GLASS_SHARE,
  HIP_FOV,
  IRONS_DEPTH,
  IRONS_MAX,
  MARK_COLOUR,
  MARK_GAIN,
  MARK_GAIN_CALM,
  PICTURE_MAX,
  RING_TICK,
  aimedFov,
  builtHousing,
  eyepieceOf,
  glassAt,
  glassCentre,
  glassHalf,
  hasGlass,
  ironsPicture,
  onMark,
  opticChoices,
  opticFor,
  opticNone,
  opticOf,
  opticsVersion,
  ownOpticsChanged,
  picksFor,
  pictureScale,
  ringWidth,
  setRosterOptics
}, Symbol.toStringTag, { value: "Module" }));
export {
  DEFAULT_RELIEF as D,
  HIP_FOV as H,
  MARK_COLOUR as M,
  OPTIC_IN as O,
  RING_TICK as R,
  opticNone as a,
  opticFrame as b,
  glassCentre as c,
  builtHousing as d,
  eyepieceOf as e,
  glassAt as f,
  glassHalf as g,
  hasGlass as h,
  MARK_GAIN_CALM as i,
  MARK_GAIN as j,
  opticChoices as k,
  opticFor as l,
  OPTIC_OUT as m,
  ownOpticsChanged as n,
  opticOf as o,
  picksFor as p,
  pictureScale as q,
  ringWidth as r,
  setRosterOptics as s,
  ironsPicture as t,
  opticsVersion as u,
  optics as v
};
