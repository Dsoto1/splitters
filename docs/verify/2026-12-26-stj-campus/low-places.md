# Low places for the largest body

Main's map (content `de9c985e4a38`), 26 December 2026. Facts only, nothing changed.

**In short: nobody is shut out. At two walkable places a large body (2.12 m) has to duck; both pass ducked. The bots' floor marks both. The first report ("a large body does not get through the pool's west way in") was wrong: it was walked upright only.**

| Place | Piece and part | Clear height | Large, upright | Large, ducked | Marked on the bots' floor | Another way round |
|---|---|---|---|---|---|---|
| Pool's west way in, x 162.8 to 164.4, z 14.4 to 17.6 | top step `setpiece_n1ivu5wo3p` part 16 under the wing's part 1; pool deck `setpiece_jbu9qee615` parts 8 and 29 | 2.00 m | stops, 0 of 97 lines each way | 97 of 97 each way | yes | none: the pool's deck and basin, 279 m2 of floor, are reached on foot only over it |
| In the pool's basin, x 175.0 to 176.2, z 11.4 to 12.6 | board `setpiece_jbu9qee615` part 33 above the basin floor | 2.01 m | stops | passes | yes | yes, round the board |

A third marked patch, on the roof at 110.5, 11.65, 6.5, was not walked to: no short way of the floor stopped there.

- **How it was walked:** 10,384 short ways, from the middle of each polygon of the bots' floor to the middle of each it joins, so every doorway, arch, landing and stair the floor passes. The standard body stops at none. The large one stops at 4 upright, 2 at each place above, and at none ducked. A line hard against a door's jamb is not covered by this; the pool's way in was walked at every 5 cm of its width.
- **Why the floor lets tall bots through:** by design. `LOW_HEADROOM` marks the ground (381 cells, 3 polygons), a tall body's route pays 4 times the length there, and with no way round it goes under and the bot ducks (`mustDuck` in `bots/brain.ts`). The rule misses nothing. The ducking was read in the code and the body walked ducked; no match was watched for it.
- **With the gym and pool lists laid** (`landing.sh <checkout> gym`, a rehearsal without the flag and the maples): the way in is no longer low, and no floor is left that can be reached only over a low place. The board over the basin stays, with a way round.
- **Since when:** the way in since step 14 of the map (`6c6a663cb6`, 1 December, pieces `2afc0f25d4`).

Scripts: `low.mts` (every short way), `door.mts` (the way in, every 5 cm), `round.mts` and `behind.mts` (ways round, and what lies behind).
