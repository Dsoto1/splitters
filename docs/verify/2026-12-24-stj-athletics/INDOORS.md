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
