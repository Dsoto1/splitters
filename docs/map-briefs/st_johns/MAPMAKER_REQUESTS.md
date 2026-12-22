# St. Jasper's: what the map needs from MapMaker, kits and props

Requests from the campus session to lane A, through lane B's lead (splitters22), one line each with its place on the
map and its picture. Nothing here is built by the campus session. State of 2026-12-22.

**The map is at 120 of 120 prop models** and over its solid block budget (3,092 of 3,000). So a new look is best as a
variant of a family the map already has, or in place of one, and a new wall part should replace blocks, not add them.

`faults` = `pictures/audit-2026-12-21-faults.jpg`; other names are views in `viewpoints.json`.

### First: these remove faults a player sees today

| # | What | Where (x, z) and picture | What it unlocks | Also useful on |
|---|---|---|---|---|
| 1 | **A better in-house Flagpole. Built** by lane A as the Tall Flagpole (`wip/kit-flagpole`), tried on its spot, waiting for the owner: section 1 | (-128, -2.3); `flagpole-new.jpg` | Its flag is the Embers' orange over the Embers' flag; its steps are snow white; it has no collision. | parade grounds, town halls, forts, stadiums |
| 2 | **Basement Stair Bay: a closed stone end** ("End: open / stone wall"), its outside walls in the stone role instead of white plaster | the chapel's east end (28, 52 to 68); `faults` 1 | The worst outside wall on the map | any cellar with an outside end |
| 3 | **A roof slab over the stair** in the Pool Locker Wing (its 4th cell) and in the Chapel Narthex, wide (its 1st and 4th cells) | (160, 32), (-24, 48), (-24, 72); `faults` 2 | Three stairs open to the sky | every map with those pieces |
| 4 | **"End front: Windows" for the Stair End Bay (3 floors)**, as its roof-stair sister has; on both, paired windows as a second choice | both ends of Harlan Pryce, Brennock's west, Wexcombe's east; `around/pryce-2E` | Four blank three-storey walls | every hall made of these bays |
| 5 | **Pool Locker Wing and Gym Front: outside walls in the hall's brick,** not `core.pbr_brick_old`; the lower part of the stone corner that hangs in the air | (160, 36), (108, 24); `close/x18-pool-link-north` | Orange brick beside dark red | |
| 6 | **Stair End Bay (roof stair): its floor out to the east wall** | DeVarne's south stair (51.4, -32); `close/x09-devarne-stair-grass` | Grass inside a building | |
| 23 | **Far plants wider than they are tall are drawn squashed.** `crossedImpostor` (`tools/content/env/impostor.mjs`) bakes a square picture at one scale and stretches it over a card that isn't square | Low hedges from 54 m on Low, 72 m on Medium, 90 m on High; trees from 84, 112 and 140 m; bushes from 36, 48 and 60 m; `pictures/far-standins.jpg` | A low hedge, or the trunk of an oak, maple or acacia, that hides a player near by doesn't from afar (C3's hedges need this). **Ready to take: `patches/FAR_PLANTS.md`.** Lane A has it (`wip/fix-far-plants`) | every map with plants |
| 7 | **Library End Bays: plaster inside the upper walls; the annex's west wall with a window or blind arch** | (-44, -52), (-52, -32); `close/x19-annex-west` | Roof shingle seen indoors; one blank wall | |
| 8 | **The street lantern in black,** as a variant | 14 places; `outside/o30-tamarack-street` | Pale lavender lamps | any period street |
| 9 | **Ground paint without the pale halo at its edge** (drawing code) | (88, 22), (-176, -82); `close/x31-parking` | A light rim round parking bays and the sand court | every map with painted ground |

### For the look the owner's references ask for

| # | What | Where | What it unlocks | Also useful on |
|---|---|---|---|---|
| 10 | **The campus stone, lighter:** the same rubble with less grey and more lift in the shade, **and the same lift for the dressed stone beside it** (`core.stone_trim`), or plinths and string courses turn darker than the wall (EVIDENCE_2026-12-22.md, section 2); second choice, a coursed limestone. The owner picks from `audit-2026-12-21-stone.jpg` | every hall | The biggest difference from the references | castles, cathedrals, city halls |
| 11 | **Hall Centre (3 floors): an "Officers' floor" option.** On every floor the office and the bathrooms take the rooms north of the hall, the officer's door stands on the landing, and the stairs run straight. The Dorm Office Bay has all of this already, for two floors only | the middle of Harlan Pryce (-100, -72); `inside/pryce-hall_centre-*` | An approved request never built | barracks, hotels, hospitals |
| 12 | **A low hall end with large round arches** and a double door | Harlan Pryce's west end (-140, -76) | Reference 18's wing, approved and never built | cloisters, markets, stables |
| 13 | **A two-storey traceried window with a stepped buttress,** one bay wide, with a repeat rule | the chapel's long sides; Aldergrove's long front | Five tall windows a side | churches, castles |
| 14 | **Chapel lights and furnishing:** hanging lantern, wall lamp with a candle, hymn board, hanging flags of our own | the nave (-4, 60) | Office ceiling panels in a chapel | any church, crypt or hall |
| 15 | **A roof stair for the Stair End Bay (tower front)** | Aldergrove (56, 0) | A roof for the east team | |
| 16 | **Small office things as variants:** door name plate, brass stand, portraits, ceiling fan, hidden light strip | DeVarne's hall (40, -52); the mess hall | The last details of two references | offices, museums |
| 17 | Gym front: a plain dressed limestone in place of the swirled marble; rounder arch heads on the facades; the tower ladders in dark iron | (112, 24); every arch; both towers | Small visible oddities | |
| 22 | **Dorm Bay and Admin Bay: one outer wall closed,** as an option | DeVarne's third floor behind the gate tower (40, -48) | A room whose window looks at the back of the tower's stone | any hall with a tower or a wing against it |

### MapMaker's own tools

| # | What | Why |
|---|---|---|
| 18 | **Headless steps (`apply-steps`) for: painting one part of a piece, placing a light, bending a path or moving its end, placing or resizing a block, the hour a match starts** | The editor can do them all; a step list can't, so those repairs can't be replayed or reviewed. Painting alone would turn the chapel's white wall to stone today; lights would light the 28 dark lamp posts; a path's end lets DeVarne's brick walk stop at its terrace. |
| 19 | **The memory fixes 2 to 5 on this map** (QUEUE) | The rebuild is long editor sessions on the largest map. |
| 20 | **Prop groups, room fit-outs, repeat rules, per-copy changes** (phase 4) | Every interior of the rebuild waits for them. What the first ones have to hold: `ROOMS.md`. **A fit-out must be able to hold walls, not only props:** the Build tool can't draw these halls' partitions (they stand 1.35 m off its 4 m lines). Room for DeVarne's offices: 20 solid blocks a bay, 32 today (RESTORATION_PLAN.md, section 4). |
| 21 | **Breakable single walls on set pieces, faced walls too** (QUEUE; owner, 2026-11-29) | Asked for on this map: a classroom's outside wall. |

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
