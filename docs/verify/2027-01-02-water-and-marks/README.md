# Water and hit marks together (`wip/lane-b-next-18`)

`wip/lane-b-next-17` 42d9d6482e with `wip/pellets-in-water` and `wip/bolt-marker`. The owner approved both at 12:58 UTC on 2 January: water for
shotguns' pellets only, with the mounted machine gun, sentries and the Gilded Pistol left as they were.

## Faults found

1. **Mended here: a blast into water drew a splash for every pellet.** Both barrels: 16 splashes and 16 water sounds at
   once; one barrel: 10. Now pellets that go in within 1.5 m of each other share a splash, a little bigger, three at most.
   Measured in the game: 1 to 3. `packages/client/test/pelletSplash.test.ts` (4 tests, all red before).
2. **Not ours to mend, lane A's `wip/swim-look-20270101` has it:** a round spent in water still sounds like one hitting a
   hard wall (`impact.world`, up to 2 a blast) and sometimes sings off it. Seen in most rows that end in water.
3. **Same branch mends it:** a slow round that leaves the water from below makes no splash on its way out.
4. **Old, and on land too: while you move, the Gilded Pistol's round and the shotgun's second trigger are drawn up to a few degrees off.** The match
   widens the cone of a gun without an accuracy model for moving, sustained fire and the sights (`match.ts`, `fireNow`); the page uses the bare number
   (`prediction.ts`, `primaryShot`, and second triggers). Worst seen: the pistol's 0.8 m on land and 3.6 m swimming, the second trigger's 0.5 m. Only the drawing: the match's hit counts.
   Standing still they agree to 1 mm. Not mended: lane A and core-feel both have `prediction.ts` open.
5. **Old, and on land too: a sentry on a ledge can't see down past its own box.** Its eye is 0.2 m above its box, and
   its own box blocks its sight. Shots in 500 ticks at somebody on the floor below:

   | Ledge | 2 m | 3 m | 4 m | 6 m | 8 m | 12 m |
   |---|---|---|---|---|---|---|
   | none | 72 | 72 | 72 | 72 | 72 | 72 |
   | 1 m | 0 | 0 | 72 | 72 | 72 | 72 |
   | 2 m | 0 | 0 | 0 | 72 | 72 | 72 |
   | 3 m | 0 | 0 | 0 | 0 | 0 | 72 |

   Not mended: it makes sentries stronger, so it wants the lead's word.

## What was seen

`sheet.jpg`, cut close to the crosshair. Sea and a shallow pool, one, two and four players, first and third person.

| From | Swimmer | Pistol | Heavy Revolver | Shotgun | Both barrels | Gilded Pistol |
|---|---|---|---|---|---|---|
| in the water, 4 m | at the surface | hit | hit | 4 of 10 | 5 of 16 | kill |
| in the water | 0.5 m under | none | 25 | none | none | 999 |
| in the water | 1.5 m under | none | 14 | none | none | 749 |
| above, 4 m | 0.5 m under | none | 67 | none | 2 of 16, 5 | 999 |
| above | 1.5 m under | none | 45 | none | none | 999 |
| from below | at the surface | none | 56 | none | none | not repeated |
| from below | 1.5 m under | none | 54 | none | none | 999 |
| pool's bank | at the surface | 24 | 90 | 6 of 10 | 8 of 16 | 999 |
| pool's bank | 0.5 m under | none | 32 | none | none | not repeated |

Numbers are damage, one press each, so a row is an example and not an average. The third-person rows had another
swimmer at a slightly other angle: at 0.5 m under the pistol did 10 and the shotgun 12.

- **Ends of rounds:** with nobody hit, a shot's nearest and farthest ends on the page are within 0.12 m of the host's. For a slow round still in the air the host's figure is only how far it got in its first tick,
  so those rows (up out of the water) compare nothing. A round that hits is drawn on past the body, also on land.
- **Marker and red edge:** only with damage, in every row; the swimmer's edge pointed at the shooter. Players 3 and 4
  get their own marker (Nailgun, pistol, shotgun).
- **Mounted machine gun:** full damage at the surface and 0.5 m under, as before the change (11 a round, 22 to the head); 1.5 m under its four rounds passed wide of the body. The
  test put that gun there without its model, so its pictures show the rifle in hand. On one of the map's own turrets page and match agree at every height.
- **Sentry:** 16 of 16 rounds hit for 7 each, at the surface, 0.5 and 1.5 m under.

## Moving, and with lag

GPT's question: with the shooter held at a height by the test, a guest's round was drawn up to 3.1 m short of the host's. That came from the test.
The page's own prediction against the match, messages late by 0, 50, 100 and 200 ms each way, the shooter walking off the bank, sinking, swimming and hopping, nobody held:

| | Worst distance between the page's end and the match's, any lag | The match's body held up |
|---|---|---|
| Pistol | 1 mm | 0.94 m |
| Heavy Revolver | 1 mm | 1.00 m |
| Rifle | 1 mm | 0.97 m |
| Shotgun | 1 mm | 1.18 m |
| Net Scattergun | 1 mm | 1.04 m |

`packages/client/test/waterLag.test.ts` keeps it so (a guard: it passed at once). Without a browser: no real network, no lost messages.

## Costs

**Page, High, this machine's processor** (the graphics card's share can't be measured here): 24 frames from the shot,
middle of 4 runs.

| | no shot | one barrel | both barrels |
|---|---|---|---|
| into water | 283 ms | 285 ms | 284 ms |
| onto land | 425 ms | 386 ms | 343 ms |

The two rows look at different things, so compare along a row, not down. Land's spread is the noise: a blast can't be told
from no shot in either. The splash code alone for 16 pellets: 0.006 ms, and 0.077 ms with one each as before.

**Host, eight players firing at each other round a pool** (four shotguns, two revolvers, two SMGs, 1,366 shots), ms a tick, middle
of 7 runs:

| | no water | a pool elsewhere | in and round the pool |
|---|---|---|---|
| 10 m apart, mean | 0.120 | 0.126 | 0.099 |
| 10 m apart, slowest 1 in 100 | 0.321 | 0.330 | 0.260 |
| 3 m apart, mean | 0.117 | 0.124 | 0.110 |
| 3 m apart, slowest 1 in 100 | 0.317 | 0.338 | 0.326 |

A map with water costs about 0.006 ms a tick more; the fight in it costs less because fewer rounds hit anybody. A tick has 16.7 ms.

## Recording

`nailgun-then-smg.mp3`, 6.8 s: 2 s of Nailgun (24 nails, 24 hits), a pause, 2 s of SMG (30 rounds, 21 hits) at somebody 6 m away.
Made from the game's own mix: the sounds the page asked for were noted frame by frame, then played again at those times through the game's
own mixer and recorded from its output, because this machine draws too slowly to record it live. No sound was added or
altered. Nobody here has heard it. By the meter the Nailgun's burst is 3 to 4 dB louder than the SMG's; 5 samples touch the ceiling.

`play.mjs.txt`, `record.mjs.txt` and `host-cost.ts.txt` are the scripts as run.

## Checks

On the join with the three weapons taken out again: 274 test files that touch it, 4,144 passed, 3 skipped, and 7 red in one file, `hitLookInFlight.test.ts`: its stand-in for the
water effects lacked the shared splash. Mended, and all 27 client files with a `shot` in them passed again (453 tests). Types clean in all three packages. The whole
suite (1,349 files) was not finished here; that is the check run's.
Browser flows, all passed: `arsenal`, `flashing11` (marks) and `splitscreen` on this join; `flashing`, `flashingSplit7` (marks, two players), `online`, `splitwater`, `tracers`,
`tracers2` and `tracers3` on the join before the three weapons were taken out. No flicker moment holds a shotgun blast into water. Real lag between two machines: not played.
