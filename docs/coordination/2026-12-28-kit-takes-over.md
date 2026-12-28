# Our camp, tomb and vessel pieces take over from the old ones

28 December 2026, lane A, the menu helper's session (KIT-TAKES-OVER). The 23 pieces of `2026-12-27-camp-kit.md` now stand where the old ones stood, on every map, by alias (docs/CONTENT_PIPELINE.md, "Aliases"). The old wall banner goes with them: `prop.dg_banner` is `kit.wall.banner` in red. MapMaker still opens a map as it was made, and one map file is edited: two banners in Hollowmere Manor (section 1).

Lands only after version 0.13.0 is out and lane B has checked an older page against a newer host.

## 1. What changes places

24 aliases in `content/kitprops.json`: the 23 of `2026-12-27-camp-kit/pairs.json`, each to its first, neutral look, and `prop.dg_banner` to the banner's red look (`variant` 1, `ownSize`: ours is 1.55 m wide, the old one 1.554, and neither collides).

As played, 342 pieces on 40 maps change: 310 of the 23 on 39 maps, 22 banners placed on five maps, and ten that come out of a set piece, the Refectory Bay (`setpiece.refectory_bay`): St. Jasper's four and the coverage map's six.

The saloon's scenery belt outside the map names our cart now (`packages/client/src/backdrop.ts`).

### The wall banner, place by place

Ours is a cloth 1.26 m wide on a pole. The old one is a pennant of about 40 cm on a post with a foot. What of each is outside the walls, measured on the drawn surface:

| Where | How it hangs | Old | Ours |
|---|---|---:|---:|
| Jade Sanctum, ten; Serpent Gorge, two | 10 to 12 cm before the wall | 98 to 100 % | 85 to 100 % |
| Citadel, two; Gallows Yard, two | its middle in the wall's face, its front to the stone | 13 %, the post and the crossbar | all of the cloth, see below |
| Hollowmere Manor, two (−8 and 8, 1.5, 27.65) | in the hall's north doorways, from 1.5 m up | 57 % | moved, see below |
| Hollowmere Manor, four | 15 cm inside the wall; of two the lowest 25 cm show | 0 and 10 % | 0 and 2 % |
| St. Jasper's refectory, four (x 21.6, 29.6, 37.6 and 45.6, z −91.66); the coverage map, six | 16 cm inside the wall | 0 % | 0 % |

- **The refectory's four come through the alias, and nothing visible changes there:** the set piece hangs its banner behind the face of the wall, where neither the old one nor ours is seen. A version with visible banners is the St. Jasper's helper's and waits for the owner, and with it the question of their colour.
- **All of our banner's cloth is in the back half of its depth now** (`kit.wall.banner`, version 2: 4 to 5 cm nearer its wall, the folds a little flatter). Before that, only the pole and a stripe for each fold came out of the wall in Citadel and Gallows Yard. On a proper wall it has 1 cm of air behind it.
- **The two gold stripes are on its back too**, woven into the cloth and not laid over it, so nothing can flicker there: Citadel's and Gallows Yard's four show their back.
- **Hollowmere's two doorway banners hang on the wall now,** between each door and the fireplace (±5, 1.1, 27.42). Ours is wider than the old one and would have covered the doorway at head height, where bots see through it. Made with MapMaker's own steps, `docs/map-briefs/hollowmere_manor/steps-1-banners.json`, revision 3. Pictures of both doorways, main and this branch: `2026-12-28-kit-takes-over/doorways.jpg`. As the game loads it nothing else in the map differs. The export writes today's map format, 80, where the file had 50, so a host from before that format keeps the map it came with until it is updated; and the file names the map's category by its new word (`historic`), which is what the game made of the old tag anyway.

### The fallen log

`kit.camp.log`, version 2: the oak look's bark is about 40 % lighter on the picture (Norman Shores 47, 36, 24 becomes 68, 50, 33; Backwoods 52, 44, 30 becomes 71, 57, 39). On dark grass it was nearly black, and people walk into it.

## 2. The ways and the cover are the same

`node --experimental-transform-types --no-warnings docs/coordination/2026-12-28-kit-takes-over/same.mts` compares every map as played, once with the old pieces and once with ours. **On all 40 maps that hold one, the match's collision geometry is identical:** the same boxes in the same order, 0.0000 m apart, with the same say in walking, climbing and the bots' ground. Bots' ways and sight, footing and what stops a player cannot differ. Health is the same too.

Rounds meet the drawn shape, not the boxes, so that was measured with `tools/content/compare-pieces.mts` for every pair on main of 28 December: 14 collide and all 14 are within every limit, 10 collide with nothing. No reason had to be written down. The table is in section 3 of the camp kit's page; it came out equal.

## 3. How a hit looks and sounds

A kit piece takes both its stopping power and its sound from one surface type. To keep what the old cart and boat did to a round, ours had been `sheet_metal` and `concrete`, and would have rung like sheet metal and knocked like stone where the old ones splinter like wood. Two surface types are new for that, named for what they do and not after a piece:

| Type | To a round | Mark, splinters, sound, steps | Used by |
|---|---|---|---|
| `planks_as_sheet` | thin metal | wood | `kit.camp.cart` |
| `planks_as_concrete` | concrete | wood | `kit.camp.rowboat` |

`packages/shared/test/surfaceTypes.test.ts` fires the same rounds of three weapons at each from eight sides, once with the new type and once with the plain class, somebody standing behind: every event and what that player has left are equal. With wood's own class it fails. A piece of planks that has to keep a third class gets its type the same way.

What else sounds different, none of it with another effect on a round:

- The barrel rings as thin sheet instead of heavy plate.
- Tents and shelters answer with fabric's soft hit instead of concrete's dust.
- Ten pieces nothing collides with have the class of what they are made of now (`REMATERIALLED` in `packages/shared/test/kitProps.test.ts`). No round reaches them.
- The shards of the urn and the vase are the clay's colour.

## 4. Drawn no heavier from where it counts

An alias's second level may have no more triangles than the piece it stands in for. Two were over and were mended in their generators:

- **The log:** its branch stubs are three-sided from level 1. 434 / 87 / 29 triangles, before 434 / 96 / 32; the old log has 88.
- **The wall banner:** its pole is six-sided at level 1. 1,580 / 562 / 96, before 1,496 / 588 / 96; the old banner has 564.

## 5. What stays old beside them

Pieces of the same kind that have no counterpart of ours yet, so they stand as they were (placed / maps):

- **The open coffin,** `prop.coffin_old` (9 / 4: Hollowmere Manor 5, Gallows Yard 2, Ravenscroft Hall 1, Serpent Gorge 1). The pale red one in some of the pictures. It wants a family of its own beside `kit.tomb.coffin`, say `kit.tomb.coffin_open`.
- **Barrels:** `dg_barrel` (18 / 9), `powder_keg` (6 / 5).
- **Fires and candles:** `candles` (22 / 7), `campfire_stones` (7 / 2), `sv_campfire` (5 / 4), `fire_basket` (16 / 4).
- **Banners:** `banner_red` (14 / 3), `banner_long` (9 / 4).
- **The potted plant,** `potted_plant` (81 / 15), the pale turquoise one. `plant_small` gives way to ours; this one is larger and wants a plant of its own size.
- **Camp:** `sv_backpack` (21 / 8), `woodpile` (9 / 4), `sv_torch_stand` (16 / 4).

The files of the 24 old pieces stay in the build for now: MapMaker opens the maps that name them, and an older page on a newer host asks for them.

## 6. Whoever lands second rebuilds

The new kits (steam train, home, streets) stand together on `wip/kit-streets-20261228`, which also changes `content/kitprops.json` and the generated tables; as text only `packages/client/public/thumbs/palette.json` conflicts, the generated list of the palette's pictures: take either side, the rebuild writes it anew. The second to land merges main and runs `pnpm content:rebuild`. If only pictures of the palette are missing, they can be made from the served source without building the client: `vite` in `packages/client`, then `node tools/content/build-palette-atlas.mjs <its address>`, then `pnpm content:rebuild`.

## 7. To undo it

One piece: take its line out of `aliases` in `content/kitprops.json` and run `pnpm content:rebuild`. The old piece is back on every map, as its files are still in the build and no map names ours. All of them: revert this branch's commits but the banner's and the log's, which only change our own models. Hollowmere's two banners are fine where they hang with the old piece too.

## 8. Looked at and checked

- **Pictures from the same eye, before and after:** 42 views on 20 maps on Low, and one view each of Hollowmere Manor, Jade Sanctum, Sunstone Crag and Backwoods on High. Every piece stands where the old one stood, on its ground. Two things were mended for them: the log's bark and the banner's cloth (section 1). The refectory's bay is the same picture before and after.
- **Unit tests** on this branch with main of 28 December 03:52 UTC merged: every map headless (`allMaps1` to `allMaps8`, 90), the pieces and their aliases (`kitProps`, `legacyPieces`, `retiredProps`, `sentMap`, `surfaceTypes`, `coverageMap`, `propOpenings`), the kit's own (`tools/content/test`: `kitprops`, `compare-pieces`, `prop-proportions`, `surface-types`, `rebuild-order`), and those that read the rebuilt tables (`palette`, `zfight` and others). All passed.
- **Not run here:** the academy's set pieces (`setPiecesAcademy`, over ten minutes on this machine) and the browser flows. CI's.
- **Still to come before it lands:** 0.13.0 out, and lane B's check of an older page against a newer host.
