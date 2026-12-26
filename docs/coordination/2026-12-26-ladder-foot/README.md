# LADDER-FOOT-HIGH: how far under its foot a ladder should take a person

Core-feel session, 26 December 2026. Measured on main 3a606c4e2; the trial ran in a throwaway copy. No product code is changed.

**Proposal: 0.75 m instead of 0.2 m, with one more rule: under its foot a ladder takes only a person who walks into it facing it, in the air too.** For MapMaker's warning that means: warn when the ground in front of a ladder lies more than 0.75 m under its foot.

## The count

157 ladders on 31 maps: every public map with a ladder, and the three replacement maps.

| foot over the ground in front | ladders |
|---|---|
| up to 0.2 m | 149 |
| 0.2 to 0.7 m | 2, both on the new `jungle_steps` |
| over water | 6, all on `iron_tide` |

No ladder on a public map hangs over lower ground, so none hangs high on purpose. **The longer reach changes nothing on a public map today.** It is for maps people make from here on.

## The trial

30 standing places in front of the two ladders on `jungle_steps`, standard body.

| reach under the foot | walking in climbs | walking past gets lifted, longer reach alone | walking past, with the facing rule |
|---|---|---|---|
| 0.2 m (today) | 0 of 30 | 0 of 60 | 0 of 60 |
| 0.35 m | 12 | 6, by up to 1.3 m | 0 |
| 0.5 m | 18 | 6 | 0 |
| 0.6 m | 24 | 6 | 0 |
| 0.7 to 1 m | 30 | 6 | 0 |

- **Small and large bodies** at 0.75 m with the facing rule: 30 of 30 climb, nobody walking past is lifted.
- **Why the facing rule:** walking past on uneven ground a body is in the air for moments, and in the air a ladder takes it whichever way it looks. The longer reach alone would bring back an old fault, being lifted while walking past.
- **Jumping past or at the ladder** gives the same counts and heights as today with the facing rule.
- **Climbing down** ends on the ground without the small drop of today.
- **Why 0.75 and not more:** 0.70 m is the largest gap found on ground, and more brings nothing there.

## Swimmers

On `iron_tide`'s six ladders a swimmer who only goes forward passes under the ladder in all sizes: the feet hang about 1.3 m under its foot. Holding jump, which swims up, gets one out in about 2 seconds on all six in all sizes. A reach of 0.8 or 1.2 m did not change going forward at the one ladder I tried. So the proposal does nothing for swimmers, and needn't.

## The bots (lane A's)

A bot's way up starts at the ladder's foot height, 0.7 m in front (`ladderLinks`). Where the ground lies well below, that point hangs in the air. Whether bots should use such ladders is lane A's to say; I changed and tried nothing there.

## If it is built

Two lines in `packages/shared/src/sim/movement.ts` (`ladderAt` and the facing check in `stepMovement`), tests for walking in, walking past and climbing down, and the movement tests again. It is part of the shared mover, so server and players' pages change together.

## Also seen: the reach outward

A ladder takes feet up to 0.75 m from its face, whatever the body's size. A large body (1.18) held off by a kerb 0.3 m in front of the rungs stands 0.79 m out and can't get on. Found once, on `vinefall_sanctum`, where moving the ladder is the simple cure. I propose no change to the game for it.
