# A character whose model file can't be fetched (CHARACTER-REFUSED), in a real page

Lane B's lead, 23 December 2026. Repair: `wip/fix-character-refused` 0dc1e764b, in the drawing round `wip/lane-b-next-6` 318b72a92.
Without it: a build of 1b3f454b5. With it: a build of a7b660bc0, the drawing round joined with the play round's check commit 8fe2a6491.
Software drawing, one page each, Low, 640 x 360, a small map with two bots. [refused.mjs](refused.mjs) refuses one model file for a while,
as a lost connection does; no report is ever sent.

![before and after](sheet.jpg)

| Whose file | | Without the repair | With it |
|---|---|---|---|
| Another player's | asked for | 24 times, all refused in 39 s, then never again | 26 times: 24 refused, 2 answered |
| | the line back after 40 s | still the capsule 71 s later (by the code: until the match ends) | the character stands there 12 s later |
| | page | an error nobody catches at 74.5 s, the window "Something went wrong" over the game | no error, no window |
| Your own look's body | asked for | 37 times, all refused, then never again | 48 times: 46 refused, 2 answered, the last 2 s after the line is back |
| | page | the same error at 52.2 s, the same window | no error, no window |
| Your own arms | asked for | 12 times, all refused in 30 s, then never again | 25 times: 24 refused, 1 answered |
| | the line back after 40 s of play | still a gun without hands 70 s later | the hands are there 17 s later |
| | page | the same error at 30.4 s, the same window | no error, no window |

![your own arms, before and after](arms.jpg)

- One request of the game is four of the engine's own, so the counts are high; the game's own tries are three (6.5 s), then 10, 30 and 60 s later.
- With an outage of 15 s the first tries were enough for the other player even without the repair.
- Your own arms are a file of their own; the Paladin wears the shared sleeves, `ranger_arms_m.glb` (`WHO=arms`, 15:37 to 15:41 UTC; the first
  attempt refused a file nobody asks for, `meshy_paladin_fparms.glb`, and said nothing). Till they come the gun floats in its place, with the repair too.
- Not played: a creature's file, and a character put together from several parts. Both are covered by unit tests only (`characterRefused.test.ts`).
