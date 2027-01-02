import { z } from 'zod';
import { AMMO_RULES, HEADSHOT_RULES } from '../sim/combatRules.ts';
import { AMBIENCE_IDS, INDOOR_AMBIENCE_IDS } from './ambience.ts';
import { BREAK_WALL_HEALTH, MAP_FORMAT, MAP_FORMAT_VERSION, MAP_MAX_ENTITIES, NPC_ROLES, SQUAD_ORDERS } from './mapKeys.ts';
import { CEILINGS, CORNERS, EDGE_STYLES, FACADES, FACADE_STONES, FLOOR_INSERTS, ROOM_LAYOUTS } from './tileOptions.ts';
import { MAX_GROUNDS, MAX_TERRAIN_VERTS } from './terrain.ts';
import { BACKDROP_GROUNDS, SCENERY_IDS, SKY_IDS } from './backdrop.ts';
import { BORDER_STYLES } from './border.ts';
import { PLAY_CLOSED_MAX, PLAY_CLOSED_MIN, PLAY_EDGES, PLAY_RING_POINTS, ringProblems } from './playArea.ts';
import { PRECIPITATION } from './weather.ts';
import { MAP_CATEGORY_IDS } from './categories.ts';
import { ScenarioLogic } from './logic.ts';

// The plain constants (format, factions, NPC roles, squad orders): mapKeys.ts, which the menu reads without the schemas.
export * from './mapKeys.ts';
import { MOUNT_MODELS, MOUNT_SKINS, RETIRED_MOUNT_MODELS } from '../sim/mounts.ts';
import { WEAPON_CATEGORIES } from '../sim/weapons.ts';

/**
 * Tile Trigger map document, format version 6 (v2 added per-surface tile styles, v3 pickup
 * entities, v4 scenario entities and logic, v5 factions and NPC encounters, v6 per-side
 * wall styles, trim and props, v7 terrain, v8 map boundary and team setup, v11 flag bases
 * and hills for Capture the Flag and King of the Hill, v18 the race `track`, v19 the transport plane and mount skins, v20 movers, logic-driven
 * lights and blocks, pitched blocks, team-only buttons/doors/zones and tinted liquids, v21 vehicles that ride on water, v22 the map's picture: `metadata.thumbnail`
 * and the camera it was taken from, `metadata.thumbnailCamera`, v23 one path primitive, v24 random weapon pickups:
 * a pickup's `random` category and `keepFixed`, v25 the `zipline` entity, v27 set pieces, v28 the weapon set, v29 Breakthrough's
 * `sector` and `objective` entities and spawn groups: a spawn's `sector` and `side`, v30 the menu card shot's camera,
 * `metadata.cardCamera`, v31 MapMaker's groups and note pins, `groups` and `editorNotes`, v32 a terrain up to 321 vertices a side and the border
 * style `coast`, v33 bot hints, `botHints`, v34 the time of day and weather, `timeOfDay` and `weather`, v37 a placed tile's
 * material `family`: the tunnel kit, v39 race mode's dead track settings dropped, v44 a placed set piece's `family`, v50 the map's categories, v51 one category a map (`metadata.category`,
 * in place of v50's `metadata.categories`), v64 the weather's `clouds`, v78 the match defaults, `matchDefaults`.
 *
 * Maps are data, never code. Every placed item carries a stable string ID and
 * references catalog content by content ID. Domains the spec reserves
 * (advancedStructure, terrain, props, factions, objectives, logic, world,
 * legacyMetadata) are not populated in Phase 0; they will be added through
 * migrations as each system lands.
 */
/** Content packs a map may name in `dependencies`. */
export const MAX_MAP_DEPENDENCIES = 16;

/** Stable entity/tile ID. Generated once, never derived from array position. */
export const StableId = z.string().regex(/^[A-Za-z0-9_-]{4,64}$/, 'IDs must be 4-64 chars of [A-Za-z0-9_-]');
/** Catalog content ID such as `core.room`. */
export const ContentId = z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/, 'content IDs look like "pack.name"');

const Vec3Tuple = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]);

/** Map picture size cap (data URL characters, about 36 KB of image): small enough to ride along in every map transfer. */
export const MAX_THUMBNAIL_CHARS = 48_000;
/** Map pictures set in MapMaker are 16:9 images this size (MapMaker → Set thumbnail). */
export const THUMBNAIL_SIZE = { width: 384, height: 216 } as const;
/** A map picture: a JPEG or WebP data URL captured in-engine, nothing else (no links to outside images). */
export const MapThumbnail = z
  .string()
  .max(MAX_THUMBNAIL_CHARS, 'the map picture is too large')
  .regex(/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/, 'the map picture must be an image captured in MapMaker');
/** Where a map's picture is taken from: the camera position and the point it looks at (world metres). */
export const ThumbnailCamera = z.object({ position: Vec3Tuple, target: Vec3Tuple });
/**
 * The menu card shot's camera (v30; MapMaker → Map properties → Card shot, editor/cardShot.ts): where the camera
 * stands (world metres) and where it looks: yaw (radians, 0 along +Z, as everywhere) and pitch (radians, up
 * positive). The card picture (maps/shots/<id>.jpg) is rendered from it by tools/content/capture-map-shots.mjs.
 */
export const CardCamera = z.object({ position: Vec3Tuple, yaw: z.number().finite(), pitch: z.number().min(-1.55).max(1.55) });
export type CardCamera = z.infer<typeof CardCamera>;

/**
 * A map's published identity (map/identity.ts): stamped on export (later on
 * publish), never edited by hand. Optional: maps made before it load as they
 * were, and get one the first time they are exported.
 */
export const MapRelease = z.object({
  mapId: z.string().regex(/^m_[a-z2-7]{16}$/),
  versionId: z.string().regex(/^v_[a-z2-7]{16}$/),
  revision: z.number().int().min(1).max(1_000_000),
  contentHash: z.string().regex(/^sha256:[0-9a-f]{64}$/),
  /** MAP_FORMAT_VERSION when it was stamped. */
  schemaVersion: z.number().int().min(1).max(10_000),
  releasedAt: z.iso.datetime(),
});
export type MapRelease = z.infer<typeof MapRelease>;

export const MapMetadata = z.object({
  id: StableId,
  name: z.string().min(1).max(80),
  author: z.string().max(80).default(''),
  description: z.string().max(2000).default(''),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  /** Remix lineage; null for original maps. */
  parentId: StableId.nullable().default(null),
  recommendedPlayers: z
    // Up to 96 (v29; 32 before): the most a match holds (48 v 48).
    .object({ min: z.number().int().min(1).max(96), max: z.number().int().min(1).max(96) })
    .default({ min: 2, max: 8 }),
  supportedModes: z.array(ContentId).default(['core.deathmatch']),
  /**
   * Player caps by mode (MapMaker's Map properties, "Players by mode"): the recommended and the most players for a
   * mode on this map. A mode not listed takes the automatic caps worked out from the map's size and spawn points
   * (sim/matchSetup.ts autoPlayerCaps; docs/GAME_MODES.md, "Player caps"). The setup screen shows them, and the map
   * rotation and map changes keep a match within the most.
   */
  playerCaps: z.record(ContentId, z.object({ recommended: z.number().int().min(1).max(128), max: z.number().int().min(1).max(128) })).optional(),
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
  testOnly: z.boolean().optional(),
  /**
   * The map's tier (v35; owner, 2026-11-11), set in MapMaker's Map properties. `experimental`: shown under an
   * "Experimental" heading and left out of Quick Play, playlists and official rotations, and its quality gates
   * (map/qualityGates.ts) only report. Absent or `core`: on the core roster, where every gate must pass. A new map
   * starts experimental.
   */
  tier: z.enum(['core', 'experimental']).optional(),
  /**
   * Destructible environment (v36), set in MapMaker's Map properties: every solid prop can be shot apart, not only the
   * ones the catalogue makes breakable (natural rocks stay; a prop marked `unbreakable` stays). Blocks break by their
   * own `behaviour`; walls, floors, terrain and doors never do. Absent: off.
   */
  destruction: z.boolean().optional(),
  /**
   * The map's category (v51; one pick, map/categories.ts), set in MapMaker's Map properties: Match Setup lists it under
   * that tab only. Custom is never picked (worked out: your own and community maps). Absent: Modern. (v50's
   * `categories` pairs become this pick on the way in: migrate.ts.)
   */
  category: z.enum(MAP_CATEGORY_IDS).optional(),
});

/** A material from the library plus an optional tint, applied to one surface slot. */
export const SurfaceStyle = z.object({
  material: ContentId,
  tint: z
    .string()
    .regex(/^#[0-9a-f]{6}$/, 'tints are lowercase #rrggbb')
    .nullable()
    .default(null),
});

/** Per-slot overrides of the map theme. Absent slots use the theme default. */
export const TileSurfaces = z.object({
  floor: SurfaceStyle.optional(),
  walls: SurfaceStyle.optional(),
  solids: SurfaceStyle.optional(),
  underside: SurfaceStyle.optional(),
  trim: SurfaceStyle.optional(),
  /** The top of a room's roof (absent: as the floor). */
  roof: SurfaceStyle.optional(),
  /** Bars and barred gates (format v41; absent: the theme's metal, else iron). */
  metal: SurfaceStyle.optional(),
});

/** One side of one tile cell, in the tile's own frame: "dx,dy,dz:N". */
export const EdgeKey = z.string().regex(/^-?\d+,-?\d+,-?\d+:[NESW]$/, 'edge keys look like "0,0,0:N"');

/** One cell of a tile, in the tile's own frame: "dx,dy,dz". */
export const LocalCellKey = z.string().regex(/^-?\d+,-?\d+,-?\d+$/, 'cell keys look like "0,0,1"');

/**
 * Real glass in a window (glass panes): `breakable` panes shatter at the
 * first shot or blast (they come back next round, or after the map's glass
 * respawn time); `reinforced` (bulletproof) panes stop shots and only crack.
 * Either kind stops players and lets sight through.
 */
export const GLASS_KINDS = ['breakable', 'reinforced'] as const;
export type GlassKind = (typeof GLASS_KINDS)[number];
export const GLASS_KIND_LABELS: Record<GlassKind, string> = { breakable: 'Breakable', reinforced: 'Reinforced (bulletproof)' };

export const Rotation = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);

/**
 * Breakable walls (format v54; sim/breakWalls.ts): a placed piece's walls a blast (or, with `shots`, gunfire too) can
 * break into a ragged hole, back at the next round. A wall between two pieces is one wall: it breaks if either side
 * is marked. A facade built of boxes breaks with its wall; a wall behind one drawn from models (MODEL_FACADES) and a
 * see-through side (fences, bars) never break.
 */
export const BreakWalls = z.object({
  /** The sides that break (tile-local edge keys, as `edges`; a set piece's, of its own frame); absent: every wall side of the piece. */
  sides: z.array(EdgeKey).max(256).optional(),
  /** Damage it takes before it gives way; absent: BREAK_WALL_HEALTH.default. */
  health: z.number().int().min(BREAK_WALL_HEALTH.min).max(BREAK_WALL_HEALTH.max).optional(),
  /** Gunfire breaks it too; absent: explosives only. */
  shots: z.boolean().optional(),
});
export type BreakWalls = z.infer<typeof BreakWalls>;

/** The build limit (MapMaker draws it): tiles stand within this many cells of the centre, across and along. */
export const MAX_TILE_CELL = 256;
/** ...and this many levels up or down. */
export const MAX_TILE_LEVEL = 16;

/**
 * A Classic Grid tile placement. Grid X/Y run along world X/Z; Z is the floor
 * level. Rotation is in clockwise quarter turns. This is the compatibility
 * foundation, so it stays deliberately close to a classic MapMaker layout.
 */
export const TilePlacement = z.object({
  id: StableId,
  tile: ContentId,
  x: z.number().int().min(-MAX_TILE_CELL).max(MAX_TILE_CELL),
  y: z.number().int().min(-MAX_TILE_CELL).max(MAX_TILE_CELL),
  z: z.number().int().min(-MAX_TILE_LEVEL).max(MAX_TILE_LEVEL),
  rotation: Rotation.default(0),
  surfaces: TileSurfaces.optional(),
  /**
   * The material family the piece is drawn in (format v37; the tunnel kit, content/tiles/tunnels.json: concrete,
   * brick…): the same shape, ports, collision and bore, another family's materials and trim. Absent: the tile's own.
   * A family the tile doesn't come in is ignored (and a validator warning).
   */
  family: z.string().regex(/^[a-z][a-z0-9_]*$/).max(32).optional(),
  /** Per-side wall choices (window, archway, half wall, no wall…); absent sides are `auto`. */
  edges: z.record(EdgeKey, z.enum(EDGE_STYLES)).optional(),
  /** Glass in window edges (window, twin windows, firing slit), per side; absent sides have none. */
  glass: z.record(EdgeKey, z.enum(GLASS_KINDS)).optional(),
  /**
   * Floors added in the piece's own upper storeys (format v26), per tile cell ("dx,dy,dz", its own frame): a full
   * slab at that storey's floor level, like a floor the piece came with. Only storeys a piece leaves without a floor
   * take one (geometry.ts `canAddFloor`); others are ignored.
   */
  upperFloors: z.array(LocalCellKey).max(256).optional(),
  /** Breakable walls (format v54): which of its walls a blast breaks, how tough they are, whether shots do too. */
  breakWalls: BreakWalls.optional(),
  /** Room options on rooms that take them (catalog `configurable`); absent fields leave the tile as designed. */
  options: z
    .object({
      layout: z.enum(ROOM_LAYOUTS).optional(),
      floor: z.enum(FLOOR_INSERTS).optional(),
      ceiling: z.enum(CEILINGS).optional(),
      corners: z.enum(CORNERS).optional(),
      facade: z.enum(FACADES).optional(),
    })
    .optional(),
});

export const ClassicStructure = z.object({
  /** Horizontal size of one grid cell in metres. */
  cellSize: z.number().positive().default(8),
  /** Vertical distance between floor levels in metres. */
  levelHeight: z.number().positive().default(4),
  theme: ContentId.default('core.prototype'),
  tiles: z.array(TilePlacement).max(4096),
});

/** Breakthrough: the most sectors a map can have. */
export const BREAKTHROUGH_MAX_SECTORS = 16;

const EntityBase = z.object({
  id: StableId,
  position: Vec3Tuple,
  /** Creator-given name shown in the logic editor ("Vault door"). */
  name: z.string().max(40).optional(),
});

export const SpawnEntity = EntityBase.extend({
  kind: z.literal('spawn'),
  /** Facing in radians, see viewDirection(). */
  yaw: z.number().finite().default(0),
  /** Team (faction ID) that spawns here in Team Deathmatch; null spawns are shared by everyone. */
  faction: z
    .string()
    .regex(/^[a-z0-9_.]{2,64}$/)
    .nullable()
    .default(null),
  /**
   * Breakthrough (v29): this spawn point is in the spawn group of sector `sector` (its order, 1-based) for `side`
   * (the attackers or the defenders, whichever team that is in a round). Breakthrough spawns each side at its group
   * for the sector in play; other modes use it like any other spawn point. Absent: in no group.
   */
  sector: z.number().int().min(1).max(BREAKTHROUGH_MAX_SECTORS).optional(),
  side: z.enum(['attack', 'defend']).optional(),
});

/** A pickup (health, armor, ammo, weapon, powerup) that respawns after being taken. */
export const PickupEntity = EntityBase.extend({
  kind: z.literal('pickup'),
  /** The item. A random pickup shows this one in MapMaker; in play it rolls a weapon of its category instead. */
  item: ContentId,
  /** Overrides the item's default respawn time; null = item default. */
  respawnSeconds: z.number().min(1).max(600).nullable().default(null),
  /**
   * Random from category (v24): a weapon pickup that rolls a weapon of this category (sim/weapons.ts
   * WEAPON_CATEGORIES) each time it comes back, the same roll for host and clients (sim/pickupRoll.ts).
   * Absent: the item as placed.
   */
  random: z.enum(WEAPON_CATEGORIES).optional(),
  /** Keep fixed (v24): the host's "Mix up weapon pickups" leaves this pickup as placed. */
  keepFixed: z.boolean().optional(),
});

/** Facing in radians. Doors snap to quarter turns in the editor. */
const Yaw = z.number().finite().default(0);

/**
 * Team filter (v20) on buttons, doors and zones: only this team (a team or
 * faction ID, as for spawns) can press it, open it or count in it. Absent:
 * everyone.
 */
const TeamFilter = z
  .string()
  .regex(/^[a-z0-9_.]{2,64}$/)
  .optional();

/**
 * How a door looks (Style Packs): `sliding` steel leaves (the default),
 * `blast` a heavy hazard-striped blast door, `saloon` swinging louvred
 * half-doors, `vault` a round bank-vault door that swings open. Looks only:
 * every style opens, locks and blocks the same way. (Format v82) From `dorm`
 * on they are made of parts (doorMakes.ts): each has its own doorway, and its
 * leaves move as they are drawn.
 */
export const DOOR_STYLES = ['sliding', 'blast', 'saloon', 'vault', 'portcullis', 'oak', 'arched', 'painted', 'dorm', 'entrance', 'chapel', 'gym', 'utility'] as const;
export type DoorStyle = (typeof DOOR_STYLES)[number];
export const DOOR_STYLE_LABELS: Record<DoorStyle, string> = { sliding: 'Sliding steel', blast: 'Blast door', saloon: 'Saloon doors', vault: 'Vault door', portcullis: 'Portcullis', oak: 'Oak door (iron-bound)', arched: 'Arched door', painted: 'Painted door', dorm: 'Dorm door', entrance: 'Oak entrance', chapel: 'Chapel door', gym: 'Gym door', utility: 'Utility door' };

/**
 * The doorways a door cuts in the wall it stands in (doors that fit themselves, v52: editor/doorFit.ts): the edge
 * style of a tile's side, or of a free block's `doorways`. Every look but the Arched door (v52: a round-headed oak
 * double door 3.6 m high) is square, 3 m by 3 m: the Doorway; a door of `room` size has the Room doorway, 2 m by 2.6 m.
 */
export const DOORWAY_STYLES = ['door', 'door_arched', 'door_room', 'door_gothic', 'door_round'] as const;
export type DoorwayStyle = (typeof DOORWAY_STYLES)[number];
/** Edge styles a free block's doorway can be cut in (v60): every built style but a plain wall (`auto`, `open` and `wall` cut nothing). */
export const OPENING_STYLES = EDGE_STYLES.filter((s) => s !== 'auto' && s !== 'open' && s !== 'wall') as unknown as readonly [Exclude<(typeof EDGE_STYLES)[number], 'auto' | 'open' | 'wall'>, ...Exclude<(typeof EDGE_STYLES)[number], 'auto' | 'open' | 'wall'>[]];

/** What the leaf of a door made of parts comes in; which look has which: doorMakes.ts. */
export const DOOR_FINISHES = ['oak', 'walnut', 'light', 'white', 'navy', 'green', 'dark', 'weathered', 'red', 'maroon', 'grey', 'sand'] as const;
export type DoorFinish = (typeof DOOR_FINISHES)[number];
export const DOOR_HANDLES = ['none', 'knob', 'ring', 'pull', 'lever', 'push_bar'] as const;
export const DOOR_HINGES = ['plain', 'straps', 'scrolls'] as const;
/** What a door's hardware is of. */
export const DOOR_METALS = ['iron', 'brass', 'steel'] as const;
export const DOOR_THRESHOLDS = ['none', 'wood', 'stone', 'metal'] as const;
export const DOOR_MOTIONS = ['swing', 'slide', 'rise'] as const;
/** (Format v82) What a door made of parts has other than its look comes with (doorMakes.ts). An older look has no use for them. */
export const DoorParts = z.object({
  finish: z.enum(DOOR_FINISHES).optional(),
  handle: z.enum(DOOR_HANDLES).optional(),
  hinges: z.enum(DOOR_HINGES).optional(),
  metal: z.enum(DOOR_METALS).optional(),
  threshold: z.enum(DOOR_THRESHOLDS).optional(),
  motion: z.enum(DOOR_MOTIONS).optional(),
  /** Where a single leaf hangs, seen from the door's back, looking the way it faces. Absent: right (its own +x). */
  hinge: z.enum(['left', 'right']).optional(),
  /** Which way it swings: the way the door faces (its own +z), the other way, or away from whoever opens it. */
  into: z.enum(['front', 'back', 'away']).optional(),
  /** The Chapel door's top: round (absent) or pointed, each with a doorway of its shape. */
  top: z.enum(['round', 'pointed']).optional(),
  /** Its number plate. */
  number: z.string().regex(/^[0-9A-Z]{1,4}$/).optional(),
});
export type DoorParts = z.infer<typeof DoorParts>;

/** A sliding double door, sized for a Classic Grid doorway (3 m × 3 m). */
export const DoorEntity = EntityBase.extend({
  kind: z.literal('door'),
  yaw: Yaw,
  /** Look (absent: sliding). */
  style: z.enum(DOOR_STYLES).optional(),
  /**
   * (Format v81) `room`: 2 m wide and 2.6 m high, for the Room doorway (a house's, a study's). Absent: 3 m
   * by 3 m. Two sizes that fit two openings, no free width: a leaf fills its frame. The Arched door has one size only.
   */
  size: z.literal('room').optional(),
  parts: DoorParts.optional(),
  startOpen: z.boolean().default(false),
  locked: z.boolean().default(false),
  /** Opens by itself when a player comes close (if unlocked). Otherwise players press E, or logic opens it. */
  auto: z.boolean().default(true),
  /** Only this team opens it (by walking up or pressing E); logic still opens it for everyone. */
  team: TeamFilter,
});

/** A wall button players press with E. Fires the "button pressed" logic event. */
export const ButtonEntity = EntityBase.extend({
  kind: z.literal('button'),
  yaw: Yaw,
  /** Prompt shown to the player, e.g. "Open the gate". */
  label: z.string().max(40).default('Press'),
  once: z.boolean().default(false),
  cooldownSeconds: z.number().min(0.2).max(60).default(1),
  startEnabled: z.boolean().default(true),
  /** Only this team can press it. */
  team: TeamFilter,
});

export const DESTRUCTIBLE_MODELS = ['crate', 'barrel', 'wall', 'glass', 'boards', 'gas', 'generator'] as const;

/** Something that can be shot or blown apart: a crate, an explosive barrel, a breakable wall, a window pane, a board barricade, a gas cylinder or a generator. */
export const DestructibleEntity = EntityBase.extend({
  kind: z.literal('destructible'),
  model: z.enum(DESTRUCTIBLE_MODELS),
  yaw: Yaw,
  /** Overrides the model's default health; null = default. */
  health: z.number().min(1).max(5000).nullable().default(null),
  /** Only explosions hurt it (a reinforced wall you have to blow open). */
  explosiveOnly: z.boolean().default(false),
  /**
   * Explosive barrels and gas cylinders (sim/barrels.ts): a rigid body in play that is pushed, tips, rolls and goes off
   * on a hard hit. Absent means on; false keeps it standing where it was placed. Other models ignore it.
   */
  physical: z.boolean().optional(),
});

/** An invisible box that reports players entering and leaving. Position is the centre of its floor. */
export const ZoneEntity = EntityBase.extend({
  kind: z.literal('zone'),
  size: z.tuple([z.number().min(0.5).max(64), z.number().min(0.5).max(32), z.number().min(0.5).max(64)]).default([4, 3, 4]),
  /** any: every player entering; count: once `count` players are inside; all: once every living player is inside. */
  who: z.enum(['any', 'count', 'all']).default('any'),
  count: z.number().int().min(1).max(32).default(1),
  startEnabled: z.boolean().default(true),
  /** Only this team's players count (enter, leave, "all" means all of that team). */
  team: TeamFilter,
  /**
   * Low-gravity zone (Style Packs): gravity inside is this multiple of the
   * map's (0.35 = drifting reactor core, 2 = crushing). Applies to movement
   * on the server and in prediction alike, whatever the zone's logic state.
   * Absent: no change.
   */
  gravity: z.number().min(0.1).max(3).optional(),
});

export const TRAP_KINDS = ['spikes', 'flames', 'crusher', 'mine', 'laser', 'shock'] as const;
export const TRAP_ACTIVATIONS = ['always', 'cycle', 'proximity', 'logic'] as const;

/**
 * A hazard. always: permanently on. cycle: on for onSeconds, off for offSeconds.
 * proximity: arms when someone steps in, fires after a short warning, then
 * rearms after offSeconds. logic: fires only when a rule tells it to. Mines
 * are always proximity.
 */
export const TrapEntity = EntityBase.extend({
  kind: z.literal('trap'),
  trap: z.enum(TRAP_KINDS),
  yaw: Yaw,
  activation: z.enum(TRAP_ACTIVATIONS).default('cycle'),
  onSeconds: z.number().min(0.2).max(60).default(2),
  offSeconds: z.number().min(0.2).max(600).default(2),
  /** Shifts a cycling trap's timing so a row of traps can ripple. */
  offsetSeconds: z.number().min(0).max(60).default(0),
  startEnabled: z.boolean().default(true),
  /** Overrides the trap's default damage; null = default. */
  damage: z.number().min(1).max(1000).nullable().default(null),
  /** Electric fence (`shock`): length of the run in metres along its local X, posts every 4 m (absent: 12). */
  length: z.number().min(2).max(96).optional(),
  /**
   * Look (Style Packs): a crusher drawn as `rockfall` is a clump of boulders
   * hanging over the spot (no frame) that drops when it fires: falling rocks
   * (06 Jungle Ruins). Looks only: it hurts and times like any crusher.
   */
  style: z.enum(['rockfall']).optional(),
});

/** Faction IDs are short lowercase words (PLAYERS_FACTION, in mapKeys.ts, is every player's in co-op). */
export const FactionId = z.string().regex(/^[a-z0-9_]{2,32}$/, 'faction IDs are 2-32 chars of [a-z0-9_]');

const squadCount = z.number().int().min(0).max(16);
/**
 * How a squad arrives: spread round the point (none), or one by one out of a
 * fixture drawn there: dropping from a ceiling vent, climbing out of a floor
 * hatch, digging out of a burrow, or stepping through a breach in the wall
 * behind the point.
 */
export const ENCOUNTER_ENTRANCES = ['none', 'vent', 'hatch', 'burrow', 'breach'] as const;
export type EncounterEntrance = (typeof ENCOUNTER_ENTRANCES)[number];

/**
 * An NPC encounter: a squad of a faction's soldiers that spawns around this
 * point. `roster` is the first wave; `reinforcements` more spawn one by one as
 * members die, never more than `activeCap` alive at once.
 */
export const EncounterEntity = EntityBase.extend({
  kind: z.literal('encounter'),
  yaw: Yaw,
  faction: FactionId.default('syndicate'),
  // Snipers and creatures are optional (missing = none), so older maps load unchanged.
  roster: z
    .object({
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
      titan: squadCount.optional(),
    })
    .default({ trooper: 2, gunner: 1, heavy: 0 }),
  activeCap: z.number().int().min(1).max(32).default(4),
  reinforcements: z.number().int().min(0).max(500).default(0),
  /** Extra reinforcements for each player beyond the first (co-op scaling). */
  perPlayer: z.number().int().min(0).max(16).default(1),
  respawnSeconds: z.number().min(0.5).max(120).default(4),
  /** Spawn area radius around the position. */
  radius: z.number().min(1).max(16).default(3),
  order: z.enum(SQUAD_ORDERS).default('hold'),
  /** Point of interest for defend/patrol orders (any entity). */
  orderTarget: StableId.nullable().default(null),
  /** Patrol order (v23): walk this path (a `route` or `road` path's id) instead of to the target and back. Absent: none. */
  route: z.string().min(1).max(64).optional(),
  startActive: z.boolean().default(true),
  difficulty: z.enum(['easy', 'normal', 'hard']).default('normal'),
  /** Multipliers on the roles' own health and damage, and their body size (hitbox too); absent = 1. */
  health: z.number().min(0.25).max(10).optional(),
  damage: z.number().min(0).max(5).optional(),
  size: z.number().min(0.5).max(2.5).optional(),
  /** Missing = none. */
  entrance: z.enum(ENCOUNTER_ENTRANCES).optional(),
  /** A vent's height above the point (missing = 3.5 m, just under a standard ceiling). */
  ventHeight: z.number().min(2).max(12).optional(),
});

/** A placed prop (furniture, crates, trees, machines…) from the prop catalog. Position is the centre of its footprint on the floor. */
export const PropEntity = EntityBase.extend({
  kind: z.literal('prop'),
  model: ContentId,
  /** Free rotation in radians (MapMaker snaps to 15°). */
  yaw: Yaw,
  scale: z.number().min(0.25).max(4).default(1),
  /** Collides with players, shots and bots (if the prop has a collision box at all). */
  solid: z.boolean().default(true),
  /** Its own health (v36): it can be shot apart at this much damage, whatever the catalogue says. Absent: the catalogue's, or its size and material's on a map with `metadata.destruction`. */
  health: z.number().min(1).max(100000).optional(),
  /** Never breaks (v36), whatever the catalogue or the map's `destruction` says: cover the author wants kept. */
  unbreakable: z.boolean().optional(),
  /**
   * An environment species' variant (`model: 'env.…'`, content/environment.ts): its index (material variants
   * such as summer, autumn, snow share the species' shapes). Absent: the species' first. Other props ignore it.
   */
  variant: z.number().int().min(0).max(255).optional(),
  tint: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .nullable()
    .default(null),
});

/** A turret, sentry gun or vehicle (see sim/mounts.ts). Position is the centre of its footprint on the ground. */
export const MountEntity = EntityBase.extend({
  kind: z.literal('mount'),
  /** A placeable mount, or a retired vehicle's id (a map made with one: it plays as its replacement, mountAliases.ts). */
  model: z.enum([...MOUNT_MODELS, ...RETIRED_MOUNT_MODELS]),
  yaw: Yaw,
  /** Sentries shoot this team's enemies (null: everyone); vehicles and turrets given a team wear its colour (skin `auto`). */
  faction: FactionId.nullable().default(null),
  /** Override the respawn delay after it is destroyed (null: the mount's own). */
  respawnSeconds: z.number().min(5).max(600).nullable().default(null),
  /** Paint (see MOUNT_SKINS): automatic, factory, desert, forest, snow, urban or team colour. */
  skin: z.enum(MOUNT_SKINS).optional(),
  /**
   * Vehicles (v21): rides on water. Over water or swamp it floats at the surface, sitting its
   * `draft` in it (see MountDef.vehicle.draft), drives a little slower and slides more, and runs up
   * the shore onto land; without it a vehicle sinks to the bed. Lava and acid still take it.
   */
  onWater: z.boolean().optional(),
});

/**
 * Air drop: how players start on a map with a transport plane. `off`: the
 * plane only flies over (jump in from a high place, or ride it from an air
 * drop on another plane); `start`: everyone's first spawn of a round is in
 * the plane (battle-royale start); `always`: every spawn is.
 */
export const AIRDROP_MODES = ['off', 'start', 'always'] as const;
export type AirdropMode = (typeof AIRDROP_MODES)[number];

/**
 * What flies a drop route: the transport `plane` (24 benches) or a
 * `dropship` (12 on its deck). Looks and seats only: both fly the route the
 * same way and have the same drop rules.
 */
export const AIR_CRAFTS = ['plane', 'dropship'] as const;
export type AirCraft = (typeof AIR_CRAFTS)[number];
export const AIR_CRAFT_LABELS: Record<AirCraft, string> = { plane: 'Drop Carrier', dropship: 'Dropship' };

/**
 * A transport plane (or dropship, `craft`) flying a fixed route over the
 * map. Position is the route's anchor on the ground (MapMaker moves the
 * whole route with it); `route` points are [x, z] offsets from it, flown at
 * `altitude` metres above it, once round every `loopSeconds`. The route may
 * run outside the map's boundary (a run-in from off the map): riders can
 * jump out only over ground they can land on (sim/airplane.ts, dropPlan),
 * and anyone still aboard when the craft leaves that stretch is dropped at
 * its last good point. A closed route loops; an open one flies first to
 * last, then starts over. Riders jump out with E or jump and parachute down.
 */
export const AirplaneEntity = EntityBase.extend({
  kind: z.literal('airplane'),
  route: z.array(z.tuple([z.number().min(-2000).max(2000), z.number().min(-2000).max(2000)])).min(2).max(32),
  altitude: z.number().min(15).max(400).default(70),
  loopSeconds: z.number().min(10).max(600).default(60),
  closed: z.boolean().default(true),
  airdrop: z.enum(AIRDROP_MODES).default('off'),
  /** What flies it (absent: the transport plane). Additive: older maps are valid as they are. */
  craft: z.enum(AIR_CRAFTS).optional(),
});

/** A jump pad: stepping on it throws you up (`power` m/s) and along its facing (`push` m/s). */
export const PadEntity = EntityBase.extend({
  kind: z.literal('pad'),
  yaw: Yaw,
  power: z.number().min(2).max(40).default(14),
  push: z.number().min(0).max(40).default(6),
});

/**
 * A ladder up a wall. Position is the foot of the ladder against the wall; it
 * faces `yaw` (away from the wall, the way you face when you step off it) and
 * climbs `height` metres. Walk into it to climb, back off or look down to go
 * down, jump to let go.
 */
/** How a ladder looks (Style Packs): wooden `rungs` (the default) or climbing `vines` (06 Jungle Ruins). Looks only: both climb the same. */
export const LADDER_STYLES = ['rungs', 'vines'] as const;
export type LadderStyle = (typeof LADDER_STYLES)[number];
export const LADDER_STYLE_LABELS: Record<LadderStyle, string> = { rungs: 'Wooden ladder', vines: 'Climbing vines' };

export const LadderEntity = EntityBase.extend({
  kind: z.literal('ladder'),
  yaw: Yaw,
  height: z.number().min(1).max(24).default(4),
  width: z.number().min(0.5).max(3).default(0.9),
  /** Look (absent: rungs). */
  style: z.enum(LADDER_STYLES).optional(),
});

/**
 * A free block: a box of any size, at any height (sky platforms, stepping
 * stones, ledges), in any material. Position is the centre of its base.
 * solid: plain level geometry. breakable: shoot or blow it apart.
 * crumble: gives way `delaySeconds` after someone stands on it.
 * trapdoor: drops away at once when stood on (or only when logic says, with
 * trigger "logic"). Broken, crumbled and dropped blocks come back after
 * `respawnSeconds` (null: never).
 */
export const BLOCK_BEHAVIOURS = ['solid', 'breakable', 'crumble', 'trapdoor'] as const;
export const BlockEntity = EntityBase.extend({
  kind: z.literal('block'),
  /** Width and depth down to 5 cm (glass panes); sheets that thin collide like any block. */
  size: z.tuple([z.number().min(0.05).max(64), z.number().min(0.1).max(32), z.number().min(0.05).max(64)]).default([4, 0.5, 4]),
  yaw: Yaw,
  /** A material from the library (null: one of the theme's paints; `paint` says which, the floor's by default). */
  material: ContentId.nullable().default(null),
  tint: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .nullable()
    .default(null),
  behaviour: z.enum(BLOCK_BEHAVIOURS).default('solid'),
  /** step: stepping on it sets off a crumble or trapdoor; logic: only a rule's "destroy" does. */
  trigger: z.enum(['step', 'logic']).default('step'),
  delaySeconds: z.number().min(0).max(10).default(0.8),
  respawnSeconds: z.number().min(1).max(600).nullable().default(8),
  /** Breakable blocks: hit points. */
  health: z.number().min(1).max(5000).default(120),
  /**
   * Glowing surfaces light what's round them (docs/LOOK.md, "Light from glowing surfaces"): the strength of the lamp a
   * block of a glowing material gets (0: none; absent: 1, automatic). Optional, no format number.
   */
  glowLight: z.number().min(0).max(3).optional(),
  /**
   * (Format v74) Which of the theme's paints a block with no material takes: absent, the floor's (as blocks always
   * have); `solids`, the cover paint a tile's own crates and low walls take, and the block is built as a `solid` box
   * as they are. Convert to parts gives it to a tile's cover (editor/buildTool.ts convertTileCommand).
   */
  paint: z.enum(['solids']).optional(),
  /**
   * Tilt (v20): pitch turns the block about its own X axis (its +Z end rises
   * for positive values), roll about its own Z axis (+X end rises). Radians,
   * at most 45° each; ramps, roofs, toppled wrecks. Absent = level.
   */
  pitch: z.number().min(-Math.PI / 4).max(Math.PI / 4).optional(),
  roll: z.number().min(-Math.PI / 4).max(Math.PI / 4).optional(),
  /** Starts gone (v20): logic "Rebuild block" or "Enable" makes it appear (a bridge that extends). */
  startHidden: z.boolean().optional(),
  /**
   * Force field (Style Packs): a glowing, humming barrier that stops players
   * and vehicles but lets shots, grenades and sight through. Logic switches it
   * like any block ("Drop / crumble block" or Disable switches it off,
   * "Rebuild block" or Enable on). Solid behaviour only.
   */
  field: z.boolean().optional(),
  /**
   * Glass (glass panes): a see-through panel that stops players but lets
   * sight through. Breakable glass shatters when shot; reinforced glass stops
   * shots and cracks. Solid behaviour only.
   */
  glass: z.enum(GLASS_KINDS).optional(),
  /**
   * What the frames of its openings are in where they would follow the theme's trim (format v81;
   * docs/MAPMAKER_PAINTING_PLAN.md, "Keep current look"). A finish that brings a dressing of its own frames them in that.
   */
  frames: SurfaceStyle.optional(),
  /**
   * Doorways cut through it (v52, doors that fit themselves: a door placed in a wall of free blocks cuts its doorway;
   * map/blockDoorways.ts builds it). Each is an edge style's doorway (`style`) across the block's long side: its
   * middle `at` metres along that side from the block's middle, its sill `y` metres up from the block's bottom (absent:
   * 0; below 0 where the block starts above the door's floor, a wall on a plinth's top). The block is built as that style's pieces round the opening, framed on both faces, the reveal through its
   * thickness. Static solid blocks only (a breakable, moving, hidden, glass, force-field or tilted block keeps its box).
   */
  doorways: z
    .array(
      z.object({
        // (v60) any edge style's opening (a building's window, arch or railing: editor/building.ts), not only a doorway's.
        style: z.enum(OPENING_STYLES),
        at: z.number().finite(),
        y: z.number().min(-8).max(32).optional(),
        /**
         * (v60) Half the side the style is laid out on (a building's bay edge: 2 m; at a bay corner: 4 m), so styles
         * drawn from a side's ends (repeats, piers) fit it; the block beyond is plain wall. Absent: long enough to reach
         * both ends of the doorway's stretch (a door's doorway).
         */
        half: z.number().min(0.5).max(32).optional(),
        /**
         * (v63, capped wall tops: docs/STRUCTURE_DESIGNER.md section 18) a whole-side style's long trim (a half wall's
         * cap, a railing's top rail) runs from `ends[0]` to `ends[1]` metres along the block from its middle instead of
         * the side's ends, so two meeting at a corner or a T join cleanly.
         */
        ends: z.tuple([z.number().min(-64).max(64), z.number().min(-64).max(64)]).optional(),
      }),
    )
    .max(8)
    .optional(),
});

/** A body of liquid (position: centre of its floor). Water is swum in; lava and acid hurt; swamp slows you down. */
export const LIQUIDS = ['water', 'lava', 'acid', 'swamp'] as const;
export const WaterEntity = EntityBase.extend({
  kind: z.literal('water'),
  size: z.tuple([z.number().min(0.5).max(512), z.number().min(0.2).max(64), z.number().min(0.5).max(512)]).default([8, 2, 8]),
  liquid: z.enum(LIQUIDS).default('water'),
  /**
   * A lake (map format v71; map/lakes.ts): not a box, it fills the ground below its top outward from its position
   * until it meets higher ground. Its width and length are not used. Worked out at load, never stored.
   */
  lake: z.boolean().optional(),
  /**
   * Glowing surfaces light what's round them (docs/LOOK.md, "Light from glowing surfaces"): the strength of the lamp a
   * block of a glowing material gets (0: none; absent: 1, automatic). Optional, no format number.
   */
  glowLight: z.number().min(0).max(3).optional(),
  /** Colour override (v20): green acid, murky sewer water. Absent = the liquid's own colour. */
  tint: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .optional(),
});

/** Capture the Flag: a team's flag base (position: the floor under the flag). */
export const FlagEntity = EntityBase.extend({
  kind: z.literal('flag'),
  yaw: Yaw,
  /** Team (faction ID, as for spawns) whose flag stands here. */
  team: z.string().regex(/^[a-z0-9_.]{2,64}$/),
});

/**
 * Breakthrough (v29): a sector of the attackers' push (sim/modes/breakthrough.ts). The attackers take the sectors in
 * `order` (1, 2, 3…). Its line runs through `position`, square to `yaw` (the way the attackers push): where the
 * sector's ground starts. Once the sector before it falls, defenders still on the attackers' side of the line have
 * 10 s to fall back over it. Its objectives and spawn groups name its order; `name` is shown on the sector strip.
 */
export const SectorEntity = EntityBase.extend({
  kind: z.literal('sector'),
  yaw: z.number().finite().default(0),
  order: z.number().int().min(1).max(BREAKTHROUGH_MAX_SECTORS).default(1),
  /** How many of its targets must be destroyed for it to fall ("2 of 4"); absent: all of them. */
  need: z.number().int().min(1).max(32).optional(),
  /** Seconds it puts on the clock (the first sector's to start with, each next one's when the one before falls); absent: the match's sector time. */
  seconds: z.number().int().min(30).max(1800).optional(),
});

/** Breakthrough objective kinds: a capture zone, a target to destroy (plant a charge; defenders defuse it), and the capture zone that ends the round. */
export const BREAKTHROUGH_OBJECTIVES = ['zone', 'target', 'final'] as const;
export type BreakthroughObjective = (typeof BREAKTHROUGH_OBJECTIVES)[number];

/**
 * Breakthrough (v29): one of a sector's objectives. `zone`: stand in it to capture it (as a King of the Hill zone,
 * contested while a defender stands in it); `target`: plant a charge at it (Use, then hold still), which the
 * defenders can defuse, as in Bomb; `final`: a capture zone that ends the round. Position: the floor at its centre.
 */
export const ObjectiveEntity = EntityBase.extend({
  kind: z.literal('objective'),
  objective: z.enum(BREAKTHROUGH_OBJECTIVES).default('zone'),
  yaw: z.number().finite().default(0),
  /** The sector it belongs to (that sector's order). */
  sector: z.number().int().min(1).max(BREAKTHROUGH_MAX_SECTORS).default(1),
  /** Its short name on the HUD and the map ("A1", "B3", "C"). */
  label: z.string().min(1).max(3).default('A'),
  /** Zones: the zone's radius; targets: how close you must stand to plant or defuse (m). */
  radius: z.number().min(1).max(20).default(5),
  /** Zones: seconds one attacker alone takes to capture it (more are quicker); absent: 20, a final hold 40. */
  seconds: z.number().int().min(5).max(300).optional(),
});

/** King of the Hill: one of the places the hill moves between (in map order). Position: the floor at its centre. */
export const HillEntity = EntityBase.extend({
  kind: z.literal('hill'),
  radius: z.number().min(2).max(20).default(5),
});

/** Bomb mode: a site the attackers plant the bomb at (labelled A, B, …). */
export const BombsiteEntity = EntityBase.extend({
  kind: z.literal('bombsite'),
  label: z.string().min(1).max(2).default('A'),
  radius: z.number().min(2).max(12).default(4),
});

/** Hostage mode: where a hostage waits at the start of each round. */
export const HostageEntity = EntityBase.extend({
  kind: z.literal('hostage'),
  yaw: Yaw,
});

/**
 * How a Figure stands (FigureEntity): the rig's rest pose, cheering, dancing or crouched. Each plays that clip over and
 * over (empty-handed).
 */
export const FIGURE_POSES = ['stand', 'cheer', 'dance', 'crouch'] as const;
export type FigurePose = (typeof FIGURE_POSES)[number];
export const FIGURE_POSE_LABELS: Record<FigurePose, string> = { stand: 'Standing', cheer: 'Cheering', dance: 'Dancing', crouch: 'Crouching' };

/**
 * A figure (v53; owner, 2026-11-25: characters "retired to the mapmaker for use in other creations such as
 * scenarios"): a character standing on the map in a pose, for scenarios and set dressing: a look from the roster or one
 * retired to MapMaker (looks.ts FIGURE_LOOKS). Looks only: no collision, no part in play (a block or a prop under it
 * makes it solid). An unknown look draws as the default.
 */
export const FigureEntity = EntityBase.extend({
  kind: z.literal('figure'),
  yaw: Yaw,
  look: z.string().min(1).max(64).default('core.dale'),
  pose: z.enum(FIGURE_POSES).default('stand'),
});

/**
 * How a Practice Target looks (TargetEntity): a steel silhouette the size of a player (head, body and legs zones, as a
 * player's hits count) or a round steel plate on a post (one zone: body).
 */
export const TARGET_STYLES = ['silhouette', 'plate'] as const;
export type TargetStyle = (typeof TARGET_STYLES)[number];
export const TARGET_STYLE_LABELS: Record<TargetStyle, string> = { silhouette: 'Steel silhouette', plate: 'Steel plate' };

/**
 * A Practice Target (v55; owner, 2026-11-19: the Practice range): a steel target on a stand that reports each hit to
 * the shooter (the zone, how far, what that round would do to a player there and how many such hits down a fresh one)
 * and, unless it `stays`, knocks back flat on a hit and stands up again after `resetSeconds`. Rounds stop on it;
 * blasts knock it down too. Logic: "Target hit" fires on each hit (the shooter as instigator), "Object destroyed" as
 * it goes down.
 */
export const TargetEntity = EntityBase.extend({
  kind: z.literal('target'),
  yaw: Yaw,
  style: z.enum(TARGET_STYLES).default('silhouette'),
  /** Stays standing when hit (rings and rocks instead): for sprays and bursts. Absent: it knocks down. */
  stays: z.boolean().optional(),
  /** Seconds a knocked-down target stays down. */
  resetSeconds: z.number().min(0.5).max(30).default(2),
});

/**
 * A prize bubble (v58; owner, 2026-11-29: LittleBigPlanet-style unlocks, net/unlocks.ts): a bubble floating on the map
 * with a reward in it. Walking into it in play finds it: its unlock (`<kind>:<id>`, an UNLOCKS key) is yours from the
 * end of that match, shown on the post-match screen. Each player finds it once, for themselves; it is only drawn for
 * players who haven't found it. No part in play otherwise (no collision, nothing for bots). An unknown or empty unlock
 * draws the bubble empty and grants nothing.
 */
export const PrizeEntity = EntityBase.extend({
  kind: z.literal('prize'),
  unlock: z.string().max(80).default(''),
});

/** Hostage mode: where rescuers bring hostages out. */
export const RescueEntity = EntityBase.extend({
  kind: z.literal('rescue'),
  radius: z.number().min(2).max(12).default(4),
});

/**
 * What a light looks like where it hangs: nothing, a ceiling panel, a wall
 * lamp, a bare bulb, a long strip, a neon sign, a holographic billboard, or
 * (05 Gothic Estate) a candelabra or a candle chandelier. Candle fixtures
 * flicker gently; set blinking (or logic "Blink light"), they gutter and
 * flare instead of flashing on and off.
 */
export const LIGHT_FIXTURES = ['none', 'ceiling', 'wall', 'bulb', 'strip', 'sign', 'billboard', 'candle', 'chandelier'] as const;
export type LightFixture = (typeof LIGHT_FIXTURES)[number];

/** The looks an area of light can take (LightEntity `area`). */
export const LIGHT_AREAS = ['glow', 'rim', 'pillar', 'ripple', 'lift'] as const;
export type LightArea = (typeof LIGHT_AREAS)[number];

/** A light: a glow of `color` fading out over `range` metres, drawn as its fixture (lighting only; no gameplay). */
export const LightEntity = EntityBase.extend({
  kind: z.literal('light'),
  yaw: Yaw,
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/, 'light colours are lowercase #rrggbb')
    .default('#fff1d6'),
  intensity: z.number().min(0.1).max(5).default(1),
  range: z.number().min(1).max(30).default(10),
  fixture: z.enum(LIGHT_FIXTURES).default('ceiling'),
  /** Starts switched off (v20; logic "Light on" switches it on). */
  off: z.boolean().optional(),
  /** Starts blinking this many times a second (v20; alarms, failing tubes). Absent = steady. */
  blink: z.number().min(0.2).max(10).optional(),
  /** Sign and billboard fixtures (Style Packs): the words lit up on it. */
  text: z.string().max(24).optional(),
  /** Sign and billboard fixtures: width and height in metres (signs 2.4 × 0.8, billboards 6 × 3.4 by default). */
  size: z.tuple([z.number().min(0.4).max(24), z.number().min(0.3).max(16)]).optional(),
  /**
   * An area of light on the ground under it, in its colour (MapMaker's Area of Light; Binbun's Magic Area VFX): a soft
   * `glow`, a `rim`, a `pillar` of light, `ripple`s or a `lift`. Looks only; optional, so no format bump
   * (an older client drops it and draws the light alone).
   */
  area: z.enum(LIGHT_AREAS).optional(),
  /** The area's radius in metres (1.5 when absent). */
  areaSize: z.number().min(0.5).max(8).optional(),
});

/** How a mover runs: round its points, back and forth, or only when logic sends it. */
export const MOVER_MODES = ['loop', 'pingpong', 'trigger'] as const;
export type MoverMode = (typeof MOVER_MODES)[number];

/**
 * A mover (v20): moving platforms. It carries a group of free blocks
 * (`blocks`, by ID) between its `points`, offsets in metres from where the
 * blocks are placed (the first point is usually [0, 0, 0]). Each point can
 * also turn the group by `angles[k]` (radians) about a horizontal hinge
 * through the mover's position, square to its facing `yaw`: drawbridges.
 * Players standing on a carried block ride it. `loop` goes round the points,
 * `pingpong` there and back, `trigger` only when logic sends it ("Send mover",
 * "Move to point"). It waits `wait` seconds at each point.
 */
export const MoverEntity = EntityBase.extend({
  kind: z.literal('mover'),
  yaw: Yaw,
  blocks: z.array(StableId).min(1).max(32),
  /**
   * Props that ride along (Style Packs: a locomotive on its chassis blocks, a
   * mine cart): drawn moving with the blocks, never colliding themselves (they
   * must not be solid; the blocks are what you stand on and bump into).
   */
  props: z.array(StableId).max(16).optional(),
  points: z.array(Vec3Tuple).min(2).max(16),
  angles: z.array(z.number().min(-Math.PI).max(Math.PI)).max(16).optional(),
  mode: z.enum(MOVER_MODES).default('pingpong'),
  /** Metres per second along the way. */
  speed: z.number().min(0.2).max(40).default(3),
  /** Degrees per second when turning (drawbridges). */
  turnSpeed: z.number().min(5).max(360).default(45),
  wait: z.number().min(0).max(120).default(2),
  /** Loop and pingpong movers run from the start (logic Enable/Disable starts and parks them). */
  startActive: z.boolean().default(true),
});

/**
 * A portal (Style Packs 03 and 09): one of a linked pair of glowing surfaces.
 * Walk (or fly, or shoot) into its front and you come out of the other portal
 * of the same `pair`, moving the same way relative to it: your speed is kept
 * and turned by the difference in the two portals' facings. Position is the
 * centre of its bottom edge; it faces `yaw` (the side you go in by) and is
 * `size` [width, height] metres. Logic can switch it off and on (Enable /
 * Disable); bots use pairs as shortcuts. Absent `color`: the pair's own.
 */
export const PortalEntity = EntityBase.extend({
  kind: z.literal('portal'),
  yaw: Yaw,
  size: z.tuple([z.number().min(1.2).max(8), z.number().min(2.2).max(8)]).default([2.4, 3.2]),
  /** Pair ID: the two portals sharing it lead into each other. */
  pair: z.string().regex(/^[a-z0-9_]{1,32}$/, 'pair IDs are 1-32 chars of [a-z0-9_]'),
  startEnabled: z.boolean().default(true),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .optional(),
  /**
   * How its swirl is drawn: `pack` (absent: the pack's gate effect in the pair's colour, where it has a place) or
   * `painted` (always the game's own painted spiral, in the pair's colour: a dark hole for a dark colour, such as
   * Pantry Raid's mouse holes). Looks only; optional, so no format bump (an older client drops it and draws `pack`).
   */
  swirl: z.enum(['pack', 'painted']).optional(),
  /**
   * The pack swirl's shape (Binbun's Portal VFX): `gate` (absent: the rectangle, fitted to the frame), `oval` or
   * `round` (fitted inside the frame). Looks only; optional, so no format bump (an older client drops it: a gate).
   */
  shape: z.enum(['gate', 'oval', 'round']).optional(),
  /**
   * The pack swirl's look: one of the pack's eleven (1-8 coloured, 9 white rim on violet, 10 amber on dark, 11 dark
   * rim on cyan), in its own colours; absent: tinted the pair's colour (look 1). Looks only; optional, no format bump.
   */
  look: z.number().int().min(1).max(11).optional(),
});

/**
 * A zipline (v25): a cable between two posts that players ride (sim/zipline.ts).
 * Position is the foot of the start post; `end` is the foot of the far post as
 * an offset from it (MapMaker moves the whole line with its start). The cable
 * runs between the posts' tops, `height` metres above each foot. Press E near
 * an end (or under the cable) to grab it and ride to the far end at `speed`
 * (downhill it runs faster); `twoWay` lets riders go either way (else only
 * start to end). `team`: only that team can ride it. `sag` is how far the
 * drawn cable droops (a share of its length; looks only: riders follow the
 * straight line).
 */
export const ZiplineEntity = EntityBase.extend({
  kind: z.literal('zipline'),
  end: z.tuple([z.number().min(-400).max(400), z.number().min(-200).max(200), z.number().min(-400).max(400)]),
  height: z.number().min(2.5).max(8).default(3.6),
  speed: z.number().min(3).max(30).default(12),
  twoWay: z.boolean().default(false),
  team: TeamFilter,
  sag: z.number().min(0).max(0.1).default(0.03),
});

export const MapEntity = z.discriminatedUnion('kind', [SpawnEntity, PickupEntity, DoorEntity, ButtonEntity, DestructibleEntity, ZoneEntity, TrapEntity, EncounterEntity, PropEntity, MountEntity, PadEntity, BlockEntity, WaterEntity, FlagEntity, HillEntity, LadderEntity, BombsiteEntity, HostageEntity, RescueEntity, LightEntity, AirplaneEntity, MoverEntity, PortalEntity, ZiplineEntity, SectorEntity, ObjectiveEntity, FigureEntity, TargetEntity, PrizeEntity]);

export const RELATIONS = ['ally', 'neutral', 'enemy'] as const;

/** The most NPC factions a map can have (the save format's limit; MapMaker's + Faction stops there). */
export const MAX_FACTIONS = 16;

/** A creator-defined side. Relations default to "ally" with itself and "enemy" with everyone else. */
export const Faction = z.object({
  id: FactionId,
  name: z.string().min(1).max(40),
  color: z.string().regex(/^#[0-9a-f]{6}$/).default('#d04a3a'),
  relations: z.record(FactionId, z.enum(RELATIONS)).default({}),
});

/** Outdoor heightmap terrain (see terrain.ts). Heights are centimetres above baseY. */
export const Terrain = z
  .object({
    origin: z.tuple([z.number().finite(), z.number().finite()]),
    spacing: z.number().min(0.5).max(8),
    cols: z.number().int().min(2).max(MAX_TERRAIN_VERTS),
    rows: z.number().int().min(2).max(MAX_TERRAIN_VERTS),
    baseY: z.number().finite().default(0),
    heights: z.array(z.number().int().min(-5000).max(20000)),
    /** 0: the base (the Ground theme's); k: painted with grounds[k − 1] (map format v45). */
    materials: z.array(z.number().int().min(0).max(MAX_GROUNDS)),
    /** The Ground theme (content/materials.json groundThemes); absent: terrain.ts DEFAULT_GROUND_THEME. */
    groundTheme: z.string().min(1).max(64).optional(),
    /** The map's own grounds (ground material ids) that painted cells name. */
    grounds: z.array(z.string().min(1).max(64)).max(MAX_GROUNDS).optional(),
    boundary: z.boolean().default(true),
    /** Plant cover per cell, 0 (bare) to 4 (lush, with bushes); empty = chosen from each cell's material. */
    foliage: z.array(z.number().int().min(0).max(4)).default([]),
    /** Auto-paint rules, in order: which ground a cell gets from its slope and height (map/terrainRules.ts; map format v70). */
    paintRules: z
      .array(
        z.object({
          ground: z.string().min(1).max(64),
          slope: z.tuple([z.number().min(0).max(90), z.number().min(0).max(90)]).optional(),
          height: z.tuple([z.number().finite(), z.number().finite()]).optional(),
          plants: z.number().int().min(0).max(4).optional(),
        }),
      )
      .max(8)
      .optional(),
  })
  .refine((t) => t.heights.length === t.cols * t.rows, 'terrain needs cols × rows heights')
  .refine((t) => t.foliage.length === 0 || t.foliage.length === (t.cols - 1) * (t.rows - 1), 'terrain foliage needs a value for every cell')
  .refine((t) => t.materials.length === (t.cols - 1) * (t.rows - 1), 'terrain needs a material for every cell')
  .refine((t) => {
    const n = t.grounds?.length ?? 0;
    for (const m of t.materials) if (m > n) return false;
    return true;
  }, "a terrain cell names a ground the terrain's grounds list doesn't have");

/**
 * The play area's edge: walls round a rectangle (world X/Z), so creators can
 * fence a map in with one setting. `invisible` walls stop players and shots
 * without being drawn; `wall` and `fence` are built in the theme's walls.
 */
export const BOUNDARY_STYLES = ['invisible', 'wall', 'fence'] as const;
export const MapBounds = z
  .object({
    min: z.tuple([z.number().finite(), z.number().finite()]),
    max: z.tuple([z.number().finite(), z.number().finite()]),
    style: z.enum(BOUNDARY_STYLES).default('invisible'),
    /** Wall height above the lowest floor (m); invisible walls always reach high enough. */
    height: z.number().min(1).max(60).default(8),
  })
  .refine((b) => b.max[0] - b.min[0] >= 4 && b.max[1] - b.min[1] >= 4, 'the boundary must be at least 4 m across');

const PlayRingPoints = z
  .array(z.tuple([z.number().finite().min(-2000).max(2000), z.number().finite().min(-2000).max(2000)]))
  .min(PLAY_RING_POINTS.min)
  .max(PLAY_RING_POINTS.max)
  .refine((ring) => !ringProblems(ring).length, 'the line round the area crosses itself, folds back, has two points on one spot or holds too little ground');

/**
 * (v84) The playable area drawn as an outline inside the boundary's rectangle, with areas closed off inside it between
 * two heights (map/playArea.ts). `bounds` stays: the rectangle round the outline, and how the edge looks. Absent: the
 * rectangle is the playable area.
 */
export const MapPlayArea = z.object({
  outline: PlayRingPoints,
  edge: z.enum(PLAY_EDGES).optional(),
  shots: z.literal('stop').optional(),
  closed: z
    .array(
      z
        .object({
          name: z.string().trim().min(1).max(40).optional(),
          points: PlayRingPoints,
          from: z.number().finite().min(-500).max(500),
          to: z.number().finite().min(-500).max(500),
          edge: z.enum(PLAY_EDGES).optional(),
          shots: z.literal('stop').optional(),
        })
        .refine((c) => c.to - c.from >= PLAY_CLOSED_MIN, `a closed area reaches at least ${PLAY_CLOSED_MIN} m up`),
    )
    .max(PLAY_CLOSED_MAX)
    .optional(),
});

/** Road surfaces a race track is drawn in. */
export const TRACK_SURFACES = ['asphalt', 'dirt'] as const;
/**
 * Vehicles a track's NPC cars can be (the wheeled and hovering ones that drive the ground). The Go-Kart was the
 * first and the default until it was retired (2026-11-12): a track may still name `kart`, and its cars are then
 * Hover Bikes (mountAliases.ts); a track that doesn't say gets Hover Bikes.
 */
export const RACE_VEHICLES = ['hover_bike', 'speeder', 'troop_buggy'] as const;
/** Retired ids a track may still name (sim/mounts.ts RETIRED_MOUNTS): `kart`, and `buggy` (the Troop Buggy now). */
const RaceVehicleId = z.enum(['kart', 'buggy', ...RACE_VEHICLES]).default('hover_bike');

/**
 * A race track as the curve code reads it (track.ts): ordered control points
 * (world X, Y, Z of the centre line), `width` metres across, a closed circuit
 * or point to point, and its race settings. Maps keep their race track as a
 * path with the `race` use (MapPath, below): map formats v18-v22 stored it in
 * a `track` field of its own, which migration (v22 -> v23) turns into such a
 * path. raceTrack(map) gives the race path in this shape.
 */
export const Track = z.object({
  points: z.array(Vec3Tuple).min(2).max(200),
  width: z.number().min(5).max(30).default(12),
  loop: z.boolean().default(true),
  surface: z.enum(TRACK_SURFACES).default('asphalt'),
  /** Red-and-white curbs along both edges. */
  curbs: z.boolean().default(true),
  /**
   * Ambient cars: this many NPC-driven vehicles lapping the track in every
   * mode (no team: they run anyone over, and anyone can shoot them up or
   * take the wheel). Wrecked ones come back in the pit lane.
   */
  ambient: z.number().int().min(0).max(12).default(0),
  ambientVehicle: RaceVehicleId,
  /** Where wrecked ambient cars come back (lined up behind it, facing down the road); null: just off the road by the start line. */
  pit: Vec3Tuple.nullable().default(null),
});
export type Track = z.infer<typeof Track>;
export type TrackSurface = (typeof TRACK_SURFACES)[number];
export type RaceVehicle = (typeof RACE_VEHICLES)[number];

/** How a path (paths.ts) looks: its surface, and what the ground under it is painted. */
export const PATH_STYLES = ['asphalt', 'concrete', 'cobble', 'flagstone', 'gravel', 'dirt', 'sand', 'planks', 'brick'] as const;
export type PathStyle = (typeof PATH_STYLES)[number];

/**
 * What a path is for (one path can have several):
 * - `road`: drawn, a ribbon in its `style` (paths.ts); `lay` levels the ground under it;
 * - `race`: the race track: checkpoints along it in point order, laps on a closed path,
 *   one run from the first point to the last on an open one (track.ts). A race road is drawn
 *   with curbs, a start line and arches; a race path that is not a road only gets the arches
 *   and the start line (a race along streets drawn some other way);
 * - `route`: an invisible guide line for the AI: bots driving vehicles follow it (and roads),
 *   and NPC squads with the patrol order walk the one their encounter names. MapMaker shows it dashed;
 * - `river` (map format v72; paths.ts, map/rivers.ts): a river along the path, `width` wide: at load it carves its bed
 *   into the terrain, level or downhill from its first point to its last, and carries water (`river`: how deep).
 */
export const PATH_USES = ['road', 'race', 'route', 'river'] as const;
export type PathUse = (typeof PATH_USES)[number];
/** How NPCs walk a route: round and round (an open route: back to its start, then on again), or there and back. */
export const PATROL_STYLES = ['loop', 'back_and_forth'] as const;
export type PatrolStyle = (typeof PATROL_STYLES)[number];
/**
 * How the curve runs through the points: `smooth` (centripetal, sampled every metre: it never
 * overshoots at sharp or uneven corners) or `classic` (the race track's original curve, kept by
 * tracks made before paths and races were one, so they race exactly as they always did).
 */
export const PATH_CURVES = ['smooth', 'classic'] as const;

/**
 * A track path's settings (absent: these defaults). Race mode's own (laps, start grid, race vehicle, combat) went
 * with it: format v39 drops them (migrate.ts dropRaceSettingsV39), and the schema strips them from anything else.
 */
export const RaceSettings = z.object({
  /** Red-and-white curbs along both edges. */
  curbs: z.boolean().default(true),
  /**
   * Ambient cars: this many NPC-driven vehicles lapping the track in every
   * mode (no team: they run anyone over, and anyone can shoot them up or
   * take the wheel). Wrecked ones come back in the pit lane.
   */
  ambient: z.number().int().min(0).max(12).default(0),
  ambientVehicle: RaceVehicleId,
  /** Where wrecked ambient cars come back (lined up behind it, facing down the road); null: just off the road by the start line. */
  pit: Vec3Tuple.nullable().default(null),
});
export type RaceSettings = z.infer<typeof RaceSettings>;

/**
 * A path drawn in MapMaker: an ordered list of points (a smooth curve through
 * them), open or `closed` (a loop: the last point joins the first), `width`
 * metres wide, with its `uses` (PATH_USES). The points' order is the path's
 * direction: the way a race runs, and the only way traffic goes on a
 * `oneWay` path. Roads: `style`, and `lay`: the ground under it is levelled
 * to the path and painted and its edges blend back into the ground (worked
 * out on load, so moving a path in MapMaker moves the dip with it); a path
 * that doesn't lay keeps its own height (a raised track). Drawn only:
 * nothing collides with a path itself.
 */
export const MapPath = z.object({
  id: z.string().min(1).max(64),
  points: z.array(Vec3Tuple).min(2).max(200),
  /** A loop: the last point joins back to the first ("join ends"). */
  closed: z.boolean().default(false),
  uses: z.array(z.enum(PATH_USES)).min(1).max(3).default(['road']),
  width: z.number().min(0.5).max(30).default(3),
  style: z.enum(PATH_STYLES).default('dirt'),
  lay: z.boolean().default(true),
  /** Traffic only in point order: vehicle bots never drive it the other way, patrols never turn back. */
  oneWay: z.boolean().optional(),
  /** Speed hint for drivers (m/s): bots driving along it keep under it. Absent: none. */
  speed: z.number().min(2).max(80).optional(),
  /** Routes: how NPCs walk it (absent: round a closed path, there and back on an open one). */
  patrol: z.enum(PATROL_STYLES).optional(),
  /** Race settings (absent: the defaults). */
  race: RaceSettings.optional(),
  /** Absent: smooth. */
  curve: z.enum(PATH_CURVES).optional(),
  /**
   * A river's water (v72; the `river` use): how deep it stands over its bed (absent: 0.6 m, wading), its liquid (absent:
   * water) and its current (v79; m/s downstream, absent: none; twice that down a waterfall).
   */
  river: z.object({ depth: z.number().min(0.2).max(6).optional(), liquid: z.enum(LIQUIDS).optional(), current: z.number().min(0).max(4).optional() }).optional(),
});
export type MapPath = z.infer<typeof MapPath>;

/** Sky, distant scenery, ground past the border and haze (see backdrop.ts). */
export const BackdropSchema = z.object({
  sky: z.enum(SKY_IDS),
  scenery: z.enum(SCENERY_IDS),
  ground: z.enum(BACKDROP_GROUNDS),
  haze: z.number().min(0).max(1).default(0.5),
  mist: z.number().min(0).max(1).optional(),
  /** Border just outside the boundary (see border.ts): cliffs, city blocks, an electric fence, forest or shoreline. Absent: none. */
  border: z.enum(BORDER_STYLES).optional(),
  /** Per-side overrides of `border` (north = +Z edge, east = +X edge). */
  borderSides: z
    .object({ north: z.enum(BORDER_STYLES).optional(), east: z.enum(BORDER_STYLES).optional(), south: z.enum(BORDER_STYLES).optional(), west: z.enum(BORDER_STYLES).optional() })
    .optional(),
});

/** Weather (v34; map/weather.ts). */
export const WeatherSchema = z.object({
  fall: z.enum(PRECIPITATION),
  amount: z.number().min(0).max(1),
  wind: z.number().min(0).max(1),
  fog: z.number().min(0).max(1),
  /** Clouds (v64; map/clouds.ts): 0 clear to 1 overcast, drifting with the wind, their shadows on the ground. Absent: from the weather. */
  clouds: z.number().min(0).max(1).optional(),
});

/** Blood on hits and kills: its colour (green for aliens, oil for robots…) and how much. */
export const BLOOD_AMOUNTS = ['off', 'light', 'heavy'] as const;
export const BloodSettings = z.object({
  color: z.string().regex(/^#[0-9a-f]{6}$/).default('#8a0b0b'),
  amount: z.enum(BLOOD_AMOUNTS).default('light'),
});
export const DEFAULT_BLOOD = { color: '#8a0b0b', amount: 'light' } as const;

/** Recommended team layout for team modes: players per team, 2–8 teams (e.g. [2, 2, 2, 12]). */
export const TeamSetup = z.object({
  // Up to 48 a team (v29; 16 before): a large map's own layout (Iron Coast, 24 v 24 and more on dedicated hosts).
  sizes: z.array(z.number().int().min(1).max(48)).min(2).max(8),
});

/**
 * The map's match defaults (v78; map/matchDefaults.ts; QUEUE "Custom match teams" part 3, owner 2026-12-14), set in
 * MapMaker's Map settings → Match defaults: what Custom match starts from when the map is picked. Every field is
 * optional (absent: as before, from the map's modes, its bots and the mode's own score and time); the player can still
 * change everything in Match setup. Only the shape is checked here; applyMatchDefaults keeps what a match can use (a
 * mode the map plays, sizes within the device's limit) and validateMap warns about the rest.
 */
export const MATCH_DEFAULT_SKILLS = ['easy', 'normal', 'hard'] as const;
export const MatchDefaults = z.object({
  /** The mode it opens on (a game mode id the map plays, e.g. core.tdm). */
  mode: ContentId.optional(),
  /** The bots' skill. */
  skill: z.enum(MATCH_DEFAULT_SKILLS).optional(),
  /** Free-for-all and co-op: bots besides the player. */
  bots: z.number().int().min(0).max(127).optional(),
  /**
   * Team names and colours by team order ('' where a team keeps the map's own). How many teams and players on each
   * (bots fill them) is the map's `teamSetup` (Map settings → Teams), already what Custom match starts from.
   */
  teamNames: z.array(z.string().max(24)).max(8).optional(),
  teamColors: z.array(z.union([z.literal(''), z.string().regex(/^#[0-9a-f]{6}$/)])).max(8).optional(),
  /** The owner's team identities by team order (content/teamIdentities.ts ids, '' for none): their emblem and tag. */
  teamEmblems: z.array(z.string().max(24)).max(8).optional(),
  /** The score to win, for `mode` (absent mode: whatever mode is played): set by hand, it no longer follows the size. */
  scoreLimit: z.number().int().min(0).max(5000).optional(),
  /** The time limit in minutes (0: none): set by hand, it no longer follows the size. */
  minutes: z.number().min(0).max(120).optional(),
});
export type MatchDefaults = z.infer<typeof MatchDefaults>;

/**
 * The map's own Player Bots (sim/botSet.ts), for scenarios: names, looks, skills, styles, teams and squads
 * for its PvP bots or, in co-op, the players' side. They play unless the host picks a set of their own.
 * Only the shape is checked here; validateBotSet makes it valid when a match starts (unknown looks: random).
 */
export const MapBotSet = z.object({
  name: z.string().max(40).default('Map bots'),
  fill: z.enum(['random', 'only']).default('random'),
  entries: z
    .array(
      z.object({
        name: z.string().min(1).max(20),
        look: z.string().max(64).optional(),
        skill: z.enum(['easy', 'normal', 'hard']).optional(),
        style: z.enum(['mixed', 'arena', 'tactical']).optional(),
        team: z.number().int().min(0).max(7).optional(),
        squad: z.string().max(16).optional(),
      }),
    )
    .max(96),
});
export type MapBotSet = z.infer<typeof MapBotSet>;

/** Map-wide physics: gravity as a multiple of normal (0.25 = moon, 2 = heavy) and whether long falls hurt. */
export const MapPhysics = z.object({
  gravity: z.number().min(0.2).max(3).default(1),
  fallDamage: z.boolean().default(false),
});
export type MapPhysics = z.infer<typeof MapPhysics>;

/** Map-wide glass settings: how long a shattered pane stays out (null: until the next round). */
export const GlassSettings = z.object({
  respawnSeconds: z.number().min(1).max(600).nullable().default(null),
});
export type GlassSettings = z.infer<typeof GlassSettings>;

// ---------------------------------------------------------------- set pieces (v27)

/**
 * Set pieces (format v27, docs/SET_PIECES_PLAN.md): multi-cell structures placed as one (a carriageway, a skybridge),
 * declarative data made of the ordinary map pieces. A definition is a footprint and a list of parts in the piece's own
 * frame; a placement names one. loadMap expands every placement into its parts (map/setPieces.ts) before geometry,
 * collision, navigation, validation and the budgets see the map; MapMaker keeps the placements (`forEditing`).
 */

/**
 * The material roles a set piece's parts name instead of fixed materials, so the piece re-themes: a role pack
 * (content/styles/<id>.json) maps each to a library material, else the map's theme paints it (stone: walls,
 * trim: trim, floor and paving: floor, roof: roof, wood and metal: solids).
 */
export const SET_PIECE_MATERIAL_ROLES = ['stone', 'trim', 'floor', 'paving', 'roof', 'wood', 'metal'] as const;
export type SetPieceMaterialRole = (typeof SET_PIECE_MATERIAL_ROLES)[number];
/**
 * And the roles no part names: looks rather than materials (the facade rooms wear, the doors' style, the windows' glass),
 * and what the frames of openings in built walls are in (`frames`: a material, in place of the theme's trim).
 */
export const SET_PIECE_ROLES = [...SET_PIECE_MATERIAL_ROLES, 'facade', 'door', 'glass', 'frames'] as const;
export type SetPieceRole = (typeof SET_PIECE_ROLES)[number];

/** What each role is: a material role a library material (and tint), `facade` a facade, `door` a door style, `glass` a glass kind or none. */
export const SetPieceRoleValues = z.object({
  stone: SurfaceStyle.optional(),
  trim: SurfaceStyle.optional(),
  floor: SurfaceStyle.optional(),
  paving: SurfaceStyle.optional(),
  roof: SurfaceStyle.optional(),
  wood: SurfaceStyle.optional(),
  metal: SurfaceStyle.optional(),
  facade: z.enum(FACADES).optional(),
  door: z.enum(DOOR_STYLES).optional(),
  glass: z.enum([...GLASS_KINDS, 'none']).optional(),
  /** (Format v81) the frames of its walls' openings, where they would follow the theme's trim (a block's `frames`). */
  frames: SurfaceStyle.optional(),
});
export type SetPieceRoleValues = z.infer<typeof SetPieceRoleValues>;
export type SetPieceRoleValuesInput = z.input<typeof SetPieceRoleValues>;

/**
 * A look of the player's own (format v47, painting Phase 5): a named set of role values, saved in MapMaker ("Save as
 * my look…") from a set piece's look as it shows. It lives in the player's browser library and, once a placement uses
 * it, in the map's `lookDefs`, so the map plays anywhere. A placement names it in `pack` as it names a shipped role
 * pack. Roles only, so it fits any set piece (painting plan, question 7a); paint on single parts stays with its
 * placement. Its id is `my_<name>` (shipped role packs never start with `my_`).
 */
const LookColour = z.string().regex(/^#[0-9a-f]{6}$/);
const LookTrimKind = z.union([z.object({ role: z.enum(SET_PIECE_MATERIAL_ROLES), shade: LookColour.optional() }).strict(), z.object({ material: ContentId, tint: LookColour.nullable().optional(), shade: LookColour.optional() }).strict()]).optional();
/** The trim of a style of your own: the kinds of editor/buildingTrim.ts TRIM_KINDS (that file reads this one). */
export const LookTrim = z.object({ course: LookTrimKind, plinth: LookTrimKind, skirting: LookTrimKind, sills: LookTrimKind, lintels: LookTrimKind, cornice: LookTrimKind, pilasters: LookTrimKind, damp: LookTrimKind, salt: LookTrimKind, frieze: LookTrimKind }).strict();
export const SetPieceLookId = z.string().regex(/^my_[a-z0-9_]{1,29}$/, 'your own looks are named my_<name> (lower case letters, digits and _, up to 32 characters)');
export const SetPieceLookDef = z.object({
  id: SetPieceLookId,
  displayName: z.string().min(1).max(48),
  roles: SetPieceRoleValues,
  /**
   * (STYLE-TRIM) What it gives a building besides materials, as a shipped style's `building` does
   * (content/styles/README.md): the trim, each kind in a material role or a material of its own, and `upper`, other
   * materials for the storeys above the ground storey. Drawn only.
   */
  building: z.object({ trim: LookTrim.optional(), upper: SetPieceRoleValues.pick({ stone: true, trim: true, floor: true, paving: true, roof: true, wood: true, metal: true }).strict().optional() }).optional(),
});
export type SetPieceLookDef = z.infer<typeof SetPieceLookDef>;
/** How many looks of its own a map may carry. */
export const MAX_MAP_LOOK_DEFS = 32;
/** Set pieces (structures too) a map may carry of its own (`setPieceDefs`). */
export const MAX_MAP_SET_PIECE_DEFS = 64;

/**
 * A set piece's options (format v42): named choices a placement makes in MapMaker's inspector (`overrides.options`),
 * such as a dorm bay's room doors, wide or slim. A part with `when` is in the piece only while every option it names
 * has that value (an option a placement leaves unset is its first choice), so a choice swaps parts in and out. Parts
 * that differ by a choice are added at the end of the list (indices never change: placements hide and paint by index).
 */
export const SetPieceOptionName = z.string().regex(/^[a-z][a-zA-Z0-9]{0,31}$/, 'option names are camelCase, up to 32 characters');
export const SetPieceOptionValue = z.string().regex(/^[a-z0-9_]{1,32}$/, 'option values are 1-32 lower case letters, digits and _');
export const SetPieceOption = z.object({
  name: SetPieceOptionName,
  label: z.string().min(1).max(40),
  /** The first is the default (what a placement that says nothing gets, and every placement made before the option). */
  choices: z
    .array(
      z.object({
        value: SetPieceOptionValue,
        label: z.string().min(1).max(60),
        blurb: z.string().max(240).optional(),
        /** The stone its rooms' Collegiate facade has with this choice (tileOptions.ts FACADE_STONES; optional, no format number). */
        facadeStone: z.enum(FACADE_STONES).optional().catch(undefined),
      }),
    )
    .min(2)
    .max(8),
});
export type SetPieceOption = z.infer<typeof SetPieceOption>;
/**
 * Which options a part is in for: `{ "doors": "slim" }` (absent: always). A list names every choice the part is in for
 * (`{ "walls": ["windows", "door_north"] }`: a banner on a wall that some choices open), map format v49.
 */
const PartWhen = z.record(SetPieceOptionName, z.union([SetPieceOptionValue, z.array(SetPieceOptionValue).min(1).max(8)])).optional();

/** A part's value taken from a role: `{ "role": "stone" }`. */
/** A material left to a role. (Format v69) `storey`: the building storey (its level) the part belongs to, so its storey's style can give the role. */
const MaterialRef = z.object({ role: z.enum(SET_PIECE_MATERIAL_ROLES), storey: z.number().int().min(-8).max(8).optional() });
const PartSurface = z.union([SurfaceStyle, MaterialRef]);

/** A tile part: a TilePlacement in the piece's frame (no id), its surfaces, glass and facade fixed or from a role. */
export const SetPieceTilePart = TilePlacement.omit({ id: true }).extend({
  kind: z.literal('tile'),
  x: z.number().int().min(-64).max(64),
  y: z.number().int().min(-64).max(64),
  z: z.number().int().min(-16).max(16),
  surfaces: z
    .object({ floor: PartSurface.optional(), walls: PartSurface.optional(), solids: PartSurface.optional(), underside: PartSurface.optional(), trim: PartSurface.optional(), roof: PartSurface.optional(), metal: PartSurface.optional() })
    .optional(),
  glass: z.record(EdgeKey, z.union([z.enum(GLASS_KINDS), z.object({ role: z.literal('glass') })])).optional(),
  options: z
    .object({
      layout: z.enum(ROOM_LAYOUTS).optional(),
      floor: z.enum(FLOOR_INSERTS).optional(),
      ceiling: z.enum(CEILINGS).optional(),
      corners: z.enum(CORNERS).optional(),
      facade: z.union([z.enum(FACADES), z.object({ role: z.literal('facade') })]).optional(),
    })
    .optional(),
  when: PartWhen,
});
/** The faces of a block marked as a wall. */
export const WALL_FACES = ['front', 'back', 'left', 'right'] as const;
export type WallFace = (typeof WALL_FACES)[number];
/** Entity parts: a block (its material fixed, from a role, or the theme's), a prop, a door (its style fixed or from a role), a ladder, a light or water, at a position in the piece's frame. */
export const SetPieceBlockPart = BlockEntity.omit({ id: true }).extend({
  material: z.union([ContentId, MaterialRef]).nullable().default(null),
  glass: z.union([z.enum(GLASS_KINDS), z.object({ role: z.literal('glass') })]).optional(),
  /**
   * (STYLE-TRIM) This block is a wall: the copy's style dresses these faces of it with its trim, drawn only
   * (editor/wallTrim.ts). In the block's own frame, before any turn: front is its +z side, back -z, right +x, left -x.
   */
  wall: z.object({ faces: z.array(z.enum(WALL_FACES)).min(1).max(4).refine((f) => new Set(f).size === f.length, 'a face is named twice') }).optional(),
  when: PartWhen,
});
/** A door part; `ref` (v66, a building's door set on the wall's card) makes its id in play `sp_<placement>_d<ref>`. */
export const SetPieceDoorPart = DoorEntity.omit({ id: true }).extend({ style: z.union([z.enum(DOOR_STYLES), z.object({ role: z.literal('door') })]).optional(), ref: z.number().int().min(1).max(9999).optional(), when: PartWhen });
export const SetPiecePart = z.discriminatedUnion('kind', [
  SetPieceTilePart,
  SetPieceBlockPart,
  // `mirrorModel`: the prop placed instead when the piece is mirrored (props mirror in position and facing, not in
  // shape: a one-sided prop, the Classroom Bay's row of three desks, has a twin drawn the other way round). Only
  // shipped pieces carry it (MapMaker's "Make set piece" makes none), so maps stay readable as they were.
  PropEntity.omit({ id: true }).extend({ mirrorModel: ContentId.optional(), when: PartWhen }),
  SetPieceDoorPart,
  LadderEntity.omit({ id: true }).extend({ when: PartWhen }),
  LightEntity.omit({ id: true }).extend({ when: PartWhen }),
  // A body of water (St. Jasper's pool, docs/map-briefs/st_johns): only shipped pieces have one. MapMaker's "Make set
  // piece" leaves water out (editor/setPieceEdit.ts PART_KINDS), so no map's own piece carries it and maps stay as
  // readable as they were (no format change).
  WaterEntity.omit({ id: true }).extend({ when: PartWhen }),
]);
export type SetPiecePart = z.infer<typeof SetPiecePart>;
/** The kinds of map piece a set piece is made of. */
export const SET_PIECE_PART_KINDS = ['tile', 'block', 'prop', 'door', 'ladder', 'light', 'water'] as const;

/** Where a piece meets what is built round it: a side of one of its cells, on one of its levels, facing out of its footprint. */
export const SetPiecePort = z.object({
  side: z.enum(['N', 'E', 'S', 'W']),
  cell: z.tuple([z.number().int(), z.number().int()]),
  level: z.number().int(),
  /** `door`: a doorway; `opening`: open (an arch, a passage's end, open floor). */
  kind: z.enum(['door', 'opening']),
});
export type SetPiecePort = z.infer<typeof SetPiecePort>;

/** A note for logic and MapMaker on some of a piece's parts (inert in play): `doorPair`, two doors that belong together; `spot`, a place (cover, a lookout). */
export const SetPieceMarker = z.object({
  name: z.string().regex(/^[a-z0-9_]{1,32}$/),
  kind: z.enum(['doorPair', 'spot']),
  parts: z.array(z.number().int().min(0).max(1023)).min(1).max(16),
});
export type SetPieceMarker = z.infer<typeof SetPieceMarker>;

/** Set piece ids: `setpiece.<name>` for the shipped ones (content/setpieces/), `local.<name>` for one a map carries. */
export const SetPieceDefId = z.string().regex(/^(setpiece|local)\.[a-z0-9_]{1,40}$/, 'set piece ids look like "setpiece.name" (shipped) or "local.name" (one a map carries)');

// ---------------------------------------------------------------- buildings (v60)

/**
 * Buildings made of parts (format v60; MapMaker's Build tool, docs/MAPMAKER_BUILD_TOOL.md section 4): a set piece whose
 * definition also carries `building`, the stored choices on the 4 m bay grid (half an 8 m cell; a storey is a 4 m level).
 * Only choices are stored (decision 2): floor bays, the edges a player set (inner walls, openings, an outline edge left
 * open), stairs. Outline walls, the roof, corners and ports are derived (editor/building.ts deriveBuilding), and the
 * piece's `footprint`, `ports` and `parts` are always written from it, so a reader that knows only parts plays it.
 * Phases 2-4 add rules (corner joins, roofs from the footprint, styles, linked copies) to this data, never a second way
 * of storing a building.
 */
/** A bay in the building's own frame: "bx,by" (bay (0, 0) is the anchor cell's south-west quarter). */
export const BayKey = z.string().regex(/^-?\d{1,2},-?\d{1,2}$/, 'bay keys look like "0,0"');
/** A side of a bay: "bx,by:N|E|S|W" (the bay inside the building; between two of its bays, the one whose N or E side it is). */
export const BayEdgeKey = z.string().regex(/^-?\d{1,2},-?\d{1,2}:[NESW]$/, 'bay edge keys look like "0,0:N"');
/** What a bay edge can be: an edge style (a wall, an opening, a railing) or `open` (an outline edge left without a wall). */
export type BuildingEdgeStyle = Exclude<(typeof EDGE_STYLES)[number], 'auto'>;
export const BUILDING_EDGE_STYLES = EDGE_STYLES.filter((s): s is BuildingEdgeStyle => s !== 'auto') as unknown as readonly [BuildingEdgeStyle, ...BuildingEdgeStyle[]];
/**
 * Where an opening sits on its wall (question 2a): the middle of the bay edge (the default, a plain style id), or the
 * bay corner at the edge's east (N and S sides) or north (E and W sides) end, so it spans this edge and the next one
 * along (today's 8 m tiles' centred doors, windows and wide arches land where they are).
 */
/**
 * (Format v66, MapMaker 2c "Openings on the wall": docs/MAPMAKER_SHELL.md) the door hung in a doorway, set on the wall's
 * card: its kind (a door look), how it opens and its logic. Absent fields are the derived door's own (the building's
 * door look, closed, unlocked, opening as you walk up). `ref` names it in play: its id is `sp_<placement>_d<ref>`
 * (map/setPieces.ts), so logic and a button can open it whatever else in the building changes.
 */
/** A style's id as a building names it (a role pack's, or a look of the map's own: `my_<name>`). */
const StyleId = z.string().regex(/^[a-z0-9_]{2,40}$/);
/** (Format v69) a derived building part's address: `<storey>:<what>:<where>`, with `#n` for the nth part made there. */
export const PartAddress = z.string().regex(/^-?\d{1,2}:[a-z]{2,8}:[a-zA-Z0-9,.-]{1,24}(#\d{1,3})?$/);
/**
 * (Format v80) The most addresses a building, or one copy of it, may hold paint on, and leave out: more than any building
 * has. (At most 1,024 parts, 17 of them slabs of at most 1,024 bays, each bay an address of its own: under 18,500.)
 */
export const MAX_HELD_ADDRESSES = 32_768;
const fewEnough = (r: Record<string, unknown>): boolean => Object.keys(r).length <= MAX_HELD_ADDRESSES;
const TOO_MANY = `at most ${MAX_HELD_ADDRESSES} painted parts and bays`;
/** (Format v80) the number a building's own prop or light goes by (BuildingData `things`), and the highest there is. */
export const MAX_THING_NUMBER = 9999;
const ThingRef = z.number().int().min(1).max(MAX_THING_NUMBER);
export const BuildingDoor = z.object({
  kind: z.enum(DOOR_STYLES).optional(),
  /** (Format v82) What it has other than its kind comes with. */
  parts: DoorParts.optional(),
  locked: z.boolean().optional(),
  startOpen: z.boolean().optional(),
  /** Opened by pressing E (the door's `auto` off). Absent: it opens as you walk up. */
  press: z.boolean().optional(),
  team: TeamFilter,
  ref: z.number().int().min(1).max(9999).optional(),
});
export type BuildingDoor = z.infer<typeof BuildingDoor>;
/**
 * An edge's choice: a style, or (an object) a style with its anchor (`corner`, question 2a) and, in a doorway, its door
 * (v66; before v66 the object form always had `anchor`).
 */
export const BuildingEdge = z.union([z.enum(BUILDING_EDGE_STYLES), z.object({ style: z.enum(BUILDING_EDGE_STYLES), anchor: z.literal('corner').optional(), door: BuildingDoor.optional() })]);
export type BuildingEdge = z.infer<typeof BuildingEdge>;
/**
 * The edge styles a door hangs in: a doorway with a leaf of its own (editor/building.ts DOOR_LEAF). (A Room doorway,
 * `door_room`, is one without: a door hangs in it where the edge says so, with `door`.)
 */
export const DOOR_EDGE_STYLES = ['door', 'door_arched', 'door_gothic', 'door_round'] as const;
const OWN_EDGE_STYLES = BUILDING_EDGE_STYLES.filter((s) => !(DOOR_EDGE_STYLES as readonly string[]).includes(s)) as unknown as readonly [BuildingEdgeStyle, ...BuildingEdgeStyle[]];
/**
 * (Format v80; docs/MAPMAKER_BLOCKS.md 1.3) What stands on a bay side of one copy of a structure alone, whatever the others
 * have there: `wall`, an opening, or `open` (nothing). `inner`: a side between two of the building's bays; without it an
 * outer one. (The key alone doesn't tell: a room added beside it makes an outer side an inner one, and the copy's
 * change then has no wall any more.) Never a door: its number in play must be nobody else's.
 */
export const OwnEdge = z.union([z.enum(OWN_EDGE_STYLES), z.object({ style: z.enum(OWN_EDGE_STYLES), anchor: z.literal('corner').optional(), inner: z.literal(true).optional() })]);
export type OwnEdge = z.infer<typeof OwnEdge>;
/** (Format v80) The most walls and openings one copy may hold of its own: more than a building can have (1,024 parts, taken out and put in). */
export const MAX_OWN_EDGES = 4096;
/**
 * Stair kinds. (MapMaker 2b, fitted stairs) each fits a socket of bays: straight, ramp, L and U a 1 × 2-bay socket (the
 * bottom bay and the next in `dir`), spiral and ladder one bay. Where it arrives: straight and ramp straight on past the
 * top, L to the right of the top bay, U back behind the bottom bay, spiral and ladder the bay on its `dir` side.
 * (v67) `turn: 'left'` mirrors an L, U or spiral; `long` gives a straight stair or ramp a 1 × 3-bay socket.
 */
export const STAIR_KINDS = ['straight', 'l', 'u', 'spiral', 'ladder', 'ramp'] as const;
/** (v67) Stair looks besides the default stone. */
export const STAIR_LOOKS = ['wood', 'metal'] as const;
export const BuildingStair = z.object({
  kind: z.enum(STAIR_KINDS),
  /** Its bottom bay; a straight stair, ramp, L or U also takes the next bay in `dir` (a 1 × 2 bay socket), a spiral or ladder only this one. */
  bay: BayKey,
  /** The way it climbs. */
  dir: z.enum(['N', 'E', 'S', 'W']),
  /** Storeys it climbs (one flight each). */
  storeys: z.number().int().min(1).max(8).default(1),
  /** (v67) An L, U or spiral turning left instead of right (its socket and where it arrives mirrored). */
  turn: z.literal('left').optional(),
  /** (v67) A straight stair or ramp over three bays instead of two (shallower). */
  long: z.literal(true).optional(),
  /** (v67) A straight stair steps off to this side at its top, from a landing in its top bay (absent: straight on). */
  exit: z.enum(['left', 'right']).optional(),
  /** (v67) A straight stair or ramp two bays wide: its flight also takes the column of bays to the right of `dir`. */
  wide: z.literal(true).optional(),
  /** (v67) What it is made of (absent: stone). */
  look: z.enum(STAIR_LOOKS).optional(),
  /** (v67) Open treads on two stringers instead of a solid block to the floor (flights only). */
  open: z.literal(true).optional(),
  /** (v67) Handrails along its flights and landing. */
  rails: z.literal(true).optional(),
});
export type BuildingStair = z.infer<typeof BuildingStair>;
/**
 * Post looks (format v63; docs/STRUCTURE_DESIGNER.md section 18): `square` a plain square post, `round` a column (a
 * fluted shaft on a plinth, a capital at its top), `quoin` stone quoins up an outside corner, `timber` a dark wooden
 * post, `pillar` a square pillar on a plinth with a capital.
 */
export const POST_LOOKS = ['square', 'round', 'quoin', 'timber', 'pillar'] as const;
export type PostLook = (typeof POST_LOOKS)[number];
/**
 * (Format v75, decks and steps: docs/MAPMAKER_BUILD_TOOL.md "Decks and steps") A deck: a bay's own floor raised to
 * `height` metres over its storey's floor (a lookout, a scaffold's planks, a stage), on thin legs, railed on its open
 * sides. With `steps` the bay holds a flight instead: it climbs from `steps.from` to `height` toward `steps.dir`, across
 * the bay, and arrives on the bay beyond (a deck at that height, or at 4 m the next storey's floor). One per bay.
 */
export const DECK_HEIGHTS = [0.5, 1, 1.5, 2, 2.5, 3] as const;
export const SEAT_KINDS = ['full', 'left', 'right', 'passage_left', 'passage_right'] as const;
export type SeatKind = (typeof SEAT_KINDS)[number];
export const BuildingDeck = z.object({
  bay: BayKey,
  height: z.number().min(0.5).max(4).multipleOf(0.5),
  /**
   * (Format v76) `seats`: the flight is rows of seats (risers of 0.5 m, a metre deep: a stand's tiers), solid to the
   * floor: `full` across the whole bay, `left` or `right` with an aisle stair 1.2 m wide on that side of the climb.
   * (Format v77) `passage_left` or `passage_right`: a passage 1.6 m wide on that side of the climb, at the floor and 3 m
   * high, roofed by the rows that rise over it; the rest of the bay (2.4 m) is an aisle stair. Two bays side by side,
   * passages together, make a vomitorium: a way 3.2 m wide out through a stand, under its top rows.
   */
  steps: z.object({ from: z.number().min(0).max(3.5).multipleOf(0.5), dir: z.enum(['N', 'E', 'S', 'W']), seats: z.enum(SEAT_KINDS).optional() }).optional(),
});
/**
 * (Format v76, floor holes: docs/MAPMAKER_BUILD_TOOL.md "Seats and floor holes") A hole in part of a bay's floor: the
 * bay's quarters (2 x 2 m each, by the bay's corner they sit in) whose floor is cut out. All four is `noFloor`.
 */
export const FLOOR_QUARTERS = ['SW', 'SE', 'NW', 'NE'] as const;
export type FloorQuarter = (typeof FLOOR_QUARTERS)[number];
export const BuildingFloorHole = z.object({ bay: BayKey, at: z.array(z.enum(FLOOR_QUARTERS)).min(1).max(3) });
export type BuildingFloorHole = z.infer<typeof BuildingFloorHole>;
export type BuildingDeck = z.infer<typeof BuildingDeck>;
export const BuildingStorey = z.object({
  /** Its level, from the placement's level. */
  z: z.number().int().min(-8).max(8),
  bays: z.array(BayKey).max(1024),
  edges: z.record(BayEdgeKey, BuildingEdge).optional(),
  stairs: z.array(BuildingStair).max(32).optional(),
  /**
   * (Format v62, free building: docs/STRUCTURE_DESIGNER.md section 16) bays with no floor slab: a wall, an opening or a
   * ceiling standing on open ground, or a room's floor taken out with its walls and ceiling kept.
   */
  noFloor: z.array(BayKey).max(1024).optional(),
  /** (Format v62) bays with a ceiling put there by hand (the Ceiling or Roof part), where the derived rule gives none. */
  ceiling: z.array(BayKey).max(1024).optional(),
  /** (Format v62) bays whose derived ceiling (a room's, or the roof over it) is taken out. */
  noCeiling: z.array(BayKey).max(1024).optional(),
  /**
   * (Format v70, supports per bay: docs/MAPMAKER_SUPPORTS_LADDERS.md part A) bays of this storey whose supports are
   * off: where such a bay hangs (no storey of the building under it) no post or beam is made for it; a post on a
   * corner it shares with a hanging bay whose supports are on stays. Kept under the building's Supports switch.
   */
  noSupports: z.array(BayKey).max(1024).optional(),
  /** (Format v75) decks and flights of steps, one per bay (BuildingDeck). */
  decks: z.array(BuildingDeck).max(256).optional(),
  /** (Format v76) holes in part of a bay's floor, one entry per bay (BuildingFloorHole). */
  holes: z.array(BuildingFloorHole).max(256).optional(),
  /**
   * (Format v63, posts: docs/STRUCTURE_DESIGNER.md section 18) posts by bay corner ("bx,by": the south-west corner of
   * bay bx,by): where walls meet a post comes by itself in the building's look; a look here changes that one post,
   * `none` takes it off; on a corner where no walls meet, a look stands a post there (the Post part).
   */
  posts: z.record(BayKey, z.enum(['none', ...POST_LOOKS] as const)).optional(),
  /** (Format v69; docs/MAPMAKER_DRESS.md) this storey's style: its walls, floor and posts wear it over the building's. */
  style: StyleId.optional(),
});
export type BuildingStorey = z.infer<typeof BuildingStorey>;
/**
 * Roofs: `flat` (with a parapet, question 4a) and `none`; (MapMaker 2b, the solid wedge) `gable`, `hip`, `lean_to` and
 * `cone` (a dome) over each rectangle of the roofed bays. A v60-v63 map stores them as drawn then (flat)
 * until the building is next edited.
 */
export const ROOF_KINDS = ['flat', 'none', 'gable', 'hip', 'lean_to', 'cone'] as const;
/** (Format v65) the adapting rules a building can turn off (BuildingData.off). */
export const ADAPT_RULES = ['ceilings', 'supports', 'rails'] as const;
export type AdaptRule = (typeof ADAPT_RULES)[number];
export const BuildingData = z.object({
  /**
   * The structure's style (in the format since v60, written since v69; docs/MAPMAKER_DRESS.md): the role pack or look of
   * the map's own that every copy wears, where a copy names none itself (its `pack`). Absent: the map theme's.
   */
  style: StyleId.optional(),
  /** (Format v69) Materials across the structure ("all its stone"): role values over its style's, under a copy's own. */
  roles: SetPieceRoleValues.optional(),
  /**
   * (Format v69) paint on single parts, by the part's address (editor/building.ts `partAddresses`: its storey, what it
   * is, its bay or bay side: "1:wall:h3,2"), never its number, so paint stays on its part through any edit. Derivation
   * writes it into the parts, so a reader that knows only parts plays it. A floor, ceiling or roof slab is painted a
   * bay at a time: a slab splits only where its bays' paint differs.
   */
  paint: z.record(PartAddress, SurfaceStyle).refine(fewEnough, TOO_MANY).optional(),
  /** (Format v69) parts left out, by address: derivation makes none there. */
  hide: z.array(PartAddress).max(MAX_HELD_ADDRESSES).optional(),
  roof: z.enum(ROOF_KINDS).default('flat'),
  /** (Format v63) the look of the posts that come by themselves where walls meet (absent: from the style, else square); `none`: no posts but the ones put there by hand. */
  posts: z.enum(['none', ...POST_LOOKS] as const).optional(),
  storeys: z.array(BuildingStorey).min(1).max(16),
  /**
   * (Format v65, MapMaker 2b: docs/MAPMAKER_SHELL.md "Adapting") adapting rules turned off for this building: `ceilings`
   * (rooms get a ceiling only where one is put by hand), `supports` (no posts under a storey standing in the air),
   * `rails` (no rails round a stairwell). Absent: every rule on. The corner posts' switch is `posts: "none"`.
   */
  off: z.array(z.enum(ADAPT_RULES)).max(8).optional(),
  /**
   * (Format v68; docs/MAPMAKER_BUILD_TOOL.md "Plinth and porch steps") how far its ground floor stands over the ground
   * outside (m, 0.25 m steps): a solid base under the ground storey from that far below the datum, and steps from every
   * ground-storey doorway, arch and open side down to it. Its copies' datum is that much over the ground (Snap and the
   * Fit pad go by the ground at the foot of the steps). Not with a basement. Absent: the floor on the ground, as before.
   */
  plinth: z.number().min(0.25).max(1.5).multipleOf(0.25).optional(),
  /** A derived part frozen by hand (phase 2). */
  pins: z.record(z.string().max(64), z.unknown()).optional(),
  /**
   * (Format v61; docs/STRUCTURE_DESIGNER.md section 7) props and lights that belong to the structure: every copy has
   * them. As set-piece parts carry them (no id), `position` in the parts' frame (metres from the anchor cell's centre,
   * y from the datum). Derivation appends them to the parts, so a reader that knows only parts plays them.
   *
   * (Format v80) Each goes by a number of its own on every copy (editor/building.ts thingNumbers): its `ref`, or its
   * place in the list, counted from 1, where it has none. In play it is `sp_<placement>_t<number>` and its address
   * `0:thing:<number>`, whatever the walls round it are. `lastThing`: the highest number given so far, where the one
   * that had it is gone, so that no other takes a name that logic or a copy may still use.
   */
  things: z.array(z.union([PropEntity.omit({ id: true }).extend({ ref: ThingRef.optional() }), LightEntity.omit({ id: true }).extend({ ref: ThingRef.optional() })])).max(256).optional(),
  lastThing: ThingRef.optional(),
  /** (Format v61) how many times the structure was saved (Structure Designer, question 4). */
  rev: z.number().int().min(0).max(100000).optional(),
  /** (Format v61) the thumbnail's camera angle (radians): yaw and pitch only; no image is stored. */
  thumb: z.object({ yaw: z.number().min(-Math.PI * 2).max(Math.PI * 2), pitch: z.number().min(-Math.PI / 2).max(Math.PI / 2) }).optional(),
});
export type BuildingData = z.infer<typeof BuildingData>;
export type BuildingDataInput = z.input<typeof BuildingData>;

/** A set piece's definition (content/setpieces/<family>.json, or a map's own `setPieceDefs`). */
export const SetPieceDefinition = z.object({
  id: SetPieceDefId,
  displayName: z.string().min(1).max(60),
  family: z.string().regex(/^[a-z0-9_]{1,32}$/),
  /** Palette group in MapMaker's Set pieces tab. */
  category: z.string().min(1).max(40),
  blurb: z.string().max(240).optional(),
  /** The role packs it suits (content/styles/<id>.json): MapMaker offers it with these. */
  packs: z.array(z.string().regex(/^[a-z0-9_]{2,32}$/)).max(32).default([]),
  /** What it claims on the grid: these cells (dx, dy) on every level from levels[0] to levels[1] (dz). */
  footprint: z.object({
    cells: z.array(z.tuple([z.number().int().min(-32).max(32), z.number().int().min(-32).max(32)])).min(1).max(256),
    levels: z.tuple([z.number().int().min(-8).max(8), z.number().int().min(-8).max(8)]),
  }),
  /** `free`: it can be placed mirrored (east and west swapped); `none`: it can't (an asymmetric tile in it has no mirrored twin). */
  mirror: z.enum(['free', 'none']).default('free'),
  /** Its own value for a role no pack gives (else the theme's). */
  roles: SetPieceRoleValues.optional(),
  ports: z.array(SetPiecePort).max(256).default([]),
  parts: z.array(SetPiecePart).min(1).max(1024),
  markers: z.array(SetPieceMarker).max(64).optional(),
  /** Choices a placement makes (format v42; parts name them in `when`). */
  options: z.array(SetPieceOption).max(8).optional(),
  /** (Format v60) a building made of parts: the choices its footprint, ports and parts are derived from (BuildingData). */
  building: BuildingData.optional(),
});
export type SetPieceDefinition = z.infer<typeof SetPieceDefinition>;
export type SetPieceDefinitionInput = z.input<typeof SetPieceDefinition>;

/**
 * A placement's id. Its parts are `sp_<id>_<part index>` (map/setPieces.ts; a building's named door `sp_<id>_d<ref>`, its
 * own props and lights `sp_<id>_t<number>`), so it is at most 48 characters: with at most 1024 parts that keeps every
 * part's id a StableId (64).
 */
export const SetPieceId = z.string().regex(/^[A-Za-z0-9_-]{4,48}$/, 'set piece IDs must be 4-48 chars of [A-Za-z0-9_-]');

/** A placed set piece (v27): the piece, its anchor cell and level, its turn (clockwise quarter turns, after the mirror), and how it is themed. */
export const SetPiecePlacement = z.object({
  id: SetPieceId,
  piece: SetPieceDefId,
  x: z.number().int().min(-MAX_TILE_CELL).max(MAX_TILE_CELL),
  y: z.number().int().min(-MAX_TILE_CELL).max(MAX_TILE_CELL),
  z: z.number().int().min(-MAX_TILE_LEVEL).max(MAX_TILE_LEVEL),
  rotation: Rotation.default(0),
  /** East and west swapped (in the piece's own frame, before the turn), in place over the same footprint. */
  mirror: z.boolean().default(false),
  /**
   * (Format v60) a half-cell offset in bays, east and north on the map (after the turn), so a building sits on any 4 m
   * bay: its parts move 4 m per bay; its footprint claims every cell they reach. Absent: [0, 0].
   */
  bay: z.tuple([z.number().int().min(0).max(1), z.number().int().min(0).max(1)]).optional(),
  /**
   * (Format v61; docs/STRUCTURE_DESIGNER.md section 7) metres over level `z` its datum (ground level) stands: the datum
   * is z × 4 + lift, written to 0.05 m. Expansion raises every part but tiles (which stand on whole levels) by it.
   * Absent: 0.
   */
  lift: z.number().min(0).max(3.95).optional(),
  /** (Format v61) MapMaker's placing choice, for re-seating when the terrain changes; play reads only `z` and `lift`. */
  seat: z.union([z.object({ mode: z.literal('snap'), at: z.enum(['average', 'lowest']) }), z.object({ mode: z.literal('free') })]).optional(),
  /**
   * (Format v61) how the ground meets it, worked out when the map loads (map/structureGround.ts), never stored in the
   * terrain: `fit` a pad eased into the hill, `cut` only lowered under it, `none` (absent) the terrain left as made.
   */
  ground: z.enum(['fit', 'cut', 'none']).optional(),
  /** The role pack that themes it (content/styles/<id>.json); absent: the one for the map's theme, if any. */
  pack: z.string().regex(/^[a-z0-9_]{2,32}$/).optional(),
  /**
   * (Format v44) the material family its tunnel parts are drawn in (the tunnel kit: `brick`, `mine`…), as a placed
   * tile's `family`: the same shapes and collision, the family's materials and trim. Absent: each part's own. Parts
   * that don't come in it are left as they are.
   */
  family: z.string().regex(/^[a-z][a-z0-9_]*$/).max(32).optional(),
  /**
   * (Format v54) walls of its tile parts breakable, as a placed tile's `breakWalls`: every one, or (format
   * v81) only its `sides`, cell sides of the piece's own frame, "dx,dy,dz:S" before its turn and mirroring. So they stay
   * the same walls however the copy stands, and whichever of two parts in a cell an option picks.
   */
  breakWalls: BreakWalls.optional(),
  /**
   * Small per-placement tweaks: a role's value, parts left out (by index), and (format v41) paint on single parts by
   * index: a tile part's surfaces (`{ "walls": … }`) or a block part's material (`{ "material": …, "tint": … }`). Paint
   * wins over the role and the look (MapMaker's Structure paint, "This surface only"). And (format v42) the piece's
   * options it sets (`{ "doors": "slim" }`).
   *
   * (Format v80; docs/MAPMAKER_BLOCKS.md 1.3) What a copy of a structure holds of its own ("Only this copy"): walls and
   * openings by storey and bay side (`edges`), paint and parts left out by the part's address, as the building holds
   * its own (BuildingData `paint`, `hide`). They count over the building's; one whose wall or part is gone does nothing.
   * Part numbers on a building are from maps before v80 (they move as its walls change).
   */
  overrides: z
    .object({
      roles: SetPieceRoleValues.optional(),
      hide: z.array(z.union([z.number().int().min(0).max(1023), PartAddress])).max(MAX_HELD_ADDRESSES).optional(),
      paint: z
        .record(z.string().regex(/^((0|[1-9]\d{0,3})|-?\d{1,2}:[a-z]{2,8}:[a-zA-Z0-9,.-]{1,24}(#\d{1,3})?)$/, 'a part\'s number ("0" to "1023") or its address ("0:wall:h0,0")'), z.union([SurfaceStyle, TileSurfaces]))
        .refine(fewEnough, TOO_MANY)
        .optional(),
      edges: z
        .record(z.string().regex(/^(0|-?[1-8])$/, 'a storey: "0", "1", "-1"'), z.record(BayEdgeKey, OwnEdge))
        .refine((r) => Object.values(r).reduce((n, o) => n + Object.keys(o).length, 0) <= MAX_OWN_EDGES, `at most ${MAX_OWN_EDGES} walls and openings of its own`)
        .optional(),
      /** (Format v42) the piece's options this placement sets (its `options`; one left out is its first choice). */
      options: z.record(SetPieceOptionName, SetPieceOptionValue).optional(),
    })
    .optional(),
});
export type SetPiecePlacement = z.infer<typeof SetPiecePlacement>;

/**
 * A group (v31; MapMaker → Group, Ctrl+G; editor/groups.ts): things selected, moved, turned, mirrored and duplicated
 * as one. Its members are ids of the map's own tiles, entities and set-piece placements; each is in one group at most.
 * MapMaker only: play ignores groups.
 */
export const MapGroup = z.object({
  id: StableId,
  /** What MapMaker calls it ("West base"); absent: "Group". */
  name: z.string().min(1).max(40).optional(),
  /** Its own things; those of the groups that lie in it are listed there. */
  members: z.array(StableId).max(2048),
  /** (Format v81; docs/MAPMAKER_BLOCKS.md 3.2) The group it lies in (map/groupTree.ts: a link that leads nowhere counts as none). */
  in: StableId.optional(),
  /**
   * (The same step) What furnished the room its things are (Dress room): the room type, how full and which arrangement;
   * the middle of the room's floor, how it is turned and its size, x and z before the turn (m).
   */
  from: z
    .object({
      /** A room type of Dress room's (map/dressing.ts ROOM_TYPES), or a kind a later game has. */
      room: z.string().regex(/^[a-z][a-z0-9_.]{1,63}$/),
      density: z.enum(['sparse', 'normal', 'full']).optional(),
      roll: z.number().int().min(0).max(100000).optional(),
      at: Vec3Tuple,
      yaw: z.number().min(-Math.PI - 1e-3).max(Math.PI + 1e-3).default(0),
      size: z.tuple([z.number().min(0).max(4096), z.number().min(0).max(4096)]),
    })
    .optional(),
  /** (The same step) Something in it was changed by hand since. */
  own: z.literal(true).optional(),
});
export type MapGroup = z.infer<typeof MapGroup>;

/**
 * A note pin (v31; MapMaker's Note tool, J; editor/notes.ts): a note for the map's makers ("the sniper line from B is
 * too long"), pinned at a point (world metres). Shown in MapMaker only, never in play.
 */
export const EditorNote = z.object({
  id: StableId,
  position: Vec3Tuple,
  text: z.string().min(1).max(500),
});
export type EditorNote = z.infer<typeof EditorNote>;

/**
 * A bot hint (v33; MapMaker's Bot hints tool, Y; map/botHints.ts; docs/BOTS.md, "Bot hints (map data)"): a place the
 * map's maker marks for bots, on top of what bots work out for themselves (the computed spots stay the default).
 * - `choke`: a chokepoint (a doorway, a bridge, a gap between buildings) worth holding or pushing through;
 * - `sniper`: a long-sight spot to hold, watching `yaw`;
 * - `camp`: a tucked-in spot to hold, watching `yaw`;
 * - `staging`: where a side gathers before a push (to wait for each other);
 * - `jump`: a jump a player can make, from `position` to `to` (both on the ground).
 * `position` is on the ground (world metres). `yaw` (radians, as a spawn's: 0 north) is the way to watch or go; absent:
 * no particular way (a jump runs from `position` to `to`). `radius` (m): how far round the spot counts. `team`
 * (a faction id, as a spawn's): only that team's bots use it; absent: every side's.
 */
export const BOT_HINT_KINDS = ['choke', 'sniper', 'camp', 'staging', 'jump'] as const;
export const BotHint = z
  .object({
    id: StableId,
    kind: z.enum(BOT_HINT_KINDS),
    position: Vec3Tuple,
    yaw: z.number().finite().optional(),
    radius: z.number().finite().min(0.5).max(40),
    team: z
      .string()
      .regex(/^[a-z0-9_.]{2,64}$/)
      .optional(),
    /** A jump's landing (jump links only). */
    to: Vec3Tuple.optional(),
  })
  .refine((h) => (h.kind === 'jump') === (h.to !== undefined), { message: 'a jump link has a `to`, and only a jump link does', path: ['to'] });
export type BotHint = z.infer<typeof BotHint>;
export type BotHintKind = (typeof BOT_HINT_KINDS)[number];

export const MapDocument = z.object({
  format: z.literal(MAP_FORMAT),
  formatVersion: z.literal(MAP_FORMAT_VERSION),
  metadata: MapMetadata,
  classicStructure: ClassicStructure,
  entities: z.array(MapEntity).max(MAP_MAX_ENTITIES),
  /** NPC factions. Empty means the default enemy faction ("Syndicate"). */
  factions: z.array(Faction).max(MAX_FACTIONS).default([]),
  /** Scenario logic: variables, timers, objectives and WHEN -> IF -> DO rules. */
  logic: ScenarioLogic.default({ variables: [], timers: [], objectives: [], rules: [] }),
  /** Outdoor terrain (grass, dirt, stone… with hills and cliffs), or none. */
  terrain: Terrain.nullable().default(null),
  /** Walls round the play area, or none. */
  bounds: MapBounds.nullable().default(null),
  /** The playable area drawn inside them (v84, MapPlayArea), or none: the rectangle. */
  playArea: MapPlayArea.optional(),
  /** Paths: roads, streets and trails, the race track and AI routes (PATH_USES). Absent: none. */
  paths: z.array(MapPath).max(64).optional(),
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
  /** Match defaults (v78, MatchDefaults): what Custom match starts from on this map. Absent: from its modes and bots. */
  matchDefaults: MatchDefaults.optional(),
  /**
   * Which looks the map's random bots wear, and so their names (content/botNames.ts): character groups and/or
   * name themes, e.g. ["soldiers"] for a D-Day map. Absent or empty: every look. The host can change it (Match
   * setup, the pause menu, server rules). Absent from older maps: they load unchanged (no migration needed).
   * Unknown ids are left out when a match starts (validBotCast) and flagged by validateMap.
   */
  botCast: z.array(z.string().min(1).max(24)).max(8).optional(),
  /**
   * The map's default weapon set (v28; sim/weaponSets.ts, content/weapon-sets.json: military, scifi, medieval, chaos,
   * mixed), set in MapMaker's Map properties: what a match here spawns with and its pickups hold, unless the host picks
   * another. Absent: Standard (the mode's own loadout, pickups as placed). An id this build has no set for plays
   * Standard and is flagged by validateMap.
   */
  weaponSet: z.string().regex(/^[a-z][a-z0-9_]{1,23}$/, 'weapon set ids look like "military"').optional(),
  /**
   * The map's combat rules (v56; sim/combatRules.ts, GUNPLAY G5), set in MapMaker's Map settings: headshots, ammo,
   * reloads, bullets through walls, damage and health scales, each one a default the host may change in Match Setup.
   * Absent (or a knob absent): the standard.
   */
  combatRules: z
    .object({
      headshots: z.enum(HEADSHOT_RULES).optional(),
      ammo: z.enum(AMMO_RULES).optional(),
      reloads: z.boolean().optional(),
      wallPenetration: z.boolean().optional(),
      damageScale: z.union([z.literal(0.5), z.literal(1), z.literal(1.5), z.literal(2)]).optional(),
      healthScale: z.union([z.literal(0.5), z.literal(1), z.literal(1.5), z.literal(2)]).optional(),
    })
    .optional(),
  /**
   * Its ambience bed (v57; map/ambience.ts, sound pass 2): a quiet looped bed of the place, or "none". Absent: by its
   * theme, sky and scenery (ambienceFor). Set in MapMaker's Map settings.
   */
  ambience: z.enum([...AMBIENCE_IDS, 'none']).optional(),
  /**
   * Its indoor bed (v59; map/ambience.ts): under a roof the outdoor bed fades down and this one fades in, or "none".
   * Absent: none (the outdoor bed a third lower under a roof). Set in MapMaker's Map settings (Ambience → Indoors).
   */
  indoorAmbience: z.enum([...INDOOR_AMBIENCE_IDS, 'none']).optional(),
  /** Content packs this map needs, beyond the always-present core pack. */
  dependencies: z.array(z.object({ pack: ContentId, version: z.string().max(32) })).max(MAX_MAP_DEPENDENCIES).default([]),
  /**
   * Set pieces placed as one (v27): each expands into its parts when the map is loaded for play (map/setPieces.ts).
   * The entity and tile caps count these placements, not their parts. Absent: none.
   */
  setPieces: z.array(SetPiecePlacement).max(1024).optional(),
  /** Set pieces this map defines itself (v27, `local.*`: saved from a selection in MapMaker), so it plays anywhere. Absent: none. */
  setPieceDefs: z.array(SetPieceDefinition).max(MAX_MAP_SET_PIECE_DEFS).optional(),
  /** Looks of the player's own its set pieces use (v47, `my_*`: saved in MapMaker), so it plays anywhere. Absent: none. */
  lookDefs: z.array(SetPieceLookDef).max(MAX_MAP_LOOK_DEFS).optional(),
  /** MapMaker's groups (v31): things kept together while editing. Absent: none. Play ignores them. */
  groups: z.array(MapGroup).max(1024).optional(),
  /** Notes for the map's makers, pinned on the map (v31): shown in MapMaker, never in play. Absent: none. */
  editorNotes: z.array(EditorNote).max(256).optional(),
  /** Bot hints (v33): chokepoints, sniper, camp and staging spots and jump links the maker marks for bots. Absent: none. */
  botHints: z.array(BotHint).max(256).optional(),
  /**
   * The time of day (v34; map/timeOfDay.ts), hours 0-24: the sun's place and light, and the sky blended between the
   * presets (night, dusk, sunrise, the map's own day sky, sunset). Fixed for the match. Absent: the sky's own look.
   */
  timeOfDay: z.number().min(0).max(24).optional(),
  /**
   * The day cycle (map/dayCycle.ts): a whole day in this many real minutes, the clock starting at `timeOfDay` (or the
   * hour the sky looks like). 0: Off, the time fixed for the match. Absent: the default, 24 minutes (owner,
   * 2026-12-01). The host may play another or none. No format bump: an older build drops it and plays the time fixed.
   */
  dayCycle: z.union([z.literal(0), z.number().int().min(2).max(240)]).optional(),
  /** Weather (v34; map/weather.ts): rain or snow, wind, fog banks. The host may play another. Absent: clear. */
  weather: WeatherSchema.optional(),
});

export type MapDocument = z.infer<typeof MapDocument>;
export type MapEntity = z.infer<typeof MapEntity>;
export type SpawnEntity = z.infer<typeof SpawnEntity>;
export type PickupEntity = z.infer<typeof PickupEntity>;
export type DoorEntity = z.infer<typeof DoorEntity>;
export type ButtonEntity = z.infer<typeof ButtonEntity>;
export type DestructibleEntity = z.infer<typeof DestructibleEntity>;
export type ZoneEntity = z.infer<typeof ZoneEntity>;
export type TrapEntity = z.infer<typeof TrapEntity>;
export type TrapKind = (typeof TRAP_KINDS)[number];
export type TrapActivation = (typeof TRAP_ACTIVATIONS)[number];
export type DestructibleModel = (typeof DESTRUCTIBLE_MODELS)[number];
export type EntityKind = MapEntity['kind'];
export type EncounterEntity = z.infer<typeof EncounterEntity>;
export type PropEntity = z.infer<typeof PropEntity>;
export type MountEntity = z.infer<typeof MountEntity>;
export type PadEntity = z.infer<typeof PadEntity>;
export type LadderEntity = z.infer<typeof LadderEntity>;
export type BlockEntity = z.infer<typeof BlockEntity>;
export type BloodSettings = z.infer<typeof BloodSettings>;
export type BloodAmount = (typeof BLOOD_AMOUNTS)[number];
export type WaterEntity = z.infer<typeof WaterEntity>;
export type FlagEntity = z.infer<typeof FlagEntity>;
export type HillEntity = z.infer<typeof HillEntity>;
export type BombsiteEntity = z.infer<typeof BombsiteEntity>;
export type SectorEntity = z.infer<typeof SectorEntity>;
export type ObjectiveEntity = z.infer<typeof ObjectiveEntity>;
export type HostageEntity = z.infer<typeof HostageEntity>;
export type FigureEntity = z.infer<typeof FigureEntity>;
export type TargetEntity = z.infer<typeof TargetEntity>;
export type PrizeEntity = z.infer<typeof PrizeEntity>;
export type RescueEntity = z.infer<typeof RescueEntity>;
export type LightEntity = z.infer<typeof LightEntity>;
export type AirplaneEntity = z.infer<typeof AirplaneEntity>;
export type MoverEntity = z.infer<typeof MoverEntity>;
export type PortalEntity = z.infer<typeof PortalEntity>;
export type ZiplineEntity = z.infer<typeof ZiplineEntity>;
export type BlockBehaviour = (typeof BLOCK_BEHAVIOURS)[number];
export type Liquid = (typeof LIQUIDS)[number];
export type Faction = z.infer<typeof Faction>;
export type MapBounds = z.infer<typeof MapBounds>;
export type BoundaryStyle = (typeof BOUNDARY_STYLES)[number];
export type TeamSetup = z.infer<typeof TeamSetup>;
export type NpcRole = (typeof NPC_ROLES)[number];
export type SquadOrder = (typeof SQUAD_ORDERS)[number];
export type Relation = (typeof RELATIONS)[number];
export type TilePlacement = z.infer<typeof TilePlacement>;
export type Rotation = z.infer<typeof Rotation>;
export type SurfaceStyle = z.infer<typeof SurfaceStyle>;
export type TileSurfaces = z.infer<typeof TileSurfaces>;
