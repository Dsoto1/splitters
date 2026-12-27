# The academy's sounds with one, two and four players

27 December 2026, lane B's lead, on `wip/academy-sounds-20261227` 7ef1f0508 (in `wip/next11-20261227`). Asked for by the owner (GPT's list, 14:56 and 19:57 UTC). **Counted, not listened to:** a person on speakers still has to.

The real map as the game loads it, the players walking between its starts for ten minutes, once in peace and once with a shot every 3 s (`count.test.ts.txt`: goes into `packages/client/test/` to run).

| Players | Bird calls, in peace | with shots | Clock | Flag loops at once | Time a frame |
|---|---|---|---|---|---|
| 1 | 72 | 0 | 3 chimes | 1 | 0.8 µs |
| 2 | 74 | 0 | 3 | 1 | 0.5 µs |
| 4 | 73 | 0 | 3 | 1 | 0.6 µs |

- **More players make nothing louder or more frequent.** A sound plays once, for the player nearest to it; never twice at the same moment. Birds keep 12 m from every player, and the clock is no louder than at 40 m for whoever is nearest, so lane A's table (docs/AUDIO.md, quieter than steps) holds for two and four.
- **In a fight the birds are silent** for everyone on the screen: a shot near any one of them is enough.
- **A full house** (40 sounds ringing, all steps, 3 to 42 m away): a bird or a bell takes the place of the farthest step, at 42 m, which nobody hears (steps carry 30 m); a bell farther off than all of them isn't played. No step in earshot goes.
- **The clock** is the one thing louder than a step 10 m away, four seconds every two and a half minutes, the same with one player as with four.

Its nine unit tests pass. Nothing to change before it lands. Left: someone listens, and the voices of the announcer beside the clock by ear.
