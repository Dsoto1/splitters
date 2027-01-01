# Map and asset budgets

How big maps can get, and what an asset may cost, so Tile Trigger stays smooth
in a browser on an ordinary laptop (integrated graphics, 8 GB RAM) with 8–24
players and bots.

## Map budgets

The validator (`validateMap`, MapMaker's warnings badge, `pnpm validate-map`)
warns when a map goes over these. They are soft limits: the map still loads
and plays, it may just run slowly on weaker machines. Hard limits come from
the map format (8,192 entities since map format v48, 4,096 before; terrain 161 × 161 vertices).

| What | Budget | Why |
|---|---|---|
| Playable footprint | 400 m across | Bot navigation, network relevance and draw distance are tuned for this. Terrain tops out at 320 m. |
| Tiles | 1,500 | Merged into a few meshes; mostly a navmesh build-time cost. |
| Props | 1,500 | Untinted props are GPU instances (one draw call per model), so the cost is mostly in the variety of models (next row). |
| Different prop models | 120 | Each model is a download (≈20–100 KB) and one draw call per part. 120 since 2026-11-21 (80 before; the owner's call): see "120 different prop models" below. |
| Solid free blocks | 3,000 | Merged into the level's meshes by material, like tiles (a castle hall is a few hundred blocks); the cost is mostly the navmesh build when the map loads. |
| Breakable / crumbling / trapdoor blocks | 150 | Each is simulated every tick and its state is sent to players. |
| Bodies of liquid | 32 | Each is a see-through surface (transparency is expensive). |
| Active pieces | 300 | Doors, traps, zones, NPC squads, vehicles, pads and buttons think every tick. |
| Lights | 256 | Lights are clustered (each pixel only adds up the lamps that reach it), but overlapping ones still cost every pixel they light; fixtures nothing switches are merged into a few meshes. |

**Environment species** (`env.*` placements: the procedural trees, shrubs, ground cover, boulders and cliffs,
docs/PROCEDURAL_ENVIRONMENT.md) have their own budget and don't count toward Props or Different prop models. They
draw as thin instances batched per species, variant, level of detail and 64 m sector, so a copy costs far less than
a prop; what grows with the count is collision and navigation. `env_showcase` (2,001 trees, 401 boulders, 30 cliff
panels, 94 shrubs) sits inside every row.

| What | Budget | Why |
|---|---|---|
| Environment species placed | 4,000 | Batched draws, so mostly memory for the instance lists and a share of the level's load. |
| Colliding species (trees, boulders, cliffs) | 3,000 | Each is one or more static shapes in every player's physics and in the navmesh build (trunk capsules, a boulder hull). |
| Cliff panels | 120 | Each is a triangle-mesh collider (≤ 200 triangles) and a navigation boundary. |
| Different species variants | 24 | Each is a download (≤ 400 KB) and its own set of batches per sector. |

Without `?env=1` (until Phase 4) species still draw as one prop node each, at level 0: a map near these budgets is
only smooth with the environment renderer on.

Suggested sizes by player count:

| Map | Players | Footprint | Typical content |
|---|---|---|---|
| Arena / skirmish | 2–6 | 40–100 m | 50–300 tiles, up to 300 props |
| Standard | 4–12 | 100–200 m | 200–800 tiles or a 160 m terrain, up to 800 props |
| Large (vehicles) | 8–24 | 200–400 m | 240–320 m terrain, up to 1,500 props, 4–10 vehicles |

### 120 different prop models (2026-11-21)

The budget of different prop models a map went from 80 to 120 (the owner's call: "Raise per map prop limit").
`MAP_BUDGETS.propModels` in `map/validate.ts` is the one number: the validator's `budget.prop_models` warning,
MapMaker's Models row (amber from 96, red past 120) and Dress room's model limit (`modelBudget`) read it.

- **No map format step.** The budget is a warning and always was: `budgetIssues` only makes warnings, and `loadMap`
  refuses a map on errors alone, so a build from before the change loads, hosts, joins and publishes a map of 81-120
  models and says "budget 80" in MapMaker's warnings and `pnpm validate-map` (which fails on errors only). What an
  older build does do: its quality gate "Within its budgets" (`map/qualityGates.ts`, `pnpm quality-gates`) fails a core
  map past 80, as it does for any row.
- **The draw estimate did not move.** MapMaker's Draws row (a draw per different untinted prop model, tinted prop,
  species variant and liquid) keeps its scale of 136 (`DRAW_ESTIMATE_BUDGET`; it was 80 + 24 + 32). It is the
  performance bar, and the models cost what they cost (below), so the 40 more models are not 40 more draws for free: a
  map of 120 models is amber on Draws by them alone and goes over with 17 tints, variants and liquids on top. St.
  Jasper's at 120 models would read 131 of 136.

**Measured** (2026-11-21, St. Jasper's, 74 models, against a throwaway copy with 46 more props, each a model the map
doesn't have, from across the catalogue, one beside a prop already there, west to east: 120 on MapMaker's row, 119
as played, since three are retired props that play as their replacements. `tools/perf/client-perf.mjs`'s still mode
at 1280 × 720, Medium, no weapon, its four views and two more at eye height; headless Chromium on SwiftShader, load
4-5, each side twice, alternating, in one sitting):

| | 74 models | 119-120 models | |
|---|---|---|---|
| Draw calls, overview SW / NE | 426 / 434 | 509 / 506 | +83 / +72 |
| Draw calls, eye height (four views) | 357, 485, 442, 458 | 399, 557, 486, 521 | +42 to +72 |
| Draw calls, mean of the six | 434 | 496 | +62 (14 %) |
| Meshes in the scene / materials | 2,418-2,524 / 537-544 | 2,594-2,700 / 616-623 | +176 / +79 |
| Triangles drawn, mean | 1.288 M | 1.296 M | +0.6 % |
| Prop model files fetched | 81, 4.44 MB | 126, 6.22 MB | 45 files, 1.78 MB (0.93 MB gzipped; 3-276 KB each, 39 KB on average) |
| Page opened to playing (cold cache) | 67.8 s, 69.8 s | 71.0 s, 72.0 s | about +3 s (4 %); the two runs of a side are 1-2 s apart |
| Match made (physics, navmesh) | 4.45 s, 4.30 s | 4.77 s, 4.65 s | +0.3 s, near the spread |
| `loadMap` (node, warm, six each) | 267-357 ms | 269-348 ms | none |
| Map file (MapMaker) / as played, gzipped | 763 KB / 55 KB | 775 KB / 56 KB | +12 KB / +1 KB |

The counts were the same in both runs of a side, view for view. So a model costs what the row says: its file (here
39 KB on average, 1.8 MB for the 46) and one to two draws when it is in view (62 more draws for 45 more models, with
the shadow pass and levels of detail in that), almost no triangles, and no measurable time in `loadMap` or the match
build. The load time is this machine's (software rendering, shaders compiled on the CPU): read the 4 %, not the
seconds. Not measured: frame time (SwiftShader), a real GPU, a phone, a slow connection (1.8 MB more is about 1.5 s
at 10 Mbit/s), a joiner over WebRTC (the welcome grows by the map's 1 KB, the models come from the site).

### Entity cap (map format v48)

A map holds at most **8,192 entities** (owner, 2026-11-18, for St. Jasper's steps 7-10 and the island direction;
4,096 before): `MAP_MAX_ENTITIES` in `map/mapKeys.ts` is the schema's cap, `RESOURCE_BUDGETS.entities` (the load
budget and MapMaker's Entities counter) and `SET_PIECE_PLAYED_MAX.entities` (the map as played, set pieces' parts
included). The tile cap (4,096), the prop (1,500), block (3,000) and light (256) budgets and the JSON cap were
unchanged (the JSON cap went to 3 MiB on 2026-11-22, below). v48 is an identity step in `migrate.ts`: nothing an older map says changes; an older build refuses a v48
map instead of failing on its entity count. Entity indices travel as JSON numbers (no bit widths in the protocol), so
the net code needed no change; `entityCap.test.ts` loads an 8,192-entity map, refuses 8,193, and sends the last
entity's state through the welcome and the snapshot stream.

**Against the 3 MiB cap** (owner, 2026-11-22: "Raise to 3 MB"; 2 MiB before). `RESOURCE_BUDGETS.mapBytes` is the raw
JSON cap wherever a map arrives: `loadMap` before parsing (hub, Host Service, browser host, joiner, MapMaker's import),
the as-played check in `validateMap`, the publish and Community Pick request bodies (`publish.ts`, `community.ts`), and
MapMaker's Size counter and Change grid. A joiner inflates a welcome up to 6 MiB (`MAX_INFLATED_MESSAGE`, `peerZip.ts`;
4 MiB before), room for a 3 MiB map as played with its defaults filled in. Compact JSON (the map as played, a joining player's welcome) costs about 150-215 bytes an
entity; MapMaker's file is indented, a number array over several lines, about 290-330 bytes an entity. So:

| Map | Entities | File (MapMaker) | As played (compact) |
|---|---|---|---|
| St. Jasper's today | 3,872 as played | 1.04 MB | 1.0 MB (216 B an entity, 188 KB the rest) |
| St. Jasper's mix at the cap | 8,192 | ≈ 2.4-2.6 MiB placed by hand (fits; it was over 2 MiB past ~5,600) | ≈ 1.87 MiB (fits) |
| Made-up lean mix (`entityCapMap.ts`) | 8,192 | 2.3 MB (fits; over the old 2 MiB) | 1.2 MB (welcome after defaults 1.6 MB) |

At 3 MiB a file of 8,192 things placed by hand fits as MapMaker writes it (about 290-330 bytes an entity, up to
≈ 2.6 MiB); at 2 MiB it got there only through set pieces. If more room is ever needed, the fix is in `serializeMap`
(one entity a line, ~35 % smaller) rather than a bigger cap.

**Join time at 3 MiB** (2026-11-22, `entityCap.test.ts`, "a map file near the 3 MiB cap"; this container, Node): the
lean 8,192 mix with every ID at 64 characters is a 2.69 MiB file. The host's `loadMap` and match setup take about
1.2 s; the welcome is 2.02 MiB as JSON and 68 KiB compressed on the wire; the joiner's inflate, parse and `loadMap`
take about 0.3 s. The joiner's scene build after that is the map's own cost (entities and models, below), not the
file's size.

**Measured** (2026-11-18, this container under load ~20, so read the ratios; the made-up 160 m map, 4,096 vs 8,192,
same footprint, twice as dense):

| | 4,096 | 8,192 |
|---|---|---|
| loadMap + validate (node, warm) | 280 + 150 ms | 320 + 100 ms |
| Match build: physics, navmesh (node, warm) | 0.44 s | 0.58 s |
| Tick, 16 bots (node) | 2.8-3.6 ms | 2.4-2.5 ms |
| Snapshot to one friend | 2.2 KB | 2.1 KB (only changed states travel) |
| Welcome: raw / compressed, host compress | 826 KB / 34 KB, 150-220 ms | 1.6 MB / 65 KB, 160-230 ms |
| Joiner: inflate + parse, loadMap | 65 ms, 270-390 ms | 115-135 ms, 490-920 ms |
| MapMaker Test to playing (browser, Medium) | 9.4-11.1 s | 7.0-11.2 s (no difference past the noise) |
| JS heap in the match, MapMaker open | 450-505 MB | 645-660 MB |
| Game scene meshes / draws (spinning view) | ~2,000 / 330-545 | ~2,150 / 435-610 |
| MapMaker: all of it added at once, to the next frame | 4.0-8.0 s | 10.5-16.4 s |
| MapMaker outliner rebuild | 6-31 ms | 20-53 ms (one 730 ms outlier) |

Nothing scales worse than linearly. What grows: memory (+~170 MB, mostly MapMaker's own view, which keeps a node an
entity: 7,750 → 13,200 meshes across scenes while the match's scene goes 2,000 → 2,150), the welcome and the
joiner's loadMap (about twice), and MapMaker's cost of one huge edit (pasting thousands at once). Frame time could not
be read here (software rendering under load: seconds a frame); draw calls grow about a quarter, since blocks merge.
Not measured: a real browser host and joiner over WebRTC on this map (the perf tools play shipped maps only, and the
test map isn't one); its pieces are the welcome and joiner rows above plus the scene build in Test.

### Weather (map format v34)

Weather is drawn round the camera, so its cost doesn't grow with the map. The fall (rain or snow) is one mesh of
quads, each placed by the vertex shader from its seed, the time and the wind: one draw call, no work per drop on the
CPU (a few uniforms a frame, and a ray up for a roof four times a second). Fog banks are a second mesh of large soft
sprites (one draw). The haze it adds is the scene's own fog (no cost).

| Graphics | Drops or flakes (heavy) | Fog bank sprites (thick) | Draws added |
|---|---|---|---|
| Low (phones) | 0 | 0 | 0 (the haze only) |
| Medium | 2,500 | 10 | 2 |
| High | 6,000 | 18 | 2 |

Light rain or snow draws a quarter of these (`weatherParticles`: 25 % + 75 % × how hard). Measured (2026-11-09, a
96 m new map in TEST, the counts from `View.weather.stats`): the tiers draw exactly the rows above, two draw calls or
none; frame time on the agent's shared, software-rendered machine was noise (1.4-1.7 s a frame with or without
weather, Low), so the GPU cost still wants a look on the owner's M1 at High in a heavy storm.

## Asset budgets

Enforced by `pnpm content:check` for every imported model:

| Asset | Budget | What we actually ship |
|---|---|---|
| Placeable prop | ≤ 6,000 triangles, ≤ 400 KB | 267 Kenney props: average ≈ 260 triangles and 22 KB; the biggest (a steam locomotive) 1,666 triangles and 104 KB. 110 sci-fi kit pieces: average ≈ 520 triangles and 70 KB (their trim-sheet textures are embedded at 512 px colour + 256 px normal), the biggest (pipe column) 3,455 triangles and 242 KB; 7.8 MB for all of them, so a map using 20 of them adds ≈ 1.5 MB |
| Weapon / vehicle model | ≤ 6,000 triangles | 1,000–3,000 typical |
| Surface textures | 512 px colour + normal | 83 files, 3.2 MB in all |
| Sky photos | 2048 × 1024 JPEG | 25–125 KB each |
| Characters | shared skeleton, LODs | 9.2 MB for every body, outfit and animation |
| Creatures (NPC) | ≤ 20,000 triangles, ≤ 1.5 MB (character budget) | 5 models, 1.4 MB in all: imp 8.6k triangles / 597 KB, puglin 4.5k / 330 KB, aliens 2.1k–5.7k / 78–242 KB |

A match only downloads what its map uses: the props, sky and textures it
places, plus the weapons and characters in play. A typical map needs 2–6 MB of
props and textures on top of the game itself (≈ 7 MB of script, cached after
the first visit).

## Cheap free models

We only use free, human-made assets that are CC0 (or credit-only). The cheapest
to run are low-poly kits that share one small colour texture:

| Source | Licence | Why it's cheap | In use |
|---|---|---|---|
| Kenney 3D kits (kenney.nl) | CC0 | 50–2,000 triangles, one shared 64 px colour map per kit | 14 kits: survival, furniture, graveyard, pirate, space station, factory, mini dungeon, city, nature, castle, fantasy town, train, mini market, platformer (+ blaster, car, space for weapons and vehicles) |
| Quaternius (quaternius.com) | CC0 (Bestiary kit: QAL, see ASSET_SOURCES.md) | Flat-coloured low-poly; the sci-fi kit uses shared trim sheets | Guns, characters, animations, sci-fi set pieces, creatures |
| KayKit (kaylousberg.itch.io) | CC0 | One gradient atlas per pack | Candidate for dungeon and adventure sets |
| Poly Haven (polyhaven.com) | CC0 | Photo-real; use sparingly (heavier textures) | Sky photos |
| ambientCG (ambientcg.com) | CC0 | Scanned materials, downscaled to 512 px | All wall and floor materials |

Nothing new comes from the first two rows (owner, 2026-12-22: a gap gets a
modular piece of our own; CONTENT_PIPELINE.md, "Who made it"): they say what
still ships.

For a new prop, prefer: under 1,500 triangles, sharing an existing kit's
texture, and a simple collision box (`collide: box`, `trunk` or `none` in
`content/props/<pack>.json`).

## Keeping it fast

- Props use GPU instancing: in a match every copy of an untinted prop is an instance of its model with the model's meshes merged per material (one draw per material for all copies however many parts the model has); tinted props get their own materials, so tint sparingly.
- Destructibles (crates, barrels, panes, boards, walls) are GPU thin instances: one draw per part shape and material for the whole map; a body darkens with damage through its instance colour and a broken one's instances collapse. Pickups' shapes are instances too.
- Terrain plants (our generated grass, flowers, ferns and shrubs; pebbles and eelgrass from packs) are thinned in 32 m chunks and drawn in 64 m sectors (one draw per plant part per sector, culled per sector) only near the camera, casting no shadows. The generated ones use the environment's shared materials (wind in the vertex shader; grass lit by two lights at most, flower heads and fronds alpha-tested), the pack ones a plain lambert material. Grass, tall grass, flowers and pebbles thin out with distance (all of them close by, a third at the edge of their range) and by graphics setting (Low: half the range and a third as many; Medium: 80% of the range, three quarters as many); low plants and bushes always grow in full.
- Distant scenery is built from a few large meshes and fades into haze.
- Bots path on a navmesh built once per map.
- City facades are GPU thin instances: one draw per piece and material, however many bays use it. Where a brick, shop or plaster one ends beside a wall without one, a plain panel shuts it (2 to 4 triangles a storey, plaster 28, and 2 to 4 at its cornice); where its corner column stands half a metre farther out, outside a yard's own wall, it goes on to it (as many triangles a storey, plaster 56 on the ground floor, and 6, 30 or 112 of cornice). The packs' panels have sides of their own. An outer corner is one column a storey (64 triangles, hull 60, glass and neon 36, metal 16); the top one goes on past the cornices over the roof line (the metal one under a stone cap of 64).
- Borders cost a few dozen draw calls however long the boundary (merged meshes and thin instances; low-poly conifers stand in for trees behind the front row, the window texture for facades above the second storey). The detailed models (front-row trees, facades) are split into 120 m squares so the ones behind you are culled: Apex Ring's 1.58 km boundary was ≈0.6 M triangles wherever you looked.

### 32 v 32 in a browser, 64 v 64 on a dedicated host (performance round 4)

Since round 4 a browser runs at most 32 v 32 (`BROWSER_MAX_PLAYERS` 64; phones 16) and a dedicated host 64 v 64
(`MAX_PLAYER_SLOTS` 128). A map offering more than 24 a side (Iron Coast's 24-32 in a browser) should keep the
48 v 48 budgets below, which a 32 v 32 browser match sits inside; a map for 64 v 64 on a dedicated host spreads its
players (the client draws whoever is in view: far characters are cheap, but 60 in one view at High is about the
limit on an M1 Pro) and should be benched at 128 on the host's machine: `pnpm bench 128 60 maps/<map>.json
--mode=core.tdm --viewers=128 --wire` (each player is sent about 25-55 KB/s). docs/PERF_96.md, "Performance round 4".

### Big maps at 48 v 48

The server's tick (60 Hz, 16.7 ms) and a player's frame both grow with the
crowd, so a map meant for 96 players should stay inside these on top of the
budgets above:

- **Lights**: up to 256 (validator). Only lights that logic switches, or that
  start off or blinking, cost a draw call each; the rest share materials and
  their fixtures are merged. Prefer `fixture: 'none'` for fill light.
- **Terrain**: the format's 161 × 161 at 2 m (320 m) is the most a map should
  use; 2.5 m spacing (400 m) is fine for open ground. Character movement on
  terrain is the dearest thing the server does: bots in big matches use a
  coarse move over it (the terrain's height function instead of its collision
  mesh), players keep the exact one.
- **Navigation**: one navmesh at 0.2 m cells for every map. Coarser cells
  (0.25–0.3 m) halve the build on Norman Shores and Apex Ring but close
  doorways (40% of Norman Shores' spawn pairs lost their route), so there is
  no per-map setting; keep big maps connected with wide openings (≥ 1.4 m)
  instead. Routes may be long: path searches have 65,535 nodes and 8,192
  polygons, and routes that don't exist are remembered.
- **Water in the middle**: a lake or a canyon nobody can cross makes every
  route go round it; give it two crossings or more so bots spread out.
- **Props**: instanced, so the count matters less than the number of
  different models (120) and tints (each tint is its own material).
- **Measure**: `pnpm bench:96:maps` (server, 96 bots, 60 s a map) and
  `node tools/perf/client-perf.mjs <map>` after `pnpm build` (headless
  Chromium, 96 players offline: draw calls, meshes, triangles, shadow casters).

#### Before and after (October 2026 performance pass)

Server, 96 bots, Team Deathmatch 48 v 48, 60 s (`pnpm bench:96:maps`), four
bots standing in for players. The box (4 cores) was shared with other heavy
jobs at load 16–24 for the comparison runs, so wall-clock ticks were 2–3×
inflated; the process CPU time per tick is the fairer measure (at load ~3 the
old code's average tick matched its CPU time). Old and new ran alternately,
map by map.

| Map | CPU ms/tick before | after | Path queries failing before | after | Kills before → after |
|---|---|---|---|---|---|
| Norman Shores | 13.5–14.3 | 7.4–7.5 | 70% (4,485 of 6,387) | 2–3% | 4 → 1–2* |
| Apex Ring | 11.9–13.3 | 8.5–9.1 | 2% | 1% | 34 → 32 |
| Capitol Mall | 12.3–12.6 | 8.1–8.7 | 41% | 2–4% | 32 → 27–32 |
| Riot Junction | 10.8–11.0 | 8.7–9.2 | 1% | 1% | 80 → 87–91 |
| Eagle Spires | 12.1–12.5 | 7.7–7.8 | 55% | 17–19% | 40 → 30–37 |
| Shingle Point | 12.4 | 8.5–8.7 | 19% | 7–8% | 41 → 38–40 |
| Frost Basin | 11.8 | 7.9–8.0 | 40% | 14–16% | 33 → 30–31 |
| Primeval Park | 15.7 | 9.9–10.0 | 16% | 13–14% | 103 → 71–89 |

\* Norman Shores' sides start on opposite shores; bots now take the long way
round (they used to give up and idle at the water: 8.6% idle samples before,
2.5% after) and a minute is barely enough to cross. Remaining failures are
goals truly out of reach (roofs, pads' far ends); they are remembered, so they
cost a lookup. Where the time goes now (CPU, per tick): bot thinking 2–4 ms,
character moves 2–4 ms (almost all coarse), vehicles and traffic < 1 ms
(Apex Ring's ambient karts ~2 ms), snapshots ~0.5 ms.

Client, headless Chromium (SwiftShader, so frame rates are meaningless; draw
calls and triangles are not), 96 players offline, Medium graphics:

| Map | Draw calls before | after | Triangles drawn before | after | Shadow-map casters before | after |
|---|---|---|---|---|---|---|
| Norman Shores | 6,116 | 2,389 | 7.34 M | 4.35 M | 6,316 | 1,447 |
| Frost Basin | 3,892 | 1,157 | 1.95 M | 0.69 M | 3,853 | 1,175 |

Terrain plants on Norman Shores (the grassiest big map), in view: before,
≈0.61 M triangles of grass in PBR materials, all of it also drawn into the
shadow map; after, 0.52 M on High, 0.31 M (2,500 plants) on Medium, a lambert
material and no shadow casting. Apex Ring on Medium: 0.07 M.

### Clumped 48 v 48 (bot AI pass, October 2026)

The owner's report: 48 v 48 gets choppy when the bots bunch up. In a clump
every bot sees dozens of enemies: before this pass each perception cast a sight
line to every enemy in view (200–260 rays a tick on the clumped maps), and
every fighting bot thought in full every tick.

**Measure**: `pnpm bench:96:clump` (96 bots, TDM 48 v 48, 10 s warm-up then
30 s, Norman Shores, Frost Basin and Riot Junction, each spread out as they
play and clumped: everyone put on a ~40 m patch in the middle, each side on
its half, respawns put straight back). Add `--skills=mixed` for accuracy per
bot skill. It prints process CPU per tick (avg, p95 tick by tick) and a
breakdown: bot think (perception, decisions, paths, aim, sight rays), movement
(character moves), combat (firing, bullets in flight) and the rest.
`packages/shared/test/clumpPerf.test.ts` keeps a clump within 1.35× the
spread match's CPU a tick, with fewer than 90 sight rays a tick. Since
2026-12-11/12 (owner) the ratio is taken over seeds 41 to 45 (lane B's
five-seed version, which `wip/bot-notice`'s three-seed one deferred to): one seed's brawl swung with unrelated changes
(seed 42 went from about ×0.8 to ×1.2 after one on main, and main's own code
measured ×1.42 on CI, check/split-screen-2 3532ba2b1).

**What changed** (big matches only, past `BOT_FULL_RATE` bots; smaller
matches think and see exactly as before, only cheaper rays and fewer
allocations reach them):

- Bots think in full at 20 Hz (`BOT_THINK_EVERY` = 3 ticks, staggered by
  slot). In between, a fighting bot *steers* (`BotBrain.steer`): perception
  still runs on its own schedule, the aim tracks the target and the trigger
  discipline runs every tick, and the move carries on; it falls back to a full
  think when perception changes target, a decision is due (10 Hz), it is hurt
  or shot at, or it was doing anything but aiming and shooting. A bot with
  nobody to fight repeats its last move between thinks (as before, but two
  ticks in three instead of one in two).
- Think budget: at most an even share (thinking bots / 3) + 6 full thinks a
  tick; the rest of those due wait one tick (steering, or holding their move
  and trigger) and go first on the next. The loop starts at a different bot
  every tick (round robin) and nobody waits two ticks running. The budget is the
  living bots' alone: one waiting to respawn thinks one tick in three as they do
  and takes nobody's turn (S01, `botThinkBudget.test.ts`; until then each fallen
  bot thought every tick and counted, so with half a team down the living ones
  were put off a tick for nothing).
- Perception casts sight lines nearest first (sticking with the current
  target): at most 16 while looking for a target, 6 once it has one. Enemies
  it had no ray for stay tracked (reaction time kept) for half a second.
- `SightCache`: actor-to-actor sight lines are symmetric, so one ray answers
  both bots, and is reused for up to 6 ticks while neither eye has moved
  0.6 m. Cleared when a door, breakable or built piece changes
  (`PhysicsWorld.structureVersion`).
- Cheaper rays: `PhysicsWorld` casts through one reused `Ray` (no vectors made
  per cast): about a third cheaper a ray (5.7 → 3.6 µs on Riot Junction,
  11.3 → 7.2 µs on Frost Basin, 8,700–8,900 eye-to-eye rays in a clump).
- A spatial grid (`ViewGrid`, 8 m cells) of each side's living members, built
  once a tick, for keeping teammates apart. (Perception doesn't use it: in a
  clump everyone is in sight range anyway, and the nearest-first cap bounds the
  work.)
- Fewer allocations: inventory views reused tick to tick, perception scratch
  arrays, one view shape for every bot (keeps the bot code monomorphic: a
  property added to some views made all bot code measurably slower), no
  per-bot closures, coasting copies the input field by field, bullet target
  lists shared per side for a pass.

**Results**, CPU ms per tick (process CPU, breakdown scaled by CPU/wall), old
and new run alternately, map by map, on a 4-core box shared with other
agents (load 11–14). The simulation is deterministic, so kills, accuracy and
stuck counts are exact for these seeds; times vary ±0.3 ms run to run.
p95 is dominated by the box's load (scheduling), not by the code.

| Map | Layout | Code | CPU avg | CPU p95 | Bot think | Movement | Combat | Rest | Sight rays/tick | Full thinks/tick |
|---|---|---|---|---|---|---|---|---|---|---|
| Norman Shores | spread | before | 6.24 | 14.1 | 2.04 | 3.66 | 0.10 | 0.44 | 1 | 49 |
| | | after | 6.20 | 14.7 | **1.73** | 3.90 | 0.09 | 0.48 | 1 | 33 |
| | clumped | before | 8.17 | 17.3 | 2.83 | 4.09 | 0.67 | 0.57 | 260 | 92 |
| | | after | **7.21** | 15.0 | **2.02** | 4.29 | 0.43 | 0.47 | **29** | 59 |
| Frost Basin | spread | before | 6.93 | 15.4 | 2.54 | 3.56 | 0.28 | 0.55 | 10 | 57 |
| | | after | 6.47 | 14.3 | **1.94** | 3.75 | 0.17 | 0.61 | 7 | 40 |
| | clumped | before | 7.08 | 15.5 | 3.25 | 2.80 | 0.45 | 0.58 | 124 | 81 |
| | | after | 7.10 | 15.5 | **2.45** | 3.59 | 0.53 | 0.53 | **37** | 52 |
| Riot Junction | spread | before | 7.68 | 15.8 | 2.85 | 3.50 | 0.63 | 0.71 | 99 | 72 |
| | | after | **6.80** | 13.7 | **2.23** | 3.61 | 0.39 | 0.57 | **33** | 39 |
| | clumped | before | 6.42 | 13.4 | 2.65 | 2.69 | 0.53 | 0.55 | 211 | 86 |
| | | after | **5.89** | 13.0 | **2.10** | 2.77 | 0.48 | 0.54 | **33** | 52 |

Bot thinking is 21–29 % cheaper in a clump and 15–24 % spread out; sight
rays 4–9× fewer. Clumped over spread CPU: 1.31 → 1.16 (Norman Shores),
1.02 → 1.10 (Frost Basin), 0.84 → 0.87 (Riot Junction). Character movement is
now the larger half of a tick (3–4 ms), and moved up where bots stand still
less (Frost Basin clumped: idle samples 17.7 % → 12.6 %): that is the next
thing to cut.

Behaviour (mixed easy/normal/hard bots; accuracy = rounds that hit / fired):

| Map, clumped | Easy before → after | Normal | Hard | Kills | Stuck recoveries |
|---|---|---|---|---|---|
| Norman Shores | 29.8 → 31.9 % | 42.4 → 43.5 % | 58.8 → 62.1 % | 365 → 350 | 36 → 72 |
| Frost Basin | 13.0 → 7.2 % | 26.3 → 23.8 % | 34.8 → 34.0 % | 143 → 91 | 56 → 80 |
| Riot Junction | 23.8 → 22.1 % | 35.9 → 37.9 % | 50.7 → 52.5 % | 278 → 250 | 39 → 91 |

One-on-one aim (`botai.test.ts`, 15 m strafing target) is unchanged to the
round: easy 19.5 %, normal 38.8 %, hard 59.1 %; pistol at 8 m 35.9 % strafing,
50.3 % still. Trade-offs: rounds fired in a clump are 5–15 % fewer (bots
think less often about *whether* to fight, not about aiming), Frost Basin's
clump had fewer kills and its easy bots hit less in this seed, and stuck
recoveries roughly double in clumps (bots crowding each other keep their move
a tick or two longer before re-pathing; they recover as before).

### Player settings (Options)

- **Render scale** (default Auto): pixels drawn per screen point. Retina
  screens have two per point, so Native draws four times as many pixels as
  Standard; Auto draws 1.25 per point (barely softer, much cooler on
  laptops). Performance draws 0.75. Applies at once.
- **Frame cap** (default 60 fps): ProMotion displays refresh at 120 Hz and the
  game would otherwise draw every refresh; 30 fps for battery, Unlimited to
  follow the screen. Applies at once. Frames fall due on a steady beat
  (`FramePacer`): a refresh within a few milliseconds of the due time draws,
  so a 60 Hz screen draws every refresh under the 60 cap (skipping any refresh
  that came 1.5 ms early dropped about one frame in ten when callbacks wander
  by a few milliseconds).
- **Graphics** (Low / Medium / High): shadows, then far shadows, ambient
  occlusion, bloom and light shafts; the border's detailed trees and facades
  are drawn to 160 m on Low and 260 m on Medium (the low-poly rows behind
  them always). Applies from the next match.

On a MacBook (M1) the defaults (Auto, 60 fps, Medium) keep the fans quiet; High
with Native scale at 120 fps is roughly six times the GPU work.
