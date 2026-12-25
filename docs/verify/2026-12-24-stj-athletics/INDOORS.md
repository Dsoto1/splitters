# Seven lists for the halls, indoors

25 December 2026, Athletics session, for lane B's lead. What you chose from [the walk](WALK-INSIDE.md), one step list per building, with
the gym's office and Lantern Hall's north door, which you added at 04:44 UTC. **Built on a copy only; nothing is on the map, and no piece is changed.**

"Before" on this page is the common copy (1ee9ff6f, content b39e97c6f9f0) with my five washroom lists and Architecture's lists 201 to 205 as they
stood in 407692bb. "After" is the same with the seven lists below, content bf24d53ac539.

| List, seed | What it does | Blocks | Props | Lights |
|---|---|---|---|---|
| `steps-inside-pryce-ravelstone.json`, 11 steps, 211 | **Harlan Pryce and Ravelstone:** floorboards on the second floor, corridor and cadet rooms. In the arcade of the low west wing one door instead of two, and the lawn up to its sill | 0 | −2 | 0 |
| `steps-inside-gym.json`, 3, 212 | **The gym's entry hall:** a trophy case and an honours board | 0 | +2 | 0 |
| `steps-inside-brennock.json`, 23, 213 | **Brennock:** the ground corridor's street side in the hall's sage (`#cde0c1`, the campus session's). The crest and an honours board in the entry for the two single chairs. Four strings of pennants from classrooms | 0 | 0 | 0 |
| `steps-inside-wexcombe.json`, 12, 214 | **Wexcombe:** white tiles for the kitchen, a lamp at the clock tower's foot, two window seats over the arch | +2 | 0 | +1 |
| `steps-inside-lantern-hall.json`, 5, 215 | **Lantern Hall:** a cross beam under the ends of the three ceiling beams, a board over the strip of lawn inside the north door, and that doorway 15 cm higher | +2 | 0 | 0 |
| `steps-inside-wexcombe-arch.json`, 8, 216 | **Wexcombe's arch:** the brick walk goes on through it to the street | 0 | 0 | 0 |
| `steps-inside-gym-office.json`, 5, 217 | **The gym's office:** the desk's front against the tower, the bookcase 1.4 m further along its wall | 0 | 0 | 0 |
| **Together** | 2,892 blocks, 1,498 props, 116 kinds, 231 lights | **+4** | **0** | **+1** |

**Each can go on alone, with its hall, in any order.** I tried each alone on the plain common copy as well as all in a row. One thing to
know: the gym's two props are the two the first list gives back. If the gym goes on first, it costs two props until then.

![High, before and after: Harlan Pryce, the arcade, the gym, Lantern Hall](pictures/23-indoors-high-1.jpg)

![High, before and after: Brennock, Wexcombe, the arch](pictures/24-indoors-high-2.jpg)

## How they land

**One landing for all thirteen lists,** after the gym's and after the outdoor places, as you decided on 25 December, 08:42 UTC, and once the owner has said yes to them.
In a checkout of main with those landings on it:

```
OWNER_YES="<where and when the owner said it>" bash …/scripts/landing-indoors.sh <checkout>
```

It takes a minute and a half. It writes the map, the two records every map step rewrites, the lists under the next step numbers with the owner's yes in each, and two lines
for the changelog. It commits nothing. No piece and no test has to come along. Without the owner's yes it stops; `OWNER_YES=rehearsal` tries it.

| What is on the map before, each time with the two maples moved | Its number | Map after the landing |
|---|---|---|
| the gym with Tide's flag | `109cb06a6b35` | `cd008bce22f3` |
| the gym without the flag | `71cccebc7599` | `2dad4c7c5942` |
| the gym with the flag, all six outdoor places | `bbc2467d09fa` | `8aefcf7691bf` |
| the gym without the flag, all six outdoor places | `dd664097b7c9` | `3aebbe1bfc68` |
| DeVarne's rooms, the gym with the flag | `8aa41c6e9f1e` | `06b91e04d43e` |
| the starts let down, the gym with the flag | `09db3b8c9980` | `f83187ed5eb3` |

**On any other map it stops, and says which of two things is new.** What the lists change has a number of its own, `0ca447235d91`: every thing they touch, as it was and as it
is afterwards. It is the same on all six maps. If it is right, only what came before differs, say five outdoor places instead of six. Then
`landing-indoors.sh <checkout> table <map.json>` adds that map's line, or `ANYWAY=1` goes on. If it is wrong, something the lists touch has changed, and somebody has to look.

**Rehearsed** in a throwaway checkout of main (41e6e0ed), after the campus session's own script had made the three landings before it: first buildings, Harlan Pryce, the gym
with flag and maples. Every number came out as announced, and the map is, thing by thing, the one checked below. I also tried three ways it must stop: without a yes; on a map
with only the walks; and with one of Aldergrove's showers turned by 6 degrees. It stopped each time, named the right reason and wrote nothing.

## On the chain that lands

You asked for the lists' numbers on the map as it will be: the first buildings, Harlan Pryce, then the gym and the pool with the flag and the two trees, `109cb06a6b35`.
**My twelve lists, the five for the washrooms and then these seven, go on there without a refusal,** and each of their steps names the same part of the same piece as on the
common copy. That was worth a look: Brennock's classrooms have none of their new purposes there yet. The paint for [the gym's two thin lines](GYM-LANDING.md#two-small-lists-beside-it) goes on
with them, first of all.

| List, seed | Blocks | Props | Kinds | Lights | Estimate | Map after it | With the starts let down | After DeVarne's rooms: blocks, props, kinds | Map after it |
|---|---|---|---|---|---|---|---|---|---|
| *the gym's landing* | 2,820 | 1,444 | 120 | 223 | 131 | `109cb06a6b35` | `09db3b8c9980` | 2,781, 1,491, 117 | `8aa41c6e9f1e` |
| `steps-gym-lines`, 137 | 2,820 | 1,444 | 120 | 223 | 131 | `48fa421c9dc1` | `fff782a06925` | 2,781, 1,491, 117 | `f81b1627900a` |
| `steps-washroom-wexcombe`, 221 | 2,824 | 1,442 | 119 | 223 | 130 | `0d1d4115c4b4` | `7ca396599f86` | 2,785, 1,489, 116 | `1a876acf30e2` |
| `steps-washroom-aldergrove`, 222 | 2,834 | 1,444 | 118 | 225 | 129 | `100135cf7c56` | `385dddfab51e` | 2,795, 1,491, 115 | `895f5a0fb489` |
| `steps-washroom-pryce`, 223 | 2,849 | 1,444 | 118 | 225 | 129 | `e03fd8fa918a` | `b3eaaeccfbe6` | 2,810, 1,491, 115 | `7871d07a3da4` |
| `steps-washroom-brennock`, 224 | 2,862 | 1,448 | 118 | 226 | 129 | `14395a8d0d15` | `38d2d7a2948d` | 2,823, 1,495, 115 | `0d69479e8f37` |
| `steps-washroom-wexcombe-lamps`, 225 | 2,862 | 1,448 | 118 | 228 | 129 | `5928da87b93e` | `84b46b30290b` | 2,823, 1,495, 115 | `a8dccc98a1c0` |
| `steps-inside-pryce-ravelstone`, 211 | 2,862 | 1,446 | 118 | 228 | 129 | `b8500a149b57` | `9d1351a10933` | 2,823, 1,493, 115 | `038138e9d83c` |
| `steps-inside-gym`, 212 | 2,862 | 1,448 | 118 | 228 | 129 | `56924522f049` | `a394cddbe483` | 2,823, 1,495, 115 | `703923676d3b` |
| `steps-inside-brennock`, 213 | 2,862 | 1,448 | 118 | 228 | 129 | `b73fcafd87b5` | `35d6b1948cff` | 2,823, 1,495, 115 | `87a2cf6ddb0b` |
| `steps-inside-wexcombe`, 214 | 2,864 | 1,448 | 118 | 229 | 129 | `cbd437830fde` | `a334c88dc3f3` | 2,825, 1,495, 115 | `ab1dedcf68ba` |
| `steps-inside-lantern-hall`, 215 | 2,866 | 1,448 | 118 | 229 | 129 | `cf0a5ff33d6d` | `e7608019644e` | 2,827, 1,495, 115 | `67d918a7c289` |
| `steps-inside-wexcombe-arch`, 216 | 2,866 | 1,448 | 118 | 229 | 129 | `86e64e1d3f68` | `9eca084db8f7` | 2,827, 1,495, 115 | `dc6089c59f5d` |
| `steps-inside-gym-office`, 217 | 2,866 | 1,448 | 118 | 229 | 129 | `cd008bce22f3` | `f83187ed5eb3` | 2,827, 1,495, 115 | `06b91e04d43e` |

"With the starts let down" is the same with `STARTS=yes` in the campus session's script: three starts and a health pack that hang in the air today
([the gym's page](GYM-LANDING.md#two-small-lists-beside-it)).

- **The limit on kinds is no trouble.** The gym's landing leaves 120 of 120. Mine need none; the washrooms give two back.
- **Any order.** I put my lists before and after the other halls' six (Brennock, Aldergrove, Wexcombe, Lantern Hall, the clock tower's door, the timber) and before and after
  Architecture's fourteen outdoor lists as they stand in 8a32fcb6: each time the same things on the map, only listed in another order, so the number is another one.
- **Room is left with all their outdoor places on as well:** 2,911 blocks, 1,450 props, 118 kinds, 229 lights, an estimate of 132 draws.
- Has something before them changed, `scripts/indoor-table.sh <checkout> <folder>` prints this table for the map in that checkout, in one to two minutes.

**Checked there the same way** (the capacity session's `check.sh`, 901f4b5b), all twelve lists together against the map without them: **nothing failed.**

| | Before | After |
|---|---|---|
| Three bodies, both ways, walking and running, between the 78 places of the washrooms and these lists | | all 476 arrive, for each body |
| Room overhead on those ways | | 2.15 m at the least, at Lantern Hall's north door |
| Bodies let loose for 20 s, 144 of each size, 41 runs in all the halls these lists touch and the gym | | none caught, none shut in |
| Gaps in Harlan Pryce that could hold a body fast, with the shower mend that lands along with it | | none these lists make |
| Bots | 1,888 ways, 342.8 km | the same ways, 342.7 km; none more than 3.3 m longer; no trap, no floor newly out of reach |
| Double partitions, pieces of the two old packs, map check | 93 of 93 asked for, 26, OK | the same |
| Flicker audit for this map | | passes |
| Once more, without the walks and the loose bodies, on the finished map with the gym's paint and the starts let down, `f83187ed5eb3` | | nothing failed, the bots' ways as above |
| Every test file that reads the campus map, 54 of them, on that finished map | | 932 tests pass, 7 skip themselves, none fails |

**It looks the same there.** I took the washrooms' and these lists' places again on that map, 51 on High and 41 on Low, and looked at every one, beside its picture from the common
copy where there was one. What differs comes from other lists:

- Above Lantern Hall's north door a strip of roof shows its tiles from below, as today. The hall's own list boards it up.
- The clock tower's foot has no door frame yet, and Brennock's classrooms are still the old ones; the sage corridor looks right beside them.
- The walk to the gym's front door is Architecture's and comes with its lists.
- Better than on the copy: the wood has its fine grain, which is on main since.

## What came out differently from the plan

- **The arcade's door had a drop of 41 cm before it.** The open oak pair hid it. The ground under that floor lay 3 cm below it, and the game presses
  ground that close to a floor half a metre down; the lawn sloped into that hole. Without the pair no bot used the door any more. The ground lies 7 cm
  below now, the sill is 6 cm high, and bots go straight through: 4.1 m where it was 5.8.
- **The walk through the arch needed the ground first.** A walk takes the average height of 6 m to either side and presses it on past its own end; so
  my trial had lifted the street by 31 cm. Two steps under it, out of sight, keep it 1 to 7 cm below the paving at both mouths. The street changes by
  less than 3 cm, but for a strip on its edge (up to 11 cm, where the brick meets it).
- **It fits today's street too.** On the live map, on the copy without Architecture's lists and on the copy with them the heights change by the
  same amounts.
- **The lamp post before the arch stands west of the walk.** East of it, my first place, it closed the bots' way along the wall: 2 m longer in that
  direction.
- **The crest lies upright for whoever comes in,** as in Harlan Pryce's middle.

**The boards change how steps sound, not what stops a shot.** On the second floor of Harlan Pryce and Ravelstone steps sound like wood now, not like
stone. For shots the floor stays what it was: 4,000 rounds fired through it from above and below met the same things on both maps.

![Low, before and after: ten of the same places](pictures/25-indoors-low.jpg)

## Lantern Hall's north door, 15 cm higher

**At least 2.15 m overhead there now, for every body; it was 2.00 m.** Three steps in list 215: the annex's lintel is hidden, a block of the same
plaster stands 15 cm higher, and its inner side has the wall's colour. No block, prop or piece more. The hall's stone now shows evenly all round the
doorway, as it did at its sides.

**It doesn't make the way easier, and I had written something wrong here:** that the largest body has to duck. It doesn't. The steps begin right
behind the lintel, and on the middle one a body of 2.12 m reckons as too tall by 12 cm; but its head is round and slips past the edge. In a match all 40 walks of
each body arrived before too, and straight through, up and down, walking and running on seven lanes, it takes the same time to a hundredth of a second.
What you get is a clean check and a better doorway.

If the owner of `setpiece.gable_annex` changes that piece anyway: the same is its part 6 with `y` 2.55 for 2.4 and a height of 1.25 for 1.4. Then
these three steps can go.

![Lantern Hall's north door before and after, High and Low](pictures/29-lantern-door.jpg)

## The gym's office

The largest body got into the 80 cm between the desk and the round tower and came out only by jumping crouched, on the state before too. Now the
desk's front stands against the tower, the bookcase 1.4 m further along its wall. None of 144 bodies of each size is caught. All three walk to the desk
and the window and back, and not one of the bots' ways changes. The same could be three numbers in `setpiece.gym_front` (parts 114 to 116) when that piece
is next changed.

![The gym's office, before and after](pictures/26-gym-office.jpg)

The sheet is High. On Low I looked at the same two places: the desk stands against the stone, everything on the floor.

## Checked

With the capacity session's `check.sh` (8f86b310) on the common copy with all seventeen lists: **nothing failed.**

| | Before | After |
|---|---|---|
| Solid blocks, props, kinds, lights | 2,888, 1,498, 116, 230 | 2,892, 1,498, 116, 231 |
| Its estimate of draws | 130 | 130 |
| Three bodies, both ways, walking and running, between 80 pairs of places at the changes | | all 320 arrive, for each body |
| Room overhead on those ways | 2.00 m at the least | 2.15 m |
| Bodies let loose for 20 s, 144 of each size | the largest caught twice, in the gym's office | none caught, none shut in |
| Bots | 1,888 ways, 342.4 km | the same ways, 342.4 km; no trap, no floor newly out of reach |
| Double partitions, pieces of the two old packs, map check | 93 of 93 asked for, 26, OK | the same |

52 of the bots' ways change by more than 0.3 m, 22 m more in all. The eight that get 4 to 13 m longer take another route across the campus
for most of their length; none goes round something new. (`check.sh` gives the lists its own seeds, so its copy has the number 811d32efced8.)

**Loose bodies:** in the last run in the gym and in Lantern Hall; on the other five floors in the run before it, without the office and the higher door.

One thing `check.sh` counts as arrived: in Wexcombe's mess hall the largest body has to duck where it passes close to a pillar. The arcade's
arches begin 1.90 m above that floor (`kit.wall.arcade` in `setpiece.refectory_bay`). The same on today's map, and not in my ground.

## Draws at the changes

**Next to nothing: 247.0 draws before, 247.4 after, on average over 39 places** on Low at a phone's size (844 × 390), two to seven places for each
change. The most is 4 more, for whoever comes into Brennock's entry and sees the crest and the board. The tool itself is that far out: one place
measured in two runs gave 349 and 346, and the first place of a run reads high both times (the 453). No new material: the floorboards and the tiles
are on this map already, and the sage is its white plaster with a tint. Triangles stay at 0.99 million on average.

| Change | Draws before → after, place by place |
|---|---|
| 211, floorboards | corridor, Harlan Pryce 453, the same; corridor, Ravelstone 146, the same; the middle 137, the same; a cadet room 143, the same |
| 211, the arcade | inside 94, the same; at the sill 480, the same; from the lawn 427, the same |
| 212, the gym's entry | coming in 181, the same; the case 211, the same; the board 265, the same; looking out 406, the same |
| 213, Brennock | corridor, east 224, the same; corridor, west 349, the same; entry, looking out 273 → 272; entry, coming in 150 → 154; a classroom behind the sage wall 303 → 302 |
| 214, the kitchen | the window 142, the same; from the cold room 166 → 168; the stoves 216 → 217; from the mess hall 217, the same |
| 214, the clock tower's foot | to the stair 155 → 156; from the stair 294, the same |
| 214, the room over the arch | looking east 294 → 297; looking west 253, the same |
| 215, Lantern Hall | the beams 193, the same; under them 166 → 167; the threshold 204, the same; from the north door 207, the same |
| 216, Wexcombe's arch | from the green 170 → 171; in the arch 157 → 158; its north mouth 201 → 202; its south mouth 314, the same; the corner 343 → 342; at the kerb 399 → 401; from the street 356, the same |
| from outside | the gym's front 195, the same; Brennock 178, the same; the arch from the green 176, the same; the arch from the street 396, the same |

Counted before the office and the higher door came in. Both use what stands there already, and the estimate stays 130.

These are the draws the game really makes, counted with the capacity session's `draws.sh`; the 130 of 136 further up is an estimate of another
kind and stays the same. The places are in `scripts/inside-draw-views.json`.

## What I don't like in the pictures, and left

- **Four of Brennock's classrooms get a sage wall too.** The corridor's wall is a block, and a block has one colour for all its sides. In the
  shade it looks dark green on High and light on Low. A thin white block on the rooms' side would hide it: three for each classroom.
- **The portraits on the two honours boards are nearly black** from three metres. That is the prop, the same as in Harlan Pryce.
- **The kitchen's window side is bare.** Its two shelves stand on the west wall now. Three more cupboards would settle it, three props that aren't
  there.
- **The window seats are long plain boxes.** The boards on their fronts stand upright, because a block's grain can't be turned.
- **A dark plank edge** shows beside the walk at both mouths of the arch, as today.
- On Low the white steps at Lantern Hall's north door melt into one surface, as today.
- Wood grain differs in size between two pictures of the same thing. That is GRAIN-SCALE, not these lists.

## For whoever joins this

- Order: any. Seeds 211 to 217. `steps-inside-gym.json` needs two free props if it goes on before
  `steps-inside-pryce-ravelstone.json`.
- **Tried on the campus session's newest drafts too** (6a9ccede, with the thicker partitions in Wexcombe's old showers): the common copy built
  with them takes my five washroom lists and all seven of these without a refusal.
- **Its moved shower partition suits the washrooms** (`patches/stall-gaps.patch`). With it all three bodies walk into every open stall and out, no
  toilet shows from any of 5,687 places in the corridors, and in eight runs with 144 bodies each in Harlan Pryce and Wexcombe nobody is caught.
  The narrow gaps beside the showers are gone.
- **For the campus session:** `narrow.mts` still names one gap for the largest body in Harlan Pryce, 94 cm at (−112.22, 0, −67.40), beside the
  room wall that is part 20 of `setpiece.barracks_centre`. It is there without my lists too, and nobody was caught in it.
- The paint for Brennock's two upper corridors is ready as a draft, 24 steps, in `walk-inside-drafts`.

## Not proven

- How it plays for people. Bodies and bots walked; no match was run with these lists.
- What the new floors and tiles cost on a real graphics card. Draws are counted; the pictures come from this container's software renderer.
- I haven't opened the lists in MapMaker by hand.
