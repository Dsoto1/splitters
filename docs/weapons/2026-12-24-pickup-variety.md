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

The last row is the maps' own: where one side has more spots, those now show more different guns.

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

## Tests
`pickupVariety.test.ts` (7; four failed before) and 29 other files that name pickups or sets: 509 tests, all passed. Not run yet: the 368
matches of the scorecard, prepush.
