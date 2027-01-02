import { add, dot, scale, type Vec3, hypot } from '../math.ts';
import { PLAYER, type Stance } from './constants.ts';
import { lastHit, rayBody, type HitBody, type LookHitbox, type ShieldShape } from './hitbox.ts';
import type { AccuracySpec, AkimboSpec, BallisticSpec, FalloffSpec, HandlingSpec, KickSpec, ReloadSpec, WeaponFamily } from './gunplay.ts';
import type { EmpSpec } from './emp.ts';
import { THROWABLES, THROWABLE_DEFS } from '../content/equipment.generated.ts';

export type WeaponKind = 'hitscan' | 'projectile' | 'melee';

/** Ammunition families: typed ammo pickups top up every owned weapon of that type. */
export const AMMO_TYPES = ['light', 'rifle', 'shells', 'sniper', 'explosive', 'cells', 'fuel', 'chem'] as const;
export type AmmoType = (typeof AMMO_TYPES)[number];
export const AMMO_LABELS: Record<AmmoType, string> = {
  light: 'Light rounds',
  rifle: 'Rifle rounds',
  shells: 'Shells',
  sniper: 'Sniper rounds',
  explosive: 'Explosives',
  cells: 'Energy cells',
  fuel: 'Fuel canisters',
  chem: 'Chem canisters',
};

/**
 * How a projectile looks on the client (index sent in snapshots: new ones go last, and none is taken out). `flame` was
 * the flamethrower's (removed, owner 2026-12-09): nothing fires it, its place is kept so the looks after it keep their
 * index. `vortexNade` is the Gravity
 * Grenade's own look (id `vortex`) (the Singularity Cannon keeps `vortex`); `smoke` the Smoke Grenade; `flareShot` the Airstrike
 * Flare's shot (a flare-gun round that marks the strike, not the Flare Gun's own burning `flare`); `ammoBox` the Ammo
 * Box Kit in flight (its crate, small); `arrow` the Crossbow's bolt (a shaft, steel head and fletching, stuck where it
 * lands); `blasterBolt` the Blaster X-42's round (an orange energy streak with a round head, unlit like the beams, steady: no flicker under Reduce flashing);
 * `stinger` the Hornet's homing dart (yellow and black); `slime` the Heart Taser's healing slime (its model); `voltBolt`
 * the Stormvolt Blaster's lightning bolt (the Blaster X-42's bolt, retinted electric cyan); `inverter` the Gravity
 * Inverter (its own model, the amber stasis cube, glowing steady once armed); `foam` the Barrier Foam Cannon's glob;
 * `pulse` and `pulseWide` the EMP Pulse Disruptor's orb, little and well charged.
 */
export const PROJECTILE_VISUALS = [
  'grenade', 'rocket', 'plasma', 'orb', 'frag', 'mine',
  'bubble', 'goo', 'oil', 'flame', 'disc', 'nail', 'flare', 'swarm', 'vortex', 'shard', 'sticky', 'molotov', 'gas', 'bolt',
  'holy', 'banana', 'sheep', 'bomblet', 'bomb', 'sandbag', 'spear', 'dynamite', 'vortexNade', 'smoke', 'flareShot',
  'ammoBox', 'arrow', 'blasterBolt', 'stinger', 'slime', 'frost', 'voltBolt', 'inverter', 'foam', 'rewind',
  'pulse', 'pulseWide',
] as const;
export type ProjectileVisual = (typeof PROJECTILE_VISUALS)[number];

/**
 * The landing looks a gun's rounds may take instead of the struck surface's own (`view.impact`; the Weapon Manager's
 * Ballistics choice, owner 2026-11-27): the looks projectiles with no blast of their own already land with (client
 * game/projectileLand.ts), each calm under Reduce flashing as it already is there.
 */
export const ROUND_IMPACT_LOOKS = ['blasterBolt', 'voltBolt', 'nail', 'shard', 'disc', 'arrow', 'stinger', 'spear', 'slime', 'frost'] as const;
export type RoundImpactLook = (typeof ROUND_IMPACT_LOOKS)[number];

/**
 * Projectile looks a gun fires, drawn leaving its muzzle: the snapshot names the shooter of a projectile a gun has
 * just fired (Match `launch`, not a throw, a cluster's bomblets or an airstrike's bombs), so clients draw it leaving
 * the shooter's muzzle as drawn now and blend it into where the host has it (client game/streamBlend.ts). Drawn from
 * the snapshot alone it left the eye about 100 ms in the past: out of the middle of the screen instead of the gun,
 * and trailing behind you while you moved. First the streams (goo, bubbles, plasma, oil),
 * then the Blaster X-42's bolts (owner, 2026-11-24: "bullets don't look like they properly leave the gun muzzle"),
 * then every projectile gun (owner, 2026-11-24, fix batch 11-25): the Crossbow's arrow, the Nailgun's nails, the
 * Hornet's stinger, the Flak's shards, the Singularity's vortex, the Heart Taser's slime, rockets, launcher grenades,
 * discs, the flares, the Swarm's rockets, the Plasma's orb, the Freeze Ray's freeze blast and the thrown spear.
 */
export const STREAM_VISUALS: ReadonlySet<ProjectileVisual> = new Set([
  'goo', 'bubble', 'plasma', 'oil', 'blasterBolt', 'voltBolt',
  'arrow', 'nail', 'stinger', 'shard', 'vortex', 'slime', 'rocket', 'grenade', 'disc', 'flare', 'swarm', 'orb', 'frost', 'spear', 'foam', 'pulse', 'pulseWide',
]);

/**
 * Lingering effects a hit leaves on a player: `burn` and `poison` hurt over
 * time, `slow` cuts speed, `chill` builds up (freeze ray) until the target
 * freezes solid for a moment.
 */
export const STATUS_KINDS = ['burn', 'poison', 'slow', 'chill', 'freeze'] as const;
export type StatusKind = (typeof STATUS_KINDS)[number];
export interface StatusHit {
  kind: StatusKind;
  /**
   * How long it lasts after the last hit (burn, poison, slow); a `freeze` (the Freeze Ray's freeze blast) holds its
   * victim in a block of ice this long (Match.freezeSolid: can't move or act, slow damage, the block solid to others).
   */
  seconds: number;
  /** Chill added per hit (1 = frozen). */
  amount?: number;
  /**
   * A chill whose shots freeze solid on a solid close hit (the Frost-Bore): FROST_SOLID_HITS of one blast's shards
   * into one target within FROST_SOLID_WINDOW_SECONDS freeze it for FROST_SOLID_SECONDS (sim/frost.ts).
   */
  solid?: boolean;
}

/**
 * Ground hazards and fields left behind by impacts: burning ground, toxic
 * clouds, sticky goo, slippery oil (which catches fire from flames and
 * explosions), singularities that drag players in, then implode, and smoke
 * that hides what is behind it (SMOKE; harmless; added last: a snapshot sends
 * the index).
 */
export const ZONE_KINDS = ['fire', 'toxic', 'goo', 'oil', 'singularity', 'smoke'] as const;
export type ZoneKind = (typeof ZONE_KINDS)[number];
/** Whether a player standing at `feet` is inside a zone: puddles are shallow discs, clouds and fields are spheres around the chest. */
export function zoneContains(kind: ZoneKind, center: Vec3, radius: number, feet: Vec3): boolean {
  if (kind === 'toxic' || kind === 'singularity') return hypot(center.x - feet.x, center.y - (feet.y + PLAYER.height * 0.55), center.z - feet.z) <= radius;
  return hypot(center.x - feet.x, center.z - feet.z) <= radius && feet.y >= center.y - 0.6 && feet.y <= center.y + 1.5;
}

/** Ground grip for movement: oil makes it slick. */
export const OIL_TRACTION = 0.3;

export interface ZoneSpec {
  kind: ZoneKind;
  radius: number;
  seconds: number;
}

/**
 * A smoke cloud (the Smoke Grenade, `zone.kind` smoke): it billows out from where the grenade lies to its full
 * `radius` over `growSeconds`, sits there, and thins over the last `fadeSeconds`. Seen through, it hides what is
 * behind it from players (drawn) and from bots and the match's sight checks (smokeBlocks), but not from bullets:
 * shots, blasts and movement pass through it. It is a ball squashed to `squash` of its radius up and down, its
 * middle `rise` of the radius above the ground it burst on.
 */
export const SMOKE = {
  growSeconds: 2.5,
  fadeSeconds: 3,
  /** Radius when it bursts, as a share of the full radius. */
  start: 0.3,
  /** Radius when it is gone, as a share (it thins out as it shrinks). */
  end: 0.55,
  squash: 0.7,
  rise: 0.45,
  /** Metres of cloud a sight line must cross to be blocked: inside it, someone this close is still seen. */
  opaque: 1.6,
  /** Over the last part of the fade it no longer hides anything (seconds before it is gone). */
  clearSeconds: 1,
} as const;

/** A smoke cloud as the sight checks see it: its middle and its radius across (up and down: SMOKE.squash of it). */
export interface SmokeCloud {
  x: number;
  y: number;
  z: number;
  radius: number;
}

/**
 * How big a smoke cloud is `age` seconds after it burst, out of `life` seconds, at full size `radius` (0 once it
 * hides nothing: its last SMOKE.clearSeconds). Shared by the match (sight) and the client (drawing).
 */
export function smokeRadius(radius: number, age: number, life: number): number {
  const left = life - age;
  if (left <= SMOKE.clearSeconds || age < 0) return 0;
  const grown = SMOKE.start + (1 - SMOKE.start) * Math.sqrt(Math.min(1, age / SMOKE.growSeconds));
  const fading = Math.max(0, Math.min(1, (SMOKE.fadeSeconds - left) / (SMOKE.fadeSeconds - SMOKE.clearSeconds)));
  return radius * grown * (1 - (1 - SMOKE.end) * fading);
}

/**
 * Whether smoke hides `b` from `a`: the sight line crosses at least SMOKE.opaque metres of one cloud (each cloud a
 * ball squashed up and down by SMOKE.squash). Two clouds don't add up; a line through two thin edges is still clear.
 */
export function smokeBlocks(a: Vec3, b: Vec3, clouds: readonly SmokeCloud[]): boolean {
  if (!clouds.length) return false;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (len < SMOKE.opaque) return false;
  for (const c of clouds) {
    if (c.radius <= 0) continue;
    // In the cloud's own space (squashed back to a ball): the segment's chord through the unit-radius sphere.
    const sy = 1 / SMOKE.squash;
    const ox = (a.x - c.x) / c.radius;
    const oy = ((a.y - c.y) * sy) / c.radius;
    const oz = (a.z - c.z) / c.radius;
    const vx = dx / c.radius;
    const vy = (dy * sy) / c.radius;
    const vz = dz / c.radius;
    const A = vx * vx + vy * vy + vz * vz;
    const B = 2 * (ox * vx + oy * vy + oz * vz);
    const C = ox * ox + oy * oy + oz * oz - 1;
    const disc = B * B - 4 * A * C;
    if (disc <= 0) continue;
    const root = Math.sqrt(disc);
    const t0 = Math.max(0, (-B - root) / (2 * A));
    const t1 = Math.min(1, (-B + root) / (2 * A));
    if (t1 <= t0) continue;
    // The chord in world metres (the squash shortens it a little where it runs up and down: counted as drawn).
    if ((t1 - t0) * len >= SMOKE.opaque) return true;
  }
  return false;
}

export interface ProjectileSpec {
  /** Launch speed (m/s). */
  speed: number;
  /** Downward acceleration (m/s²); 0 flies straight. */
  gravity: number;
  /** Seconds before it explodes on its own. */
  fuseSeconds: number;
  splashRadius: number;
  /** Damage at the centre, falling linearly to `splashEdgeDamage` at the radius. */
  splashDamage: number;
  splashEdgeDamage: number;
  /** Fraction of splash damage the shooter takes from their own explosion. */
  selfDamageScale: number;
  visual: ProjectileVisual;
  /** Bounces off walls and floors (keeping this share of its speed) instead of exploding on them; still bursts on a player. */
  bounce?: number;
  /**
   * Sticks where it lands, arms after `armSeconds`, then explodes when an
   * enemy comes within `triggerRadius` (or its fuse runs out).
   */
  mine?: { armSeconds: number; triggerRadius: number };
  /**
   * A Gravity Inverter (with `mine`): an enemy stepping on it lifts everybody in the square of `across` m round it, its
   * layer and their side too, on its level and the ones above and below, through walls and floors (Match.lift), for
   * `seconds`, up to `height` m (MoveEnv `float`): no jump or sprint, guns still fire; then they drop. At most `each` of one player's lie at once, `side` of a team's and `match` in all
   * (Match.setLimit: at a limit the throw is refused and kept).
   */
  float?: { seconds: number; height: number; across: number; each: number; side: number; match: number };
  /**
   * A Rewind Mine (with `mine`): instead of going off, it sends whoever steps on it, the one who laid it too, back to
   * where they were `seconds` ago with the health of then (Match.rewind; the memory is REWIND_SECONDS long). `each`: how
   * many one player may have down; one more takes up their oldest.
   */
  rewind?: { seconds: number; each: number };
  /** An EMP (sim/emp.ts, Match.pulse): where it bursts, vehicles and turrets stop, mines switch off, an enemy's display goes. */
  emp?: EmpSpec;
  /** A planted mine a round or a thrown thing can hit: one hit pops it (a mine that goes off goes off; a float or rewind mine just breaks). */
  shootable?: boolean;
  /** Direct-hit damage to the player it strikes, on top of the splash. */
  impactDamage?: number;
  /** With `bounce`: bursts after this many bounces (bubbles, ricochets). */
  maxBounces?: number;
  /** Sticks to whatever it hits: `world` surfaces only, or `any` (players too: it rides on them) until the fuse runs out. */
  sticky?: 'world' | 'any';
  /** Steers toward the nearest enemy ahead within `range` (m), turning up to `turnRate` rad/s. */
  homing?: { turnRate: number; range: number };
  /**
   * A friendly shot (the Heart Taser's slime): it heals the first teammate it touches by this much (never above their
   * full health) and passes harmlessly through everyone else; with `homing` it turns toward the nearest hurt teammate
   * ahead instead of an enemy. It never damages anyone.
   */
  heal?: number;
  /** Slows down over time (share of speed lost per second). */
  drag?: number;
  /** Leaves a hazard where it bursts. */
  zone?: ZoneSpec;
  /** Pushes players away from the burst (m/s at the centre); rocket jumps. */
  knockback?: number;
  /** A harpoon: a player or bot it hits (and who lives) is reeled a few metres toward the shooter (sim/reel.ts). */
  pull?: boolean;
  /** Status put on players caught in the burst or struck. */
  status?: StatusHit;
  /** Sets oil alight where it bursts (flames, flares, explosions do by default when they have splash damage). */
  ignites?: boolean;
  /** Flies where its shooter is aiming, turning up to `turnRate` rad/s (laser-guided rockets). */
  guided?: { turnRate: number };
  /** Bursts into `count` bomblets thrown out at `speed` m/s (cluster bombs). */
  cluster?: { count: number; speed: number; spec: ProjectileSpec };
  /** Once it lands it walks along the ground at `speed` m/s, hopping over low obstacles and turning at walls; bursts on contact with an enemy or when the fuse runs out. */
  walker?: { speed: number };
  /** Spears: it stays where it lands (or drops under whoever it hit) for anyone out of them to pick back up. */
  retrievable?: boolean;
  /** Where it bursts, calls in `count` bombs falling from `height` m in a line `spacing` m apart along the thrower's facing. */
  airstrike?: { count: number; spacing: number; height: number; bomb: ProjectileSpec };
  /**
   * Deployable cover: where it lands it becomes a solid wall (half extents, metres) facing the thrower, with its own
   * health. `each` (a weapon's, the Barrier Foam Cannon): how many of one player's stand at once; one more takes their
   * oldest away. A weapon's cover is its own kind (its code) and gives its charge back where it can't set.
   */
  cover?: { half: [number, number, number]; health: number; each?: number };
  /** An Ammo Box Kit: where it lands it becomes an ammo box (sim/resupply.ts DEPLOYED_BOX), square to the thrower. */
  ammoBox?: boolean;
  /**
   * Arena discs (Disc Arena): no damage. A hit shoves the player `push` m/s
   * away (and `lift` m/s up). Then, or when its fuse runs out or it has bounced
   * `maxBounces` times, it drops to the ground for anyone to pick up (back to
   * its thrower over the void, or left lying 15 s). `split`: the
   * first bounce splits it in three.
   */
  disc?: { push: number; lift: number; split?: boolean };
}

/**
 * A weapon's second trigger (right mouse). `shared` uses the magazine
 * (`cost` rounds per use); `own` has its own reserve (an underbarrel
 * grenade), refilled by explosive ammo.
 */
export interface AltFire {
  label: string;
  /** What a shot spends: the magazine (`shared`), its own rounds (`own`), or the heat bar (`heat`: `cost` hundredths of it, a heat weapon's). */
  ammo: 'shared' | 'own' | 'heat';
  cost: number;
  /**
   * Its own cooldown (ticks) after a shot, apart from the weapon's: the primary fires again after `fireIntervalTicks`
   * while this trigger waits (the Freeze Ray's freeze blast, 6 s). Absent: none.
   */
  cooldownTicks?: number;
  /** Own-reserve size and the rounds a weapon pickup gives. */
  max?: number;
  pickup?: number;
  fireIntervalTicks: number;
  kind: 'hitscan' | 'projectile';
  damage?: number;
  pellets?: number;
  spread?: number;
  /** Hitscan reach (m); absent: the weapon's own range (a melee weapon's barrel needs its own). */
  range?: number;
  projectile?: ProjectileSpec;
  /**
   * Own rounds loaded one at a time (cosmetic open, `each` per round, close; ticks) from the
   * weapon's reserve (`reserveMax` / `pickupAmmo` / `ammo` of the weapon), up to `max`: the
   * Battle Axe's barrel. The reload key and an empty trigger start it. Absent: own rounds only
   * come from pickups (an underbarrel grenade).
   */
  reload?: { start: number; each: number; end: number };
  /** Mechanical recoil of this trigger (absent: none); a melee weapon also settles by it. */
  kick?: KickSpec;
  /** Damage over distance for this trigger's hitscan (absent: the weapon's own). */
  falloff?: FalloffSpec;
  /** Head multiple for this trigger's hitscan (absent: the weapon's own). */
  headshot?: number;
  /**
   * This trigger comes first (the Battle Axe: a shotgun first, an axe second; owner, 2026-11-30): the fire button
   * (left mouse, RT, touch's Fire) pulls it and the second trigger (right mouse, LT, middle mouse) does the weapon's
   * own fire, named so on the HUD ("Axe"). The player's controls swap (client input.ts); the sim and bots take the
   * buttons as ever, and bots fire it first too (bots/brain.ts). Absent: the weapon's own fire is on the trigger.
   */
  first?: string;
}

/** First-person and third-person presentation (client only; the server ignores it). */
export interface WeaponPresentation {
  /** Built model path under /models (see content/models.json, content/guns.json). */
  model: string;
  /** The model drawn instead when `model` fails to load (the one it replaced: built from the repo, always there). */
  fallback?: string;
  /** Viewmodel offset from the camera (right, up, forward) in metres. */
  viewOffset: [number, number, number];
  /**
   * The model drawn this much bigger than it was built (across, up, through; first and third person): a shield grown
   * with its `guard.size` (docs/GUNPLAY_SPEC.md, "Shields wear down and break": larger, 2026-12-04).
   */
  modelScale?: [number, number, number];
  /**
   * The model drawn this much bigger or smaller everywhere but first person (third person, Character Select, a pickup,
   * a thrown one), on top of `modelScale`: the Spear's Meshy model is a thick ceremonial piece, its shaft thinned to a
   * real spear's in others' hands while your own first-person spear stays as it was tuned (2026-12-04).
   */
  modelScale3p?: [number, number, number];
  /**
   * A shield whose model is drawn turned half round about its upright in every view (first and third person,
   * Character Select, a pickup): the side it was built facing (+z) goes toward the holder, the other side to the enemy.
   * The Zulu Shield's model faces +z with its stick and cross-bindings; the owner wants those toward the holder, the
   * plain hide out (owner, 2026-12-04). Its `hold` points are then in the turned model's frame; the first-person plain
   * inside is not drawn for it (its stick side shows to you).
   */
  faceFlip?: boolean;
  /** Tracer colour. */
  tracer: string;
  /** Vertical FOV while aiming (radians); absent = no zoom. */
  zoomFov?: number;
  /** How characters hold the model in third person. */
  hold: WeaponHold;
  /** Sound to fire (default `fire.<weapon name>`). */
  sound?: string;
  /** Sound a reload starts with (default `reload.start`, every weapon's). */
  reloadSound?: string;
  /** Its own blast sound, in place of the shared `explosion` (the debris still under it); absent: the shared one (the Weapon Manager picks it). */
  explosionSound?: string;
  /** Its own hit sound, layered on the struck surface's own; absent: the surface's only (the Weapon Manager picks it). */
  impactSound?: string;
  /**
   * How its rounds land (hitscan and beams): one of the projectile landing looks (ROUND_IMPACT_LOOKS) in place of the
   * struck surface's hole, sparks and dust; absent: the surface's own (the Weapon Manager's Ballistics choice picks it).
   */
  impact?: RoundImpactLook;
  /**
   * Its wind-up or charge sound (group 1 sound pass, docs/AUDIO.md "Group 1's own sounds"): heard from the holder while
   * the trigger winds up (`windupTicks`) or charges (`charge`), by them and by everyone near (PlayerSnapshot `wu`).
   * `loop`: a seamless loop held while it winds, its pitch from `rate[0]` empty to `rate[1]` full; else a one-shot as it starts.
   */
  wind?: { sound: string; loop?: boolean; rate?: [number, number]; gain?: number };
  /**
   * Its active sound (sound pass 2): a loop played while what it leaves lasts (activeSoundUse: its zone, or a flare
   * lying burning); absent: the zone kind's (ZONE_ACTIVE_SOUNDS), "none": silent (the Weapon Manager picks it).
   */
  activeSound?: string;
  /**
   * A pump or bolt worked after each shot (the pump shotgun's recorded pump): its sound and when it starts, in seconds
   * after the shot, inside the gun's own fire interval. Heard by everyone, from the gun.
   */
  cycle?: { sound: string; at: number };
  /** Hitscan drawn as a solid beam instead of tracers (lasers, rails). */
  beam?: boolean;
  /** Muzzle flash: an effect of public/vfx/muzzle_flash.json and its size (default: by family, client game/muzzleFlash.ts); `none` for no flash (a bow). */
  muzzle?: { effect: string; scale?: number };
  /** Where the muzzle is on the model (default: the front of its bounds, a little above the middle). */
  muzzleAt?: ModelPoint;
  /**
   * Sharper copies of `model` for the weapon in your own hands, by graphics setting (Medium, High; Low and everyone
   * else's copy use `model`): the same mesh with bigger maps (tools/content/prepare-guns.mjs `held`), loaded only for
   * the weapons you hold (docs/ARSENAL.md, "Texture tiers").
   */
  held?: { medium: string; high: string };
  /**
   * The model your own gun turns into once fired, until it is ready again (the grapple gun without its claw, built in
   * the loaded model's frame: tools/content/prepare-guns.mjs `frameOf`), with its own sharper copies (`held`).
   */
  spent?: { model: string; held?: { medium: string; high: string } };
  /** A grapple's claw, drawn where it bites, its tip (+z) on the point and its cable trailing back along the rope. */
  hookModel?: string;
  /**
   * A real optic in the model's scope tube (client game/opticView.ts): aiming down the sights brings the eyepiece to
   * the eye and the view through it is magnified. Not a `zoomFov` scope: the sim treats it as iron sights (hip fire
   * keeps its accuracy), the client draws the optic, with the scope's sway and breath.
   */
  optic?: OpticSpec;
  /**
   * The second trigger's shot when it isn't the weapon's own (a melee weapon's barrel): its
   * sound and playback rate, its flash, and how much smoke it leaves (0..1.5, a puff cloud).
   */
  altShot?: { sound: string; rate?: number; flash: { effect: string; scale?: number }; smoke?: number };
}

/**
 * The copy of a weapon's model drawn in your own hands at a graphics setting: Medium and High have sharper ones
 * (`view.held`), Low draws `view.model` like everyone else's copy. Null when there is none to swap in.
 */
export function heldModel(def: WeaponDefinition, quality: 'low' | 'medium' | 'high'): string | null {
  if (quality === 'low' || !def.view.held) return null;
  return def.view.held[quality];
}

/**
 * A melee weapon you carry one of (the Spear: a magazine of 1, thrown by its second trigger): it strikes only while it
 * is in your hands, and a strike keeps it. Thrown, there is nothing to strike with until you pick it (or another) up.
 */
export function inHand(def: Pick<WeaponDefinition, 'kind' | 'magazine'>): boolean {
  return def.kind === 'melee' && def.magazine > 0;
}

/** What a weapon throws or fires as a projectile: its own, else its second trigger's (the Spear's throw). */
export function thrownSpec(def: Pick<WeaponDefinition, 'projectile' | 'alt'>): ProjectileSpec | undefined {
  return def.projectile ?? def.alt?.projectile;
}

/** A point on a weapon model, in model space (metres; +Z along the barrel, +Y up, +X right). */
export type ModelPoint = [number, number, number];

/**
 * Third-person hold. `pistol`: the gun sits in the right palm where the
 * animation puts it. `long`: the `shoulder` point is set in the right
 * shoulder pocket. In both cases the right palm goes to `grip` and the left
 * palm to `support`. `melee`: the weapon stays in the right hand.
 */
/** A long gun's front handle (WeaponHold.foregrip). */
export interface Foregrip {
  lean: number;
  half: readonly [number, number];
}

export interface WeaponHold {
  style: 'pistol' | 'long' | 'melee';
  grip: ModelPoint;
  support?: ModelPoint;
  shoulder?: ModelPoint;
  /**
   * A pistol's grip: how far it leans back from upright (degrees, its foot further back; 12 unless set). In first
   * person the hands' knuckle lines run along it, so the fingers close round the grip, not across it.
   */
  rake?: number;
  /**
   * A pistol's trigger (where the index finger's pad goes), the front strap just under the trigger guard (the
   * shooting hand's middle finger wraps it there), and the backstrap's top under the hammer or slide (the web of the
   * hand): read off each model's side view (2026-12-09). Third person seats the shooting hand by them; first person
   * doesn't read them.
   */
  trigger?: ModelPoint;
  strap?: ModelPoint;
  web?: ModelPoint;
  /**
   * A long gun's front handle (a foregrip fitted under the handguard, or the gun's own: the Submachine Gun's), its
   * middle at `support`: the support hand is a fist round it instead of a cup under the handguard. `lean`: how far the
   * knuckles lean down it, its foot back of its top (degrees from upright; less than a steep handle's own, for the wrist), `half`: half its thickness across and along the gun (m).
   */
  foregrip?: Foregrip;
  /** A melee weapon swung in both hands (an axe): each a fist round its haft, the right at `grip`, the left ahead at `support`. */
  haft?: boolean;
  /**
   * A one-handed melee hold's handle (first person): along the model's length (unset: a blade's or a haft's) or
   * upright along its y (`'y'`: a shield's grip bar behind its face; the view sets it, not the weapon files).
   */
  handle?: 'y';
  /** A one-handed blade's edge in first person: along the model's x (unset) or its y (`'y'`: meleeView edgeAlongY; the view sets it). */
  edge?: 'y';
}

/**
 * How the trigger works. `auto` fires while held, `semi` once per press,
 * `burst` a short burst per press.
 */
export type FireMode = 'auto' | 'semi' | 'burst';

/**
 * One of a weapon's switchable fire modes (spec §36; `fireModes`): its trigger and what it changes. The first mode
 * is the weapon's own trigger (its `fireMode`, `fireIntervalTicks`, `burst` and `kick`); a later one overrides them.
 */
export interface FireModeSpec {
  mode: FireMode;
  /** The HUD's name for it ("Single", "Burst"). */
  label: string;
  /** Ticks from one trigger pull to the next (a burst's: from its first round to the next burst's). */
  fireIntervalTicks?: number;
  burst?: { count: number; intervalTicks: number };
  /** Recoil in this mode, over the weapon's own (sim/gunplay.ts KickSpec). */
  kick?: Partial<KickSpec>;
}

/**
 * A real optic (client only): aiming down the sights looks through the model's own scope tube. `eye`: the centre of
 * the eyepiece's glass on the model (model space, metres); `radius`: the eyepiece's clear radius; `relief`: how far
 * in front of the eye the eyepiece sits when aimed (metres, default 0.075); `mag`: magnification over the hip view.
 */
export interface OpticSpec {
  mag: number;
  eye: ModelPoint;
  radius: number;
  relief?: number;
  reticle?: 'duplex' | 'chevron';
}

/**
 * Legacy spread bloom per shot (the exotic arsenal's, before the gunplay pass); bloom recovers while not firing.
 * Its camera kick is now the weapon's `kick`.
 */
export interface Recoil {
  /** Spread added per shot (radians), up to `maxBloom`. */
  bloom: number;
  maxBloom: number;
  /** Bloom recovered per tick. */
  recover: number;
}

/**
 * Weapon categories, for random weapon pickups (a pickup set to "Random from
 * category", or every weapon pickup when the host mixes them up, rolls a
 * weapon of one category each time it comes back). Tools (medkit, grapple,
 * builder), mode-only weapons and mounted guns have none and never roll.
 */
export const WEAPON_CATEGORIES = ['pistol', 'smg', 'rifle', 'shotgun', 'sniper', 'explosive', 'melee', 'special'] as const;
export type WeaponCategory = (typeof WEAPON_CATEGORIES)[number];
export const WEAPON_CATEGORY_LABELS: Record<WeaponCategory, string> = {
  pistol: 'Pistols',
  smg: 'SMGs and machine guns',
  rifle: 'Rifles',
  shotgun: 'Shotguns',
  sniper: 'Snipers',
  explosive: 'Explosives',
  melee: 'Melee',
  special: 'Specials',
};
export const isWeaponCategory = (v: unknown): v is WeaponCategory => typeof v === 'string' && (WEAPON_CATEGORIES as readonly string[]).includes(v);

/** Data-driven weapon definition (v1 spec §5.2). Gameplay code never names a specific weapon. */
export interface WeaponDefinition {
  id: string;
  displayName: string;
  kind: WeaponKind;
  /** What random weapon pickups roll it as (absent: tools, mode-only weapons and mounted guns, which never roll). */
  category?: WeaponCategory;
  /**
   * Hidden by the owner (the Weapon Manager, docs/FEATURES.md "Weapon Manager"): random pickups, weapon sets, class
   * loadouts, Roulette's signatures and MapMaker's palette leave it out; a map that places it still spawns it there.
   */
  hidden?: boolean;
  /** Inventory slot and number key, 1..9. */
  slot: number;
  /** Damage per hit (per pellet for multi-pellet weapons). */
  damage: number;
  pellets: number;
  /** Cone half-angle of random spread (radians). */
  spread: number;
  /** Minimum ticks between shots. */
  fireIntervalTicks: number;
  range: number;
  /** 0 = no ammunition (melee). */
  magazine: number;
  reserveMax: number;
  /** Reserve ammo granted when picked up (or topped up if already owned). */
  pickupAmmo: number;
  reloadTicks: number;
  /** Ticks after switching to this weapon before it can fire. */
  raiseTicks: number;
  projectile?: ProjectileSpec;
  /** Ammunition family (absent for melee). */
  ammo?: AmmoType;
  /** A medical tool: each use heals the teammate you aim at (or yourself) by this much instead of hurting. */
  heal?: number;
  /**
   * A shield (docs/GUNPLAY_SPEC.md, "Shields that block"): worn on the off arm (in hand, or beside a one-handed blade)
   * it is a hit shape `size` metres across and tall (sim/shieldShape.ts). A round, pellet, thrown or launched
   * hit, or melee strike that meets its face, coming within `arc` degrees of straight on, loses `block` of its damage
   * (0..1). Anything from the side or behind that misses its face gets through; a blast from in front of its face
   * loses `block` too.
   * `health` (docs/GUNPLAY_SPEC.md, "Shields wear down and break"): what it blocks comes off it (a blast's share
   * `blast` times over), and at none it breaks; absent, it never wears.
   */
  guard?: { block: number; arc: number; size: [number, number]; health?: number; blast?: number };
  /**
   * A shield worn on the off (left) arm (docs/ARSENAL.md, "The shield arm"): drawn there, out to the side, in first and
   * third person; in hand by itself the right hand is free. Only with `guard`.
   */
  offhand?: true;
  /**
   * A one-handed blade: while it is in hand, a shield you carry (`offhand`) is on your left arm and guards as if it
   * were in hand (sim/offhand.ts).
   */
  withShield?: true;
  /**
   * Planted as cover (docs/GUNPLAY_SPEC.md, "A planted shield"): Reload sets it down in front of you as a wall with the
   * sandbags' rules (`health` for the whole), drawn as `model` stretched to fill the boxes' overall extent; it leaves
   * your hands until Use beside it takes it back. Its weapon code is the cover's kind (protocol CoverSnapshot).
   * `boxes`: its solid parts standing on the ground, each `half` its half extents (m: across, up, front to back) and
   * `at` its centre's offset [across, forward] from the cover's foot (the Riot Shield: a tall middle, two
   * lower wings).
   */
  deploy?: { boxes: DeployBox[]; health: number; model: string };
  /** A grapple: fired at a surface within `range`, it yanks you toward the hook point at about `speed` m/s. */
  grapple?: { speed: number };
  alt?: AltFire;
  /** Trigger behaviour (default `auto`). */
  fireMode?: FireMode;
  /** `burst`: shots per press and ticks between them. */
  burst?: { count: number; intervalTicks: number };
  /** Switchable fire modes (spec §36), switched by a key; absent: the one trigger above (sim/fireModes.ts). */
  fireModes?: readonly FireModeSpec[];
  /** Hold the trigger this long before it fires (spin-up, charge). `windupResets`: charge again after every shot. */
  windupTicks?: number;
  windupResets?: boolean;
  /**
   * Charge on release (the Hyper Lumen Rifle X): holding the trigger charges for up to `maxTicks`; letting go fires,
   * its damage scaled from `minScale` (a tap) to 1 (a full charge) by how long it was held (chargeScale).
   * `reach` (the EMP Pulse Disruptor): a full charge's burst reaches this far (m), a tap's its `projectile.emp.radius` (chargedEmp).
   */
  charge?: { maxTicks: number; minScale: number; reach?: number };
  /**
   * A cone of force instead of a round (the Repulsion Cannon): everyone within `range` m and `angle` degrees (the cone's
   * full width) in sight is thrown `push` m/s away and `lift` m/s up, full at 2 m, a third at `range` (Match.coneBlast).
   */
  cone?: { range: number; angle: number; push: number; lift: number };
  /** The magazine refills by itself, a round every `every` seconds (no reload, no reserve: the Repulsion Cannon). */
  recharge?: { every: number };
  /** No ammunition: each shot adds heat; at 1 the weapon overheats and must cool right down. */
  heat?: { perShot: number; coolPerTick: number };
  /** Hitscan passes through this many players after the first. */
  pierce?: number;
  /**
   * What water has to take from a shotgun's pellets or slugs (both triggers), in
   * the same units as a round's `ballistic.energy` (400 a metre, spent at 60): a pellet's 340 is 0.7 m, a slug's
   * 450 is 0.98 m. Absent: water takes nothing (beams, lightning, cold; the mounted gun, sentries and the Gilded Pistol
   * by the owner's word, 2 January 2027), or the gun fires rounds (`ballistic`).
   */
  waterEnergy?: number;
  /** Hitscan lightning jumps from the target to `jumps` more enemies within `range`, each hit `falloff` times the last. */
  chain?: { jumps: number; range: number; falloff: number };
  /** Status put on players it hits. */
  status?: StatusHit;
  /** Hitscan push on the target (m/s), with a little lift: a deliberate shove on top of stopping power. */
  knockback?: number;
  /**
   * Damage multiplier on vehicles (default 1): what its rounds, direct hits and blasts do to a vehicle (kind
   * `vehicle`: never to players, turrets or sentries), before the vehicle's own armour share (MountDef.armour). Rockets
   * declare it (owner, 2026-11-08: rockets hurt vehicles and tanks more); above 1 it also marks the weapon as one that
   * hurts vehicles, for bots (bots/vehicles.ts antiVehicle).
   */
  vehicleDamage?: number;
  /**
   * Stopping power 0..1 (sim/impact.ts): the small shove along the shot, the brief slow and the
   * flinch a hit gives. Default: by category (a pistol barely, a shotgun or sniper noticeably).
   */
  stoppingPower?: number;
  /** Damage multiplier for a head hit (default HEAD_MULTIPLIER; 1 for weapons that don't care where they land). */
  headshot?: number;
  /** Damage multiplier for a leg hit (default: the family's, else LEG_MULTIPLIER). */
  legshot?: number;
  /** Damage multiplier for an arm hit (default: the family's, else ARM_MULTIPLIER). */
  armshot?: number;
  /**
   * Legacy spread bloom, for weapons without a gunplay family (the exotic arsenal: their spread can't be moved to
   * `accuracy` without changing it). Family weapons use `accuracy`; their `maxBloom` only sets bots' burst length.
   */
  recoil?: Recoil;
  // ---- Gunplay (docs/GUNPLAY_SPEC.md §35; see sim/gunplay.ts). Each field overrides the family's default.
  /** Weapon family: velocity, spread, recoil, falloff and body-zone defaults. */
  family?: WeaponFamily;
  /**
   * Dual wielding: `true` makes the weapon eligible with its family's trade; an object overrides numbers, and `as`
   * names the family to take them from (a weapon without one). See gunplay.ts akimboOf.
   */
  akimbo?: true | (Partial<AkimboSpec> & { as?: WeaponFamily });
  /** Ballistic bullets (hitscan weapons with a bullet family fly by default); null forces hitscan. */
  ballistic?: Partial<BallisticSpec> | null;
  /** Spread model: base / movement / air / sustained growth / max / recovery / ADS. */
  accuracy?: Partial<AccuracySpec>;
  /** Mechanical recoil pattern and recovery, plus visual kick strength. */
  kick?: Partial<KickSpec>;
  /** Staged magazine or round-by-round reloads (default: one magazine swap of `reloadTicks`). */
  reload?: ReloadSpec;
  /** Damage falloff over distance. */
  falloff?: FalloffSpec;
  /** Running speed holding it and the time from a sprint to the first round (spec §27, §35; gunplayOf(def).handling). */
  handling?: Partial<HandlingSpec>;
  /**
   * How loud its shots are, as how far bots hear them: a multiple of SHOT_HEARD (bots/notice.ts LOUD; a suppressed gun's
   * report about 0.45). Absent: its gunplay family's, else its category's. Attachments' `heard` multiply on top.
   */
  heard?: number;
  /** AI: 0..1 general preference and the distance band (m) it is best at. */
  botDesirability: number;
  botRange: [number, number];
  view: WeaponPresentation;
}

/**
 * The weapon table and what reads it (getWeapon, isWeaponHidden, WEAPONS_BY_SLOT, weapon codes, MODEL_FALLBACKS) are
 * in weaponTable.ts: the menu doesn't load it (docs/LOADING.md, "The weapon table"), so menu code reads weapons
 * through the client's loadWeaponTable(). Re-exported here for the sim, the server and the tests.
 */
export { CORE_WEAPONS, MODEL_FALLBACKS, WEAPONS_BY_SLOT, getWeapon, isWeaponHidden, weaponByCode, weaponCode, zoneActiveSound, zoneMakerCode } from './weaponTable.ts';

/**
 * Thrown equipment (G): one kind carried at a time, with a count. The data is content/throwables.json (a snapshot
 * sends a kind's code: its index in THROWABLES), built by tools/content/weapons.mjs.
 */
export { THROWABLES, THROWABLE_DEFS };
export type ThrowableKind = (typeof THROWABLES)[number];
export interface ThrowableDefinition {
  kind: ThrowableKind;
  displayName: string;
  max: number;
  throwIntervalTicks: number;
  projectile: ProjectileSpec;
  /** Its own blast sound, in place of the shared `explosion`; absent: the shared one (the Weapon Manager picks it). */
  explosionSound?: string;
  /** Its active sound (as a weapon's `view.activeSound`): a loop while its zone lasts, or while it lies burning. */
  activeSound?: string;
  /** Its model: in your hand while you line up a throw, in flight, and lying as a pickup (absent: drawn in code). */
  view?: ThrowableView;
}
/** The weapon sets a throwable can look different in (docs/WEAPON_SETS_PLAN.md). */
export type ThrowableLookSet = 'military' | 'scifi';
/** One solid part of a planted weapon's cover (WeaponDefinition.deploy). */
export interface DeployBox {
  half: [number, number, number];
  at: [number, number];
}

/**
 * A planted cover's parts in the world: each box's centre (its foot `pos` on the ground, turned by `yaw`) and half
 * extents. Shared by the match and the client's prediction physics.
 */
export function deployBoxes(boxes: readonly DeployBox[], pos: { x: number; y: number; z: number }, yaw: number): { centre: { x: number; y: number; z: number }; half: { x: number; y: number; z: number } }[] {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return boxes.map((b) => ({
    centre: { x: pos.x + b.at[0] * c + b.at[1] * s, y: pos.y + b.half[1], z: pos.z - b.at[0] * s + b.at[1] * c },
    half: { x: b.half[0], y: b.half[1], z: b.half[2] },
  }));
}

/** The overall extent of a planted cover's boxes around its foot: half width across, height, half depth. */
export function deployExtent(boxes: readonly DeployBox[]): { halfX: number; height: number; halfZ: number; lowest: number } {
  let halfX = 0, height = 0, halfZ = 0, lowest = Infinity;
  for (const b of boxes) {
    halfX = Math.max(halfX, Math.abs(b.at[0]) + b.half[0]);
    halfZ = Math.max(halfZ, Math.abs(b.at[1]) + b.half[2]);
    height = Math.max(height, b.half[1] * 2);
    lowest = Math.min(lowest, b.half[1] * 2);
  }
  return { halfX, height, halfZ, lowest };
}

export interface ThrowableView {
  model: string;
  /** Drawn instead when `model` fails to load. */
  fallback?: string;
  /** The deployed cover wall's model (sandbags: sized to the cover's box). */
  cover?: string;
  /**
   * A skinned, animated model (the sheep): drawn this many metres tall in its clip's first moment, centred, whatever size
   * its download is in (the sheep: 0.69 to 0.76 through its trot). For the eye only: its hits and blast are `projectile`'s.
   */
  fit?: number;
  /** Shown in your hands only (the Airstrike Flare: the flare gun you line the shot up with); in flight and where it lies the projectile keeps its own look. */
  handOnly?: boolean;
  /** Another model in a weapon set (the frag's realistic one in Military, the smoke canister in Sci-fi). */
  looks?: Partial<Record<ThrowableLookSet, string>>;
}
/** A throwable's model in a weapon set (its own when the set gives it no other), or null when it is drawn in code. */
export function throwableModel(kind: ThrowableKind, set?: string): string | null {
  const v = THROWABLE_DEFS[kind].view;
  if (!v) return null;
  return (set && v.looks?.[set as ThrowableLookSet]) || v.model;
}
/** Weapon IDs used for kill credit of thrown equipment. */
export const throwableWeaponId = (k: ThrowableKind): string => `core.${k}`;

// ---------------------------------------------------------------- active sounds (sound pass 2, docs/AUDIO.md "Active sounds")
/** "none": an active sound picked silent (the Weapon Manager). */
export const NO_ACTIVE_SOUND = 'none';
/** Each zone kind's loop while it lasts, when what made it picks none of its own (null: silent: puddles). */
export const ZONE_ACTIVE_SOUNDS: Readonly<Record<ZoneKind, string | null>> = { fire: 'loop.fire', toxic: 'loop.gas', goo: null, oil: null, singularity: 'loop.pull', smoke: 'loop.smoke' };
/** The loop of a projectile that lies burning and makes no zone (the Airstrike Flare until its strike). */
export const LYING_ACTIVE_SOUND = 'loop.flare';
/**
 * What a weapon's or throwable's active sound is for: the kind of zone it leaves (its shot's, else its second trigger's),
 * or `lying` for a projectile that burns where it lies and leaves no zone (an airstrike's marker flare); null: nothing.
 */
export function activeSoundUse(p: ProjectileSpec | undefined, alt?: ProjectileSpec): { zone: ZoneKind } | 'lying' | null {
  const z = p?.zone?.kind ?? alt?.zone?.kind;
  if (z) return { zone: z };
  return p?.airstrike ? 'lying' : null;
}
/** The active sound a weapon or throwable plays now: its own pick ("none": silent), else its use's default; null: none. */
export function activeSoundOf(own: string | undefined, use: ReturnType<typeof activeSoundUse>): string | null {
  if (!use) return null;
  if (own) return own === NO_ACTIVE_SOUND ? null : own;
  return use === 'lying' ? LYING_ACTIVE_SOUND : ZONE_ACTIVE_SOUNDS[use.zone];
}

/**
 * Ray vs upright player capsule standing with its feet at `feet`.
 * Returns the distance along the (normalised) ray, or null on miss.
 */
export function rayCapsule(origin: Vec3, dir: Vec3, feet: Vec3, radius: number = PLAYER.radius, height: number = PLAYER.height): number | null {
  const y0 = feet.y + radius;
  const y1 = feet.y + height - radius;
  let best: number | null = null;
  const consider = (t: number) => {
    if (t >= 0 && (best === null || t < best)) best = t;
  };

  // Infinite vertical cylinder, clipped to the segment's height range.
  const ox = origin.x - feet.x;
  const oz = origin.z - feet.z;
  const a = dir.x * dir.x + dir.z * dir.z;
  if (a > 1e-12) {
    const b = 2 * (ox * dir.x + oz * dir.z);
    const c = ox * ox + oz * oz - radius * radius;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      for (const t of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
        const y = origin.y + dir.y * t;
        if (y >= y0 && y <= y1) consider(t);
      }
    }
  }

  // End-cap spheres.
  for (const cy of [y0, y1]) {
    const oc = { x: origin.x - feet.x, y: origin.y - cy, z: origin.z - feet.z };
    const b = dot(oc, dir);
    const c = dot(oc, oc) - radius * radius;
    const disc = b * b - c;
    if (disc >= 0) consider(-b - Math.sqrt(disc));
  }
  return best;
}

export interface ShotTarget {
  slot: number;
  feet: Vec3;
  /** Body height (crouching and prone players are shorter); standing when absent. Only used without `box`. */
  height?: number;
  /** Body radius (small and large characters); standard when absent. Only used without `box`. */
  radius?: number;
  /** The body's measured hit shapes (sim/hitbox.ts), facing `yaw` in `stance` at `scale`: what shots are tested against. */
  box?: LookHitbox;
  yaw?: number;
  stance?: Stance;
  scale?: number;
  /** Leaning (peek), in steps (sim/moves.ts): the upper shapes move with it (sim/hitbox.ts). */
  lean?: number;
  /** A shield on the off arm as a hit shape (sim/shieldShape.ts): a round meeting its face stops there (zone 4). */
  shield?: ShieldShape | null;
}

export interface ShotResult {
  hitSlot: number | null;
  distance: number;
  end: Vec3;
  /** Where on the body the shot landed (0 when nothing was hit). */
  zone: HitZone;
}

/** A shot target against its measured shapes (or, for a target given without them, the standard look's): distance, or null; the zone in `lastHit.zone`. */
export function rayTarget(origin: Vec3, dir: Vec3, t: ShotTarget, max = Infinity, thick = 0): number | null {
  if (!t.box) {
    const d = rayCapsule(origin, dir, t.feet, t.radius ?? PLAYER.radius, t.height ?? PLAYER.height);
    if (d === null || d > max) return null;
    lastHit.zone = hitZone(t.feet, origin.y + dir.y * d, t.height ?? PLAYER.height);
    return d;
  }
  scratchBody.feet = t.feet;
  scratchBody.yaw = t.yaw ?? 0;
  scratchBody.stance = t.stance ?? 0;
  scratchBody.scale = t.scale ?? 1;
  scratchBody.box = t.box;
  scratchBody.lean = t.lean ?? 0;
  scratchBody.shield = t.shield ?? null;
  return rayBody(origin, dir, scratchBody, max, thick);
}

/**
 * How thick a thrown or launched projectile (a spear, a rocket, a grenade, a disc) is against bodies (m): it is an
 * object, not a line, so it strikes a body it passes this close to. Bullets and hitscan rounds are lines.
 */
export const PROJECTILE_THICKNESS = 0.12;
const scratchBody: HitBody = { feet: { x: 0, y: 0, z: 0 }, yaw: 0, stance: 0, scale: 1, box: undefined as unknown as LookHitbox };

/**
 * Resolve a hitscan shot: the nearest of the first static surface and any
 * target capsule wins. `worldDistance` is the result of a static raycast (null = nothing within range).
 */
/** Where a shot landed on a body: 0 torso, 1 head, 2 legs, 3 arms (GUNPLAY_SPEC §11); 4 a shield's face (sim/hitbox.ts SHIELD_ZONE). */
export type HitZone = 0 | 1 | 2 | 3 | 4;
/** Head hits hurt double (sniper rifles more); leg hits a bit less. */
export const HEAD_MULTIPLIER = 2;

/**
 * Unarmed quick melee (BUTTON_MELEE with no melee weapon in hand): a punch,
 * or a kick when moving forward or straight after a punch. Small damage and a
 * stagger (stopping power, sim/impact.ts); the kick also shoves. No lockout:
 * the gun stays ready, only the next strike waits for `cooldownTicks`.
 */
export const UNARMED = {
  punch: { id: 'core.punch', damage: 15, range: 1.9, cooldownTicks: 22, stopping: 0.5, shove: 0 },
  kick: { id: 'core.kick', damage: 22, range: 2.2, cooldownTicks: 42, stopping: 0.85, shove: 3.2 },
  /** A second press this soon after a punch kicks (ticks). */
  comboTicks: 36,
  /** Moving forward at least this much (input) kicks. */
  kickForward: 0.5,
} as const;
export type UnarmedStrike = 'punch' | 'kick';
/** Which strike a melee press throws: a kick when moving forward or soon after a punch, otherwise a punch. */
export function unarmedStrike(forward: number, ticksSincePunch: number): UnarmedStrike {
  return forward >= UNARMED.kickForward || ticksSincePunch <= UNARMED.comboTicks ? 'kick' : 'punch';
}
export const LEG_MULTIPLIER = 0.75;
/** Arm hits (GUNPLAY_SPEC §11: 0.8-1.0): a little under the body, above the legs. Families set their own (`arms`). */
export const ARM_MULTIPLIER = 0.9;

/** The body zone at height `y` on a player standing at `feet` (`height` tall): the old height bands, for targets without measured shapes. */
export function hitZone(feet: Vec3, y: number, height: number = PLAYER.height): HitZone {
  const up = y - feet.y;
  if (up >= height - 0.32) return 1;
  if (up < height * 0.47) return 2;
  return 0;
}

/** A charge weapon's share of its damage after `held` ticks of charge (at least one: the press itself). */
export function chargeScale(charge: { maxTicks: number; minScale: number }, held: number): number {
  const f = Math.min(1, Math.max(0, held) / charge.maxTicks);
  return charge.minScale + (1 - charge.minScale) * f;
}

/** A charged EMP's round after `held` ticks of charge: how far its burst reaches, and with it the orb's look (`charge.reach`). */
export function chargedEmp(def: Pick<WeaponDefinition, 'charge' | 'projectile'>, held: number): ProjectileSpec {
  const p = def.projectile!;
  const reach = def.charge?.reach;
  if (!p.emp || reach === undefined) return p;
  const f = Math.min(1, Math.max(0, held) / def.charge!.maxTicks);
  return { ...p, visual: f >= 0.5 ? 'pulseWide' : p.visual, emp: { ...p.emp, radius: p.emp.radius + (reach - p.emp.radius) * f } };
}

export function zoneMultiplier(zone: HitZone, headshot: number = HEAD_MULTIPLIER): number {
  return zone === 1 ? headshot : zone === 2 ? LEG_MULTIPLIER : zone === 3 ? ARM_MULTIPLIER : 1;
}

export function resolveHitscan(origin: Vec3, dir: Vec3, range: number, worldDistance: number | null, targets: readonly ShotTarget[]): ShotResult {
  let distance = worldDistance ?? range;
  let hitSlot: number | null = null;
  let zone: HitZone = 0;
  for (const t of targets) {
    const d = rayTarget(origin, dir, t, distance);
    if (d !== null && d < distance) {
      distance = d;
      hitSlot = t.slot;
      zone = lastHit.zone;
    }
  }
  return { hitSlot, distance, end: add(origin, scale(dir, distance)), zone };
}
