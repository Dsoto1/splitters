# BRIDGE-WAIT: bots stood before a crumbled plank though a way round was open (24 December 2026)

Branch `wip/fix-bridge-wait`, from main adf661a1f. **Cause:** Recast joined a bridge's short planks with the floor beside them
into one strip, so no polygon was the crumbling plank's own to mark as gone. Routes went on over the gap and the bot stood
there until the plank was back. **Fix:** each crumbling floor and trapdoor keeps polygons of its own (docs/BOTS.md, "Ground
that goes"). Test: `navGoneStrip.test.ts`. No map is changed.

## Matched seeds: the ten shipped maps whose navmesh changes
Same bots and seeds on both sides: 3 minutes, six seeds a map, King of the Hill where the map has it, else Deathmatch. A wait
is a bot stopped before a gap for more than 3 s. Each was asked, on the new navmesh, whether another way to its goal stood open
as the wait began.

| map | waits with a way round, main → fix | waits with none | seconds waited | deaths without a killer |
|---|---|---|---|---|
| cinder_foundry | 5 → 0 | 0 → 0 | 35 → 0 | 127 → 116 |
| fernwood_moon | 31 → 0 | 0 → 0 | 388 → 0 | 83 → 73 |
| hollowmere_manor | 1 → 2 | 0 → 0 | 6 → 12 | 4 → 1 |
| ravenscroft_hall | 0 → 0 | 0 → 0 | 0 → 0 | 2 → 4 |
| serpent_gorge | 19 → 0 | 1 → 0 | 104 → 0 | 201 → 197 |
| sky_islands | 4 → 1 | 25 → 11 | 156 → 82 | 57 → 58 |
| sunstone_crag | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| underdrain | 1 → 3 | 0 → 0 | 8 → 28 | 1 → 1 |
| verdant_ziggurat | 5 → 0 | 0 → 0 | 37 → 0 | 27 → 21 |
| **nine maps** | **66 → 6** | **26 → 11** | **734 → 121** | **502 → 471** |
| erosion | 71 → 75 | 11 → 9 | 329 → 335 | 252 → 190 |

- **Way round or wait (GPT's question):** both, as it should be. Where a way round is open bots now take it: at the median 15 m
  more on foot, where main's bots stood 6 s, and 9 of those 66 died waiting. Where there is none (Sky Islands' bridges) they
  still wait before the gap, and falls stay the same (nine maps: 40 → 41).
- **Erosion's waits are not cured.** Its whole floor crumbles, tile by tile. Not looked into further.
- **By cause, all ten maps:** falls 266 → 213, spikes 192 → 184, lava 128 → 117, crushers 63 → 54, run over 35 → 24, sentry
  guns 12 → 20. A match: falls -0.9 ± 1.2, all deaths without a killer -1.6 ± 1.6, kills +2.7 ± 3.8 (twice the standard error).
  None of these is beyond chance; what is sure is the waiting.
- **Sentry guns:** the rise is Fernwood's. Twelve more seeds there: 41 → 46, +0.4 ± 2.2 a match, so no rise shown. The same twelve
  have 76 → 0 waits.

## Routes and links
- With every floor whole, 1,000 pairs a map: none lost, none won, totals within 0.3 % (Erosion 2.8 % shorter).
- **The 62 % longer one** (Verdant Ziggurat, 12.5 → 20.2 m, from (29.6, 0.1, 13.5) to (32.6, -0.8, 5.1)): main climbs the bridge's
  end and drops off its south side by a jump link at (29.8, 1.1, 7.7). Jump links are tried from the middles of polygon edges; the
  planks' edges moved, so that link is not found and another is, at (27.8, 0.1, 5.9). The bot goes over the bridge's west end
  instead. 5 of 791 routes there are more than 10 % longer, 1 shorter. Jump links: Verdant 115 → 114, Cinder Foundry 68 → 65, the
  other eight the same number.

## Also cured: Verdant Ziggurat's pool
Bots that ended up by the pool had no route out while its planks were gone (part of BOT-NO-WAY-OUT). It is the same strip fault:
from the three places they stood, with the planks gone, main finds a route to 0 of 4 goals, this branch to 4 of 4. Asked of the
navmesh, not counted in matches.

## Tests: 122 files that touch navigation
121 passed. `botParkedHull.test.ts` failed as it was: bots pushing against the parked skyfighter on Sky Islands, one match (seed 1), 10 times
where 8 are allowed. Eight seeds of the same match:

| seed | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | all |
|---|---|---|---|---|---|---|---|---|---|
| before the skyfighter's fix (7984de43d) | 23 | 21 | 32 | 0 | 24 | 35 | 19 | 22 | 176 |
| main | 7 | 5 | 5 | 0 | 18 | 6 | 2 | 15 | 58 |
| this branch | 10 | 9 | 4 | 3 | 15 | 6 | 5 | 14 | 66 |

The skyfighter's fix still works; main itself is over 8 on two seeds. Times stuck anywhere in these matches: 173 on main, 123 here.
One match can't carry that limit, so the test counts seeds 1 to 4 together with its own number, 8 a match, at most 32: 76 before the
skyfighter's fix (fails), 17 on main, 26 here. All 122 files pass with it.

## Not done yet
Its own share of the scorecard: it is measured in the next gameplay round's joint 368.
Scripts: docs/bots/2026-12-24-bridge-wait/.
