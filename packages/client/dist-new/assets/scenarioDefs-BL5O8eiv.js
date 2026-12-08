import { A as AMMO_RULES, H as HEADSHOT_RULES } from "./combatRules-HCrTSLE7.js";
import { ce as MAP_MAX_ENTITIES, cf as PRECIPITATION, cg as BACKDROP_GROUNDS, ch as SCENERY_IDS, ci as SKY_IDS, cj as MAX_GROUNDS, ck as MAX_TERRAIN_VERTS, cl as SQUAD_ORDERS, cm as BREAK_WALL_HEALTH, cn as MAP_CATEGORY_IDS, an as WEAPON_CATEGORIES, co as RETIRED_MOUNT_MODELS, aB as MAP_FORMAT_VERSION, aC as MAP_FORMAT, aH as TICK_RATE, P as PLAYER } from "./index-BeUfPjlg.js";
import { H as ScenarioLogic, I as FACADES, J as CORNERS, K as CEILINGS, L as FLOOR_INSERTS, R as ROOM_LAYOUTS, M as EDGE_STYLES, N as BORDER_STYLES, O as isBreakableProp, P as GLASS_EDGE_STYLES, d as coreCatalog, h as buildOccupancy, Q as SIDES, j as edgeKey, l as localSide, T as resolveEdge, U as edgeTrimBoxes, V as EDGE_SHAPES, W as TILE_DIMENSIONS, G as yawXZ, X as breakWallEdges, b as buildMapGeometry, B as buildMapDecor, Y as seededRandom, v as ELECTRIC_FENCE, Z as dynamicBlockIds, _ as envHalfSize, g as getProp, y as boxQuat } from "./settle-B_hyxwet.js";
import { M as MOUNT_SKINS } from "./mounts-BRIVlMZQ.js";
import { MOUNT_MODELS } from "./mounts.generated-DD_y9mWa.js";
import { o as object, _ as _enum, n as number, b as boolean, a as array, s as string, u as union, l as literal, t as tuple, r as record, d as discriminatedUnion, c as datetime, e as unknown } from "./vendor-BdnktCrm.js";
import { i as isEnvModel, g as getEnvSpecies, b as envVariant } from "./kitProps-Dq_L4wNd.js";
import { p as propMaterial } from "./gunplay-CPIZUfN3.js";
const AMBIENCE_IDS = ["city", "nature", "night", "industrial", "station", "desert", "cold", "coast", "jungle", "cave", "campus"];
const INDOOR_AMBIENCE_IDS = ["hum", "hall", "cellar", "hangar"];
const INDOOR_AMBIENCE_LABELS = {
  hum: "Office hum (lights, air)",
  hall: "Hall (big quiet room, vents)",
  cellar: "Cellar (drips, pipes)",
  hangar: "Hangar (big shed, rattles)",
  none: "None"
};
function indoorAmbienceFor(map) {
  const a = map.indoorAmbience;
  return a && a !== "none" ? a : null;
}
const AMBIENCE_LABELS = {
  city: "City (distant traffic)",
  nature: "Woods (birds, breeze)",
  night: "Night (crickets)",
  industrial: "Industrial (machinery)",
  station: "Station (ship hum)",
  desert: "Desert (dry wind)",
  cold: "Arctic (cold wind)",
  coast: "Coast (surf, gulls)",
  jungle: "Jungle",
  cave: "Cave (drips)",
  campus: "Campus (quiet quad, breeze)",
  none: "None"
};
const THEME_AMBIENCE = {
  city: "city",
  neon_megacity: "city",
  neon: "city",
  suburban: "city",
  imperial: "city",
  garden: "nature",
  forest: "nature",
  manor: "nature",
  castle: "nature",
  medieval: "nature",
  gothic_estate: "nature",
  factory: "industrial",
  industrial: "industrial",
  military: "industrial",
  bunker: "industrial",
  lab: "station",
  station: "station",
  orbital: "station",
  ruins: "desert",
  temple: "desert",
  ancient_temple: "desert",
  egypt: "desert",
  canyon: "desert",
  desert_city: "desert",
  frontier: "desert",
  saloon: "desert",
  arctic: "cold",
  snow_outpost: "cold",
  coastal: "coast",
  jungle_temple: "jungle",
  tomb: "cave"
};
const NIGHT_TURNS = /* @__PURE__ */ new Set(["nature", "desert", "jungle", "campus"]);
function ambienceFor(map) {
  const sky = map.backdrop?.sky;
  const dark = sky === "night" || map.timeOfDay !== void 0 && (map.timeOfDay < 5.5 || map.timeOfDay > 20.5);
  if (map.ambience) {
    if (map.ambience === "none") return null;
    return dark && NIGHT_TURNS.has(map.ambience) ? "night" : map.ambience;
  }
  if (sky === "space") return "station";
  const theme = (map.classicStructure?.theme ?? "").replace(/^core\./, "");
  let bed = THEME_AMBIENCE[theme] ?? null;
  if (!bed) return null;
  if (bed !== "cave" && bed !== "station" && map.backdrop?.scenery === "ocean") bed = "coast";
  if (bed === "desert" && map.backdrop?.scenery === "forest") bed = "nature";
  if (dark && NIGHT_TURNS.has(bed)) bed = "night";
  return bed;
}
const MAX_MAP_DEPENDENCIES = 16;
const StableId = string().regex(/^[A-Za-z0-9_-]{4,64}$/, "IDs must be 4-64 chars of [A-Za-z0-9_-]");
const ContentId = string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/, 'content IDs look like "pack.name"');
const Vec3Tuple = tuple([number().finite(), number().finite(), number().finite()]);
const MAX_THUMBNAIL_CHARS = 48e3;
const THUMBNAIL_SIZE = { width: 384, height: 216 };
const MapThumbnail = string().max(MAX_THUMBNAIL_CHARS, "the map picture is too large").regex(/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/, "the map picture must be an image captured in MapMaker");
const ThumbnailCamera = object({ position: Vec3Tuple, target: Vec3Tuple });
const CardCamera = object({ position: Vec3Tuple, yaw: number().finite(), pitch: number().min(-1.55).max(1.55) });
const MapRelease = object({
  mapId: string().regex(/^m_[a-z2-7]{16}$/),
  versionId: string().regex(/^v_[a-z2-7]{16}$/),
  revision: number().int().min(1).max(1e6),
  contentHash: string().regex(/^sha256:[0-9a-f]{64}$/),
  /** MAP_FORMAT_VERSION when it was stamped. */
  schemaVersion: number().int().min(1).max(1e4),
  releasedAt: datetime()
});
const MapMetadata = object({
  id: StableId,
  name: string().min(1).max(80),
  author: string().max(80).default(""),
  description: string().max(2e3).default(""),
  createdAt: datetime(),
  updatedAt: datetime(),
  /** Remix lineage; null for original maps. */
  parentId: StableId.nullable().default(null),
  recommendedPlayers: object({ min: number().int().min(1).max(96), max: number().int().min(1).max(96) }).default({ min: 2, max: 8 }),
  supportedModes: array(ContentId).default(["core.deathmatch"]),
  /**
   * Player caps by mode (MapMaker's Map properties, "Players by mode"): the recommended and the most players for a
   * mode on this map. A mode not listed takes the automatic caps worked out from the map's size and spawn points
   * (sim/matchSetup.ts autoPlayerCaps; docs/GAME_MODES.md, "Player caps"). The setup screen shows them, and the map
   * rotation and map changes keep a match within the most.
   */
  playerCaps: record(ContentId, object({ recommended: number().int().min(1).max(128), max: number().int().min(1).max(128) })).optional(),
  /**
   * The map's own picture (v22), captured in MapMaker from the editor camera
   * (never uploaded): a small JPEG/WebP data URL. Map cards show it instead of
   * the automatic picture. Absent = the automatic one (built-in maps) or none.
   */
  thumbnail: MapThumbnail.optional(),
  /**
   * The camera the picture is taken from (v22): Set thumbnail records it, and
   * for built-in maps it overrides the automatic camera choice
   * (tools/content/capture-map-shots.mjs; map scripts: `m.thumbnailCamera()`).
   */
  thumbnailCamera: ThumbnailCamera.optional(),
  /**
   * The menu card shot's camera (v30), set in MapMaker from the view (eye level by default). No picture is stored:
   * the capture tooling renders the card picture from it (built-in maps). Absent: the automatic camera choice.
   */
  cardCamera: CardCamera.optional(),
  /** Map ID, version ID and content hash, stamped when the map is exported (map/identity.ts). */
  release: MapRelease.optional(),
  /**
   * A map for the tests (maps/test_coverage.json: one of everything), set in MapMaker's Map properties: no map list,
   * template list, rotation or host picker offers it; `?offline=<id>` and MapMaker's Import still open it.
   */
  testOnly: boolean().optional(),
  /**
   * The map's tier (v35; owner, 2026-11-11), set in MapMaker's Map properties. `experimental`: shown under an
   * "Experimental" heading and left out of Quick Play, playlists and official rotations, and its quality gates
   * (map/qualityGates.ts) only report. Absent or `core`: on the core roster, where every gate must pass. A new map
   * starts experimental.
   */
  tier: _enum(["core", "experimental"]).optional(),
  /**
   * Destructible environment (v36), set in MapMaker's Map properties: every solid prop can be shot apart, not only the
   * ones the catalogue makes breakable (natural rocks stay; a prop marked `unbreakable` stays). Blocks break by their
   * own `behaviour`; walls, floors, terrain and doors never do. Absent: off.
   */
  destruction: boolean().optional(),
  /**
   * The map's category (v51; one pick, map/categories.ts), set in MapMaker's Map properties: Match Setup lists it under
   * that tab only. Custom is never picked (worked out: your own and community maps). Absent: Modern. (v50's
   * `categories` pairs become this pick on the way in: migrate.ts.)
   */
  category: _enum(MAP_CATEGORY_IDS).optional()
});
const SurfaceStyle = object({
  material: ContentId,
  tint: string().regex(/^#[0-9a-f]{6}$/, "tints are lowercase #rrggbb").nullable().default(null)
});
const TileSurfaces = object({
  floor: SurfaceStyle.optional(),
  walls: SurfaceStyle.optional(),
  solids: SurfaceStyle.optional(),
  underside: SurfaceStyle.optional(),
  trim: SurfaceStyle.optional(),
  /** The top of a room's roof (absent: as the floor). */
  roof: SurfaceStyle.optional(),
  /** Bars and barred gates (format v41; absent: the theme's metal, else iron). */
  metal: SurfaceStyle.optional()
});
const EdgeKey = string().regex(/^-?\d+,-?\d+,-?\d+:[NESW]$/, 'edge keys look like "0,0,0:N"');
const LocalCellKey = string().regex(/^-?\d+,-?\d+,-?\d+$/, 'cell keys look like "0,0,1"');
const GLASS_KINDS = ["breakable", "reinforced"];
const GLASS_KIND_LABELS = { breakable: "Breakable", reinforced: "Reinforced (bulletproof)" };
const Rotation = union([literal(0), literal(1), literal(2), literal(3)]);
const BreakWalls = object({
  /** The sides that break (tile-local edge keys, as `edges`); absent: every wall side of the piece. */
  sides: array(EdgeKey).max(256).optional(),
  /** Damage it takes before it gives way; absent: BREAK_WALL_HEALTH.default. */
  health: number().int().min(BREAK_WALL_HEALTH.min).max(BREAK_WALL_HEALTH.max).optional(),
  /** Gunfire breaks it too; absent: explosives only. */
  shots: boolean().optional()
});
const MAX_TILE_CELL = 256;
const MAX_TILE_LEVEL = 16;
const TilePlacement = object({
  id: StableId,
  tile: ContentId,
  x: number().int().min(-MAX_TILE_CELL).max(MAX_TILE_CELL),
  y: number().int().min(-MAX_TILE_CELL).max(MAX_TILE_CELL),
  z: number().int().min(-MAX_TILE_LEVEL).max(MAX_TILE_LEVEL),
  rotation: Rotation.default(0),
  surfaces: TileSurfaces.optional(),
  /**
   * The material family the piece is drawn in (format v37; the tunnel kit, content/tiles/tunnels.json: concrete,
   * brick…): the same shape, ports, collision and bore, another family's materials and trim. Absent: the tile's own.
   * A family the tile doesn't come in is ignored (and a validator warning).
   */
  family: string().regex(/^[a-z][a-z0-9_]*$/).max(32).optional(),
  /** Per-side wall choices (window, archway, half wall, no wall…); absent sides are `auto`. */
  edges: record(EdgeKey, _enum(EDGE_STYLES)).optional(),
  /** Glass in window edges (window, twin windows, firing slit), per side; absent sides have none. */
  glass: record(EdgeKey, _enum(GLASS_KINDS)).optional(),
  /**
   * Floors added in the piece's own upper storeys (format v26), per tile cell ("dx,dy,dz", its own frame): a full
   * slab at that storey's floor level, like a floor the piece came with. Only storeys a piece leaves without a floor
   * take one (geometry.ts `canAddFloor`); others are ignored.
   */
  upperFloors: array(LocalCellKey).max(256).optional(),
  /** Breakable walls (format v54): which of its walls a blast breaks, how tough they are, whether shots do too. */
  breakWalls: BreakWalls.optional(),
  /** Room options on rooms that take them (catalog `configurable`); absent fields leave the tile as designed. */
  options: object({
    layout: _enum(ROOM_LAYOUTS).optional(),
    floor: _enum(FLOOR_INSERTS).optional(),
    ceiling: _enum(CEILINGS).optional(),
    corners: _enum(CORNERS).optional(),
    facade: _enum(FACADES).optional()
  }).optional()
});
const ClassicStructure = object({
  /** Horizontal size of one grid cell in metres. */
  cellSize: number().positive().default(8),
  /** Vertical distance between floor levels in metres. */
  levelHeight: number().positive().default(4),
  theme: ContentId.default("core.prototype"),
  tiles: array(TilePlacement).max(4096)
});
const BREAKTHROUGH_MAX_SECTORS = 16;
const EntityBase = object({
  id: StableId,
  position: Vec3Tuple,
  /** Creator-given name shown in the logic editor ("Vault door"). */
  name: string().max(40).optional()
});
const SpawnEntity = EntityBase.extend({
  kind: literal("spawn"),
  /** Facing in radians, see viewDirection(). */
  yaw: number().finite().default(0),
  /** Team (faction ID) that spawns here in Team Deathmatch; null spawns are shared by everyone. */
  faction: string().regex(/^[a-z0-9_.]{2,64}$/).nullable().default(null),
  /**
   * Breakthrough (v29): this spawn point is in the spawn group of sector `sector` (its order, 1-based) for `side`
   * (the attackers or the defenders, whichever team that is in a round). Breakthrough spawns each side at its group
   * for the sector in play; other modes use it like any other spawn point. Absent: in no group.
   */
  sector: number().int().min(1).max(BREAKTHROUGH_MAX_SECTORS).optional(),
  side: _enum(["attack", "defend"]).optional()
});
const PickupEntity = EntityBase.extend({
  kind: literal("pickup"),
  /** The item. A random pickup shows this one in MapMaker; in play it rolls a weapon of its category instead. */
  item: ContentId,
  /** Overrides the item's default respawn time; null = item default. */
  respawnSeconds: number().min(1).max(600).nullable().default(null),
  /**
   * Random from category (v24): a weapon pickup that rolls a weapon of this category (sim/weapons.ts
   * WEAPON_CATEGORIES) each time it comes back, the same roll for host and clients (sim/pickupRoll.ts).
   * Absent: the item as placed.
   */
  random: _enum(WEAPON_CATEGORIES).optional(),
  /** Keep fixed (v24): the host's "Mix up weapon pickups" leaves this pickup as placed. */
  keepFixed: boolean().optional()
});
const Yaw = number().finite().default(0);
const TeamFilter = string().regex(/^[a-z0-9_.]{2,64}$/).optional();
const DOOR_STYLES = ["sliding", "blast", "saloon", "vault", "portcullis", "oak", "arched"];
const DOOR_STYLE_LABELS = { sliding: "Sliding steel", blast: "Blast door", saloon: "Saloon doors", vault: "Vault door", portcullis: "Portcullis", oak: "Oak door (iron-bound)", arched: "Arched door" };
const OPENING_STYLES = EDGE_STYLES.filter((s) => s !== "auto" && s !== "open" && s !== "wall");
const doorwayOf = (style) => style === "arched" ? "door_arched" : "door";
const DoorEntity = EntityBase.extend({
  kind: literal("door"),
  yaw: Yaw,
  /** Look (absent: sliding). */
  style: _enum(DOOR_STYLES).optional(),
  startOpen: boolean().default(false),
  locked: boolean().default(false),
  /** Opens by itself when a player comes close (if unlocked). Otherwise players press E, or logic opens it. */
  auto: boolean().default(true),
  /** Only this team opens it (by walking up or pressing E); logic still opens it for everyone. */
  team: TeamFilter
});
const ButtonEntity = EntityBase.extend({
  kind: literal("button"),
  yaw: Yaw,
  /** Prompt shown to the player, e.g. "Open the gate". */
  label: string().max(40).default("Press"),
  once: boolean().default(false),
  cooldownSeconds: number().min(0.2).max(60).default(1),
  startEnabled: boolean().default(true),
  /** Only this team can press it. */
  team: TeamFilter
});
const DESTRUCTIBLE_MODELS = ["crate", "barrel", "wall", "glass", "boards", "gas", "generator"];
const DestructibleEntity = EntityBase.extend({
  kind: literal("destructible"),
  model: _enum(DESTRUCTIBLE_MODELS),
  yaw: Yaw,
  /** Overrides the model's default health; null = default. */
  health: number().min(1).max(5e3).nullable().default(null),
  /** Only explosions hurt it (a reinforced wall you have to blow open). */
  explosiveOnly: boolean().default(false),
  /**
   * Explosive barrels and gas cylinders (sim/barrels.ts): a rigid body in play that is pushed, tips, rolls and goes off
   * on a hard hit. Absent means on; false keeps it standing where it was placed. Other models ignore it.
   */
  physical: boolean().optional()
});
const ZoneEntity = EntityBase.extend({
  kind: literal("zone"),
  size: tuple([number().min(0.5).max(64), number().min(0.5).max(32), number().min(0.5).max(64)]).default([4, 3, 4]),
  /** any: every player entering; count: once `count` players are inside; all: once every living player is inside. */
  who: _enum(["any", "count", "all"]).default("any"),
  count: number().int().min(1).max(32).default(1),
  startEnabled: boolean().default(true),
  /** Only this team's players count (enter, leave, "all" means all of that team). */
  team: TeamFilter,
  /**
   * Low-gravity zone (Style Packs): gravity inside is this multiple of the
   * map's (0.35 = drifting reactor core, 2 = crushing). Applies to movement
   * on the server and in prediction alike, whatever the zone's logic state.
   * Absent: no change.
   */
  gravity: number().min(0.1).max(3).optional()
});
const TRAP_KINDS = ["spikes", "flames", "crusher", "mine", "laser", "shock"];
const TRAP_ACTIVATIONS = ["always", "cycle", "proximity", "logic"];
const TrapEntity = EntityBase.extend({
  kind: literal("trap"),
  trap: _enum(TRAP_KINDS),
  yaw: Yaw,
  activation: _enum(TRAP_ACTIVATIONS).default("cycle"),
  onSeconds: number().min(0.2).max(60).default(2),
  offSeconds: number().min(0.2).max(600).default(2),
  /** Shifts a cycling trap's timing so a row of traps can ripple. */
  offsetSeconds: number().min(0).max(60).default(0),
  startEnabled: boolean().default(true),
  /** Overrides the trap's default damage; null = default. */
  damage: number().min(1).max(1e3).nullable().default(null),
  /** Electric fence (`shock`): length of the run in metres along its local X, posts every 4 m (absent: 12). */
  length: number().min(2).max(96).optional(),
  /**
   * Look (Style Packs): a crusher drawn as `rockfall` is a clump of boulders
   * hanging over the spot (no frame) that drops when it fires: falling rocks
   * (06 Jungle Ruins). Looks only: it hurts and times like any crusher.
   */
  style: _enum(["rockfall"]).optional()
});
const FactionId = string().regex(/^[a-z0-9_]{2,32}$/, "faction IDs are 2-32 chars of [a-z0-9_]");
const squadCount = number().int().min(0).max(16);
const ENCOUNTER_ENTRANCES = ["none", "vent", "hatch", "burrow", "breach"];
const EncounterEntity = EntityBase.extend({
  kind: literal("encounter"),
  yaw: Yaw,
  faction: FactionId.default("syndicate"),
  // Snipers and creatures are optional (missing = none), so older maps load unchanged.
  roster: object({
    trooper: squadCount,
    gunner: squadCount,
    heavy: squadCount,
    sniper: squadCount.optional(),
    imp: squadCount.optional(),
    puglin: squadCount.optional(),
    cyclops: squadCount.optional(),
    oculus: squadCount.optional(),
    scolitex: squadCount.optional(),
    zombie: squadCount.optional(),
    goblin: squadCount.optional(),
    otter: squadCount.optional(),
    boglurker: squadCount.optional(),
    warlord: squadCount.optional(),
    hyena: squadCount.optional(),
    alien: squadCount.optional(),
    pirate: squadCount.optional(),
    titan: squadCount.optional()
  }).default({ trooper: 2, gunner: 1, heavy: 0 }),
  activeCap: number().int().min(1).max(32).default(4),
  reinforcements: number().int().min(0).max(500).default(0),
  /** Extra reinforcements for each player beyond the first (co-op scaling). */
  perPlayer: number().int().min(0).max(16).default(1),
  respawnSeconds: number().min(0.5).max(120).default(4),
  /** Spawn area radius around the position. */
  radius: number().min(1).max(16).default(3),
  order: _enum(SQUAD_ORDERS).default("hold"),
  /** Point of interest for defend/patrol orders (any entity). */
  orderTarget: StableId.nullable().default(null),
  /** Patrol order (v23): walk this path (a `route` or `road` path's id) instead of to the target and back. Absent: none. */
  route: string().min(1).max(64).optional(),
  startActive: boolean().default(true),
  difficulty: _enum(["easy", "normal", "hard"]).default("normal"),
  /** Multipliers on the roles' own health and damage, and their body size (hitbox too); absent = 1. */
  health: number().min(0.25).max(10).optional(),
  damage: number().min(0).max(5).optional(),
  size: number().min(0.5).max(2.5).optional(),
  /** Missing = none. */
  entrance: _enum(ENCOUNTER_ENTRANCES).optional(),
  /** A vent's height above the point (missing = 3.5 m, just under a standard ceiling). */
  ventHeight: number().min(2).max(12).optional()
});
const PropEntity = EntityBase.extend({
  kind: literal("prop"),
  model: ContentId,
  /** Free rotation in radians (MapMaker snaps to 15°). */
  yaw: Yaw,
  scale: number().min(0.25).max(4).default(1),
  /** Collides with players, shots and bots (if the prop has a collision box at all). */
  solid: boolean().default(true),
  /** Its own health (v36): it can be shot apart at this much damage, whatever the catalogue says. Absent: the catalogue's, or its size and material's on a map with `metadata.destruction`. */
  health: number().min(1).max(1e5).optional(),
  /** Never breaks (v36), whatever the catalogue or the map's `destruction` says: cover the author wants kept. */
  unbreakable: boolean().optional(),
  /**
   * An environment species' variant (`model: 'env.…'`, content/environment.ts): its index (material variants
   * such as summer, autumn, snow share the species' shapes). Absent: the species' first. Other props ignore it.
   */
  variant: number().int().min(0).max(255).optional(),
  tint: string().regex(/^#[0-9a-f]{6}$/).nullable().default(null)
});
const MountEntity = EntityBase.extend({
  kind: literal("mount"),
  /** A placeable mount, or a retired vehicle's id (a map made with one: it plays as its replacement, mountAliases.ts). */
  model: _enum([...MOUNT_MODELS, ...RETIRED_MOUNT_MODELS]),
  yaw: Yaw,
  /** Sentries shoot this team's enemies (null: everyone); vehicles and turrets given a team wear its colour (skin `auto`). */
  faction: FactionId.nullable().default(null),
  /** Override the respawn delay after it is destroyed (null: the mount's own). */
  respawnSeconds: number().min(5).max(600).nullable().default(null),
  /** Paint (see MOUNT_SKINS): automatic, factory, desert, forest, snow, urban or team colour. */
  skin: _enum(MOUNT_SKINS).optional(),
  /**
   * Vehicles (v21): rides on water. Over water or swamp it floats at the surface, sitting its
   * `draft` in it (see MountDef.vehicle.draft), drives a little slower and slides more, and runs up
   * the shore onto land; without it a vehicle sinks to the bed. Lava and acid still take it.
   */
  onWater: boolean().optional()
});
const AIRDROP_MODES = ["off", "start", "always"];
const AIR_CRAFTS = ["plane", "dropship"];
const AIR_CRAFT_LABELS = { plane: "Drop Carrier", dropship: "Dropship" };
const AirplaneEntity = EntityBase.extend({
  kind: literal("airplane"),
  route: array(tuple([number().min(-2e3).max(2e3), number().min(-2e3).max(2e3)])).min(2).max(32),
  altitude: number().min(15).max(400).default(70),
  loopSeconds: number().min(10).max(600).default(60),
  closed: boolean().default(true),
  airdrop: _enum(AIRDROP_MODES).default("off"),
  /** What flies it (absent: the transport plane). Additive: older maps are valid as they are. */
  craft: _enum(AIR_CRAFTS).optional()
});
const PadEntity = EntityBase.extend({
  kind: literal("pad"),
  yaw: Yaw,
  power: number().min(2).max(40).default(14),
  push: number().min(0).max(40).default(6)
});
const LADDER_STYLES = ["rungs", "vines"];
const LADDER_STYLE_LABELS = { rungs: "Wooden ladder", vines: "Climbing vines" };
const LadderEntity = EntityBase.extend({
  kind: literal("ladder"),
  yaw: Yaw,
  height: number().min(1).max(24).default(4),
  width: number().min(0.5).max(3).default(0.9),
  /** Look (absent: rungs). */
  style: _enum(LADDER_STYLES).optional()
});
const BLOCK_BEHAVIOURS = ["solid", "breakable", "crumble", "trapdoor"];
const BlockEntity = EntityBase.extend({
  kind: literal("block"),
  /** Width and depth down to 5 cm (glass panes); sheets that thin collide like any block. */
  size: tuple([number().min(0.05).max(64), number().min(0.1).max(32), number().min(0.05).max(64)]).default([4, 0.5, 4]),
  yaw: Yaw,
  /** A material from the library (null: the theme's solid material). */
  material: ContentId.nullable().default(null),
  tint: string().regex(/^#[0-9a-f]{6}$/).nullable().default(null),
  behaviour: _enum(BLOCK_BEHAVIOURS).default("solid"),
  /** step: stepping on it sets off a crumble or trapdoor; logic: only a rule's "destroy" does. */
  trigger: _enum(["step", "logic"]).default("step"),
  delaySeconds: number().min(0).max(10).default(0.8),
  respawnSeconds: number().min(1).max(600).nullable().default(8),
  /** Breakable blocks: hit points. */
  health: number().min(1).max(5e3).default(120),
  /**
   * Glowing surfaces light what's round them (docs/LOOK.md, "Light from glowing surfaces"): the strength of the lamp a
   * block of a glowing material gets (0: none; absent: 1, automatic). Optional, no format number.
   */
  glowLight: number().min(0).max(3).optional(),
  /**
   * Tilt (v20): pitch turns the block about its own X axis (its +Z end rises
   * for positive values), roll about its own Z axis (+X end rises). Radians,
   * at most 45° each; ramps, roofs, toppled wrecks. Absent = level.
   */
  pitch: number().min(-Math.PI / 4).max(Math.PI / 4).optional(),
  roll: number().min(-Math.PI / 4).max(Math.PI / 4).optional(),
  /** Starts gone (v20): logic "Rebuild block" or "Enable" makes it appear (a bridge that extends). */
  startHidden: boolean().optional(),
  /**
   * Force field (Style Packs): a glowing, humming barrier that stops players
   * and vehicles but lets shots, grenades and sight through. Logic switches it
   * like any block ("Drop / crumble block" or Disable switches it off,
   * "Rebuild block" or Enable on). Solid behaviour only.
   */
  field: boolean().optional(),
  /**
   * Glass (glass panes): a see-through panel that stops players but lets
   * sight through. Breakable glass shatters when shot; reinforced glass stops
   * shots and cracks. Solid behaviour only.
   */
  glass: _enum(GLASS_KINDS).optional(),
  /**
   * Doorways cut through it (v52, doors that fit themselves: a door placed in a wall of free blocks cuts its doorway;
   * map/blockDoorways.ts builds it). Each is an edge style's doorway (`style`) across the block's long side: its
   * middle `at` metres along that side from the block's middle, its sill `y` metres up from the block's bottom (absent:
   * 0; below 0 where the block starts above the door's floor, a wall on a plinth's top). The block is built as that style's pieces round the opening, framed on both faces, the reveal through its
   * thickness. Static solid blocks only (a breakable, moving, hidden, glass, force-field or tilted block keeps its box).
   */
  doorways: array(
    object({
      // (v60) any edge style's opening (a building's window, arch or railing: editor/building.ts), not only a doorway's.
      style: _enum(OPENING_STYLES),
      at: number().finite(),
      y: number().min(-8).max(32).optional(),
      /**
       * (v60) Half the side the style is laid out on (a building's bay edge: 2 m; at a bay corner: 4 m), so styles
       * drawn from a side's ends (repeats, piers) fit it; the block beyond is plain wall. Absent: long enough to reach
       * both ends of the doorway's stretch (a door's doorway).
       */
      half: number().min(0.5).max(32).optional(),
      /**
       * (v63, capped wall tops: docs/STRUCTURE_DESIGNER.md section 18) a whole-side style's long trim (a half wall's
       * cap, a railing's top rail) runs from `ends[0]` to `ends[1]` metres along the block from its middle instead of
       * the side's ends, so two meeting at a corner or a T join cleanly.
       */
      ends: tuple([number().min(-64).max(64), number().min(-64).max(64)]).optional()
    })
  ).max(8).optional()
});
const LIQUIDS = ["water", "lava", "acid", "swamp"];
const WaterEntity = EntityBase.extend({
  kind: literal("water"),
  size: tuple([number().min(0.5).max(512), number().min(0.2).max(64), number().min(0.5).max(512)]).default([8, 2, 8]),
  liquid: _enum(LIQUIDS).default("water"),
  /**
   * Glowing surfaces light what's round them (docs/LOOK.md, "Light from glowing surfaces"): the strength of the lamp a
   * block of a glowing material gets (0: none; absent: 1, automatic). Optional, no format number.
   */
  glowLight: number().min(0).max(3).optional(),
  /** Colour override (v20): green acid, murky sewer water. Absent = the liquid's own colour. */
  tint: string().regex(/^#[0-9a-f]{6}$/).optional()
});
const FlagEntity = EntityBase.extend({
  kind: literal("flag"),
  yaw: Yaw,
  /** Team (faction ID, as for spawns) whose flag stands here. */
  team: string().regex(/^[a-z0-9_.]{2,64}$/)
});
const SectorEntity = EntityBase.extend({
  kind: literal("sector"),
  yaw: number().finite().default(0),
  order: number().int().min(1).max(BREAKTHROUGH_MAX_SECTORS).default(1),
  /** How many of its targets must be destroyed for it to fall ("2 of 4"); absent: all of them. */
  need: number().int().min(1).max(32).optional(),
  /** Seconds it puts on the clock (the first sector's to start with, each next one's when the one before falls); absent: the match's sector time. */
  seconds: number().int().min(30).max(1800).optional()
});
const BREAKTHROUGH_OBJECTIVES = ["zone", "target", "final"];
const ObjectiveEntity = EntityBase.extend({
  kind: literal("objective"),
  objective: _enum(BREAKTHROUGH_OBJECTIVES).default("zone"),
  yaw: number().finite().default(0),
  /** The sector it belongs to (that sector's order). */
  sector: number().int().min(1).max(BREAKTHROUGH_MAX_SECTORS).default(1),
  /** Its short name on the HUD and the map ("A1", "B3", "C"). */
  label: string().min(1).max(3).default("A"),
  /** Zones: the zone's radius; targets: how close you must stand to plant or defuse (m). */
  radius: number().min(1).max(20).default(5),
  /** Zones: seconds one attacker alone takes to capture it (more are quicker); absent: 20, a final hold 40. */
  seconds: number().int().min(5).max(300).optional()
});
const HillEntity = EntityBase.extend({
  kind: literal("hill"),
  radius: number().min(2).max(20).default(5)
});
const BombsiteEntity = EntityBase.extend({
  kind: literal("bombsite"),
  label: string().min(1).max(2).default("A"),
  radius: number().min(2).max(12).default(4)
});
const HostageEntity = EntityBase.extend({
  kind: literal("hostage"),
  yaw: Yaw
});
const FIGURE_POSES = ["stand", "cheer", "dance", "crouch"];
const FIGURE_POSE_LABELS = { stand: "Standing", cheer: "Cheering", dance: "Dancing", crouch: "Crouching" };
const FigureEntity = EntityBase.extend({
  kind: literal("figure"),
  yaw: Yaw,
  look: string().min(1).max(64).default("core.dale"),
  pose: _enum(FIGURE_POSES).default("stand")
});
const TARGET_STYLES = ["silhouette", "plate"];
const TARGET_STYLE_LABELS = { silhouette: "Steel silhouette", plate: "Steel plate" };
const TargetEntity = EntityBase.extend({
  kind: literal("target"),
  yaw: Yaw,
  style: _enum(TARGET_STYLES).default("silhouette"),
  /** Stays standing when hit (rings and rocks instead): for sprays and bursts. Absent: it knocks down. */
  stays: boolean().optional(),
  /** Seconds a knocked-down target stays down. */
  resetSeconds: number().min(0.5).max(30).default(2)
});
const PrizeEntity = EntityBase.extend({
  kind: literal("prize"),
  unlock: string().max(80).default("")
});
const RescueEntity = EntityBase.extend({
  kind: literal("rescue"),
  radius: number().min(2).max(12).default(4)
});
const LIGHT_FIXTURES = ["none", "ceiling", "wall", "bulb", "strip", "sign", "billboard", "candle", "chandelier"];
const LightEntity = EntityBase.extend({
  kind: literal("light"),
  yaw: Yaw,
  color: string().regex(/^#[0-9a-f]{6}$/, "light colours are lowercase #rrggbb").default("#fff1d6"),
  intensity: number().min(0.1).max(5).default(1),
  range: number().min(1).max(30).default(10),
  fixture: _enum(LIGHT_FIXTURES).default("ceiling"),
  /** Starts switched off (v20; logic "Light on" switches it on). */
  off: boolean().optional(),
  /** Starts blinking this many times a second (v20; alarms, failing tubes). Absent = steady. */
  blink: number().min(0.2).max(10).optional(),
  /** Sign and billboard fixtures (Style Packs): the words lit up on it. */
  text: string().max(24).optional(),
  /** Sign and billboard fixtures: width and height in metres (signs 2.4 × 0.8, billboards 6 × 3.4 by default). */
  size: tuple([number().min(0.4).max(24), number().min(0.3).max(16)]).optional()
});
const MOVER_MODES = ["loop", "pingpong", "trigger"];
const MoverEntity = EntityBase.extend({
  kind: literal("mover"),
  yaw: Yaw,
  blocks: array(StableId).min(1).max(32),
  /**
   * Props that ride along (Style Packs: a locomotive on its chassis blocks, a
   * mine cart): drawn moving with the blocks, never colliding themselves (they
   * must not be solid; the blocks are what you stand on and bump into).
   */
  props: array(StableId).max(16).optional(),
  points: array(Vec3Tuple).min(2).max(16),
  angles: array(number().min(-Math.PI).max(Math.PI)).max(16).optional(),
  mode: _enum(MOVER_MODES).default("pingpong"),
  /** Metres per second along the way. */
  speed: number().min(0.2).max(40).default(3),
  /** Degrees per second when turning (drawbridges). */
  turnSpeed: number().min(5).max(360).default(45),
  wait: number().min(0).max(120).default(2),
  /** Loop and pingpong movers run from the start (logic Enable/Disable starts and parks them). */
  startActive: boolean().default(true)
});
const PortalEntity = EntityBase.extend({
  kind: literal("portal"),
  yaw: Yaw,
  size: tuple([number().min(1.2).max(8), number().min(2.2).max(8)]).default([2.4, 3.2]),
  /** Pair ID: the two portals sharing it lead into each other. */
  pair: string().regex(/^[a-z0-9_]{1,32}$/, "pair IDs are 1-32 chars of [a-z0-9_]"),
  startEnabled: boolean().default(true),
  color: string().regex(/^#[0-9a-f]{6}$/).optional(),
  /**
   * How its swirl is drawn: `pack` (absent: the pack's gate effect in the pair's colour, where it has a place) or
   * `painted` (always the game's own painted spiral, in the pair's colour: a dark hole for a dark colour, such as
   * Pantry Raid's mouse holes). Looks only; optional, so no format bump (an older client drops it and draws `pack`).
   */
  swirl: _enum(["pack", "painted"]).optional()
});
const ZiplineEntity = EntityBase.extend({
  kind: literal("zipline"),
  end: tuple([number().min(-400).max(400), number().min(-200).max(200), number().min(-400).max(400)]),
  height: number().min(2.5).max(8).default(3.6),
  speed: number().min(3).max(30).default(12),
  twoWay: boolean().default(false),
  team: TeamFilter,
  sag: number().min(0).max(0.1).default(0.03)
});
const MapEntity = discriminatedUnion("kind", [SpawnEntity, PickupEntity, DoorEntity, ButtonEntity, DestructibleEntity, ZoneEntity, TrapEntity, EncounterEntity, PropEntity, MountEntity, PadEntity, BlockEntity, WaterEntity, FlagEntity, HillEntity, LadderEntity, BombsiteEntity, HostageEntity, RescueEntity, LightEntity, AirplaneEntity, MoverEntity, PortalEntity, ZiplineEntity, SectorEntity, ObjectiveEntity, FigureEntity, TargetEntity, PrizeEntity]);
const RELATIONS = ["ally", "neutral", "enemy"];
const Faction = object({
  id: FactionId,
  name: string().min(1).max(40),
  color: string().regex(/^#[0-9a-f]{6}$/).default("#d04a3a"),
  relations: record(FactionId, _enum(RELATIONS)).default({})
});
const Terrain = object({
  origin: tuple([number().finite(), number().finite()]),
  spacing: number().min(0.5).max(8),
  cols: number().int().min(2).max(MAX_TERRAIN_VERTS),
  rows: number().int().min(2).max(MAX_TERRAIN_VERTS),
  baseY: number().finite().default(0),
  heights: array(number().int().min(-5e3).max(2e4)),
  /** 0: the base (the Ground theme's); k: painted with grounds[k − 1] (map format v45). */
  materials: array(number().int().min(0).max(MAX_GROUNDS)),
  /** The Ground theme (content/materials.json groundThemes); absent: terrain.ts DEFAULT_GROUND_THEME. */
  groundTheme: string().min(1).max(64).optional(),
  /** The map's own grounds (ground material ids) that painted cells name. */
  grounds: array(string().min(1).max(64)).max(MAX_GROUNDS).optional(),
  boundary: boolean().default(true),
  /** Plant cover per cell, 0 (bare) to 4 (lush, with bushes); empty = chosen from each cell's material. */
  foliage: array(number().int().min(0).max(4)).default([])
}).refine((t) => t.heights.length === t.cols * t.rows, "terrain needs cols × rows heights").refine((t) => t.foliage.length === 0 || t.foliage.length === (t.cols - 1) * (t.rows - 1), "terrain foliage needs a value for every cell").refine((t) => t.materials.length === (t.cols - 1) * (t.rows - 1), "terrain needs a material for every cell").refine((t) => {
  const n = t.grounds?.length ?? 0;
  for (const m of t.materials) if (m > n) return false;
  return true;
}, "a terrain cell names a ground the terrain's grounds list doesn't have");
const BOUNDARY_STYLES = ["invisible", "wall", "fence"];
const MapBounds = object({
  min: tuple([number().finite(), number().finite()]),
  max: tuple([number().finite(), number().finite()]),
  style: _enum(BOUNDARY_STYLES).default("invisible"),
  /** Wall height above the lowest floor (m); invisible walls always reach high enough. */
  height: number().min(1).max(60).default(8)
}).refine((b) => b.max[0] - b.min[0] >= 4 && b.max[1] - b.min[1] >= 4, "the boundary must be at least 4 m across");
const TRACK_SURFACES = ["asphalt", "dirt"];
const RACE_VEHICLES = ["hover_bike", "speeder", "troop_buggy"];
const RaceVehicleId = _enum(["kart", "buggy", ...RACE_VEHICLES]).default("hover_bike");
object({
  points: array(Vec3Tuple).min(2).max(200),
  width: number().min(5).max(30).default(12),
  loop: boolean().default(true),
  surface: _enum(TRACK_SURFACES).default("asphalt"),
  /** Red-and-white curbs along both edges. */
  curbs: boolean().default(true),
  /**
   * Ambient cars: this many NPC-driven vehicles lapping the track in every
   * mode (no team: they run anyone over, and anyone can shoot them up or
   * take the wheel). Wrecked ones come back in the pit lane.
   */
  ambient: number().int().min(0).max(12).default(0),
  ambientVehicle: RaceVehicleId,
  /** Where wrecked ambient cars come back (lined up behind it, facing down the road); null: just off the road by the start line. */
  pit: Vec3Tuple.nullable().default(null)
});
const PATH_STYLES = ["asphalt", "concrete", "cobble", "flagstone", "gravel", "dirt", "sand", "planks", "brick"];
const PATH_USES = ["road", "race", "route"];
const PATROL_STYLES = ["loop", "back_and_forth"];
const PATH_CURVES = ["smooth", "classic"];
const RaceSettings = object({
  /** Red-and-white curbs along both edges. */
  curbs: boolean().default(true),
  /**
   * Ambient cars: this many NPC-driven vehicles lapping the track in every
   * mode (no team: they run anyone over, and anyone can shoot them up or
   * take the wheel). Wrecked ones come back in the pit lane.
   */
  ambient: number().int().min(0).max(12).default(0),
  ambientVehicle: RaceVehicleId,
  /** Where wrecked ambient cars come back (lined up behind it, facing down the road); null: just off the road by the start line. */
  pit: Vec3Tuple.nullable().default(null)
});
const MapPath = object({
  id: string().min(1).max(64),
  points: array(Vec3Tuple).min(2).max(200),
  /** A loop: the last point joins back to the first ("join ends"). */
  closed: boolean().default(false),
  uses: array(_enum(PATH_USES)).min(1).max(3).default(["road"]),
  width: number().min(0.5).max(30).default(3),
  style: _enum(PATH_STYLES).default("dirt"),
  lay: boolean().default(true),
  /** Traffic only in point order: vehicle bots never drive it the other way, patrols never turn back. */
  oneWay: boolean().optional(),
  /** Speed hint for drivers (m/s): bots driving along it keep under it. Absent: none. */
  speed: number().min(2).max(80).optional(),
  /** Routes: how NPCs walk it (absent: round a closed path, there and back on an open one). */
  patrol: _enum(PATROL_STYLES).optional(),
  /** Race settings (absent: the defaults). */
  race: RaceSettings.optional(),
  /** Absent: smooth. */
  curve: _enum(PATH_CURVES).optional()
});
const BackdropSchema = object({
  sky: _enum(SKY_IDS),
  scenery: _enum(SCENERY_IDS),
  ground: _enum(BACKDROP_GROUNDS),
  haze: number().min(0).max(1).default(0.5),
  mist: number().min(0).max(1).optional(),
  /** Border just outside the boundary (see border.ts): cliffs, city blocks, an electric fence, forest or shoreline. Absent: none. */
  border: _enum(BORDER_STYLES).optional(),
  /** Per-side overrides of `border` (north = +Z edge, east = +X edge). */
  borderSides: object({ north: _enum(BORDER_STYLES).optional(), east: _enum(BORDER_STYLES).optional(), south: _enum(BORDER_STYLES).optional(), west: _enum(BORDER_STYLES).optional() }).optional()
});
const WeatherSchema = object({
  fall: _enum(PRECIPITATION),
  amount: number().min(0).max(1),
  wind: number().min(0).max(1),
  fog: number().min(0).max(1)
});
const BLOOD_AMOUNTS = ["off", "light", "heavy"];
const BloodSettings = object({
  color: string().regex(/^#[0-9a-f]{6}$/).default("#8a0b0b"),
  amount: _enum(BLOOD_AMOUNTS).default("light")
});
const DEFAULT_BLOOD = { color: "#8a0b0b", amount: "light" };
const TeamSetup = object({
  // Up to 48 a team (v29; 16 before): a large map's own layout (Iron Coast, 24 v 24 and more on dedicated hosts).
  sizes: array(number().int().min(1).max(48)).min(2).max(8)
});
const MapBotSet = object({
  name: string().max(40).default("Map bots"),
  fill: _enum(["random", "only"]).default("random"),
  entries: array(
    object({
      name: string().min(1).max(20),
      look: string().max(64).optional(),
      skill: _enum(["easy", "normal", "hard"]).optional(),
      style: _enum(["mixed", "arena", "tactical"]).optional(),
      team: number().int().min(0).max(7).optional(),
      squad: string().max(16).optional()
    })
  ).max(96)
});
const MapPhysics = object({
  gravity: number().min(0.2).max(3).default(1),
  fallDamage: boolean().default(false)
});
const GlassSettings = object({
  respawnSeconds: number().min(1).max(600).nullable().default(null)
});
const SET_PIECE_MATERIAL_ROLES = ["stone", "trim", "floor", "paving", "roof", "wood", "metal"];
const SET_PIECE_ROLES = [...SET_PIECE_MATERIAL_ROLES, "facade", "door", "glass"];
const SetPieceRoleValues = object({
  stone: SurfaceStyle.optional(),
  trim: SurfaceStyle.optional(),
  floor: SurfaceStyle.optional(),
  paving: SurfaceStyle.optional(),
  roof: SurfaceStyle.optional(),
  wood: SurfaceStyle.optional(),
  metal: SurfaceStyle.optional(),
  facade: _enum(FACADES).optional(),
  door: _enum(DOOR_STYLES).optional(),
  glass: _enum([...GLASS_KINDS, "none"]).optional()
});
const SetPieceLookId = string().regex(/^my_[a-z0-9_]{1,29}$/, "your own looks are named my_<name> (lower case letters, digits and _, up to 32 characters)");
const SetPieceLookDef = object({
  id: SetPieceLookId,
  displayName: string().min(1).max(48),
  roles: SetPieceRoleValues
});
const MAX_MAP_LOOK_DEFS = 32;
const SetPieceOptionName = string().regex(/^[a-z][a-zA-Z0-9]{0,31}$/, "option names are camelCase, up to 32 characters");
const SetPieceOptionValue = string().regex(/^[a-z0-9_]{1,32}$/, "option values are 1-32 lower case letters, digits and _");
const SetPieceOption = object({
  name: SetPieceOptionName,
  label: string().min(1).max(40),
  /** The first is the default (what a placement that says nothing gets, and every placement made before the option). */
  choices: array(object({ value: SetPieceOptionValue, label: string().min(1).max(60), blurb: string().max(240).optional() })).min(2).max(8)
});
const PartWhen = record(SetPieceOptionName, union([SetPieceOptionValue, array(SetPieceOptionValue).min(1).max(8)])).optional();
const MaterialRef = object({ role: _enum(SET_PIECE_MATERIAL_ROLES) });
const PartSurface = union([SurfaceStyle, MaterialRef]);
const SetPieceTilePart = TilePlacement.omit({ id: true }).extend({
  kind: literal("tile"),
  x: number().int().min(-64).max(64),
  y: number().int().min(-64).max(64),
  z: number().int().min(-16).max(16),
  surfaces: object({ floor: PartSurface.optional(), walls: PartSurface.optional(), solids: PartSurface.optional(), underside: PartSurface.optional(), trim: PartSurface.optional(), roof: PartSurface.optional(), metal: PartSurface.optional() }).optional(),
  glass: record(EdgeKey, union([_enum(GLASS_KINDS), object({ role: literal("glass") })])).optional(),
  options: object({
    layout: _enum(ROOM_LAYOUTS).optional(),
    floor: _enum(FLOOR_INSERTS).optional(),
    ceiling: _enum(CEILINGS).optional(),
    corners: _enum(CORNERS).optional(),
    facade: union([_enum(FACADES), object({ role: literal("facade") })]).optional()
  }).optional(),
  when: PartWhen
});
const SetPieceBlockPart = BlockEntity.omit({ id: true }).extend({
  material: union([ContentId, MaterialRef]).nullable().default(null),
  glass: union([_enum(GLASS_KINDS), object({ role: literal("glass") })]).optional(),
  when: PartWhen
});
const SetPieceDoorPart = DoorEntity.omit({ id: true }).extend({ style: union([_enum(DOOR_STYLES), object({ role: literal("door") })]).optional(), when: PartWhen });
const SetPiecePart = discriminatedUnion("kind", [
  SetPieceTilePart,
  SetPieceBlockPart,
  // `mirrorModel`: the prop placed instead when the piece is mirrored (props mirror in position and facing, not in
  // shape: a one-sided prop, the Classroom Bay's row of three desks, has a twin drawn the other way round). Only
  // shipped pieces carry it (MapMaker's "Make set piece" makes none), so maps stay readable as they were.
  PropEntity.omit({ id: true }).extend({ mirrorModel: ContentId.optional(), when: PartWhen }),
  SetPieceDoorPart,
  LadderEntity.omit({ id: true }).extend({ when: PartWhen }),
  LightEntity.omit({ id: true }).extend({ when: PartWhen }),
  // A body of water (St. John's pool, docs/map-briefs/st_johns): only shipped pieces have one. MapMaker's "Make set
  // piece" leaves water out (editor/setPieceEdit.ts PART_KINDS), so no map's own piece carries it and maps stay as
  // readable as they were (no format change).
  WaterEntity.omit({ id: true }).extend({ when: PartWhen })
]);
const SetPiecePort = object({
  side: _enum(["N", "E", "S", "W"]),
  cell: tuple([number().int(), number().int()]),
  level: number().int(),
  /** `door`: a doorway; `opening`: open (an arch, a passage's end, open floor). */
  kind: _enum(["door", "opening"])
});
const SetPieceMarker = object({
  name: string().regex(/^[a-z0-9_]{1,32}$/),
  kind: _enum(["doorPair", "spot"]),
  parts: array(number().int().min(0).max(1023)).min(1).max(16)
});
const SetPieceDefId = string().regex(/^(setpiece|local)\.[a-z0-9_]{1,40}$/, 'set piece ids look like "setpiece.name" (shipped) or "local.name" (one a map carries)');
const BayKey = string().regex(/^-?\d{1,2},-?\d{1,2}$/, 'bay keys look like "0,0"');
const BayEdgeKey = string().regex(/^-?\d{1,2},-?\d{1,2}:[NESW]$/, 'bay edge keys look like "0,0:N"');
const BUILDING_EDGE_STYLES = EDGE_STYLES.filter((s) => s !== "auto");
const BuildingEdge = union([_enum(BUILDING_EDGE_STYLES), object({ style: _enum(BUILDING_EDGE_STYLES), anchor: literal("corner") })]);
const STAIR_KINDS = ["straight", "l", "u", "spiral", "ladder", "ramp"];
const BuildingStair = object({
  kind: _enum(STAIR_KINDS),
  /** Its bottom bay; a straight stair, ramp, L or U also takes the next bay in `dir` (a 1 × 2 bay socket), a spiral or ladder only this one. */
  bay: BayKey,
  /** The way it climbs. */
  dir: _enum(["N", "E", "S", "W"]),
  /** Storeys it climbs (one flight each). */
  storeys: number().int().min(1).max(8).default(1)
});
const POST_LOOKS = ["square", "round", "quoin", "timber", "pillar"];
const BuildingStorey = object({
  /** Its level, from the placement's level. */
  z: number().int().min(-8).max(8),
  bays: array(BayKey).max(1024),
  edges: record(BayEdgeKey, BuildingEdge).optional(),
  stairs: array(BuildingStair).max(32).optional(),
  /**
   * (Format v62, free building: docs/STRUCTURE_DESIGNER.md section 16) bays with no floor slab: a wall, an opening or a
   * ceiling standing on open ground, or a room's floor taken out with its walls and ceiling kept.
   */
  noFloor: array(BayKey).max(1024).optional(),
  /** (Format v62) bays with a ceiling put there by hand (the Ceiling or Roof part), where the derived rule gives none. */
  ceiling: array(BayKey).max(1024).optional(),
  /** (Format v62) bays whose derived ceiling (a room's, or the roof over it) is taken out. */
  noCeiling: array(BayKey).max(1024).optional(),
  /**
   * (Format v63, posts: docs/STRUCTURE_DESIGNER.md section 18) posts by bay corner ("bx,by": the south-west corner of
   * bay bx,by): where walls meet a post comes by itself in the building's look; a look here changes that one post,
   * `none` takes it off; on a corner where no walls meet, a look stands a post there (the Post part).
   */
  posts: record(BayKey, _enum(["none", ...POST_LOOKS])).optional()
});
const ROOF_KINDS = ["flat", "none", "gable", "hip", "lean_to", "cone"];
const ADAPT_RULES = ["ceilings", "supports", "rails"];
const BuildingData = object({
  /** Phase 3's style id; phase 1 themes a building as any set piece (the map's theme, a placement's look). */
  style: string().regex(/^[a-z0-9_]{2,40}$/).optional(),
  roof: _enum(ROOF_KINDS).default("flat"),
  /** (Format v63) the look of the posts that come by themselves where walls meet (absent: from the style, else square); `none`: no posts but the ones put there by hand. */
  posts: _enum(["none", ...POST_LOOKS]).optional(),
  storeys: array(BuildingStorey).min(1).max(16),
  /**
   * (Format v65, MapMaker 2b: docs/MAPMAKER_SHELL.md "Adapting") adapting rules turned off for this building: `ceilings`
   * (rooms get a ceiling only where one is put by hand), `supports` (no posts under a storey standing in the air),
   * `rails` (no rails round a stairwell). Absent: every rule on. The corner posts' switch is `posts: "none"`.
   */
  off: array(_enum(ADAPT_RULES)).max(8).optional(),
  /** A derived part frozen by hand (phase 2). */
  pins: record(string().max(64), unknown()).optional(),
  /**
   * (Format v61; docs/STRUCTURE_DESIGNER.md section 7) props and lights that belong to the structure: every copy has
   * them. As set-piece parts carry them (no id), `position` in the parts' frame (metres from the anchor cell's centre,
   * y from the datum). Derivation appends them to the parts, so a reader that knows only parts plays them.
   */
  things: array(union([PropEntity.omit({ id: true }), LightEntity.omit({ id: true })])).max(256).optional(),
  /** (Format v61) how many times the structure was saved (Structure Designer, question 4). */
  rev: number().int().min(0).max(1e5).optional(),
  /** (Format v61) the thumbnail's camera angle (radians): yaw and pitch only; no image is stored. */
  thumb: object({ yaw: number().min(-Math.PI * 2).max(Math.PI * 2), pitch: number().min(-Math.PI / 2).max(Math.PI / 2) }).optional()
});
const SetPieceDefinition = object({
  id: SetPieceDefId,
  displayName: string().min(1).max(60),
  family: string().regex(/^[a-z0-9_]{1,32}$/),
  /** Palette group in MapMaker's Set pieces tab. */
  category: string().min(1).max(40),
  blurb: string().max(240).optional(),
  /** The role packs it suits (content/setpieces/roles.json): MapMaker offers it with these. */
  packs: array(string().regex(/^[a-z0-9_]{2,32}$/)).max(32).default([]),
  /** What it claims on the grid: these cells (dx, dy) on every level from levels[0] to levels[1] (dz). */
  footprint: object({
    cells: array(tuple([number().int().min(-32).max(32), number().int().min(-32).max(32)])).min(1).max(256),
    levels: tuple([number().int().min(-8).max(8), number().int().min(-8).max(8)])
  }),
  /** `free`: it can be placed mirrored (east and west swapped); `none`: it can't (an asymmetric tile in it has no mirrored twin). */
  mirror: _enum(["free", "none"]).default("free"),
  /** Its own value for a role no pack gives (else the theme's). */
  roles: SetPieceRoleValues.optional(),
  ports: array(SetPiecePort).max(256).default([]),
  parts: array(SetPiecePart).min(1).max(1024),
  markers: array(SetPieceMarker).max(64).optional(),
  /** Choices a placement makes (format v42; parts name them in `when`). */
  options: array(SetPieceOption).max(8).optional(),
  /** (Format v60) a building made of parts: the choices its footprint, ports and parts are derived from (BuildingData). */
  building: BuildingData.optional()
});
const SetPieceId = string().regex(/^[A-Za-z0-9_-]{4,48}$/, "set piece IDs must be 4-48 chars of [A-Za-z0-9_-]");
const SetPiecePlacement = object({
  id: SetPieceId,
  piece: SetPieceDefId,
  x: number().int().min(-MAX_TILE_CELL).max(MAX_TILE_CELL),
  y: number().int().min(-MAX_TILE_CELL).max(MAX_TILE_CELL),
  z: number().int().min(-MAX_TILE_LEVEL).max(MAX_TILE_LEVEL),
  rotation: Rotation.default(0),
  /** East and west swapped (in the piece's own frame, before the turn), in place over the same footprint. */
  mirror: boolean().default(false),
  /**
   * (Format v60) a half-cell offset in bays, east and north on the map (after the turn), so a building sits on any 4 m
   * bay: its parts move 4 m per bay; its footprint claims every cell they reach. Absent: [0, 0].
   */
  bay: tuple([number().int().min(0).max(1), number().int().min(0).max(1)]).optional(),
  /**
   * (Format v61; docs/STRUCTURE_DESIGNER.md section 7) metres over level `z` its datum (ground level) stands: the datum
   * is z × 4 + lift, written to 0.05 m. Expansion raises every part but tiles (which stand on whole levels) by it.
   * Absent: 0.
   */
  lift: number().min(0).max(3.95).optional(),
  /** (Format v61) MapMaker's placing choice, for re-seating when the terrain changes; play reads only `z` and `lift`. */
  seat: union([object({ mode: literal("snap"), at: _enum(["average", "lowest"]) }), object({ mode: literal("free") })]).optional(),
  /**
   * (Format v61) how the ground meets it, worked out when the map loads (map/structureGround.ts), never stored in the
   * terrain: `fit` a pad eased into the hill, `cut` only lowered under it, `none` (absent) the terrain left as made.
   */
  ground: _enum(["fit", "cut", "none"]).optional(),
  /** The role pack that themes it (content/setpieces/roles.json); absent: the one for the map's theme, if any. */
  pack: string().regex(/^[a-z0-9_]{2,32}$/).optional(),
  /**
   * (Format v44) the material family its tunnel parts are drawn in (the tunnel kit: `brick`, `mine`…), as a placed
   * tile's `family`: the same shapes and collision, the family's materials and trim. Absent: each part's own. Parts
   * that don't come in it are left as they are.
   */
  family: string().regex(/^[a-z][a-z0-9_]*$/).max(32).optional(),
  /** (Format v54) every wall of its tile parts breakable (BreakWalls without `sides`), as a placed tile's `breakWalls`. */
  breakWalls: BreakWalls.omit({ sides: true }).optional(),
  /**
   * Small per-placement tweaks: a role's value, parts left out (by index), and (format v41) paint on single parts by
   * index: a tile part's surfaces (`{ "walls": … }`) or a block part's material (`{ "material": …, "tint": … }`). Paint
   * wins over the role and the look (MapMaker's Structure paint, "This surface only"). And (format v42) the piece's
   * options it sets (`{ "doors": "slim" }`).
   */
  overrides: object({
    roles: SetPieceRoleValues.optional(),
    hide: array(number().int().min(0).max(1023)).max(1024).optional(),
    paint: record(string().regex(/^(0|[1-9]\d{0,3})$/, 'part indices: "0" to "1023"'), union([SurfaceStyle, TileSurfaces])).optional(),
    /** (Format v42) the piece's options this placement sets (its `options`; one left out is its first choice). */
    options: record(SetPieceOptionName, SetPieceOptionValue).optional()
  }).optional()
});
const MapGroup = object({
  id: StableId,
  /** What MapMaker calls it ("West base"); absent: "Group". */
  name: string().min(1).max(40).optional(),
  members: array(StableId).min(2).max(2048)
});
const EditorNote = object({
  id: StableId,
  position: Vec3Tuple,
  text: string().min(1).max(500)
});
const BOT_HINT_KINDS = ["choke", "sniper", "camp", "staging", "jump"];
const BotHint = object({
  id: StableId,
  kind: _enum(BOT_HINT_KINDS),
  position: Vec3Tuple,
  yaw: number().finite().optional(),
  radius: number().finite().min(0.5).max(40),
  team: string().regex(/^[a-z0-9_.]{2,64}$/).optional(),
  /** A jump's landing (jump links only). */
  to: Vec3Tuple.optional()
}).refine((h) => h.kind === "jump" === (h.to !== void 0), { message: "a jump link has a `to`, and only a jump link does", path: ["to"] });
const MapDocument = object({
  format: literal(MAP_FORMAT),
  formatVersion: literal(MAP_FORMAT_VERSION),
  metadata: MapMetadata,
  classicStructure: ClassicStructure,
  entities: array(MapEntity).max(MAP_MAX_ENTITIES),
  /** NPC factions. Empty means the default enemy faction ("Syndicate"). */
  factions: array(Faction).max(16).default([]),
  /** Scenario logic: variables, timers, objectives and WHEN -> IF -> DO rules. */
  logic: ScenarioLogic.default({ variables: [], timers: [], objectives: [], rules: [] }),
  /** Outdoor terrain (grass, dirt, stone… with hills and cliffs), or none. */
  terrain: Terrain.nullable().default(null),
  /** Walls round the play area, or none. */
  bounds: MapBounds.nullable().default(null),
  /** Paths: roads, streets and trails, the race track and AI routes (PATH_USES). Absent: none. */
  paths: array(MapPath).max(64).optional(),
  /** What surrounds the play area, or none (the theme's backdrop). */
  backdrop: BackdropSchema.nullable().default(null),
  /** Gravity and fall damage for this map, or none (normal gravity, no fall damage). Matches can override both. */
  physics: MapPhysics.nullable().default(null),
  /** Blood colour and amount, or none (dark red, light). */
  blood: BloodSettings.nullable().default(null),
  /** Glass panes: when shattered panes come back (absent: next round). */
  glass: GlassSettings.optional(),
  /** Recommended teams for team modes, or none (two even teams). */
  teamSetup: TeamSetup.nullable().default(null),
  /** The map's own bots (MapBotSet), or none (random bots). Absent from older maps: they load unchanged. */
  bots: MapBotSet.optional(),
  /**
   * Which looks the map's random bots wear, and so their names (content/botNames.ts): character groups and/or
   * name themes, e.g. ["soldiers"] for a D-Day map. Absent or empty: every look. The host can change it (Match
   * setup, the pause menu, server rules). Absent from older maps: they load unchanged (no migration needed).
   * Unknown ids are left out when a match starts (validBotCast) and flagged by validateMap.
   */
  botCast: array(string().min(1).max(24)).max(8).optional(),
  /**
   * The map's default weapon set (v28; sim/weaponSets.ts, content/weapon-sets.json: military, scifi, medieval, chaos,
   * mixed), set in MapMaker's Map properties: what a match here spawns with and its pickups hold, unless the host picks
   * another. Absent: Standard (the mode's own loadout, pickups as placed). An id this build has no set for plays
   * Standard and is flagged by validateMap.
   */
  weaponSet: string().regex(/^[a-z][a-z0-9_]{1,23}$/, 'weapon set ids look like "military"').optional(),
  /**
   * The map's combat rules (v56; sim/combatRules.ts, GUNPLAY G5), set in MapMaker's Map settings: headshots, ammo,
   * reloads, bullets through walls, damage and health scales, each one a default the host may change in Match Setup.
   * Absent (or a knob absent): the standard.
   */
  combatRules: object({
    headshots: _enum(HEADSHOT_RULES).optional(),
    ammo: _enum(AMMO_RULES).optional(),
    reloads: boolean().optional(),
    wallPenetration: boolean().optional(),
    damageScale: union([literal(0.5), literal(1), literal(1.5), literal(2)]).optional(),
    healthScale: union([literal(0.5), literal(1), literal(1.5), literal(2)]).optional()
  }).optional(),
  /**
   * Its ambience bed (v57; map/ambience.ts, sound pass 2): a quiet looped bed of the place, or "none". Absent: by its
   * theme, sky and scenery (ambienceFor). Set in MapMaker's Map settings.
   */
  ambience: _enum([...AMBIENCE_IDS, "none"]).optional(),
  /**
   * Its indoor bed (v59; map/ambience.ts): under a roof the outdoor bed fades down and this one fades in, or "none".
   * Absent: none (the outdoor bed a third lower under a roof). Set in MapMaker's Map settings (Ambience → Indoors).
   */
  indoorAmbience: _enum([...INDOOR_AMBIENCE_IDS, "none"]).optional(),
  /** Content packs this map needs, beyond the always-present core pack. */
  dependencies: array(object({ pack: ContentId, version: string().max(32) })).max(MAX_MAP_DEPENDENCIES).default([]),
  /**
   * Set pieces placed as one (v27): each expands into its parts when the map is loaded for play (map/setPieces.ts).
   * The entity and tile caps count these placements, not their parts. Absent: none.
   */
  setPieces: array(SetPiecePlacement).max(1024).optional(),
  /** Set pieces this map defines itself (v27, `local.*`: saved from a selection in MapMaker), so it plays anywhere. Absent: none. */
  setPieceDefs: array(SetPieceDefinition).max(64).optional(),
  /** Looks of the player's own its set pieces use (v47, `my_*`: saved in MapMaker), so it plays anywhere. Absent: none. */
  lookDefs: array(SetPieceLookDef).max(MAX_MAP_LOOK_DEFS).optional(),
  /** MapMaker's groups (v31): things kept together while editing. Absent: none. Play ignores them. */
  groups: array(MapGroup).max(256).optional(),
  /** Notes for the map's makers, pinned on the map (v31): shown in MapMaker, never in play. Absent: none. */
  editorNotes: array(EditorNote).max(256).optional(),
  /** Bot hints (v33): chokepoints, sniper, camp and staging spots and jump links the maker marks for bots. Absent: none. */
  botHints: array(BotHint).max(256).optional(),
  /**
   * The time of day (v34; map/timeOfDay.ts), hours 0-24: the sun's place and light, and the sky blended between the
   * presets (night, dusk, sunrise, the map's own day sky, sunset). Fixed for the match. Absent: the sky's own look.
   */
  timeOfDay: number().min(0).max(24).optional(),
  /**
   * The day cycle (map/dayCycle.ts): a whole day in this many real minutes, the clock starting at `timeOfDay` (or the
   * hour the sky looks like). 0: Off, the time fixed for the match. Absent: the default, 24 minutes (owner,
   * 2026-12-01). The host may play another or none. No format bump: an older build drops it and plays the time fixed.
   */
  dayCycle: union([literal(0), number().int().min(2).max(240)]).optional(),
  /** Weather (v34; map/weather.ts): rain or snow, wind, fog banks. The host may play another. Absent: clear. */
  weather: WeatherSchema.optional()
});
const RESOURCE_BUDGETS = {
  // ---- checked before / while loading
  /** Raw map JSON, checked before parsing wherever a map arrives (3 MiB since 2026-11-22; 2 MiB before). */
  mapBytes: 3 * 1024 * 1024,
  /** Entities in the file and in the map as played (also the schema's cap; 4,096 before map format v48). */
  entities: MAP_MAX_ENTITIES,
  /** Vehicles, mounted guns and airplanes. */
  vehicles: 32,
  /** Destructibles plus blocks that break, crumble, drop or are glass. */
  destructibles: 1024,
  /** Scenario rules (also the schema's cap). */
  triggerRules: 256,
  // ---- enforced while the match runs
  /** NPCs alive at once, map-wide (each encounter also has its own activeCap ≤ 32). */
  activeNpcs: 64,
  /** NPCs spawned per second and per minute, map-wide (encounters and hordes). */
  npcSpawnsPerSecond: 32,
  npcSpawnsPerMinute: 256,
  /** Projectiles in flight (grenades, rockets, arrows…); past it the oldest bot/NPC projectile goes first. */
  activeProjectiles: 512,
  /** Scenario actions run per tick; the rest of a sequence resumes next tick. */
  triggerActionsPerTick: 2e3,
  /** Rule firings per tick; later events wait for the next tick. */
  ruleFiringsPerTick: 256,
  /** How often one rule may fire a second; more are dropped. */
  ruleFiringsPerSecond: 30,
  /** Events waiting for the next tick; more are dropped. */
  deferredEvents: 1024
};
function utf8Length(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 128) n += 1;
    else if (c < 2048) n += 2;
    else if (c >= 55296 && c <= 56319) {
      n += 4;
      i++;
    } else n += 3;
  }
  return n;
}
function breakablePropInBudget(e, everything) {
  if (e.kind !== "prop") return false;
  return everything ? isBreakableProp(e, true) : isEnvModel(e.model) && isBreakableProp(e);
}
function resourceBudgetIssues(map) {
  const out = [];
  const count = (pred) => map.entities.filter(pred).length;
  const vehicles = count((e) => e.kind === "mount" || e.kind === "airplane");
  if (vehicles > RESOURCE_BUDGETS.vehicles) out.push({ severity: "error", code: "budget.vehicles", message: `${vehicles} vehicles and mounted guns: at most ${RESOURCE_BUDGETS.vehicles} per map` });
  const everything = !!map.metadata.destruction;
  const breakables = count((e) => e.kind === "destructible" || e.kind === "block" && (e.behaviour !== "solid" || !!e.glass) || breakablePropInBudget(e, everything));
  if (breakables > RESOURCE_BUDGETS.destructibles) out.push({ severity: "error", code: "budget.destructibles", message: `${breakables} destructibles and breakable blocks: at most ${RESOURCE_BUDGETS.destructibles} per map` });
  const npcCap = map.entities.reduce((n, e) => n + (e.kind === "encounter" ? e.activeCap : 0), 0);
  if (npcCap > RESOURCE_BUDGETS.activeNpcs) {
    out.push({ severity: "warning", code: "budget.npcs", message: `encounters allow ${npcCap} NPCs alive at once; matches keep it to ${RESOURCE_BUDGETS.activeNpcs} map-wide, so some squads will wait` });
  }
  for (const c of logicCycles(map.logic.rules)) {
    const names = c.map((r) => `"${r.name || r.id}"`);
    out.push({
      severity: "warning",
      code: "logic.cycle",
      message: `rules set each other off in a loop (${[...names, names[0]].join(" → ")}): it runs up to the per-tick limit every time; add a condition, a Wait or "once" to break it`,
      targetId: c[0].id
    });
  }
  return out;
}
function eventsOf(a) {
  switch (a.type) {
    case "set_var":
    case "add_var":
      return [{ event: "variable_changed", target: a.target }];
    case "objective":
      return a.state === "complete" ? [{ event: "objective_completed", target: a.target }] : [];
    case "destroy":
    case "disable":
    case "block_drop":
      return [{ event: "destroyed", target: a.target }];
    case "door_open":
      return [{ event: "door_opened", target: a.target }];
    case "door_close":
      return [{ event: "door_closed", target: a.target }];
    case "door_toggle":
      return [
        { event: "door_opened", target: a.target },
        { event: "door_closed", target: a.target }
      ];
    default:
      return [];
  }
}
function logicCycles(rules) {
  const live = rules.filter((r) => r.enabled && !r.once);
  const next = /* @__PURE__ */ new Map();
  for (const a of live) {
    const fired = [];
    for (const act of a.do) {
      if (act.type === "wait" && act.value > 0) break;
      fired.push(...eventsOf(act));
    }
    next.set(
      a.id,
      live.filter((b) => fired.some((f) => f.event === b.when.event && (b.when.target === null || b.when.target === f.target)))
    );
  }
  const index = /* @__PURE__ */ new Map();
  const low = /* @__PURE__ */ new Map();
  const stack = [];
  const onStack = /* @__PURE__ */ new Set();
  const out = [];
  let i = 0;
  const visit = (r) => {
    index.set(r.id, i);
    low.set(r.id, i++);
    stack.push(r);
    onStack.add(r.id);
    for (const n of next.get(r.id) ?? []) {
      if (!index.has(n.id)) {
        visit(n);
        low.set(r.id, Math.min(low.get(r.id), low.get(n.id)));
      } else if (onStack.has(n.id)) low.set(r.id, Math.min(low.get(r.id), index.get(n.id)));
    }
    if (low.get(r.id) !== index.get(r.id)) return;
    const comp = [];
    let x;
    do {
      x = stack.pop();
      onStack.delete(x.id);
      comp.push(x);
    } while (x.id !== r.id);
    if (comp.length > 1 || (next.get(r.id) ?? []).some((n) => n.id === r.id)) out.push(comp.reverse());
  };
  for (const r of live) if (!index.has(r.id)) visit(r);
  return out;
}
const GLASS = {
  /** Pane thickness (m): thin, but thick enough for the character controller. */
  thickness: 0.06,
  /** Breakable glass breaks at the first hit. */
  breakableHealth: 1,
  /** Reinforced glass soaks this much before it is fully cracked (it never breaks). */
  reinforcedHealth: 600,
  /** Share of its damage a round keeps for each breakable pane it shatters on the way (glass slows it a little). */
  passDamage: 0.8,
  /** Default tint (a slight sea-green, like float glass seen edge on). */
  tint: "#bfe3e8"
};
const GLASS_EDGES = new Set(GLASS_EDGE_STYLES);
function windowOpenings(style, height) {
  if (style === "none" || !GLASS_EDGES.has(style)) return [];
  return (EDGE_SHAPES[style]?.openings ?? []).map(([u0, u1, y0, y1]) => [u0, u1, y0, Math.min(y1, height)]);
}
function blockBox(e) {
  const [w, h, d] = e.size;
  return { center: { x: e.position[0], y: e.position[1] + h / 2, z: e.position[2] }, half: { x: w / 2, y: h / 2, z: d / 2 }, yaw: e.yaw };
}
const isGlassBlock = (e) => e.kind === "block" && !!e.glass && e.behaviour === "solid" && !e.field;
function windowPanes(map, catalog = coreCatalog) {
  if (!map.classicStructure.tiles.some((t) => t.glass && Object.keys(t.glass).length)) return [];
  const { cellSize, levelHeight } = map.classicStructure;
  const half = cellSize / 2;
  const v = TILE_DIMENSIONS.wallThickness / 2;
  const { cells } = buildOccupancy(map, catalog);
  const out = [];
  for (const [key, occ] of cells) {
    const glass = occ.placement.glass;
    if (!glass) continue;
    const [gx, gy, gz] = key.split(",").map(Number);
    for (const side of SIDES) {
      const ek = edgeKey(occ.local, localSide(side, occ.placement.rotation));
      const kind = glass[ek];
      if (!kind) continue;
      const style = resolveEdge(cells, gx, gy, gz, side);
      if (!GLASS_EDGES.has(style)) continue;
      const cx = gx * cellSize;
      const cz = gy * cellSize;
      const baseY = gz * levelHeight;
      const sash = edgeTrimBoxes(style, half, levelHeight, false, "only");
      windowOpenings(style, levelHeight).forEach(([u0, u1, y0, y1], n) => {
        const u = (u0 + u1) / 2;
        const hu = (u1 - u0) / 2;
        const hy = (y1 - y0) / 2;
        const t = GLASS.thickness / 2;
        const y = baseY + y0 + hy;
        const center = side === "N" ? { x: cx + u, y, z: cz + half - v } : side === "S" ? { x: cx + u, y, z: cz - half + v } : side === "E" ? { x: cx + half - v, y, z: cz + u } : { x: cx - half + v, y, z: cz + u };
        const halfBox = side === "N" || side === "S" ? { x: hu, y: hy, z: t } : { x: t, y: hy, z: hu };
        const bars = sash.filter((p) => p.u0 >= u0 - 1e-3 && p.u1 <= u1 + 1e-3 && !p.tilt).map((p) => {
          const bu = (p.u0 + p.u1) / 2;
          const bv = (p.v0 + p.v1) / 2;
          const by = baseY + (p.y0 + p.y1) / 2;
          const c = side === "N" ? { x: cx + bu, y: by, z: cz + half - bv } : side === "S" ? { x: cx + bu, y: by, z: cz - half + bv } : side === "E" ? { x: cx + half - bv, y: by, z: cz + bu } : { x: cx - half + bv, y: by, z: cz + bu };
          const hu2 = (p.u1 - p.u0) / 2;
          const hv = (p.v1 - p.v0) / 2;
          const h = side === "N" || side === "S" ? { x: hu2, y: (p.y1 - p.y0) / 2, z: hv } : { x: hv, y: (p.y1 - p.y0) / 2, z: hu2 };
          return { box: { center: c, half: h, yaw: 0 }, tint: p.surface?.tint ?? null };
        });
        out.push({ id: `${occ.placement.id}:${ek}${n ? `:${n}` : ""}`, box: { center, half: halfBox, yaw: 0 }, kind, ...bars.length ? { bars } : {} });
      });
    }
  }
  return out;
}
function glassBlocks(map) {
  const out = [];
  map.entities.forEach((e, i) => {
    if (isGlassBlock(e)) out.push({ id: e.id, box: blockBox(e), kind: e.glass, entity: i, ...e.tint ? { tint: e.tint } : {} });
  });
  return out;
}
function rayOBox(origin, dir, maxDist, b) {
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  const ox = origin.x - b.center.x;
  const oz = origin.z - b.center.z;
  const lo = slab(0, maxDist, ox * c - oz * s, dir.x * c - dir.z * s, b.half.x);
  if (lo === null) return null;
  const lo2 = slab(lo[0], lo[1], origin.y - b.center.y, dir.y, b.half.y);
  if (lo2 === null) return null;
  const lo3 = slab(lo2[0], lo2[1], ox * s + oz * c, dir.x * s + dir.z * c, b.half.z);
  return lo3 === null ? null : lo3[0];
}
function slab(t0, t1, o, d, h) {
  if (Math.abs(d) < 1e-9) {
    if (o < -h || o > h) return null;
  } else {
    let u = (-h - o) / d;
    let w = (h - o) / d;
    if (u > w) {
      const x = u;
      u = w;
      w = x;
    }
    if (u > t0) t0 = u;
    if (w < t1) t1 = w;
    if (t0 > t1) return null;
  }
  span[0] = t0;
  span[1] = t1;
  return span;
}
const span = [0, 0];
const glassCracks = (healthPct) => Math.max(0, Math.min(1, 1 - healthPct / 100));
const paneCache = /* @__PURE__ */ new WeakMap();
function cachedWindowPanes(map) {
  let panes = paneCache.get(map);
  if (!panes) paneCache.set(map, panes = windowPanes(map));
  return panes;
}
function glassAt(map, i) {
  if (i >= map.entities.length) return cachedWindowPanes(map)[i - map.entities.length] ?? null;
  const e = map.entities[i];
  return e && isGlassBlock(e) ? { id: e.id, box: blockBox(e), kind: e.glass, entity: i, ...e.tint ? { tint: e.tint } : {} } : null;
}
function environmentPlacements(map, breakable = false) {
  const carried = new Set(map.entities.flatMap((e) => e.kind === "mover" ? e.props ?? [] : []));
  const out = [];
  for (const e of map.entities) {
    if (e.kind !== "prop" || !isEnvModel(e.model) || !e.solid || carried.has(e.id) || isBreakableProp(e) !== breakable) continue;
    const species = getEnvSpecies(e.model);
    if (species) out.push({ e, species });
  }
  return out;
}
function environmentShapes(map, breakable = false) {
  return environmentPlacements(map, breakable).flatMap(({ e, species }) => placementShapes(e, species));
}
function placementShapes(e, species) {
  const v = envVariant(species, e.variant);
  const [px, py, pz] = e.position;
  const s = e.scale;
  const at = (x, y, z) => {
    const [rx, rz] = yawXZ(x * s, z * s, e.yaw);
    return [px + rx, py + y * s, pz + rz];
  };
  return v.shapes.map((sh) => placeShape(sh, at, s, e.id, species.nav !== "none"));
}
function placeShape(sh, at, s, sourceId, navOk) {
  const base = { sourceId, blocks: sh.blocks, surface: sh.surface, nav: navOk && sh.blocks === "all" };
  switch (sh.kind) {
    case "capsule":
      return { ...base, kind: "capsule", a: at(...sh.a), b: at(...sh.b), r: sh.r * s };
    case "hull":
      return { ...base, kind: "hull", points: sh.points.flatMap((p) => at(...p)) };
    case "box": {
      const pts = [];
      const cx = (sh.min[0] + sh.max[0]) / 2;
      const cz = (sh.min[2] + sh.max[2]) / 2;
      for (const x of [sh.min[0], sh.max[0]])
        for (const y of [sh.min[1], sh.max[1]])
          for (const z of [sh.min[2], sh.max[2]]) {
            const [rx, rz] = yawXZ(x - cx, z - cz, sh.yaw ?? 0);
            pts.push(...at(cx + rx, y, cz + rz));
          }
      return { ...base, kind: "hull", points: pts };
    }
    case "mesh": {
      const positions = [];
      for (let i = 0; i < sh.positions.length; i += 3) positions.push(...at(sh.positions[i], sh.positions[i + 1], sh.positions[i + 2]));
      return { ...base, kind: "mesh", positions, indices: [...sh.indices] };
    }
  }
}
function hull2(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
function environmentNavTriangles(shapes) {
  const P = [];
  const I = [];
  for (const sh of shapes) {
    if (!sh.nav) continue;
    if (sh.kind === "mesh") {
      const o2 = P.length / 3;
      P.push(...sh.positions);
      for (const i of sh.indices) I.push(i + o2);
      continue;
    }
    let foot;
    let y0;
    let y1;
    if (sh.kind === "capsule") {
      foot = [];
      for (const c of [sh.a, sh.b]) for (let k = 0; k < 8; k++) foot.push([c[0] + Math.cos(k * Math.PI / 4) * sh.r, c[2] + Math.sin(k * Math.PI / 4) * sh.r]);
      y0 = Math.min(sh.a[1], sh.b[1]) - sh.r;
      y1 = Math.max(sh.a[1], sh.b[1]) + sh.r;
    } else {
      foot = [];
      y0 = Infinity;
      y1 = -Infinity;
      for (let i = 0; i < sh.points.length; i += 3) {
        foot.push([sh.points[i], sh.points[i + 2]]);
        y0 = Math.min(y0, sh.points[i + 1]);
        y1 = Math.max(y1, sh.points[i + 1]);
      }
    }
    const ring = hull2(foot);
    const o = P.length / 3;
    for (const [x, z] of ring) P.push(x, y0, z, x, y1, z);
    const n = ring.length;
    for (let k = 0; k < n; k++) {
      const a = o + k * 2;
      const b = o + (k + 1) % n * 2;
      I.push(a, b, b + 1, a, b + 1, a + 1);
    }
    for (let k = 1; k + 1 < n; k++) I.push(o + 1, o + (k + 1) * 2 + 1, o + k * 2 + 1);
  }
  return P.length ? { positions: new Float32Array(P), indices: new Uint32Array(I) } : null;
}
function joinTriangles(...parts) {
  const list = parts.filter((p) => !!p);
  if (list.length <= 1) return list[0] ?? null;
  const positions = new Float32Array(list.reduce((n, p) => n + p.positions.length, 0));
  const indices = new Uint32Array(list.reduce((n, p) => n + p.indices.length, 0));
  let po = 0;
  let io = 0;
  for (const p of list) {
    positions.set(p.positions, po);
    for (let i = 0; i < p.indices.length; i++) indices[io + i] = p.indices[i] + po / 3;
    po += p.positions.length;
    io += p.indices.length;
  }
  return { positions, indices };
}
const HOLE_TOP = 2.75;
const LINTEL_MIN = 0.45;
const STUB = [0.45, 0.95];
const boxObox = (b) => ({
  center: { x: (b.min[0] + b.max[0]) / 2, y: (b.min[1] + b.max[1]) / 2, z: (b.min[2] + b.max[2]) / 2 },
  half: { x: (b.max[0] - b.min[0]) / 2, y: (b.max[1] - b.min[1]) / 2, z: (b.max[2] - b.min[2]) / 2 },
  yaw: b.yaw ?? 0
});
function wallSections(map, geometry, decor) {
  if (!map.classicStructure.tiles.some((t) => t.breakWalls)) return [];
  const { sections: edges } = breakWallEdges(map, buildOccupancy(map).cells);
  if (!edges.length) return [];
  const boxes = edges.map(() => []);
  const trim = edges.map(() => []);
  for (const b of geometry ?? buildMapGeometry(map)) if (b.breakWall !== void 0) boxes[b.breakWall]?.push(b);
  for (const b of buildMapDecor(map)) if (b.breakWall !== void 0) trim[b.breakWall]?.push(b);
  const panes = cachedWindowPanes(map);
  const base = map.entities.length;
  const { cellSize } = map.classicStructure;
  return edges.map((edge, k) => {
    const own = boxes[k];
    const glass = [];
    panes.forEach((p, i) => {
      const id2 = p.id.replace(/:\d+$/, "");
      if (edge.glassIds.includes(id2) || edge.glassIds.includes(p.id)) glass.push(base + i);
    });
    const id = `${edge.sourceId}:wall:${edge.edge}`;
    const { remains, rubble } = own.length ? wallRemains(id, edge.edge, own, cellSize) : { remains: [], rubble: [] };
    return { k, id, edge, boxes: own, trim: trim[k], bounds: own.length ? boundsOf(own) : { center: { x: 0, y: -1e4, z: 0 }, half: { x: 0.01, y: 0.01, z: 0.01 }, yaw: 0 }, remains, rubble, glass };
  });
}
const cache = /* @__PURE__ */ new WeakMap();
function cachedWallSections(map, geometry) {
  let s = cache.get(map);
  if (!s) cache.set(map, s = wallSections(map, geometry));
  return s;
}
const wallSectionIndex = (map, k) => map.entities.length + cachedWindowPanes(map).length + k;
function wallSectionAt(map, i) {
  const k = i - map.entities.length - cachedWindowPanes(map).length;
  if (k < 0) return null;
  return cachedWallSections(map)[k] ?? null;
}
function boundsOf(boxes) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const b of boxes) {
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], b.min[a]);
      max[a] = Math.max(max[a], b.max[a]);
    }
  }
  return boxObox({ min, max });
}
function wallRemains(id, edge, boxes, cellSize) {
  const rnd = seededRandom(`breakwall:${id}`);
  const r = (lo, hi) => lo + (hi - lo) * rnd();
  const [lx, ly] = edge.split(":")[0].split(",").map(Number);
  const alongX = edge.endsWith(":S");
  const A = alongX ? 0 : 2;
  const C = alongX ? 2 : 0;
  const line = (alongX ? ly : lx) * cellSize - cellSize / 2;
  const faces = [boxes.filter((b) => (b.min[C] + b.max[C]) / 2 >= line), boxes.filter((b) => (b.min[C] + b.max[C]) / 2 < line)].filter((f) => f.length);
  const extent = (list, axis) => [Math.min(...list.map((b) => b.min[axis])), Math.max(...list.map((b) => b.max[axis]))];
  const [a0, a1] = extent(boxes, A);
  const [y0] = extent(boxes, 1);
  const s0 = r(STUB[0], STUB[1]);
  const s1 = r(STUB[0], STUB[1]);
  const h0 = Math.min(a0 + s0, (a0 + a1) / 2 - 0.3);
  const h1 = Math.max(a1 - s1, (a0 + a1) / 2 + 0.3);
  const holeTop = y0 + HOLE_TOP + r(-0.15, 0.25);
  const remains = [];
  const rubble = [];
  const kindOf = boxes[0];
  const box = (alo, ahi, ylo, yhi, clo, chi, from) => {
    const min = [0, ylo, 0];
    const max = [0, yhi, 0];
    min[A] = alo;
    max[A] = ahi;
    min[C] = clo;
    max[C] = chi;
    return { min, max, kind: "wall", sourceId: from.sourceId, ...from.surface ? { surface: from.surface } : {}, ...from.paint ? { paint: from.paint } : {} };
  };
  for (const face of faces) {
    const [fa0, fa1] = extent(face, A);
    const [fy0, fy1] = extent(face, 1);
    const [c0, c1] = extent(face, C);
    const from = face[0] ?? kindOf;
    const top = fy1 - holeTop >= LINTEL_MIN ? holeTop : fy1;
    if (h0 > fa0 + 0.02) remains.push(box(fa0, Math.min(h0, fa1), fy0, fy1, c0, c1, from));
    if (h1 < fa1 - 0.02) remains.push(box(Math.max(h1, fa0), fa1, fy0, fy1, c0, c1, from));
    if (top < fy1) remains.push(box(Math.max(h0, fa0), Math.min(h1, fa1), top, fy1, c0, c1, from));
  }
  const teeth = [];
  for (const [end, dir] of [[h0, 1], [h1, -1]]) {
    let y = y0 + r(0.1, 0.5);
    while (y < holeTop - 0.35) {
      const h = r(0.35, 0.9);
      const d = r(0.12, 0.42);
      const y1 = Math.min(y + h, holeTop);
      teeth.push(dir > 0 ? [end, end + d, y, y1] : [end - d, end, y, y1]);
      y = y1 + r(0.15, 0.6);
    }
  }
  const lintel = faces.some((f) => extent(f, 1)[1] - holeTop >= LINTEL_MIN);
  if (lintel) {
    let a = h0 + r(0.1, 0.4);
    while (a < h1 - 0.4) {
      const w = r(0.3, 0.8);
      const d = r(0.12, 0.45);
      teeth.push([a, Math.min(a + w, h1), holeTop - d, holeTop]);
      a += w + r(0.2, 0.7);
    }
  }
  for (const face of faces) {
    const [c0, c1] = extent(face, C);
    const [fy0, fy1] = extent(face, 1);
    const from = face[0] ?? kindOf;
    const inset = (c1 - c0) * 0.15;
    for (const [t0, t1, ty0, ty1] of teeth) {
      if (ty1 > fy1 || ty0 < fy0) continue;
      remains.push(box(t0, t1, ty0, ty1, c0 + inset * rnd(), c1 - inset * rnd(), from));
    }
    const n = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const a = r(h0, h1 - 0.5);
      const w = r(0.25, 0.7);
      const spill = r(0.1, 0.45);
      const h = r(0.1, 0.3);
      rubble.push(box(a, Math.min(a + w, h1), fy0, fy0 + h, c0 - spill, c1 + spill, from));
    }
  }
  return { remains, rubble };
}
const entityPos = (e) => ({ x: e.position[0], y: e.position[1], z: e.position[2] });
function localToWorld(origin, yaw, lx, ly, lz) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: origin.x + lx * c + lz * s, y: origin.y + ly, z: origin.z - lx * s + lz * c };
}
function pointInOBox(b, p, inflate = 0) {
  const dx = p.x - b.center.x;
  const dz = p.z - b.center.z;
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= b.half.x + inflate && Math.abs(lz) <= b.half.z + inflate && Math.abs(p.y - b.center.y) <= b.half.y;
}
function playerInOBox(b, feet) {
  for (const h of [0.2, PLAYER.height / 2, PLAYER.height - 0.2]) {
    if (pointInOBox(b, { x: feet.x, y: feet.y + h, z: feet.z }, PLAYER.radius)) return true;
  }
  return false;
}
function oboxAabb(b) {
  const c = Math.abs(Math.cos(b.yaw));
  const s = Math.abs(Math.sin(b.yaw));
  const hx = b.half.x * c + b.half.z * s;
  const hz = b.half.x * s + b.half.z * c;
  return {
    min: { x: b.center.x - hx, y: b.center.y - b.half.y, z: b.center.z - hz },
    max: { x: b.center.x + hx, y: b.center.y + b.half.y, z: b.center.z + hz }
  };
}
function offGrid(yaw) {
  const q = yaw / (Math.PI / 2);
  return Math.abs(q - Math.round(q)) > 1e-6;
}
function orientedAabb(b) {
  const box = oboxAabb(b);
  return offGrid(b.yaw) ? { ...box, obox: b } : box;
}
function oboxLocal(b, x, z) {
  const dx = x - b.center.x;
  const dz = z - b.center.z;
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}
function bodyInAabb(box, pos, radius, height) {
  if (!(pos.y + height > box.min.y && pos.y < box.max.y)) return false;
  const o = box.obox;
  if (!o) return pos.x + radius > box.min.x && pos.x - radius < box.max.x && pos.z + radius > box.min.z && pos.z - radius < box.max.z;
  const [lx, lz] = oboxLocal(o, pos.x, pos.z);
  return Math.abs(lx) < o.half.x + radius && Math.abs(lz) < o.half.z + radius;
}
function segmentHitsAabb(a, b, box, pad = 0) {
  if (box.obox) {
    const o = box.obox;
    const [ax, az] = oboxLocal(o, a.x, a.z);
    const [bx, bz] = oboxLocal(o, b.x, b.z);
    const local = { min: { x: -o.half.x, y: o.center.y - o.half.y, z: -o.half.z }, max: { x: o.half.x, y: o.center.y + o.half.y, z: o.half.z } };
    return segmentHitsAabb({ x: ax, y: a.y, z: az }, { x: bx, y: b.y, z: bz }, local, pad);
  }
  let t0 = 0;
  let t1 = 1;
  for (const k of ["x", "y", "z"]) {
    const p = k === "y" ? 0 : pad;
    const d = b[k] - a[k];
    const lo = box.min[k] - p;
    const hi = box.max[k] + p;
    if (Math.abs(d) < 1e-9) {
      if (a[k] < lo || a[k] > hi) return false;
      continue;
    }
    let u = (lo - a[k]) / d;
    let v = (hi - a[k]) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, v);
    if (t0 > t1) return false;
  }
  return true;
}
const DOOR = {
  width: 3,
  height: 3,
  thickness: 0.2,
  /** Seconds to fully open or close. */
  travelSeconds: 0.6,
  /** Auto doors open when a player is this close to the doorway centre. */
  autoRadius: 3,
  /** Auto doors close this long after the last player left. */
  autoCloseSeconds: 1.5
};
const ARCHED_DOOR_HEIGHT = 3.6;
const doorHeight = (e) => e.style === "arched" ? ARCHED_DOOR_HEIGHT : DOOR.height;
function doorLeaves(e, open) {
  const o = entityPos(e);
  const w = DOOR.width / 4;
  const h = doorHeight(e);
  const half = { x: w, y: h / 2, z: DOOR.thickness / 2 };
  const shift = open * (DOOR.width / 2);
  return [
    { center: localToWorld(o, e.yaw, -w - shift, h / 2, 0), half, yaw: e.yaw },
    { center: localToWorld(o, e.yaw, w + shift, h / 2, 0), half, yaw: e.yaw }
  ];
}
function doorway(e) {
  const h = doorHeight(e);
  return { center: localToWorld(entityPos(e), e.yaw, 0, h / 2, 0), half: { x: DOOR.width / 2, y: h / 2, z: 0.6 }, yaw: e.yaw };
}
const BUTTON = {
  /** Height of the button face above the entity position. */
  height: 1.2,
  /** Players must be this close (eye to button) and roughly facing it to press. */
  reach: 2.2,
  facingCos: 0.6
};
const DOOR_USE_REACH = 2.6;
const DESTRUCTIBLE_SPECS = {
  crate: { label: "Crate", half: { x: 0.6, y: 0.6, z: 0.6 }, health: 60 },
  barrel: { label: "Explosive barrel", half: { x: 0.45, y: 0.65, z: 0.45 }, health: 30, blast: { radius: 4.5, damage: 90, edge: 15 } },
  wall: { label: "Breakable wall", half: { x: 1.5, y: 1.5, z: 0.25 }, health: 250, blocksPaths: true },
  glass: { label: "Window pane", half: { x: 1.3, y: 0.7, z: 0.04 }, health: 1, lift: 1 },
  boards: { label: "Board barricade", half: { x: 1.5, y: 1.5, z: 0.1 }, health: 70, blocksPaths: true },
  gas: { label: "Gas cylinder", half: { x: 0.3, y: 0.65, z: 0.3 }, health: 15, blast: { radius: 5, damage: 110, edge: 20 } },
  generator: { label: "Generator", half: { x: 1, y: 0.9, z: 0.7 }, health: 400, blast: { radius: 4, damage: 80, edge: 10 } }
};
const yawRot = (yaw) => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
const PHYSICAL_MODELS = /* @__PURE__ */ new Set(["barrel", "gas"]);
function isPhysicalBarrel(e) {
  return e.kind === "destructible" && PHYSICAL_MODELS.has(e.model) && e.physical !== false;
}
function destructibleBox(e) {
  const spec = DESTRUCTIBLE_SPECS[e.model];
  return { center: localToWorld(entityPos(e), e.yaw, 0, (spec.lift ?? 0) + spec.half.y, 0), half: spec.half, yaw: e.yaw };
}
const TARGET_PARTS = {
  silhouette: [
    { zone: 1, center: { x: 0, y: 1.72, z: 0 }, half: { x: 0.13, y: 0.16, z: 0.03 } },
    { zone: 0, center: { x: 0, y: 1.2, z: 0 }, half: { x: 0.27, y: 0.36, z: 0.03 } },
    { zone: 2, center: { x: 0, y: 0.5, z: 0 }, half: { x: 0.2, y: 0.34, z: 0.03 } }
  ],
  plate: [{ zone: 0, center: { x: 0, y: 1.35, z: 0 }, half: { x: 0.25, y: 0.25, z: 0.03 } }]
};
function targetBoxes(e) {
  const parts = TARGET_PARTS[e.style];
  const at = entityPos(e);
  const boxes = parts.map((p) => ({ center: localToWorld(at, e.yaw, p.center.x, p.center.y, p.center.z), half: p.half, yaw: e.yaw }));
  const top = Math.max(...parts.map((p) => p.center.y + p.half.y));
  const bottom = Math.min(...parts.map((p) => p.center.y - p.half.y));
  const w = Math.max(...parts.map((p) => p.half.x));
  return { box: { center: localToWorld(at, e.yaw, 0, (top + bottom) / 2, 0), half: { x: w, y: (top - bottom) / 2, z: 0.03 }, yaw: e.yaw }, parts: boxes };
}
function targetZoneAt(e, at) {
  const parts = TARGET_PARTS[e.style];
  const y = at.y - e.position[1];
  let best = parts[0];
  let gap = Infinity;
  for (const p of parts) {
    const d = Math.max(0, Math.abs(y - p.center.y) - p.half.y);
    if (d < gap) [best, gap] = [p, d];
  }
  return best.zone;
}
function wallBreakable(s) {
  return { box: s.bounds, parts: s.boxes.map(boxObox), health: s.edge.health, explosiveOnly: !s.edge.shots, blocksPaths: false, wall: { glass: s.glass } };
}
function glassBreakable(p) {
  return { box: p.box, health: p.kind === "reinforced" ? GLASS.reinforcedHealth : GLASS.breakableHealth, explosiveOnly: false, blocksPaths: true, glass: p.kind };
}
const windowPaneIndex = (map, k) => map.entities.length + k;
function blockOBox(e) {
  const [w, h, d] = e.size;
  return { center: { x: e.position[0], y: e.position[1] + h / 2, z: e.position[2] }, half: { x: w / 2, y: h / 2, z: d / 2 }, yaw: e.yaw, ...e.pitch || e.roll ? { rot: boxQuat(e.yaw, e.pitch, e.roll) } : {} };
}
const CLASS_HEALTH = { glass: 10, foliage: 30, drywall: 60, thin_wood: 60, wood: 120, heavy_wood: 250, thin_metal: 150, soil: 300, brick: 400, metal: 500, stone: 700, concrete: 700, armor: 2e3 };
function propHealth(model, collision, scale) {
  const volume = collision[0] * collision[1] * collision[2] * scale ** 3;
  const size = Math.min(8, Math.max(0.25, volume)) ** (2 / 3);
  return Math.max(5, Math.round((CLASS_HEALTH[propMaterial(model)] ?? 200) * size / 5) * 5);
}
const CLASS_DEBRIS = { glass: "#bfe6f5", foliage: "#4f6b3a", drywall: "#cfc9bd", thin_wood: "#8a5d33", wood: "#8a5a32", heavy_wood: "#6e4a2a", thin_metal: "#7d8388", soil: "#6b5a44", brick: "#9a5a44", metal: "#5a6066", stone: "#8d8c86", concrete: "#9a9892", armor: "#4a4f54" };
function propBreakLook(model, debris) {
  const c = propMaterial(model);
  const sound = c === "glass" ? "break.glass" : c === "brick" || c === "stone" || c === "concrete" || c === "soil" ? "break.wall" : "break.crate";
  return { debris: debris ?? CLASS_DEBRIS[c] ?? "#8a5a32", sound };
}
function breakableOf(e, dynamic, everything = false) {
  if (isGlassBlock(e)) return glassBreakable({ box: blockOBox(e), kind: e.glass });
  if (e.kind === "block" && e.behaviour === "solid" && dynamic?.has(e.id)) {
    return { box: blockOBox(e), health: 1, explosiveOnly: false, blocksPaths: false, shootable: false };
  }
  if (e.kind === "target") {
    const { box, parts } = targetBoxes(e);
    return { box, parts, health: 1, explosiveOnly: false, blocksPaths: false, target: e };
  }
  if (e.kind === "destructible") {
    const spec = DESTRUCTIBLE_SPECS[e.model];
    return { box: destructibleBox(e), health: e.health ?? spec.health, explosiveOnly: e.explosiveOnly, ...spec.blast ? { blast: spec.blast } : {}, blocksPaths: !!spec.blocksPaths };
  }
  if (e.kind === "block" && e.behaviour !== "solid") {
    return { box: blockOBox(e), health: e.health, explosiveOnly: false, blocksPaths: false, shootable: e.behaviour === "breakable" };
  }
  if (e.kind === "prop" && isEnvModel(e.model)) {
    const half = isBreakableProp(e, everything) ? envHalfSize(e) : null;
    if (!half) return null;
    return {
      box: { center: { x: e.position[0], y: e.position[1] + half[1], z: e.position[2] }, half: { x: half[0], y: half[1], z: half[2] }, yaw: e.yaw },
      shapes: placementShapes(e, getEnvSpecies(e.model)),
      health: e.health,
      explosiveOnly: false,
      blocksPaths: false
    };
  }
  if (e.kind === "prop" && isBreakableProp(e, everything)) {
    const def = getProp(e.model);
    const [w, h, d] = def.collision.map((v) => v * e.scale / 2);
    return {
      box: { center: { x: e.position[0], y: e.position[1] + h, z: e.position[2] }, half: { x: w, y: h, z: d }, yaw: e.yaw },
      ...def.boxes ? { parts: propParts(e, def.boxes) } : {},
      health: e.health ?? (def.breakable ? def.breakable.health * e.scale : propHealth(e.model, def.collision, e.scale)),
      explosiveOnly: false,
      ...def.breakable?.blast ? { blast: def.breakable.blast } : {},
      blocksPaths: false
    };
  }
  return null;
}
function propParts(e, boxes) {
  const c = Math.cos(e.yaw);
  const s = Math.sin(e.yaw);
  return boxes.map(([x0, y0, z0, x1, y1, z1, own]) => {
    const cx = (x0 + x1) / 2 * e.scale;
    const cz = (z0 + z1) / 2 * e.scale;
    return {
      center: { x: e.position[0] + cx * c + cz * s, y: e.position[1] + (y0 + y1) / 2 * e.scale, z: e.position[2] - cx * s + cz * c },
      half: { x: (x1 - x0) / 2 * e.scale, y: (y1 - y0) / 2 * e.scale, z: (z1 - z0) / 2 * e.scale },
      yaw: e.yaw + (own ?? 0)
    };
  });
}
function zoneBox(e) {
  const [sx, sy, sz] = e.size;
  return { center: { x: e.position[0], y: e.position[1] + sy / 2, z: e.position[2] }, half: { x: sx / 2, y: sy / 2, z: sz / 2 }, yaw: 0 };
}
const TRAP_SPECS = {
  spikes: {
    label: "Spike floor",
    hazard: { center: [0, 0.5, 0], half: [1.5, 0.5, 1.5] },
    damage: 35,
    intervalTicks: TICK_RATE / 2,
    warnTicks: Math.round(TICK_RATE * 0.4),
    defaults: { activation: "cycle", onSeconds: 1.5, offSeconds: 2.5 }
  },
  flames: {
    label: "Flame jet",
    hazard: { center: [0, 1.1, 3], half: [0.8, 1, 2.6] },
    damage: 9,
    intervalTicks: 6,
    warnTicks: Math.round(TICK_RATE * 0.25),
    defaults: { activation: "cycle", onSeconds: 2, offSeconds: 3 }
  },
  crusher: {
    label: "Crusher",
    hazard: { center: [0, 1.6, 0], half: [1.5, 1.6, 1.5] },
    damage: 300,
    intervalTicks: TICK_RATE,
    pulseDelayTicks: 9,
    warnTicks: Math.round(TICK_RATE * 0.3),
    defaults: { activation: "cycle", onSeconds: 1.2, offSeconds: 3 }
  },
  mine: {
    label: "Proximity mine",
    hazard: { center: [0, 0.1, 0], half: [0.3, 0.1, 0.3] },
    trigger: { center: [0, 1, 0], half: [1.4, 1, 1.4] },
    damage: 110,
    intervalTicks: TICK_RATE,
    warnTicks: Math.round(TICK_RATE * 0.35),
    blast: { radius: 4.5, damage: 110, edge: 20 },
    defaults: { activation: "proximity", onSeconds: 0.5, offSeconds: 20 }
  },
  laser: {
    label: "Laser fence",
    hazard: { center: [0, 1.15, 0], half: [1.5, 0.85, 0.1] },
    damage: 25,
    intervalTicks: TICK_RATE / 4,
    warnTicks: 0,
    defaults: { activation: "cycle", onSeconds: 2, offSeconds: 2 }
  },
  shock: {
    label: "Electric Fence",
    // Half-length is the run's own (see trapHazard); posts and wires stand 3.2 m tall.
    hazard: { center: [0, ELECTRIC_FENCE.height / 2, 0], half: [ELECTRIC_FENCE.defaultLength / 2, ELECTRIC_FENCE.height / 2, 0.35] },
    damage: ELECTRIC_FENCE.damage,
    intervalTicks: Math.round(TICK_RATE * ELECTRIC_FENCE.interval),
    warnTicks: 0,
    knockback: ELECTRIC_FENCE.knockback,
    defaults: { activation: "always", onSeconds: 2, offSeconds: 2 }
  }
};
const region = (e, r) => ({
  center: localToWorld(entityPos(e), e.yaw, r.center[0], r.center[1], r.center[2]),
  half: { x: r.half[0], y: r.half[1], z: r.half[2] },
  yaw: e.yaw
});
const trapHazard = (e) => {
  const h = TRAP_SPECS[e.trap].hazard;
  if (e.trap === "shock") return region(e, { center: h.center, half: [(e.length ?? ELECTRIC_FENCE.defaultLength) / 2 + 0.1, h.half[1], h.half[2]] });
  return region(e, h);
};
const trapTrigger = (e) => TRAP_SPECS[e.trap].trigger ? region(e, TRAP_SPECS[e.trap].trigger) : trapHazard(e);
const trapDamage = (e) => e.damage ?? TRAP_SPECS[e.trap].damage;
class ScenarioBodies {
  constructor(physics, map) {
    this.physics = physics;
    this.map = map;
    const dynamic = dynamicBlockIds(map);
    map.entities.forEach((e, i) => {
      if (e.kind === "door") {
        const [a, b] = doorLeaves(e, 0);
        const leaves = [physics.createBox(a.center, a.half, a.yaw), physics.createBox(b.center, b.half, b.yaw)];
        this.doors.set(i, leaves);
        this.doorOpen.set(i, 0);
        for (const c of leaves) this.byHandle.set(c.handle, i);
        this.setDoorOpen(i, e.startOpen ? 1 : 0);
      } else {
        const b = breakableOf(e, dynamic, !!map.metadata.destruction);
        if (!b) return;
        const hulls = b.shapes?.map((sh) => physics.createShape(sh)).filter((c) => !!c);
        const loose = isPhysicalBarrel(e) ? [physics.createLooseCylinder(b.box.center, b.box.half.y, b.box.half.x, yawRot(e.yaw))] : null;
        const cs = loose ?? (hulls?.length ? hulls : (b.parts ?? [b.box]).map((box) => isGlassBlock(e) ? physics.createGlassBox(box.center, box.half, box.yaw, e.glass === "reinforced", box.rot) : physics.createBox(box.center, box.half, box.yaw, box.rot, e.kind === "block" && !!e.field)));
        this.solids.set(i, cs);
        if (e.kind === "prop" && !hulls?.length) (b.parts ?? [b.box]).forEach((box, k) => physics.registerPropCollider(cs[k], e, { center: box.center, half: box.half, yaw: box.yaw ?? 0 }));
        for (const c of cs) {
          this.byHandle.set(c.handle, i);
          if (e.kind === "block" && e.startHidden) physics.setBoxEnabled(c, false);
        }
      }
    });
    windowPanes(map).forEach((p, k) => {
      const c = physics.createGlassBox(p.box.center, p.box.half, p.box.yaw, p.kind === "reinforced");
      const i = windowPaneIndex(map, k);
      this.solids.set(i, [c]);
      this.byHandle.set(c.handle, i);
    });
    cachedWallSections(map).forEach((sec, k) => {
      const i = wallSectionIndex(map, k);
      const make = (b) => {
        const o = boxObox(b);
        const c = physics.createBox(o.center, o.half, o.yaw);
        this.byHandle.set(c.handle, i);
        return c;
      };
      this.solids.set(i, sec.boxes.map(make));
      const rest = sec.remains.map(make);
      for (const c of rest) physics.setBoxEnabled(c, false);
      this.remains.set(i, rest);
    });
    physics.commit();
  }
  physics;
  map;
  doors = /* @__PURE__ */ new Map();
  /** Each scenario body's colliders (one, or a breakable prop's `parts`). */
  solids = /* @__PURE__ */ new Map();
  /** A breakable wall's remains (sim/breakWalls.ts): they collide once it is broken. */
  remains = /* @__PURE__ */ new Map();
  byHandle = /* @__PURE__ */ new Map();
  doorOpen = /* @__PURE__ */ new Map();
  /** Entity index of the scenario body a ray hit, if it was one. */
  entityAt(handle) {
    return this.byHandle.get(handle);
  }
  setDoorOpen(index, open) {
    const leaves = this.doors.get(index);
    const e = this.map.entities[index];
    if (!leaves || e?.kind !== "door" || this.doorOpen.get(index) === open) return;
    this.doorOpen.set(index, open);
    const boxes = doorLeaves(e, open);
    leaves.forEach((c, k) => this.physics.moveBox(c, boxes[k].center));
    for (const c of leaves) this.physics.setBoxEnabled(c, open < 0.999);
  }
  /** Put a physics barrel's cylinder where its body is (`center`: the cylinder's middle). */
  setPose(index, center, rot) {
    const c = this.solids.get(index)?.[0];
    if (c) this.physics.setBoxTransform(c, center, rot);
  }
  /** A scenario body's first collider (a physics barrel's cylinder). */
  colliderOf(index) {
    return this.solids.get(index)?.[0];
  }
  /** Move a carried block (movers). */
  setTransform(index, center, rot) {
    const c = this.solids.get(index)?.[0];
    if (c) this.physics.setBoxTransform(c, center, rot);
  }
  setSolid(index, present) {
    for (const c of this.solids.get(index) ?? []) this.physics.setBoxEnabled(c, present);
    for (const c of this.remains.get(index) ?? []) this.physics.setBoxEnabled(c, !present);
  }
  commit() {
    this.physics.commit();
  }
}
export {
  localToWorld as $,
  wallSectionIndex as A,
  BREAKTHROUGH_MAX_SECTORS as B,
  BUTTON as C,
  DESTRUCTIBLE_SPECS as D,
  EncounterEntity as E,
  entityPos as F,
  GLASS_EDGES as G,
  DOOR_USE_REACH as H,
  breakableOf as I,
  windowPaneIndex as J,
  glassBreakable as K,
  wallBreakable as L,
  MAX_TILE_LEVEL as M,
  pointInOBox as N,
  targetZoneAt as O,
  playerInOBox as P,
  rayOBox as Q,
  RESOURCE_BUDGETS as R,
  SetPieceDefinition as S,
  TRAP_SPECS as T,
  zoneBox as U,
  trapTrigger as V,
  trapHazard as W,
  trapDamage as X,
  oboxAabb as Y,
  bodyInAabb as Z,
  orientedAabb as _,
  MAX_TILE_CELL as a,
  glassBlocks as a0,
  glassCracks as a1,
  TARGET_PARTS as a2,
  doorHeight as a3,
  SET_PIECE_MATERIAL_ROLES as a4,
  SET_PIECE_ROLES as a5,
  ADAPT_RULES as a6,
  MAX_MAP_LOOK_DEFS as a7,
  breakablePropInBudget as a8,
  BotHint as a9,
  DESTRUCTIBLE_MODELS as aA,
  PHYSICAL_MODELS as aB,
  DOOR_STYLES as aC,
  DOOR_STYLE_LABELS as aD,
  propHealth as aE,
  RELATIONS as aF,
  THUMBNAIL_SIZE as aG,
  MAX_THUMBNAIL_CHARS as aH,
  MapThumbnail as aI,
  AMBIENCE_LABELS as aJ,
  INDOOR_AMBIENCE_IDS as aK,
  INDOOR_AMBIENCE_LABELS as aL,
  AMBIENCE_IDS as aM,
  BLOOD_AMOUNTS as aN,
  ROOF_KINDS as aO,
  MapGroup as aa,
  SetPieceLookDef as ab,
  SetPiecePlacement as ac,
  doorwayOf as ad,
  BOT_HINT_KINDS as ae,
  MapPath as af,
  PATH_STYLES as ag,
  RACE_VEHICLES as ah,
  BREAKTHROUGH_OBJECTIVES as ai,
  MOVER_MODES as aj,
  AIR_CRAFTS as ak,
  AIR_CRAFT_LABELS as al,
  AIRDROP_MODES as am,
  LADDER_STYLES as an,
  LADDER_STYLE_LABELS as ao,
  TARGET_STYLES as ap,
  TARGET_STYLE_LABELS as aq,
  FIGURE_POSES as ar,
  FIGURE_POSE_LABELS as as,
  ENCOUNTER_ENTRANCES as at,
  TRAP_KINDS as au,
  TRAP_ACTIVATIONS as av,
  LIQUIDS as aw,
  BLOCK_BEHAVIOURS as ax,
  GLASS_KINDS as ay,
  GLASS_KIND_LABELS as az,
  TilePlacement as b,
  MapEntity as c,
  SetPieceRoleValues as d,
  environmentShapes as e,
  MapDocument as f,
  environmentNavTriangles as g,
  doorway as h,
  DOOR as i,
  joinTriangles as j,
  destructibleBox as k,
  cachedWallSections as l,
  GLASS as m,
  glassAt as n,
  ambienceFor as o,
  indoorAmbienceFor as p,
  wallSectionAt as q,
  resourceBudgetIssues as r,
  segmentHitsAabb as s,
  propBreakLook as t,
  utf8Length as u,
  ScenarioBodies as v,
  windowPanes as w,
  isPhysicalBarrel as x,
  yawRot as y,
  DEFAULT_BLOOD as z
};
