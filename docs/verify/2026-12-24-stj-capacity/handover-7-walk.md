# Handover 7, the walk's 54 small mends and the joined paths: holds

Capacity and validation, 25 December 2026. The campus session walked through the first buildings and mended what it found: 54 steps (`draft-front-walk.json`, SEED 159) and the painted doors' gloss paint. They stand on
`wip/play-round-7` e1dc0e36d, on Harlan Pryce, its 52 small mends and lane A's joined paths. Map content **`d979e0be541b`**, joined by me from the lists too: the same map. Draws, night, ways and matches ran on that commit's game,
the check of the 54 steps on 623eda7dc with the steps on top.

**In short.** Nothing failed. On a phone's setting a picture costs what it cost with Harlan Pryce alone, 224 draws on average; on High it costs 5 more, 336, which come with the game's newer code and not with this map. At night the same
five starts at the east rim are over the limit as before our work, or a little under it, and no other. The bots' ways and their matches are as before.

## What a picture costs

The 47 places of [the front](handover-4-front-stage.md) and [Harlan Pryce](handover-5-harlan-pryce.md). Low at 844 × 390, High at 1280 × 720. Counts, not times.

| Draws a picture | Before the front, Low | Front, Low | Harlan Pryce, Low | **Now, Low** | Before the front, High | Front, High | Harlan Pryce, High | **Now, High** |
|---|---|---|---|---|---|---|---|---|
| Mean of the phone test's 34 places | 203 | 225 | 224 | **224** | 309 | 333 | 331 | **336** |
| Mean of all 47 | 202 | 223 | 222 | **222** | 309 | 332 | 330 | **332** |
| The dearest place | 375 | 411 | 406 | **398** | 520 | 563 | 558 | **547** |
| Triangles, million, mean of all 47 | 0.89 | 0.96 | 0.97 | **0.96** | 1.49 | 1.57 | 1.58 | **1.57** |

**The five more on High don't come from this map.** Harlan Pryce's map alone, in the same new build, reads 336 as well, at 41 of the 47 places to the draw what the map with the 54 steps reads. By name, at the seven places that differ
most, it is trees: 19 to 42 draws more at five of them, 5 and 19 fewer at the church walks and the gym's street door. Since today the game draws the forest outside the map's edge anew and on every side of the campus, where one
side was nearly bare. Main has that already.

## At night, 64 players on High (CI's gate, at most 650 draws)

All 41 starts, one run each ([every start at night](night-starts.md)). **The same five at the campus's east rim are over the limit as before our work, and no other.** The dearest of the other 36 reads 614; the dearest of the
twelve that CI's gate can draw reads 584.

| | Front | Harlan Pryce | **Now** | **Now, counted afresh** |
|---|---|---|---|---|
| spawn_2911 | 736 | 723 | **680** | **714** |
| spawn_2912 | 725 | 715 | **680** | **709** |
| spawn_2918 | 712 | 716 | **779** | **710** |
| spawn_2935 | 725 | 699 | **697** | **677** |
| spawn_2934 | 675 | 654 | **661** | **642** |
| Mean of all 41 | | 496 | **513** | |

**The 779 was a fight, not the map.** This time I counted all 41 in one long match, one after the other. At nine in a row (2916 to 2924) 59 draws more came from characters, blood, smoke and the shadow of a door somebody had just
opened. Counted afresh the start reads 710. What stands still draws 3 fewer than with Harlan Pryce over all 41, and the joined paths alone 4 fewer: fewer at 35 of the 41 starts.

## The check of the 54 steps

Against the map without them, bodies let loose in all eleven buildings they touch, walks through every room of those (places 4 m apart):

| What | Result |
|---|---|
| Counts | 2,782 → 2,784 solid blocks of 3,000; 1,444 props of 1,500, 120 kinds of 120, 221 lights of 256, estimate 131 of 136, 823 KB: no other changes |
| Double walls | 93 of 96, as with Harlan Pryce; no half wall left over |
| Bots' ways | 1,888 to every goal, the same to the centimetre |
| Walks | 5,192 in each of three body sizes; 5,118 arrive, the other 74 stop at a parked vehicle (`mount_2858`), without the steps just the same |
| Headroom | 2.43 m at least for the largest body, which needs 2.12 |
| Bodies let loose | 4,752, twenty seconds each: none shut in, none caught |
| Traps, floors shut off, new narrow gaps, pieces of the two old packs | none, none, none, none more |

**The joined paths change the bots' ways hardly at all.** Beside Harlan Pryce's stage with the old paths: all 1,888 found, 1,714 the same to the centimetre, the most 1.7 m longer, one 5.8 m shorter. And nobody trips where they
meet: at the 36 places where a path's end runs into another path, bodies of three sizes walked and ran across from every side, 548 times each, and all arrived.

**The flaw I named on [Harlan Pryce](handover-5-harlan-pryce.md) is mended:** the pier in the west wing's back corner has the wall's own stone now.

## How bots play it

Twelve matches of three minutes with 24 bots each (team deathmatch, flags, hill; seeds 1 to 4), the same seeds on all three stages:

| Mean of 12 (least to most of one match) | [Front](handover-4-front-stage.md) | [Harlan Pryce](handover-5-harlan-pryce.md) | **Now, joined paths and all** |
|---|---|---|---|
| Kills a minute | 29.1 (13.3 to 40.7) | 29.1 (15.0 to 38.7) | **28.6** (11.0 to 39.0) |
| Stuck for a moment, a bot an hour | 25.9 (16.7 to 40.8) | 26.9 (22.5 to 34.2) | **26.2** (15.8 to 41.7) |
| Stuck for good, a bot an hour | 1.60 (0 to 4.17) | 1.25 (0 to 3.33) | **1.53** (0 to 5.00) |
| Metres walked, a bot a minute | 263 (224 to 285) | 257 (228 to 284) | **260** (215 to 296) |
| Share of the time in DeVarne | 23.2 % | 21.5 % | **21.5 %** |
| Share of the time in Harlan Pryce | 5.3 % | 4.0 % | **5.3 %** |

No difference beyond chance, and nobody had to be put back. One death in the twelve had no killer: a bot's own grenade. **Bots are hardly ever in the houses the 54 steps touch (at most 0.1 % of the time each), so the matches
say nothing about those rooms;** the walks above do.

**The two places where bots get stuck most, looked at closely.** They are the same on every map since before our work, 51 of the 377 moments in these twelve matches:

- **At the ammo crate by DeVarne's east gate (70, -10), 32 moments.** 22 of them are no fault at all: the bot refills, which takes a second and a half of standing still, and its own check calls that stuck. It hops and plans its
  way anew, and most refills come to their end (36 of 49). In the other 10 a bot walks straight into the crate. It stands in the line through the gate, and the bots' floor runs through it. No body is held there: 48
  of 48 that walk at the gate straight past it come through.
- **At the edge of the hill (42, -14), 19 moments,** in hill matches only: 18 of them are fights. Nothing holds the bots there.

**The crate should stay as it is, in both ways.** Set aside by the gate's wall, four metres off, it gives 320 stuck moments and not 377 in the same twelve matches, but 14 refills and not 49. Cut out of the bots' floor
([tried with the front](handover-4-front-stage.md)), it gives 6 refills and not 29 in six matches, because they stop too far away. New is only that most of these moments are refills: for lane A's list, not urgent, a bot that
refills shouldn't count as stuck.

## Not proven

- I took no pictures for this. The campus session and the lead looked at the 54 steps' sheets, and lane A's page on the joined paths shows every place where paths meet, before and after.
- What a real phone needs for it. The owner's [second test](phone/page/README.md) measures the map just before the 54 steps beside the front.
- Lane A's train with the joined paths went red at 14:21 UTC in two of MapMaker's own browser tests. The landing branch with the cure, `wip/play-round-8` a0fa7d7d1, carries this same map to the byte. In the game it differs from
  what I counted in one thing only: a stray crack and half a bullet hole at the middle of a map are gone, so nothing has to be counted again.

## How to repeat it

```
FINISHED="<the map without the steps> <the map with them>" BUILDINGS=touched JOBS=2 bash check.sh <commit> <folder> --places <places.json>
node --experimental-transform-types --no-warnings rooms.mts <map> <folder of buildings.mts> <places.json> 4 <building> …        the places
node squares.mjs <built client> <low|high> <out.json> st_johns@views-47.json
START=<all 41> node gate-starts.mjs <checkout> <map> <map> <out.json> <built client>
node --experimental-transform-types --no-warnings matches.ts <map> <mode> <seed> <out.json> 24 3 <areas.json>
```
