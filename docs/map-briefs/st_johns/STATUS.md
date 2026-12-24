# St. Jasper's: the live checklist

Kept by the campus session (lane B, under the splitters22 lead). Newest state: 2026-12-24, 11:05 UTC. Priority first in each list.
Details: `AUDIT_2026-12-21.md` (what and where), `RESTORATION_PLAN.md` (order and dependencies),
`MAPMAKER_REQUESTS.md` (lane A), `RECHECK_2026-12-21_POOL_AND_CHAPEL.md` (the two shared fixes),
`EVIDENCE_2026-12-22.md` (the measurements behind C2, C3 and the held lists), `BUILDINGS.md` (what each building can take now,
and the order), `CHAPEL_PIECES.md`, `HALL_PIECES.md` (the chapel's and Harlan Pryce's new pieces), `OLD_BUILDINGS.md` (the map's first
buildings), `CAPACITY.md` (room under the limits, fully furnished, and DeVarne's rooms).

## The order now (owner, 2026-12-23): the main buildings first, the chapel at their head, the polish afterwards

| # | Building | State |
|---|---|---|
| 1 | **The Sentinel Chapel** | **Done: on main's map since 24 December, 05:22 UTC** (`adf661a1fe`, step 20, `steps-20-chapel.json`), approved by the owner as pictured. A nave three cells wide between aisles of one, five tall windows a side, a fieldstone winding stair on either side of the entrance up to the gallery, a hall and two rooms behind the altar. `CHAPEL_PIECES.md`; RESTORATION_PLAN.md, section 11. **Left:** publishing the map (the owner's), then its cost on a real phone |
| 1b | **The map's first buildings** (owner, 23 December, 20:14 UTC: a simple refresh, with room for touches that serve play): the old red church, the hall and the health centre south of Tamarack Street, the six neighbourhood houses | **The owner has approved the look of all nine** (23 December, 23:49 UTC, oversight list); **not on the map.** `draft-old-buildings.json` (591 steps, MapMaker's Build tool, no new piece) and `draft-front-rooms.json` (168 steps, every room equipped): `OLD_BUILDINGS.md`. By themselves they go 103 solid blocks over the limit, so row 1c goes first or with them. **The pictures are whole,** ten sheets on High and Low: `docs/verify/2026-12-24-front-rooms/`. The 591 steps are replayed in the browser's MapMaker: the same map, but for six stored heights of two brick walks (1 to 11 cm; the ground one plays on is the same). **Waits on** lane A's cure for the gables (daylight between the wall's courses and the roof; it goes with their tools batch): then the steps run once more with their tool, about 20 blocks more, and the gables are photographed again. **Next:** a phone's cost, load, memory; then the owner's word on the placement, which lane B's lead asks for |
| 1c | **Room under the limits, with every room fully furnished** (owner, 24 December, 00:50 UTC, oversight list "Campus capacity") | **drafted on copies; not on the map.** 32 cadet bays take a room's furniture as one prop and its walls as one tile, the same things in the same places: 285 solid blocks and 240 props fewer, nothing hidden, nothing plainer. `draft-capacity.json`, `draft-room-pair.json`, `CAPACITY.md`. Lane A has read all six patches, both revisions included, and finds them right (24 December, 09:04 UTC). **Next:** draws, triangles, load and memory with and without the walls in the tile |
| 2 | **Harlan Pryce and Ravelstone:** one long hall that carries both names | **The owner has approved the look as pictured** (24 December, 00:40 UTC, oversight list); the placement is a decision of its own. **Not on the map.** A new middle as one set piece, the west wing, windows on both ends: `draft-pryce-hall.json` (63 steps), `HALL_PIECES.md`. Since the owner's yes its doors stand in their walls, bots walk into every room, and every room is furnished. **Next:** new pictures of the same places (`docs/verify/2026-12-24-pryce-middle/`), then the owner |
| 3 | **DeVarne,** its office floors and its cadets' floor | **drafted fully furnished, as one change:** thirteen offices, each with a purpose of its own, paintings in six halls, its sixteen cadets' rooms complete; 58 solid blocks fewer. `draft-devarne-rooms.json` (18 steps), `CAPACITY.md`; pictures on High and Low in `docs/verify/2026-12-24-devarne-rooms/`. It lands after rows 1c and 2 (kinds of prop). Its court stays held (A7) |
| 4 | **Brennock,** the school building | **drafted:** windows on both blank ends, 13 of its 23 near-identical classrooms by purpose (science, maps, field exercises, study, music); 17 props fewer. `draft-brennock.json` (15 steps). Checked on the finished copy: all 1,888 ways as long as before, no trap for bots. **Next:** its page and pictures |
| 5 | **Aldergrove,** its long front | **drafted:** three large rooms behind tall arched windows, its main doors. `draft-aldergrove.json` (4 steps), `patches/aldergrove-rooms.patch` |
| 6 | Gym and pool, Wexcombe, Lantern Hall, grounds | `BUILDINGS.md`: what can start and what waits |

## Landed

- [x] **The flagpole** (step 16), **on main since 2026-12-22, 05:41 UTC** (`ec1602666`). 25 Kenney flags out, one in-house
  pole at the drill field's centre, off the road. Both CTF flags, the hills, the banner lamps and the cannon untouched.
  Pictures: `pictures/step16-flagpole.jpg`. Checked: all routes from the 41 spawns unchanged, no new trap for bots,
  budgets no worse, the browser flows `ipad`, `warmvariants2` and `maps` pass, and a new menu picture is in.

- [x] **The visible repairs** (step 17), **on main since 2026-12-22, 06:54 UTC** (`60af06c91`), released by the owner. Four
  trees, five shrubs and four lamps off the walks and roads, the hanging armour down to the ground, the ground raised to
  Wexcombe's floor along Tamarack Street. Nothing built; no spawn, objective or route changed. Pictures:
  `pictures/step17-each-1.jpg`, `step17-each-2.jpg`, `step17-repairs.jpg`.
- [x] **The walks and the floors** (steps 18 and 19), **on main since 2026-12-22, 13:30 UTC** (`104c7b02d`), approved by the
  owner on 2026-12-22 (C6). The walk in front of Harlan Pryce goes round the low curved wall, four
  walks come out of the front walls they ran into, trees, lamps and chain posts stand beside the walks and road ends, no
  more grass through two floors, and a doorstep at the pool stair's outside door, which bots now use. No light, spawn,
  objective or prop more. Pictures: `pictures/step18-walks.jpg`, `step18-walks-fronts.jpg`, `step19-floors.jpg`. Proofs
  (all 208 ways, collision, bullets, the solid-block warning): `EVIDENCE_C6.md`.
- [x] The audit, the restoration plan, the viewpoints, the room inventory (`ROOMS.md`), a new menu picture and card.

## A. The campus session can do alone

| # | Item | State |
|---|---|---|
| A1 | The audit, the roof and floor survey, the restoration plan, the viewpoints | done, on main |
| A2 | The visible repairs (step 17) | done, on main |
| A3 | A new menu picture and card, with the official tool (the old one was from 4 November) | done, on main. The tool chose the view: Wexcombe and the clock tower over Tamarack Street. A view of our choosing (MapMaker's Card shot) is a map setting, so it goes with a later map edit |
| A4 | Step lists for each hall's rebuild, tried on scratch copies | **DeVarne:** drafted furnished (row 3). The older `draft-devarne-shell.json`, which empties it, is for copies only and never lands (owner, 24 December). Its court is in A7. **Harlan Pryce drafted** (2026-12-22): `draft-pryce-officers.json`, the officers' floor below with offices, showers and an officer's quarters, and `draft-pryce-wing.json`, the west wing and its porch (`pictures/pryce-draft.jpg`; RESTORATION_PLAN section 4). In the first, 21 things of the Quaternius house pack are skipped now and wait for in-house pieces (B14). Neither is applied. The other halls as lane A's tools arrive |
| A5 | Two roof stairs (Harlan Pryce, Brennock) from a piece already in MapMaker | tried on a scratch copy: +1,540 m² of roof, no traps; **held** for the rework and C3 |
| A6 | The room inventory for lane A's prop groups and fit-outs (`ROOMS.md`) | done, on main |
| **A7** | **Two held step lists,** tried on scratch copies and in the browser's MapMaker, the same map both ways (the other two of the four are steps 18 and 19). They wait for the hour (C4): **1.** `draft-devarne-court.json`: DeVarne's walk in brick, the court's walk whole, two lamps by the gate tower (`held-court.jpg`). **2.** `draft-lamps.json`: a light at each of the 28 lamp posts, on from dusk to dawn (`held-lamps.jpg`). **Only the 8 in our own banner lamps now;** the 20 in Kenney's street lanterns and light posts are skipped until in-house lamps stand there (B14) | **ready, not applied.** Checks: EVIDENCE_2026-12-22.md, sections 3 and 4 |
| **A8** | **A fifth held list, `draft-single-walls.json`:** where two bays of a hall meet, both bring a thin wall and the two stand back to back. The list hides one of each pair, 96 in all, and the map drops by 96 solid blocks. Ways, sight and light stay the same. A bullet through such a wall loses half as much, so about one hit in ten needs one bullet fewer | **ready, not applied.** **Not needed for room any more** (row 1c brings it with every wall standing). By hall: Harlan Pryce 27, DeVarne 20, Wexcombe 20, Brennock 17, Aldergrove 12. EVIDENCE_2026-12-22.md, section 5 |
| **A9** | **A sixth held list, `draft-floor-repair.json`: one small floor repair, three steps.** The field of roof slates in the lawn east of the chapel becomes lawn, and the chapel walk leads to the porch instead of through its pier. The shared cure for lawns beside floors (B13) does the rest: no grass on the floor by DeVarne's stair and in Aldergrove's corner room, and the lawn meets the porch's paving instead of ending 35 cm below it. Without the cure ten steps do it, `draft-floor-repair-alone.json` | **a proposal, not approved, not applied; held** together with the cure (owner, 2026-12-22). Tried again with the mended cure: the same. All 208 ways arrive with either list, and no solid block more. `pictures/floor-repair.jpg`; MAPMAKER_REQUESTS.md, section 3 |
| **A10** | **One small held list, two steps, only looks:** `draft-two-starts.json`: two starts that stand 8 and 10 cm too deep, in the lawn by Harlan Pryce and in a floor at (-88, -134), go up onto it (lane A's measurement). *The other one of the two, the dark walk to the main gate, isn't needed any more:* with lane A's walk repair on main (B15) it ends exactly at the hall floor's edge, looked at on High from 2 and 6 m, from the side and from inside (24 December) | **ready, not approved, not applied; held** for the next map edit. If a C3 draft goes first, leave out its start `spawn_2898`: the draft moves it anyway |

## B. Needs another lane

| # | Item | Who | Why it matters |
|---|---|---|---|
| B2 | The pool's ladder, the jump out of deep water, the ground by the chapel, the bright line in the clear sky | core-feel | **done, on main** since 2026-12-22 (0a3a04951). Tried again here: a player is out of the pool by its ladder in 1.2 to 1.6 s, and over its edge in 0.7 s with jump held |
| B4 | Requests 1 to 9 and 23: the pieces and the shared fix that remove faults seen today | lane A | the chapel's white wall, three open stairs, blank hall ends; hedges and trees drawn too low from far away, on every map. **1 is built** (`wip/kit-flagpole`; C5). **2 to 5, 7, 9 and 23 are on main** since 2026-12-22 (f6962206d, 9b636f39a): the chapel's end, the three stairs and Lantern Hall's inside show on the map by themselves, and it has 3,074 solid blocks now, 19 fewer. 6 was the map's fault: step 19 mended it. 8 is left, with 26 (B11). Of the small ones since, 27 and 28 are on main, 29, 31 and 33 built, 32 (a foot under two pieces) taken up. The seven steps for this map are ready and held: `draft-campus-pieces.json`, MAPMAKER_REQUESTS section 3 |
| B5 | Request 18: headless steps for painting a part, placing a light, bending a path | lane A | **done, on main** since 2026-12-22 (9b636f39a). Tried here on 87 steps, headless and in the browser: the same map. Steps 18 and 19 used it, A7 needs it |
| B11 | Requests 24 to 26: the ground beyond the map's edge, walks on hilly ground, lamps whose glass glows | lane A and core-feel, through lane B's lead | **24 and 25 are on main** since 2026-12-22 (7518fb984, f6962206d): no bright line at the map's edge, no grass through walks on hilly ground, and no map edit was needed. Left: lamps that light the ground and look unlit (26, with 8, is lane A's CAMPUS-LAMPS and waits for LAMP-FADE's pictures) |
| B6 | MapMaker's memory fixes 2 to 5 on this map | lane A | long editing sessions |
| B7 | Prop groups, room fit-outs, repeat rules | lane A | every interior of the rebuild |
| B8 | Bots' routes through doors past the 14th | the bots' owner (QUEUE, routing) | the map has 482 openings |
| B9 | A look at the sky by the pool on a real machine | core-feel (QUEUE) | not seen here |
| B10 | Breakable single walls on set pieces (owner, 2026-11-29, a classroom's outside wall) | lane A (QUEUE) | asked for on this map |
| **B12** | **Black fronts on High, on 14 maps.** The brick fronts of the gym and of other maps' streets are drawn with their light side turned inwards: on High they go black, and on every level a front in the sun gets none. On the sci-fi maps such pieces show their insides | the owner of `cityVisuals.ts`, through lane B's lead | found here on 2026-12-22 on the gym's north and south walls. **Mended on main since 2026-12-22** (7518fb984): the gym's north and south fronts are brick on High, as on Medium, looked at with the fixed cameras. Four maps before and after: `pictures/facade-sides-st_johns.jpg` and three more |
| **B13** | **The lawn beside floors, on every map** (request 34). The ground dips into a ditch along a wall, or climbs over a floor's edge, wherever that edge runs between the ground's points: 2,448 m of ditches on 19 maps, 255 m here | lane A (`settle.ts`) | **a ready patch, mended on 2026-12-22** (the first one made a stair's foot on Iron Coast too steep for bots), tried on all 49 maps with ground: 476 m left, 37 m here (`patches/LAWN_EDGES.md`, `pictures/lawn-edges.jpg`). **The owner's decision: it waits for the next map format change that is approved for its own reasons.** Held against lane A's next round (22 Dec): every number stands, the browser flows that show or walk the ground pass with it, and no screenshot baseline changes. With it A9 needs three steps instead of ten |
| **B14** | **The Kenney and Quaternius pieces on the campus:** 117 of the 1,705 props the game draws here, 21 kinds: 39 gravestones, 20 lamps, 20 showers and toilets, 6 tall plants, furniture and rugs, two cannons, four banners | whoever takes *Kenney and Quaternius out of the game* (QUEUE, Features) | the owner wants both packs out (2026-12-22). They stay until in-house pieces take their places, by an alias, so without a map edit; nothing new from either, not in the held lists either. Only the square rug has an in-house piece that fits as it is; the armchair, two couches, the fireplace, the altar and the oval table need one in the old size. By name, count, place and size: MAPMAKER_REQUESTS.md, section 6 |
| **B15** | **Walks through floors, on every map:** strips of cobbles on the paving of porches and halls, and a lower road's lines through the road over it | lane A (`wip/fix-walk-under-floor`, ab6ef2043), in the joined drawing round `wip/lane-b-next-6` | **looked at here on 2026-12-23** (`docs/verify/2026-12-23-walk-repair-look/`): right on the campus, since then at the main gate too (A10). Two things there are the map's own and stay as they are: by (-61, -98) a side road ends on the middle of the other and covers half a centre dash, and by (84, -11) the corner between two road ends stays open, a dark wedge of lawn |

## C. Needs the owner

**Next to be asked, with pictures:** DeVarne's furnished floors (row 3). The chapel's placement and the look of the first buildings and of Harlan
Pryce are answered. C2 to C5 are polish and wait until the main buildings stand (owner, 2026-12-23).

| # | Decision | My recommendation |
|---|---|---|
| C2 | The stone: today's, the same rubble lighter, or a dressed limestone | **The same rubble, lighter, and its trim lifted with it.** It keeps your pattern and reads in sun and shade, on Low and High (EVIDENCE_2026-12-22.md; `pictures/c2-stone-18m.jpg`, `c2-stone-6m.jpg`). **Players are clearly easier to see in front of it:** a dark or a green one in the shade stands out two and a half times as much; a light one loses a quarter and still stands out as well as they do (`pictures/c2-stone-players.jpg`). **At night it stays too pale,** because the lift in the shade doesn't follow the hour (`pictures/c2-stone-hours.jpg`). It takes three new front kinds, so a step of the map format, and about 260 steps on the map. The limestone burns out to white in the sun. |
| C3 | Cover at the west team's spawns on the drill field? | **Yes: two grass banks along the field's walks, two hedges by the chapel's front, six spawns moved behind cover** (`draft-c3-banks.json`). It cuts the long view of a new player from 53 to 27 % of the ground at 60 to 100 m. The other choice, a hedge by each spawn, is `draft-c3-hedges.json`. Leaving it as it is is a real choice too. Bot matches with both teams played from both ends: in Elimination the west end has a small edge today (119 rounds to 83), with the banks none (91 to 102); in Capture the Flag neither end has one, today or with the banks. The hedge by each spawn may lean to the east in Capture the Flag (16 matches to 6; 40 don't settle it). What both drafts change there: the east loses a third to four tenths fewer players in the first 30 seconds on the lawn in front of Lantern Hall. EVIDENCE_2026-12-22.md, section 1; `pictures/c3-cover.jpg`. It comes before any new roof. |
| C5 | Lane A's new flagpole: take it for the drill field, and in which colour? | **Yes, in royal purple and white.** It has stone steps and a gilt ball, and it stops a shot; today's pole does not. Purple is one of the campus's two banner colours, it is equally far from both teams' colours, and its white band reads best against the sky. Crimson and gold, the other choice, is closer to the Embers, whose flag stands 4 m away. `pictures/flagpole-new.jpg`, `draft-flagpole-swap.json`. The lead put it to the owner on 2026-12-22 |
| **C4** | **The hour a match starts, DeVarne's court and the lamps** (A7). They belong together, because the lamps burn from 18:22 to 06:00 | **Later. Noon stays until then** (GPT and lane B's lead). First lamps have to light people as they light the ground (LAMP-FADE, a picture comparison by core-feel). Ready for that day: `held-court.jpg`, `held-lamps.jpg`, `night-figures.jpg`, and what each start hour means (EVIDENCE_2026-12-22.md, section 4) |

**Already decided by the owner, so not asked again:** the visible repairs before the rebuild (C1, released 2026-12-22,
step 17); the walks and the floors (C6, released 2026-12-22, steps 18 and 19); the officers' floor (the brief) and the
west wing (the plan's answers) go into Harlan Pryce's rebuild; ways up to the roofs come with the rework (2026-12-11);
the 24-minute day (2026-11-29); the chapel's nave at 3 to 4 tiles, planned at 3 (blueprint, 2026-12-02); the mirrored
corner stays (2026-11-30).

## Holds that stay in force

- Nothing goes on the map before the owner has seen its pictures and said yes. (The old hold, "no new construction before the
  wave 3 rebuild", gave way to the owner's order of 2026-12-23: main buildings first.)
- One building a landing, with pictures to the owner first. Only the owner publishes.
- Performance comparisons keep map blob `380aa6d3161b`.
