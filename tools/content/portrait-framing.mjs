// A character's own Character Select portrait framing (docs/CHARACTERS.md, "Portrait framing"): what the owner sets on
// the Character Manager's Portrait tab, kept as `portrait` in its manifest (content/characters/<id>.json) and read by
// the portrait renderer (packages/client/src/frontend/portraits.ts, renderLive; tools/content/capture-portraits.mjs
// ships the pictures it makes). Pure and browser-safe: the page, the change set's check, the manifest check and the
// generator all use it.
//
//   "portrait": {
//     "yaw": 15,               degrees round the character from its front (+: towards its left), -180 to 180
//     "pitch": 3,              degrees above (+) or below (-) its aim point, -75 to 75
//     "distance": 1,           times the automatic distance (less: closer, a bigger face), 0.25 to 4
//     "offset": [0, 0, 0],     metres the aim point moves from the automatic one (x its left, y up, z its front), each -1.5 to 1.5
//     "pose": "idle",          idle (standing, arms down: the default), bind (the model's bind pose), menu (the menu's idle,
//                              its weapon in hand), clip (a frame of one of its animation clips)
//     "clip": "clip_walk",     with pose clip: the clip
//     "time": 0.4              with pose clip: seconds into it (0 to 60; past its end, its last frame)
//   }
//
// A look without one keeps the automatic framing (head and shoulders, three-quarter from its left).

export const PORTRAIT_POSES = ['idle', 'bind', 'menu', 'clip'];
export const PORTRAIT_POSE_LABELS = { idle: 'Standing (idle)', bind: 'Standing (bind pose)', menu: 'Menu idle (weapon in hand)', clip: 'A frame of an animation' };
export const PORTRAIT_LIMITS = { yaw: 180, pitch: 75, distance: [0.25, 4], offset: 1.5, time: 60 };
export const PORTRAIT_KEYS = ['yaw', 'pitch', 'distance', 'offset', 'pose', 'clip', 'time'];
const CLIP = /^clip_[a-z0-9_]+$/;

const num = (v) => typeof v === 'number' && Number.isFinite(v);

/** Problems with one framing (empty when it is fine); `at` names it in the messages. */
export function portraitProblems(p, at = 'portrait') {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return [`${at}: { yaw, pitch, distance, offset, pose } (or null: automatic)`];
  const out = [];
  for (const k of Object.keys(p)) if (!PORTRAIT_KEYS.includes(k)) out.push(`${at}.${k}: unknown (${PORTRAIT_KEYS.join(', ')})`);
  const L = PORTRAIT_LIMITS;
  if (!num(p.yaw) || Math.abs(p.yaw) > L.yaw) out.push(`${at}.yaw: degrees, -${L.yaw} to ${L.yaw}`);
  if (!num(p.pitch) || Math.abs(p.pitch) > L.pitch) out.push(`${at}.pitch: degrees, -${L.pitch} to ${L.pitch}`);
  if (!num(p.distance) || p.distance < L.distance[0] || p.distance > L.distance[1]) out.push(`${at}.distance: times the automatic distance, ${L.distance[0]} to ${L.distance[1]}`);
  if (!Array.isArray(p.offset) || p.offset.length !== 3 || !p.offset.every((x) => num(x) && Math.abs(x) <= L.offset)) out.push(`${at}.offset: [x, y, z] metres, each -${L.offset} to ${L.offset}`);
  if (!PORTRAIT_POSES.includes(p.pose)) out.push(`${at}.pose: one of ${PORTRAIT_POSES.join(', ')}`);
  if (p.pose === 'clip') {
    if (typeof p.clip !== 'string' || !CLIP.test(p.clip)) out.push(`${at}.clip: with pose clip, the clip's name (clip_<name>)`);
    if (!num(p.time) || p.time < 0 || p.time > L.time) out.push(`${at}.time: with pose clip, seconds into the clip, 0 to ${L.time}`);
  } else if (p.clip !== undefined || p.time !== undefined) out.push(`${at}: clip and time only with pose clip`);
  return out;
}

const round = (v, step) => Math.round(v / step) * step;
/** Numbers kept short in the files (0.1° turns, cm offsets, 0.001 distance, 0.01 s), -0 as 0. */
const tidyNum = (v, step) => {
  const r = Number(round(v, step).toFixed(4));
  return Object.is(r, -0) ? 0 : r;
};

/** A framing in its file form: rounded, keys in order, clip and time only with pose clip. */
export function tidyPortrait(p) {
  const out = {
    yaw: tidyNum(p.yaw, 0.1),
    pitch: tidyNum(p.pitch, 0.1),
    distance: tidyNum(p.distance, 0.001),
    offset: p.offset.map((x) => tidyNum(x, 0.001)),
    pose: p.pose,
  };
  if (p.pose === 'clip') Object.assign(out, { clip: p.clip, time: tidyNum(p.time, 0.01) });
  return out;
}

/**
 * A short stamp of a framing ('auto': none, the automatic framing). Each shipped portrait keeps the stamp of the
 * framing it was captured with (content/portrait-stamps.json), so a picture made with another framing than the manifest's
 * now is known stale: the generator (character-manifests.mjs) sets it aside and the menu renders that look live with
 * the saved framing until the next capture (QUEUE Bugs, 2026-12-02: a Portrait tab save didn't show until a capture).
 */
export function framingStamp(p) {
  if (!p) return 'auto';
  const s = JSON.stringify(portraitProblems(p).length ? p : tidyPortrait(p));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

/** Whether two framings are the same once tidied (null: automatic). */
export function samePortrait(a, b) {
  if (!a || !b) return !a && !b;
  // A malformed one (a hand-edited manifest) compares as written: the checks name what is wrong with it.
  const norm = (p) => JSON.stringify(portraitProblems(p).length ? p : tidyPortrait(p));
  return norm(a) === norm(b);
}

/**
 * The camera's direction from the aim point for a yaw and pitch (degrees): x the character's left, y up, z its front
 * (characters face +z as built).
 */
export function portraitDirection(yaw, pitch) {
  const y = (yaw * Math.PI) / 180;
  const p = (pitch * Math.PI) / 180;
  return [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
}

/** The yaw and pitch (degrees) of a direction (any length): the inverse of portraitDirection. */
export function directionAngles([x, y, z]) {
  const len = Math.hypot(x, y, z) || 1;
  return { yaw: (Math.atan2(x, z) * 180) / Math.PI, pitch: (Math.asin(y / len) * 180) / Math.PI };
}

/**
 * Where the portrait camera stands and looks for a framing, given the automatic framing's aim point (`at`, the camera
 * target before the framing's offset) and its distance (`dist`): { position, target } as [x, y, z].
 */
export function portraitCamera(at, dist, p) {
  const t = [at[0] + p.offset[0], at[1] + p.offset[1], at[2] + p.offset[2]];
  const d = portraitDirection(p.yaw, p.pitch);
  const r = dist * p.distance;
  return { position: [t[0] + d[0] * r, t[1] + d[1] * r, t[2] + d[2] * r], target: t };
}
