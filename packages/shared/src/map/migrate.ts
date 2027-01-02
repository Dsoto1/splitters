import { LEGACY_MAP_FORMAT, MAP_FORMAT, MAP_FORMAT_VERSION, SetPieceDefinition, SetPiecePlacement, type MapDocument } from './schema.ts';
import { pieceAsItStands } from '../editor/buildingJoins.ts';
import { thingParts } from '../editor/building.ts';
import { setPiecePartId, setPieceThingId } from './setPieces.ts';
import { mapContentHash, releaseCurrent } from './identity.ts';
import { DEFAULT_GROUND_THEME, TERRAIN_MATERIALS, TERRAIN_SURFACES } from './terrain.ts';
import { GROUND_THEMES } from './materials.ts';
import { categoryFromV50Tags } from './categories.ts';

/** Upgrades a raw document from `from` to `from + 1`. Must not mutate its input. */
export type Migration = (doc: Record<string, unknown>) => Record<string, unknown>;

/**
 * Registered migrations keyed by the version they upgrade *from*. Every format
 * change adds an entry here plus a test fixture of the old version.
 */
export const MIGRATIONS: ReadonlyMap<number, Migration> = new Map<number, Migration>([
  // v1 -> v2: tiles gained optional per-surface styles. Absent means "theme default", so v1 data is already valid.
  [1, (doc) => ({ ...doc })],
  // v2 -> v3: new `pickup` entity kind. Existing entities are unchanged.
  [2, (doc) => ({ ...doc })],
  // v3 -> v4: scenario entities (door, button, destructible, zone, trap) and the `logic` block, which defaults to empty.
  [3, (doc) => ({ ...doc })],
  // v4 -> v5: `encounter` entities and the `factions` list (defaults to empty = the built-in enemy faction).
  [4, (doc) => ({ ...doc })],
  // v5 -> v6: per-side tile edges, the trim surface slot and `prop` entities, all optional.
  [5, (doc) => ({ ...doc })],
  // v6 -> v7: optional outdoor `terrain` (absent = none).
  [6, (doc) => ({ ...doc })],
  // v7 -> v8: optional map `bounds` and `teamSetup` (absent = none).
  [7, (doc) => ({ ...doc })],
  // v8 -> v9: optional `backdrop` (absent = the theme's) and terrain `foliage` (absent = from each cell's material).
  [8, (doc) => ({ ...doc })],
  // v9 -> v10: optional `blood` settings (absent = dark red, light).
  [9, (doc) => ({ ...doc })],
  // v10 -> v11: `flag` (Capture the Flag bases) and `hill` (King of the Hill) entity kinds. Existing entities are unchanged.
  [10, (doc) => ({ ...doc })],
  // v11 -> v12: `ladder` entity kind. Existing entities are unchanged.
  [11, (doc) => ({ ...doc })],
  // v12 -> v13: `bombsite` entity kind (Bomb mode). Existing entities are unchanged.
  [12, (doc) => ({ ...doc })],
  // v13 -> v14: `hostage` and `rescue` entity kinds (Hostage mode). Existing entities are unchanged.
  [13, (doc) => ({ ...doc })],
  // v14 -> v15: `light` entity kind (lights and their fixtures). Existing entities are unchanged.
  [14, (doc) => ({ ...doc })],
  // v15 -> v16: optional room `options` on tiles (layout, floor, ceiling, corners) and three wall styles (broken, bars, shutter).
  [15, (doc) => ({ ...doc })],
  // v16 -> v17: zombies in encounter rosters (optional).
  [16, (doc) => ({ ...doc })],
  // v17 -> v18: optional race `track` (absent = none).
  [17, (doc) => ({ ...doc })],
  // v18 -> v19: `airplane` entity kind (transport plane, air drop) and an optional `skin` on mounts (absent = automatic).
  [18, (doc) => ({ ...doc })],
  // v19 -> v20: `mover` entity kind; optional light `off`/`blink`, block `pitch`/`roll`/`startHidden`, liquid `tint`,
  // and `team` on buttons, doors and zones; new logic actions and conditions. All additive: v19 data is valid as is.
  [19, (doc) => ({ ...doc })],
  // v20 -> v21: optional `onWater` on mounts (vehicles that float). Absent = sinks, as before: v20 data is valid as is.
  [20, (doc) => ({ ...doc })],
  // v21 -> v22: optional `metadata.thumbnail` (the map's picture) and `metadata.thumbnailCamera`. Additive.
  [21, (doc) => ({ ...doc })],
  // v22 -> v23: one path primitive. Paths gain `closed` (was `loop`) and `uses`; the race `track` becomes a race path.
  [22, migratePathsV23],
  // v23 -> v24: optional `random` (a weapon category) and `keepFixed` on pickups. Absent = the item as placed: additive.
  [23, (doc) => ({ ...doc })],
  // v24 -> v25: `zipline` entity kind. Existing entities are unchanged.
  [24, (doc) => ({ ...doc })],
  // v25 -> v26: optional `upperFloors` on tiles (floors added in a piece's own upper storeys). Additive.
  [25, (doc) => ({ ...doc })],
  // v26 -> v27: optional `setPieces` (placements, expanded into their parts on load) and `setPieceDefs`, the room
  // ceiling `vault`, the wall style `arch_segmental` and the facade `collegiate_stone`. Additive: v26 data is valid as is.
  [26, (doc) => ({ ...doc })],
  // v27 -> v28: optional `weaponSet` (the map's default weapon set, sim/weaponSets.ts). Absent = Standard, as every
  // map played before: v27 data is valid as is.
  [27, (doc) => ({ ...doc })],
  // v28 -> v29: Breakthrough's `sector` and `objective` entity kinds, and a spawn's optional `sector` and `side` (its
  // spawn group); a team setup of up to 48 a team and recommended players up to 96 (large maps). Additive: v28 data
  // is valid as is.
  [28, (doc) => ({ ...doc })],
  // v29 -> v30: optional `metadata.cardCamera` (the menu card shot's camera, MapMaker's Card shot). Absent = the
  // automatic camera choice, as before: v29 data is valid as is.
  [29, (doc) => ({ ...doc })],
  // v30 -> v31: optional `groups` (MapMaker's groups) and `editorNotes` (note pins for the map's makers). Absent =
  // none, as before: v30 data is valid as is.
  [30, (doc) => ({ ...doc })],
  // v31 -> v32: a terrain up to 321 vertices a side (was 161; MapMaker's Change grid) and the border style `coast`.
  // Additive: v31 data is valid as is.
  [31, (doc) => ({ ...doc })],
  // v32 -> v33: optional `botHints` (bot hints placed in MapMaker: chokepoints, sniper, camp and staging spots, jump
  // links). Absent = none, as before: v32 data is valid as is.
  [32, (doc) => ({ ...doc })],
  // v33 -> v34: optional `timeOfDay` (hours: the sun, its light and the sky blended between the presets) and `weather`
  // (rain or snow, wind, fog banks). Absent = the sky's own look and no weather, as before: v33 data is valid as is.
  [33, (doc) => ({ ...doc })],
  // v34 -> v35: optional `metadata.tier` (`core` or `experimental`: the map's place on the roster). Absent = core, as
  // every map offered before: v34 data is valid as is.
  [34, (doc) => ({ ...doc })],
  // v35 -> v36: optional `metadata.destruction` (every solid prop can break) and a prop's own `health` and
  // `unbreakable`. Absent = as before: v35 data is valid as is.
  [35, (doc) => ({ ...doc })],
  // v36 -> v37: a placed tile's optional `family` (the tunnel kit's material families: the same shape drawn in
  // another family's materials and trim). Absent = the tile's own, as before: v36 data is valid as is.
  [36, (doc) => ({ ...doc })],
  // v37 -> v38: two more wall styles a side may name, `shopfront` and `window_arched` (Tileset 11, Urban & Civilian;
  // content/tiles/edges.json). Nothing an older map says changes meaning: v37 data is valid as is. The bump is for
  // the other direction: a build that only knows v37 refuses a v38 map outright, instead of failing on a style it
  // has never heard of.
  [37, (doc) => ({ ...doc })],
  // v38 -> v39: race mode's dead settings go (race mode was removed on 2026-11-08): a track path's `race` keeps
  // its curbs, NPC cars (`ambient`, `ambientVehicle`) and pit lane, and loses `laps`, `grid`, `vehicle` and `combat`.
  [38, dropRaceSettingsV39],
  // v39 -> v40: kept free for the tunnel kit's later steps (HANDOFF); nothing changes.
  [39, (doc) => ({ ...doc })],
  // v40 -> v41: painting (docs/MAPMAKER_PAINTING_PLAN.md, Phase 1): a tile's optional `metal` surface (bars, barred
  // gates and railings, drawn in it instead of the walls' stone) and a set piece's optional per-part paint
  // (`overrides.paint`). Absent = as before (bars and railings follow the theme's metal, else iron): v40 data is
  // valid as is. The bump is for the other direction: an older build would drop the paint without a word.
  [40, (doc) => ({ ...doc })],
  // v41 -> v42: set piece options (map/schema.ts SetPieceOption): a definition's named choices, its parts' `when`, and
  // a placement's `overrides.options` (a dorm bay's room doors wide or slim); and the facade `collegiate_red`. Absent = every option's first choice,
  // which is the piece as it was: v41 data is valid as is. The bump is for the other direction: an older build would
  // drop the choice without a word.
  [41, (doc) => ({ ...doc })],
  // v42 -> v43: a path style `brick` (a red brick walk; map/paths.ts PATH_LOOKS) and the dorm pieces' Room furniture
  // option (`overrides.options.furniture`; absent = paired). v42 data is valid as is. The bump is for the other
  // direction: an older build refuses a v43 map outright instead of failing on a style it has never heard of.
  [42, (doc) => ({ ...doc })],
  // v43 -> v44: a placed set piece's optional `family` (the tunnel kit, Tileset 04 step 5): its tunnel parts drawn in
  // that material family (a Lit Tunnel Run in brick). Absent = each part's own: v43 data is valid as is. The bump is
  // for the other direction: an older build would drop the family without a word. (v44 -> v45 touches only the
  // terrain, so a set piece's family passes through it.)
  [43, (doc) => ({ ...doc })],
  // v44 -> v45: the ground's base layer (docs/MAPMAKER_PAINTING_PLAN.md, "Format change A"; painting Phase 4):
  // groundLayersV45.
  [44, groundLayersV45],
  // v45 -> v46: a wall style `windows_school` (Classroom windows) and the facade `collegiate_fieldstone` (St. Jasper's
  // step 5, Brennock). Nothing an older map says changes meaning: v45 data is valid as is. The bump is for the
  // other direction: an older build refuses a v46 map outright instead of failing on a style it has never heard of.
  [45, (doc) => ({ ...doc })],
  // v46 -> v47: the map's own looks, `lookDefs` (docs/MAPMAKER_PAINTING_PLAN.md, "Format change B"; painting Phase 5:
  // looks saved in MapMaker that its set pieces name in `pack`). Absent = none: v46 data is valid as is. The bump is
  // for the other direction: an older build would draw a placement in an unknown look as the theme's.
  [46, (doc) => ({ ...doc })],
  // v47 -> v48: a map holds up to 8,192 entities (MAP_MAX_ENTITIES; 4,096 before; owner, 2026-11-18). v47 data is
  // valid as is. The bump is for the other direction: an older build refuses a v48 map outright (it could hold more
  // entities than that build's schema takes) instead of failing on its entity count.
  [47, (doc) => ({ ...doc })],
  // v48 -> v49: a wall style `arch_twin` (Twin arches: two round arches on a middle pier, St. Jasper's step 7a) and a set
  // piece part's `when` naming several choices of an option (a list). v48 data is valid as is. The bump is for the
  // other direction: an older build refuses a v49 map outright instead of failing on a style it has never heard of.
  [48, (doc) => ({ ...doc })],
  // v49 -> v50: optional `metadata.categories` (the map's categories and tags, map/categories.ts; Match Setup's
  // category tabs). Absent = none: v49 data is valid as is. The bump is for the other direction: an older build would
  // drop the tags without a word.
  [49, (doc) => ({ ...doc })],
  // v50 -> v51: one category a map (`metadata.category`, map/categories.ts; owner, 2026-11-24: one tab per map) in
  // place of v50's `categories` pairs, which go: the pick is the lead's first assignment from them (categoryFromV50Tags).
  [50, categoryV51],
  // v51 -> v52: doors that fit themselves: the door look `arched` (an Arched door), the wall style `door_arched` (its
  // Arched doorway) and a free block's `doorways` (map/blockDoorways.ts). v51 data is valid as is. The bump is for the
  // other direction: an older build refuses a v52 map outright instead of dropping a block's doorways without a word.
  [51, (doc) => ({ ...doc })],
  // v52 -> v53: a new entity kind, `figure` (a character standing on the map in a pose; owner, 2026-11-25: characters
  // retired to MapMaker). v52 data is valid as is. The bump is for the other direction: an older build refuses a v53 map
  // outright instead of failing on an entity it has never heard of.
  [52, (doc) => ({ ...doc })],
  // v53 -> v54: breakable walls (sim/breakWalls.ts): a placed tile's and a set piece placement's optional `breakWalls`.
  // Absent = walls that never break, as before: v53 data is valid as is. The bump is for the other direction: an older
  // build would play the walls as solid without a word.
  [53, (doc) => ({ ...doc })],
  // v54 -> v55: a new entity kind, `target` (a Practice Target: a steel target that reports hits and knocks down; owner,
  // 2026-11-19: the Practice range). v54 data is valid as is. The bump is for the other direction: an older build
  // refuses a v55 map outright instead of failing on an entity it has never heard of.
  [54, (doc) => ({ ...doc })],
  // v55 -> v56: the map's combat rules (sim/combatRules.ts, GUNPLAY G5): an optional `combatRules`. v55 data is valid as
  // is; the bump is so an older build refuses a map with combat rules instead of quietly playing it without them.
  [55, (doc) => ({ ...doc })],
  // v56 -> v57: the map's ambience bed (map/ambience.ts, sound pass 2): an optional `ambience`. v56 data is valid as is
  // (absent: the bed follows the theme); the bump is so an older build refuses a map naming a bed it doesn't know.
  [56, (doc) => ({ ...doc })],
  // v57 -> v58: a new entity kind, `prize` (a prize bubble holding an unlock: net/unlocks.ts; owner, 2026-11-29). v57
  // data is valid as is. The bump is for the other direction: an older build refuses a v58 map outright instead of
  // failing on an entity it has never heard of.
  [57, (doc) => ({ ...doc })],
  // v58 -> v59: the map's indoor bed (map/ambience.ts, "Interiors sound like interiors"): an optional `indoorAmbience`.
  // v58 data is valid as is (absent: no indoor bed); the bump is so an older build refuses a map naming a bed it doesn't know.
  [58, (doc) => ({ ...doc })],
  // v59 -> v60: buildings made of parts (docs/MAPMAKER_BUILD_TOOL.md section 4): a set piece's optional `building` and a
  // placement's optional `bay`. v59 data is valid as is (no building); the bump is so an older build refuses a map
  // with a building rather than drop its `bay` offset. Its pieces always carry `footprint`, `ports` and `parts`.
  [59, (doc) => ({ ...doc })],
  // v60 -> v61: structures (docs/STRUCTURE_DESIGNER.md section 7): a placement's optional `lift`, `seat` and `ground`,
  // a building's optional `things`, `rev` and `thumb`. v60 data is valid as is (none of them: every copy where it
  // stood, the terrain as made); the bump is so an older build refuses a map whose copies stand at a lift or shape the
  // ground rather than play them a level off.
  [60, (doc) => ({ ...doc })],
  // v61 -> v62: free building (docs/STRUCTURE_DESIGNER.md section 16): a building storey's optional `noFloor`, `ceiling`
  // and `noCeiling` bay lists. v61 data is valid as is (none of them: every bay floored, ceilings as derived); the bump
  // is so an older build refuses a map with a floorless bay rather than lay a floor in it.
  [61, (doc) => ({ ...doc })],
  // v62 -> v63: posts and capped wall tops (docs/STRUCTURE_DESIGNER.md section 18): a building's optional `posts` look,
  // a storey's optional `posts` by bay corner, a block doorway's optional `ends`. v62 data is valid as is (absent: the
  // posts come by themselves where walls meet once a building is derived again; caps run the side's length); the bump
  // is so an older build refuses a map with a post it can't draw.
  [62, (doc) => ({ ...doc })],
  // v63 -> v64: clouds (map/clouds.ts, "Moving clouds and cloud shadows"): the weather's optional `clouds`, 0 clear to 1
  // overcast. v63 data is valid as is (absent: from the weather, cloudAmount); the bump is so an older build refuses a
  // map rather than drop its clouds when it saves it.
  [63, (doc) => ({ ...doc })],
  // v64 -> v65: adapting (MapMaker 2b, docs/MAPMAKER_SHELL.md "Adapting"): a building's optional `off` list of rules
  // turned off. v64 data is valid as is (every rule on; a building keeps its stored parts until it is next derived);
  // the bump is so an older build refuses a map whose buildings it would draw without their roofs, stairs or supports.
  [64, (doc) => ({ ...doc })],
  // v65 -> v66: openings on the wall (MapMaker 2c, docs/MAPMAKER_SHELL.md "MapMaker 2c"): a building edge's optional
  // `door` (kind, locked, opened by, starts open, its `ref`), an edge object without `anchor`, a door part's `ref`. v65
  // data is valid as is (a doorway's door as derived; door entities stay where they stand); the bump is so an older
  // build refuses a map rather than drop a door's lock or kind when it saves it.
  [65, (doc) => ({ ...doc })],
  // v66 -> v67: stair options (docs/MAPMAKER_BUILD_TOOL.md "Stair options"): a building stair's optional `turn`
  // (left), `long` (three bays), `look` (wood, metal), `open` treads and `rails`. v66 data is valid as is (every stair
  // as before); the bump is so an older build refuses a map whose stairs it would draw in the wrong bays.
  [66, (doc) => ({ ...doc })],
  // v67 -> v68: a building's optional `plinth` (docs/MAPMAKER_BUILD_TOOL.md "Plinth and porch steps"): its ground
  // floor raised on a base, steps at its doors. v67 data is valid as is; the bump is so an older build refuses a map
  // whose raised buildings it would leave standing in the air with no way in.
  [67, (doc) => ({ ...doc })],
  // v68 -> v69: a building keeps its look (docs/MAPMAKER_DRESS.md step 3.1): `building.style` starts being written, with
  // `building.roles`, `building.paint` and `building.hide` by part address and a storey's `style`. v68 data is valid as
  // is (a copy's own look, materials and paint by part number are read as before); the bump is so an older build
  // refuses a map whose buildings it would draw in the wrong look.
  [68, (doc) => ({ ...doc })],
  // v69 -> v70: supports per bay (docs/MAPMAKER_SUPPORTS_LADDERS.md part A): a building storey's optional `noSupports`
  // bay list. v69 data is valid as is (absent: every hanging bay carried); the bump is so an older build refuses a
  // map with a bay left hanging rather than stand posts under it.
  [69, (doc) => ({ ...doc })],
  // v70 -> v71: auto-paint rules (docs/MAPMAKER_TERRAIN.md, T3): the terrain's optional `paintRules`, an ordered list
  // of which ground a cell gets from its slope and height. v70 data is valid as is (no rules: nothing repaints); the
  // bump is so an older build refuses a map rather than drop its rules when it saves it.
  [70, (doc) => ({ ...doc })],
  // v71 -> v72: lakes (docs/MAPMAKER_TERRAIN.md, T4): a liquid's optional `lake`, which fills the ground below its
  // level from its point instead of being a box. v71 data is valid as is (every liquid a box); the bump is so an older
  // build refuses a map rather than play its lakes as small boxes.
  [71, (doc) => ({ ...doc })],
  // v72 -> v73: rivers (docs/MAPMAKER_TERRAIN.md, T5): a path's `river` use and its optional `river` settings (depth,
  // liquid). v72 data is valid as is (no path is a river); the bump is so an older build refuses a map rather than
  // play it with its river beds uncarved and dry.
  [72, (doc) => ({ ...doc })],
  // v73 -> v74: a block's optional `paint` (`solids`: the theme's cover paint, built as a solid box; Tiles tab phase 4,
  // converted cover). v73 data is valid as is (absent: the floor's paint); the bump is so an older build refuses a map
  // whose cover it would draw in the floor's paint.
  [73, (doc) => ({ ...doc })],
  // v74 -> v75: decks and steps (docs/MAPMAKER_BUILD_TOOL.md "Decks and steps"): a building storey's optional `decks`
  // list. v74 data is valid as is (absent: none); the bump is so an older build refuses a map whose decks it would
  // leave out.
  [74, (doc) => ({ ...doc })],
  // v75 -> v76: seats and floor holes (docs/MAPMAKER_BUILD_TOOL.md "Seats and floor holes"): a flight of steps'
  // optional `seats`, a building storey's optional `holes` list. v75 data is valid as is (absent: none); the bump is so
  // an older build refuses a map whose holes it would floor over.
  [75, (doc) => ({ ...doc })],
  // v76 -> v77: a passage under seats (MapMaker tiles phase 4, step 7): two more values of a flight's `seats`
  // (`passage_left`, `passage_right`). v76 data is valid as is; the bump is so an older build refuses a map whose
  // passage it can't read.
  [76, (doc) => ({ ...doc })],
  // v77 -> v78: a map's match defaults (map/matchDefaults.ts; QUEUE "Custom match teams" part 3): the optional
  // `matchDefaults` Custom match starts from. v77 data is valid as is (absent: from the map's modes and bots); the bump is
  // so an older build refuses a map rather than drop its defaults when it saves it.
  [77, (doc) => ({ ...doc })],
  // v78 -> v79: a river's optional `current` (docs/MAPMAKER_TERRAIN.md, "Waterfalls and a current"). v78 data is valid
  // as is (absent: none); the bump is so an older build refuses a map rather than play its rivers still, and their
  // waterfalls as slopes.
  [78, (doc) => ({ ...doc })],
  // v79 -> v80: what one copy of a structure may have of its own (docs/MAPMAKER_BLOCKS.md 1.3), and before that fixed names
  // for a structure's own props and lights: thingNamesV80.
  [79, thingNamesV80],
  // v80 -> v81 (docs/design/2026-12-28-next-format.md): single walls of a set piece marked breakable (`breakWalls.sides`), a
  // look of their own for frames (`frames`), groups in groups and what furnished a room (`in`, `from`, `own`), doors of room
  // size (`size`; a door in a structure's Room doorway) and the Painted door. All optional: a v80 map is as it was (absent:
  // every wall, the theme's trim, no group in another, 3 m by 3 m). The bump is so an older build refuses a map with them
  // rather than drop them on its next Save.
  [80, (doc) => ({ ...doc })],
  // v82 (MODULAR-DOORS, docs/design/2026-12-28-modular-doors.md): five looks of a door made of parts (`dorm` to `utility`)
  // and what one has other than its look comes with (`parts`). Optional: a v81 map is as it was. The bump is so an older
  // build refuses a map with them, by its number.
  [81, (doc) => ({ ...doc })],
  // v83 (STYLE-TRIM, docs/design/art/2026-12-29-style-trim/FORMAT.md; the owner's yes, 30 December 2026): the trim a style of
  // your own gives (`lookDefs[].building`) and a wall mark on a block of a set piece of your own (`wall`). Optional: a v82 map
  // is as it was. The bump is so an older build refuses a map with them, by its number.
  [82, (doc) => ({ ...doc })],
  // v84 (PLAYABLE-AREA, docs/design/2027-01-01-playable-area.md; the owner's yes, 1 January 2027): the playable area drawn
  // as an outline, with areas closed off inside it (`playArea`). Optional: a v83 map is as it was, its boundary the
  // rectangle. The bump is so an older build, which would play it with the rectangle alone, refuses it by its number.
  [83, (doc) => ({ ...doc })],
]);

/**
 * v79 -> v80: a structure's own props and lights go by numbers of their own (editor/building.ts thingNumbers: their place in
 * its list) instead of their place among a copy's parts, which moves with every wall the copy has or leaves to a neighbour.
 * What said the old number says the new one: a rule, an order or a mover that names one by `sp_<copy>_<part>`, the part
 * left out of a copy (`overrides.hide`), or of the whole structure (`building.hide`, by its place from 0). Nothing else
 * changes, and nothing at all in a map whose structures have none: its release stamp still describes it.
 */
export function thingNamesV80(doc: Record<string, unknown>): Record<string, unknown> {
  type Raw = Record<string, unknown>;
  const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x): x is Raw => !!x && typeof x === 'object') : []);
  if (!list(doc.setPieceDefs).some((d) => (d.building as { things?: unknown[] } | undefined)?.things?.length)) return { ...doc };
  // The structure's own list first: `0:thing:0`, `0:thing:0#1`… (the first, the second…) to their numbers.
  const address = (at: unknown) => (typeof at === 'string' ? at.replace(/^0:thing:0(?:#(\d+))?$/, (_, n?: string) => `0:thing:${Number(n ?? 0) + 1}`) : at);
  const defs = (doc.setPieceDefs as unknown[]).map((d) => {
    const b = (d as { building?: Raw } | null)?.building;
    if (!b || typeof b !== 'object' || !Array.isArray(b.hide) || !b.hide.some((at) => address(at) !== at)) return d;
    return { ...(d as Raw), building: { ...b, hide: b.hide.map(address) } };
  });
  // The copies as they stand, to know which of their parts each number meant. (What doesn't fit the format is left as it
  // is: the schema refuses it next.)
  const read = defs.flatMap((d) => SetPieceDefinition.safeParse(d).data ?? []);
  const placed = list(doc.setPieces).flatMap((p) => SetPiecePlacement.safeParse(p).data ?? []);
  const pieces = new Map(read.map((d) => [d.id, d] as const));
  const own = new Set(list(doc.entities).map((e) => e.id));
  const names = new Map<string, string>();
  const hidden = new Map<string, Map<number, string>>();
  for (const p of placed) {
    const def = pieces.get(p.piece)?.building?.things?.length ? pieceAsItStands({ setPieces: placed }, pieces, p) : undefined;
    for (const [i, n] of def ? thingParts(def) : []) {
      // (A thing of the map's own that has kept such a name since it was exploded is meant itself.)
      if (!own.has(setPiecePartId(p.id, i))) names.set(setPiecePartId(p.id, i), setPieceThingId(p.id, n));
      if (p.overrides?.hide?.includes(i)) (hidden.get(p.id) ?? hidden.set(p.id, new Map()).get(p.id)!).set(i, `0:thing:${n}`);
    }
  }
  const renamed = (v: unknown): unknown => {
    if (typeof v === 'string') return names.get(v) ?? v;
    if (Array.isArray(v)) return v.map(renamed);
    return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, renamed(x)])) : v;
  };
  return {
    ...doc,
    setPieceDefs: defs,
    ...('logic' in doc ? { logic: renamed(doc.logic) } : {}),
    ...('entities' in doc ? { entities: renamed(doc.entities) } : {}),
    ...(hidden.size
      ? {
          setPieces: (doc.setPieces as unknown[]).map((p) => {
            const to = hidden.get((p as { id: string }).id);
            const o = (p as { overrides?: { hide?: unknown[] } }).overrides;
            return to && o?.hide ? { ...(p as Raw), overrides: { ...o, hide: o.hide.map((i) => to.get(i as number) ?? i) } } : p;
          }),
        }
      : {}),
  };
}

/** v50 -> v51: the `categories` pairs become one `category` (none when there were none). */
export function categoryV51(doc: Record<string, unknown>): Record<string, unknown> {
  const md = doc.metadata as Record<string, unknown> | undefined;
  if (!md || typeof md !== 'object' || !('categories' in md)) return { ...doc };
  const { categories, ...rest } = md;
  const pick = categoryFromV50Tags(categories as { category?: unknown; tag?: unknown }[] | undefined);
  return { ...doc, metadata: { ...rest, ...(pick && md.category === undefined ? { category: pick } : {}) } };
}

/**
 * v44 -> v45: a terrain cell is 0 (the base: it follows the map's Ground theme) or k (painted with the terrain's own
 * `grounds[k − 1]`), where before it was one of the eight layers (terrain.ts TERRAIN_MATERIALS). Every cell keeps its
 * look:
 * 1. `grounds` is the eight layers' materials in their old order (TERRAIN_SURFACES), so old layer j is k = j + 1.
 * 2. The base is the map's most common layer that is some Ground theme's base (content/materials.json groundThemes,
 *    the first such theme; on a tie, the earlier layer), and `groundTheme` is that theme. Every shipped map's most
 *    common layer is one; a terrain with none (all Hex Paving, say) gets DEFAULT_GROUND_THEME and every cell painted.
 * 3. That layer's cells become 0 (they follow the theme); every other cell keeps its layer, painted.
 * So a Ground theme change later moves the base cells and leaves the rest as painted (the owner's 6a).
 */
export function groundLayersV45(doc: Record<string, unknown>): Record<string, unknown> {
  const t = doc.terrain as Record<string, unknown> | null | undefined;
  if (!t || typeof t !== 'object' || !Array.isArray(t.materials)) return { ...doc };
  const cells = t.materials as unknown[];
  const counts = new Array<number>(TERRAIN_MATERIALS.length).fill(0);
  for (const m of cells) if (typeof m === 'number' && counts[m] !== undefined) counts[m]++;
  let base = -1;
  let theme = DEFAULT_GROUND_THEME;
  counts.forEach((n, j) => {
    const owner = GROUND_THEMES.find((g) => g.base === TERRAIN_SURFACES[TERRAIN_MATERIALS[j]!]);
    if (!owner || n === 0 || (base >= 0 && n <= counts[base]!)) return;
    base = j;
    theme = owner.id;
  });
  const grounds = TERRAIN_MATERIALS.map((m) => TERRAIN_SURFACES[m]);
  const materials = cells.map((m) => (typeof m === 'number' ? (m === base ? 0 : m + 1) : m));
  return { ...doc, terrain: { ...t, groundTheme: theme, grounds, materials } };
}

/** Race mode's own settings on a track path, unused since race mode was removed (v38 -> v39 drops them). */
export const DEAD_RACE_KEYS = ['laps', 'grid', 'vehicle', 'combat'] as const;

/** v38 -> v39: each path's `race` without DEAD_RACE_KEYS (everything else as it was). */
export function dropRaceSettingsV39(doc: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(doc.paths)) return { ...doc };
  const paths = (doc.paths as unknown[]).map((p) => {
    if (!p || typeof p !== 'object' || !('race' in p)) return p;
    const race = (p as { race?: unknown }).race;
    if (!race || typeof race !== 'object') return p;
    const kept = Object.fromEntries(Object.entries(race).filter(([k]) => !(DEAD_RACE_KEYS as readonly string[]).includes(k)));
    return { ...p, race: kept };
  });
  return { ...doc, paths };
}

/** The race track's own settings as they were in v22 (missing = the v22 defaults). */
const V22_TRACK_DEFAULTS: Record<string, unknown> = { width: 12, loop: true, laps: 3, grid: 8, vehicle: 'kart', combat: false, surface: 'asphalt', curbs: true, ambient: 0, ambientVehicle: 'kart', pit: null };

/**
 * v22 -> v23: every path is one kind of thing (schema.ts MapPath).
 * - A v22 path (a road: id, style, width, points, loop, lay) keeps all that, `loop` renamed `closed`, used as a road.
 * - The v22 `track` becomes the first path, used as a road and a race, with the classic curve the track always
 *   had and `lay: false` (the race road was drawn over the ground as authored, never laid in on load), so it is
 *   raced and drawn exactly as before. Its surface (asphalt or dirt) is the road's style.
 * - NPC squads had no routes before v23 (patrol walked to a target entity and back, which stays as it is).
 */
export function migratePathsV23(doc: Record<string, unknown>): Record<string, unknown> {
  const { track, ...rest } = doc;
  const old = Array.isArray(doc.paths) ? (doc.paths as Record<string, unknown>[]) : [];
  const paths: Record<string, unknown>[] = old.map((p) => {
    const { loop, ...keep } = p;
    return { ...keep, closed: loop === true, uses: ['road'] };
  });
  if (track && typeof track === 'object') {
    const t = { ...V22_TRACK_DEFAULTS, ...(track as Record<string, unknown>) };
    const ids = new Set(paths.map((p) => p.id));
    let id = 'race_track';
    for (let n = 2; ids.has(id); n++) id = `race_track_${n}`;
    paths.unshift({
      id,
      points: t.points,
      closed: t.loop,
      uses: ['road', 'race'],
      width: t.width,
      style: t.surface === 'dirt' ? 'dirt' : 'asphalt',
      lay: false,
      curve: 'classic',
      race: { laps: t.laps, grid: t.grid, vehicle: t.vehicle, combat: t.combat, curbs: t.curbs, ambient: t.ambient, ambientVehicle: t.ambientVehicle, pit: t.pit },
    });
  }
  return paths.length ? { ...rest, paths } : (({ paths: _none, ...r }) => r)(rest);
}

/**
 * A release stamp made before v45 still describes a map whose only change since is v45's (groundLayersV45: the same
 * ground, stored as base and painted cells). The terrain is put back in the old encoding to check the stamp; one that
 * matches is carried over to the map as it is now (same mapId, versionId and revision; the new hash and format), as
 * carryReleaseOverRaceDrop does for v39. Anything else: the map unchanged.
 */
export function carryReleaseOverGroundLayers(map: MapDocument): MapDocument {
  const r = map.metadata.release;
  if (!r || r.schemaVersion >= 45 || !map.terrain || releaseCurrent(map)) return map;
  const back = withOldGroundEncoding(map);
  if (!back || mapContentHash({ ...back, formatVersion: r.schemaVersion as MapDocument['formatVersion'] }) !== r.contentHash) return map;
  return { ...map, metadata: { ...map.metadata, release: { ...r, contentHash: mapContentHash(map), schemaVersion: MAP_FORMAT_VERSION } } };
}

/**
 * A release stamp made at v50 still describes a map whose only change since is v51's (categoryV51: the tag pairs
 * became one category). The file's own pairs (`raw`) are put back in place of the pick to check the stamp; one that
 * matches is carried over to the map as it is now (same mapId, versionId and revision; the new hash and format), as
 * carryReleaseOverGroundLayers does for v45. Anything else: the map unchanged.
 */
export function carryReleaseOverCategoryPick(raw: unknown, map: MapDocument): MapDocument {
  const r = map.metadata.release;
  if (!r || r.schemaVersion !== 50 || releaseCurrent(map)) return map;
  const md = raw && typeof raw === 'object' ? (raw as { metadata?: { categories?: unknown } }).metadata : undefined;
  const { category: _c, ...rest } = map.metadata;
  const back = { ...map, formatVersion: 50, metadata: { ...rest, ...(md && 'categories' in md ? { categories: md.categories } : {}) } } as unknown as MapDocument;
  if (mapContentHash(back) !== r.contentHash) return map;
  return { ...map, metadata: { ...map.metadata, release: { ...r, contentHash: mapContentHash(map), schemaVersion: MAP_FORMAT_VERSION } } };
}

/** The map with its terrain as groundLayersV45 found it (the eight layers' indices, no Ground theme), or null when it isn't one that migration made. */
export function withOldGroundEncoding(map: MapDocument): MapDocument | null {
  const t = map.terrain;
  if (!t) return map;
  const layers = TERRAIN_MATERIALS.map((m) => TERRAIN_SURFACES[m]);
  if (!t.grounds || t.grounds.length !== layers.length || t.grounds.some((g, j) => g !== layers[j])) return null;
  const base = layers.indexOf(GROUND_THEMES.find((g) => g.id === t.groundTheme)?.base ?? '');
  const { groundTheme: _g, grounds: _l, ...rest } = t;
  const materials = t.materials.map((m) => (m === 0 ? base : m - 1));
  if (materials.some((m) => m < 0)) return null;
  return { ...map, terrain: { ...rest, materials } };
}

export class MapMigrationError extends Error {}

/**
 * Bring a raw (already JSON-parsed, not yet schema-validated) document up to
 * the current format version. Never mutates the input, so the caller still
 * holds the original if a migration fails.
 */
export function migrateMapDocument(
  raw: unknown,
  migrations: ReadonlyMap<number, Migration> = MIGRATIONS,
  targetVersion: number = MAP_FORMAT_VERSION,
): { doc: Record<string, unknown>; fromVersion: number } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new MapMigrationError('map document must be a JSON object');
  const obj = raw as Record<string, unknown>;
  // Maps saved before the game was renamed from ChronoSplit carry the old format name.
  if (obj.format !== MAP_FORMAT && obj.format !== LEGACY_MAP_FORMAT) throw new MapMigrationError(`not a Tile Trigger map (format=${String(obj.format)})`);
  const fromVersion = obj.formatVersion;
  if (typeof fromVersion !== 'number' || !Number.isInteger(fromVersion) || fromVersion < 1) {
    throw new MapMigrationError(`invalid formatVersion ${String(fromVersion)}`);
  }
  if (fromVersion > targetVersion) {
    throw new MapMigrationError(`map format v${fromVersion} is newer than this game supports (v${targetVersion})`);
  }
  let doc: Record<string, unknown> = { ...structuredClone(obj), format: MAP_FORMAT };
  for (let v = fromVersion; v < targetVersion; v++) {
    const step = migrations.get(v);
    if (!step) throw new MapMigrationError(`no migration from map format v${v}`);
    doc = { ...step(doc), formatVersion: v + 1 };
  }
  return { doc, fromVersion };
}
