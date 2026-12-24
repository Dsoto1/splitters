# Starts that look at a wall (START-FACES-WALL)

Counted by lane B's lead on 24 December 2026, main 01958a957, all 90 maps. Nothing is built.

**How:** from each start's own place, at eye height (1.6 m), straight along the way it faces, to the first solid thing: blocks,
props and what can be broken. For a start that ends nearer than 4 m the same was measured in 16 directions.

| | starts |
|---|---|
| all | 2,468 |
| something solid nearer than 2.5 m | 88 |
| nearer than 4 m | 237 |
| of these, 8 m or more free in another direction | 236 |

On Runway Nine, the first Story mission: 7 of 35 nearer than 4 m, two of them at about 2 m (the picture:
`docs/ancient-suns/2026-12-24-two-seats/in-play-and-at-the-start.jpg`). Most of a map's starts nearer than 2.5 m: Diamond Park 12
of 54, Pump Tower 6 of 28.

**Not looked at:** whether a start faces its wall on purpose, moving parts and doors, and players put beside a taken start in a
crowded base (GPT: they get that start's facing).

**The rule proposed** (GPT, 24 December, 08:24 UTC; with the owner): a fixed start with less than 3 m free ahead turns, as the match
is set up, to the direction nearest its own that has at least 8 m free; it stays as it is where there is none. Its place, how it is
chosen and starts set by a script, a squad or the editor stay as they are.

The script: `startwall.ts` here.
