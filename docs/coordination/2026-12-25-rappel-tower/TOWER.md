# The red rappelling tower

25 December 2026, Architecture session, for lane B's lead. The last station of [the assault course](DRILL.md). **Not on the map: the owner sees the pictures first.**

(Copied for the notes from `wip/stj-architecture` eea13d2ca at 22:24 UTC, 25 December; the lists and pictures lie beside this page. The lead looked at the sheet: right; step 5, the one start moved, belongs to the landing.)

**[The sheet](110-rappel-tower.jpg)** · **[side view with measures](111-rappel-section.png)**. Pictures and draws come from this container's software browser, at noon; I looked at every one.

A wedge of boards, 7.6 m wide, 8.6 m deep at the foot and 5 m at the top. The rear is upright, the red front leans back at 68°. One climbs four flights of open wooden stairs inside and
leaves over the front, onto a bed of pebbles. It stands in the field's south-west corner: red wall to the campus, rear to the street, door to the course. It is a piece of its own in MapMaker's palette
(`setpiece.rappel_tower`), 54 blocks, no prop, no light.

## In what order

1. Apply [`rappel-tower.patch`](rappel-tower.patch). It applies on main 811eeb23c, where I tested it, and on 9157eca0d. No map format number.
2. `pnpm content:rebuild`, for the palette picture. The content check fails without it. I did not run it.
3. `SEED=205 node --experimental-transform-types --no-warnings tools/maps/apply-steps.ts <map in> <map out> docs/coordination/2026-12-25-rappel-tower/steps-drill.json`
4. The same with `SEED=206` and `steps-rappel-tower.json`. Never without the course: it moves the course's first hurdle.
5. Only if wanted: `SEED=208` and `steps-rappel-start.json` (one start moved, see "Sight").
6. `SEED=207` and `steps-coverage-tower.json` on `maps/test_coverage.json`. The coverage test fails without it.

The tower's list places it, sets it down on the lawn, moves the grenades from under the red wall onto the pebbles, and moves the first hurdle 1.3 m north.

**In the patch:** the piece; one new material, `core.worn_red_boards`, whose picture is drawn in code (no file); its tests; and a small change to the `seat` step, which now also sets the height of
a piece without tiles. MapMaker's own card still offers "Placing" for buildings only, so there the tower's height cannot be set by hand yet.

## What it costs

| | course alone | with the tower | limit |
|---|---|---|---|
| Solid blocks, today's map | 2,793 | 2,847 | 3,000 |
| Solid blocks, the common copy with everything on it | 2,832 | 2,886 | 3,000 |
| Props · kinds · lights, today's map | 1,444 · 120 · 221 | the same | 1,500 · 120 · 256 |
| MapMaker's draw bar | 132 | 132 | 136 |

Real draws, counted in the browser from four places: from the flagpole 113 on Low and 193 on High, at the foot 95 and 204, on the landing 128 and 252, the field from the platform 341 and 515.
**Course alone and with the tower: the same number in all eight.** Time per picture was not measured.

## Up and down

- **Stairs:** lanes 2.2 m wide, at least 2.19 m of headroom, 4.4 m up a landing where three can wait. From the door to the platform 4.2 to 4.3 s running, 6.7 to 6.8 s walking; down 3.8 and 5.5 s.
- **Bodies and bots:** all three sizes walk all 220 ways between 11 places. The way up and down also holds in every turn and mirrored. 288 bodies left to wander at random: none caught, none shut in.
- **The drop,** in a real match, usual size:

| over the edge | what happens | damage, falls off (this map's setting) | damage, falls on |
|---|---|---|---|
| walking | runs down the wall in 0.6 s | 0 | 0 |
| sprinting | falls free, lands past the pebbles | 0 | 33 |
| sprinting and jumping | lands about 11 m out | 0 | 45 |

  Whoever lets go of the keys on the wall creeps down in 25 s, as on a rope. Nobody gets stuck. **On this map the price of the drop is only that one is in the open.**
- **Bots** use the stairs, not the drop.
- **A third way up:** hopping against the red wall brings anyone to the top in about 4 s, in full view. That is the game's general rule for steep blocks. A board along the edge did not stop it and spoilt
  the way down, so I left it out.

## Sight

From the platform one sees 94 % of the field, the flag at the pole (66 m), the far flag (315 m), the hill at the field (71 m) and part of the chapel's front door (169 m). The other two hills are hidden.

It sees **19 of the 41 starts.** The nearest is 16 m away (`spawn_2896`), the next 38, 43, 47 and 61 m. Turning the tower does not help, and the field's north end has no room for it. `steps-rappel-start.json`
moves that nearest start 8 m north, close behind the climbing wall, where a player of the usual size is hidden to the eyes. The platform then sees 18. **I recommend it.** (**Lead, 00:28 UTC 12-26: not laid.** Measured since, the moved start's head stays in sight from two of the platform's places: docs/verify/2026-12-26-stj-campus/.)

Whoever stands up there can be reached by the stairs, by the red wall and with fire from the field. The rails are open in front; the boards at the sides hide a player but do not stop rounds.

## The course and the rest

- Nobody has to go over anything: 288 of 288 bodies get past the obstacles on foot, bots go over none in 328 tries. 58 of 60 runs over the whole course arrive (56 of 60 without the tower). Before I moved the
  first hurdle it was 28 of 60, because there was no room to run up.
- All 1,888 ways of the bots are found. On today's map one start, south of the course, is a little less open: 63 to 59 %; the others change by one point at most.
- Capacity's `check.sh` on the common copy with both lists: nothing failed, content c24bb58ea516. 628 unit tests of the touched parts pass, types clean.

## Flaws I see

- The boards on the two sides turn direction where the upright part meets the leaning part. It shows from beside the tower.
- The red wall faces east: bright until noon, in shade and much darker in the afternoon (looked at with the sun set to 15:00; the sheet shows noon).
- Inside it is dark on High; there are openings but no lamp.
- The pebbles are a flat picture of small stones, not stones one could kick.
- From the flagpole one sees a red wedge; the rails and the worn lanes only read from about 30 m.

## Not proven

No match of bots with the tower was played. Not seen on a real phone or graphics card. The full test run and the browser flows are the landing's.
