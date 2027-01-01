# PICKUP-VARIETY: rolled weapon pickups spread their guns out (24 December 2026)

Branch `wip/pickup-variety`, from main a704714fa. The owner's yes: 24 December, 18:08 UTC. No map, format or hub file changes.

## What was wrong
Each pickup rolled for itself and only kept from repeating its own last gun. Spots side by side often showed the same gun, and a
gun came back beside somebody who already held it.

## What it does now (`sim/pickupRoll.ts`, `Match.repool` and `reroll`)
1. **The opening is dealt over all spots together** (`dealOpening`): as many different guns as the pools allow, then the ones
   shown least near by. Seeded: a match replays the same. A spot still never opens with the gun placed there, if it has another.
2. **A gun that comes back is less often one that is near already** (`rollVaried`; near: 25 m, and 6 m up or down): a quarter as
   likely if one player there holds it, a sixteenth with two or more, an eighth if a spot there shows it. Friend or foe counts
   alike. None is ever ruled out, and a spot still never repeats its own last gun.

Unchanged: Standard without the mix-up (roll for roll, tested), guns kept fixed (they count as shown), what people hold, ammo and
every other pickup, the grenades' deck, which guns a spot may roll.

## Numbers
**The opening**, all 35 maps whose own set rolls, 10 seeds (`2026-12-24-pickup-variety.mts`):

| | before | now |
|---|---|---|
| Different guns shown, of 360 possible (418 spots) | 300 | 359 |
| Neighbouring spots (25 m) with the same gun | 21 % | 7 % |
| Different guns on a side of the map, of 5.69 possible | 5.04 | 5.57 |
| Gap between the sides, where both have as many spots (3 maps) | 0.50 | 0.33 |
| Gap between the sides, all maps | 2.23 | 2.56 |

**The gap in the last row has widened: 2.23 to 2.56 different guns.** The rule doesn't know sides; it lets each spot show
something its neighbours don't. A side with more spots gains more from that. Different guns on each side at the start, 34 maps
with spots on a side, 10 seeds (spots, then guns before and now; the side with more spots second):

| Map | Spots | Before | Now | Gap |
|---|---|---|---|---|
| Iron Tide | 3 / 14 | 2.8 / 11.7 | 3.0 / 14.0 | 8.9 to 11.0 |
| Capitol Mall | 4 / 13 | 3.8 / 10.8 | 4.0 / 12.7 | 7.0 to 8.7 |
| Serene City | 5 / 14 | 4.5 / 7.9 | 4.9 / 9.6 | 3.4 to 4.7 |
| Flatpack Depot | 5 / 9 | 4.0 / 5.7 | 4.0 / 7.0 | 1.7 to 3.0 |
| Undergate Transit | 3 / 11 | 2.4 / 7.0 | 2.9 / 8.7 | 4.6 to 5.8 |
| Runway Nine | 6 / 8 | 5.9 / 6.9 | 6.0 / 8.0 | 1.0 to 2.0 |
| Bunker Cross | 8 / 11 | 7.7 / 9.8 | 8.0 / 11.0 | 2.1 to 3.0 |
| Shingle Point | 4 / 8 | 3.6 / 6.9 | 4.0 / 8.0 | 3.3 to 4.0 |
| Halcyon Station | 5 / 6 | 3.5 / 4.8 | 4.0 / 6.0 | 1.3 to 2.0 |
| Dockside Depot | 3 / 8 | 2.9 / 7.3 | 3.0 / 8.0 | 4.4 to 5.0 |

It widens by 0.1 to 0.3 on eight more maps, stays on nine and narrows on seven (most on Riot Junction, 0.8 to 0).

**Can a side be worse off? Not in what it finds: on none of the 34 maps does either side get fewer different guns than before.**
Against the other side, yes: on the 18 maps where the gap widens, the better supplied side's lead grows, by up to 2.1 guns.
That lead comes from where the maps have their spots (Iron Tide 3 against 14), which this rule doesn't touch. Whether it
changes who wins was not measured.

**In play**, nine maps, 27 matches of three minutes, 12 bots, Team Deathmatch (`2026-12-24-pickup-variety-2.mts`):

| | before | now |
|---|---|---|
| Guns that came back while near by shown | 21 % | 13 % |
| ... held near by | 40 % | 33 % |
| ... either | 48 % | 37 % |
| Taken while a teammate near by held the same | 19 % | 15 % |
| **Taken by somebody who had it before in that match** | 19 % | **19 %** |
| Different guns a side took in the first minute | 5.56 | 5.56 |
| Gap between the sides there | 2.15 | 1.78 |
| First gun of one side after the other's | 7.8 s | 6.7 s |

- What is left comes mostly from small pools: many kinds of spot have one or two guns to choose from
  (Sci-fi: sniper 1; pistol, explosive, melee and special 2. Medieval: 1 for six of the eight kinds; Market Town 85 to 81 %).
  More guns there would help more than any rule.
- **The same player meeting the same gun again hasn't become rarer.** The rule looks at what is held and shown now, not at what
  somebody had earlier. Counting that too would be a new rule; not built.
- 27 matches are few: differences of a few points in the lower table can be chance.

## The scorecard: 368 matches on this code (848aef910), 180 s each
**All 20 limits hold.** Against the same matches on main's code (3ae98d856), mean difference with its 95 % range:

| | main | now | difference |
|---|---|---|---|
| Kills a minute | 30.26 | 30.49 | +0.23 ± 0.33 |
| Idle out of a fight | 6.84 % | 6.73 % | −0.11 ± 0.18 |
| Frozen | 1.13 % | 1.08 % | −0.04 ± 0.06 |
| Stuck moments a bot and minute | 1.26 | 1.26 | 0.00 ± 0.04 |

192 of the 368 are the same in kills, deaths and searches. No mode's kills or idle time moved by more than its range. The tick can't be compared: the machine was
busy with other work, and the 192 unchanged matches rose as much (3.36 to 4.61 ms) as the others (3.95 to 5.11 ms).

## Tests
`pickupVariety.test.ts` (7; four failed before) and 29 other files that name pickups or sets: 509 tests, all passed. Not run yet:
prepush.

## Which guns each side can reach first (25 December, on the joined code)
Before: the gameplay round 1cb2bcc8d. Now: with DARTS-STRIKE and this branch on it (a local join). 34 maps, their own sets, **200 deals** of the
opening. Route length from each side's own starts to every weapon spot; a gun belongs to the side with the shorter way to its nearest copy, and to
neither within 5 m (`2026-12-24-pickup-variety-3.mts`). No spot has moved, so every way is as long as before; only what lies at its end changes.

**On no map does either side reach fewer different guns first than before.** (This page said otherwise of Serene City for an hour. That came from
10 deals and was chance; the lead found it with 200.)

| Different guns at the start, average of 34 maps | before | now |
|---|---|---|
| First reached by the side with fewer | 2.94 | 3.77 |
| First reached by the side with more | 4.54 | 5.56 |
| About as near for both | 1.11 | 1.03 |
| **Gap between the sides** | **1.60** | **1.79** |
| Within 40 m of the starts, the side with fewer | 2.90 | 3.14 |
| Within 40 m, the side with more | 4.04 | 4.46 |

The gap grows on 13 maps, stays on 12 (within 0.05 guns) and shrinks on 9. Every map, the largest growth first (side with fewer / side with more):

| Map | Before | Now | Gap |
|---|---|---|---|
| Capitol Mall | 2.9 / 9.9 | 3.5 / 12.5 | 7.0 to 8.9 |
| Flatpack Depot | 2.8 / 4.1 | 3.0 / 6.0 | 1.4 to 3.0 |
| Riot Junction | 4.9 / 6.8 | 6.0 / 9.0 | 1.9 to 3.0 |
| Runway Nine | 5.6 / 6.7 | 6.0 / 8.0 | 1.1 to 2.0 |
| Dockside Depot | 2.8 / 7.0 | 3.0 / 8.0 | 4.2 to 5.0 |
| Serene City | 3.1 / 5.4 | 3.4 / 6.5 | 2.3 to 3.1 |
| Fernwood Moon | 2.8 / 4.1 | 4.0 / 6.0 | 1.4 to 2.0 |
| Glasswork Office | 2.8 / 5.2 | 3.0 / 6.0 | 2.4 to 3.0 |
| Pantry Raid | 2.7 / 3.1 | 3.0 / 4.0 | 0.4 to 1.0 |
| Undergate Transit | 1.3 / 5.8 | 2.5 / 7.6 | 4.5 to 5.0 |
| St. Jasper's | 4.6 / 5.1 | 5.0 / 6.0 | 0.5 to 1.0 |
| Whiteout Station | 3.0 / 3.6 | 3.0 / 4.0 | 0.6 to 1.0 |
| Sandfall Colosseum | 2.0 / 2.2 | 2.7 / 2.9 | 0.2 to 0.3 |
| Primeval Park | 2.8 / 5.8 | 3.0 / 6.0 | 3.0 to 3.0 |
| Atomic Court | 2.3 / 3.3 | 3.0 / 4.0 | 1.0 to 1.0 |
| Sandgate | 2.0 / 2.0 | 2.0 / 2.0 | 0.0 to 0.0 |
| The Spillway | 0.0 / 4.0 | 0.0 / 4.0 | 4.0 to 4.0 |
| Twin Spires | 1.8 / 1.8 | 3.0 / 3.0 | 0.0 to 0.0 |
| Void Yard | 0.8 / 0.8 | 1.0 / 1.0 | 0.0 to 0.0 |
| Bunker Cross | 4.9 / 4.9 | 7.1 / 7.1 | 0.0 to 0.0 |
| Frost Basin | 2.4 / 2.5 | 4.0 / 4.1 | 0.1 to 0.1 |
| Grand Marquee | 4.4 / 6.4 | 5.0 / 7.0 | 2.0 to 2.0 |
| Cinder Foundry | 3.6 / 4.4 | 5.3 / 6.1 | 0.8 to 0.8 |
| Express Lobby | 2.8 / 2.8 | 4.0 / 4.0 | 0.0 to 0.0 |
| Coldwater Gulch | 2.7 / 3.0 | 3.9 / 4.2 | 0.3 to 0.3 |
| Market Town | 1.5 / 1.6 | 2.0 / 2.0 | 0.1 to 0.0 |
| Neon Galleria | 5.5 / 5.6 | 6.0 / 6.0 | 0.1 to 0.0 |
| Crossroads | 1.9 / 4.0 | 2.0 / 4.0 | 2.1 to 2.0 |
| Iron Coast | 4.2 / 4.4 | 5.0 / 5.0 | 0.2 to 0.0 |
| Canyon | 3.0 / 4.5 | 3.7 / 5.0 | 1.5 to 1.3 |
| Iron Tide | 4.2 / 8.5 | 6.0 / 10.0 | 4.3 to 4.0 |
| Halcyon Station | 2.8 / 3.5 | 5.0 / 5.0 | 0.7 to 0.0 |
| Shingle Point | 2.6 / 7.3 | 4.0 / 8.0 | 4.8 to 4.0 |
| Neon Spire | 2.6 / 4.1 | 5.0 / 5.0 | 1.5 to 0.0 |

Route length only: no jump pads' flight times, no shut doors, no vehicles, and nobody in the way.

## 368 matches and the tick on the joined code (25 December)
Against the gameplay round with DARTS-STRIKE alone, same maps and seeds: **all 20 limits hold.** Kills a minute 30.39 to 30.54 (+0.15 ± 0.29), idle
6.68 to 6.55 % (−0.14 ± 0.15), stuck 1.24 to 1.23; 192 of 368 matches the same. **Tick: +0.00 ± 0.06 ms,** both side by side, eight matches, three times each.
