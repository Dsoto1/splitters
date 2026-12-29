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
largest group is the ladder landing at (12, 16, -6): 65 before, 105 after; then the one at (-12, 16, 6): 7 and 41. They fall there on main as well; bots that move
meet it more often. Both are looked at below. Deaths without a killer: 0.15 and 0.10 a match.

Neon Spire (King of the Hill and Team Deathmatch), Serene City, Iron Maw and Fernwood Moon (Team Deathmatch), seeds 1 and 2, 180 s: the same to the tick as main. The
coverage map's lifts are measured as before. No other map has lifts (iron_tide has none).

## Looked at again: the hill's seconds and the falls (seeds 1 to 20, a match, main and with it)

| | main | with it |
|---|---|---|
| hill held by one side | 205 s | 168 s |
| contested | 1.6 s | 2.3 s |
| empty | 93 s | 130 s |
| of that, in the first 20 s after it moved | 61 s | 86 s |
| the side's last one walks off a hill it holds | 0.25 times | 4.6 times |
| health lost in falls | 0 | 0.2 |
| falls that kill | 0 | 0 |

**Corrected 2026-12-29.** The last two rows first read 44 and 147, 1.6 and 3.6. The script took any health lost around a landing for the fall's, so bots shot in the air or as they landed
counted. It now counts only what the match books as a fall (`core.fall`). The bots open their canopy: about nine in ten of these falls end under one. The number of falls was right. The new
figures are from the same 20 seeds with `wip/route-start`'s mend in both columns; without it, with the lifts mended, it is 0 as well.

**Empty explains the points, not contested.** Two thirds of the added empty time is the way to the next hill. The rest comes with bots that leave a hill they hold: of 63 such times looked at, all
had the lift beside it as their next corner, 58 of them with their goal somewhere else, in a retreat, a chase, a look at a noise or a fight.

**The landing at (12, 16, -6): not on purpose, a corner cut.** 16.5 falls a match (8.7 on main). They stand on the ladder's landing, 1.8 by 1.4 m, and walk straight at the
walkway's far end, over the landing's west side. Traced on seeds 1 to 6: of 77 falls, 40 go over that side, and 27 of those by `bots/brain.ts:8213`
(`this.pathIndex = this.path.length > 1 ? 1 : 0;`). A route asked for on the landing starts at the nearest place the bots' map knows, the walkway 1.7 m off behind a rail; that first point is
skipped as if the bot stood on it, and the next one is the walkway's far end. The other 50 weren't traced. A fight's side step has its look over the edge (`edgeAhead`) already; this step isn't one, so nothing looks.

**The landing at (-12, 16, 6):** 7.1 falls a match (2.6 on main). Mostly on their way with no enemy in sight. Not traced; the same cause is likely, as it is the same kind of landing.

## Again
From packages/server: `npx tsx ../../docs/bots/2026-12-29-jam-lobby/jam.mts <seed>` (long stands), `play.mts <seed> <map> <mode> <seconds>` (a match's numbers and a
print of every tick), `falls.mts <seeds>` (each fall, from where), `look.mts <seed> [main]` (the hill's
seconds, who leaves it, health lost in falls; `main` measures lifts as main does).
