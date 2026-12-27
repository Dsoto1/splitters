# St. Jasper's expansion, stage 2: gym, pool, grounds, churchyard

26 December 2026, St. Jasper's helper session (lane A). Branch `wip/stj-grounds-20261226`, on top of [the five halls](README.md). Nine commits, one a part, laid by `land-parts.sh … rest` after the owner's yes (16:44 UTC); the map after them is commit 1c2b8ea61.

**In short: the map is the rehearsed one, entry for entry; its counts, ways, walks and pictures are right.** The drill course and the red tower still stand at the old place: the owner has since chosen the new place, by the north road ([two places](COURSE-PLACE.md)); the move is a part of its own.

| Count | With the halls | With the grounds | Limit |
|---|---|---|---|
| Solid blocks | 2,840 | 2,921 | 3,000 |
| Props | 1,493 | 1,494 | 1,500 |
| Kinds of prop | 118 | 118 | 120 |
| Lights | 222 | 224 | 256 |
| Draws (MapMaker's bar) | 130 | 131 | 136 |

Steps 55 to 77. The gym is the rehearsed one: two maples moved once, **no flag on the court and none of its six starts moved**. The north-east gate is in.

## Checked

| Check | Result |
|---|---|
| Every list's own number | as in `landing-own.tsv` and the outdoor table |
| Bots' traps; map check | 0; OK, the same three remarks as with the halls |
| Bots' ways | 1,888 of 1,888 against the halls' map: 54 more than 5 m longer (at most 15.9 m), 114 more than 5 m shorter (at most 38.6 m), on average 0.2 m shorter |
| Small, standard and large body on foot, both ways, walking and running: gym, both locker rooms, pool, street door, churchyard, post office, walks to the houses, north-east gate | 252 of 252; least room over a way 2.49 m |
| Starts | all three sizes can stand at all 41 and walk off; none moved |
| Things in walls (more than 4 cm) | new: only the mulch beds, whose edge runs under the halls' floors |

## The old parish church's gable, looked at again

The four white boards are deeper and the stained window is 4 % smaller. (They belong to the old church in the churchyard, not to the chapel.) On this map the lit notches under the boards are gone, and the window's tip keeps clear of them: [High, the last sheet's seventh row](grounds-high-2.jpg). The budget stays whole.

## Looked at

16 places on High and on Low, 15:00, the halls' map beside this one, compared with the approved sheets for the gym, the churchyard and the grounds: [gym, pool, roads and walks](grounds-high-1.jpg), [planting, post office, churchyard](grounds-high-2.jpg), [Low](grounds-low.jpg). They come from this machine's software browser. In "the gym's new street door" the first picture is dark because the maple that moved stood there.

## Tests

All 35 test files that read this map: 898 tests green. `rebed.test.ts` was run in its mended form from `wip/repairs-20261226` (3 tests); this branch doesn't carry that file, it comes with main.

## Matches with bots and draws

Since tried: [the table on the halls' page](README.md#matches-with-bots-added-at-2000-utc). Nothing clearly worse than before the halls.

## Not tried

Vehicles on the changed drives, a phone, a real graphics card, the browser tests.
