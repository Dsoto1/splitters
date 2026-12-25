# The finished campus, counted

Capacity and validation, 25 December 2026, on the common copy `wip/stj-baseline` 1ee9ff6fb (content b39e97c6f9f0): today's map, today's map with **the
chapel alone**, which goes on the map first, with **the chapel and the nine front buildings**, which come next, and **the whole copy** with
everything. Nothing here is on the map. All pictures and times come from this machine, which draws in software. What a real phone needs:
[the owner's has measured](phone/results-2026-12-25.md).

## In short

- **The chapel alone can go on the map:** nothing failed, all 96 double partitions stand, and it draws one or two things a picture more than today.
- **The chapel with the nine front buildings** keeps every limit, but kinds of prop stand at 120 of 120. The stage as it will land, with the tennis court, has had its whole
  check: [nothing failed](handover-4-front-stage.md). On the owner's phone [a picture takes 5 % longer](phone/results-2026-12-25.md), and none reaches 33.3 ms.
- **The whole copy** keeps every limit as well. With drawing round 3 it draws 16 % more than today on Low and 11 % more on High; without it 31 % and 22 %.
- **One new fault, cured since:** a player could get stuck behind the old cottage's open front door.
- **Bots play all four alike.** What differs between them is chance.

## What it holds

| | Today | Chapel alone | Chapel and front | Whole copy | Limit |
|---|---|---|---|---|---|
| Solid blocks | 2,939 | 2,919 | 2,763 | 2,823 | 3,000 |
| Props; those that can break | 1,494; 102 | 1,493; 108 | 1,414; 204 | 1,492; 262 | 1,500 |
| Kinds of prop | 120 | 119 | 120 | 118 | 120 |
| Lights | 191 | 191 | 210 | 225 | 256 |
| MapMaker's estimate of the draws | 131 | 130 | 131 | 131 | 136 |
| Tiles | 255 | 263 | 263 | 258 | 1,500 |
| Size of the file | 631 KB | 604 KB | 801 KB | 975 KB | 3 MB |
| Solid boxes in the match, after joining | 13,654 | 13,736 | 14,557 | 14,756 | |
| Model files a player loads | 153 | 153 | 200 | 212 | |
| **Double partitions of the 96** | 96 | 96 | 96 | 93 | 96; with Harlan Pryce's wide offices 93 |

**The order makes no difference:** the chapel first and the first buildings on top, or the other way round, gives the same map: 982 things, 120 set pieces and the
map's 11 own pieces are alike in every value, only their order in the file differs.

## What the checks say

`check.sh` with every part, and bodies of three sizes let loose in whole buildings: on the chapel alone in the twelve where it changes anything at all (5,472 bodies), on the whole copy in all
25 (11,088 bodies).

| | Chapel alone | Whole copy |
|---|---|---|
| Failed | **nothing** | **one new fault**, below |
| The 1,888 ways of the bots from every start to every goal | all found; 0.67 m longer in the mean, 93 of them over 5 m longer, 39 shorter | all found |
| Places a bot can't leave | 0 | 0 |
| Floors a player gets to and the bots don't | the two small ones of today | the two small ones of today |
| Pieces of the two old asset packs (today 111) | 87, none more of any kind | 26, none more of any kind |
| MapMaker's own check | 1 note | 4 notes, no error |
| Walks between named places, three sizes | all arrive | all arrive |

**The fault: a player can get stuck behind the old cottage's open front door**, at (59.3, 1.0, 125.8). Between the leaf and the wall there are 0.826 m. A standing player is 0.80 m wide
and the game keeps 2 cm to either side; at some places across such a gap nobody can take a step any more. It is rare: of 432 bodies let loose in and round it, in three runs, 6 stayed there for good; of 57 who
walked in from the room and moved about for ten seconds, none did. But whoever is held stands there until somebody shoots him. **The campus session has cured it**: the corner behind the
leaf is boxed in with one block, 0.56 m are left, too little even for a small body (`draft-front-rooms.json` on its branch, e6113d778b). Checked here on this copy: 598 bodies of three sizes let loose
there, nobody stuck. It comes with the next common copy. (Moving the door, as I first proposed, would not do: it is exactly as wide as its opening, a slit would open beside its frame.)

**In the gym, not new:** two large bodies got stuck behind the reception desk, at (108.9, 9.4) and (111.4, 9.4). The same boxes stand on today's map. A large player gets out by crouching and
jumping, the other sizes get out as usual.

**No second place like the cottage's.** `narrow.mts` looks at every floor indoors for gaps as wide as a body and hardly wider. The whole copy has 21, today's map has 11 of them too (the
aisles between school desks, a washroom's open door). Of the ten new ones only the cottage's caught anybody; round the other nine 144 bodies each were let loose, and all got away. One of them
is in the office under the chapel, between a bookcase and a chair at (7.9, -4.0, 45.6): 288 bodies, nobody stuck.

## Draws at fixed places

One build with drawing round 3, each map in it. Low at 844 × 390, High at 1280 × 720. Counts, not times.

| Draws a picture | Today, Low | Chapel alone | Chapel and front | Whole copy | Today, High | Chapel alone | Chapel and front | Whole copy |
|---|---|---|---|---|---|---|---|---|
| Mean of the 34 places | 203 | 205 | 225 | 236 | 309 | 310 | 333 | 344 |
| The chapel's rear | 233 | 235 | 252 | 263 | 314 | 316 | 335 | 344 |
| The gym's street door | 161 | 162 | 179 | 177 | 377 | 378 | 400 | 402 |
| DeVarne's north porch | 181 | 182 | 187 | 204 | 251 | 252 | 258 | 275 |
| Mean of all 46 places | 200 | 202 | 221 | 231 | 308 | 309 | 330 | 341 |
| The dearest place | 375 | 377 | 411 | 424 | 520 | 522 | 563 | 574 |
| Triangles, million, mean of all 46 | 0.88 | 0.87 | 0.95 | 0.99 | 1.48 | 1.47 | 1.57 | 1.62 |

- **The front's column** is the stage as it will land, with the tennis court, in that stage's own build. Today's map draws the same in both builds: at 46 of 46 places on Low, 45 of 46 on High.
- **What drawing round 3 is worth here**, the 34 places without it: Low 212, 214 and **278**, High 318, 320 and **388**. It takes 42 to 44 draws off the whole copy and 9 off today's map.
- The whole copy costs most at DeVarne's south doors (about 55 more on Low, 60 on High) and in the overview from the south-west; least in the hall and at the health centre.
- **In the street before Harlan Pryce**, between the trees, not one of the 46: 291 today and 315 with the front on Low, 379 and 412 on High.

## The gate at night: draws with 64 players

CI holds this map to 650 draws a picture on High with 64 players, at night and in every full run, at one start that is drawn by lot. I ran the same gate at 18 starts, one run at
each, the same 18 on every map, with drawing round 3 (`wip/draw-round-3` 004811a79c), which lands before the map changes. (Its three commits since then touch the clouds' shade
and the scenery past the border.)

**Corrected, 25 December, 09:35 UTC:** the 18 are those that stand in the same place on every copy. Six of Tide's starts, which the finished copy moves, and the 17 without a side are not among them, and three of the six
are over the limit on today's map already. [All starts](night-starts.md).

| With drawing round 3 | Mean of 18 starts | Dearest of them | Over 650 among them |
|---|---|---|---|
| Today | 482 | 565 | 0 |
| The chapel alone | 487 | 584 | 0 |
| The chapel and the first buildings | 521 | 612 | 0 |
| **Whole copy** | **523** | **623** | **0** |

| Without it (main 5b25bd824 and the second set of pieces) | Mean of 18 starts | Dearest of them | Over 650 among them |
|---|---|---|---|
| Today | 490 | 587 | 0 |
| Whole copy | 599 | **685** | **4** |

The front as it will land, played again in its own build: 498 in the mean and 605 at the dearest start, today's map there 472 and 568.

**So drawing round 3 has to land before the front buildings do.** It takes 76 draws off the whole copy and 8 off today's map.

**It holds, but there is little left.** At the dearest start, (110, 1, 52), 42 of the 64 players were in view, each about 1.2 draws. With all 64 in view it would be about 650, the
limit itself. What the whole copy draws more than today is above all props merged by square and material (26 of 41) and plants (11):

| Draws a picture, 18 starts | Today | Whole copy | |
|---|---|---|---|
| Props merged by square and material | 54 | 80 | +26 |
| Trees, plants, flowers, pebbles | 117 | 128 | +11 |
| Walls, floors, roofs | 23 | 25 | +2 |
| Shadows, all of them | 85 | 86 | +1 |
| Characters and what they hold | 54 | 53 | -1 |
| Everything else | 149 | 152 | +3 |
| **All** | **482** | **523** | **+41** |

**If draws ever have to give way, these are the ones to look at first:**

- **The merged props come with the first buildings** (55 draws before them, 82 with them): cloth, painted metal, plastic, wood and the household set, 3 to 4 draws each more;
  and about eight single pieces with a picture file of their own, which can never share a draw with another, together 6.
- **The white and red flowers in the new beds: 7 draws**, today none; the new shrubs and grass tufts another 4. They are set one by one. How much the ground brush would save there I
  haven't measured.

## Matches

Twelve each with 24 bots for three minutes, four seeds of team deathmatch, capture the flag and king of the hill, the same seeds on all four maps. In brackets the
least and the most of one match.

| | Today | Chapel alone | Chapel and front | Whole copy |
|---|---|---|---|---|
| Kills a minute | 30.4 (16.7 to 40.3) | 30.1 (13.0 to 41.3) | 29.8 (16.0 to 40.0) | 31.3 (14.3 to 41.7) |
| Getting stuck, a bot and hour | 28.4 (13.3 to 43.3) | 31.4 (15.8 to 44.2) | 26.7 (17.5 to 35.8) | 28.7 (20.0 to 42.5) |
| of them for good | 1.4 (0 to 5.0) | 2.4 (0 to 7.5) | 1.5 (0 to 5.0) | 1.5 (0 to 4.2) |
| Put back into the play area | 0 | 0 | 0 | 0 |
| Metres walked, a bot and minute | 256 (228 to 276) | 257 (227 to 285) | 256 (223 to 280) | 253 (215 to 277) |
| Share of the time in and beside the chapel | 3.3 % | 2.5 % | 3.0 % | 2.8 % |
| in and beside the gym and the pool | 3.0 % | 2.8 % | 4.1 % | 5.9 % |
| at Harlan Pryce | 4.8 % | 3.4 % | 3.6 % | 5.5 % |

Nothing here is a difference one could tell from chance, the gym's and the pool's share on the whole copy perhaps excepted. In and round the chapel bots got stuck 31 times on today's map,
21 times with the new chapel and 17 times on the whole copy.

**The scorecard CI judges bots by at night**, with the eight matches it plays on this map (two of three minutes in each of four modes). CI judges all maps together; judged alone, two
matches a mode decide, and that is mostly chance:

| Judged alone | Limits missed, of 16 | |
|---|---|---|
| Today | 1 | flags taken |
| Chapel alone | 3 | flags taken and brought home, idle time in capture the flag |
| Chapel and front | 3 | flags taken and brought home, idle time in team deathmatch (11.4 % over 10) |
| Whole copy | 0 | |

- **Flags:** six more matches on today's map and the chapel's: taken 1.6 (0 to 5) and 1.1 (0 to 4) a match, brought home 2 and 1 in eight matches. Both are under the 3 a match CI asks of
  all maps together. On this wide map the flag is seldom taken today already, and the two can't be told apart.
- **Idle time:** six more team deathmatches on today's map and the front's: **10.3 % and 10.8 %** over eight matches each (8.5 to 11.9 and 9.0 to 13.2). Today's map is over the 10 as well. The
  front changes nothing one could tell from chance.

## The gym's solid roof

**Keep it: it costs nothing one can measure, and without it the new gym would be worse than today's.** On today's map the roof over gym and pool stops rounds and bodies. Over the new
gym nothing solid would lie without these six pieces: from above one would shoot and fall right through, everywhere. They close all of it, 8 to 11 m up, without a gap (rays straight
down, one for each square metre).

| Whole copy | Without the solid roof | With it |
|---|---|---|
| Props, kinds, model files | 1,486, 117, 209 | 1,492, 118, 212 |
| Solid boxes in the match, after joining | 14,486 | 14,756 |
| Loading the map on the server, middle of 7 rounds | 4.24 s | 4.04 s; within the spread |
| A tick with 32 bots, mean and slowest hundredth, four seeds | 5.48 and 10.5 ms | 5.44 and 10.6 ms |
| Draws at six places round and over the gym, Low and High | | the same at each; 200 to 6,500 triangles more |

## Not proven

- **Another phone than the owner's.** On theirs the whole copy takes [7 % longer a picture](phone/results-2026-12-25.md) than the map did before the chapel, 22.6 ms instead of 21.1.
- **MapMaker's own times** on the whole copy (Test start, an edit), which CI holds this map to at night: they wait for the word that lane A's cure stands.
- **The next common copy** (washrooms, Harlan Pryce's details; about 2,846 blocks and 1,496 props): it gets the short check when it stands.
- One run at each start. The game is the same every time, but who is in view differs a little between maps, as the players move about before the picture is taken.

## How to repeat it

```
cd docs/verify/2026-12-24-stj-capacity
BUILDINGS=all ./check.sh 1ee9ff6fb <folder>/whole --places <places of the gym and the pool>
B=docs/map-briefs/st_johns
ALONE="111:$B/draft-old-pieces-out.json 8:$B/draft-chapel-layout.json 9:$B/draft-chapel-outside.json" BUILDINGS=touched ./check.sh 1ee9ff6fb <folder>/chapel --places <places of the chapel>
STEP=1 node gate-starts.mjs <scratch checkout> <today> <whole> <out.json> <client build with each map in it> …
node gate-who.mjs 4 today=<out.json>.<build>.json … whole=<out.json>.<build>.json
node squares.mjs <client build> low <out.json> st_johns@<places.json>
node … matches.ts <map> core.tdm 1 <out.json> 24 3 <areas.json>;  node … matches.ts table today-*.json whole-*.json
node … narrow.mts <map> <folder of buildings.mts> --nooks <folder> <today>;  node … walks.ts <map> <nook> standard loose
```

The scorecard: `bot-report.ts <map> --mode=core.ctf --seeds=1 --seconds=180 --json=…` in `packages/server` for each mode and seed, then `--judge=a.json+b.json` for one map's files.
