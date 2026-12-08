import { ap as hypot, aH as TICK_RATE, bE as lookGroup, bF as lookBranch } from "./index-BeUfPjlg.js";
import { P as POWERUP_TUNING, C as CORE_ITEMS } from "./items-DoGm0VSS.js";
const CHUTE = {
  /** Lowest height above the ground (m) a canopy can be opened at. */
  minHeight: 5,
  /** Parachute: steady sink rate and steering speed (m/s). */
  sink: 4,
  steer: 5.5,
  /** Glider: sink rate, forward speed (W speeds it up, S brakes) and sideways steering (m/s). */
  glideSink: 2.4,
  glideSpeed: 15,
  glideSteer: 4,
  /** How quickly the fall settles to the canopy's sink rate (per second): a canopy bites hard. */
  settle: 7,
  /** Automatic opener: falling faster than autoSpeed with the ground within autoHeight. */
  autoHeight: 28
};
const CHUTE_PARACHUTE = 1;
const CHUTE_GLIDER = 2;
function heightAboveGround(physics, feet, max) {
  const d = physics.raycastWorld({ x: feet.x, y: feet.y + 0.05, z: feet.z }, { x: 0, y: -1, z: 0 }, max + 0.05);
  return d === null ? null : Math.max(0, d - 0.05);
}
function wantsChute(physics, feet, velY, pull, auto) {
  if (velY > -3) return false;
  if (pull) return heightAboveGround(physics, feet, CHUTE.minHeight) === null;
  if (!auto || velY > -9) return false;
  const h = heightAboveGround(physics, feet, CHUTE.autoHeight);
  return h !== null && h > CHUTE.minHeight * 0.6;
}
function chuteVelY(velY, kind, dt) {
  const sink = -(kind === CHUTE_GLIDER ? CHUTE.glideSink : CHUTE.sink);
  return velY + (sink - velY) * Math.min(1, CHUTE.settle * dt);
}
function chuteWish(kind, yaw, forward, right) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  if (kind === CHUTE_GLIDER) {
    const speed = CHUTE.glideSpeed * (forward > 0.3 ? 1.2 : forward < -0.3 ? 0.55 : 1);
    return { x: sin * speed + cos * right * CHUTE.glideSteer, z: cos * speed - sin * right * CHUTE.glideSteer };
  }
  let x = sin * forward + cos * right;
  let z = cos * forward - sin * right;
  const l = hypot(x, z);
  if (l > 1) {
    x /= l;
    z /= l;
  }
  return { x: x * CHUTE.steer, z: z * CHUTE.steer };
}
const EXTRA_POWERUPS = ["overdrive", "regen", "rapid", "phantom", "moon", "vampire", "bottomless"];
const noPowers = () => ({ overdrive: 0, regen: 0, rapid: 0, phantom: 0, moon: 0, vampire: 0, bottomless: 0 });
const R = POWERUP_TUNING;
const OVERDRIVE_SPEED = R.overdriveSpeed;
const OVERDRIVE_PUSH = R.overdrivePush;
const OVERDRIVE_LIFT = R.overdriveLift;
const OVERDRIVE_DAMAGE = R.overdriveDamage;
const OVERDRIVE_KNOCK_EVERY_TICKS = TICK_RATE;
const REGEN_PER_TICK = R.regenPerSecond / TICK_RATE;
const RAPID_FIRE = R.rapidFire;
const RAPID_RELOAD = R.rapidReload;
const RAPID_WITH_DAMAGE = R.rapidWithDamage;
const PHANTOM_SHOWN = R.phantomShown;
const PHANTOM_REVEAL_TICKS = Math.round(R.phantomRevealSeconds * TICK_RATE);
const MOON_GRAVITY = R.moonGravity;
const MOON_JUMP = R.moonJump;
const VAMPIRE_SHARE = R.vampireShare;
const OVERDRIVE_WEAPON = "core.overdrive";
function tickPowers(p) {
  for (const k of EXTRA_POWERUPS) if (p[k] > 0) p[k]--;
}
function rapidSteps(left, rate) {
  if (left <= 0 || rate <= 1) return 0;
  const k = rate - 1;
  return Math.floor(left * k + 1e-9) - Math.floor((left - 1) * k + 1e-9);
}
const rapidFireRate = (damageBoosted) => damageBoosted ? RAPID_WITH_DAMAGE : RAPID_FIRE;
function powerMove(p) {
  return { speed: p.overdrive > 0 ? OVERDRIVE_SPEED : 1, gravity: p.moon > 0 ? MOON_GRAVITY : 1, jump: p.moon > 0 ? MOON_JUMP : 1 };
}
function powerupSeconds(kind) {
  for (const i of CORE_ITEMS) if (i.effect.kind === "powerup" && i.effect.powerup === kind) return i.effect.seconds;
  return 15;
}
function powersWire(p) {
  return EXTRA_POWERUPS.some((k) => p[k] > 0) ? EXTRA_POWERUPS.map((k) => p[k]) : void 0;
}
function powersFromWire(px) {
  const p = noPowers();
  if (px) EXTRA_POWERUPS.forEach((k, i) => p[k] = Math.max(0, px[i] ?? 0));
  return p;
}
function fillMagazine(w) {
  if (!(w.def.magazine > 0)) return false;
  let changed = false;
  if (w.mag < w.def.magazine || w.unchambered) {
    w.mag = Math.max(w.mag, w.def.magazine);
    w.unchambered = void 0;
    changed = true;
  }
  if (w.off && (w.off.mag < w.def.magazine || w.off.unchambered)) {
    w.off.mag = Math.max(w.off.mag, w.def.magazine);
    w.off.unchambered = void 0;
    changed = true;
  }
  return changed;
}
const SOLDIER_RANKS = ["Pvt.", "Pfc.", "Cpl.", "Sgt.", "SSgt.", "Lt.", "Capt.", "Maj.", "Col."];
const MARK_GROUPS = ["agency", "horror", "space", "machines", "legends", "animals", "folk", "toys", "pirates", "holiday", "historical"];
const ARMY_IDS = ["pvt", "pfc", "cpl", "sgt", "ssgt", "lt", "capt", "maj", "col"];
const STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const ARMY_RANK_NAMES = ["Private", "Private First Class", "Corporal", "Sergeant", "Staff Sergeant", "Lieutenant", "Captain", "Major", "Colonel"];
const RANK_TITLES = {
  army: SOLDIER_RANKS,
  agency: ["Asset", "Courier", "Contact", "Handler", "Operative", "Agent", "Senior Agent", "Station Chief", "Spymaster"],
  horror: ["Ghoul", "Shade", "Wraith", "Ghast", "Fiend", "Revenant", "Horror", "Dread Lord", "Overlord"],
  space: ["Cadet", "Ensign", "Pilot", "Navigator", "Flight Officer", "Commander", "Captain", "Commodore", "Admiral"],
  machines: ["Unit", "Drone", "Servo", "Automaton", "Android", "Titan", "Overseer", "Mainframe", "Prime"],
  legends: ["Squire", "Knight", "Champion", "Baron", "Earl", "Duke", "Prince", "King", "Emperor"],
  animals: ["Pup", "Cub", "Scout", "Tracker", "Hunter", "Stalker", "Prowler", "Alpha", "Apex"],
  folk: ["Rookie", "Regular", "Local", "Pro", "Ace", "Star", "Hero", "Superstar", "Icon"],
  // The Toys row (owner, 2026-11-26: "do we accommodate when turning on ranks"): its own nine, the lead's.
  toys: ["Wind-Up", "Tin Toy", "Plaything", "Favourite", "Best-Seller", "Collectible", "Keepsake", "Heirloom", "Toy of the Year"],
  // The Pirates and Holiday rows (owner, 2026-11-26 evening): their own nine each, the lead's (Pirates' unworn since
  // 2026-11-28: the pirates are Historical's).
  pirates: ["Deckhand", "Powder Monkey", "Rigger", "Gunner", "Boatswain", "Quartermaster", "First Mate", "Captain", "Pirate King"],
  holiday: ["Guest", "Reveller", "Caroler", "Merrymaker", "Host", "Toastmaster", "Grand Marshal", "Guest of Honour", "Holiday Legend"],
  // The Historical row (owner, 2026-11-27): its own nine, the lead's.
  historical: ["Commoner", "Militia", "Shieldbearer", "Veteran", "Centurion", "Chieftain", "Warlord", "Conqueror", "Immortal"]
};
const INSIGNIA_LABELS = /* @__PURE__ */ (() => Object.fromEntries([
  ...ARMY_IDS.map((id, i) => [id, ARMY_RANK_NAMES[i]]),
  ...MARK_GROUPS.flatMap((g) => STEPS.map((n) => [`${g}${n}`, RANK_TITLES[g][n - 1]]))
]))();
const OTHER_RANKS = { "Flt. Lt.": "Capt." };
const NAME_TITLES = /* @__PURE__ */ (() => {
  const own = [
    "Flt. Lt.",
    "Customs Agent",
    "Old King",
    "Sea Dog",
    "Det.",
    "Detective",
    "Dr.",
    "Doctor",
    "Prof.",
    "Professor",
    "Insp.",
    "Inspector",
    "Officer",
    "Agent",
    "Inquisitor",
    "Sarge",
    "Sergeant",
    "Corporal",
    "Private",
    "Lieutenant",
    "Major",
    "Colonel",
    "General",
    "Admiral",
    "Commander",
    "Captain",
    "Cap'n",
    "Commodore",
    "Marshal",
    "Sheriff",
    "Deputy",
    "Judge",
    "Emperor",
    "Empress",
    "Imperator",
    "King",
    "Queen",
    "Prince",
    "Princess",
    "Duke",
    "Duchess",
    "Count",
    "Countess",
    "Baron",
    "Baroness",
    "Earl",
    "Lord",
    "Lady",
    "Sir",
    "Dame",
    "Ser",
    "Squire",
    "Knight",
    "Emir",
    "Sultan",
    "Kaiser",
    "Tsar",
    "Pharaoh",
    "Chief",
    "Elder",
    "Brother",
    "Sister",
    "Father",
    "Mother",
    "Abbot",
    "Friar",
    "Madame",
    "Mme.",
    "Mister",
    "Mr.",
    "Mrs.",
    "Ms.",
    "Miss",
    "Coach",
    "Chef",
    // Found on the roster on 2026-12-03 (Gefr. Otto Brandt, Brigadier Fudge, Doc Seraphine Vale, Sensei Kobu, Master
    // Bodhi, Ambassador Zed, Envoy Ix, Mayor May, Bosun Brine, Herald Hugo, Page Perrin, Lancer Mei): other ranks, offices and honorifics.
    "Gefr.",
    "Brigadier",
    "Doc",
    "Sensei",
    "Master",
    "Ambassador",
    "Envoy",
    "Mayor",
    "Bosun",
    "Herald",
    "Page",
    "Lancer"
  ];
  const ranks = Object.values(RANK_TITLES).flat();
  return [.../* @__PURE__ */ new Set([...own, ...ranks])].sort((a, b) => b.length - a.length);
})();
function nameWithoutTitle(name) {
  for (const t of NAME_TITLES) if (name.startsWith(`${t} `) && name.length > t.length + 1) return name.slice(t.length + 1);
  return name;
}
function nameRank(name) {
  if (!name) return null;
  for (const [r, as] of Object.entries(OTHER_RANKS)) if (name.startsWith(`${r} `)) return as;
  for (const r of SOLDIER_RANKS) if (name.startsWith(`${r} `)) return r;
  return null;
}
function nameWithoutRank(name, own = false) {
  const ranks = own ? [...Object.keys(OTHER_RANKS), ...SOLDIER_RANKS] : SOLDIER_RANKS;
  for (const r of ranks) if (name.startsWith(`${r} `) && name.length > r.length + 1) return name.slice(r.length + 1);
  return name;
}
function rankGroup(look) {
  const g = lookGroup(look);
  if (g === "soldiers") return lookBranch(look) === "agency" ? "agency" : "army";
  return g ?? "folk";
}
function rankInsignia(group, step) {
  const n = Math.max(1, Math.min(9, Math.round(step)));
  return group === "army" ? ARMY_IDS[n - 1] : `${group}${n}`;
}
const T = 0.3;
const GAP = 0.2;
const H = 0.55;
const chevron = (y0) => [
  [[-1, y0], [0, y0 + H], [0, y0 + H - T], [-1, y0 - T]],
  [[0, y0 + H], [1, y0], [1, y0 - T], [0, y0 + H - T]]
];
const rocker = (y) => {
  const out = [];
  const n = 8;
  const top = (x) => y - 0.32 * (1 - x * x);
  for (let i = 0; i < n; i++) {
    const a = -0.92 + 1.84 * i / n;
    const b = -0.92 + 1.84 * (i + 1) / n;
    out.push([[a, top(a)], [b, top(b)], [b, top(b) - T * 0.85], [a, top(a) - T * 0.85]]);
  }
  return out;
};
const chevrons = (count, withRocker) => {
  const out = [];
  for (let i = 0; i < count; i++) out.push(...chevron(-i * (T + GAP)));
  if (withRocker) out.push(...rocker(-(count - 1) * (T + GAP) - T - GAP));
  return out;
};
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const star = (cx, cy, r) => Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI / 2 + i * Math.PI / 5;
  const k = i % 2 ? r * 0.42 : r;
  return [cx + Math.cos(a) * k, cy + Math.sin(a) * k];
});
const ring = (r0, r1, n = 20) => Array.from({ length: n }, (_, i) => {
  const a = i * 2 * Math.PI / n;
  const b = (i + 1) * 2 * Math.PI / n;
  return [[Math.cos(a) * r1, Math.sin(a) * r1], [Math.cos(b) * r1, Math.sin(b) * r1], [Math.cos(b) * r0, Math.sin(b) * r0], [Math.cos(a) * r0, Math.sin(a) * r0]];
});
const disc = (r, n = 14) => Array.from({ length: n }, (_, i) => [Math.cos(i * 2 * Math.PI / n) * r, Math.sin(i * 2 * Math.PI / n) * r]);
function fit(polys) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const s = Math.min(1, 2 / (x1 - x0), 2 / (y1 - y0));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const r = (v) => Math.round(v * 1e3) / 1e3;
  return polys.map((p) => p.map(([x, y]) => [r((x - cx) * s), r((y - cy) * s)]));
}
const move = (polys, k, dx = 0, dy = 0) => polys.map((p) => p.map(([x, y]) => [x * k + dx, y * k + dy]));
const ellipse = (cx, cy, rx, ry, n = 14) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i * 2 * Math.PI / n) * rx, cy + Math.sin(i * 2 * Math.PI / n) * ry]);
const tri = (a, b, c) => [a, b, c];
const MARKS = {
  agency: () => ({ fill: [...ring(0.62, 1), disc(0.32)] }),
  horror: () => ({
    // A skull: the cranium, the jaw with its teeth gaps, two eyes and a nose cut out.
    fill: [ellipse(0, 0.18, 0.86, 0.78, 18), rect(-0.5, -0.92, 0.5, -0.3)],
    cut: [ellipse(-0.34, 0.12, 0.22, 0.24, 10), ellipse(0.34, 0.12, 0.22, 0.24, 10), tri([0, -0.12], [-0.12, -0.36], [0.12, -0.36]), rect(-0.2, -0.92, -0.12, -0.62), rect(0.12, -0.92, 0.2, -0.62)]
  }),
  space: () => ({ fill: [star(0, -0.05, 1.05)] }),
  machines: () => {
    const teeth = [];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const c = Math.cos(a), sn = Math.sin(a);
      const pt = (r, w) => [c * r - sn * w, sn * r + c * w];
      teeth.push([pt(0.6, -0.17), pt(1, -0.14), pt(1, 0.14), pt(0.6, 0.17)]);
    }
    return { fill: [disc(0.74, 20), ...teeth], cut: [disc(0.3, 14)] };
  },
  legends: () => ({
    // A crown: the band and three points, a jewel on each tip.
    fill: [rect(-0.9, -0.7, 0.9, -0.28), tri([-0.9, -0.3], [-0.68, 0.62], [-0.38, -0.3]), tri([-0.32, -0.3], [0, 0.8], [0.32, -0.3]), tri([0.38, -0.3], [0.68, 0.62], [0.9, -0.3]), disc(0.13, 10).map(([x, y]) => [x - 0.68, y + 0.66]), disc(0.13, 10).map(([x, y]) => [x, y + 0.86]), disc(0.13, 10).map(([x, y]) => [x + 0.68, y + 0.66])]
  }),
  animals: () => ({
    // A paw: the pad and four toes.
    fill: [ellipse(0, -0.38, 0.56, 0.46, 16), ellipse(-0.72, 0.12, 0.2, 0.27, 10), ellipse(-0.27, 0.5, 0.21, 0.28, 10), ellipse(0.27, 0.5, 0.21, 0.28, 10), ellipse(0.72, 0.12, 0.2, 0.27, 10)]
  }),
  folk: () => ({ fill: chevron(-0.3).map((p) => p.map(([x, y]) => [x, y + 0.05])) }),
  // A toy brick: the block and its two studs on top.
  toys: () => ({ fill: [rect(-0.95, -0.62, 0.95, 0.3), rect(-0.7, 0.3, -0.2, 0.66), rect(0.2, 0.3, 0.7, 0.66)] }),
  // An anchor: the ring, the shank, the stock across it and the crown's two flukes.
  pirates: () => ({ fill: [...ring(0.12, 0.26, 12).map((p) => p.map(([x, y]) => [x, y + 0.74])), rect(-0.1, -0.72, 0.1, 0.5), rect(-0.5, 0.26, 0.5, 0.42), tri([-0.1, -0.72], [-0.82, -0.2], [-0.7, -0.42]), tri([0.1, -0.72], [0.82, -0.2], [0.7, -0.42]), tri([-0.3, -0.62], [0.3, -0.62], [0, -0.95])] }),
  // A gift: the box and its lid, the ribbon cut down the middle and a bow on top.
  // A column: the capital, the shaft with two flutes cut down it, and the base.
  historical: () => ({ fill: [rect(-0.8, 0.58, 0.8, 0.86), rect(-0.6, 0.44, 0.6, 0.58), rect(-0.45, -0.6, 0.45, 0.44), rect(-0.7, -0.74, 0.7, -0.6), rect(-0.85, -0.92, 0.85, -0.74)], cut: [rect(-0.24, -0.5, -0.12, 0.36), rect(0.12, -0.5, 0.24, 0.36)] }),
  holiday: () => ({ fill: [rect(-0.8, -0.85, 0.8, 0.2), rect(-0.92, 0.2, 0.92, 0.48), tri([0, 0.48], [-0.55, 0.9], [-0.45, 0.48]), tri([0, 0.48], [0.55, 0.9], [0.45, 0.48])], cut: [rect(-0.09, -0.85, 0.09, 0.48)] })
};
function markBadge(g, step) {
  const tier = Math.floor((step - 1) / 3);
  const bars = (step - 1) % 3;
  const m = MARKS[g]();
  const k = tier === 0 ? 1 : tier === 1 ? 0.6 : 0.5;
  const fill = move(m.fill, k);
  const cut = m.cut ? move(m.cut, k) : [];
  if (tier >= 1) fill.push(...ring(tier === 1 ? 0.8 : 0.86, 1.04, 24));
  if (tier >= 2) fill.push(...ring(0.6, 0.72, 24));
  const r = tier === 0 ? 1.05 : 1.08;
  for (let i = 0; i < bars; i++) {
    const y = -r - 0.14 - i * 0.36;
    fill.push(rect(-0.62, y - 0.22, 0.62, y));
  }
  return cut.length ? { fill, cut } : { fill };
}
function fitBadge(b) {
  const all = [...b.fill, ...b.cut ?? []];
  const f = fit(all);
  return { fill: f.slice(0, b.fill.length), cut: f.slice(b.fill.length) };
}
const armyShapes = () => ({
  pvt: chevrons(1, false),
  pfc: chevrons(1, true),
  cpl: chevrons(2, false),
  sgt: chevrons(3, false),
  ssgt: chevrons(3, true),
  lt: [rect(-0.24, -1, 0.24, 1)],
  capt: [rect(-0.78, -1, -0.3, 1), rect(0.3, -1, 0.78, 1)],
  maj: [star(0, 0, 1)],
  col: [star(-0.52, 0, 0.5), star(0.52, 0, 0.5)]
});
const BADGES = /* @__PURE__ */ (() => {
  const army = armyShapes();
  return Object.fromEntries([
    ...ARMY_IDS.map((id) => [id, { fill: fit(army[id]), cut: [] }]),
    ...MARK_GROUPS.flatMap((g) => STEPS.map((n) => [`${g}${n}`, fitBadge(markBadge(g, n))]))
  ]);
})();
const INSIGNIA_SHAPES = /* @__PURE__ */ (() => Object.fromEntries(Object.entries(BADGES).map(([id, b]) => [id, b.fill])))();
const INSIGNIA_CUTS = /* @__PURE__ */ (() => Object.fromEntries(Object.entries(BADGES).map(([id, b]) => [id, b.cut])))();
export {
  CHUTE as A,
  powersWire as B,
  CHUTE_GLIDER as C,
  powerMove as D,
  EXTRA_POWERUPS as E,
  powersFromWire as F,
  PHANTOM_SHOWN as G,
  INSIGNIA_SHAPES as I,
  MOON_JUMP as M,
  OVERDRIVE_SPEED as O,
  PHANTOM_REVEAL_TICKS as P,
  RANK_TITLES as R,
  SOLDIER_RANKS as S,
  VAMPIRE_SHARE as V,
  CHUTE_PARACHUTE as a,
  chuteWish as b,
  chuteVelY as c,
  rankInsignia as d,
  INSIGNIA_CUTS as e,
  INSIGNIA_LABELS as f,
  nameWithoutRank as g,
  nameRank as h,
  noPowers as i,
  MOON_GRAVITY as j,
  rapidSteps as k,
  rapidFireRate as l,
  RAPID_RELOAD as m,
  nameWithoutTitle as n,
  REGEN_PER_TICK as o,
  powerupSeconds as p,
  fillMagazine as q,
  rankGroup as r,
  OVERDRIVE_KNOCK_EVERY_TICKS as s,
  tickPowers as t,
  OVERDRIVE_LIFT as u,
  OVERDRIVE_PUSH as v,
  wantsChute as w,
  OVERDRIVE_WEAPON as x,
  OVERDRIVE_DAMAGE as y,
  heightAboveGround as z
};
