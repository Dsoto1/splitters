# Six lists for the halls, indoors

25 December 2026, Athletics session, for lane B's lead. What you chose from [the walk](WALK-INSIDE.md), one step list per building.
**Built on a copy only; nothing is on the map, and no piece is changed.**

"Before" on this page is the common copy (1ee9ff6f, content b39e97c6f9f0) with my five washroom lists and Architecture's lists 201 to 205 as they
stood in 407692bb. "After" is the same with the six lists below, content c79415884f1e.

| List, seed | What it does | Blocks | Props | Lights |
|---|---|---|---|---|
| `steps-inside-pryce-ravelstone.json`, 11 steps, 211 | **Harlan Pryce and Ravelstone:** floorboards on the second floor, corridor and cadet rooms. In the arcade of the low west wing one door instead of two, and the lawn up to its sill | 0 | −2 | 0 |
| `steps-inside-gym.json`, 3, 212 | **The gym's entry hall:** a trophy case and an honours board | 0 | +2 | 0 |
| `steps-inside-brennock.json`, 23, 213 | **Brennock:** the ground corridor's street side in the hall's sage (`#cde0c1`, the campus session's). The crest and an honours board in the entry for the two single chairs. Four strings of pennants from classrooms | 0 | 0 | 0 |
| `steps-inside-wexcombe.json`, 12, 214 | **Wexcombe:** white tiles for the kitchen, a lamp at the clock tower's foot, two window seats over the arch | +2 | 0 | +1 |
| `steps-inside-lantern-hall.json`, 2, 215 | **Lantern Hall:** a cross beam under the ends of the three ceiling beams, a board over the strip of lawn inside the north door | +2 | 0 | 0 |
| `steps-inside-wexcombe-arch.json`, 8, 216 | **Wexcombe's arch:** the brick walk goes on through it to the street | 0 | 0 | 0 |
| **Together** | 2,892 blocks, 1,498 props, 116 kinds, 231 lights | **+4** | **0** | **+1** |

**Each can go on alone, with its hall, in any order.** I tried each on the stage of its own building as well as all six in a row. One thing to
know: the gym's two props are the two the first list gives back. If the gym goes on first, it costs two props until then.

![High, before and after: Harlan Pryce, the arcade, the gym, Lantern Hall](pictures/23-indoors-high-1.jpg)

![High, before and after: Brennock, Wexcombe, the arch](pictures/24-indoors-high-2.jpg)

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

## Checked

With the capacity session's `check.sh` (8f86b310) on the common copy with all sixteen lists, against the state without my six:

| | Before | After |
|---|---|---|
| Solid blocks, props, kinds, lights | 2,888, 1,498, 116, 230 | 2,892, 1,498, 116, 231 |
| Its estimate of draws | 130 | 130 |
| Three bodies, both ways, walking and running, between 80 pairs of places at the changes | | all 320 arrive, for each body; least room overhead 2.25 m |
| Bodies let loose for 20 s, 144 of each size, on seven floors of the changed buildings | | none shut in; the largest caught twice, in the gym's office, as before |
| Bots | 1,888 ways, 342.4 km | the same ways, 342.4 km; no trap, no floor newly out of reach |
| Double partitions, pieces of the two old packs, map check | 93 of 93 asked for, 26, OK | the same |

52 of the bots' ways change by more than 0.3 m, 22 m more in all. The eight that get 4 to 13 m longer take another route across the campus
for most of their length; none goes round something new. (`check.sh` gives the lists its own seeds, so its copy has the number
22074352cb4d. The crest lay the other way round in that run; it has no collision.)

**It says "failed" twice, and both are older than these lists:**

1. **The largest body and the desk in the gym's office.** It gets into the 80 cm between the desk and the round tower and comes out only by
   jumping crouched. The state before does the same at the same two spots. This one I can mend: next section.
2. **Lantern Hall's north door is 2.00 m high over its steps.** The largest body stands 2.12 m and has to duck. The same on today's map.

A third, which `check.sh` counts as arrived: in Wexcombe's mess hall the largest body has to duck where it passes close to a pillar. The arcade's
arches begin 1.90 m above that floor (`kit.wall.arcade` in `setpiece.refectory_bay`). The same on today's map, and not in my ground.

## One list more, my proposal: the gym's office

`steps-inside-gym-office.json`, 5 steps, seed 217, **costs nothing**. The desk's front stands against the tower, the bookcase 1.4 m
further along its wall. With it none of 144 bodies of each size is caught. All three walk to the desk and the window and back, and not one of
the bots' ways changes. It is in no number above. The same could be three numbers in `setpiece.gym_front` (parts 114 to 116) when that
piece is next changed; I'd take the list, because it needs nobody else.

![The gym's office, before and after](pictures/26-gym-office.jpg)

## Draws at the changes

Being measured at 39 places, before and after; the table follows.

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

- Order: any. Seeds 211 to 216 (217 for the office). `steps-inside-gym.json` needs two free props if it goes on before
  `steps-inside-pryce-ravelstone.json`.
- **Tried on the campus session's newest drafts too** (6a9ccede, with the thicker partitions in Wexcombe's old showers): the common copy built
  with them takes my five washroom lists and all seven of these without a refusal. With that session's moved shower partition
  (`patches/stall-gaps.patch`) the washrooms fit as well: being checked with bodies let loose.
- The paint for Brennock's two upper corridors is ready as a draft, 24 steps, in `walk-inside-drafts`.

## Not proven

- How it plays for people. Bodies and bots walked; no match was run with these lists.
- What the new floors and tiles cost on a real graphics card. Draws are counted; the pictures come from this container's software renderer.
- I haven't opened the lists in MapMaker by hand.
