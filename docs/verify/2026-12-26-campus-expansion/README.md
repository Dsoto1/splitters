# St. Jasper's expansion, stage 1: the five halls

26 December 2026, 18:00 UTC, St. Jasper's helper session (lane A). Branch `wip/stj-halls-20261226`, on be8a995a0ad (main 5bca1d9e8 with Collection and lane B's round 14). Five commits, one a hall, in the owner's order (their yes: 16:44 UTC), laid by `land-parts.sh`; the map after them is commit 5588693bf.

**In short: the map equals the last rehearsal in every count, every check on it is green, and the halls look like the approved sheets.** `pnpm prepush` passed on 88e974152 (main f7a446bc8 merged in, the map unchanged): 124 test files, 2,542 tests, typecheck and content check.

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
| Things in walls (more than 4 cm) | new: paintings 4 cm into their frames in DeVarne, and a leaf of its porch door 7 cm into the bay behind it; both looked at from near, nothing shows |
| Test files that read this map (35) | 898 tests green |
| `pnpm typecheck`, `pnpm content:check` | right |

- **Three tests ran out of time at first** (`mapCategories`, `mountedRefresh`: 20 s each), while pictures, a rehearsal and other tests filled this machine. Both files passed when run again, 13 and 7 tests.
- **`pnpm content:rebuild` was not needed:** no piece changed.

## Looked at

15 places on High and on Low, main today beside the new map, 15:00 on both, laid beside the approved five hall sheets: [High, DeVarne to Aldergrove](halls-high-1.jpg), [High, Wexcombe to Lantern Hall](halls-high-2.jpg), [Low](halls-low.jpg). They come from this machine's software browser. Enlarged at the joints on High: arches, door leaves, corbels, window frames, the red boards' edge. Nothing floats, nothing gapes.

- **The views stand close to the sheets' views, not on the same spot.** The science room is the one on the second floor; the sheet shows the one on the ground floor.
- DeVarne's front, Wexcombe's east end and the clock tower's door are in the shade at 15:00 on both sides, as the approved sheets say.

## Not tried

Matches with bots, a phone, a real graphics card, the browser tests, and the other classrooms and offices one by one (they were looked at with the drafts, not on this map).

## Next to it

[Where the drill course and the red tower could go](COURSE-PLACE.md): two places, with plans, pictures and first checks. Not on the map.
