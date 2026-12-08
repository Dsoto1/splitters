import { ap as hypot, bD as BUTTON_JUMP } from "./index-C8O3weNP.js";
import { C as CORE_WEAPONS } from "./weaponTable-BN90-wto.js";
const DISC_POWERS = ["fast", "triple", "split", "freeze"];
const DISC_POWER_LABELS = {
  fast: "Fast Discs",
  triple: "Triple Discs",
  split: "Splitting Discs",
  freeze: "Freeze Discs"
};
const DISC_POWER_SHOTS = 3;
const DISC_SPAWN_GUARD_SECONDS = 2;
const DISC_KNOCK_CREDIT_SECONDS = 6;
const TRIPLE_SPREAD = 0.2;
const ARENA_DISC = "core.arena_disc";
function discThrows(spec, power) {
  const disc = spec.disc ?? { push: 10, lift: 4 };
  switch (power) {
    case "fast":
      return [{ spec: { ...spec, speed: spec.speed * 1.7, disc: { ...disc, push: disc.push * 1.15 } }, yaw: 0 }];
    case "triple":
      return [0, -TRIPLE_SPREAD, TRIPLE_SPREAD].map((yaw) => ({ spec, yaw }));
    case "split":
      return [{ spec: { ...spec, disc: { ...disc, split: true } }, yaw: 0 }];
    case "freeze":
      return [{ spec: { ...spec, disc: { push: disc.push * 0.35, lift: 1 }, status: { kind: "chill", seconds: 2, amount: 1 } }, yaw: 0 }];
    default:
      return [{ spec, yaw: 0 }];
  }
}
function splitVelocities(vel) {
  return [-0.45, 0.45].map((a) => ({ x: vel.x * Math.cos(a) - vel.z * Math.sin(a), y: vel.y, z: vel.x * Math.sin(a) + vel.z * Math.cos(a) }));
}
function discApproach(pos, vel, target) {
  const rx = target.x - pos.x;
  const ry = target.y - pos.y;
  const rz = target.z - pos.z;
  const v2 = vel.x * vel.x + vel.y * vel.y + vel.z * vel.z;
  if (v2 < 1e-6) return null;
  const t = (rx * vel.x + ry * vel.y + rz * vel.z) / v2;
  if (t <= 0) return null;
  const dx = pos.x + vel.x * t - target.x;
  const dy = pos.y + vel.y * t - target.y;
  const dz = pos.z + vel.z * t - target.z;
  return { t, miss: hypot(dx, dy, dz) };
}
function dodgeDisc(input, self, discs, floorAt) {
  const chest = { x: self.pos.x, y: self.pos.y + 1, z: self.pos.z };
  let threat = null;
  for (const d of discs) {
    const a = discApproach(d.pos, d.vel, chest);
    if (a && a.t < 0.7 && a.miss < 1.6) {
      threat = d;
      break;
    }
  }
  if (!threat) return false;
  const h = hypot(threat.vel.x, threat.vel.z) || 1;
  const side = { x: -threat.vel.z / h, z: threat.vel.x / h };
  const toMe = { x: chest.x - threat.pos.x, z: chest.z - threat.pos.z };
  const pref = side.x * toMe.x + side.z * toMe.z >= 0 ? 1 : -1;
  for (const s of [pref, -pref]) {
    const step = { x: chest.x + side.x * s * 2, y: self.pos.y, z: chest.z + side.z * s * 2 };
    if (!floorAt(step)) continue;
    const right = side.x * s * Math.cos(self.yaw) - side.z * s * Math.sin(self.yaw);
    const fwd = side.x * s * Math.sin(self.yaw) + side.z * s * Math.cos(self.yaw);
    input.right = Math.max(-1, Math.min(1, right * 1.4));
    input.forward = Math.max(-1, Math.min(1, fwd * 1.4));
    if (self.grounded) input.buttons |= BUTTON_JUMP;
    return true;
  }
  if (self.grounded) input.buttons |= BUTTON_JUMP;
  return true;
}
function keepOnDeck(input, self, floorAt) {
  if (!self.grounded && self.padFlight) {
    input.forward = 0;
    input.right = 0;
    return true;
  }
  const sin = Math.sin(input.yaw);
  const cos = Math.cos(input.yaw);
  const push = hypot(self.vx ?? 0, self.vz ?? 0);
  if (!self.grounded && push > 1 && !floorAt(self.pos)) {
    const bx = -(self.vx ?? 0) / push;
    const bz = -(self.vz ?? 0) / push;
    input.forward = bx * sin + bz * cos;
    input.right = bx * cos - bz * sin;
    return true;
  }
  if (!input.forward && !input.right) return false;
  const wx = sin * input.forward + cos * input.right;
  const wz = cos * input.forward - sin * input.right;
  const len = hypot(wx, wz);
  if (len < 0.05) return false;
  for (const reach of [0.7, 1.4]) {
    if (!floorAt({ x: self.pos.x + wx / len * reach, y: self.pos.y, z: self.pos.z + wz / len * reach })) {
      input.forward = 0;
      input.right = 0;
      return true;
    }
  }
  return false;
}
const weapon = (weapon2, respawnSeconds, botValue, rolls) => ({ id: `core.weapon_${weapon2.slice(5)}`, displayName: CORE_WEAPONS[weapon2].displayName, effect: { kind: "weapon", weapon: weapon2 }, respawnSeconds, botValue, ...rolls === false ? { rolls } : {} });
const PICKUP_RULES = {
  pickup: { radius: 1.1 },
  // absorb: two thirds
  armor: { max: 100, absorb: 0.6666666666666666 },
  // overdrive: Overdrive: can't be hurt, overdriveSpeed times as fast; touching an enemy knocks them back and up (overdrivePush, overdriveLift m/s) for overdriveDamage, once a second per enemy (a fall soon after is your kill).
  // regen: Regen: regenPerSecond health a second, up to full.
  // rapid: Rapid Fire: the fire cooldown and reload run rapidFire / rapidReload times as fast; with Double Damage on too, the fire rate is rapidWithDamage (2 x 1.2 = 2.4 times the damage a second at most, not 3: spec section 10, moderate TTK).
  // phantom: Phantom: enemies see phantomShown of you (a shimmer); firing shows you for phantomRevealSeconds.
  // moon: Moon Boots: moonGravity times the gravity, moonJump times the jump, no fall damage.
  // vampire: Vampire: vampireShare of the damage your hits deal comes back to you as health, up to full.
  powerup: { speedBoost: 1.35, damageBoost: 2 }
};
const POWERUP_TUNING = { overdriveSpeed: 1.15, overdrivePush: 9, overdriveLift: 4.5, overdriveDamage: 10, regenPerSecond: 5, rapidFire: 1.5, rapidReload: 1.5, rapidWithDamage: 1.2, phantomShown: 0.12, phantomRevealSeconds: 1, moonGravity: 0.45, moonJump: 1.35, vampireShare: 0.25 };
const CORE_ITEMS = [
  { id: "core.health_small", displayName: "Health (Small)", effect: { kind: "health", amount: 25 }, respawnSeconds: 15, botValue: 0.4 },
  { id: "core.health_large", displayName: "Health (Large)", effect: { kind: "health", amount: 50 }, respawnSeconds: 25, botValue: 0.7 },
  { id: "core.armor_small", displayName: "Armor (Small)", effect: { kind: "armor", amount: 25 }, respawnSeconds: 20, botValue: 0.4 },
  { id: "core.armor_large", displayName: "Armor (Large)", effect: { kind: "armor", amount: 75 }, respawnSeconds: 30, botValue: 0.75 },
  { id: "core.ammo", displayName: "Ammo Box", effect: { kind: "ammo" }, respawnSeconds: 15, botValue: 0.3 },
  weapon("core.rifle", 15, 0.6),
  weapon("core.shotgun", 15, 0.6),
  weapon("core.sniper", 20, 0.6),
  weapon("core.launcher", 25, 0.7),
  weapon("core.smg", 15, 0.55),
  weapon("core.rockets", 30, 0.8),
  weapon("core.plasma", 25, 0.7),
  { id: "core.ammo_light", displayName: "Light Rounds", effect: { kind: "ammo", ammo: "light" }, respawnSeconds: 12, botValue: 0.25 },
  { id: "core.ammo_rifle", displayName: "Rifle Rounds", effect: { kind: "ammo", ammo: "rifle" }, respawnSeconds: 12, botValue: 0.25 },
  { id: "core.ammo_shells", displayName: "Shells", effect: { kind: "ammo", ammo: "shells" }, respawnSeconds: 12, botValue: 0.25 },
  { id: "core.ammo_sniper", displayName: "Sniper Rounds", effect: { kind: "ammo", ammo: "sniper" }, respawnSeconds: 15, botValue: 0.25 },
  { id: "core.ammo_explosive", displayName: "Explosives", effect: { kind: "ammo", ammo: "explosive" }, respawnSeconds: 20, botValue: 0.35 },
  { id: "core.ammo_cells", displayName: "Energy Cells", effect: { kind: "ammo", ammo: "cells" }, respawnSeconds: 15, botValue: 0.25 },
  { id: "core.grenades", displayName: "Frag Grenades", effect: { kind: "throwable", throwable: "frag", count: 2 }, respawnSeconds: 20, botValue: 0.45 },
  { id: "core.mines", displayName: "Proximity Mines", effect: { kind: "throwable", throwable: "mine", count: 2 }, respawnSeconds: 25, botValue: 0.4 },
  weapon("core.pulse_pistol", 15, 0.675),
  weapon("core.hand_cannon", 20, 0.7166666666666667),
  weapon("core.gilded_pistol", 60, 0.9),
  weapon("core.flare_gun", 20, 0.7166666666666667),
  weapon("core.machine_pistol", 15, 0.675),
  weapon("core.burst_rifle", 15, 0.675),
  weapon("core.battle_rifle", 20, 0.7166666666666667),
  weapon("core.laser_rifle", 25, 0.7583333333333334),
  weapon("core.marksman", 20, 0.7166666666666667),
  weapon("core.sawed_off", 15, 0.675),
  weapon("core.auto_shotgun", 20, 0.7166666666666667),
  weapon("core.flak", 25, 0.7583333333333334),
  weapon("core.railgun", 35, 0.8416666666666668),
  weapon("core.disc_launcher", 25, 0.7583333333333334),
  weapon("core.bubble_blaster", 20, 0.7166666666666667),
  weapon("core.goo_gun", 20, 0.7166666666666667),
  weapon("core.oil_slicker", 20, 0.7166666666666667),
  weapon("core.lmg", 30, 0.8),
  weapon("core.nailgun", 20, 0.7166666666666667),
  weapon("core.swarm", 35, 0.8416666666666668),
  weapon("core.guided", 40, 0.8833333333333333),
  weapon("core.singularity", 45, 0.9),
  weapon("core.arc_caster", 25, 0.7583333333333334),
  weapon("core.flamethrower", 25, 0.7583333333333334),
  weapon("core.freeze_ray", 25, 0.7583333333333334),
  { id: "core.ammo_fuel", displayName: "Fuel Canisters", effect: { kind: "ammo", ammo: "fuel" }, respawnSeconds: 15, botValue: 0.25 },
  { id: "core.ammo_chem", displayName: "Chem Canisters", effect: { kind: "ammo", ammo: "chem" }, respawnSeconds: 15, botValue: 0.25 },
  { id: "core.sticky_grenades", displayName: "Sticky Grenades", effect: { kind: "throwable", throwable: "sticky", count: 2 }, respawnSeconds: 25, botValue: 0.45 },
  { id: "core.incendiaries", displayName: "Incendiaries", effect: { kind: "throwable", throwable: "incendiary", count: 2 }, respawnSeconds: 25, botValue: 0.45 },
  { id: "core.gas_grenades", displayName: "Gas Grenades", effect: { kind: "throwable", throwable: "toxic", count: 2 }, respawnSeconds: 25, botValue: 0.4 },
  { id: "core.vortex_grenades", displayName: "Gravity Grenades", effect: { kind: "throwable", throwable: "vortex", count: 1 }, respawnSeconds: 35, botValue: 0.5 },
  weapon("core.medkit", 30, 0.5),
  weapon("core.spear", 20, 0.5),
  weapon("core.grapple", 30, 0.3),
  { id: "core.holy_bomb", displayName: "Holy Bomb", effect: { kind: "throwable", throwable: "holy", count: 1 }, respawnSeconds: 60, botValue: 0.55 },
  { id: "core.cluster_bombs", displayName: "Cluster Bombs", effect: { kind: "throwable", throwable: "cluster", count: 1 }, respawnSeconds: 40, botValue: 0.5 },
  { id: "core.sheep", displayName: "Sheep", effect: { kind: "throwable", throwable: "sheep", count: 1 }, respawnSeconds: 45, botValue: 0.55 },
  { id: "core.airstrike", displayName: "Airstrike Flare", effect: { kind: "throwable", throwable: "airstrike", count: 1 }, respawnSeconds: 60, botValue: 0.5 },
  { id: "core.sandbags", displayName: "Sandbags", effect: { kind: "throwable", throwable: "sandbag", count: 2 }, respawnSeconds: 30, botValue: 0.35 },
  { id: "core.dynamite", displayName: "Dynamite", effect: { kind: "throwable", throwable: "dynamite", count: 2 }, respawnSeconds: 30, botValue: 0.5 },
  { id: "core.powerup_speed", displayName: "Speed Boost", effect: { kind: "powerup", powerup: "speed", seconds: 15 }, respawnSeconds: 60, botValue: 0.6 },
  { id: "core.powerup_damage", displayName: "Double Damage", effect: { kind: "powerup", powerup: "damage", seconds: 15 }, respawnSeconds: 60, botValue: 0.85 },
  { id: "core.jetpack", displayName: "Jetpack", effect: { kind: "jetpack" }, respawnSeconds: 45, botValue: 0.6 },
  { id: "core.glider", displayName: "Glider", effect: { kind: "glider" }, respawnSeconds: 40, botValue: 0.35 },
  { id: "core.uav", displayName: "UAV Uplink", effect: { kind: "uav", seconds: 20 }, respawnSeconds: 75, botValue: 0.5 },
  weapon("core.arena_disc", 20, 0.5),
  weapon("core.blast_rockets", 30, 0.8),
  weapon("core.medi_beam", 30, 0.5),
  { id: "core.disc_fast", displayName: DISC_POWER_LABELS.fast, effect: { kind: "disc", power: "fast" }, respawnSeconds: 20, botValue: 0.7 },
  { id: "core.disc_triple", displayName: DISC_POWER_LABELS.triple, effect: { kind: "disc", power: "triple" }, respawnSeconds: 25, botValue: 0.75 },
  { id: "core.disc_split", displayName: DISC_POWER_LABELS.split, effect: { kind: "disc", power: "split" }, respawnSeconds: 25, botValue: 0.75 },
  { id: "core.disc_freeze", displayName: DISC_POWER_LABELS.freeze, effect: { kind: "disc", power: "freeze" }, respawnSeconds: 30, botValue: 0.8 },
  weapon("core.revolver", 20, 0.6),
  weapon("core.battle_axe", 20, 0.5),
  { id: "core.smoke_grenades", displayName: "Smoke Grenades", effect: { kind: "throwable", throwable: "smoke", count: 2 }, respawnSeconds: 25, botValue: 0.35 },
  { id: "core.ammo_box_kit", displayName: "Ammo Box Kit", effect: { kind: "throwable", throwable: "ammo_box", count: 1 }, respawnSeconds: 45, botValue: 0.3 },
  weapon("core.pistol", 15, 0.675, false),
  weapon("core.desert_carbine", 20, 0.7166666666666667),
  weapon("core.twin_rifle", 20, 0.7166666666666667),
  weapon("core.compact_carbine", 20, 0.7166666666666667),
  weapon("core.woodland_smg", 20, 0.7166666666666667),
  weapon("core.amarillo", 20, 0.7166666666666667),
  weapon("core.nova6", 25, 0.7583333333333334),
  weapon("core.lever_action", 25, 0.7583333333333334),
  weapon("core.runebreaker", 20, 0.7166666666666667),
  weapon("core.flintlock_pistol", 15, 0.675),
  weapon("core.crossbow", 25, 0.7583333333333334),
  weapon("core.blaster_x42", 20, 0.7166666666666667),
  weapon("core.laser_blaster", 15, 0.675),
  weapon("core.hornet", 20, 0.7166666666666667),
  weapon("core.katana", 20, 0.7166666666666667),
  weapon("core.scimitar", 20, 0.7166666666666667),
  weapon("core.baseball_bat", 20, 0.7166666666666667),
  weapon("core.space_shield", 25, 0.7583333333333334),
  weapon("core.heart_taser", 25, 0.7583333333333334),
  { id: "core.powerup_overdrive", displayName: "Overdrive", effect: { kind: "powerup", powerup: "overdrive", seconds: 8 }, respawnSeconds: 120, botValue: 0.95 },
  { id: "core.powerup_regen", displayName: "Regen", effect: { kind: "powerup", powerup: "regen", seconds: 20 }, respawnSeconds: 45, botValue: 0.55 },
  { id: "core.powerup_rapid", displayName: "Rapid Fire", effect: { kind: "powerup", powerup: "rapid", seconds: 15 }, respawnSeconds: 60, botValue: 0.75 },
  { id: "core.powerup_phantom", displayName: "Phantom", effect: { kind: "powerup", powerup: "phantom", seconds: 12 }, respawnSeconds: 60, botValue: 0.6 },
  { id: "core.powerup_moon", displayName: "Moon Boots", effect: { kind: "powerup", powerup: "moon", seconds: 15 }, respawnSeconds: 45, botValue: 0.4 },
  { id: "core.powerup_vampire", displayName: "Vampire", effect: { kind: "powerup", powerup: "vampire", seconds: 15 }, respawnSeconds: 60, botValue: 0.65 },
  { id: "core.powerup_bottomless", displayName: "Bottomless Mag", effect: { kind: "powerup", powerup: "bottomless", seconds: 12 }, respawnSeconds: 60, botValue: 0.7 },
  weapon("core.gladiator_shield", 25, 0.7583333333333334),
  weapon("core.riot_shield", 25, 0.7583333333333334),
  weapon("core.zulu_shield", 25, 0.7583333333333334),
  weapon("core.gladius", 20, 0.5),
  weapon("core.heat_rpg", 40, 0.8833333333333333),
  weapon("core.covert_pistol", 15, 0.675),
  weapon("core.duty_pistol", 15, 0.675),
  weapon("core.scorpion_evo", 20, 0.7166666666666667),
  weapon("core.micro_uzi", 20, 0.7166666666666667),
  weapon("core.p90", 25, 0.7583333333333334),
  weapon("core.apc9", 20, 0.7166666666666667),
  weapon("core.jungle_carbine", 25, 0.7583333333333334),
  weapon("core.m1_garand", 30, 0.8),
  weapon("core.squad_rifle", 30, 0.8)
];
const byId = new Map(CORE_ITEMS.map((i) => [i.id, i]));
const getItem = (id) => byId.get(id);
const MAX_ARMOR = PICKUP_RULES.armor.max;
const ARMOR_ABSORB = PICKUP_RULES.armor.absorb;
const SPEED_BOOST = PICKUP_RULES.powerup.speedBoost;
const DAMAGE_BOOST = PICKUP_RULES.powerup.damageBoost;
const PICKUP_RADIUS = PICKUP_RULES.pickup.radius;
const STREAK_REWARDS = [
  { kills: 3, id: "uav", name: "UAV" },
  { kills: 5, id: "supply", name: "Supply Pulse" },
  { kills: 7, id: "counter_uav", name: "Counter-UAV" },
  { kills: 9, id: "airstrike", name: "Airstrike" }
];
export {
  ARMOR_ABSORB as A,
  CORE_ITEMS as C,
  DISC_SPAWN_GUARD_SECONDS as D,
  MAX_ARMOR as M,
  POWERUP_TUNING as P,
  SPEED_BOOST as S,
  PICKUP_RADIUS as a,
  discThrows as b,
  DISC_KNOCK_CREDIT_SECONDS as c,
  dodgeDisc as d,
  DAMAGE_BOOST as e,
  DISC_POWER_SHOTS as f,
  getItem as g,
  ARENA_DISC as h,
  STREAK_REWARDS as i,
  DISC_POWERS as j,
  keepOnDeck as k,
  DISC_POWER_LABELS as l,
  splitVelocities as s
};
