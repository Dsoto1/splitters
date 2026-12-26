# COI01-DRAWS: the busiest High views taken apart, and what every map could save

The perf session, 26 Dec 2026, for lane B's lead. A finding with an estimate; no code. Main 0a1c9dbe3, High, one player, software drawing: draws and triangles count, no times. The three replacement maps were laid in from copies outside the repository; only ids, numbers, coordinates and kinds of pieces stand here.

## In short

- **A good third of these draws isn't the picture.** In the busiest view of `jungle_steps` 476 of 765 draws are; 151 go into the depth map the water reads, 71 into the sun's light shafts, 37 into shadows, 29 into the water's mirror. Earlier counts put it all on "many different pieces in one view".
- **Two changes for every map would bring every view taken apart here under 650,** with no detail lost: side passes that ask each copy, not each batch, and one square instead of four for light things.
- **It isn't only the new maps:** Primeval Park, in the game today, reaches 976, with 26 of 66 counted views over 650. Its water's depth map alone is 322 draws.

| Busiest view taken apart | Now | Estimate after both |
|---|---|---|
| `jungle_steps` (-34, 0, 24) towards 120° | 765 | about 505 |
| `vinefall_sanctum` (48, 0, 12) towards 240° | 802 | about 505 |
| `step_temple` (-38, 0, -10) towards 60° | 504 | about 380 |
| Primeval Park (16, 0, -112) towards 0° | 965 | about 600 |
| St. Jasper's (189, -7, -71) towards 300° | 613 | about 485 |
| Market Town (-36, 0, -66) towards 60° | 378 | about 275 |

Counted round the starts, six ways each: `jungle_steps` 37 of 156 views over 650, `vinefall_sanctum` 95 of 288 (most 867), Primeval Park 26 of 66 (every fourth start), St. Jasper's 0 of 66, Market Town 0 of 72 (every third start).

**The 906 of `jungle_steps` and the 936 of `step_temple` don't stand in a settled view.** At the same places and directions I count 351 and 358 after three seconds. Architecture's count reads a few frames after the jump there; the likely reason is the shadows and detail levels made anew in those frames. Not looked into.

## Where the draws go

| Draws | `jungle_steps` | `vinefall_sanctum` | `step_temple` | Primeval Park | St. Jasper's |
|---|---|---|---|---|---|
| The picture | 476 | 520 | 469 | 458 | 429 |
| Depth map for the water | 151 | 160 | 0 | 322 | 48 |
| Light shafts | 71 | 68 | 1 | 0 | 1 |
| Shadows | 37 | 28 | 33 | 164 | 98 |
| Mirror | 29 | 25 | 0 | 20 | 36 |

(One more a frame is a small texture.) The picture of `jungle_steps`, 476: trees and rocks 162, props 81, ground plants 58, flames 39, small fixed pieces 22, one portal kind 16, ground layers 12, level 12; the rest people, pickups, sky and the screen's own passes.

## Why they aren't drawn together

1. **The world's 0 cuts small maps in four.** Props are merged per material and 128 m square, trees and plants per kind and square of 64 m or more, and the squares' corner lies at (0, 0): the middle of these maps. 81 prop draws are 26 materials, some of them 48 triangles a square. The level's own meshes and the farthest trees have had squares about the map's middle since the campus work (`squares.ts`); props, nearer trees, ground plants and small fixed pieces haven't.
2. **Side passes ask the batch, not what is in it.** The shafts take a batch if its bounds touch the line to the sun, the water's depth map if they touch the water's box. A batch 100 m wide nearly always does. Of the 60 shaft batches with copies on `jungle_steps`, 5 have one that stands before the sun.
3. **A sheet of water under a whole map** (Primeval Park) makes that box the map: fences and grass on dry land are drawn for water that isn't there.
4. **Each flame is its own mesh:** 39 draws (38 on `vinefall_sanctum`) of 3 materials.

Material, breakable pieces and detail levels matter less: the 162 tree draws are 14 materials.

## Proposal, in this order

| | What | Saves (`jungle_steps` / `vinefall_sanctum` / Primeval Park) | Files |
|---|---|---|---|
| 1 | **Side passes ask each copy.** A batch goes into the shafts or the water's depth map only if a copy drawn now reaches the sun's cone, or stands in or within 2 m of real water | 55 + 23 / 49 + 76 / 0 + 232 | `skyEffects.ts`; `waterVisuals.ts` (core-feel's) |
| 2 | **Light things in one square.** Where all copies of a kind on the map are at most 20,000 triangles, they aren't cut; heavier kinds stay as they are | 151 / 140 / 112 in the picture, and 31 / 32 / 22 more in the depth map | `propBatches.ts`; `environmentVisuals.ts`, `foliage.ts` (core-feel's); `scenarioVisuals.ts` |
| 3 | Later, if wanted: flames of one kind in one mesh, and the portal kind's frame merged | about 36 + 13 / 35 + 13 / 3 + 0 | `godotVfx.ts`, `scenarioVisuals.ts` |

- **What 2 costs:** 0 to 4,000 triangles more in the views above, where most squares are in sight anyway; up to about 40,000 on `jungle_steps` in the views that see fewer of them.
- **What could go wrong with 1:** from below the surface one looks up through the water at what is dry, so a camera under water keeps the whole list. The test per copy must be cheap: worked out when a batch changes, not each frame. A copy's box must hold its wind.
- **What could go wrong with 2:** on a large map a light kind is drawn whole though half of it is behind you. That is what the limit of 20,000 is for; it is a first guess, to be tuned on St. Jasper's.
- `propSurfaces.ts`, `levelDrawing.ts` and `levelMerge.ts` aren't needed.

**Proof I'd bring:** the same views before and after by number; pictures of water edges, shafts and grass that match pixel for pixel in a frozen frame; tests that fail first; `flashing4`, water and shaft flows.

**Two players on High** is another matter: Architecture finds 866 to 1,032 draws a picture in the second view's shadows. Neither change mends that. Worth its own look after this.

## Built 1: side passes ask each copy (`wip/side-passes` a11971175, 11:57 UTC)

From `wip/draw-round-8` 86e4c255a; switch `?perfoff=sidecopies`. New `game/sideCopies.ts` (a box for each copy a batch draws, worked out again only when the batch changes) and `game/wetGround.ts` (where a water really is, worked out once behind the loading screen).

**The picture is the same to the pixel**, on against off in one page with the world frozen: 20 of 21 views of six maps, St. Jasper's pool and Market Town's stream among them. In the 21st, one pixel differs by 5 of 255, and off against off differs there in the same pixel. In one Market Town view two pixels differed between two runs with it on; on against off there was nothing.

Counted again on main 5bca1d9e8 with a fresh page load for each side (`?perfoff=sidecopies` and without). The first table came from switching inside one page; every number in it is within 8 draws of these.

| View, High, one player | Draws off | On |
|---|---|---|
| Primeval Park (16, 0, -112) 0° | 967 | 746 |
| `vinefall_sanctum` (48, 0, 12) 240° | 792 | 685 |
| `vinefall_sanctum` (48, 0, -14) 300° | 802 | 678 |
| `jungle_steps` (-41, 0, 19) 120° | 780 | 710 |
| `jungle_steps` (-34, 0, 24) 120° | 764 | 692 |
| St. Jasper's (189, -7, -71) 300° | 634 | 609 |
| `step_temple` (-8, 0, 32) 300° | 352 | 311 |
| `step_temple` (-38, 0, -10) 60° (no water, sun out of view) | 505 | 506 |
| Market Town (-36, 0, -66) 60° | 363 | 319 |

**What asking costs: less than it saves.** A walk of 30 s round the starts, three times each way by turns, every graphics call left out so that only the page's own work is timed; ms a frame, mean and 95th percentile:

| | Off | On | Draws, middle frame |
|---|---|---|---|
| Primeval Park | 17.5 / 23.5 | 17.0 / 22.9 | 648 to 511 |
| `vinefall_sanctum` | 16.6 / 24.2 | 15.7 / 22.2 | 574 to 501 |
| `jungle_steps` | 15.5 / 21.3 | 15.3 / 21.4 | 643 to 621 |
| St. Jasper's | 11.9 / 18.9 | 11.6 / 17.7 | 288 to 277 |

(The difference on `jungle_steps` is within what two walks differ by.)

- **The whole list as before:** from under the water, by the lowest eye of all views; while the warm-up runs, so no shader comes later; and for whatever nobody told of: doors, bodies, pickups, a copy halfway through its fade go by their bounds.
- **A broken or changed copy** is out or in at once. A lost graphics context makes the squares anew, and they are told of anew. WebGPU: the boxes are plain numbers; not run in a WebGPU browser.
- **Ground cut away, or a floor lower than the water,** counts as wet: a room under the ground may show it.
- **Tests:** `sideCopies.test.ts`, 10 tests, 7 fail without the change (a thousand random places against the slow answer for the sun, 2,400 for the shore); 219 tests in 29 files that name what changed; flows `splitwater`, `warmvariants`, `warmvariants2`, `flashing4`, `physicsfx` pass.

## Built 2: light things aren't cut by squares (`wip/light-squares` 2723a55c9)

On `wip/side-passes` a11971175; switch `?perfoff=lightsquares`. A kind is drawn whole when all of it on the map is at most 20,000 triangles (5,000 on Low) and 500 copies, and it lies in three squares or more (`lightSquares.ts`). Kinds: props of one material, trees and rocks of one kind at one level, ground plants of one model, fixed pieces of one material.

**Counted with a fresh page load for each side.** Draws of one view; the walk is 30 s round the starts, draws of the middle and of the 95th-percentile frame:

| High | View | Off | On | Walk off | Walk on |
|---|---|---|---|---|---|
| `jungle_steps` | (-34, 0, 24) 120° | 680 | **537** | 589 / 799 | 509 / 710 |
| | (40, 0, -19) 300° | 684 | **529** | | |
| `vinefall_sanctum` | (48, 0, 12) 240° | 685 | **523** | 479 / 736 | 428 / 656 |
| `step_temple` | (-38, 0, -10) 60° | 504 | **391** | 417 / 665 | 358 / 570 |
| Primeval Park | (16, 0, -112) 0° | 747 | **689** | 524 / 742 | 490 / 703 |
| | (92, 3, 76) 240° | 741 | **676** | | |
| St. Jasper's | (189, -7, -71) 300° | 613 | **543** | 276 / 483 | 250 / 419 |
| Market Town | (-36, 0, -66) 60° | 322 | **284** | 211 / 384 | 211 / 383 |
| Breakyard | (0, 1, 0) 0° | 209 | **169** | 234 / 317 | 196 / 270 |

| Low | View | Off | On | Walk off | Walk on |
|---|---|---|---|---|---|
| `jungle_steps` | (-34, 0, 24) 120° | 297 | **233** | 257 / 366 | 206 / 278 |
| Market Town | (-36, 0, -66) 60° | 153 | **134** | 94 / 201 | 98 / 174 |
| Primeval Park | (16, 0, -112) 0° | 330 | **331** | 220 / 332 | 220 / 314 |
| St. Jasper's | (189, -7, -71) 300° | 309 | **302** | 129 / 306 | 130 / 295 |
| Breakyard | (0, 1, 0) 0° | 62 | **52** | 87 / 160 | 75 / 134 |

- **Primeval Park stays over 650** on High in these two views (689 and 676). My estimate of about 600 was too low: the trees round the map cast as they are drawn in this branch and so stay cut, and the rule got stricter.
- **Low gains on small maps** (`jungle_steps`, Breakyard) and in the heavier frames everywhere; the middle frame of Market Town, Primeval Park and St. Jasper's is as it was or 4 draws more. Triangles in the walk's middle frame: +8 % on Market Town, +2 % on St. Jasper's, less than before on the other three.
- **Triangles on High:** at most +4 % in the walk's middle frame, but for Breakyard, -4 %.
- **Page time isn't shown to differ.** The two sides ran after one another, and the same side differs by more than the change (Low `jungle_steps` 8.7 against 5.0 ms can't be this). With the looser first rule, by turns in one page, High was 0.1 to 1.2 ms a frame cheaper on six maps, Low between 0.6 cheaper and 0.2 dearer on four.
- **Breaking a piece:** 95 % of breaks take 0.6 ms or less both ways on all maps but `jungle_steps` (one breakable, 0.9 ms); 232 breakables on St. Jasper's, at most 0.8 ms off and 0.7 on (High). On Low one break took 6.5 ms off and one 2.1 ms on. What a break uploads: 17 to 35 KB in the middle on St. Jasper's.
- **The picture:** the same to the pixel, on against off in one page with the world frozen, in all 23 views tried: 19 with the first rule on six maps (High, and Low on four; in one of them a pixel differs that also differs off against off), 4 with the rule as it is now (St. Jasper's and `jungle_steps`, High).
- **Withdrawn: "764 to 495" for `jungle_steps`** and the other counts first told from switching inside one page. That switch made every batch anew and left the "off" side wrong (St. Jasper's 769, where a fresh load gives 605).
- **Shadow batches keep their squares;** what casts as it is drawn is cut as before. A copy that comes in after the start stays with its square, so the whole ones are never made again in play.
- **Tests:** `lightSquares.test.ts`, 7; 288 pass in the files that touch it. **Open:** no browser flow has run on this branch.

**For whoever joins it with `wip/seat-border-shade`:** in `environmentVisuals.ts`, `batch()`, the line `const casts = …` should then also say `this.shadowSets !== 'every'`: with that branch the border's drawn trees cast nothing, and their light kinds can be drawn whole too (about 10 to 20 draws more saved, by the estimate above). Without it nothing breaks. The two branches meet in one line of `perfSwitches.ts` (the list of names: keep both); each merges into main 5bca1d9e8 without a conflict.

## How it was measured

`scripts/apart.mjs` lays a map in, turns at the starts, and notes for every draw whose it is and in which pass. The estimates come from the same frame: which copies a side pass needs, and what a kind's squares would be as one. Views taken apart settle three seconds. `scripts/save.py` adds it up. Not measured: a real graphics card, Medium, frame time, two players.
