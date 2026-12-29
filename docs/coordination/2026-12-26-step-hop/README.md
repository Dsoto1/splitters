# STEP-HOP: why a body leaning on a wall beside a low step hops

Core-feel session, 26 December 2026. Measured on main 763c8949c; the cures were tried in a throwaway copy. No product code is changed.

**My advice: don't build this cure.** The fault is rare, and the best cure I found takes away half of it while costing more walks than it helps.

## The cause

A slot about one body wide between a wall and a low block, up to 0.4 m high. The round foot of the body doesn't reach the floor; it hangs between the block's edge and the wall. Pushed at the wall, the step-up helper (Rapier's autostep, `physics.ts:330`) sometimes takes the block's edge for a step: it lifts the body by up to 0.2 m, there is nothing to stand on up there, the body falls back into the slot in about five ticks, and it begins again.

- **Smallest case:** a floor, a wall and one block. Standard body, slot 0.82 m, block 0.4 m high, pushed about 0.7° off square: 16 hops in 3 seconds.
- **Without the helper there is no hop:** 0 of 1,350 pushes in such slots at ten angles from 0.1° to 8°. With it, 19 of 1,350. At 10° to 75° aside, 2 of 420.
- It is no slope matter and has nothing to do with the wedge fix.

## What a player notices

The picture jumps, because the camera's step easing only covers rises that end standing. While in the air, more than half of the time in such a hop, shots spread as in a jump. Moving a hand's width away ends it.

## How often

From 400 places a map where that many were found, half of them beside a step, forward held for 2 seconds in 8 directions, three body sizes in turn: 272,496 walks on 88 of the 90 maps (two have no floor my search found).

| | today | with the cure |
|---|---|---|
| walks that hop three times or more | 99 (1 in 2,750), on 32 maps | 51, on 24 maps |
| walks that get more than 0.3 m less far than today | | 85 |
| walks that get more than 0.3 m farther | | 6 |
| walks exactly the same | | 271,950 |

Most hops: `vinefall_sanctum` 19, `apex_ring` 15, `step_temple` 8, `ravenscroft_hall` 6. (The 2 to 3 in 1,000 I gave before were of pushes that end at a wall, on three maps; this table counts all walks.)

## The cures tried

1. **Refuse any step up that ends on nothing.** Of three maps' hops nearly all go, but honest steps onto an edge go through such a moment too: one walk went 1.8 m instead of 9.2.
2. **Refuse it only if it made no way.** Cures almost nothing: along a wall the body always makes a little way.
3. **Refuse it if from up there the body gets no farther than from the floor** (the table above; about 20 lines in `moveCharacterNow`, up to four more controller moves in a tick where it applies). The best of them, and still half a cure. The walks it costs are bodies that catch an edge or not by a hair.

## What else could be done

- **On the map**, where one such place matters: make the gap between a wall and a low block clearly wider than a body (1 m or more), or close it.
- **For the aim only**, if anybody ever complains: count a fall of a few ticks without a jump as standing. That touches stairs and ledges everywhere and wants its own look; I don't propose it now.

## Also seen

In the same slots a body pushed 10° or more aside sometimes stands still instead of sliding along the wall: 1 to 9 of 70 slots, depending on the angle, with and without the helper. The same narrow places, so the same map advice.
