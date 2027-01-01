# QUEUE-TRUE, lane A: what of our list is done, and what is really open

Read on 31 December 2026: `docs/QUEUE.md` on `wip/notes-lead` 7f172850d against main 117f40a67, the sections In flight, Maps, Bugs, Easy wins, Features and Known issues. Only reading and counting; no test was run for it.

- **56 entries are landed, 3 closed for another reason**; all moved word for word to `docs/archive/QUEUE-2026-12-31.md`.
- Proof: the commit is in main; "50 of 55 lines" means lines of code it added, and how many stand there word for word today. Several still said "waits", "later" or "to land" though they had landed since.
- Line numbers are those of 7f172850d.

## 1. Moved: landed

| line | first words | proof |
|---|---|---|
| 430 | `` - **Landed 22 Dec 07:44 UTC, main ab42c360f** (run 509954182 `` | main ab42c360f |
| 431 | `` - S · A · **MapMaker Save redraws only what changed (MM-SAVE `` | main e15482852 |
| 432 | `` - XS · A · **HC04-ALONE · done: on main since 11:25 UTC 12-2 `` | main 2e7eb438f |
| 433 | `` - **Landed 22 Dec 11:59 UTC, main 9b636f39a** (run 510409370 `` | main 9b636f39a |
| 435 | `` - M · A · **Campus set pieces (requests 2 to 7)** · `wip/cam `` | branch tip 9a3eed676 is in main |
| 436 | `` - S · A · **Tall Flagpole (request 1)** · `wip/kit-flagpole` `` | commit cec5aed33, 981 of 981 lines; `kit.monument.flagpole` stands on the map |
| 437 | `` - S · A · **The weekly cut asks before it starts a check (CU `` | main 8ed2699c5 |
| 484 | `` - **Owner, 2026-12-16: "land waterfalls and the Ground tabs  `` | v79 is in main (CHANGELOG: waterfalls and river currents; Ground’s tabs are Shape and Cover) |
| 485 | `` - **Owner, 2026-12-15: "land the Lake card and ramp verdict  `` | main 1d44d40a |
| 487 | `` - `wip/terrain-undo-patch`: landed 2026-12-15 (train 2026121 `` | main ff373bb4 |
| 488 | `` - `wip/terrain-lake-card` and `wip/terrain-ramp-vehicles`: l `` | main 1d44d40a |
| 489 | `` - `wip/terrain-waterfalls` (the map rework's cloud session;  `` | in main (CHANGELOG: waterfalls and river currents) |
| 490 | `` - `wip/terrain-ground-tabs` (the rest of T6: Shape and Cover `` | in main (CHANGELOG: Ground’s tabs are Shape and Cover) |
| 491 | `` - `wip/terrain-lake-card` (the map rework's cloud session; o `` | main 1d44d40a |
| 492 | `` - `wip/terrain-ramp-vehicles` (the map rework's cloud sessio `` | main 1d44d40a |
| 505 | `` - XS · A (the lead; `content/setpieces/hypogeum.json`) · **H `` | main 3d618377f |
| 547 | `` - S · A (Helper 1; claimed 20:34 UTC 27 Dec) · **DORM-PASSAG `` | commit 5c28cc1e6 (step 101), 17 of 19 lines |
| 548 | `` - S · A (Helper 1; 17:37 UTC 27 Dec) · **DORM-LOUNGE, the ow `` | commit 76fff790a (step 96) |
| 549 | `` - S · A · **DORM-FLOORS · done: on main since 08:36:46 UTC 1 `` | main f2f110fb5 |
| 584 | `` - S · **A, claimed 23:02 UTC 12-27 (Helper 1, `wip/leaf-fill `` | commit 0661c4454, 94 of 104 lines |
| 587 | `` - **P2** · XS · A (lead, 20:46 UTC 12-24; `wip/fix-grain-sca `` | commit 9f68063c4, 55 of 55 lines |
| 597 | `` - XS · A · **DAMP-FOOT-DOTS: on High a row of small bright d `` | commit bbc3c7610, 97 of 100 lines. The line still says it waits |
| 604 | `` - XS · A (drawing) · **ARCH-SEGMENT-TABS: light tabs and dot `` | commit 15eb7a4f3, 129 of 131 lines |
| 605 | `` - XS · A (drawing) · **GUN-AFTER-SWAP: a fighter farther off `` | commit 5a2a15d86, 44 of 44 lines |
| 617 | `` - S · A (found 15:46 UTC 12-26 on the water batch, `wip/bots `` | commit 7f1e1e061, 93 of 93 lines |
| 618 | `` - S · A (counted on 26 December, eight matches of three minu `` | commits dcf8acb57 (58 of 72; its second part changed the rest) and 49870bdbf (37 of 37) |
| 622 | `` - XS · A (the lead; Helper 1's find, 04:55 UTC 27 Dec) · **m `` | commit 8acce0d39, 46 of 46 lines |
| 623 | `` - S · A (the bots; found by lane B's weapons session, 14:23  `` | with BLIND-IN-HULL; `botHullSight.test.ts` |
| 624 | `` - **M · A (the lead, 15:02 UTC 27 Dec) · BLIND-IN-HULL: bots `` | the branch’s tip b48c8c4e1 is in main; `botHullSight.test.ts` |
| 632 | `` - XS–S · A · **HALF-CELL-FLUSH: a linked copy of a 2 × 2 roo `` | commit 85c91614e, 165 of 166 lines. The line still says "later" |
| 634 | `` - XS · A · **CORNER-DOOR: a door in a corner bay stands 26 c `` | commit e25eba190, 139 of 139 lines. The line still says it waits |
| 635 | `` - S · A · **STYLE-TRIM: a style of your own can't carry a bu `` | commit 41d77c3ec, map format 83. The line still says it waits |
| 638 | `` - XS · A · **AISLE-ROOF: the old chapel's side aisle has a r `` | commit 810ae0e8b, 32 of 32 lines. The line still says it waits |
| 645 | `` - **TRIM-HAIRLINE · a thin dark line flashes between a windo `` | commit b8f101417, 36 of 36 lines |
| 672 | `` - **GPT audits at 394cf4bd, lane B's share** (owner, 2026-12 `` | lane B’s share by lane B’s list; ours is line 706 |
| 674 | `` - **GPT audits at 189b3adc9, lane B's share** (owner, 2026-1 `` | lane B’s share by lane B’s list; ours is line 700 |
| 690 | `` - **Map format collision v77** (urgent, M · A; GPT master li `` | v77, v78 and v79 are all in main; so says lane B too |
| 700 | `` - **GPT match-endings, landing-risk and performance-calibrat `` | ME01 to ME03 and LR02 in main b2f41d975; `matchEndings.test.ts`, `ctfSameTick.test.ts`, `hostContinuity.test.ts`. LR01, LR03, T03, A02: lane B’s list |
| 706 | `` - **GPT bot-transition, worker-recovery and mixed-version au `` | BT03, BT05 in main b2f41d975, WK01 to WK03 (`localTransportStall.test.ts`, `simWorker.test.ts`), BT04 (`nobodysProjectile.test.ts`), Breakthrough’s state with HC04, main 2e7eb438f. BT01, BT02, MV01 to MV03: lane B’s list |
| 713 | `` - **GPT host-continuity, map-recovery and browser-resume aud `` | HC01, HC02 in main b2f41d975, HC04 in main 2e7eb438f; `hostContinuity.test.ts`. MR, HC03, BR: lane B’s list |
| 723 | `` - **GPT team, HUD, character-scheduling and graphics-recover `` | HU01, HU07, HU08 and the switch lock: `matchIntegrity.test.ts`. HU02 to HU06, GR, A04: lane B’s list |
| 728 | `` - **GPT controller, async-lifetime and Chrome-delivery audit `` | I02, I04, T02: 3f8f97315, 73292b3f2, b150c755a; AS1 to AS4: 27758a5d0; AS5: cd164bbb6; all in main. I01, I03, T04, R05: lane B’s list |
| 741 | `` - M · A · **(fixed on `wip/mapmaker-dress-31`, to land: pain `` | map format v69, in main’s `migrate.ts` |
| 752 | `` - S · A · **MapMaker perf gate "Save with 10 copies" sits on `` | cause cured by MM-SAVE, main e15482852: 458 to 235 ms at the same gate of 600 |
| 764 | `` - XS · A (`content/environment/`, `materials/patterns.ts`; l `` | commit d09eaa90e, 88 of 88 lines |
| 771 | `` - S · A (Helper 2, with the next menu landing; found by run  `` | commit b4f1873cb, 375 of 411 lines. The line still says "wanted" |
| 780 | `` - M · A (Helper 1; owner's wish, GPT abf0bb234, 13:23 UTC 12 `` | steps 104 to 148; commit 7312c9221, 550 of 550 lines |
| 781 | `` - **S/M · A (Helper 2, claimed 22:30 UTC 12-27, `wip/menu-co `` | merge 491b038d3, 187 of 195 lines |
| 782 | `` - **S/M · A (Helper 2) · STORY-ROWS (owner, through GPT's dd `` | commit f5899bf81, 403 of 432 lines |
| 787 | `` - M · A · **Custom match teams** (owner, 2026-12-14): (1) te `` | in main (CHANGELOG: the colour wheel, Match defaults; map format v78) |
| 792 | `` - M · A · **Retire the Meshy trees; an in-house banana plant `` | in main (CHANGELOG: an in-house Banana Plant; `natureAliases.ts`) |
| 803 | `` - S–M · lane B the markers, lane A the sounds (**the sounds  `` | sounds main 87d6aafb5, markers main 85e55854a |
| 835 | `` - S · A · **Roulette: one of each character at a time** [sma `` | in main (CHANGELOG, Unreleased: One of each character at a time). Lane B mends what it left |
| 856 | `` - S · A (`packages/shared/src/map/edgeShapes.ts` `archTrim`; `` | commit 0eb25f54f; `archJoints.test.ts` |
| 860 | `` - S–M · A · **Optics in the Armory** (owner, 2026-11-30): th `` | in main (CHANGELOG: Sights and attachments in one place, the Armory) |
| 933 | `` - M · **A, claimed 23:16 UTC 12-27 (the lead, `wip/steam-tra `` | commits 77829ebb0, 86ec2fbbf (712 of 834 lines) and bad55e718; CHANGELOG: MapMaker’s Steam Train |

## 2. Moved: closed

| line | first words | why |
|---|---|---|
| 612 | `` - XS · A · **STAIR-AT-WINDOW · closed, it stays as it is (le `` | closed, stays as it is |
| 628 | `` - XS · A (`e2e/timings.json`, theirs) · **FLASH-TIMES · clos `` | closed, nothing to change |
| 636 | `` - XS · A · **PIECE-FOOT · closed, not needed any more (lane  `` | closed, not needed any more |

## 3. The three shared "GPT audits at" blocks

- **394cf4bd (672) and 189b3adc9 (674): moved.** Both lanes’ parts are done; ours were lines 706 and 700.
- **a1535afa (658): stays.** Our part is done (713, moved). In lane B’s, R03-POSE-OD (pose only the bodies that are drawn) says "Not started", and no commit in main names it. If lane B drops it, the block can go too.

## 4. Really open for lane A, shortest useful first

XS

- 627 REFILL-COUNTS-STUCK: a bot refilling at an ammo crate counts as stuck.
- 626 (rest) Norman Shores’ jet skis at (48, 20) and (32, 84) stick at their berths.
- 772 CHARACTERS-PAGE-WAIT: the flow `characters` misses its first wait off GitHub.
- 607 (rest) MM-TEST-START: one look in a browser after a lost graphics context.
- 434 (rest) the replay tool’s lights and blocks list once more on a quiet machine.
- 629 (rest) HAIR-EDGE: `HAIR` in faces.ts from 1.5 to 1.55 mm, maps counted again.
- 641, 642 light pixels between the city kit’s wall pieces: 1 mm wider, not tried.
- 639 ROOF-MARKS: a hairline gap and four pale marks at Lantern Hall’s eaves.
- 581 PALETTE-BLUR: draw every palette picture anew once, when the last kit is in.
- 608 GABLE-NOTCHES: four deeper boards on the old church; not looked up on the map.
- 601 three small MapMaker rests: ground under a Snap copy, paint under a finish, surfaces that show nothing.

S

- 574 STORY-NAMES-DRAW: Story’s rows still start portraits to read names. HOME-KEPT beside it: not looked up.
- 740 bots go after a dead player’s spot; the test still allows 2 rounds of 20.
- 625 (rest) three faults of a bot’s driver, seen on the campus.
- 773 PATH-FOLLOW: paths come along when a road is moved.
- 640 OPEN-STOREYS and 637 FACADE-END-STRIP: open undersides and dark strips on city fronts.
- 613 (rest) what else `setMap` spends on a large map.
- 775 capture the flag on 4 seeds in the nightly run.
- 611 JOINTS-FLICKER: try centroid shading in the game.
- 609 DOME-STARS: the Build tool’s dome is a heap of stars.
- 648 the flow `arsenal`: keep the drop, as the doc says; mended in part since, not judged.
- 923 blast and fire polish. 922 spread tuning. 805 engines and ambience pickable by ear.
- 1255 coplanar layers in the older kit families.
- 737 (rest) S03, the server benchmark: needs a hub hold.

M and larger

- 793 (rest) porch steps and roof access. 742 (rest) the slot by a stair’s side wall, the Wardrobe.
- 804 (rest) pick single walls to break; 602 KEEP-FRAMES; 620 CELLAR-LAWN; 785 DOOR-NARROW: all wait for the next map format step.
- 755 MapMaker’s memory on St. Jasper’s, fixes 2 to 5.
- 858 controller pass. 811 bots’ movement styles. 806 Forts placed freely (still a 0.5 m grid).
- 791 ten more props in-house (all ten old ones still in). 934 Kenney and Quaternius out of the game.
- 796 to 799 the second look pass: sky, waves, weather, far trees.
- 802, 807, 808, 831, 832, 834, 859 rooms’ sounds, characters’ sounds, slimmer arsenal, ghosts, Map Manager, room fit-outs, Bot Manager.

## 5. Left as they are

- Wait for the owner: 542 (C3), 575, 583, 614, 759, 760, 774. Holds: 439, 717 (LD01 and LD04 deploy the hub). GPT review requests: not touched.
- Perhaps done, not proven, so not moved: 698 (Play’s exact label; Home has been redesigned since), 757 (bowed legs), 776 (`godotVfxReuse`: the test stops endless effects now), 794 (STJ-LOOKS).
- Records under "Lane B" in In flight (442 to 482, 493) are lane B’s to move.
- Map notes for a map’s own rework, plans and rules: not judged.
