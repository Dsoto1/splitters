# The gate to the parade field, and the flagpole behind it

26 December 2026, St. Jasper's helper session (lane A). Steps 84 (SEED=241) and 85 (SEED=243) on `wip/stj-rooms-20261226`, on top of [the rooms](ROOMS.md). The owner asked for this layout at about 22:04 UTC and approved it at 22:31 UTC: "Place the gate". How it came about: [the two drafts](DRAFTS.md).

**In short: the gate stands as the owner approved it, bots and players get everywhere they did before on foot, and a bot at the wheel drives round it. Of the hundred drives tried, five no longer arrive (three are the hauler's, which doesn't set off) and two new ones do.**

- **The gate:** two square piers in the campus's stone, a bowed iron sign "PARADE FIELD" with our own crest, two iron leaves standing open.
- **Behind it, on its axis:** the school's flagpole, 11 m tall, purple and white, in a stone-edged bed of mulch and bushes. Brick runs from the avenue through the gate and once round the bed.
- **Gone:** the old pole in the field with its stone base and brass foot. **Moved:** one maple 5 m, one hedge 1.8 m. **Unchanged:** the west capture flag, the hills, all 41 starts, the chapel's approach, the cannon.

## Two new pieces

| Piece | What it is | Cost |
|---|---|---|
| Tall Flagpole (`kit.monument.flagpole`) | lane A's b79596780 as it was, with new seeds 59911 to 59914, because the dome's trims have taken the old ones since | 864 triangles from near, 57 KB |
| Gateway Sign (`kit.sign.gateway`) | a piece of its own: iron, no collision, letters the same way round on both faces; refuses a letter it hasn't | 694 triangles from near, 462 from 30 m, 16 from 90 m, 93 KB |

| Count | With the rooms | With the gate | Limit |
|---|---|---|---|
| Solid blocks | 2,921 | 2,943 | 3,000 |
| Props | 1,474 | 1,477 | 1,500 |
| Kinds of prop | 119 | **120** | 120 |
| Lights | 224 | 224 | 256 |
| Draws (MapMaker's bar) | 132 | 133 | 136 |

**The kinds are full.** The next piece finds room most easily among the five parked cars: the off-roader (`prop.car_offroader`) stands once, at (88.8, 22.5), beside the beetle and the pickup, which stand twice each. As a second pickup it frees one kind, and hardly anyone would notice.

## Checked

| Check | Result |
|---|---|
| Walks from the avenue through the gate, round the bed, over the lawns, to the field and the old pole's place, three body sizes | 108 of 108 |
| Bodies let loose for 20 s round the gate, three sizes | 432: nobody caught, nobody shut in |
| Starts | all three sizes can stand at all 41 and walk off |
| Bots' traps | 0 |
| Bots' ways | 1,888 of 1,888; at most 15.5 m longer, 18.6 m shorter; to a flag at most 4.9 m longer |
| Free height under the sign | 2.35 m at its ends, 2.8 m in the middle; the large body stands 2.12 m |
| The map against the copy the owner saw | the same in everything but the sign, which is now its own piece |
| Draws on High | with 64 players, limit 650: 501 before and 503 with it from the start that looks straight at the gate (`spawn_2899`), 608 and 603 from the dearest (`spawn_2911`). One such run is only good to about 15 draws, because the players stand elsewhere each time. In a still scene without players, five views: 4 fewer to 3 more with the gate; the sign itself costs none, it is drawn together with the other painted metal there |
| Tests | types and content check: exit 0. Unit tests on a trial merge with the train that carries the chapel and the move (3db98ea1b): 1,055 files green with 12,533 tests; one file was red, the shared kit test, which lists the pieces nobody collides with and didn't know the sign. It is on the list now, 104 of 104. The three big files: 341 of 341, exit 0 |

## Vehicles

A car fits through the gate (4.0 m between the leaves), but the flagpole's bed stands right behind it, so everybody drives round it on the lawn. For bots at the wheel there is a route on its south side since step 85, a line nobody sees: (−50, −4.1), (−57, −5.2), (−63.5, −9.5), (−70, −13.2), (−75, −15.7), (−81, −17.3), (−90, −14.5), (−100, −8), (−112, −3).

| Drives that arrive | Before the gate | With the gate alone | With the gate and the route |
|---|---|---|---|
| From where the five vehicles stand to 14 places | 18 of 70 | 17 | **19** |
| Ten drives round the gate: buggy | 10 | 8 | **9** |
| speeder | 10 | 9 | **10** |
| hauler | 7 | 4 | **4** |

- **Why the route:** without it the buggy that stands at (94, −35) followed the campus's brick walk straight at the gate and stayed at the north pier (−66.2, −2.5) or at the bed (−73.5, −5.8); it no longer reached the west flag and the west hill. Now it reaches both.
- **Won against before:** the buggy that stands second on the list reaches the pickup at (−16, 56), the one at (94, −35) the pickup at (−110.5, −76).
- **Still lost against before, with its place:**

| Drive | Where it ends |
|---|---|
| Buggy, over the lawn from north (−80, 22) to south (−80, −30) | at (−70.1, −0.7), between the north pier's bed and the curved bed, before the open north leaf |
| Speeder, from its stand at (40, 140) to the pickup at (−110.5, −76) | at (−102.9, −58.7), at the flower bed before Harlan Pryce, 63 m past the gate; it took 17 s before |
| Hauler, from the field (−108, −3) to the brick walk (−46, −4) | doesn't set off, stands at (−105.5, −3.5) |
| Hauler, over the lawn from north to south, and back | doesn't set off, stands at (−79.8, 19.5) and (−79.7, −27.4) |

- **The hauler** most likely stays for the reason found at [the crossing](MOVE.md#vehicles): before it starts it looks for room along the walkers' way, and that way now runs over the round. Not looked at closer; the driver's part is the lead's.
- **Tried and left:** the gate 1.2 m further north, in line with the brick walk, and the pole 3 m further in. Neither helps, so the gate stands where the owner approved it.
- **MapMaker's step lists learned to lay a route for this** (`path` with `kind`, a commit of its own with its test); before, only the Paths tool could.
- Scripts: `drives-any.mts`, `drives-home.mts`.

## Looked at

Eight places before and with the gate, 15:00: [High](gate-high.jpg), [Low](gate-low.jpg). They come from this machine's software browser. "Before" is the map with the rooms.

- From the avenue at eye level the sign, the crest and the flag stand in one line; from the field the arch closes the walk again.
- The sign is smooth iron with clear letters on both faces, on both qualities. (On the draft the owner saw it was stone-grained; it was a stand-in then.)
- Nothing floats, no joint gapes, the brick meets the avenue and the field's walk; the old pole's place is lawn.
- The two new pieces' pictures in MapMaker's palette and the map's picture in the menu are right; the menu's picture shows the chapel and didn't change.

## Not tried

A phone, a real graphics card, the browser tests, matches with bots, the steps replayed by clicks in a browser (`replay-steps.mjs` knows the new `kind`; only its syntax was checked).
