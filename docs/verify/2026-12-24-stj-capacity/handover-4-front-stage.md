# Handover 4, the nine front buildings as they will land: holds

Capacity and validation, 25 December 2026. The map is the chain's second stage: the chapel with the tennis court (`fd3b1b76d7c4`), then the front, content **`962feb370edd`**, made
with the campus session's `landing.sh` (its branch, 493c7a9b5) on `wip/chapel-map-4` 179e2e0c9: the second set of pieces, drawing round 3, lane A's cures. abb2a6d01 on that branch
adds tests only. Nothing here is on the map.

**Nothing failed. The front costs 22 draws a picture more than today's map on Low and 24 on High, about a tenth; at night it stays 45 under CI's limit at the dearest of 18 starts; five starts I had left out are over it, [before the front already](night-starts.md).** **The owner's phone
has measured since: 1.1 ms a picture more, 5 %, and nothing reaches 33.3 ms ([results](phone/results-2026-12-25.md)).**

**What ran on which version.** The whole check ran on `7a665ea7c9e1`, the front as it was until 05:21 UTC. The newer one differs in a single number, compared entry by entry: a slab in
the farmhouse's attic is 4.16 m wide instead of 4.20 m. On the newer one I repeated the counts, the map check, the traps and the farmhouse's walks and loose bodies, and made the night
gate, the draws and the matches.

## What a picture costs

One build of `wip/chapel-map-4` with each map in it, the same 47 places as on [the finished copy's page](finished-copy.md). Low at 844 × 390, High at 1280 × 720. Counts, not times.

| Draws a picture | Today, Low | With the front, Low | Today, High | With the front, High |
|---|---|---|---|---|
| Mean of the phone test's 34 places | 203 | **225** | 309 | **333** |
| over the whole campus (2) | 339 | 380 | 482 | 525 |
| at and in the front buildings (8) | 116 | 134 | 238 | 258 |
| at and in the chapel (5) | 235 | 256 | 337 | 358 |
| at and in DeVarne (12) | 221 | 247 | 310 | 336 |
| at and in Harlan Pryce (5) | 166 | 178 | 264 | 279 |
| The dearest place, the far start | 375 | 411 | 520 | 563 |
| Triangles, million, mean of all 47 | 0.89 | 0.96 | 1.49 | 1.57 |

The chapel alone is one or two draws of that; the front buildings are the rest. No place got cheaper. Most more: the views over the whole campus (up to 43 on Low, 44 on High), and at the
gable house itself 32 and 38.

## At night, 64 players on High (CI's gate, at most 650 draws)

18 fixed starts, one run at each, both maps in the same build:

| | Mean of 18 starts | Dearest of them | Over 650 among them |
|---|---|---|---|
| Today | 472 | 568 | 0 |
| **With the front** | **498** | **605** | **0** |

**Corrected, 25 December, 09:35 UTC:** these 18 are not all. I had left out six of Tide's starts, because the finished map moves them, and the 17 without a side. Three of the six and two of the 17, all at the campus's
east rim, are over the limit **on main's map of now already: 656 to 698**. With the front the five are at 675 to 736 (the last two counted on 25 December, 14:24 UTC). CI's gate never sees them. All starts and what helps: [night-starts.md](night-starts.md).

The dearest is (110, 1, 52) on both. Without the players the front draws 14 to 44 more than today at every one of the 18. An earlier run on the draft of 24 December had 521 and 612; the
build is newer now, and who is in view differs from run to run.

## Counts against the limits

| | Chapel and court | with the front | then Harlan Pryce | Limit |
|---|---|---|---|---|
| Solid blocks | 2,921 | **2,765** | 2,782 | 3,000 |
| Props | 1,494 | **1,415** | 1,444 | 1,500 |
| Kinds of prop | 120 | **120** | 120 | 120 |
| Estimated draws | 131 | **131** | 131 | 136 |
| Lights | 191 | **210** | 221 | 256 |
| File | 605 KB | **802 KB** | 823 KB | 3 MB |

**The kinds stand at the limit itself on all three stages.** The next piece of a kind the map doesn't have yet is refused until another kind goes. Harlan Pryce's stage
(`9b5f34d45962`) is only counted here and passes the map check; its own check comes when it is its turn.

All 96 double walls stand. Of the two old packs 38 pieces are left (111 today), none more of any kind.

## Getting about

| | |
|---|---|
| Ways of the bots | 1,888 of 1,888 found, 0.25 m shorter in the mean than with the chapel alone; to the flags none more than 5 m longer, one more than 5 m shorter |
| Walks into every room of the nine | 221 places, 2,424 walks in each of three sizes: 2,380 arrive, **44 stop at a parked buggy** beside the hall (`mount_2858`), which stands on today's map in the same spot and stops the same walks there. Without it all arrive |
| Room overhead | 2.60 m at the least; the largest body needs 2.12 m |
| Bodies let loose at random | 18 buildings the steps touch, 144 bodies in each of three sizes: nobody shut in, nobody caught |
| Narrow gaps | three new ones a body just fits into: two in the hollow's east house, one in the chapel's basement. 144 bodies let loose round each: nobody caught |
| The corner behind the cottage's open front door, where a player was held for good on the draft | closed: 0.56 m are left, the smallest body is 0.62 m wide |
| Traps for bots | none |
| Floors shut off | none that isn't on today's map. Two small ones under DeVarne (8 m² each) only players reach, and they get out again |
| Map check | passes. Its "13 things float" are the church's four roof bays and nine pictures on walls |

## How bots play it

24 matches on the server with 24 bots, three minutes each: team deathmatch, flags and hill, seeds 1 to 4, the chapel's stage without and with the front:

| Mean of 12 (least to most of one match) | Without | With the front |
|---|---|---|
| Kills a minute | 30.1 (17.3 to 43.3) | 29.1 (13.3 to 40.7) |
| Stuck for a moment, a bot an hour | 26.5 | 25.9 |
| Stuck for good, a bot an hour | 1.94 (0 to 5.00) | 1.60 (0 to 4.17) |
| Metres walked, a bot a minute | 259 | 263 |
| Share of the time in the church | 0.5 % | 1.7 % |
| in the other eight buildings together | 0.1 % | 0.2 % |

No difference beyond chance. Bots go into the church now; into the houses hardly ever, so **these matches say nothing about how the houses play.**

**Seen on the way, on today's map just the same:** the ammo box east of DeVarne (`pickup_2891`) is solid, and the bots' floor runs right through it: 37 of 373 times a bot got stuck, it was
there. Cutting the box out of their floor is no cure: tried on a copy, the bots then stop too far away and refill 6 times instead of 29 in six matches, and the sum of all cases stays
the same. Nothing to do now; if lane A ever touches it, the bots' stopping distance has to go with it.

## What changes outside the nine houses

- **The graveyard gets emptier.** Outside the church 29 gravestones and two obelisks go (pieces of the two old packs), 14 headstones and two angels of our own come. The ten gravestones
  inside the old church go as well. For whoever starts there (`spawn_2934`) the nearest stone stays 3.7 m away, but within 25 m eight stones are left of 16. Settled since (the lead, 06:40 UTC): once the front
  is on the map, a small list of the campus session's makes the graveyard about as full as today, with our own stones. They cost no kind and no draw (one batch), only props: on this
  map 85 are free, on the finished campus about seven.
- The church's own bell tower stands anew. Two cars come: a pickup on the long house's drive and a small old car in its garage.

## Not proven

- What another phone than the owner's needs for it. Theirs has measured the front in [the phone page's version](phone/results-2026-12-25.md), which is this stage without the fence, two parked cars and small repairs.
- Pictures: looked at by the campus session and the lead, not by me. Early hits after arriving: the campus session's.

## How to repeat it

`M` is a map made with `landing.sh`, `B` a checkout of `wip/chapel-map-4`, `C` a client built from it (`VITE_TEST_HOOKS=1`) with the map in it.

```
node … buildings.mts M <folder>;  node … rooms.mts M <folder> <places.json> 5 church hollow-east health hall farmhouse brick-house cottage gable-house long-house
FINISHED="<the map before> M" BUILDINGS=touched ./check.sh 179e2e0c9 <folder> --places <places.json>
node squares.mjs C low <out.json> st_johns@views-47.json          (and high)
START=spawn_2895,…,spawn_2909,spawn_2913,spawn_2914,spawn_2917 node gate-starts.mjs B M M <out.json> C          (all 18 by name)
node … matches.ts M core.tdm 1 <out.json> 24 3 <areas.json>;  node … matches.ts table <before …> <after …>
```
