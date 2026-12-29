# MATCH-CAPSULES: the match's step with the players' capsules switched on

St. Jasper's, 32v32 CTF, 64 bots, Node, on 31962dcbe. Read-only: nothing in the match is changed. My machine is not the owner's: read the shares.

**In short:** it is a tie without a right answer. With the capsules on, the engine keeps its tree of shapes in another order, and where two shapes answer equally well it names the other one. The order can't be kept, and neither answer is the right one. It would save about half of the step, and with a second small change more. Both would change matches in the third digit after the point and then, as bots do, in everything after. So it needs the scorecard on both sides before it goes in.

## What differs

I wrote down every question the match asks the physics world, with its answer, today and with the capsules on, and looked for the first one answered differently. Five matches (seeds 5, 11, 23, 47, 61), 2,400 ticks each.

**First, only names.** The question behind what I reported as tick 895 (917 counted from the start of this run) is a round's ray to a wall (`match.ts` `raycastNormal`). It strikes where a wall and the floor slab above it end in one plane: wall x 44 to 44.5, y 0 to 4; slab x 44 to 60, y 3.5 to 4. Same distance to the last digit, same facing, another box named. I looked up six such pairs: always a wall and a slab like this. In these pairs both boxes have no material or thickness of their own, so the round does the same with either.

**Then, places.** Leaving names out, the first answer that really differs:

| seed | capsules on | what |
| --- | --- | --- |
| 5 | tick 1956 | a player's step along a corner: 0.09 mm apart |
| 11 | tick 1169 | the same: 0.08 mm apart |
| 23 | tick 591 | a buggy against something: the same two contact directions, listed in the other order |
| 47 | none in 2,400 | |
| 61 | tick 692 | the buggy again, the same |

The largest I saw in a single step is 18 mm (seed 11, second change below). The engine's walk takes the shapes it touches one after the other, so at a corner the order decides how it slides. I did not look up which two shapes each corner is.

**Why the order can't be kept.** The buggy's contacts could be sorted by us. The walk and the rays are answered inside the engine, in the order of its tree, and we have no say in that. Today's order is no more right than the other: it follows from what was moved when.

## What it would save

One run each, 1,800 ticks after a warm-up:

| | step, ms a tick | whole tick, ms |
| --- | --- | --- |
| today (two runs) | 0.86, 0.90 | 5.97, 6.54 |
| 1. capsules on | 0.49, 0.50 | 4.40, 4.47 |
| 1 and 2, and the vehicles' own stand-ins on | 0.41 | 3.98 |

**2. A vehicle standing still is set down again every tick.** `setBoxTransform` for a vehicle at rest writes the place it already has: about 1,900 to 2,000 times in 1,800 ticks. `physics.ts` doesn't notice, and the world is stepped for it. With the check, about half of the steps are not needed at all (1,823 to 936). By itself it parts from today's match in the same way (three seeds of five in 2,400 ticks; seeds 47 and 61 stayed the same).

What is left then is mostly a driven vehicle's body, switched on and off again each tick for its own step: 846 of the 936 steps come after one. I have not tried anything there.

The whole tick falls by more than the step does. I have not looked into why, and it is one run each, so count on the step's figures only.

## What I would do

1 and 2 together, one change of its own, `physics.ts` and `match.ts` 2005. Then the scorecard and the usual counts, before and after. They part from today's match in the same way, so one scorecard answers for both.
