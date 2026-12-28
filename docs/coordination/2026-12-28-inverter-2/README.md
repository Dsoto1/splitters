# INVERTER-2: the Gravity Inverter in the owner's form

## 1. The armed look, alone (`wip/inverter-look` cbe34b29d, one commit on fdd842334)

![Armed on St. Jasper's, before and after, Low and High](armed.jpg)

The standing ring and the light are gone; the grit stays. It is drawn in the client only: no rule, no supply. Each armed device gives back one lasting effect, two ring meshes and their draws.

- Flow `flashing6` on its page, run whole: exit 0, every check passes, the Inverter's moment among them, Reduce flashing on and off. Its test passes, types clean.
- The branch may land ahead of the rest. No check run, no prepush.

## 2. The whole Inverter (`wip/inverter-2` 259876425, eight commits on fdd842334, the look first)

![High, before and after](high.jpg)

[The same on Low](low.jpg). Left to right in each picture: a teammate of whoever laid it (blue mark), the enemy who steps on it, another enemy 3 m off. Before, the two within 1.4 m went up; now an enemy's foot lifts all three.

**What it does now** (docs/GUNPLAY_SPEC.md, "As built: the Gravity Inverter")
- An enemy's foot within 0.7 m sets it off; its layer and their side never do.
- Everybody in the 8 x 8 m square goes up, layer and side too, on its level, one above, one below, through walls and floors.
- One carried, one set per player, two per team, four a match, bots alike. At a limit it stays in the hand and a line says why.
- Landing: up to 5 health, once, by the real drop. One starting throwable in eight on Chaos, one throwable pickup in eight.

**My choices, for the lead and the owner**
- **The square** has the device in its middle, sides along the map's axes; it isn't the map's own tile, so it reaches as far on every side. The burst draws exactly that square.
- **A level:** feet less than 6 m above or below, one and a half of MapMaker's 4 m storeys. On 13 of our maps, of 22,492 floors with a second one over them, 110 (0.5 %) had that second one nearer than 6 m. The floor over a hall 6 m high or more is out of reach.
- **Landing on one's own side:** layer and teammates lose the same up to 5, friendly fire or not; a death by it is nobody's kill, as a fall is. An enemy's is the layer's kill.
- **Damage by height:** nothing up to 1 m, all 5 from 3.5 m; it counts with fall damage off too, never on top of it. Nothing on water, ladder, zipline, jump pad, under a canopy or in Moon Boots.
- **Overlapping traps:** nobody goes up again in the air or for 1.5 s after landing.
- **Spawn protection** keeps anybody down, own side too; so do a vehicle, ice and a zipline.
- **The body** rolls up to 8 degrees, the model alone.
- **Words:** "Your Gravity Inverter is still set: one at a time (shoot it to set another)", "Your team has 2 Gravity Inverters set: no more until one goes", "4 Gravity Inverters are set in this match: no more until one goes".

**Bots, Chaos, team deathmatch with 23 bots asked for, four matches of 8 minutes a map, main → new** (`bots/brain.ts` untouched)

| | set | enemies lifted | own side lifted | shot |
|---|---|---|---|---|
| St. Jasper's | 106 → 42 | 1 → 1 | 0 → 0 | 57 → 10 |
| Iron Compound | 124 → 74 | 6 → 0 | 10 → 0 | 78 → 38 |
| Citadel | 398 → 138 | 0 → 0 | 39 → 3 | 264 → 96 |

So bots throw their own side up less than before. Against bots it was, and is, hardly ever a trap: they go round it or shoot it.

**Checks:** flow `flashing6` and flow `arsenal` on its page: exit 0, all pass; the Inverter's moment: no change of light over a quarter of the screen, 1 a second within a 10° field, of 6 allowed. The unit tests round it pass (new: rules 13, limits 7, landing 9, roll and look), types clean.

**Not done:** pictures with two to four views (each seat's own prediction is tested, the lift takes the same path); perf's before and after at 32 v 32; a hand at the controls; a check run, prepush.

**Files beyond the claim:** `content/pickups.json`, `sim/{weapons,pickupRoll,weaponSetDefs}.ts`, `tools/content/{weapons,weapon-sets}.mjs`, `docs/{GUNPLAY_SPEC,BOTS,ARSENAL}.md`, `e2e/run.mjs`, fixtures and `roundsInFlightScene.ts`. No map, no protocol, no storage.
