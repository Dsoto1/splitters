# Bots standing at a secret bookcase that has shut (GLASS-BOT-STICK, 30 December 2026)

**Seen:** on a map draft with 12 more reinforced panes, bots stood at a shut sliding bookcase 25 to 39 times a match; without the panes they did not.

## Cause
A map's navmesh has 14 flags for openings (GR-B2). Every door that can shut takes one, then every board, breakable wall and pane. "Ground that has gone" gets the first flag
left over. With 14 openings none is left.

A bookcase built this way needs that flag: its first point is open, and a sill in the doorway slides with it. When it shuts, the sill is gone from the doorway, and routes keep
off it. Nothing else tells a route that the case is shut. With the flag lost, bots' routes went through the case and they walked up to it.

## Mend
`Scenario.places` (packages/shared/src/sim/scenario.ts): where the flags would run out and the 14th is a pane's, that pane gives its flag to gone ground. Nobody walks under a
pane, in a window or put down by hand, so its flag kept no route out of anything. It is a narrower form of rule 1 of
[the December study](../core-feel/2026-12-22-gr-b2-doors.md), which was not built because no map gained from it then.

Made-up map: 4 x 4 rooms, the case between two of them, a way round. 8 bots, 3 matches of 4 minutes. Stops of 1.5 s or longer within 3 m of the case:

| Panes | Before | After |
|---|---|---|
| 13 | 10 | 10 |
| 14 | 81 | 8 |
| 15 | 84 | 7 |
| 20 | 68 | 4 |

## Maps
- 13 openings or fewer (82 of 90 maps): nothing changes.
- Glasswork Office, Riot Junction, The Spillway, Whiteout Station, St. Jasper's: a flag moves, but they have no ground on the navmesh that goes. Team Deathmatch with bots, 3 minutes, 2 seeds each: the same in every position.
- The test map has 11 pieces of such ground, so its bots play differently. 16 bots, 4 matches of 3 minutes, before / after: stuck while pushing 81 / 79, stops of 1.5 s or longer 376 / 366, of 10 s or longer 2 / 1, none of 30 s.

## The limit that stays
A map with 14 or more doors, boards and breakable walls that can shut has no flag for gone ground (Ironhold Prison, Neon Galleria). A secret bookcase there would have the same
fault. That needs the larger change the study describes.

Tests: `navGone.test.ts`, with 0, 12, 14 and 18 panes.
