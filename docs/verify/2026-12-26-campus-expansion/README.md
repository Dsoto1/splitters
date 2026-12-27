# St. Jasper's expansion, stage 1: the five halls

26 December 2026, 18:00 UTC, St. Jasper's helper session (lane A). Branch `wip/stj-halls-20261226`, on be8a995a0ad (main 5bca1d9e8 with Collection and lane B's round 14). Five commits, one a hall, in the owner's order (their yes: 16:44 UTC), laid by `land-parts.sh`; the map after them is commit 5588693bf.

**In short: the map equals the last rehearsal in every count, every check on it is green, and the halls look like the approved sheets.** `pnpm prepush` passed on 88e974152 (main f7a446bc8 merged in, the map unchanged): 124 test files, 2,542 tests, typecheck and content check. On main since 19:01 UTC (19f3edb41).

| Hall | Steps | Its lists' own number |
|---|---|---|
| DeVarne | 44 to 48 | `6451796cd780` |
| Brennock | 49 | `0b3d193a44b2` |
| Aldergrove | 50 | `da8933f03e06` |
| Wexcombe and the clock tower | 51, 52 | `02a5df82a8dc` |
| Lantern Hall | 53, 54 | `af275a769285` |

| Count | Main today | With the halls | Limit |
|---|---|---|---|
| Solid blocks | 2,857 | 2,840 | 3,000 |
| Props | 1,447 | 1,493 | 1,500 |
| Kinds of prop | 120 | 118 | 120 |
| Lights | 220 | 222 | 256 |
| Draws (MapMaker's bar) | 132 | 130 | 136 |

## Checked

| Check | Result |
|---|---|
| Map check | OK, three remarks, all about the first buildings' own pieces (`local.building_1`, `_4`, `_11`) |
| Bots' traps | 0 |
| Bots' ways | 1,888 of 1,888; none more than 5 m longer or shorter (longest gain 2.4 m) |
| Stairs of the five halls, small, standard and large body, walking and running, both ways | 120 of 120; least room over a way 2.25 m, the large body stands 2.12 m |
| Starts | all three sizes can stand at all 41 and walk off; none moved |
| Things in walls (more than 4 cm) | new: only two sets of paintings 4 cm into their frames in DeVarne; looked at from near, nothing shows. (This page first named a leaf of the porch door too: it stood on the old map and is gone with the halls) |
| Test files that read this map (35) | 898 tests green |
| `pnpm typecheck`, `pnpm content:check` | right |

- **Three tests ran out of time at first** (`mapCategories`, `mountedRefresh`: 20 s each), while pictures, a rehearsal and other tests filled this machine. Both files passed when run again, 13 and 7 tests.
- **`pnpm content:rebuild` was not needed:** no piece changed.

## Looked at

15 places on High and on Low, main today beside the new map, 15:00 on both, laid beside the approved five hall sheets: [High, DeVarne to Aldergrove](halls-high-1.jpg), [High, Wexcombe to Lantern Hall](halls-high-2.jpg), [Low](halls-low.jpg). They come from this machine's software browser. Enlarged at the joints on High: arches, door leaves, corbels, window frames, the red boards' edge. Nothing floats, nothing gapes.

- **The views stand close to the sheets' views, not on the same spot.** The science room is the one on the second floor; the sheet shows the one on the ground floor.
- DeVarne's front, Wexcombe's east end and the clock tower's door are in the shade at 15:00 on both sides, as the approved sheets say.

## Matches with bots, added at 20:00 UTC

Five modes (team deathmatch, flags, hills, free for all, elimination), two seeds, three minutes each, the same on every map. Averages a match:

| | Before the halls | With the halls | With [gym and grounds](GROUNDS.md) |
|---|---|---|---|
| Bots stuck | 26.7 | 28.9 | 20.6 |
| Searches for a way that failed | 0 | 0.5 | 0.5 |
| Killed at a start | 1.1 | 0.7 | 0.6 |
| Map covered | 21.5 % | 22.1 % | 22.4 % |
| Kills | 76.6 | 74.1 | 68.7 |
| Bots inside a wall | 0 | 0 | 0 |

Nothing is clearly worse; ten matches a map are too few for more than that.

### Team matches, ten seeds, three states

Added on 27 December, 00:09 UTC. 32 bots, five minutes, the same ten seeds and the same bot code on all three maps (the new drivers' code, 3a8873de1), so that only the map differs:

| | Before the move | After it | With rooms and gate |
|---|---|---|---|
| Kills a match | 128.1 | 127.6 | 130.1 |
| The ten matches, fewest to most | 72 to 161 | 81 to 164 | 93 to 167 |
| Killed within 5 s of a start | 17 of 1,592 | 22 of 1,583 | 25 of 1,608 |
| Stuck moments | 136 | 125 | 133 |

**No difference.** One match swings by about 27 kills by itself. The gap [the move's page](MOVE.md#matches-with-bots) first showed (121 against 140, on older bot code) was chance: all twenty matches on each map together give 124 against 134, which chance alone does about once in four times.

Where most kills fall, by squares of 20 m, a match:

| Place | Before the move | After it | With rooms and gate |
|---|---|---|---|
| Before DeVarne's porch | 7.4 | 12.0 | 8.9 |
| The walks' crossing west of it | 6.3 | 7.1 | 5.9 |
| At the clock tower | 4.1 | 7.1 | 5.8 |
| Lantern Hall | 4.7 | 3.3 | 5.9 |
| The lawn west of DeVarne | 5.5 | 3.6 | 5.3 |

Draws in the picture from the edge starts looking in, High, 64 players, limit 650: 579 before (`spawn_2912`); 589 with the halls (`spawn_2911`); 595, 617, 597 and 605 with the grounds (`spawn_2912`, `_2911`, `_2935`, `_2918`).

## Not tried

A phone, a real graphics card, the browser tests, and the other classrooms and offices one by one (they were looked at with the drafts, not on this map).

## Next to it

[Where the drill course and the red tower could go](COURSE-PLACE.md): two places, with plans, pictures and first checks. The owner chose the first, the north road, on 26 December, 18:51 UTC.

[The chapel's open middle aisle and its glass](CHAPEL.md).

[The drill course and the red tower at their new place](MOVE.md).

[Five rooms, the washstands, the gatehouse and Aldergrove's landing](ROOMS.md).

[The gate to the parade field, and the flagpole behind it](GATE.md).

[The campus on a phone, in counts](PHONE.md).

[Two drafts for the owner: the gate to the parade field and the chapel's approach](DRAFTS.md).
