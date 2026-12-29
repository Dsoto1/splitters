# What is left in "effects"

Main 30d57c6aa (ended explosions used again, patches spread, debris and bodies kept in the physics; not yet far chunks and the cheaper search under a mark). St. Jasper's, 32v32 CTF, Chaos, High; the eye put into the thick of the fight every four seconds; software browser with the draw calls left out and the match running in the same page, so only 15 to 19 pictures a second. Two runs of 60 s (`a / b`), 21 / 18 effects playing, 10 / 7 of them lasting. The owner's recording had 15 and 4 and 2.0 ms; here it is 7.3 / 5.8. **Read the order and the shares, not the milliseconds.**

## By part, the dearest first

| part | ms a picture | what makes it |
| --- | --- | --- |
| the packs' effects (`godotVfx.ts` `update`) | 2.3 / 1.6 | the particles themselves about a third; **settings for materials nobody sees a quarter (below)**; three buffers filled for each part of an effect another quarter |
| marks laid: blood, scorch, oil | 1.6 / 1.2 | the search under them, a third less in the next round (docs/perf/2026-12-29-under-a-mark); how many there are follows the fight, not the pictures, so at the owner's pace about half of this |
| fires on the ground (`patchFire.ts` `update`) | 1.3 / 1.2 | **the glow's picture painted by the processor: more than half**; drifting smoke a sixth |
| what waits for its picture (shots, hits, blasts as they begin) | 0.8 / 0.7 | many small ones; follows the fight too |
| rays for marks, blood, blasts | 0.6 / 0.6 | 73 / 99 a picture |
| going through the marks lying there | 0.3 / 0.3 | |
| oil, goo and fire areas | 0.15 / 0.14 | |
| impacts, lasting effects' places, lights, blood drops, the start of a burst | 0.5 / 0.4 | none over 0.13 |

Debris and ragdolls count apart: 2.2 / 1.5 of physics here, before far chunks.

## The two that stand out

1. **Settings for 703 materials, 46 in use.** In every picture each effect material ever made gets its time and the eye's place (and Babylon looks each name up in a list), whether an effect with it plays or not. The loading screen makes them all once so that nothing hitches later. About 0.55 of the 2.3 ms, and nearly all of it for nothing.
2. **The glow of burning patches.** Each patch has a picture of 48 by 48 points for its embers, worked out by the processor and sent to the card: in every picture while it catches (its first second or so) and while it dies down, eight times a second between. 11 patches burned at a time here. 0.70 of the 1.25 ms.

## What I would change, each with its own switch

1. **Settings only for materials that play**, and for a new effect's as it begins. Nothing seen changes; a test compares what the shaders are given for everything that is drawn. About 0.5 ms here, a tenth of all effects. First, because it is small and safe.
2. **The glow at most every third picture of a patch**, the patches taking turns; the last state always painted. 0.3 to 0.4 ms here. It is seen, if one looks for it: pictures and the flicker check first.
3. **Only the particles that live are sent to the card**, not the whole buffer, and none for an effect whose parts are all out. At most 0.2 ms here (estimated from the time in those calls); it also takes work off the card's queue, where long waits show up as "effects".
4. The rest is many small ones. After 1 to 3 and the next round I would measure again before looking for more.

All gains are estimates from the profile, not tried.

## Since then (09:50 UTC 12-29)

- **1 is built:** `wip/fx-live` on 8bd7df5b05 (`?perfoff=fxlive`). Measured directly rather than from the profile: handing all 551 materials their settings takes 0.2 ms when nothing else runs, the 30 in use next to nothing; in the fight's profile it was about 0.55. So the gain is 0.2 to 0.5 ms, not a sure 0.5 (software).
- **2 is being built another way, after the lead's question:** the picture needs no painting again at all. Each patch keeps one picture of what it is made of, and the card works out from four numbers where the glow has got to (`wip/fire-glow`, `emberGlow.ts`, `?perfoff=embershader`). The formula gives what the painted one gives at every point (unit test, within 7 of 255, which is the rounding of the stored numbers). Pictures, cost and the flicker check come next.
