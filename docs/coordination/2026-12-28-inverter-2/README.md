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

**Not done** (pictures with two and four views and the benchmark: parts 3 and 4): a hand at the controls; a check run, prepush.

**Files beyond the claim:** `content/pickups.json`, `sim/{weapons,pickupRoll,weaponSetDefs}.ts`, `tools/content/{weapons,weapon-sets}.mjs`, `docs/{GUNPLAY_SPEC,BOTS,ARSENAL}.md`, `e2e/run.mjs`, fixtures and `roundsInFlightScene.ts`. No map, no protocol, no storage.

## 3. Benchmark at 32 v 32 on Chaos (main fdd842334 against `wip/inverter-2` 259876425)

St. Jasper's, Team Deathmatch. **Software drawing on a four-core cloud machine: a second and more a picture. Read the differences, not the milliseconds; it says nothing about a real graphics chip.**

**The simulation** (no picture; 64 bots, 32 a side; 240 s of match after 20 s of warm-up; four seeds, each side twice, order main, new, new, main)

| | mean ms a step (60 a second) | armed on the map, mean | most at once |
|---|---|---|---|
| main | 4.93 (4.54 to 5.21) | 4.9 to 7.7 | 9 to 15 |
| new | 5.03 (4.77 to 5.52) | 2.2 to 2.9 | 4 |

No difference to be told: the same match run twice differs by up to 0.64 ms. The 95th and 99th percentiles are as close (6.6 to 8.0 and 7.9 to 9.8 on main; 6.9 to 8.6 and 8.1 to 11.1 new).

**The picture** (High, 640 x 360, 63 fighters held in the same places, the same three views, the same traps put down by the script; runs in the order main, new, new, main; what armed traps add to the same picture without any, each run by itself)

| view | armed | main | new |
|---|---|---|---|
| across the lawn, traps 6 to 20 m off | 4 | +6, +8 % | -6, +3 % |
| | 10 | +11, +11 % | -5, +3 % |
| one at one's feet, others round it | 4 | +14, +9 % | +2, +3 % |
| | 10 | +22, +16 % | +2, +3 % |
| from 45 m and above | 4 | +12, +1 % | -6, -5 % |
| | 10 | +13, +4 % | -7, -5 % |

- The view from afar and anything within about 6 % is noise here. Near by the gain is plain: ring, beam and light cost up to a fifth of the picture, the stones alone hardly anything. Drawings: 4 traps add 30 to 32 on main and 8 new; 10 add 64 to 74 and 14 to 16.
- **Ten armed at once can't happen any more** (four a match). So on Chaos the worst case goes from main's +11 to +22 % to the new +2 to +3 %.
- **Burst and lift:** no dearer than on main or than the picture before it (burst measured 8 times on each: 1,028 to 1,139 ms new, 1,051 to 1,232 on main). In the first round the new burst looked a quarter dearer; measured again it was not.
- **Not shown:** that the Inverters are the owner's stutter. These are steady costs of a picture, not hitches; the owner's recording says more.

## 4. Two and four views (page of a00134019, main merged in)

![Two views, High](two-views.jpg)

![Four views](four-views.jpg)

The seats' own cameras and guns. The first player laid it and stands outside the square; the second stands in it, with four players the fourth too (the other side's). Seen and read from the match:
- Every view draws the armed stones, the square and the lifted bodies; both lifted seats rise to 4.0 m and come down; the watchers stay on the ground.
- **The lifted seat's own view stays level:** no roll, no turn. Its tilt: the fourth player's not at all; the second's moved by up to 0.4 degrees while rising, and the third's, who stood on the ground, by as much. So it isn't the lift; probably the controller's aim help, not looked into.
- From 10 m, in half a screen, an armed one is a few stones on the path: that is the look the owner chose.

## 5. Main merged in (`wip/inverter-2` a00134019, main d9d3b17a5 with GPU-TIMES and TREE-LIGHT)

No conflict; the look is still a commit of its own (cbe34b29d). The 28 test files that name the Inverter or stand beside it: 459 of 459 pass; types clean. Flows on the joined page: `flashing6` 33 of 33, `arsenal` 31 of 31.
