/**
 * How MapMaker's palette is organised: the colour-coded categories (one per
 * palette tab), the theme groups props are sorted into, and which picture
 * atlas each piece's preview lives in. Plain data, no Babylon, so the atlas
 * tool (tools/content/palette-items.ts) and the tests read the same rules.
 */
import { CORE_PROPS, DEFAULT_METAL, ENV_SPECIES, KIT_ALIASES, MOUNT_DEFS, MOUNT_MODELS, STYLE_PACKS, builtInSetPieces, coreCatalog, envModelFile, isTileOptionTwin, stylePackHas, cellGround, cellPainted, terrainGroundTheme, type TerrainData, type PropDefinition, type SetPieceDefinition, type StylePack, type ThemeDefinition } from '@tiletrigger/shared';

/** Palette categories: each tab has one, with one colour used on the tab, its headings and a thin accent on its pieces. */
export const PALETTE_CATEGORIES = {
  structure: { label: 'Structure', color: 'var(--cat-structure)' },
  props: { label: 'Props', color: 'var(--cat-props)' },
  nature: { label: 'Nature', color: 'var(--cat-nature)' },
  terrain: { label: 'Terrain', color: 'var(--cat-terrain)' },
  gameplay: { label: 'Gameplay', color: 'var(--cat-gameplay)' },
  npcs: { label: 'NPCs', color: 'var(--cat-npcs)' },
  vehicles: { label: 'Vehicles & Turrets', color: 'var(--cat-vehicles)' },
  objects: { label: 'Objects & Logic', color: 'var(--cat-objects)' },
  lights: { label: 'Lights & FX', color: 'var(--cat-lights)' },
  paint: { label: 'Paint', color: 'var(--cat-paint)' },
} as const;
export type PaletteCategory = keyof typeof PALETTE_CATEGORIES;

/** Palette pane (the `data-pane` of a tab) → its category. */
export const PANE_CATEGORY: Readonly<Record<string, PaletteCategory>> = {
  parts: 'structure',
  tiles: 'structure',
  setpieces: 'structure',
  advanced: 'structure',
  props: 'props',
  plants: 'nature',
  terrain: 'terrain',
  entities: 'gameplay',
  npcs: 'npcs',
  vehicles: 'vehicles',
  scenario: 'objects',
  lights: 'lights',
  paint: 'paint',
  paths: 'terrain',
  test: 'gameplay',
};

/**
 * Prop theme groups (sub-groups of the Props tab), each a list of the props'
 * own categories. Nature and parked vehicles have their own tabs.
 */
export const PROP_GROUPS = [
  { id: 'industrial', label: 'Industrial & Military', categories: ['Snow Outpost', 'Crates & Barrels', 'Industrial', 'Military', 'Survival', 'Trains & Rail', 'Fences & Walls'] },
  { id: 'everyday', label: 'Home & Town', categories: ['Furniture', 'Home', 'Household', 'Decor', 'Shop', 'Garage & Garden', 'Gas Station', 'Hospital', 'Metro', 'Suburban Chaos'] },
  { id: 'scifi', label: 'Sci-Fi', categories: ['Sci-Fi', 'Sci-Fi Base', 'Sci-Fi Platforms', 'Sci-Fi Walls', 'Sci-Fi Decals', 'Orbital Station', 'Neon Megacity'] },
  { id: 'medieval', label: 'Medieval & Gothic', categories: ['Medieval Village', 'Medieval', 'Castle & Siege', 'Town & Market', 'Pirate & Coast', 'Ruins', 'Gothic', 'Gothic Estate'] },
  { id: 'dungeon', label: 'Dungeons & Caves', categories: ['Dungeon', 'Dark Dungeon', 'Mines & Caves'] },
  { id: 'western', label: 'Wild West', categories: ['Wild West', 'Frontier'] },
  { id: 'ancient', label: 'Desert, Ancient & Jungle', categories: ['Desert City', 'Imperial Arena', 'Sands of Egypt', 'Jungle Ruins'] },
  { id: 'harbor', label: 'Coastal Harbor', categories: ['Coastal Harbor'] },
  { id: 'airport', label: 'Airport & Airliner', categories: ['Airliner Cabin'] },
] as const;
/** Prop categories shown in the Nature tab. */
export const NATURE_PROP_CATEGORIES: readonly string[] = ['Trees', 'Rocks & Wood', 'Plants & Flowers'];
/**
 * Retired from the palette, kept in the game (maps that place them still load and draw them): Kenney's grass, flowers,
 * fern, low plant, small bush and stones and the Meshy eelgrass, which the generated species replace (owner,
 * 2026-11-05: "lose Kenney grass"; then pebbles, eelgrass, and the fern and small bush once ours conceal the same way:
 * shared/test/conceal.test.ts). The plants brush grows the species now, and MapMaker's "Replace all" (the prop
 * inspector) swaps placed pieces. Their palette pictures stay in the atlas.
 * Environment Phase 2 (owner, 2026-11-08: no Kenney foliage anywhere, "I don't want to see those"): every other Kenney
 * tree, bush, hedge, cactus and plant too (nature, survival, graveyard, pirate and fantasy-town kits); the official maps
 * moved to our species with Replace all.
 */
export const RETIRED_PROPS: ReadonlySet<string> = new Set([
  'prop.grass_patch',
  'prop.grass_leafy',
  'prop.grass_tall',
  'prop.grass_tuft',
  'prop.flower_red',
  'prop.flower_yellow',
  'prop.flower_purple',
  'prop.plant_low',
  'prop.fern',
  'prop.bush_small',
  'prop.stones',
  'prop.mn_eelgrass',
  // Environment Phase 2: Kenney trees,
  ...['oak', 'oak_autumn', 'oak_dark', 'tree_round', 'tree_round_autumn', 'tree_round_dark', 'tree_fat', 'tree_detailed', 'tree_thin', 'tree_small', 'tree_blocks', 'tree_plateau', 'tree_cone', 'tree', 'tree_autumn', 'tree_tall'].map((id) => `prop.${id}`),
  // pines and palms,
  ...['pine_tall', 'pine_tall_b', 'pine_round', 'pine_small', 'pine_ground', 'pine', 'pine_crooked', 'palm', 'palm_bent', 'palm_short', 'palm_tall'].map((id) => `prop.${id}`),
  // bushes, hedges, cacti and other plants.
  ...['bush', 'bush_large', 'bush_leafy', 'bush_cone', 'hedge', 'hedge_large', 'hedge_gate', 'cactus', 'cactus_tall', 'corn', 'wheat', 'lily', 'mushrooms', 'mushroom_tall', 'hanging_moss'].map((id) => `prop.${id}`),
  // The Meshy community trees and banana plant (owner, 2026-12-13): they play as the Oak, Silver Birch, Spruce and our
  // Banana Plant already (shared map/natureAliases.ts NATURE_PLAYED_AS); Replace all moves a map over.
  'prop.mn_oak',
  'prop.mn_birch',
  'prop.mn_fir',
  'prop.mn_banana',
  // Kit props, Phase 6 (docs/PROCEDURAL_ENVIRONMENT.md §11): the Kenney crates, barrels and boxes our generated families
  // replace (content/kitprops.json `aliases`: as played they already draw the family; Replace all moves a map over).
  ...KIT_ALIASES.map((a) => a.from),
]);
/** The generated species offered in Nature's prop categories in their place (pictured from their first variant, in the `environment` atlas), by category. */
export const GROUND_COVER_SPECIES: Readonly<Record<string, readonly string[]>> = {
  Trees: ['env.broadleaf.oak', 'env.broadleaf.maple', 'env.broadleaf.acacia', 'env.conifer.pine_tall', 'env.conifer.spruce', 'env.palm.coconut', 'env.palm.leaning', 'env.palm.banana', 'env.cactus.saguaro'],
  'Plants & Flowers': ['env.grass.clump', 'env.flower.meadow', 'env.fern.bracken', 'env.shrub.broadleaf', 'env.shrub.laurel', 'env.hedge.privet', 'env.hedge.yew', 'env.water.eelgrass'],
  'Rocks & Wood': ['env.rock.pebbles'],
};
/**
 * What "Replace all" (the prop inspector) offers first for a retired piece: the species (and variant) that took its
 * place in the plants brush. Any other prop or species can still be chosen.
 */
export const REPLACEMENTS: Readonly<Record<string, string>> = {
  'prop.grass_patch': 'env.grass.clump',
  'prop.grass_leafy': 'env.grass.clump',
  'prop.grass_tall': 'env.grass.clump',
  'prop.grass_tuft': 'env.grass.clump',
  'prop.flower_red': 'env.flower.meadow',
  'prop.flower_yellow': 'env.flower.meadow#1',
  'prop.flower_purple': 'env.flower.meadow#2',
  'prop.plant_low': 'env.fern.bracken',
  'prop.fern': 'env.fern.bracken',
  'prop.bush_small': 'env.shrub.broadleaf',
  'prop.stones': 'env.rock.pebbles',
  'prop.mn_eelgrass': 'env.water.eelgrass',
  // Environment Phase 2.
  'prop.oak': 'env.broadleaf.oak',
  'prop.oak_dark': 'env.broadleaf.oak',
  'prop.oak_autumn': 'env.broadleaf.oak#1',
  'prop.tree_detailed': 'env.broadleaf.oak',
  'prop.tree_round': 'env.broadleaf.maple',
  'prop.tree_round_dark': 'env.broadleaf.maple',
  'prop.tree_round_autumn': 'env.broadleaf.maple#1',
  'prop.tree_fat': 'env.broadleaf.maple',
  'prop.tree_thin': 'env.broadleaf.maple',
  'prop.tree_small': 'env.broadleaf.maple',
  'prop.tree_blocks': 'env.broadleaf.maple',
  'prop.tree': 'env.broadleaf.maple',
  'prop.tree_autumn': 'env.broadleaf.maple#1',
  'prop.tree_tall': 'env.broadleaf.maple',
  'prop.tree_plateau': 'env.broadleaf.acacia',
  'prop.pine_tall': 'env.conifer.pine_tall',
  'prop.pine_tall_b': 'env.conifer.pine_tall',
  'prop.pine': 'env.conifer.pine_tall',
  'prop.pine_crooked': 'env.conifer.pine_tall',
  'prop.pine_round': 'env.conifer.spruce',
  'prop.pine_small': 'env.conifer.spruce',
  'prop.pine_ground': 'env.conifer.spruce',
  'prop.tree_cone': 'env.conifer.spruce',
  'prop.palm': 'env.palm.coconut',
  'prop.palm_tall': 'env.palm.coconut',
  'prop.palm_short': 'env.palm.coconut',
  'prop.palm_bent': 'env.palm.leaning',
  'prop.cactus': 'env.cactus.saguaro',
  'prop.cactus_tall': 'env.cactus.saguaro',
  'prop.bush': 'env.shrub.broadleaf',
  'prop.bush_large': 'env.shrub.laurel',
  'prop.bush_leafy': 'env.shrub.broadleaf',
  'prop.bush_cone': 'env.shrub.laurel',
  'prop.hedge': 'env.hedge.privet',
  'prop.hedge_large': 'env.hedge.yew',
  // The retired Meshy plants: the species each plays as.
  'prop.mn_oak': 'env.broadleaf.oak',
  'prop.mn_birch': 'env.broadleaf.birch',
  'prop.mn_fir': 'env.conifer.spruce',
  'prop.mn_banana': 'env.palm.banana',
  // Kit props: each retired crate, barrel and box → the family (and variant) its alias plays it as.
  ...Object.fromEntries(KIT_ALIASES.map((a) => [a.from, a.variant ? `${a.model}#${a.variant}` : a.model])),
};
/** Every species GROUND_COVER_SPECIES offers. */
export const GROUND_COVER_IDS: readonly string[] = Object.values(GROUND_COVER_SPECIES).flat();
/** Prop categories shown in the Vehicles tab (parked, not drivable). */
export const VEHICLE_PROP_CATEGORIES: readonly string[] = ['Vehicles'];

/** The theme group a prop belongs to: a PROP_GROUPS id, 'nature' or 'vehicles' ('other' for a category no group lists yet). */
export function propGroup(def: Pick<PropDefinition, 'category'>): string {
  if (NATURE_PROP_CATEGORIES.includes(def.category)) return 'nature';
  if (VEHICLE_PROP_CATEGORIES.includes(def.category)) return 'vehicles';
  return PROP_GROUPS.find((g) => (g.categories as readonly string[]).includes(def.category))?.id ?? 'other';
}

/**
 * The atlas a piece's picture is in, by palette key (`tile:<id>`, `prop:<id>`,
 * `mount:<id>`): one per content source, so two branches adding different packs
 * write different atlas files. Tiles go by their Style Pack (`tiles-<prefix>`:
 * `tiles-core`, `tiles-desert`), props by the content pack they come from
 * (`props-<pack>`, content/props/<pack>.json: the tools pass it, the client
 * reads the atlas from thumbs/palette.json), vehicles and turrets share one,
 * and so do the generated species (`environment`) and the kit families (`kitprops`).
 */
export function atlasGroup(key: string, propPack?: string): string {
  if (key.startsWith('tile:')) return `tiles-${key.slice(5).split('.')[0]}`;
  if (key.startsWith('prop:env.')) return 'environment';
  if (key.startsWith('prop:kit.')) return 'kitprops';
  if (key.startsWith('mount:')) return 'vehicles';
  if (key.startsWith('setpiece:')) return 'setpieces';
  return propPack ? `props-${propPack}` : 'other';
}

/**
 * Every shipped piece that has a model picture: tiles, props, the generated species (the Nature tab's, then the rest:
 * boulders, cliff faces and the like, pictured from their first variant), vehicles/turrets and set pieces, by palette key.
 */
export function pictureKeys(): { key: string; tile?: string; file?: string; setPiece?: string }[] {
  return [
    // A tile option's twin (the Vaulted Tunnel with side walls) isn't in the palette: no picture.
    // (Nor is a tunnel shape in another material family: a placed piece's `family` reaches it.)
    ...coreCatalog.all().filter((d) => !isTileOptionTwin(d)).map((d) => ({ key: `tile:${d.id}`, tile: d.id })),
    ...CORE_PROPS.map((p) => ({ key: `prop:${p.id}`, file: p.file })),
    ...GROUND_COVER_IDS.map((id) => ({ key: `prop:${id}`, file: envModelFile(id)! })),
    ...ENV_SPECIES.filter((s) => !GROUND_COVER_IDS.includes(s.id)).map((s) => ({ key: `prop:${s.id}`, file: envModelFile(s.id)! })),
    ...MOUNT_MODELS.map((m) => ({ key: `mount:${m}`, file: MOUNT_DEFS[m].model })),
    ...[...builtInSetPieces().pieces.keys()].map((id) => ({ key: `setpiece:${id}`, setPiece: id })),
  ];
}

/**
 * The Set pieces tab's groups: one per family (content/setpieces/<family>.json), in this order, then any family not
 * named here (title-cased), then the player's own pieces (`custom`: saved from a selection, in their library or the map).
 */
export const SET_PIECE_FAMILIES: readonly (readonly [family: string, label: string])[] = [
  ['carriageway', 'Carriageways'],
  ['skybridge', 'Skybridges'],
  ['casemate', 'Casemates'],
  ['trench', 'Trench runs'],
  ['cliffstair', 'Cliff stairs'],
  ['stairtower', 'Stair towers'],
  ['arena', 'Arena stands'],
  ['hypogeum', 'Hypogeum'],
  ['insula', 'Insulae'],
  ['landing', 'Landing craft'],
  ['fort', 'Forts'],
  ['powercore', 'Power core halls'],
  ['reactor', 'Reactor rooms'],
  ['servervault', 'Server vaults'],
  ['loadingdock', 'Loading docks'],
  ['atrium', 'Atrium towers'],
  ['catwalk', 'Catwalk bridges'],
  ['overlook', 'Overlooks'],
  ['rampjunction', 'Ramp junctions'],
  ['courtyardgate', 'Courtyard gates'],
  ['bunkercluster', 'Bunker clusters'],
  ['sunkenarena', 'Sunken arenas'],
  ['plaza', 'Plazas'],
  ['seawall', 'Sea walls'],
  ['urban', 'Town pieces'],
];

/** A family's label in the Set pieces tab. */
export function setPieceFamilyLabel(family: string): string {
  if (family === 'custom') return 'My set pieces';
  return SET_PIECE_FAMILIES.find(([f]) => f === family)?.[1] ?? family.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** The order of families in the Set pieces tab (named ones first, then the rest by name, the player's own last). */
export function setPieceFamilyOrder(family: string): number {
  const i = SET_PIECE_FAMILIES.findIndex(([f]) => f === family);
  return family === 'custom' ? 1e6 : i >= 0 ? i : 1e3;
}

/**
 * Whether a set piece goes with a Style Pack (the palette's pack picker): one of the role packs it suits is that Style
 * Pack's look (its style file's `stylePack`, or the same id). A piece that names no pack (the player's own) goes with every one.
 */
export function setPieceSuitsStylePack(def: Pick<SetPieceDefinition, 'packs'>, stylePack: string, packs: ReadonlyMap<string, { stylePack?: string }>): boolean {
  if (!def.packs.length) return true;
  return def.packs.some((id) => id === stylePack || packs.get(id)?.stylePack === stylePack);
}

/** The role pack that gives a Style Pack's look to set pieces (the palette's pack picker re-themes them with it), if any. */
export function stylePackRoles(stylePack: string, packs: ReadonlyMap<string, { id: string; stylePack?: string }>): string | null {
  for (const p of packs.values()) if (p.stylePack === stylePack) return p.id;
  return packs.has(stylePack) ? stylePack : null;
}

// ------------------------------------------------------------ the palette follows the map's themes (painting Phase 3)

/**
 * The palette's view (docs/MAPMAKER_PAINTING_PLAN.md, "The palette follows the map's themes"): the Style Pack picker's
 * first choice, **This map's themes** (the default), puts the pieces of the packs that use the map's Structure theme
 * first; **All** is the catalogue's own order; a pack id narrows to that pack, as before.
 */
export const THEMES_VIEW = '@themes';

/** The Style Packs that use a theme: the packs whose own theme it is (its first) before those that only list it, each in pack order. */
export function themeStylePacks(theme: string, packs: readonly StylePack[] = STYLE_PACKS): StylePack[] {
  const own = packs.filter((p) => p.themes[0] === theme);
  return [...own, ...packs.filter((p) => !own.includes(p) && p.themes.includes(theme))];
}

/**
 * Where a palette card goes in This map's themes: 0 the theme's packs have it (a set piece by the looks it suits),
 * 1 everything else. Cards everyone shares (walls, spawns, the modes' pieces, paint) are 0: every pack has them.
 * With no pack for the theme nothing moves (all 1).
 */
export function themeRank(tool: string, packs: readonly StylePack[], suitsPiece: (pack: StylePack) => boolean = () => true): 0 | 1 {
  if (!packs.length) return 1;
  if (tool.startsWith('setpiece:')) return packs.some(suitsPiece) ? 0 : 1;
  return packs.some((p) => stylePackHas(p, tool)) ? 0 : 1;
}

/** A stable order by rank: lower ranks first, each rank keeping the order it had (the catalogue's). */
export function rankedOrder<T>(items: readonly T[], rank: (item: T) => number): T[] {
  return items.map((item, i) => ({ item, i, r: rank(item) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.item);
}

/** Structure paint's This map's themes list: the theme's own slot materials, then its packs' materials, then Recent (none listed twice). */
export interface ThemePaintList {
  theme: string[];
  packs: string[];
  recent: string[];
}

/**
 * Structure paint's list in This map's themes (plan, "The palette follows the map's themes"): the Structure theme's
 * own slot materials (floor, walls, solids, underside, trim, then its metal: DEFAULT_METAL when it names none), then
 * the materials of the packs that use the theme, then the materials painted lately (`recent`, newest first, at most
 * `recentMax`). Only ids `known` accepts (the library's), none twice.
 */
export function themePaintList(theme: Pick<ThemeDefinition, 'slots'> | undefined, packs: readonly StylePack[], recent: readonly string[], known: (id: string) => boolean, recentMax = 8): ThemePaintList {
  const seen = new Set<string>();
  const take = (ids: Iterable<string>, max = Infinity) => {
    const out: string[] = [];
    for (const id of ids) {
      if (out.length >= max) break;
      if (seen.has(id) || !known(id)) continue;
      seen.add(id);
      out.push(id);
    }
    return out;
  };
  const slots = theme ? [theme.slots.floor, theme.slots.walls, theme.slots.solids, theme.slots.underside, theme.slots.trim].map((s) => s?.material).filter((m): m is string => !!m) : [];
  if (theme) slots.push(theme.slots.metal?.material ?? DEFAULT_METAL);
  return { theme: take(slots), packs: take(packs.flatMap((p) => p.materials)), recent: take(recent, recentMax) };
}

/**
 * Ground paint's order (plan: "the Ground theme's list first, then the other Ground materials"; painting Phase 4):
 * the terrain's Ground theme's grounds (its base first), then the grounds this terrain has painted that the theme
 * doesn't list (most cells first), then every other ground in its own order. Returns the order and how many lead
 * (the theme's and the map's), for the list's two headings. No terrain: every ground in its own order.
 */
export function themeGroundOrder(all: readonly string[], terrain: Pick<TerrainData, 'materials' | 'groundTheme' | 'grounds'> | null): { order: string[]; lead: number } {
  if (!terrain) return { order: [...all], lead: 0 };
  const theme = terrainGroundTheme(terrain).grounds.filter((g) => all.includes(g));
  const counts = new Map<string, number>();
  for (let i = 0; i < terrain.materials.length; i++) {
    if (!cellPainted(terrain, i)) continue;
    const g = cellGround(terrain, i);
    counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  const painted = [...counts].filter(([g]) => !theme.includes(g) && all.includes(g)).sort((a, b) => b[1] - a[1]).map(([g]) => g);
  const lead = [...theme, ...painted];
  return { order: [...lead, ...all.filter((g) => !lead.includes(g))], lead: lead.length };
}

/**
 * (MapMaker 2c) Door leaves: a door is the opening's option on the wall's card (Select a wall), so they leave the
 * palette; door entities already on maps load, play and are edited as before.
 */
export const isDoorLeaf = (key: string): boolean => key === 'door' || key === 'door_locked' || key.startsWith('door:');
/** Scenario palette entries (Objects & Logic tab) by sub-group; game-mode objects, lights and NPC spawners have their own tabs. */
export function scenarioGroup(key: string): { pane: 'entities' | 'scenario' | 'lights' | 'npcs'; group: string } {
  if (['flag', 'hill', 'bombsite', 'hostage', 'rescue', 'airplane', 'airplane:dropship'].includes(key)) return { pane: 'entities', group: 'Game Modes & Objectives' };
  // Breakthrough's pieces: sectors, their objectives and each side's spawn groups.
  if (key === 'sector' || key.startsWith('objective:') || key.startsWith('spawn:')) return { pane: 'entities', group: 'Breakthrough' };
  if (key.startsWith('light:')) return { pane: 'lights', group: 'Lights' };
  if (key.startsWith('encounter')) return { pane: 'npcs', group: 'Spawners' };
  if (key === 'figure') return { pane: 'npcs', group: 'Figures' };
  if (key === 'prize') return { pane: 'scenario', group: 'Prizes' };
  if (key.startsWith('target:')) return { pane: 'scenario', group: 'Practice' };
  // (MapMaker 2c) Gameplay keeps only free-standing gates and force fields; doors are the wall's.
  if (isDoorLeaf(key) || key === 'mover:portcullis' || key === 'mover:garage_door' || key === 'mover:rollup_door' || key === 'mover:bookcase' || key === 'block:field') return { pane: 'scenario', group: 'Gates & Force Fields' };
  if (key.startsWith('mover:')) return { pane: 'scenario', group: 'Lifts & Movers' };
  if (key === 'button' || key.startsWith('zone') || key === 'portal') return { pane: 'scenario', group: 'Logic & Triggers' };
  if (key.startsWith('trap:')) return { pane: 'scenario', group: 'Traps & Hazards' };
  if (key.startsWith('water:')) return { pane: 'lights', group: 'Liquids' };
  if (key === 'pad' || key.startsWith('ladder') || key === 'zipline' || key === 'block:solid' || key === 'block:crumble' || key === 'block:trapdoor' || key === 'block:rope_bridge' || key === 'block:roof') return { pane: 'scenario', group: 'Platforms & Climbing' };
  return { pane: 'scenario', group: 'Destructibles' };
}
