# SLOPE-JUMP: getting up sides too steep to walk

30 December 2026, on main 292b83170d. A finding. **The game's movement is not changed**; the mends were tried only through `trial.patch`, which is not on main.

## In short

- A player gets up any side we tried between 52° and 86°, by holding jump or pressing it again and again. A player is meant to walk up 50° at most.
- There are **three causes**, and mending jump alone does not stop it: the mantle, the jump, and plain walking, which creeps up at about half a metre a second.
- On the 90 maps in `maps/`, no played climb led out of a map, and no pickup, start, flag or other objective can be reached only this way.
- It does open high ground: over 100 m² of it on 8 maps, 66,000 m² in all.
- All three mends together stop the climb. Ordinary take-offs stay (99.91 % of 132,914). The price: that high ground closes, and in 20 narrow notches on 4 maps a player who gets in would no longer get out.

## The three causes

| Side | What lifts the player |
|---|---|
| about 51° to 68° | **The mantle.** It looks for a ledge's top a little ahead, finds the slope itself, and never asks whether one can stand there. In the air it does so again and again. |
| about 70° and up | **The jump.** Touching the slope counts as standing on the ground, so every touch allows a new jump. |
| 51° to about 84° | **Walking.** Every move starts 1 cm up, and on a steep side that centimetre is kept: about 0.5 m/s, with no jump at all. |

## Bare hills

Highest point of the feet, 20 s, straight at the side. "Top" means the player got up. Full table, with running and two rates of pressing: `results/hills.txt`.

| Side (top) | Walking, today | Jump held, today | Jump mended | + mantle mended | + walking mended |
|---|---|---|---|---|---|
| 48° (15.5 m) | top | top, 4.8 s | top | top | top |
| 52° (15.4 m) | 10.4 m | top, 4.8 s | top | 11.7 m | 1.5 m |
| 60° (17.3 m) | 10.4 m | top, 4.8 s | top | 11.8 m | 1.6 m |
| 68° (14.9 m) | 10.4 m | top, 4.3 s | top | 11.7 m | 1.6 m |
| 72° (18.5 m) | 10.4 m | top, 5.2 s | 11.7 m | 11.7 m | 1.6 m |
| 81° (12.6 m) | 7.7 m | top, 4.2 s | 8.9 m | 8.9 m | 1.4 m |
| 86° (28.6 m) | 0 m | top, 9.0 s | 1.3 m | 1.3 m | 1.3 m |

The last three columns are with jump held. Pressing again and again gets to the top today just as holding does.

**Telling them apart.** Jumps and mantles were counted where the code makes them. At 60°, jump held: 1 jump, 15 mantles, no landing on the slope. At 72°: 12 jumps, 10 landings on the slope, 1 mantle (the lip at the top). An ordinary jump rises about 1.2 m, which is what is left with all three mended.

## The maps

Every map was sampled each metre. From where bots' routes go, every ordinary walk, mantle, running jump and drop was allowed, generously. What was left over steep ground was then played with the game's own movement step, first mended, then as today; only a climb that worked today and failed mended counts. **So these are "at least" numbers.** All of it: `results/maps.jsonl`.

| Map | Ground reached only this way | Of it within 2 m of the map's edge |
|---|---|---|
| `the_spillway` | 19,773 m² | 1,529 m² |
| `canyon` | 18,562 m² | 1,358 m² |
| `glacier_line` | 11,114 m² | 664 m² |
| `sandsweep` | 8,258 m² | 2,544 m² |
| `eagle_spires` | 5,974 m² | 2,368 m² |
| `coldwater_gulch` | 1,910 m² | 776 m² |
| `vinefall_sanctum` | 429 m² | 177 m² |
| `whiteout_station` | 101 m² | 12 m² |

Ten more maps have 22 m² or less each; the other 72 have none.

- **Ways out of the map: none found.** No such ground lies past the boundary, though it reaches the edge on nine maps, where the border's own wall holds. Ten small maps have no boundary to measure against; none of them has such ground.
- **Places meant to be closed:** a map file doesn't say which high ground is meant to be. The table is the list to look at; somebody who knows each map has to say.
- **Pickups, starts, flags, hills, bomb sites, vehicles, buttons lost if mended: none.**
- **Routes lost:** the high ground above, and nothing the bots use.
- **Traps if mended:** 20 low points between steep sides, where a body that settles gets out today and not mended: `iron_coast` 14, `eagle_spires` 3, `iron_maw` 2, `sandgate` 1. The body was put there; whether play ever takes one there was not shown. Seven pits (on `gallows_yard`, `citadel`, `frost_basin`, `iron_coast`) showed the same, but no way into them could be played.

## The smallest mend

Nothing smaller than all three stops it:

1. **Jump** from the ground only when some of what is underfoot is 50° or less, and the grace after a ledge only when one left such ground.
2. **Mantle** only onto a top one can stand on, asked at the lip and a body's radius further on.
3. **Walking** gains no height on a side over 50° when neither the old place nor the new one has such footing.

If only the fast climb matters, 1 and 2 are enough; a patient player still creeps up 10 m in about 19 s.

**What stays.** From random standing places on all maps:

- Jumps: 120 of 132,914 refused (0.09 %), 26 of them with steep ground under the middle of the feet. The rest seem to be bodies on the corner of a ledge; I looked at only a few.
- Mantles: 552 of 8,413 refused, nearly all onto a steep side where they led nowhere. 25 (0.3 %) did lead up onto good ground.
- The 28 test files around movement pass with all three on (283 tests).

A map's boundary doesn't lean on any of this: the border's wall is its own.

## Host and player on different versions

Nothing in the messages changes, so nothing refuses such a match. Worked out on the hills with prediction as the game does it, round trips of 67, 133 and 233 ms (`results/versions.txt`); not played between two real versions.

| | On ground up to 50° | At a steep side, jump held |
|---|---|---|
| New host, old player | the same | Can't get up. Their own screen lifts them up to 1.4 m too high and pulls them back, about 26 small corrections a second: it shakes while they hold jump. |
| Old host, new player | the same | They still get up, as the host says so. Their view is corrected up to 26 times a second, and from about 130 ms it also jumps by about 1 to 2 m once or twice a second. |

The host always decides, so nobody gains anything; it only looks bad, only there, and only until both have the update.

## The trade-off

**Leave it:** nobody gets out of a map and nothing breaks. But a steep side is no wall: players can fight from cliff tops nobody planned, where bots don't follow. A map maker who wants a place closed must put something there.

**Mend it:** a steep side holds, as map makers expect. In return players lose about 66,000 m² of high ground some may like, a few mantles over rough lips, and the 20 notches need a way out first, in the map or by a rule for a body that is stuck.

This changes how movement feels, so it is the owner's decision. If the answer is to mend it, I would look at the eight maps and the notches first.

## Not covered

One player of ordinary size, on foot, without double jump, jetpack or a power-up. Climbs were played in straight steps, 10 s each. Sampling each metre can miss narrow things. No bot match was played with the mends, and their cost in time was not measured.

## Doing it again

    git apply docs/verify/2026-12-30-slope-jump/trial.patch
    packages/server/node_modules/.bin/tsx docs/verify/2026-12-30-slope-jump/hill.mts jump+mantle+creep
    packages/server/node_modules/.bin/tsx docs/verify/2026-12-30-slope-jump/maps.mts canyon
    packages/server/node_modules/.bin/tsx docs/verify/2026-12-30-slope-jump/versions.mts
    git apply -R docs/verify/2026-12-30-slope-jump/trial.patch
