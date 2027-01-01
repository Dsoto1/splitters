# Fewer prop draws: per-pack material atlases and merged still props, 2026-11-23

QUEUE Features (owner, 2026-11-23: "make the game run better"), lane B, branch `wip/propatlas-1123`. St. Jasper's issued
about 600 draws a frame, most of them props, and the owner's M1 is bound by the page's main thread
(`RenderingGroup._RenderSorted` 29 % of it: docs/PERF_DRAWS_2026-11-23.md). The owner asked for (1) per-pack material
atlases, so a prop of many materials (the household cupboard sink: 15 draws on St. Jasper's) is one draw, and (2) "include
the mirror with that sink to reduce even further": still props that stand together and share a material drawn as one.
Each saving has its own switch (`game/perfSwitches.ts`): `?perfoff=propatlas`, `?perfoff=propmerge`.

## What changed

1. **Per-pack material atlases, at build time** (`tools/content/prop-atlas.mjs`, run by `prepare-props.mjs`; docs/
   CONTENT_PIPELINE.md, "Prop material atlases"). Every flat-colour material's colour moves into the vertices it paints
   (`COLOR_0`, 8 or 16 bits: the near-blacks keep their shade) and the material keeps white; every material gets its
   pack's atlas key, `extras.atlas = "<pack>/<kind>"`, the kind being everything it draws with but that colour
   (roughness, metalness, alpha, emission, both sides, the surface's detail map, a texture's pixels). The materials stay
   separate in the file, so `?perfoff=propatlas` draws exactly as before.
   - **Textured materials are keyed, not repacked**: a texture's coordinates may repeat (planks, bricks), which an atlas
     cell would break, and packing pictures of different sizes into one would blur the small ones' mips. Their key is
     their picture's pixels, so the Kenney kits' shared colour map is one material for every prop of a pack that uses it
     with the same surface; a textured prop with two pictures stays two draws.
   - **Left alone**: nature props (the environment's own batches) and a fire prop's flame materials (hidden by name).
2. **One material per atlas kind in the game** (`propatlas`; `content/models.ts` `atlasMaterial`): a model's parts are
   merged per kind instead of per material, and the kind's material is shared by every model of the pack (and its levels
   of detail). The generated kit families (`kit/`), already one material per surface with their colours in their
   vertices, share theirs by what they are (name, surface, factors): every `kit_wood` on the map is one material.
3. **Still props merged per square and material** (`propmerge`; `game/propBatches.ts`, `game/propMerge.ts`). Every still
   prop that can't break, of a model whose parts are opaque and whose vertices times its copies on the map stay under
   120,000, is no longer a thin instance of its own model: the copies in each 128 m square (the batches' squares) are one
   mesh per material, whatever their models, placed and with their tints in their vertex colours. A mesh holds each copy
   at every level of detail its model has, and its index list draws each copy at the level it is at now (by its own
   distance and size, as before); a level change rebuilds that square's index lists only. Merged meshes cast no shadow
   themselves: each model's copies that cast do so through static shadow-only thin instances at full detail, merged into
   the shadow proxies (as models with levels of detail already did since `smallcasters`), so the shadow pass is
   unchanged. Breakable props kept their batches then (since 24 December they are merged too: "What can break too",
   below); props that ride movers, see-through ones (glass) and heavy models with many copies keep their batches or GPU
   instances.
   - **The sink and the mirror.** St. Jasper's has no mirror over its sinks (the dorm rooms' sink stands by a desk, a
     closet and the door; nowhere on the map is there a mirror prop), and its 124 sinks stay a thin-instance batch: merged
     they would copy 3,544 vertices 124 times (440,000 vertices for one model) to save one draw per 128 m square. With
     the atlas that batch is one draw per square instead of three. Wherever a map maker puts the Wall Mirror
     (`hh_mirror`, placed on no map yet) by a sink or any other household prop, the pack's one atlas material merges it
     with them (the unit test `propMerge.test.ts` and `propAtlas.test.mjs` check that the built sink and mirror share
     it). The mirror is a flat dark-blue panel, not a reflective surface, so nothing of it is kept apart.

## Before and after

Measured with `tools/perf/client-perf.mjs` (`PERF_STILL=1 PERF_BREAKDOWN=1`, 1280 × 720, nobody else in the map; the
standard four views and extra ones at the props), the same build each time, before = `?perfoff=propatlas,propmerge`.
SwiftShader on a shared four-core box (load 10-14 from other sessions): the counts compare, the milliseconds don't.

### St. Jasper's, High

| View | Draws before → after | Of them props (main pass) | Active meshes | Shadow-map draws |
|---|---|---|---|---|
| overview SW | 569 → **450** | 201 → **86** | 869 → 560 | 32 → 28 |
| overview NE | 574 → **461** | 195 → **82** | 776 → 478 | 28 → 28 |
| eye, middle spawn | 608 → **519** | 146 → **57** | 625 → 417 | 50 → 50 |
| eye, far spawn | 649 → **525** | 210 → **84** | 788 → 481 | 87 → 87 |
| **mean of the four** | **600 → 489 (−19 %)** | **188 → 77 (−59 %)** | 765 → 484 (−37 %) | |
| dorm room, at the sink | 486 → **449** | 65 → **33** | 382 → 335 | 35 → 32 |
| dorm room, from the door | 316 → **296** | 39 → **23** | 314 → 281 | 33 → 30 |
| bathroom (toilets, showers) | 465 → **373** | 146 → **59** | 499 → 338 | 32 → 29 |
| mess kitchen | 380 → **357** | 27 → **19** | 246 → 232 | 58 → 55 |
| dorm block from above, far | 585 → **497** | | 657 → 440 | |
| campus overview (from the south-west, high) | 575 → **454** | | 891 → 574 | |

The props left in a view after: the merged meshes (one per atlas kind and 128 m square: `kit_wood`, `kit_stone`, the
household pack's one, the Kenney kits' colour maps by surface), the batches of models too heavy to merge with as many
copies (the 124 sinks, 5 draws; the desk with hutch, 3; tall bookcases, 2), the gravestones that can break (their
batches) and the three cars (glass: see-through parts are never merged). Shadow draws don't change: the shadow proxies
already merged every still prop's shadow, and they still do.

### St. Jasper's, Medium

| View | Draws before → after | Active meshes |
|---|---|---|
| dorm room, at the sink | 246 → **215** | 350 → 304 |
| mess kitchen | 166 → **158** | 234 → 221 |
| campus overview | 468 → **345** (−26 %) | 879 → 562 |

### Maple Court (390 props of 80 models: houses with kitchens, bathrooms, sitting rooms)

| View | High: draws before → after (props in the main pass) | Medium: draws before → after |
|---|---|---|
| house kitchen (table and chairs, fridge, cooker) | 379 → **333** (69 → 31) | 243 → **203** |
| house bathroom (bath, basin, washing machine) | 366 → **330** (56 → 27) | 230 → **198** |
| hall stair, close | 299 → **247** (57 → 15) | 163 → **120** |
| the town from above, far | 509 → **406** (143 → 48) | 368 → **270** (−27 %) |

Shadow-map draws on Maple Court: 159-172 → 150-163 (the static shadow batches merge into the proxies a little better
than the per-copy instances did). Triangles drawn go up a little (Maple Court far 0.69 → 0.73 M, the house kitchen
0.81 → 0.90 M; St. Jasper's 2.36 → 2.45 M at the middle spawn): a merged mesh is culled by its 128 m square, not copy by
copy. The frame is bound by the main thread, not by the graphics card's triangles (docs/PERF_DRAWS_2026-11-23.md).

### Memory and size

Measured in the page after loading (High; `stats()` of the prop batches and the scene's geometry):

| | St. Jasper's off → on | Maple Court off → on |
|---|---|---|
| Scene meshes | 2,297 → **1,931** | 1,197 → **812** |
| Copies merged / merged meshes | 0 → 1,101 / 60 | 0 → 280 / 19 |
| Batch meshes left (thin instances) | 209 → 32 | 31 → 9 |
| Vertices on the graphics card (all geometry) | 2.10 → 3.19 M | 0.61 → 0.88 M |
| Vertex memory (estimated, 4 bytes a component) | 102 → **152 MB** (+50) | 30 → **40 MB** (+10) |
| Script heap | 462 → 435 MB (no copy of the merged vertices kept) | 304 → 286 MB |
| Loading to play | 10.9 → 10.2 s | 3.5 → 3.5 s |

The cost of merging is the graphics card's vertex memory: thin instances share one copy of a model, a merged mesh holds
each copy (at every level of detail its model has). `MERGE_MODEL_VERTICES` (120,000 a model over the map) keeps the
heavy, often repeated models (the 124 sinks, the desks with hutches, tall bookcases) as thin instances. The merged
vertices are not kept in the page (as the shadow proxies do): only the index lists are, which a level change rebuilds.

- **Prop files**: `public/props` 74.7 → 80.3 MB (+5.6 MB, +7.5 %: the vertex colours; a map loads only its own props).
  St. Jasper's 30 prop files 1.83 → 1.94 MB (its kit props are untouched), Maple Court's 56 files 2.35 → 2.67 MB;
  every file still under its budget (400 KB; the metro car, the largest, 334 → 365 KB).
- **Menu bundle**: 2,779 kB of 2,800 (after merging main; this change adds about 3 kB of script).
- **Palette pictures**: 1,760 KB in 77 atlases (index 107 KB), within their budgets.


## The look

Pictures of each view, before and after, at 1280 × 720: the scratchpad's `propatlas/shots/<map>-<graphics>-<set>-before|after/`
and side by side (before | after | difference × 4) in `propatlas/side/`. St. Jasper's, High: the dorm room at the sink, the
bathroom, the mess kitchen, the dorm block from above and the campus overview: mean difference 0.16-0.52 / 255, at most
0.8 % of pixels over 24, all of it trees and grass moving in the wind and a spinning pickup; the props, their colours,
their shadows and the light on them are the same. Medium: 0.00-0.15 / 255. Maple Court, High and Medium (the house
kitchen and bathroom, the hall stair, the town from above): 0.00-0.54 / 255, the trees outside a window and in the town.

**Against main's own files** (flat colours still in the materials; the build of `wip/draws-1123`, which shares main's
props): St. Jasper's dorm room and bathroom, Maple Court's house kitchen and bathroom: mean 0.19-0.53 / 255, at most 13
steps on any pixel off the moving trees: the colours moved into the vertices draw the same (16 bits where 8 would
shift a near-black). Close up, the sink's white cabinet, black top and grey tap read the same.

Watched for: texture bleeding at atlas seams and mip blur (none possible: textures aren't repacked, a flat colour is a
vertex colour), wrong tiling (no coordinates change), lost normal or roughness maps (none: a material keeps all its
maps and factors; only its flat base colour moves).

MapMaker's palette pictures of the 1,362 changed props and set pieces were made again (`build-palette-atlas.mjs`); the
household pack's sheet side by side with the old one shows the same colours (framed a little larger by today's
thumbnail renderer).

## What can break too (BREAK-MERGED, 24 December 2026)

Furniture breaks, so in a furnished room most pieces were left out of the merging above: eight copies or more of a model
file were a batch of their own, fewer were GPU instances, and each file in view was a draw or more. Every colour of a
piece is a file of its own. The Capacity session found it on St. Jasper's furnished copy (254 breakable pieces of 55
files; `wip/stj-capacity`, docs/verify/2026-12-24-stj-capacity/): 45 of 303 draws on Low.

**Now a breakable piece is merged with its square's other props while it stands** (`game/propBatches.ts`;
`?perfoff=breakmerge`: as before). The same rules say whether a model may be merged at all: opaque parts, its vertices
times its copies under 120,000.

- **It breaks:** the piece is out of its square's index lists in the next frame drawn, the one its debris first shows in,
  as before. The lists are made again once a frame (`stepBroken`), whatever many broke: ten pieces a blast breaks are one
  list for each material they use, not ten.
- **A new round** brings it back the same way. Somebody who joins late never sees what is already broken.
- **Its shadow** (Medium and High) never goes into the shadow proxies, which can't change. A shadow-only batch of the
  model's breakable copies in the square casts it (`breakShadows`, drawn by no camera), leaves the broken out, and counts
  its changes (`thinVersion`), so the still-shadow cache draws it again only when something breaks. Indoors nothing casts
  a sun shadow, so most furniture needs none: on the furnished copy 19 of the 254 pieces cast, in 5 batches.
- **Changing its level of detail** it dithers from one look to the other as other merged props do (`game/propFade.ts`); a
  piece that breaks in the middle of that is gone from both.
- **After a lost graphics context** the squares are made again from their models, without what is broken.

**Draw calls**, the mean of eight places, before → after on one build (`?perfoff=breakmerge` and without), 844 × 390,
nobody else on the map, `tools/perf/client-perf.mjs` `PERF_STILL=1`. St. Jasper's places are the Capacity session's eight;
the other maps' are the tool's four and the four where the most breakable furniture stands in view:

| Map | Low | High |
|---|---|---|
| St. Jasper's, the furnished copy | 303 → **258** | 434 → **381** |
| St. Jasper's, as it is on main | 238 → **227** | 356 → **345** |
| Backwoods | 290 → **267** | |
| Iron Tide | 256 → **241** | |
| Diamond Park | 185 → **168** | 268 → **234** |
| Grand Marquee | 156 → **139** | |
| Ironhold Prison | 122 → **108** | |
| Iron Maw (no rooms: few kinds, far apart) | 225.0 → 225.5 | 294 → **272** |
| Breakyard (a yard of crates) | 88.1 → 89.9 | 214 → **189** |

On the furnished copy the pieces drawn one by one fall from 42.5 to 3.9 draws and their own batches from 19.8 to 2.4;
the merged squares rise from 53.9 to 64.6. Triangles rise by 0.3 %, since a square is drawn whole. On High the shadows
get cheaper too: a piece drawn as a GPU instance drew its shadow again in every frame (`stillable`, game/shadowCache.ts),
now it is in the still-shadow cache. The two that rise on Low have no rooms: a few kinds spread over several squares,
where one draw for all copies of a kind becomes one for each square.

**What a break costs** in the frame it shows in (`shown` and `stepBroken`: the new index lists and their upload), in the
densest square of each map, 60 times, software rendering (the graphics card's own part isn't in it):

| Densest square | One piece | Ten by one blast |
|---|---|---|
| The furnished copy: 465 copies, 70 can break, 812,000 indices | 0.1 ms, 1 list, 88 KB | 0.6 ms, 3 lists, 834 KB |
| Backwoods: 95 copies, 82 can break, 77,000 indices | 0.1 ms, 1 list, 35 KB | 0.1 ms, 1 list, 30 KB |
| Breakyard: 16 copies, all can break, 27,000 indices | under 0.1 ms, 1 list, 24 KB | under 0.1 ms, 1 list, 4 KB |

It was under 0.1 ms before. A copy changing its level of detail runs the same code and costs the same, as it did.

**The picture is the same** whole, in the frame a piece breaks and the two after it, with it lying broken, after a lost
graphics context and in the next round: the camera held, Low and High, the furnished copy with 37 pieces broken and
Breakyard with 18, at most 0.11 % of pixels more than 24 steps apart, all of them the hands in front and leaves in the
wind. (Right after a lost context a wall's shadow can be missing for up to 240 frames: in one picture before this change,
in one after it.) Two differences, both the merged look's:

- A piece with fewer than eight copies on the map used to jump to its simpler look; it dithers over now.
- It keeps its shadow then. The simpler look of a GPU instance cast none in the player's own shadow map (`castsIn`,
  game/atmosphere.ts), so a drum's shadow went out some 24 m away.

**Memory and loading**, the furnished copy on Low, three loads each: 257 → 267 MB of vertex and index buffers (each copy
has vertices of its own), 317 → 320 MB of arrays in the page, the script heap the same (390, 388 MB), the time to play
the same (65.4, 63.9 s on this machine).

## Our own furniture in one material (KIT-ONE-MATERIAL, 25 December 2026)

A piece of our own kit is one material, named after its surface (`content/surfaces.json`: wood, metal, fabric …), with
its colours in its vertices. So a furnished square was a merged mesh, and a draw, for each of nine surfaces: 36 of the
225 draws a picture with St. Jasper's nine front buildings furnished, on Low (the Capacity session's count at 34 places,
`docs/verify/2026-12-24-stj-capacity/one-kit-material.md`).

**On Low nothing but two numbers tells the surfaces apart**, how rough and how metallic they are: their grain is left
off there (`content/propSurfaces.ts`). Now a square's furniture is **one mesh in one material** (`game/kitOne.ts`;
`?perfoff=kitone`: a mesh a surface, as before). The material reads both numbers from a table of 16 × 1 texels, one a
surface, as the characters' gear does. Where in the table a vertex reads is its second texture coordinate, the grain's,
which nothing uses on Low. Medium and High followed on 28 December (below).

- **Only what may share it does.** Everything else a material carries stays in the key: colour, transparency, glow,
back   faces, whatever is set on it one day. See-through glass stays a draw of its own (and isn't merged at all). -
**Only the merged squares draw with it.** The models keep their materials: a copy dithering between levels, a model
too   heavy to merge, MapMaker and its palette's pictures are drawn as before. - **Changing the level in Options**
counts from the next match, as Options says: that match makes its squares by the   new level, nine meshes or one
(`docs/verify/2026-12-24-stj-capacity/kit-level.mjs`). The pause menu has no such setting. - **After a lost graphics
context, a late model or a round's reset** a square is made again in the same material. What a   running match changes
on a material (the scene's exposure, a settled material frozen) is no difference of look.

**Draw calls on Low**, one build with the switch off and on, 844 × 390, nobody else on the map. At none of these places
does it draw more; triangles rise by half a percent, since a square is drawn whole:

| St. Jasper's, Low | The phone test's 34 places, mean | of it our merged furniture | The dearest of them | All 47 places, mean | Triangles, mean of the 34 |
|---|---|---|---|---|---|
| Main's map now | 205 → **189** | 23 → 7 | 378 → **345** | 204 → 188 | 868,684 → 874,030 |
| With the nine front buildings | 225 → **198** | 36 → 9 | 412 → **358** | 223 → 197 | 939,638 → 944,013 |

| Map, Low | Places | Kit meshes in its squares | Draws, mean | Places with more | Points that differ, at the worst place |
|---|---|---|---|---|---|
| `st_johns` with the front | 12 | 69 → 12 | 224 → **198** | 0 | 0.68 % by at most 3 of 255 |
| the same, two views | 6 | 69 → 12 | 342 → **302** | 0 | 0.55 % by at most 2 of 255 |
| `iron_maw` | 8 | 37 → 13 | 271 → **253** | 0 | 1.54 % by at most 1 of 255 |
| `runway_nine` | 8 | 22 → 4 | 214 → **204** | 0 | 5.17 % by at most 1 of 255 |
| `breakyard` | 6 | 21 → 4 | 87 → **77** | 0 | 2.43 % by at most 1 of 255 |
| `riot_junction` | 8 | 18 → 4 | 197 → **190** | 0 | 1.47 % by at most 1 of 255 |
| `capitol_mall` | 8 | 18 → 6 | 183 → **177** | 0 | 0.33 % by at most 1 of 255 |
| `test_coverage` | 8 | 66 → 17 | 328 → **304** | 0 | 0.96 % by at most 1 of 255 |

Over the 69 maps with such furniture that were counted, the squares' kit meshes fall from 645 to 234; on none do they
rise, on nine they stay (one surface a square): `docs/verify/2026-12-24-stj-capacity/kit-one/by-map.md`.

**What it costs** is a longer index list. When a copy changes its level of detail, or breaks, its square's list is
made again: that was its surface's list, now it is all the furniture of the square. Measured past the two fullest
squares there are, St. Jasper's dormitories and school with the front furnished (148,000 and 134,000 triangles drawn
at once), at a sprint, three rounds each way in turns, the middle one taken. Only the page's own work is in the times
(the draw calls themselves were left out, there is no graphics card here), so a phone's are other ones:

| Past the fullest squares | Draws | A picture, mean | The longest picture | of it the furniture's own update | Lists sent in a picture that sends any |
|---|---|---|---|---|---|
| The dormitory's middle floor, 174 m | 249 → **220** | 10.3 → **9.3 ms** | 17.1 → **16.1 ms** | 0.63 → 0.67 ms, longest 3.4 → 4.5 | 1.4 → 1.9 MB, at most 2.2 → 2.8 |
| The school's rooms, 122 m | 314 → **277** | 11.2 → **10.5 ms** | 18.2 → **16.1 ms** | 0.63 → 0.70 ms, longest 3.2 → 3.4 | 1.2 → 1.8 MB, at most 2.1 → 2.5 |

| The square with the most furniture that can break | One piece | Ten at once |
|---|---|---|
| `st_johns`: 53 pieces | 1.0 ms, 1 list, 1,260 KB → 1.2 ms, 1 list, 1,662 KB | 1.0 ms, 2 lists, 1,363 KB → 1.2 ms, 1 list, 1,662 KB |
| `breakyard`: 16 pieces | 0.2 ms, 1 list, 30 KB → 0.2 ms, 1 list, 75 KB | 0.3 ms, 4 lists, 75 KB → 0.2 ms, 1 list, 75 KB |

Whatever breaks in one frame is one list now, the whole square's.

**Memory** is the same: the same vertices and as many indices, in fewer buffers. On that stage: 12 squares in 12
meshes instead of 69, 68.7 MB of vertices and 2.7 MB of lists on the graphics card, 8.7 MB in the page (before: 68.7,
2.7 and 8.7). The fullest square: 521,290 vertices, 25.0 + 0.7 MB in 1 mesh, before 25.0 + 0.7 MB in 9. One more
shader is compiled on Low, and a pixel of furniture looks once into the table.

**The picture is the same:** 12 places on the front's stage, 6 with two views and 46 on six other maps, near and far,
indoors and out, the game's clock held so that only the change can differ. At the worst place 17,013 of 329,160 points
differ, by one step of 255 at most; the largest difference anywhere is 3 steps, and never more than 11 points of a
picture are over two. (The table's numbers are 8-bit, off by 0.002 at most.) Pieces that break are gone from the
picture at once and back in the next round, the same to the point. After a lost graphics context the squares are made
again in the same material, the same to the point.

### On Medium and High too (28 December 2026)

There the surfaces differ by a third thing, their grain: a picture a surface, how often it repeats and how strongly it
shows. So a square was still a mesh for each surface. Now it is one there as well (`?perfoff=kitgrain`: a mesh a surface, as
before; docs/perf/2026-12-28-stj-frames, step 3):

- **The nine pictures are the layers of one array texture**, as the walls' are, beside a plain layer for a surface without
  one. The table has a second row: how strongly a grain changes the colour, the roughness and the relief, and which layer it
  is. A vertex's first texture coordinate (nothing reads it on our furniture) says where in the table, its second ones are the
  grain's own, already multiplied by how often it repeats. The rest is Babylon's own detail map, so a pixel comes out as it did.
- **A picture that is late** (a slow or cut line) fills its layer when it comes; until then the furniture shows without grain,
  as each material did before. The loading screen waits for it as it did for the picture.
- **WebGL2 only.** WebGPU keeps a mesh a surface.
- **Kept apart as before:** a weathered family (its masks sit in the first coordinates), a lamp's glass, see-through glass.

At St. Jasper's on High the merged furniture is 32 meshes, and a picture takes 15 draws less on average, 32 in the dearest
views (41 starts, four ways round). The array takes 3.5 MB on the graphics card, its texels 2.6 MB in the page (worked out from
its size: 10 layers of 256 × 256): they are kept there to fill it again after a lost graphics context.

## What's left

- **Textured props with several pictures** stay a draw per picture (a car: paint and glass; the cannon). Repacking
  pictures into one would break repeating coordinates and mix mip sizes; few of them stand on St. Jasper's.
- **The heavy repeated models** (the sinks, 5 draws; desks with hutches, 3) stay thin-instance batches. Levels of detail
  for the household pack (generated at build time, as the nature props have) would let them merge cheaply.
- **Culling**: a merged mesh is drawn whole when any of its 128 m square is in view (more triangles, fewer draws). A
  smaller square would cull better and draw more; indoors, props behind walls are still drawn
  (SCALING_STUDY_2026-11-15, item 3).
- **The draws left on St. Jasper's** are now mostly the trees and grass (110-120 a view), the level and paths (50-65), the
  water's mirror pass (36) and the sun shafts' pass at eye level (100-118).
