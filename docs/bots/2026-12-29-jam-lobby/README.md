# Express Lobby: bots standing at the lifts (JAM-LOBBY)

29 December 2026, weapons session, branch `wip/jam-lobby`, on main 30d57c6aa.

## What was wrong
Bots stood for up to 201 s at the lifts by the two hills, (11, 20, -3) and (-11, 36, -3), and on the top floor. They wanted to go down to the other hill. The bots'
lift rules took a lift's first block for its platform. On this map that is the cab's door sill, 0.6 m wide and off the cab's middle, so a bot on the landing counted as
standing in the cab. It held still, the cab left, and it did the same with the next one.

## What changed
`liftViews` (sim/scenario.ts): the platform is the first block with every other one whose top is within 0.3 m of its top. Only the platform's middle and half its longer
side change; the lift's links, and so the bots' map, do not.

- **One number for both sides.** A cab with its sill is 3.2 by 3.2 m, so half is 1.6 m both ways and it ends before the landings. For a long, narrow platform the
  number still reaches past its short side, as it did before for a single block. No shipped map has such a lift: the long, narrow movers there run level or by a trigger.
- **A first block that is a rail or a wall.** Then only what is level with that rail's top is joined to it, and the bots misjudge that lift as they do on main. No
  shipped map has one. Nothing in MapMaker says that the order matters.

## Tests
Two in `botPerches.test.ts`, both red on main: a cab that names its sill first is boarded, and Express Lobby's cabs are measured as their floor.

## Numbers
King of the Hill, 16 bots, 300 s, seeds 1 to 20, a match:

| | main | with it |
|---|---|---|
| stands of 10 s and more at the lifts | 26.6 (708 s) | 1.9 (26 s) |
| the longest of them | 201 s | 22 s |
| stands of 10 s and more anywhere | 36.0 | 13.5 |
| kills | 118 | 185 |
| lift rides | 43 | 77 |
| ladder climbs | 8.2 | 16.6 |
| falls of over 3 m | 16.8 | 34.0 |
| points from the hills, both sides | 204 | 167 |

**Falls double, and most of them are not at the lifts.** Placed on seeds 1 to 6: beside a shaft 60 before and 44 after; on a cab 5 and 2; elsewhere 55 and 194. The
largest group is the ladder landing at (12, 16, -6): 65 before, 105 after; then the one at (-12, 16, 6): 7 and 41. They walk or are pushed off it, in a fight or on
their way. The fault is on main as well; bots that move meet it more often. Not looked into here. Deaths without a killer: 0.15 and 0.10 a match. Health lost in falls
was not measured.

**Fewer points.** Not traced. A likely reason: the two hills take turns, and a bot stuck beside the old one was already standing there when it came back.

Neon Spire (King of the Hill and Team Deathmatch), Serene City, Iron Maw and Fernwood Moon (Team Deathmatch), seeds 1 and 2, 180 s: the same to the tick as main. The
coverage map's lifts are measured as before. No other map has lifts (iron_tide has none).

## Again
From packages/server: `npx tsx ../../docs/bots/2026-12-29-jam-lobby/jam.mts <seed>` (long stands), `play.mts <seed> <map> <mode> <seconds>` (a match's numbers and a
print of every tick), `falls.mts <seeds>` (each fall, from where).
