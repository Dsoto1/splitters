# Whom the bots' Rewind Mines catch: own side and enemy

26 December 2026, weapons session. A finding; nothing was built. Asked by the lead: where the mines lay that caught
their own side, why own side came by, and what a rule "not on a way my own side is walking, but behind me when chased"
would change.

**Short.** Own side is caught as often as the enemy (38 to 31), because both come by about as often; per time somebody
comes within 3 m the chance is the same, about 1 in 100. The way own side is walking at the moment of laying says little
about who is caught later. All that the rule with its exception would have spared are 8 catches, all on one map.

## Measured

66 matches, 11 maps (CTF, one TDM, one King of the Hill), seeds 11 to 16, 16 bots, 3 minutes, code of a7a51d677.
Everybody carries two, which no map does. 3013 planned, 2550 came to rest, 594 shot.
"Came by": a bot alive within 3 m of a lying mine, each bot once a mine. "On its way": a living teammate's path, 25 m
ahead, passes within 2 m of the mine as it comes to rest.

| Mines | number | own side by, each | enemies by, each | caught own | enemy | layer |
|---|---|---|---|---|---|---|
| all | 2550 | 1.60 | 1.28 | 38 | 31 | 6 |
| chased | 2268 | 1.52 | 1.34 | 26 | 31 | 5 |
| holding a spot | 282 | 2.23 | 0.79 | 12 | 0 | 1 |
| no teammate on its way | 1569 | 1.31 | 1.26 | 17 | 18 | 2 |
| a teammate on its way | 981 | 2.07 | 1.31 | 21 | 13 | 4 |
| laid by a flag carrier | 333 | 1.57 | 1.71 | 3 | 4 | 1 |

By match it is even too: in 14 more own side than enemies were caught, in 13 the other way round. The first figures, 6 to 6 and
4 to 3, came from 13 matches each and carry nothing.

## How those 38 came to it

- 17 were in the air (a jump, a drop, a parkour link): no walking round it.
- 11 had started less than 1.5 s before: they came to life on it. (SPAWN-ON-MINE, with the owner.)
- 4 were in a fight, 3 were already getting clear of a mine, 1 carried the flag, 1 was chasing, 1 was mounted.

The mines had lain 27 s at the median. Enemies: 16 of 31 in the air, 7 just started: the same picture. It isn't the flag
runner's way back (1 of 38), and near the own base (within 15 m, CTF) 715 mines caught 5 of the own side. Doorways weren't
counted apart.

## The rule, on paper

Read off the same mines: which it would not have laid. Bots would then keep the mine and lay it elsewhere, which this
can't show.

| | mines | own side | enemies |
|---|---|---|---|
| as it is | 2550 | 38 | 31 |
| not on a teammate's way, chased too | 1569 | 17 | 18 |
| not on a teammate's way, except when chased | 2422 | 30 | 31 |
| only when chased | 2268 | 26 | 31 |

- With the exception the rule touches 128 mines and spares 8 catches.
- Without it, enemies go down as much as own side: fewer mines, not better ones.
- "Only when chased" looks best, but **all 13 catches of mines laid while holding are from one map, Halcyon Station**
  (King of the Hill, 6 matches; 6 of the 13 just started). Without that map: own side 24, enemies 28.

## Recommendation

Leave the laying as it is. What there is to gain lies with starts on a mine (11 of 38 own side, 7 of 31 enemies), which
is already the owner's question. If mines go to a King of the Hill map, look at that map's starts beside the zone first.
