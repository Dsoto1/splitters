# St. Jasper's: what the map needs from MapMaker, kits and props

Requests from the campus session to lane A, through lane B's lead (splitters22), one line each with its place on the
map and its picture. Nothing here is built by the campus session. State of 2026-12-22.

**The map is at 120 of 120 prop models** and over its solid block budget (3,074 of 3,000; 3,093 before lane A's pieces). So a new look is best as a
variant of a family the map already has, or in place of one, and a new wall part should replace blocks, not add them.

`faults` = `pictures/audit-2026-12-21-faults.jpg`; other names are views in `viewpoints.json`.

### First: these remove faults a player sees today

| # | What | Where (x, z) and picture | What it unlocks | Also useful on |
|---|---|---|---|---|
| 1 | **A better in-house Flagpole. Built** by lane A as the Tall Flagpole (`wip/kit-flagpole`), tried on its spot, waiting for the owner: section 1 | (-128, -2.3); `flagpole-new.jpg` | Its flag is the Embers' orange over the Embers' flag; its steps are snow white; it has no collision. | parade grounds, town halls, forts, stadiums |
| 2 | **On main** since 2026-12-22, 16:35 UTC (f6962206d): End, open or stone. **Basement Stair Bay: a stone end with its doorway kept** ("End: open / stone wall"), its outside walls in the stone role instead of white plaster. The doorway, 2.4 m wide, is a real way in: section 3 | the chapel's east end (28, 52 to 68); `faults` 1 | The worst outside wall on the map | any cellar with an outside end |
| 3 | **On main** since 2026-12-22 (f6962206d). **A roof slab over the stair** in the Pool Locker Wing (its 4th cell) and in the Chapel Narthex, wide (its 1st and 4th cells) | (160, 32), (-24, 48), (-24, 72); `faults` 2 | Three stairs open to the sky | every map with those pieces |
| 4 | **On main** since 2026-12-22 (f6962206d): End front, solid, windows, paired or over the door, with any first-floor door and no block more. **"End front: Windows" for the Stair End Bay (3 floors)**, as its roof-stair sister has; on both, paired windows as a second choice | both ends of Harlan Pryce, Brennock's west, Wexcombe's east; `around/pryce-2E` | Four blank three-storey walls | every hall made of these bays |
| 5 | **On main** since 2026-12-22 (f6962206d). **Pool Locker Wing and Gym Front: outside walls in the hall's brick,** not `core.pbr_brick_old`; the lower part of the stone corner that hangs in the air | (160, 36), (108, 24); `close/x18-pool-link-north` | Orange brick beside dark red | |
| 6 | **Withdrawn (2026-12-22): it was the map, not the piece.** The ground just outside that wall stands higher than the floor inside, so the lawn's slope came up through the floor's edge. Repaired by step 19; the gym's front hall had the same, worse | DeVarne's north stair (51.4, -32) | | |
| 23 | **Far plants wider than they are tall are drawn squashed.** `crossedImpostor` (`tools/content/env/impostor.mjs`) bakes a square picture at one scale and stretches it over a card that isn't square | Low hedges from 54 m on Low, 72 m on Medium, 90 m on High; trees from 84, 112 and 140 m; bushes from 36, 48 and 60 m; `pictures/far-standins.jpg` | A low hedge, or the trunk of an oak, maple or acacia, that hides a player near by doesn't from afar (C3's hedges need this). **Done, on main** since 2026-12-22 (9b636f39a), from `patches/FAR_PLANTS.md` | every map with plants |
| 7 | **On main** since 2026-12-22 (f6962206d): plaster from floor to roof, and West wall, plain, blind arch or window. **Library End Bays: plaster inside the upper walls; the annex's west wall with a window or blind arch** | (-44, -52), (-52, -32); `close/x19-annex-west` | Roof shingle seen indoors; one blank wall | |
| 8 | **A street lantern of our own, in black,** at the size of today's. (It asked for a black variant of today's; that one is from a pack the owner wants out of the game, section 6.) With 26 it is CAMPUS-LAMPS in lane A's queue | 14 places; `outside/o30-tamarack-street` | Pale lavender lamps | any period street |
| 9 | **On main** since 2026-12-22 (f6962206d). **Ground paint without the pale halo at its edge** (drawing code) | (88, 22), (-176, -82); `close/x31-parking` | A light rim round parking bays and the sand court | every map with painted ground |
| 24 | **The ground beyond the map's edge meets the map's own ground** (drawing code): today it stands higher in places and the sky shows in between, as a thin bright line in the grass. Section 4. **On main** since 2026-12-22, 17:47 UTC (7518fb984), built by core-feel from `patches/MAP_EDGE.md` | (200, -6); `pictures/map-edge.jpg` | A bright line past the end of the campus drive | 24 of the 49 maps with their own ground have places of more than 10 cm |
| 25 | **A walk's surface follows the ground's own creases** (drawing code): the ground is folded every 2.5 m, the walk is laid over it in its own steps, so grass comes through its edges. Section 5. **On main** since 2026-12-22 (f6962206d), built by lane A: walks and roads are cut along the ground's folds, wherever it bends by more than 1 cm. No map needs an edit | DeVarne's court, the walk in front of Harlan Pryce; `held/devarne-court` | Tufts of grass, up to 8 cm, in the cobbles | 5 maps, 514 m² in the open, 451 of them on Iron Maw |
| 26 | **The glass of the three lamp posts glows from dusk to dawn.** With a light in its head a lamp shines on the ground, and its own panes stay as they are. **Changed on 2026-12-22:** the lantern post and the light post are pack pieces (section 6), so this now goes to the in-house lamps that take their places, and to the banner lamp. **The lantern post first:** its glass is as grey as its post. The banner lamp's cream panes, the light post's amber ones and the globes on the piers look dimly lit at night as they are. CAMPUS-LAMPS in lane A's queue; it waits for LAMP-FADE's pictures | every walk and street; `held/night-lamp-close`, `held/night-lantern-close` | A lamp that looks lit | the lantern post stands 71 times on 9 maps, the light post 96 times on 18 |

### For the look the owner's references ask for

| # | What | Where | What it unlocks | Also useful on |
|---|---|---|---|---|
| 10 | **The campus stone, lighter:** the same rubble with less grey and more lift in the shade, **and the same lift for the dressed stone beside it** (`core.stone_trim`), or plinths and string courses turn darker than the wall (EVIDENCE_2026-12-22.md, section 2); second choice, a coursed limestone. The owner picks from `c2-stone-18m.jpg` and `c2-stone-6m.jpg`; lane A then builds the finishes (CAMPUS-STONE in its queue) | every hall | The biggest difference from the references | castles, cathedrals, city halls |
| 11 | **Harlan Pryce's front, in the middle:** the arch, a band of small windows over it, a wide bay window on the top floor. **Smaller than first asked (2026-12-22):** the officers' floor itself needs no new piece. Today's tools can build it (`draft-pryce-officers.json`; `pictures/pryce-draft.jpg`), and fit-outs will do it better | the middle of Harlan Pryce (-100, -72); `inside/pryce-hall_centre-*` | The last thing missing from that front | barracks, hotels, hospitals |
| 12 | **Withdrawn (2026-12-22): the Build tool can make it.** A low hall end with large round arches and a double door: `draft-pryce-wing.json`, 18 steps; `pictures/pryce-draft.jpg` | Harlan Pryce's west end (-140, -76) | | |
| 13 | **A two-storey traceried window with a stepped buttress,** one bay wide, with a repeat rule. **Drafted here on 2026-12-23** as pieces any map can use, ready for lane A's review: the window, a stair turret, a bay and a front of a great chapel (`CHAPEL_PIECES.md`, `patches/chapel-pieces.patch`). No repeat rule needed: a bay is one step in a list | the chapel's long sides; Aldergrove's long front | Five tall windows a side | churches, castles |
| 14 | **Chapel lights and furnishing:** hanging lantern, wall lamp with a candle, hymn board, hanging flags of our own. **Mostly answered in the same draft** with what MapMaker has: chandeliers, wall lamps, hanging lanterns, flags from blocks. Left: a hymn board, a pulpit, a wall lamp with candles | the nave (-4, 60) | Office ceiling panels in a chapel | any church, crypt or hall |
| 15 | **A roof stair for the Stair End Bay (tower front)** | Aldergrove (56, 0) | A roof for the east team | |
| 16 | **Small office things as variants:** door name plate, brass stand, portraits, ceiling fan, hidden light strip | DeVarne's hall (40, -52); the mess hall | The last details of two references | offices, museums |
| 17 | Gym front: a plain dressed limestone in place of the swirled marble; rounder arch heads on the facades; the tower ladders in dark iron | (112, 24); every arch; both towers | Small visible oddities | |
| 22 | **Dorm Bay and Admin Bay: one outer wall closed,** as an option | DeVarne's third floor behind the gate tower (40, -48) | A room whose window looks at the back of the tower's stone | any hall with a tower or a wing against it |

### MapMaker's own tools

| # | What | Why |
|---|---|---|
| 18 | **Built, on main** since 2026-12-22 (9b636f39a), **and used here** for steps 18 and 19. Tried before: 87 steps in four held lists, headless and in the browser, the same map (EVIDENCE_2026-12-22.md, section 3). **Headless steps (`apply-steps`) for: painting one part of a piece, placing a light, bending a path or moving its end, placing or resizing a block, the hour a match starts** | The editor can do them all; a step list can't, so those repairs can't be replayed or reviewed. The 28 dark lamp posts, the curved wall and DeVarne's brick walk are ready with them. The one difference found, a Shift-click beside another walk's point, is mended: Shift now always adds to the walk being edited |
| 19 | **The memory fixes 2 to 5 on this map** (QUEUE) | The rebuild is long editor sessions on the largest map. |
| 20 | **Prop groups, room fit-outs, repeat rules, per-copy changes** (phase 4) | Every interior of the rebuild waits for them. What the first ones have to hold: `ROOMS.md`. **A fit-out must be able to hold walls, not only props:** the Build tool can't draw these halls' partitions (they stand 1.35 m off its 4 m lines). Room for DeVarne's offices: 20 solid blocks a bay, 34 today (RESTORATION_PLAN.md, section 4). **Lane A's plan is written** (docs/MAPMAKER_BLOCKS.md on `wip/notes-lead`); what these rooms need from it: `BLOCKS_PLAN_REVIEW.md` |
| 21 | **Breakable single walls on set pieces, faced walls too** (QUEUE; owner, 2026-11-29) | Asked for on this map: a classroom's outside wall. |

**Found while drafting Harlan Pryce (2026-12-22):**

| # | What | Why |
|---|---|---|
| 27 | **On main** since 2026-12-22 (f6962206d): a prop on a floor keeps its height. **A prop on a ground floor sinks 3 cm when it is moved sideways.** `moveEntitiesCommand` (`packages/shared/src/editor/operations.ts:500`) takes any prop within 20 cm of the ground for one that rests on it, also when a floor carries it, and beds it into the ground again. `settlePropsCommand`, just below it, leaves those alone; the same look at what is under the prop would do | Moving a desk by hand, or typing its X or Z after its Height, puts its feet into the floor. Until then: X and Z first, Height last |
| 28 | **On main** since 2026-12-22 (f6962206d): down to 5 cm. **Walls thinner than 20 cm by hand.** The inspector stops at 20 cm for a block's width and depth (`entityInspector.ts`, 5 cm for glass); a map file may hold 5 | The halls' own partitions are 6 and 12 cm, so a wall added by hand stands out beside them |
| 29 | **Built** by lane A (`wip/fix-one-sided-props`). **The shower's curtain is drawn on one side only** (`prop.hm_shower`) | Seen from behind it isn't there, so a shower has to stand with its curtain to the door |
| 30 | **Settled: today's Paint does it.** Clicked on from inside with "This surface only", the ceiling alone takes another look; no extra block. **The roof of a built room shows its slates from below** | A room one floor high needs a ceiling |
| 31 | **Built** by lane A (`wip/fix-file-order`). **After a walk is edited, the saved file has its `paths` section last;** the next save without a walk edit puts it back in its place, in the browser and headless alike | Nothing in the map changes, but the commit shows 3,000 lines moved for 33 small steps (step 18), so a reader can't see what was done |

**Found while looking at lane A's pieces (2026-12-22):**

| # | What | Why |
|---|---|---|
| 32 | **A foot for walls on uneven ground,** 50 cm deep, as a choice: under the whole Square Corner Tower, and under the base course of the Stair End Bay (arched door). Lane A takes it up (PIECE-FOOT: yes, extra small) | Any ground lower than the lawn leaves a gap under them. One solid block more where it is chosen. Section 3 says why and where |
| 33 | **Built** by lane A (`wip/campus-pieces-2`), looked at here and right (`pictures/pool-stair-brick.jpg`). **The solid part under the Pool Locker Wing's stair in brick,** not pale terrazzo ("Under the stair (solid)") | It stands between brick walls, in view of the new door |
| 34 | **The lawn meets the floors, on every map** (`settle.ts`, `terrainUnderFloors`). **A ready patch, mended on 2026-12-22:** `patches/LAWN_EDGES.md`. **The owner's decision: it waits for the next map format change that is approved for its own reasons** | A floor's edge seldom lies on a row of the ground's points, so the lawn dips into a ditch beside it, or climbs over it: 2,448 m of ditches on 19 maps, 476 m with the patch. It cures three of the five faults in section 3 with no map edit |
| 35 | **MapMaker's check names start points, pickups and vehicles that lie under solid ground** | Ten do today, on six other maps, 6 to 38 cm deep (listed at the end of `patches/LAWN_EDGES.md`). A pickup's disc is buried then, and a player starts inside the ground |

**Found while trying the chapel's pieces in MapMaker (2026-12-23):**

| # | What | Why |
|---|---|---|
| 36 | **The palette looks at a wall piece from its front.** Its camera stands behind a kit piece (`VIEWS`, `three-quarter`, in `modelThumbs.ts`: from −z, while the kit's fronts face +z), and a piece that hangs on a wall has no back | Twelve of the kit's 221 pieces show only a rim, or little more, in the palette, so nobody can tell what they are: the wall crest, clock, honours board, chalkboard, pennants, mirror wall, both closet fronts, panelled window, walk-in door, fireplace, and the chapel's door leaves. Small, and only for the look |
| 37 | **Our sofa and our armchair have a slit along the front of the seat** (`kit.sofa.two_seat`, `kit.sofa.armchair`; `sofaMesh` in `tools/content/kit/sofa.mjs`, since `58c2e78ab5`, 11 November). Found on 24 December in Aldergrove's lounges | The frame's box is drawn without its top, and the cushion's front stands 2 cm behind the frame's (`front = d / 2 - 0.02`), so one looks through the seat along its whole front, near and from across a room: on a pale floor a white line ([picture](pictures/sofa-slit.jpg): Harlan Pryce's top floor, High, from 7 m). Nothing breaks. One face over the gap closes it, right after the frame's box: `quadN(m, [x0, yb, d / 2], [x1, yb, d / 2], [x1, yb, front], [x0, yb, front], [0, 1, 0], body)`. The corner sofa looks closed |
| 38 | **Under every arch the wall shows through the stones** (`archTrim` in `packages/shared/src/map/edgeShapes.ts`, since the first arch, `405076c3b3`, 6 November; all eight arched wall styles, on every map). Found on 24 December in Harlan Pryce's hall. **A ready patch with a test: `patches/arch-underside.patch`.** **On main since 25 December, 04:19 UTC** (lane A's ARCH-STONES, `38c288c1b3`) | The arch's stones are straight plates touching the curve; the wall behind them climbs in steps. The step at the crown lies in one plane with the keystone, so plaster and stone fight for the same pixels; corners of other steps stick out of the stone by up to 2 cm (Arched door, Round arch, Twin arch); and where two plates only touch, the wall shows as a hairline. With the plates' corners on the curve, one centimetre lower, and 4 mm of overlap behind each joint, nothing shows. Drawn stones only: no way, no shot and no collision changes. The test fails twelve times without the patch. Two arches of the chapel get back ten stones at their feet that were left out before. **Tried with the 62 test files that draw or read arches** (25 December, 00:35 UTC): 60 pass as they are. `tilesData` wants its record written anew (`UPDATE_TILE_FIXTURE=1`: only numbers of drawn stones, none moves by more than 4 cm, no part more or fewer). `zfight` fails by chance, on a window's rail that has nothing to do with arches: that is request 39, whose patch goes in first or together with this one |
| 39 | **The face check fails by chance on this map, and a few faces inside stones are drawn** (`boxFrame` in `packages/shared/src/map/faces.ts`; `packages/shared/test/zfight.test.ts`). Found on 25 December. **A ready patch with a test: `patches/face-frames.patch`.** **On main since 25 December, 04:19 UTC** (lane A's FACE-FRAMES, `38c288c1b3`). The first buildings' landing needs it: without it the check is red there. **Second form, 01:55 UTC:** the first (05de16e11) made `facesUpdate.test.ts` red and is withdrawn | Boxes hide each other's faces only within a group that is turned the same way, a quarter turn more or less included. The group's name is the turn to a millionth of a radian, but turns are stored rounded: a map keeps a millionth, and the stones of the round towers' rings four decimals. So two stones a quarter turn apart often fall into two groups, and strips of a side are drawn inside the next stone. Nobody sees them (363 of 138,781 m² drawn on today's map), but the check takes 1,500 points at random and fails when one hits such a strip. The points move with the number of boxes, so **each landing on this map rolls the dice**: at 13 starts on the map after each of the seven planned landings it is red 11 times of 91, on the first buildings' map at its own start. **The cure:** a turn within a thousandth of a degree of a whole eighth of a degree is read as that turn. Then it is the same group whichever stone comes first, so MapMaker's quick redraw after an edit equals a full pass (the first form took the turn of the first stone in the group). With it and lane A's 0eb25f54f (a point where two pieces of a face lap counts once) none of 104 is red (13 starts each on today's map and on the map after each of the seven landings). **It needs both:** with this patch alone 4 of 13 are red on the first buildings' map, all of them such laps. Lane A's drawing batch holds that commit; on another branch take it along, after this patch. The patch's test fails without the cure for 745 of 2,888 pairs. All 20 test files that use the hiding of faces pass on the second set of pieces (868 tests), and `facesNear`, `facesUpdate`, `zfight` and `archUnderside` pass on lane A's drawing batch with the patch on top. Other turns are treated as today |
| 40 | **Step lists can place, turn and delete a bot look-out** (`{"op": "hint", "kind": "sniper", "at": [x, y, z], "facing": 30}`; `editor/mapActions.ts`). MapMaker's own Bot hints tool (`Y`) can already do it by hand; lists couldn't. Found on 25 December, for lane A. **A ready patch with 16 tests: `patches/step-hint.patch`** | So that look-outs can travel in a list like everything else, on any map. The thirteen for this campus are in `draft-lookouts.json`; thirteen placed by hand in the page gave the same map |
| 41 | **A bot on a look-out placed in MapMaker lies down behind the window sill and sees nothing** (`bots/vantage.ts`: placed spots skip the stance check that found spots have since the post-view work of 24 December, POST-SEES-NOTHING). Found on 25 December, for lane B's bots session. **A ready patch with two tests: `patches/placed-posts.patch`** | No map has a placed look-out yet, so nothing changes today. In the trial, 43 minutes on such posts gave 10 shots; with the patch 2.4 to 3.1 shots a minute ([page](../../verify/2026-12-25-upper-floors/README.md)) |
| 42 | **A floor that lies 5 cm over the lawn doesn't carry its furniture, and "Settle them on the ground" takes a roof down.** Found on 25 December, for lane A (HUNG-FLOATS). Request 27's cure and `carriedOn` / `underfoot` (`packages/shared/src/map/settle.ts`) ask for a floor more than 5 cm over the height things bed at (`top > bed + 0.05`); in the campus' cottage it is exactly 5 cm (1.00 and 0.95) | (1) A table moved sideways there stands 5 cm in the floor, by hand and in a step list, also when the step gives its height: x is set, then the height, then z, and the last one beds it again. (2) With the first buildings on the map its check names 13 things as floating, with `wip/fixes-20261225-mapmaker` still four: the old parish church's roof bays (`kit.roof.ridge_bay`), which rest on its walls. One click on "Settle them on the ground" lowers those by 1.9 to 2.3 m, on today's code the pictures and boards on the walls of the houses and the hall too; one undo brings all back. **Until it is mended: don't click it on this map.** `scripts/given-heights.mts` finds the first kind in any step list |
| 43 | **"◀ Back to map" draws the whole map anew** (docs/STRUCTURE_DESIGNER.md names it as a follow-up). The view has gone over to the small scratch map by then, so every hidden face of the real one is worked out again (1 s here); and it keeps at most 1,024 things for an undo, so about 900 props and lamps of this map are made again (0.9 s). Measured on 25 December, for lane A. **A ready patch with a test: `patches/back-to-map.patch`** (two source files, 32 lines, and that page's paragraph; fits main, `wip/fixes-20261225-mapmaker` and `wip/path-junctions`): the view puts both aside while one designs and goes on from there; what a Save changed is still worked out | On this campus every return took 2.3 to 2.6 s of work, on the finished one 2.5 s; with the patch 0.7 s on both (a finished build in a software browser, the middle of six). The price: while one designs, the page holds 435 MB in place of 235; the most it ever holds is less, 486 MB in place of 572, because nothing is there twice on the way back. Checked: the map drawn afterwards is what a fresh view draws, also after a Save and its undo; the test fails without the patch; 14 test files with 273 tests; the browser flows `editorstructure` and `editordress` |
| 44 | **The Square Corner Tower's door still has steps in place of a round arch** (`setpiece.corner_tower_square` in `content/setpieces/academy.json`, as built, f0885fd779): its head and the stones round it climb in three steps a side. Every other arch built of blocks in that file and in the campus' own has a true ring by now, and with `arch-ring.patch` (the Architecture session's) the arches in the halls' fronts have one too; this is the last. Found on 25 December, for lane A. **A ready patch: `patches/tower-door.patch`** (that piece's lines only; `node tools/content/setpieces.mjs` and the palette's picture after it; fits main, `wip/fixes-20261225-mapmaker` and `wip/path-junctions`): eight stones and a keystone, as at the broad porch. The opening keeps its 2 m, the ladder and the walls stay | It stands at Aldergrove's corner and at Brennock's west end, in view from the quad and the parade ground. One block more a tower. More room under it: 3.08 m within half a metre of the middle in place of 2.60, 2.64 at the edges in place of 2.20 ([pictures](../../verify/2026-12-25-tower-door/README.md)) |

## 1. The Flagpole, in detail

**Built by lane A on 2026-12-22 as the Tall Flagpole** (`kit.monument.flagpole`, `wip/kit-flagpole`): 14 m, two stone
steps, a gilt ball, four flag colours, the steps and the pole solid. Tried here on a scratch copy, on top of the plinth:
`pictures/flagpole-new.jpg`. The routes from all 41 spawns stay the same, there are 0 traps, and the map stays at 120 of
120 prop models, because it replaces today's pole. The swap is ready as `draft-flagpole-swap.json`; it waits for the
owner (STATUS.md, C5). What was asked for:

- **Height:** 15.5 m as placed (8.18 m at scale 1.9). 12 to 16 m suits the drill field.
- **The spot:** the middle of the drill field, (-128, -2.35), on the old stone plinth, 4.0 × 4.8 m and half a metre over
  the lawn, with a small brass plate. On the ground and from above: `pictures/step16-flagpole.jpg`; the `flagpole` views
  in `viewpoints.json`.
- **Colours:** the campus banner lamps' own: crimson `#7b2027` with a gold band `#c9a54a`, and royal purple `#4b2a84`
  with a white band `#f2f0ea`.
- **Variants for the flag** (as the Lamp Post's banner has): those two, plain with one broad band, no lettering or
  badge. The snow map kit's orange stays as it is, as the first variant, so nothing placed changes.
- **A stone base variant:** two low steps in the kit's trim stone instead of the snow blue-white, about 1.5 m and
  1.0 m wide at size 1.
- **Collision on the base and the pole** (today: none), so nobody walks through the steps and the pole stops a shot.
- **The prop's origin at the pole's foot,** not the middle of pole and flag together: today the pole stands 0.525 m
  times the scale away from where it is placed. (If moving it would shift poles people have already placed, a note
  in the palette is enough.)
- **A pole made for that height,** so it need not be scaled up 1.9 times: thicker at the foot, a brass or gilt ball.
- A far copy (152 triangles today, so this is only for the flag's cloth if it gains more).

## 2. Far plants, in detail (request 23)

**Everything is in `patches/FAR_PLANTS.md`:** the patch, the commands, the 27 models, the distance for each plant and the
places on other maps where it matters. Lane A has taken it (`wip/fix-far-plants`). Before and after on this map:
`pictures/far-standins.jpg`.

Three things this page said before were wrong (corrected 2026-12-22):

- The distance is each plant's own. 54, 72 and 90 m are a hedge's.
- As cover it matters for low hedges and for the trunks of oaks, maples and acacias. Tall yew hedges lose only their feet,
  and bushes were hardly affected.
- The rebuild is `pnpm content:rebuild`. `pnpm content:environment` alone leaves the palette pictures and the provenance file
  out of date, and the content check fails.

## 3. When requests 2 to 7 land: which copies on the map take what

**Lane A's 2 to 5 and 7 are on main** since 2026-12-22 (f6962206d); 6 was no fault of the piece. What is plainly a fault is mended in the piece and shows on the map by itself. What adds a choice
needs a step here: `draft-campus-pieces.json`, **held for the owner**, seven steps, with lane A's own names.

**Lane A calls the pieces finished (22 Dec 2026, 20:55 UTC) and names the same seven steps.** They wait for the owner's yes and for lane
A's next round on main, which brings the arch's two stone feet. Lane A's count: 3,074 solid blocks today, 3,077 with the seven.

**Tried with that branch on a scratch copy (2026-12-22):** all seven steps apply. The new pieces alone took the map from
3,093 to 3,074 solid blocks (so it is on main now), the seven steps make it 3,076. `validate-map` has nothing new, there are no traps, and every spawn
still reaches both flags and all three hills (no way changes by more than 2 m).

**The pictures are right** (`pictures/pieces-tried.jpg`; 40 matched pairs looked at, inside and out). Looked at once more on
lane A's check commit 587b97e1e, 22 pictures on High:

- **Lantern Hall's new upstairs wall is mended.** The thin dark dashes at its joints are gone: every wall and corner is clean from 6, 10 and
  14 m. One hairline is left where two boards of the north wall meet towards the north-east corner, one pixel wide and 15 high, and only when
  one looks flat along the wall from about 11 m on. A lining that runs a centimetre past that joint would close it.
- **The annex's blind arch stays as it is,** without stones below its two ends. Nothing is broken there.
- **The pool stair's door** and the new brick pier fit the doorstep of step 19. The white wall end beside the door is closed by a
  brick pier with a base. One wish: the solid part under that stair is still pale terrazzo between brick walls (request 33).

| Request | Copy on the map | Takes |
|---|---|---|
| 2, Basement Stair Bay | the chapel's east end, `setpiece_no4w7k02dt` | **End: stone wall;** its doorway stays, as a round arch about 3.2 m wide (see below) |
| 2 | inside DeVarne, `setpiece_7vevd6fa7q` | as today: the hall's next bay stands at that end |
| 4, Stair End Bay (3 floors) | Harlan Pryce west, `setpiece_4tw978dgz3` | **End front: Windows** |
| 4 | Harlan Pryce east, `setpiece_58q7mf5eb8` | **Windows** |
| 4 | Wexcombe east, `setpiece_6yo07jalgv` | **Windows** |
| 4 | Brennock east, `setpiece_a3c0dpzi2u` | **Windows**, together with its First-floor door "Double" for the skyway: no wide window there, the top one over it yes |
| 4 | Brennock west, `setpiece_w2p496421w` | **Windows over the door only** (see below) |
| 4 | the Wexcombe and DeVarne corner, `setpiece_ag9260atkh` | as today: that end is inside Wexcombe on all three floors |
| 4, the same bay with the roof stair | DeVarne's north end, `setpiece_xcgqnhf6qe` | **Lane A's suggestion, not in the list and not tried: End front: Paired.** The plan for that front asks for paired windows, and it takes three blocks fewer |
| 7, Gable Annex | Lantern Hall's north end, `setpiece_hgx183rbia` | **West wall: a blind arch**, so nothing new looks in or out |
| 3, 5 and the rest of 7 | one copy each | nothing: mended in the piece |

Four things found by trying these choices on the map's own copies. Lane A's version has all four:

- **The stone end keeps the doorway.** This page first asked for a closed end; that was wrong. The doorway in the white
  wall is a way in from the east lawn. Shut on a scratch copy, the way to the stair goes from 12 to 35 m, to the basement
  from 26 to 51 m, to the nave from 59 to 64 m. No route from a spawn to a flag or a hill needs it.
- **A third choice, "Over the door only".** On Brennock's west end the stair's column of windows lies flat against the
  square corner tower, on every floor. Today's top window there already looks into the tower's stone; this choice would
  close it.
- **The First-floor door "Double" needs its own version** of the end with windows (the roof stair bay has versions for
  "None" and "At the hall's end" only).
- **The wide window's two mullions and its transom are solid blocks.** Four copies would add 12, and the map is over
  that budget already (3,093 of 3,000). A window side that needs no extra blocks would be better.
  It was built without them (row 4), so one wide bare pane has stood over the door since. `patches/stair-end-window.patch`
  (25 December, for lane A) puts a sash window there, in line with the one above; no block more.

### One small floor repair (a proposal; nothing here is approved or applied)

Five faults where a floor meets the lawn. Two lists, both held, mend them in MapMaker's own steps; only one of them is ever
needed. `pictures/floor-repair.jpg` shows today beside both.

- **`draft-floor-repair.json`, three steps: proposed,** together with the shared cure (request 34, `patches/LAWN_EDGES.md`).
- `draft-floor-repair-alone.json`, ten steps: if the cure does not come.

| Where | What is wrong | How it is mended |
|---|---|---|
| East of the chapel (x 28 to 36, z 52 to 68) | A field of dark roof slates, 8 x 16 m, lies in the lawn: the cellar's ceiling | 1 step: its roof looks like the lawn. Paving was tried: too bright beside the white wall |
| The chapel walk by the porch (-32.3, 57) | Its line runs under the porch, through a pier | 2 steps: two points of the walk move. With the cure it touches the paving and leads to the door. Without it, it has to stay 1.5 m away, or its own bed lifts the lawn onto the paving |
| The porch's paving | It stands up to 52 cm over the lawn on three sides, about 35 cm where one walks | the cure, or 5 steps for the ground under its edge |
| DeVarne's stair by its foot (41.9, -28.5) | Lawn comes through the floor's edge: 5.6 cm high, 0.08 m² | the cure, or 1 step |
| Aldergrove's corner room (59.5, 43.5) | The same: 5.2 cm high, 0.02 m², behind the potted cactus | the cure, or 1 step |

The last three faults, and two more below, are the same thing: the ground bends only every 2.5 m, so the lawn dips or climbs
beside a floor. That is why the cure is better than steps: it mends them here and on 18 other maps.

| Measured | Today | Three steps and the cure | Ten steps |
|---|---|---|---|
| All 208 ways from the 41 spawns | arrive | arrive, longest change 2.6 m | arrive, longest change 2.5 m |
| Solid blocks | 3,093 | 3,093 | 3,093 |
| Paving over the lawn, worst place | 52 cm | 26 cm, in one corner by the wall; up to 11 cm along the front and 21 cm on the south side | 10 cm |

**The two that no ground step cures.** Lane A proposed one step for each of four places. For DeVarne's stair and the corner
room they work as well as ours, but reach further into the lawn. The other two trade a strip of grass in a dark corner for a
gap outside, whoever writes the step (`pictures/ground-steps-tried.jpg`):

| Where | Today | Lane A's step | A step under the building only | The shared cure |
|---|---|---|---|---|
| Aldergrove's square tower (31, 33) | a strip of grass inside, 6.5 cm high, 0.50 m² | clean inside; the foot hangs up to 10 cm over the lawn, and it shows | clean inside; a thin dark line under the foot | **0.11 m² left, up to 5.4 cm high; no gap outside** |
| Aldergrove's arched door (36.5, 43.5) | a triangle of grass inside, 20 x 20 cm | clean inside; a dark wedge of the slab outside, west of the door | clean inside; a short dark strip left of the sill | nearly as today, 22 x 22 cm, up to 8 cm high; no wedge outside |

So: no ground step for these two. The cure, and request 32.

**Request 32 in full: a foot for walls on uneven ground.** Lane A takes it up (PIECE-FOOT, 22 December): a choice "Foot: none, 50 cm
deep", today's piece as the default. Here are why and where.

**Why.** The halls' floors are 50 cm thick and reach the outer face of the walls. So the ground under them can go down, and outside one
sees the slab, never a gap. Two pieces differ, and at both grass stands on the floor indoors. A ground step takes the grass away, but
opens a gap under the wall outside.

| Piece | Where | Today | What the 50 cm must cover |
|---|---|---|---|
| **Square Corner Tower** (`setpiece.corner_tower_square`) | `setpiece_qxfg57rgtu`, Aldergrove, x 30.4 to 35.9, z 28.1 to 33.7 | Grass over the floor along the west wall, 6.4 cm high, about half a square metre. No gap yet: outside, the lawn stands 8 to 21 cm over the walls' foot. Its floor is 10 cm thick and lies between the walls, with nothing below | **The whole tower, room and walls,** out to the plinth's face: 5.48 x 5.56 m |
| **Stair End Bay (arched door)** (`setpiece.stair_end_bay_arched`), not the Dorm Entry Bay | `setpiece_on330x7tqt`, Aldergrove, x 36 to 44, z 28 to 44; the only copy | Grass in the corner by the door (36.6, 43.4), 20 x 20 cm, 6 cm high. The base course hangs 12 cm over the lawn beside the tower | **The base course,** 24 cm in front of the slab along the three outer sides. The slab itself is right |

**The tower's foot has to fill the room too, not only run under the walls.** Tried on a scratch copy with plain blocks, today's game:

- One block under the whole tower: the ground under it goes down by itself and the grass is gone, with no ground step. Outside, the lawn
  lies at most 28 cm below the walls, always in front of the block (18 cm with the shared cure).
- A ring under the four walls: nothing changes, the grass stays. The ground bends only at its own points, and here they lie under the
  room, none under a wall.
- In the doorway the block's top shows as a stone sill, 10 cm below the room's floor.

**At the arched door** the grass still needs one ground step, because the lawn's fold crosses the slab's corner. With lane A's step the
base course hangs up to 16 cm over the lawn; the foot hides that.

**No foot needed:** the other tower (`setpiece_2nh2c4huvp`, Harlan Pryce) stands on level lawn, with no grass inside. Of the three Dorm
Entry Bays two are upstairs in Harlan Pryce. The third (`setpiece_tb0jpttlgd`, Aldergrove, x 44 to 60, z 12 to 20) has no grass inside;
its base course hangs up to 15 cm on the west side and 6 cm on the east. All the halls' base courses are made this way: that is for the
building-blocks plan.

Request 3's roof slabs take nothing away: nobody climbs out of those three stairs today. The pool stair's rim is 4 m above
its highest footing. By the chapel's spirals a simulated player, 19,000 tries, never stood higher than 5.0 m; the roof's
edge is at 8.0 m. How such a search has to count: **a place is reached only when the player has let go of every key and
stands still there for half a second.** Counting every moment the game says "on the ground" found a way out that does not
exist.

## 4. The ground beyond the edge, in detail (request 24)

`buildGround` in `packages/client/src/backdrop.ts` starts the outside ground at the map's edge. It takes the height every
4 m, from the **nearest** point of the ground's grid, and draws straight lines between. The map's own edge bends at every
grid point, 2 to 3 m apart. Where the straight line runs above the bend, a player looks under it at the sky.

Measured on every map with its own ground (49): how many metres of the edge show more than 10 cm, and the worst place.
**24 maps have such places.** What stands on the edge (cliffs, walls) hides some of it. Maps with water outside don't count:
it lies flat, below the edge.

| Map | Over 10 cm | Worst |
|---|---:|---:|
| Iron Maw | 324 m | 75 cm |
| Step Temple | 209 m | 125 cm |
| The Spillway | 205 m | 435 cm |
| Cinder Foundry | 197 m | 54 cm |
| Jungle Steps | 135 m | 115 cm |
| Crossroads | 118 m | 37 cm |
| St. Jasper's | 8 m (39 m over 2 cm) | 36 cm |

**The fix is on main** since 2026-12-22 (7518fb984), built by core-feel from `patches/MAP_EDGE.md`: the patch, its test and what it costs. In the pictures the
gaps are gone on St. Jasper's, Iron Maw and Step Temple (`pictures/map-edge.jpg`). The Spillway's lie behind cliffs, so they
don't show today either. The other maps' edges haven't been looked at.

## 5. Walks and the ground's creases, in detail (request 25)

**How much, on all maps** (counted 2026-12-22 from the walks as the game draws them, nothing built): of 90 maps, 6 have
drawn walks on ground of their own, and grass shows through on 5 of them. In the open it is **514 m² in all, 433 m² of it by
more than 2 cm.** Seven eighths of that is one map.

| Map | In the open | Of that, more than 2 cm | Worst place | At tunnel mouths, not counted |
|---|---:|---:|---|---:|
| Iron Maw | 451 m² | 405 m² | 103 cm at (-41, -78), the haul road | 30 m² |
| the coverage map | 32 m² | 19 m² | 24 cm at (70, 155) | 17 m² |
| St. Jasper's | 17.1 m² | 4.3 m² | 8 cm at (30, -36) | |
| Sandsweep | 7.4 m² | none | 2 cm | |
| Backwoods | 6.7 m² | 4.8 m² | 27 cm at (-38, -5) | |

What two ways of drawing the walk finer would leave (these counts include the tunnel mouths):

| Map | Today | Columns and rows twice as fine (4 times the triangles) | Columns only (twice) |
|---|---:|---:|---:|
| St. Jasper's | 17.1 m², 8 cm | 0.9 m², 3 cm | 7.3 m² |
| Backwoods | 6.7 m², 27 cm | 1.8 m², 15 cm | 2.2 m² |
| Sandsweep | 7.4 m², 2 cm | 0 | 7.9 m² |
| the coverage map | 48.9 m², 24 cm | 16.7 m², 15 cm | 46.7 m² |
| Iron Maw | 480.9 m², 103 cm | 183.8 m², 52 cm | 344.1 m² |

A finer walk helps and costs triangles. Better: cut the walk's surface along the ground's own creases, so both bend in the
same places. On this map the held lists already take it from 17.1 to 7.9 m², by moving walks off the steep spots.

## 6. Pieces of the Kenney and Quaternius packs on the campus

**Newest, 24 December:** with every list this session has drafted landed (first buildings, chapel, Harlan Pryce, DeVarne, Brennock, Aldergrove, Wexcombe, Lantern Hall), 26 things of four kinds
are left of the two packs: 14 street lanterns, 6 light posts and 2 cannons, and the mess hall's 4 hanging banners. The count below is the older one, from 22 December.

The owner wants both packs out of the game (2026-12-22; CLAUDE.md, "Content rules"). What stands here stays until an in-house piece
takes its place; nothing new comes from them. **117 of the 1,705 props the game draws on this map,** 21 kinds, counted on the map as
played with content provenance on main `8db5f91c5`: 73 placed one by one, 44 inside seven of the building pieces. A body bumps into 99
of them, so an in-house piece keeps the old one's size there; the rugs, banners, tall plants and cannonballs (18) stop nothing. The
vehicles have other models; the packs' files are only their backups.

| Piece | Where | How many | In-house today |
|---|---|---:|---|
| Gravestones: round 20, cross 10, broken 9 | the cemetery, x 135 to 191, z -64 to -27: 29; inside the old parish church: 10 | 39 | since 25 December a row of three as one piece, `kit.monument.headstones` (`patches/headstones.patch`, not on main); its generator can make single ones too |
| Street lantern | the streets and walks | 14 | none like it (request 8) |
| Light post | along the east side, x 183 to 198 | 6 | none |
| Shower | the washrooms of Aldergrove and Wexcombe, the pool wing | 12 | `kit.sport.fittings`, `showers` (two stalls side by side): `draft-old-showers.json` and `draft-old-showers-pool.json` put six of them in the old ones' places (24 December, held for the owner) |
| Toilet | Aldergrove, the gym, the pool wing | 8 | none |
| Tall houseplant | the dorms' entries and corner rooms | 6 | none |
| Single bed | a house south of the campus | 5 | double and bunk beds only |
| Hanging banner | the mess hall | 4 | **`kit.wall.banner`** (24 December, `patches/wall-banner.patch`, not on main yet): the old one's size, origin and front, 1.55 × 2.5 × 0.144 m, cloth in folds on a pole, purple and white, deep red or undyed linen, no crest, no letters; stops nothing, as the old one. The alias is lane A's |
| Cannon with its balls | the drill field and the chapel's lawn | 2 + 2 | none |
| Obelisk | the cemetery | 2 | none |
| Armchair | Aldergrove's corner rooms | 4 | `kit.sofa.armchair`, smaller |
| Rug, square 4 and round 2 | the dorms | 6 | square: `kit.library.rug` fits; none round |
| Couch, straight 2 and corner 1 | Aldergrove's corner rooms, another house | 3 | `kit.sofa.two_seat`, `kit.sofa.corner`, smaller |
| Fireplace | Aldergrove's corner rooms | 2 | `kit.wall.fireplace`, far bigger |
| Altar | the old parish church | 1 | `kit.table.altar`, with a wall 3.2 m high behind it |
| Table, called round, an oval | the same house as the corner couch | 1 | `kit.table.round`, another shape |

- **With lane A's route, an alias at the old piece's size, the campus changes without a map edit.** Of the pieces we have today, only the
  square rug can take that route (next part). It is already on this map, in Lantern Hall.
- **Found on the way, nothing done:** ten of the gravestones and a spruce stand inside the old parish church, between its benches, since the
  campus was laid out anew (30 October). A replacement by alias leaves them there. The church is one of the buildings that stay as they are.
- **The held lists place none of them any more.** Two did or built on them, and those steps are marked `skip`, their places kept:
  21 of the 71 things in `draft-pryce-officers.json`, and 20 of the 28 lights in `draft-lamps.json`, which sit in the street lanterns and
  light posts. The other lists use in-house pieces only: the hedges for C3, the banner lamps, the tall flagpole.

**The six kinds with an in-house piece today, measured** (corrected on 22 December, after the independent review of the replacements).
Width × depth × height in metres. What a body bumps into are the boxes the game walks against; what stops a shot is the shape as drawn,
here in square metres seen from the front. Both read with the game's own code on main `1b88e1e70`.

| Old piece, how many | Old | Ours | A body bumps into, old and ours | Stops a shot, old and ours | Swapped as it is? |
|---|---|---|---|---:|---|
| Armchair, 4 | 1.57 × 1.20 × 1.04 | 0.91 × 0.76 × 0.85 | one box of the full size, both | 1.19, 0.70 | no |
| Straight couch, 2 | 2.70 × 0.98 × 1.04 | 1.81 × 0.76 × 0.85 | one box of the full size, both | 2.49, 1.40 | no |
| Corner couch, 1 | 2.58 × 1.99 × 1.04 | 1.81 × 1.51 × 0.85 | seat, back and arms, both | 2.56, 1.41 | no |
| Fireplace, 2 | 1.78 × 0.63 × 1.40 | 3.20 × 0.80 × 3.60 | a mantel 1.4 m high; a chimney up to the ceiling | 2.33, 9.43 | no |
| Altar, 1 | 2.13 × 1.34 × 1.00 | 3.00 × 1.24 × 3.20 | a table 1 m high; a table before a wall 3.2 m high | 1.86, 9.60 | no |
| Table, 1 | 2.58 × 1.35 × 0.78 | 1.51 × 1.75 × 0.80 | an oval top on two feet; a round top on one | 0.65, 0.36 | no |
| Square rug, 4 | 1.74 × 2.53 | 2.60 × 3.80 | nothing | nothing | **yes**, at 0.67: 1.74 × 2.55 |

- **As they are: the four square rugs. A piece in the old size: 11 things of six shapes,** the armchair, both couches, the fireplace, the
  altar and the oval table. **Nothing yet:** the two round rugs (4.75 × 4.83).
- **Making ours bigger or smaller doesn't help.** An alias has one factor for all three sides, and its test asks for the old size exactly
  wherever a body bumps into the piece. The armchair would need 1.74 for its width, 1.58 for its depth and 1.22 for its height, and the
  others' three don't agree either. The rug may be a centimetre or two off, because it stops nothing; the Wall Shelf went that way.
- **What a player would notice with ours:**
  - Behind an armchair or a couch, 35 cm of a crouching player would show, today 16 cm.
  - Both couches count as concrete today, and a rifle's round stops in the backrest. Ours count as wood: it goes through with about
    three quarters of its force left.
  - Our seats and our round table can be shot to pieces, the old ones can't. The lounges' seats are marked unbreakable; the couch and
    the table in the other house aren't.
  - The altar would hide a standing player; today one looks over it.
  - The fireplace doesn't go into its room at all: 3.60 m under a ceiling at 3.50 m, and 3.20 m wide where the two windows leave 2.70 m.
- **14 of these 17 things stand inside three of lane A's building pieces** (Dorm Corner Bay, Dorm Entry Bay, Hall Centre), 3 on the map
  itself. A test keeps replaced props out of the building pieces, so those name the new piece in the same step as the alias.

**Which three to make better, not only replace.** Counted from eye height along the 205 ways that lead from the 41 start points to the
flags and hills, a point every 4 m: how often one stands in clear sight.

| | Size | Seen within 15 m, 30 m | From the start points | What a better one needs |
|---|---|---:|---|---|
| **Street lantern** | 2.6 m tall, thin, stops a shot at its post | on 16 and 42 % of the way | 26 of 41 see one within 60 m, the nearest 7 m | One walks right past it: black iron, clear panes, and a glass that glows from dusk (requests 8 and 26) |
| **Cannon with its balls** | 1.1 m tall | 4 and 11 % | 9 of 41, the nearest 11 m | The drill field's showpiece, looked at from all sides: a real carriage and wheels, a dull bronze barrel; it is cover, so the same size |
| **Gravestones** | 0.6, 0.9 and 1.2 m tall | 2 and 4 % | 12 of 41, the nearest 4 m | 39 in rows, three shapes: at close range the rows repeat. A few more shapes, some moss and a lean; low cover for whoever starts there |

The light post (3 m; 1 and 3 %) stands where few ways run. It can be the street lantern's taller sister.

**If only our own eight banner lamps were lit at night,** there would be light at three places: Lantern Hall's court, Harlan Pryce's door
and the two gate piers in the east, which are lit today. 7 of 100 m of the open walks would have some lamplight, against 4 today and 16 with
all 28; the streets, the drill field, the chapel and DeVarne would stay dark. So the hour shouldn't change before the lanterns are there.
