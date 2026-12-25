# Seven lists for the halls, indoors

25 December 2026, Athletics session, for lane B's lead. What you chose from [the walk](WALK-INSIDE.md), one step list per building, with
the gym's office and Lantern Hall's north door, which you added at 04:44 UTC. **Built on a copy only; nothing is on the map, and no piece is changed.**

"Before" on this page is the common copy (1ee9ff6f, content b39e97c6f9f0) with my five washroom lists and Architecture's lists 201 to 205 as they
stood in 407692bb. "After" is the same with the seven lists below, content bf24d53ac539.

| List, seed | What it does | Blocks | Props | Lights |
|---|---|---|---|---|
| `steps-inside-pryce-ravelstone.json`, 11 steps, 211 | **Harlan Pryce and Ravelstone:** floorboards on the second floor, corridor and cadet rooms. In the arcade of the low west wing one door instead of two, and the lawn up to its sill | 0 | −2 | 0 |
| `steps-inside-gym.json`, 8, 212 | **The gym's entry hall:** a trophy case and an honours board. **The girls' lockers:** the last bare step up to the pool has the stair's terrazzo, and it and the next one their red edges ([picture](pictures/36-openings-high.jpg), last row) | +3 | +2 | 0 |
| `steps-inside-brennock.json`, 23, 213 | **Brennock:** the ground corridor's street side in the hall's sage (`#cde0c1`, the campus session's). The crest and an honours board in the entry for the two single chairs. Four strings of pennants from classrooms | 0 | 0 | 0 |
| `steps-inside-wexcombe.json`, 12, 214 | **Wexcombe:** white tiles for the kitchen, a lamp at the clock tower's foot, two window seats over the arch | +2 | 0 | +1 |
| `steps-inside-lantern-hall.json`, 5, 215 | **Lantern Hall:** a cross beam under the ends of the three ceiling beams, a board over the strip of lawn inside the north door, and that doorway 15 cm higher | +2 | 0 | 0 |
| `steps-inside-wexcombe-arch.json`, 8, 216 | **Wexcombe's arch:** the brick walk goes on through it to the street | 0 | 0 | 0 |
| `steps-inside-gym-office.json`, 5, 217 | **The gym's office:** the desk's front against the tower, the bookcase 1.4 m further along its wall | 0 | 0 | 0 |
| **Together** | 2,895 blocks, 1,498 props, 116 kinds, 231 lights | **+7** | **0** | **+1** |

List 212 grew by five steps and three blocks on 25 December, 10:20 UTC, for the step in the lockers. The copy's content number and the checks on it, further down, are from before that; the landing's numbers
and its check are new.

**Each can go on alone, with its hall, in any order.** I tried each alone on the plain common copy as well as all in a row. One thing to
know: the gym's two props are the two the first list gives back. If the gym goes on first, it costs two props until then.

![High, before and after: Harlan Pryce, the arcade, the gym, Lantern Hall](pictures/23-indoors-high-1.jpg)

![High, before and after: Brennock, Wexcombe, the arch](pictures/24-indoors-high-2.jpg)

## How they land

**One landing for all thirteen lists,** any time after the gym's, once the owner has said yes to them; as you decided on 25 December, 08:42 UTC, after the outdoor places.
In a checkout of main with those landings on it:

```
OWNER_YES="<where and when the owner said it>" bash …/scripts/landing-indoors.sh <checkout>
```

It takes a minute to a minute and a half. It writes the map, the two records every map step rewrites, the lists under the next step numbers with the owner's yes in each, and two lines
for the changelog. It commits nothing. No piece and no test has to come along. Without the owner's yes it stops; `OWNER_YES=rehearsal` tries it.

**It needs no table of maps any more** (your message of 25 December, 10:36 UTC). What the lists change has a number of its own, and that is what the script goes by:

| What | Its own number | Worked out on |
|---|---|---|
| the thirteen lists | `735fb010ca83` | fourteen maps. Ten on today's main: the gym with and without the flag, the starts let down, DeVarne's rooms, the campus session's five halls, Architecture's six and seven outdoor lists, each with and without the halls, and their walks and `places` alone. Four on tomorrow's main (below) |
| the step for Lantern Hall's porch | `20b562d8a53b` | the five of them that have `places` |

- **The number holds what they change part by part, and on what:** each part hidden, painted or moved, each new thing. What else has happened to the same building doesn't count. The halls' landings change
  six of the classrooms and the annex that my lists touch too, and it is still the same number. So the campus session's `mends`, or whatever else comes before, needs nothing new here.
- **It stays the same on tomorrow's main:** lane A's two waiting branches (`wip/path-junctions`, 4a4f99f53, and `wip/fixes-20261225-mapmaker`, 14ff66896), the campus session's third set of pieces, and every landing in
  their order. MapMaker builds a few things a hair differently there, so four of the campus session's landings have a second right number. Nothing in my lists depends on it.
- **With another number it stops,** writes nothing and leaves the map to look at. Then something the lists touch has changed, and somebody has to look; `ANYWAY=1` goes on.
- **It ends with the counts against the map's limits** and stops over one, since the map before can be any.
- **Lantern Hall's porch in stone:** is the Architecture session's `places` on the map before, their one step for my higher lintel (`steps-places-lantern-door.json`, seed 210) goes along as the fourteenth list.
  If `places` comes later, their own script sees to it.

**Rehearsed on 25 December, 11:26 to 11:45 UTC,** in throwaway checkouts:

| On | What it did |
|---|---|
| The gym's map, `109cb06a6b35` | The lists' number is right. The map after is `810557a59d93`: 2,869 blocks, 1,448 props, 118 kinds, 229 lights, an estimate of 129 draws |
| All seven outdoor lists and the five halls | The lists' number is right, the step for the porch goes along and its number is right too: 2,900 blocks, **1,499 of 1,500 props,** 116 kinds, 231 lights, 129 draws |
| Tomorrow's main with the four sessions' landings and proposals, 49 lists before mine; two small ones of the campus session's are missing, the lowered starts and the look-outs | The same two numbers. 2,923 blocks, 1,499 props, 116 kinds, 231 lights, 129 draws; 84 seconds |
| One of Aldergrove's showers turned by 6 degrees first | Stops, nothing written |
| One of Brennock's classrooms 5 cm higher | Stops, nothing written |
| A map without the gym's landing | Stops at the first step, nothing written |
| Without the owner's yes | Stops at once |

The number counts a block or a prop whole, with its turn and its size, not only where it stands. The two stops for the shower and the classroom show that it does.

## On the chain that lands

The map as it will be: the first buildings, Harlan Pryce, then the gym and the pool with the flag and the two trees, `109cb06a6b35`. With my lists it is `810557a59d93`.
**All my lists, the five for the washrooms and then these seven, go on there without a refusal,** and each of their steps names the same part of the same piece as on the
common copy. That was worth a look: Brennock's classrooms have none of their new purposes there yet. The paint for [the gym's two thin lines](GYM-LANDING.md#two-small-lists-beside-it) goes on
with them, first of all, and in the same list the mend for [the grass in the gym's front hall](#grass-through-the-gyms-floor).

| List, seed | Blocks | Props | Kinds | Lights | Estimate |
|---|---|---|---|---|---|
| *the gym's landing* | 2,820 | 1,444 | 120 | 223 | 131 |
| `steps-gym-lines`, 137 | 2,820 | 1,444 | 120 | 223 | 131 |
| `steps-washroom-wexcombe`, 221 | 2,824 | 1,442 | 119 | 223 | 130 |
| `steps-washroom-aldergrove`, 222 | 2,834 | 1,444 | 118 | 225 | 129 |
| `steps-washroom-pryce`, 223 | 2,849 | 1,444 | 118 | 225 | 129 |
| `steps-washroom-brennock`, 224 | 2,862 | 1,448 | 118 | 226 | 129 |
| `steps-washroom-wexcombe-lamps`, 225 | 2,862 | 1,448 | 118 | 228 | 129 |
| `steps-inside-pryce-ravelstone`, 211 | 2,862 | 1,446 | 118 | 228 | 129 |
| `steps-inside-gym`, 212 | 2,865 | 1,448 | 118 | 228 | 129 |
| `steps-inside-brennock`, 213 | 2,865 | 1,448 | 118 | 228 | 129 |
| `steps-inside-wexcombe`, 214 | 2,867 | 1,448 | 118 | 229 | 129 |
| `steps-inside-lantern-hall`, 215 | 2,869 | 1,448 | 118 | 229 | 129 |
| `steps-inside-wexcombe-arch`, 216 | 2,869 | 1,448 | 118 | 229 | 129 |
| `steps-inside-gym-office`, 217 | 2,869 | 1,448 | 118 | 229 | 129 |

- **They add the same on every ground,** in any order with the halls' and the outdoor lists. After DeVarne's rooms it comes to 2,830 blocks, 1,495 props and 115 kinds. With all seven outdoor lists it is 2,914 blocks, 1,450 props, 118 kinds, 229 lights
  and 132 draws. With those and the five halls it is 2,900 blocks, 116 kinds, 231 lights, 129 draws and 1,499 props, one below the limit; the campus session counted the same.
- **The limit on kinds is no trouble.** The gym's landing leaves 120 of 120. Mine need none; the washrooms give two back.
- `scripts/indoor-table.sh <checkout> <folder>` prints this table for the map in that checkout, in one to two minutes.

**Checked there the same way** (the capacity session's `check.sh`, 901f4b5b), all thirteen lists together against the map without them, once more on 25 December, 10:58 UTC, after the showers and the step in the
lockers had changed: **nothing failed.** The one point of ground in the gym's front hall came after that. On the final map I repeated everything but the walks and the bodies let loose (11:32 UTC): nothing failed there either.

| | Before | After |
|---|---|---|
| Three bodies, both ways, walking and running, between the 78 places of the washrooms and these lists | | all 476 arrive, for each body |
| Every shower, by itself, in and out again | 7 of 18 for the largest body | all 18 for each body ([how](OPENINGS.md)) |
| Room overhead on those ways | | 2.15 m at the least, at Lantern Hall's north door |
| Bodies let loose for 20 s, 144 at a time, 44 runs in the halls these lists touch, the gym and the pool, with each size | | none caught, none shut in |
| Gaps that could hold a body fast | | none these lists make |
| Bots | 1,888 ways, 342.8 km | the same ways, 342.7 km; none more than 3.3 m longer; no trap, no floor newly out of reach |
| Double partitions, pieces of the two old packs, map check | 93 of 93 asked for, 26, OK | the same |
| Every test file that reads the campus map, 54 of them, in the rehearsal's checkout; the flicker audit is one of them | | green on `810557a59d93`, 11:45 UTC: 932 tests, and no face flickers against another. Seven of the files are parts of the all-maps test with no map in them here |

**And on the fullest map,** the third row of the rehearsals above, with my lists last (12:08 UTC): **nothing failed.** The same 476 walks arrive for each body, with 2.15 m overhead
at the least; 44 runs of loose bodies, none caught, none shut in; the bots' 1,888 ways come to 342.1 km instead of 342.3, none more than 1.4 m longer; no trap. Two gaps there could hold a body fast and aren't on today's
map. Both are in the east house in the hollow, not in these lists. Every test file that reads the campus map is green there too (955 tests, 12:21 UTC), and no face
flickers against another.

With the starts let down as well I ran it this morning, on the lists as they were then, without the walks: nothing failed either.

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

## Grass through the gym's floor

**In the gym's front hall, at the foot of the west wall (108.5, 19.2), a strip of lawn lay on the floor,** 1.3 m long and 35 cm wide, as soon as the walks are on the map. The campus session found it. It is
gone with one step more in `steps-gym-lines.json`: no block, no prop.

The ground's points stand 2.5 m apart. One is outside, where the lawn lies 5 cm over the floor then; the next, at (110, 20), is inside, right on the seam of two floor tiles, and there the game keeps the ground only 5 cm
under a floor, not 52. In between the lawn came through. That point lies 17 cm under the floor now. So the lawn is 3 cm under it at the wall and 8 cm half a metre further in, and outside it still covers the
floor slab's edge. I looked over the whole gym and pool for the same, with the outdoor lists and without: there was no other place.

![The strip of grass before and after, from the hall, near and from the lawn; High, and near on Low](pictures/38-gym-grass.jpg)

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
