import { ROUTE_CRAFT_DEFS, MOUNT_DEFS } from "./mounts.generated-DD_y9mWa.js";
import { as as liveMount } from "./index-ooCRoUEi.js";
const BUILT_MOUNT_BASE = 1e4;
const AIRPLANE_MODEL = "airplane";
const MOUNT_SKINS = ["auto", "factory", "desert", "forest", "snow", "urban", "team"];
const MOUNT_SKIN_TINTS = {
  factory: null,
  desert: "#d9b77e",
  forest: "#7d9461",
  snow: "#eef2f6",
  urban: "#9097a0"
};
const MOUNT_SKIN_LABELS = {
  auto: "Automatic (team colour when it has a team)",
  factory: "Factory paint",
  desert: "Desert",
  forest: "Forest",
  snow: "Snow",
  urban: "Urban grey",
  team: "Team colour"
};
function mountTint(skin, teamColor) {
  const s = skin ?? "auto";
  if (s === "team" || s === "auto") return teamColor;
  return MOUNT_SKIN_TINTS[s];
}
const ammoRefilledBy = (a, item) => !!a.pickups?.includes(item);
const AIRPLANE_DEF = ROUTE_CRAFT_DEFS.airplane;
const DROPSHIP_DROP_MODEL = "dropship_drop";
const DROPSHIP_DROP_DEF = ROUTE_CRAFT_DEFS.dropship_drop;
const airCraftDef = (craft) => craft === "dropship" ? DROPSHIP_DROP_DEF : AIRPLANE_DEF;
const getMountDef = (id) => id === AIRPLANE_MODEL ? AIRPLANE_DEF : id === DROPSHIP_DROP_MODEL ? DROPSHIP_DROP_DEF : MOUNT_DEFS[liveMount(id)];
const placedMountDef = (id) => MOUNT_DEFS[liveMount(id)];
const FLOAT = { draft: 0.3, rise: 4, speed: 0.75, grip: 0.5 };
function mountToWorld(pos, yaw, o) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return { x: pos.x + o[0] * c + o[2] * s, y: pos.y + o[1], z: pos.z - o[0] * s + o[2] * c };
}
const ENTER_HULL_REACH = 1.6;
const ENTER_BELOW = 2.5;
const ENTER_ABOVE_ROOF = 0.6;
function enterReach(def, pos, yaw, feet) {
  const dy = feet.y - pos.y;
  if (dy <= -ENTER_BELOW || dy >= Math.max(ENTER_BELOW, def.half[1] * 2 + ENTER_ABOVE_ROOF)) return null;
  const dx = feet.x - pos.x;
  const dz = feet.z - pos.z;
  const centre = Math.hypot(dx, dz);
  if (centre <= def.enterRadius) return centre;
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const gx = Math.max(0, Math.abs(dx * c - dz * s) - def.half[0]);
  const gz = Math.max(0, Math.abs(dx * s + dz * c) - def.half[2]);
  return Math.hypot(gx, gz) <= ENTER_HULL_REACH ? centre : null;
}
const SEATED_EYE_HEIGHT = 1;
const SEATED_EYE_FORWARD = 0.15;
const SEAT_LEG_DROP = 0.45;
function cockpitEye(def, seat) {
  const s = def.seats[seat];
  if (!s) return [0, def.half[1] * 2 + SEATED_EYE_HEIGHT, 0];
  if (s.role === "driver" && def.cockpitEye) return [...def.cockpitEye];
  return [s.offset[0], s.offset[1] + SEATED_EYE_HEIGHT, s.offset[2] + SEATED_EYE_FORWARD];
}
const MOUNT_SMOKE_FRACTION = 0.6;
const MOUNT_HEAVY_SMOKE_FRACTION = 0.35;
const MOUNT_BURN_FRACTION = 0.15;
const MOUNT_BURN_SECONDS = 5;
const MOUNT_WRECK_SECONDS = 20;
const MOUNT_WRECK_FADE_SECONDS = 1.5;
const MOUNT_FLAG_ALIVE = 1;
const MOUNT_FLAG_WRECK = 2;
const MOUNT_FLAG_BURNING = 4;
const MOUNT_FLAG_CHARGING = 8;
const MOUNT_FLAG_ARC = 16;
function mountDamageState(fraction, burning = false) {
  if (burning || fraction < MOUNT_BURN_FRACTION) return "burning";
  if (fraction < MOUNT_HEAVY_SMOKE_FRACTION) return "heavy";
  if (fraction < MOUNT_SMOKE_FRACTION) return "smoking";
  return "intact";
}
function armourScale(def, hit) {
  const a = def.armour;
  if (!a) return 1;
  return (hit === "bullet" ? a.bullets : hit === "blast" ? a.blasts : hit === "melee" ? a.melee : 1) ?? 1;
}
const sealedMount = (def) => !!def.armour?.sealed;
function firingSeat(def, seat, taken) {
  const s = def.seats[seat];
  if (!s) return null;
  if (s.weapon) return seat;
  if (s.role !== "driver") return null;
  const i = def.seats.findIndex((x) => x.driverFires && x.weapon);
  return i >= 0 && !taken(i) ? i : null;
}
const ammoRefillTicks = (a, tickRate) => a.refillSeconds > 0 ? Math.max(1, Math.round(a.refillSeconds * tickRate)) : 0;
const mountMass = (def) => def.vehicle?.mass ?? 4;
const VEHICLE_LANDING_SAFE = 32;
const landingDamage = (fallSpeed, mass) => fallSpeed > VEHICLE_LANDING_SAFE ? (fallSpeed - VEHICLE_LANDING_SAFE) * 6 * mass : 0;
const VEHICLE_DAMAGE_SCALE = { normal: 1, tough: 0.5, off: 0 };
function footprintGap(a, b) {
  if (Math.abs(a.pos.y + a.half[1] - (b.pos.y + b.half[1])) > a.half[1] + b.half[1]) return null;
  const axes = (yaw) => [
    { x: Math.cos(yaw), z: -Math.sin(yaw) },
    { x: Math.sin(yaw), z: Math.cos(yaw) }
  ];
  const ax = axes(a.yaw);
  const bx = axes(b.yaw);
  const radius = (half, own, l) => half[0] * Math.abs(own[0].x * l.x + own[0].z * l.z) + half[2] * Math.abs(own[1].x * l.x + own[1].z * l.z);
  const d = { x: b.pos.x - a.pos.x, z: b.pos.z - a.pos.z };
  let best = { gap: -Infinity, nx: 0, nz: 1 };
  for (const l of [...ax, ...bx]) {
    const along = d.x * l.x + d.z * l.z;
    const gap = Math.abs(along) - radius(a.half, ax, l) - radius(b.half, bx, l);
    if (gap > best.gap) best = { gap, nx: along >= 0 ? l.x : -l.x, nz: along >= 0 ? l.z : -l.z };
  }
  return best;
}
const ARC_SENTRY_SPAWN_CLEAR = 12;
function arcSentryIssues(entities) {
  const out = [];
  const spawns = entities.filter((e) => e.kind === "spawn");
  for (const e of entities) {
    if (e.kind !== "mount" || !e.model || !getMountDef(e.model)?.sentry?.arc) continue;
    let near = null;
    for (const s of spawns) {
      if (e.faction && s.faction === e.faction) continue;
      const d = Math.hypot(s.position[0] - e.position[0], s.position[2] - e.position[2]);
      if (d < ARC_SENTRY_SPAWN_CLEAR && (!near || d < near.d)) near = { id: s.id, d };
    }
    if (near) out.push({ severity: "warning", code: "mount.arc_spawn", message: `${getMountDef(e.model).displayName} ${e.id} is ${near.d.toFixed(1)} m from spawn ${near.id}: players it shoots at could spawn inside its wind-up. Keep it ${ARC_SENTRY_SPAWN_CLEAR} m away, or give it that spawn's team`, targetId: e.id });
  }
  return out;
}
const LOOK_STEER_GAIN = 2.2;
function lookSteer(right, lookYaw, vehicleYaw, speed) {
  const off = Math.atan2(Math.sin(lookYaw - vehicleYaw), Math.cos(lookYaw - vehicleYaw));
  return Math.max(-1, Math.min(1, right + off * LOOK_STEER_GAIN * (speed < -0.5 ? -1 : 1)));
}
export {
  placedMountDef as A,
  BUILT_MOUNT_BASE as B,
  MOUNT_SKIN_LABELS as C,
  FLOAT as F,
  MOUNT_SKINS as M,
  SEAT_LEG_DROP as S,
  VEHICLE_DAMAGE_SCALE as V,
  arcSentryIssues as a,
  airCraftDef as b,
  armourScale as c,
  MOUNT_BURN_FRACTION as d,
  enterReach as e,
  firingSeat as f,
  getMountDef as g,
  MOUNT_WRECK_SECONDS as h,
  MOUNT_WRECK_FADE_SECONDS as i,
  ammoRefillTicks as j,
  ammoRefilledBy as k,
  lookSteer as l,
  mountToWorld as m,
  MOUNT_BURN_SECONDS as n,
  footprintGap as o,
  mountMass as p,
  landingDamage as q,
  MOUNT_FLAG_ALIVE as r,
  sealedMount as s,
  MOUNT_FLAG_WRECK as t,
  MOUNT_FLAG_BURNING as u,
  MOUNT_FLAG_CHARGING as v,
  MOUNT_FLAG_ARC as w,
  mountTint as x,
  cockpitEye as y,
  mountDamageState as z
};
