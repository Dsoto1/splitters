# St. Jasper's: open dorm hallways, assault course and red rappelling tower, on one map

Lane A's lead, 26 December 2026. The next St. Jasper's landing (`wip/campus-pieces-3`), looked at, walked and counted with everything in it. The parts were checked one by one before: [the dorm floors](../2026-12-25-dorm-floors/README.md), [course and tower with their matches](../../map-briefs/st_johns/COURSE-AND-TOWER.md) (lane B's sessions), [the west wing's foot](../2026-12-26-stj-campus/west-wing-foot.md).

## What changes on the map

| Step | What | Seed |
|---|---|---|
| 40 | Harlan Pryce's three dorm floors: one open hallway from end to end, two furnished cadets' rooms on each upper floor in place of the chart room and the study, a small lounge by the ground floor's stair | 235 |
| 41 | The drill field's assault course: hurdles, balancing logs, a climbing wall, a ramp, two hedges on a mulch track along the west side; three oaks move behind the north wall | 205 |
| 42 | The red rappelling tower at the course's south end: stairs inside, a landing to wait on, a deck with low rails, the worn red wall towards the campus, a bed of pebbles below it | 206 |
| 43 | One stone foot at the corner of Harlan Pryce's low west wing, where two short ends looked like loose stubs | 236 |

No start is moved. The bot-only list 208 stays out (GPT, 01:19 UTC).

With it come the pieces of the third set, which the map already uses: a sash window over the stair end's door, a round arch over the corner tower's door, desks and rows far enough apart for every body size, the darker step stone, plaster on the stair landings' open side, clear glass in the oak doors.

## Counted

| | Main's map | With the round | Limit |
|---|---|---|---|
| Solid blocks | 2,793 | 2,857 | 3,000 |
| Props | 1,444 | 1,447 | 1,500 |
| Kinds of props | 120 | 120 | 120 |
| Lamps | 222 | 220 | 256 |
| Draw calls for the building blocks, the map's own budget | 131 | 132 | 136 |

## Bots and bodies

- **Bots' ways:** 1,888 of 1,888 on both maps, on average 17 cm shorter now. The audit of the bots' floor: 0 traps, 0 errors.
- **Walked in tower and on the course** by a small, a standard and a large body: 600 of 600 walks between ten places arrive, the slowest 1.33 times its length. An eleventh place, right under the leaning wall on the waiting landing, is too low to stand in; from 0.8 m further in all arrive.
- **Let loose** (360 bodies, 40 s each, asked 3,588 times whether they could still leave): every one could, none fell out of the world.
- **Over the edge** through the gap in the rails, three bodies: walking, one runs down the red wall, 0.6 s, no fall; sprinting, one falls clear and lands 1.6 m beyond the pebbles, on the grass; the rails hold a walker and a sprinter; nobody was caught.

## Matches, by lane B

[160 bot matches of five minutes on this map and today's](https://github.com/Dsoto1/splitters/blob/52287887b31b5610f9b2d4b5dc085ede8a910e49/docs/verify/2026-12-26-stj-campus/campus-pieces-3.md) (32 bots; Team Deathmatch, Capture the Flag and Deathmatch on 16 seeds each, then two of the modes again on fresh seeds): no fault found.

- **Killed within 5 s of arriving:** 1.50 % today, 1.58 % on this map, well inside chance (± 0.29).
- **Kills and the two sides' share:** as today; the one rise, in Team Deathmatch, didn't come back on fresh seeds.
- **From the tower:** nobody was killed from it and nobody died on it; bots stood on the platform in four of 64 matches.
- **On the drill field** bots stop short more often, 57 times in 48 matches against 7: more of them come by. None stood on one spot of the course for 20 s.
- **In Harlan Pryce** the third floor is used twice as much as today, the second a little less.

## Drawing, counted by lane B

On this map joined with its drawing round 7, 64 players at night, somebody standing at each of the five starts on the outer rim, once the match has begun (limit 650):

| Start | High | Low |
|---|---|---|
| `spawn_2911` | 628 | 399 |
| `spawn_2912` | 628 | 409 |
| `spawn_2918` | 624 | 388 |
| `spawn_2934` | 621 | 384 |
| `spawn_2935` | 623 | 390 |

- For about 15 pictures right after loading, one start stood at 658.
- A single picture reaches about 900 while the sun's kept shadow is made afresh. That is older than this round and has its own entry (SHADOW-AFRESH).
- The owner's phone, worked out from the counts and not measured: 20.4 ms a picture in the middle of 34 places, 25.0 at the worst; today 20.4 and 24.9.

## Pictures

24 views in a running match, the clock held at 15:00: the three hallways, the lounge, the new rooms, the top landing and the stair's arch; the field from the flagpole and from above, the course from both ends, a hurdle; the tower from four sides, its door, stairs, waiting landing, deck and edge; the west wing's corner.

- **On Low:** all 24 looked at, right.
- **On High:** 15 of them, right: the red wall without a flicker at its edges, stairs, waiting landing and deck, the course from the south and from above, the three dorm floors, the west wing's corner. The tower's side showed one light point, a single pixel where two of its boards touch.
- **The pieces that came with it:** the oak doors' glass close up on Medium and High, the stair landings in ten places on High and Low: right.
- **The props' grain (GRAIN-RIPPLE), before and now, close up on High and Medium:** an army crate, a guard post's stone, a sofa, a bookcase, a carton, a concrete barrier, a fridge and a potted plant. The fine even lines are gone, clearest on the stone, the painted crate and the sofa; colour and wear are the same. A ninth view missed its prop (a dome's cap).

## Seen, and left as it is

- The tower's red wall lies in the shade after noon, and inside it is dark: it has no lamp.
- The new cadets' rooms have no lamp of their own and are a little darker than the offices were (lane B measured it); the rooms beside them are the same.
- The bright spot at the red wall's foot is the map's grenade pickup: it lay three metres away and now lies on the pebbles.

## Not looked at

A real phone, and matches with people: bots don't show what somebody does who wants to hold the platform or the end of a hallway.
