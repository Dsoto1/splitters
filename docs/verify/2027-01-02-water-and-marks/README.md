# Water and hit marks together (`proto/water-and-marks`)

`wip/lane-b-next-17` 42d9d6482e with `wip/pellets-in-water` and `wip/bolt-marker` merged in. Held: nothing here lands
before the owner's word on the water question and the marker.

## Faults found

1. **Mended here: a blast into water drew a splash for every pellet.** Both barrels: 16 splashes and 16 water sounds at
   once; one barrel: 10. Now pellets that go in within 1.5 m of each other share a splash, a little bigger, three at most.
   Measured in the game: 1 to 3. `packages/client/test/pelletSplash.test.ts` (4 tests, all red before).
2. **Not ours to mend, lane A's `wip/swim-look-20270101` has it:** a round spent in water still sounds like one hitting a
   hard wall (`impact.world`, up to 2 a blast) and sometimes sings off it. Seen in most rows that end in water.
3. **Same branch mends it:** a slow round that leaves the water from below makes no splash on its way out.
4. **Old, and on land too: a mounted gun's aim stops at 0.5 rad (29°) down, the gunner's view doesn't.** Looking 0.57
   down the host shoots at 0.50; looking 0.72 down, 13° above the crosshair. The page draws the round where the crosshair is,
   so the gunner sees hits the match never had. (Match clamps `c.pitch` on a mount to -0.5..0.75; the page's view and
   `prediction.ts` `shotAim` don't.) Not mended: where the view should stop is a matter of feel.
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
| in the water | 0.5 m under | none | 25 | none | none | none |
| in the water | 1.5 m under | none | 14 | none | none | none |
| above, 4 m | 0.5 m under | none | 67 | none | 2 of 16, 5 | 167 |
| above | 1.5 m under | none | 45 | none | none | none |
| from below | at the surface | none | 56 | none | none | none |
| from below | 1.5 m under | none | 54 | none | none | none |
| pool's bank | at the surface | 24 | 90 | 6 of 10 | 8 of 16 | 999 |
| pool's bank | 0.5 m under | none | 32 | none | none | none |

Numbers are damage, one press each, so a row is an example and not an average. The third-person rows had another
swimmer at a slightly other angle: at 0.5 m under the pistol did 10 and the shotgun 12.

- **Ends of rounds:** with nobody hit, a shot's nearest and farthest ends on the page are within 0.12 m of the host's. One exception: the
  mounted gun aimed steeply down (fault 4). For a slow round still in the air the host's figure is only how far it got in its first tick,
  so those rows (up out of the water) compare nothing. A round that hits is drawn on past the body, also on land.
- **Marker and red edge:** only with damage, in every row; the swimmer's edge pointed at the shooter. Players 3 and 4
  get their own marker (Nailgun, pistol, shotgun).
- **Mounted machine gun:** at the surface 4 of 4 rounds hit (10 to 22 each), 0.5 m under 4 of 4 (5 each), 1.5 m under none.
  One splash a round. The test put the gun there without its model, so the pictures show the rifle in hand instead.
- **Sentry:** 1 of 5 at the surface (1.2), none deeper.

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

Join: 254 test files, 3,724 passed, 3 skipped; types clean in all three packages. After the splash was mended: its 4 tests and the water
effects' own (9), the page's types and the build; the whole set was not run again. Browser flows, on the mended build, all passed: `flashing`, `flashing11` (marks),
`flashingSplit7` (marks, two players), `arsenal`, `online`, `splitscreen`, `splitwater`, `tracers`, `tracers2`, `tracers3`.
No flicker moment holds a shotgun blast into water.
