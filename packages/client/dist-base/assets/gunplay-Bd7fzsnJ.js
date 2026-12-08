import { c1 as CORE_MATERIALS, bn as TICK_DT, ap as hypot } from "./index-C8O3weNP.js";
import { d as envSurfaceOf, f as kitSurfaceOf } from "./kitProps-Dq_L4wNd.js";
const FAMILY_DEFAULTS = {
  pistol: {
    ballistic: { velocity: 375, drag: 1.5, gravityScale: 1, energy: 450, tracerEvery: 0, tracerFinal: 0 },
    accuracy: { base: 2e-3, move: 6e-3, air: 0.02, perShot: 3e-3, tight: 1, max: 0.03, recovery: 10, ads: 0.6, adsTicks: 8 },
    kick: { pitch: [0.012], yaw: [2e-3, -2e-3], variance: 3e-3, delay: 4, settle: 12, rate: 0.35, visual: 0.5 },
    falloff: { start: 18, end: 45, min: 0.4, curve: "linear" },
    handling: { move: 1, sprintExit: 3 },
    akimbo: { cone: 1.5, kick: 1.2, reload: 1.35 },
    head: 2,
    legs: 0.8,
    arms: 0.9
  },
  // accuracy: A true first shot, but a round fired before the last one's spray has settled (about half a second) is a guess.
  revolver: {
    ballistic: { velocity: 300, drag: 0.6, gravityScale: 1, energy: 1800, tracerEvery: 1 },
    accuracy: { base: 5e-4, move: 0.012, air: 0.06, perShot: 0.022, tight: 0, max: 0.06, recovery: 3, ads: 0.5, adsTicks: 10 },
    kick: { pitch: [0.12], yaw: [0.012, -8e-3], variance: 8e-3, delay: 10, settle: 3.5, rate: 0.06, visual: 1.5 },
    falloff: { start: 25, end: 60, min: 0.7, curve: "smooth" },
    handling: { move: 1, sprintExit: 6 },
    head: 1.75,
    legs: 0.85,
    arms: 0.9
  },
  machine_pistol: {
    ballistic: { velocity: 360, drag: 1.8, gravityScale: 1, energy: 350, tracerEvery: 4 },
    accuracy: { base: 0.012, move: 6e-3, air: 0.03, perShot: 6e-3, tight: 2, max: 0.08, recovery: 16, ads: 0.85, adsTicks: 8 },
    kick: {
      pitch: [6e-3],
      yaw: [3e-3, 4e-3, -2e-3, -4e-3],
      variance: 4e-3,
      delay: 3,
      settle: 14,
      rate: 0.3,
      visual: 0.4
    },
    falloff: { start: 8, end: 25, min: 0.35, curve: "steep" },
    handling: { move: 1, sprintExit: 4 },
    akimbo: { cone: 1.6, kick: 1.25, reload: 1.35 },
    head: 1.5,
    legs: 0.85,
    arms: 0.9
  },
  // accuracy: Dead steady for five rounds, then it climbs and blooms hard; let go and it is steady again almost at once.
  smg: {
    ballistic: { velocity: 400, drag: 1.5, gravityScale: 1, energy: 400, tracerEvery: 3, tracerFinal: 5 },
    accuracy: { base: 6e-3, move: 4e-3, air: 0.03, perShot: 65e-4, tight: 5, max: 0.09, recovery: 40, ads: 0.8, adsTicks: 10 },
    kick: {
      pitch: [3e-3, 3e-3, 3e-3, 3e-3, 3e-3, 6e-3, 8e-3, 0.01, 0.011],
      yaw: [0, 1e-3, 2e-3, 3e-3, 4e-3, 2e-3, -2e-3, -4e-3, -4e-3, -2e-3],
      variance: 4e-3,
      delay: 3,
      settle: 14,
      rate: 0.3,
      visual: 0.45
    },
    falloff: { start: 15, end: 35, min: 0.35, curve: "steep" },
    handling: { move: 1, sprintExit: 5 },
    akimbo: { cone: 1.7, kick: 1.3, reload: 1.4, move: -0.03 },
    head: 1.5,
    legs: 0.85,
    arms: 0.9
  },
  rifle: {
    ballistic: { velocity: 820, drag: 0.6, gravityScale: 1, energy: 1200, tracerEvery: 3, tracerFinal: 3 },
    accuracy: {
      base: 15e-4,
      move: 8e-3,
      air: 0.035,
      perShot: 12e-4,
      tight: 3,
      max: 0.025,
      recovery: 8,
      ads: 0.4,
      adsTicks: 14
    },
    kick: {
      pitch: [0.01, 85e-4],
      yaw: [0, 1e-3, 2e-3, 2e-3, 1e-3, 0, -1e-3, -2e-3, -2e-3, -1e-3],
      variance: 2e-3,
      delay: 5,
      settle: 7,
      rate: 0.12,
      visual: 0.6
    },
    falloff: { start: 25, end: 70, min: 0.6, curve: "smooth" },
    handling: { move: 0.97, sprintExit: 8 },
    head: 2,
    legs: 0.8,
    arms: 0.9
  },
  battle_rifle: {
    ballistic: { velocity: 880, drag: 0.5, gravityScale: 1, energy: 1800, tracerEvery: 2 },
    accuracy: { base: 1e-3, move: 0.02, air: 0.06, perShot: 4e-3, tight: 1, max: 0.03, recovery: 6, ads: 0.3, adsTicks: 16 },
    kick: { pitch: [0.03], yaw: [4e-3, -3e-3], variance: 4e-3, delay: 6, settle: 6, rate: 0.1, visual: 0.8 },
    falloff: { start: 40, end: 100, min: 0.8, curve: "smooth" },
    handling: { move: 0.95, sprintExit: 9 },
    head: 2,
    legs: 0.85,
    arms: 0.9
  },
  marksman: {
    ballistic: { velocity: 900, drag: 0.45, gravityScale: 1, energy: 2e3, tracerEvery: 1 },
    accuracy: { base: 1e-3, move: 0.025, air: 0.07, perShot: 5e-3, tight: 0, max: 0.035, recovery: 5, ads: 0.3, adsTicks: 16 },
    kick: { pitch: [0.035], yaw: [3e-3, -3e-3], variance: 4e-3, delay: 6, settle: 6, rate: 0.1, visual: 0.8 },
    falloff: { start: 60, end: 150, min: 0.85, curve: "smooth" },
    handling: { move: 0.95, sprintExit: 10 },
    head: 2,
    legs: 0.85,
    arms: 0.9
  },
  // ballistic: Fast (least lead of all) but heavy: 12 cm of drop at 100 m, half a metre at 200 m.
  // accuracy: A shot taken the moment the bolt closes is a little off; wait a beat and it is dead on (patience).
  precision: {
    ballistic: { velocity: 950, drag: 0.3, gravityScale: 2.5, energy: 3e3, tracerEvery: 1 },
    accuracy: { base: 0, move: 0.03, air: 0.1, perShot: 0.015, tight: 0, max: 0.05, recovery: 1.2, ads: 0.2, adsTicks: 18 },
    kick: { pitch: [0.07], yaw: [6e-3, -4e-3], variance: 5e-3, delay: 8, settle: 5, rate: 0.08, visual: 1.1 },
    falloff: { start: 150, end: 300, min: 0.9, curve: "linear" },
    handling: { move: 0.93, sprintExit: 12 },
    head: 3,
    legs: 0.9,
    arms: 0.9
  },
  lmg: {
    ballistic: { velocity: 760, drag: 0.6, gravityScale: 1, energy: 1500, tracerEvery: 4 },
    accuracy: { base: 0.012, move: 0.03, air: 0.07, perShot: 12e-4, tight: 6, max: 0.045, recovery: 5, ads: 0.7, adsTicks: 20 },
    kick: {
      pitch: [5e-3],
      yaw: [2e-3, -1e-3, 1e-3, -2e-3],
      variance: 3e-3,
      delay: 4,
      settle: 6,
      rate: 0.12,
      visual: 0.45
    },
    falloff: { start: 30, end: 80, min: 0.7, curve: "smooth" },
    handling: { move: 0.9, sprintExit: 13 },
    head: 1.5,
    legs: 0.85,
    arms: 0.9
  },
  // ballistic: Pellets stay hitscan (spec §3.1 allows it for performance): damage loss comes from spread and per-pellet falloff.
  // accuracy: The pellet pattern is the weapon's own `spread` (pelletCone); this is aim error on top of it.
  shotgun: {
    ballistic: null,
    accuracy: { base: 0, move: 6e-3, air: 0.02, perShot: 0, tight: 0, max: 0.04, recovery: 6, ads: 0.9, adsTicks: 10 },
    kick: { pitch: [0.06], yaw: [6e-3, -6e-3], variance: 4e-3, delay: 8, settle: 5, rate: 0.1, visual: 1 },
    falloff: { start: 8, end: 28, min: 0.25, curve: "steep" },
    handling: { move: 0.97, sprintExit: 7 },
    akimbo: { pattern: 1.15, kick: 1.4, reload: 1.5 },
    head: 1.25,
    legs: 0.85,
    arms: 0.9
  }
};
const AKIMBO_BASE = { cone: 1, pattern: 1, kick: 1, reload: 1, raise: 1.25, move: 0 };
const SURFACE_TYPE_LIST = [
  { id: "concrete", name: "Concrete", ballistic: "concrete", impact: { decal: "hole", debris: ["dust", "chips", "sparks"], sound: "hard" }, footstep: "hard" },
  { id: "stone", name: "Stone (dressed)", ballistic: "stone", impact: { decal: "hole", debris: ["dust", "chips", "sparks"], sound: "hard" }, footstep: "hard" },
  { id: "rock", name: "Rock (boulders, cliffs)", ballistic: "stone", impact: { decal: "hole", debris: ["dust", "chips", "sparks"], sound: "stone" }, footstep: "hard" },
  { id: "brick", name: "Brick", ballistic: "brick", impact: { decal: "hole", debris: ["dust", "chips", "sparks"], sound: "stone" }, footstep: "hard" },
  { id: "plaster", name: "Plaster and drywall", ballistic: "drywall", impact: { decal: "hole", debris: ["dust"], sound: "hard" }, footstep: "hard" },
  { id: "wood", name: "Wood", ballistic: "wood", impact: { decal: "hole", debris: ["dust", "splinters"], sound: "wood" }, footstep: "wood" },
  { id: "thin_wood", name: "Thin wood (boards, crates)", ballistic: "thin_wood", impact: { decal: "hole", debris: ["dust", "splinters"], sound: "wood" }, footstep: "wood" },
  { id: "bark", name: "Bark (trunks, stumps, logs)", ballistic: "heavy_wood", impact: { decal: "hole", debris: ["dust", "splinters"], sound: "wood" }, footstep: "wood" },
  { id: "foliage", name: "Foliage (bushes, crowns)", ballistic: "foliage", impact: { decal: "none", debris: ["dust", "leaves"], sound: "soft" }, footstep: "foliage" },
  { id: "metal", name: "Metal (heavy)", ballistic: "metal", impact: { decal: "hole", debris: ["dust", "sparks"], sound: "metal" }, footstep: "metal" },
  { id: "sheet_metal", name: "Sheet metal (containers, vehicles)", ballistic: "thin_metal", impact: { decal: "hole", debris: ["dust", "sparks"], sound: "sheet" }, footstep: "metal" },
  { id: "glass", name: "Glass", ballistic: "glass", impact: { decal: "hole", debris: ["dust", "chips"], sound: "glass" }, footstep: "hard" },
  { id: "dirt", name: "Dirt and mud", ballistic: "soil", impact: { decal: "hole", debris: ["dust", "chips"], sound: "soft" }, footstep: "dirt" },
  { id: "grass", name: "Grass and moss", ballistic: "soil", impact: { decal: "hole", debris: ["dust", "chips"], sound: "soft" }, footstep: "grass" },
  { id: "sand", name: "Sand", ballistic: "soil", impact: { decal: "hole", debris: ["dust", "chips"], sound: "soft" }, footstep: "sand" },
  { id: "gravel", name: "Gravel", ballistic: "soil", impact: { decal: "hole", debris: ["dust", "chips"], sound: "stone" }, footstep: "gravel" },
  { id: "snow", name: "Snow", ballistic: "soil", impact: { decal: "hole", debris: ["dust", "chips"], sound: "soft" }, footstep: "snow" },
  { id: "ice", name: "Ice", ballistic: "stone", impact: { decal: "hole", debris: ["dust", "chips"], sound: "ice" }, footstep: "hard" },
  { id: "water", name: "Water", ballistic: "water", impact: { decal: "none", debris: [], sound: "water" }, footstep: "water" },
  { id: "flesh", name: "Flesh", ballistic: "flesh", impact: { decal: "none", debris: [], sound: "none" } },
  { id: "fabric", name: "Fabric (canvas, carpet, tents)", ballistic: "drywall", impact: { decal: "hole", debris: ["dust"], sound: "soft" }, footstep: "soft" },
  { id: "plastic", name: "Plastic", ballistic: "drywall", impact: { decal: "hole", debris: ["dust", "chips"], sound: "hard" }, footstep: "hard" },
  { id: "armor", name: "Armour plate (vaults, bulletproof glass)", ballistic: "armor", impact: { decal: "hole", debris: ["dust", "sparks"], sound: "metal" }, footstep: "metal" },
  { id: "energy", name: "Energy (force fields)", ballistic: "energy", impact: { decal: "none", debris: ["sparks"], sound: "none" } }
];
const SURFACE_GUESS = {
  fallback: "concrete",
  words: [
    ["metal", ["metal", "steel", "iron", "container", "barrel", "drum", "tank", "pipe", "vehicle", "truck", "car_", "_car", "bus", "train", "rail", "crane", "excavator", "machine", "sci", "orbital", "station", "space", "hangar", "gantry", "catwalk", "grate", "locker", "generator", "turret", "fence_metal", "sign", "lamp", "neon", "industrial", "factory"]],
    ["wood", ["wood", "timber", "plank", "crate", "pallet", "log", "cabin", "barn", "shack", "stall", "cart", "wagon", "fence", "table", "bench", "chair", "shelf", "door", "dock", "pier", "boat", "ship", "frontier", "wild_west", "ww_", "saloon", "medieval", "mv_"]],
    ["dirt", ["dirt", "sand", "mud", "grass", "soil", "hay", "sandbag", "earth", "ground", "desert", "dune", "snow", "jungle_floor"]]
  ]
};
const PROP_SURFACES = {
  "prop.pine": "bark",
  "prop.pine_crooked": "bark",
  "prop.rocks_tall": "rock",
  "prop.oak": "bark",
  "prop.oak_dark": "bark",
  "prop.oak_autumn": "bark",
  "prop.tree_round": "bark",
  "prop.tree_round_dark": "bark",
  "prop.tree_round_autumn": "bark",
  "prop.tree_fat": "bark",
  "prop.tree_detailed": "bark",
  "prop.tree_cone": "bark",
  "prop.tree_plateau": "bark",
  "prop.tree_thin": "bark",
  "prop.tree_blocks": "bark",
  "prop.tree_small": "bark",
  "prop.pine_tall": "bark",
  "prop.pine_tall_b": "bark",
  "prop.pine_round": "bark",
  "prop.pine_small": "bark",
  "prop.palm_tall": "bark",
  "prop.palm_short": "bark",
  "prop.bush": "foliage",
  "prop.bush_large": "foliage",
  "prop.bush_leafy": "foliage",
  "prop.bush_small": "foliage",
  "prop.bush_cone": "foliage",
  "prop.boulder_round": "rock",
  "prop.boulder_jagged": "rock",
  "prop.boulder_flat": "rock",
  "prop.rock_spire_tall": "rock",
  "prop.stump_old": "bark",
  "prop.stump_cut": "bark",
  "prop.log_big": "bark",
  "prop.log_stack": "bark",
  "prop.cliff": "rock",
  "prop.cliff_corner": "rock",
  "prop.cliff_steps": "rock",
  "prop.palm": "bark",
  "prop.palm_bent": "bark",
  "prop.tree": "bark",
  "prop.tree_tall": "bark",
  "prop.tree_autumn": "bark",
  "prop.log": "bark",
  "prop.rock_large": "rock",
  "prop.rock_medium": "rock",
  "prop.rock_small": "rock",
  "prop.rock_flat": "rock",
  "prop.stump": "bark",
  "prop.lcvp_beached": "metal",
  "prop.weapons_cache": "metal",
  "prop.mn_oak": "bark",
  "prop.mn_birch": "bark",
  "prop.mn_fir": "bark",
  "prop.mn_banana": "bark",
  "prop.mn_shrub": "foliage",
  "prop.mn_rock_spires": "rock",
  "prop.rock_pile": "rock",
  "prop.mining_excavator_deck": "metal",
  "prop.rn_dead_tree": "bark",
  "prop.eg_palm": "bark",
  "prop.jt_tree_trunk": "bark",
  "prop.landing_craft": "metal",
  "prop.landing_craft_wreck": "metal",
  "prop.landing_craft_wreck_burning": "metal",
  "prop.hedgehog_beach": "metal",
  "prop.belgian_gate": "metal",
  "prop.sandbag_stack": "dirt",
  "prop.timber_baulk": "bark",
  "prop.timber_stack": "bark",
  "prop.dory": "dirt",
  "prop.straw_bale": "dirt",
  "prop.jg_bamboo": "bark"
};
const SURFACE_TYPES = Object.fromEntries(SURFACE_TYPE_LIST.map((t) => [t.id, t]));
const propSurfaceOf = (model) => PROP_SURFACES[model] ?? envSurfaceOf(model) ?? kitSurfaceOf(model);
const MATERIALS = new Map(CORE_MATERIALS.map((m) => [m.id, m]));
const materialSurfaceOf = (id) => id ? MATERIALS.get(id)?.surface : void 0;
function materialBallisticOf(id) {
  const m = id ? MATERIALS.get(id) : void 0;
  if (!m) return void 0;
  return m.ballistic ?? (m.surface ? SURFACE_TYPES[m.surface].ballistic : void 0);
}
function guessSurface(name) {
  const n = name.toLowerCase();
  for (const [s, words] of SURFACE_GUESS.words) if (words.some((w) => n.includes(w))) return s;
  return SURFACE_GUESS.fallback;
}
const propSurface = (model) => propSurfaceOf(model) ?? guessSurface(model);
const materialSurface = (id) => materialSurfaceOf(id) ?? guessSurface(id);
const BULLET_GRAVITY = 9.81;
const NEAR_INSTANT_M = 8;
const BULLET_SUBSTEPS = 2;
const BULLET_LIFETIME = 3;
const acc = (base, move, air, perShot, tight, max, recovery, ads, adsTicks = 12) => ({ base, move, air, perShot, tight, max, recovery, ads, adsTicks });
const kick = (pitch, yaw, variance, delay, settle, rate, visual) => ({ pitch, yaw, variance, delay, settle, rate, visual });
const DEFAULT_MOVE = 1;
const DEFAULT_SPRINT_EXIT = 6;
const DEFAULT_HEAD = 2;
const DEFAULT_LEGS = 0.75;
const DEFAULT_ARMS = 0.9;
const cache = /* @__PURE__ */ new WeakMap();
function gunplayOf(def) {
  let g = cache.get(def);
  if (g) return g;
  const fam = def.family ? FAMILY_DEFAULTS[def.family] : null;
  const ballistic = def.ballistic === null ? null : def.ballistic ? { ...fam?.ballistic ?? {}, ...def.ballistic } : fam?.ballistic ?? null;
  g = {
    family: def.family ?? null,
    // Hitscan weapons with a bullet family fly; projectiles, beams and melee never do.
    ballistic: def.kind === "hitscan" && !def.view.beam ? ballistic : null,
    accuracy: def.accuracy ? { ...fam?.accuracy ?? acc(def.spread, 0.014, 0.035, 0, 0, 0.1, 6, 0.55), ...def.accuracy } : fam?.accuracy ?? null,
    // Weapons without a family kick only by their own `kick` (the exotic arsenal's old camera kick, folded in).
    // A melee weapon never kicks; its second trigger's kick (the Battle Axe's blunderbuss) settles by its own curve.
    kick: def.kick ? { ...fam?.kick ?? kick([0], [0], 0, 4, 8, 0.1, 0.5), ...def.kick } : fam?.kick ?? (def.kind === "melee" ? def.alt?.kick ?? null : null),
    reload: def.reload ?? { type: "magazine", tactical: def.reloadTicks, empty: def.reloadTicks, out: 0.35, in: 1 },
    falloff: def.falloff ?? fam?.falloff ?? null,
    handling: { move: def.handling?.move ?? fam?.handling.move ?? DEFAULT_MOVE, sprintExit: def.handling?.sprintExit ?? fam?.handling.sprintExit ?? (def.kind === "melee" ? 0 : DEFAULT_SPRINT_EXIT) },
    head: def.headshot ?? fam?.head ?? DEFAULT_HEAD,
    legs: def.legshot ?? fam?.legs ?? DEFAULT_LEGS,
    arms: def.armshot ?? fam?.arms ?? DEFAULT_ARMS
  };
  cache.set(def, g);
  return g;
}
const modded = /* @__PURE__ */ new WeakMap();
function gunplayWith(def, m) {
  const g = gunplayOf(def);
  if (!m || (m.climb ?? 1) === 1 && (m.sway ?? 1) === 1 && (m.ads ?? 1) === 1 && (m.range ?? 1) === 1 && (m.hip ?? 1) === 1) return g;
  const key = `${m.climb ?? 1}/${m.sway ?? 1}/${m.ads ?? 1}/${m.range ?? 1}/${m.hip ?? 1}`;
  let byKey = modded.get(def);
  if (!byKey) modded.set(def, byKey = /* @__PURE__ */ new Map());
  let out = byKey.get(key);
  if (out) return out;
  const climb = m.climb ?? 1;
  const sway = m.sway ?? 1;
  out = {
    ...g,
    kick: g.kick ? { ...g.kick, pitch: g.kick.pitch.map((v) => v * climb), yaw: g.kick.yaw.map((v) => v * sway), variance: g.kick.variance * sway } : null,
    accuracy: g.accuracy ? { ...g.accuracy, base: g.accuracy.base * (m.hip ?? 1), move: g.accuracy.move * (m.hip ?? 1), adsTicks: Math.max(1, Math.round((g.accuracy.adsTicks ?? 12) * (m.ads ?? 1))) } : null,
    falloff: g.falloff ? { ...g.falloff, start: g.falloff.start * (m.range ?? 1), end: g.falloff.end * (m.range ?? 1) } : null
  };
  byKey.set(key, out);
  return out;
}
const akimboCache = /* @__PURE__ */ new WeakMap();
function akimboOf(def) {
  let a = akimboCache.get(def);
  if (a !== void 0) return a;
  if (!def.akimbo) a = null;
  else {
    const { as, ...own } = def.akimbo === true ? {} : def.akimbo;
    const from = as ?? def.family;
    a = { ...AKIMBO_BASE, ...from ? FAMILY_DEFAULTS[from].akimbo : void 0, ...own };
  }
  akimboCache.set(def, a);
  return a;
}
const pairKicks = /* @__PURE__ */ new WeakMap();
function akimboKick(k, mult) {
  if (!k || mult === 1) return k;
  let by = pairKicks.get(k);
  if (!by) pairKicks.set(k, by = /* @__PURE__ */ new Map());
  let scaled = by.get(mult);
  if (!scaled) by.set(mult, scaled = { ...k, pitch: k.pitch.map((v) => v * mult), yaw: k.yaw.map((v) => v * mult), variance: k.variance * mult });
  return scaled;
}
const pairLoaders = /* @__PURE__ */ new WeakMap();
function akimboLoader(def) {
  const a = akimboOf(def);
  if (!a || a.reload === 1) return def;
  let l = pairLoaders.get(def);
  if (!l) {
    const r = gunplayOf(def).reload;
    const t = (ticks) => Math.max(1, Math.round(ticks * a.reload));
    l = { ...def, reload: r.type === "shell" ? { type: "shell", start: t(r.start), each: t(r.each), end: t(r.end) } : { ...r, tactical: t(r.tactical), empty: t(r.empty) } };
    pairLoaders.set(def, l);
  }
  return l;
}
const akimboCone = (a, aim, pattern) => aim * a.cone + pattern * a.pattern;
const akimboRaise = (def, a) => Math.round(def.raiseTicks * a.raise);
const akimboMove = (move, a) => Math.max(0.85, move + a.move);
const pairReloadTurn = (main, off, mainMag, offMag) => !main || main.t === 0 && (off.t > 0 || offMag < mainMag) ? 2 : 1;
const offBox = (w) => ({ mag: w.off?.mag ?? 0, reserve: w.reserve, ...w.off?.unchambered ? { unchambered: true } : {} });
function storeOff(w, b) {
  if (!w.off) return;
  w.off.mag = b.mag;
  w.reserve = b.reserve;
  if (b.unchambered) w.off.unchambered = true;
  else delete w.off.unchambered;
}
const LETHALITY_HEALTH = { arcade: 1.4, standard: 1, tactical: 0.72 };
const BALLISTICS_SCALE = {
  arcade: { velocity: 1.6, gravity: 0.25, drag: 0.5 },
  standard: { velocity: 1, gravity: 1, drag: 1 },
  advanced: { velocity: 0.8, gravity: 1.75, drag: 1.5 }
};
function lethalityScale(rules) {
  return 1 / (LETHALITY_HEALTH[rules.lethality ?? "standard"] ?? 1);
}
function bulletPhysics(b, rules = {}) {
  const s = BALLISTICS_SCALE[rules.ballistics ?? "standard"] ?? BALLISTICS_SCALE.standard;
  return { speed: b.velocity * s.velocity, gravity: BULLET_GRAVITY * b.gravityScale * s.gravity, drag: (b.drag ?? 0) * s.drag };
}
function falloffAt(f, dist) {
  if (!f || dist <= f.start) return 1;
  if (dist >= f.end) return f.min;
  const u = (dist - f.start) / (f.end - f.start);
  const k = f.curve === "smooth" ? u * u * (3 - 2 * u) : f.curve === "steep" ? 1 - (1 - u) * (1 - u) : u;
  return 1 - (1 - f.min) * k;
}
function speedDistance(b, ratio) {
  const drag = b.drag ?? 0;
  if (drag <= 0 || b.velocity <= 0) return null;
  const q = Math.max(0, 1 - drag * TICK_DT / BULLET_SUBSTEPS);
  return NEAR_INSTANT_M + b.velocity * q * (1 - Math.min(1, Math.max(0, ratio))) / drag;
}
function impactFalloff(gp, rules, dist, ratio) {
  const b = gp.ballistic;
  if (!b || (rules.ballistics ?? "standard") === "arcade") return falloffAt(gp.falloff, dist);
  const d = speedDistance(b, ratio);
  return falloffAt(gp.falloff, d ?? dist);
}
const newGunState = () => ({ rp: 0, ry: 0, shots: 0, idle: 1e3, spray: 0, ads: 0 });
function wobble(i) {
  let h = (i + 1) * 2654435761;
  h = Math.imul(h ^ h >>> 15, 2246822507);
  h = Math.imul(h ^ h >>> 13, 3266489909);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295 * 2 - 1;
}
function kickOf(k, i) {
  const pitch = k.pitch[Math.min(i, k.pitch.length - 1)] ?? 0;
  const yaw = (k.yaw.length ? k.yaw[i % k.yaw.length] : 0) + k.variance * wobble(i);
  return { pitch, yaw };
}
function recoilShot(g, k) {
  if (k) {
    const r = kickOf(k, g.shots);
    g.rp += r.pitch;
    g.ry += r.yaw;
  }
  g.shots++;
  g.spray++;
  g.idle = 0;
}
function counterRecoil(g, pitch, yaw) {
  if (pitch > 0 && g.rp > 0) g.rp -= Math.min(g.rp, pitch);
  if (yaw !== 0 && g.ry !== 0 && Math.sign(yaw) === Math.sign(g.ry)) g.ry -= Math.sign(g.ry) * Math.min(Math.abs(g.ry), Math.abs(yaw));
}
function counterFrom(g, dPitch, dYaw) {
  const p = dPitch < 0 && g.rp > 0 ? Math.min(g.rp, -dPitch) : 0;
  let y = 0;
  if (g.ry > 0 && dYaw < 0) y = Math.min(g.ry, -dYaw);
  else if (g.ry < 0 && dYaw > 0) y = -Math.min(-g.ry, dYaw);
  return [p, y];
}
function recoilIdle(g, k, a, interval, dt = TICK_DT) {
  g.idle++;
  if (a && g.idle > interval && g.spray > 0) g.spray = Math.max(0, g.spray - a.recovery * dt);
  const delay = k?.delay ?? 4;
  if (g.idle <= delay) return;
  const settle = k ? 1 - Math.exp(-k.settle * dt) : 1;
  const rate = (k?.rate ?? 1) * dt;
  const back = (v) => {
    const s = Math.abs(v) * settle + rate;
    return Math.abs(v) <= s ? 0 : v - Math.sign(v) * s;
  };
  g.rp = back(g.rp);
  g.ry = back(g.ry);
  if (g.rp === 0 && g.ry === 0) g.shots = 0;
}
function stepAds(g, a, aiming) {
  const step = 1 / Math.max(1, a?.adsTicks ?? 12);
  g.ads = aiming ? Math.min(1, g.ads + step) : Math.max(0, g.ads - step * 2);
}
function spreadOf(a, g, ctx) {
  const sustained = Math.max(0, g.spray - a.tight) * a.perShot;
  const moving = ctx.run > 0.25 ? a.move * Math.min(1, ctx.run) : 0;
  const cone = Math.min(a.max, a.base + moving + (ctx.airborne ? a.air : 0) + sustained);
  return cone * (1 + (a.ads - 1) * g.ads) * ctx.stance;
}
function shotCone(def, a, g, ctx) {
  return spreadOf(a, g, ctx) + (def.pellets > 1 ? def.spread : 0);
}
const NO_SCOPE_SPREAD = 0.03;
const SCOPE_UP_ADS = 0.5;
function noScopeSpread(zoomFov, ads) {
  if (!zoomFov || ads >= SCOPE_UP_ADS) return 0;
  return zoomFov < 0.5 ? NO_SCOPE_SPREAD : 0.012;
}
const SHOT_TRIGGER = { primary: 0, off: 1, alt: 2 };
function shotRoll(seq, pellet, trigger) {
  let h = Math.imul((seq | 0) ^ 625341585, 2654435761) ^ Math.imul(pellet + 1, 2246822507) ^ Math.imul(trigger + 1, 3266489909);
  const next = () => {
    h = h + 1831565813 | 0;
    let t = Math.imul(h ^ h >>> 15, 1 | h);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  return [next(), next()];
}
function shotSpreadDir(dir, spread, roll) {
  if (spread <= 0) return dir;
  const a = roll[0] * Math.PI * 2;
  const r = Math.sqrt(roll[1]) * spread;
  const up = Math.abs(dir.y) < 0.99 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let rx = up.y * dir.z - up.z * dir.y;
  let ry = up.z * dir.x - up.x * dir.z;
  let rz = up.x * dir.y - up.y * dir.x;
  const rl = hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;
  const ux = dir.y * rz - dir.z * ry;
  const uy = dir.z * rx - dir.x * rz;
  const uz = dir.x * ry - dir.y * rx;
  const c = Math.cos(a) * r;
  const s = Math.sin(a) * r;
  const x = dir.x + rx * c + ux * s;
  const y = dir.y + ry * c + uy * s;
  const z = dir.z + rz * c + uz * s;
  const l = hypot(x, y, z) || 1;
  return { x: x / l, y: y / l, z: z / l };
}
const loaders = /* @__PURE__ */ new WeakMap();
function barrelLoader(def) {
  const a = def.alt;
  if (def.magazine > 0 || !a?.reload || a.ammo !== "own") return null;
  let l = loaders.get(def);
  if (!l) {
    l = { ...def, magazine: a.max ?? 1, reload: { type: "shell", ...a.reload } };
    loaders.set(def, l);
  }
  return l;
}
const RELOAD_KINDS = ["tactical", "empty", "chamber", "shell"];
function canReload(def, w) {
  const barrel = barrelLoader(def);
  if (barrel) return canReload(barrel, { mag: w.alt ?? 0, reserve: w.reserve });
  if (def.magazine === 0 || def.heat) return false;
  if (w.unchambered) return true;
  return w.mag < def.magazine && w.reserve > 0;
}
function beginReload(def, w) {
  const barrel = barrelLoader(def);
  if (barrel) return beginReload(barrel, { mag: w.alt ?? 0, reserve: w.reserve });
  if (!canReload(def, w)) return null;
  const r = gunplayOf(def).reload;
  if (r.type === "shell") {
    const missing = Math.min(def.magazine - w.mag, w.reserve);
    return { kind: "shell", t: 0, total: r.start + r.each * missing + r.end, stage: 0 };
  }
  if (w.unchambered) return { kind: "chamber", t: 0, total: Math.max(1, Math.round(r.empty * (1 - r.in))), stage: 2 };
  const kind = w.mag > 0 ? "tactical" : "empty";
  return { kind, t: 0, total: kind === "tactical" ? r.tactical : r.empty, stage: 0 };
}
function stepReload(def, w, run) {
  const barrel = barrelLoader(def);
  if (barrel) {
    const b = { mag: w.alt ?? 0, reserve: w.reserve };
    const next = stepReload(barrel, b, run);
    w.alt = b.mag;
    w.reserve = b.reserve;
    return next;
  }
  const r = gunplayOf(def).reload;
  run.t++;
  if (r.type === "shell") {
    if (run.t >= r.start + r.each * (run.stage + 1) && w.mag < def.magazine && w.reserve > 0) {
      w.mag++;
      w.reserve--;
      run.stage++;
    }
    if (w.mag >= def.magazine || w.reserve === 0) run.total = Math.min(run.total, Math.max(run.t, r.start + r.each * run.stage) + r.end);
    return run.t >= run.total ? null : run;
  }
  if (run.kind === "chamber") {
    if (run.t >= run.total) {
      w.unchambered = false;
      return null;
    }
    return run;
  }
  const outAt = Math.max(1, Math.round(run.total * r.out));
  const inAt = Math.max(outAt, Math.round(run.total * r.in));
  if (run.stage === 0 && run.t >= outAt) {
    const keep = run.kind === "tactical" ? Math.min(1, w.mag) : 0;
    w.reserve += w.mag - keep;
    w.mag = keep;
    run.stage = 1;
  }
  if (run.stage === 1 && run.t >= inAt) {
    const take = Math.min(def.magazine - w.mag, w.reserve);
    w.mag += take;
    w.reserve -= take;
    if (run.kind === "empty" && w.mag > 0) w.unchambered = true;
    run.stage = 2;
  }
  if (run.t >= run.total) {
    if (run.kind === "empty") w.unchambered = false;
    return null;
  }
  return run;
}
const roundsReady = (w) => w.unchambered ? 0 : w.mag;
function autoReloadDue(def, box, t, busy) {
  if (def.magazine <= 0 || def.kind === "melee" || def.heat || box.reserve <= 0 || roundsReady(box) > 0) return false;
  if (t.reloadTicks > 0 || t.fireCooldown > 0 || t.raiseTicks > 0 || t.burstLeft > 0) return false;
  return !busy;
}
function flyBullet(b, gravity, drag, dt) {
  const from = { ...b.pos };
  if (drag > 0) {
    const k = Math.max(0, 1 - drag * dt);
    b.vel = { x: b.vel.x * k, y: b.vel.y * k, z: b.vel.z * k };
  }
  b.vel = { x: b.vel.x, y: b.vel.y - gravity * dt, z: b.vel.z };
  b.pos = { x: b.pos.x + b.vel.x * dt, y: b.pos.y + b.vel.y * dt, z: b.pos.z + b.vel.z * dt };
  return { from, to: { ...b.pos } };
}
function traceBullet(origin, dir, phys, maxDist, raycast) {
  const near = Math.min(NEAR_INSTANT_M, maxDist);
  const first = raycast(origin, dir, near);
  if (first !== null) return { end: { x: origin.x + dir.x * first, y: origin.y + dir.y * first, z: origin.z + dir.z * first }, time: 0, hit: true };
  const b = { pos: { x: origin.x + dir.x * near, y: origin.y + dir.y * near, z: origin.z + dir.z * near }, vel: { x: dir.x * phys.speed, y: dir.y * phys.speed, z: dir.z * phys.speed } };
  let travelled = near;
  let time = 0;
  const dt = TICK_DT / BULLET_SUBSTEPS;
  while (time < BULLET_LIFETIME && travelled < maxDist) {
    const seg = flyBullet(b, phys.gravity, phys.drag, dt);
    time += dt;
    const d = { x: seg.to.x - seg.from.x, y: seg.to.y - seg.from.y, z: seg.to.z - seg.from.z };
    const len = hypot(d.x, d.y, d.z);
    if (len < 1e-9) break;
    const u = { x: d.x / len, y: d.y / len, z: d.z / len };
    const hit = raycast(seg.from, u, len);
    if (hit !== null) return { end: { x: seg.from.x + u.x * hit, y: seg.from.y + u.y * hit, z: seg.from.z + u.z * hit }, time: time - dt + hit / len * dt, hit: true };
    travelled += len;
  }
  return { end: b.pos, time, hit: false };
}
function flightTo(b, dist, rules = {}) {
  const p = bulletPhysics(b, rules);
  const x = Math.max(0, dist - NEAR_INSTANT_M);
  const slow = p.drag > 0 ? p.drag * x / p.speed : 0;
  if (!(p.drag > 0) || slow >= 0.999) {
    const time2 = x / p.speed;
    return { time: time2, drop: 0.5 * p.gravity * time2 * time2 };
  }
  const time = -Math.log(1 - slow) / p.drag;
  return { time, drop: p.gravity / p.drag * (time - (1 - Math.exp(-p.drag * time)) / p.drag) };
}
function holdoverMarks(b, rules, distances) {
  return distances.map((dist) => ({ dist, angle: Math.atan2(flightTo(b, dist, rules).drop, Math.max(1, dist)) }));
}
function isTracer(b, n, left) {
  if (!b) return true;
  if (b.tracerFinal && left < b.tracerFinal) return true;
  return b.tracerEvery > 0 && n % b.tracerEvery === 0;
}
const MATERIAL_BALLISTICS = {
  flesh: { resist: 2500, ricochet: 0, destruction: 1 },
  glass: { resist: 150, ricochet: 0, destruction: 3 },
  thin_wood: { resist: 600, ricochet: 0, destruction: 1.5 },
  wood: { resist: 1e3, ricochet: 0, destruction: 1.2 },
  drywall: { resist: 500, ricochet: 0, destruction: 1.5 },
  stone: { resist: 6e3, ricochet: 0.1, destruction: 0.4 },
  brick: { resist: 5e3, ricochet: 0.05, destruction: 0.6 },
  concrete: { resist: 7e3, ricochet: 0.1, destruction: 0.4 },
  thin_metal: { resist: 4500, ricochet: 0.45, destruction: 0.8 },
  metal: { resist: 16e3, ricochet: 0.5, destruction: 0.5 },
  armor: { resist: 4e4, ricochet: 0.6, destruction: 0.2 },
  water: { resist: 400, ricochet: 0.2, destruction: 0 },
  soil: { resist: 5e3, ricochet: 0, destruction: 0 },
  energy: { resist: 1e9, ricochet: 0, destruction: 0 },
  // Tree trunks, stumps and logs (surface type `bark`, owner decision Q3 of PROCEDURAL_ENVIRONMENT_AUDIT.md): full
  // cover, a 0.5 m trunk stops even a precision round (3000 energy), but no ricochet off bark, unlike concrete.
  heavy_wood: { resist: 6e3, ricochet: 0, destruction: 0.3 },
  // Bushes and crowns (surface type `foliage`): rounds pass through, barely slowed (they have no collider today).
  foliage: { resist: 30, ricochet: 0, destruction: 0 }
};
const PENETRATION_MIN_ENERGY = 60;
const MAX_PENETRATIONS = 3;
const RICOCHET_MAX_ANGLE = 0.35;
const MAX_RICOCHETS = 1;
function materialClass(id, category) {
  const s = (id ?? "").toLowerCase();
  if (/glass|window|pane/.test(s)) return "glass";
  if (/drywall|plaster|paint|canvas|carpet|fabric|tent/.test(s)) return "drywall";
  if (/board|crate|plank|fence|barricade|pallet|shelf|table|chair|door|box|siding|walnut|wood|barrel_wood|keg/.test(s)) return /plank|board|crate|fence|pallet|siding|barricade/.test(s) ? "thin_wood" : "wood";
  if (/armor|vault|blast/.test(s)) return "armor";
  if (/sheet|corrugated|panel_metal|locker|cabinet|vending|car|van|bus|truck|container|grate|walkway|barrel|gas|generator|tank/.test(s)) return "thin_metal";
  if (/steel|metal|iron|plate|brass|rust|pipe|machine/.test(s)) return "metal";
  if (/brick/.test(s)) return "brick";
  if (/sand|soil|dirt|mud|grass|sandbag|rock|terrain/.test(s)) return /rock/.test(s) ? "stone" : "soil";
  if (/stone|cobble|marble|travertine|onyx|flagstone|tile|terrazzo|paving/.test(s)) return "stone";
  if (/concrete/.test(s)) return "concrete";
  if (/energy|field|neon|glow|light/.test(s)) return "energy";
  switch (category) {
    case "Wood":
      return "wood";
    case "Metal":
      return "metal";
    case "Brick":
      return "brick";
    case "Stone":
    case "Tile":
      return "stone";
    case "Fabric":
    case "Paint":
      return "drywall";
    case "Ground":
      return "soil";
    default:
      return "concrete";
  }
}
const penetrationLoss = (m, thickness) => MATERIAL_BALLISTICS[m].resist * Math.max(0, thickness);
function penetrate(energy, m, thickness) {
  const left = energy - penetrationLoss(m, thickness);
  return left >= PENETRATION_MIN_ENERGY ? left : null;
}
function ricochets(m, grazing, roll) {
  const chance = MATERIAL_BALLISTICS[m].ricochet;
  if (chance <= 0 || grazing >= RICOCHET_MAX_ANGLE) return false;
  return roll < chance * (1 - grazing / RICOCHET_MAX_ANGLE);
}
const MATERIAL_CATEGORY = new Map(CORE_MATERIALS.map((m) => [m.id, m.category]));
const surfaceMaterial = (id) => id ? materialBallisticOf(id) ?? materialClass(id, MATERIAL_CATEGORY.get(id) ?? null) : "concrete";
function propMaterial(model) {
  const s = propSurfaceOf(model);
  return s ? SURFACE_TYPES[s].ballistic : materialClass(model);
}
const DESTRUCTIBLE_MATERIAL = { crate: "thin_wood", barrel: "thin_metal", wall: "brick", glass: "glass", boards: "thin_wood", gas: "thin_metal", generator: "metal" };
function entityMaterial(e) {
  switch (e.kind) {
    case "destructible":
      return DESTRUCTIBLE_MATERIAL[e.model] ?? "wood";
    case "door":
      return "wood";
    // A Practice Target is hardened steel: rounds stop on it.
    case "target":
      return "armor";
    case "block":
      return surfaceMaterial(e.material);
    case "prop":
      return propMaterial(e.model);
    default:
      return "concrete";
  }
}
export {
  isTracer as $,
  akimboKick as A,
  BULLET_SUBSTEPS as B,
  falloffAt as C,
  shotSpreadDir as D,
  shotRoll as E,
  FAMILY_DEFAULTS as F,
  flyBullet as G,
  BULLET_LIFETIME as H,
  penetrationLoss as I,
  MAX_RICOCHETS as J,
  ricochets as K,
  MAX_PENETRATIONS as L,
  MATERIAL_BALLISTICS as M,
  NEAR_INSTANT_M as N,
  penetrate as O,
  PENETRATION_MIN_ENERGY as P,
  SURFACE_TYPES as Q,
  RICOCHET_MAX_ANGLE as R,
  SHOT_TRIGGER as S,
  entityMaterial as T,
  surfaceMaterial as U,
  lethalityScale as V,
  SCOPE_UP_ADS as W,
  RELOAD_KINDS as X,
  akimboMove as Y,
  NO_SCOPE_SPREAD as Z,
  counterFrom as _,
  gunplayWith as a,
  traceBullet as a0,
  materialSurface as a1,
  propSurface as a2,
  guessSurface as a3,
  spreadOf as b,
  bulletPhysics as c,
  recoilIdle as d,
  BULLET_GRAVITY as e,
  counterRecoil as f,
  gunplayOf as g,
  holdoverMarks as h,
  impactFalloff as i,
  stepAds as j,
  roundsReady as k,
  autoReloadDue as l,
  akimboRaise as m,
  newGunState as n,
  offBox as o,
  propMaterial as p,
  beginReload as q,
  recoilShot as r,
  shotCone as s,
  akimboLoader as t,
  stepReload as u,
  pairReloadTurn as v,
  storeOff as w,
  akimboOf as x,
  akimboCone as y,
  noScopeSpread as z
};
