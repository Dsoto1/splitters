# St. Jasper's: the live checklist

Kept by the campus session (lane B, under the splitters22 lead). Newest state: 2026-12-22. Priority first in each list.
Details: `AUDIT_2026-12-21.md` (what and where), `RESTORATION_PLAN.md` (order and dependencies),
`MAPMAKER_REQUESTS.md` (lane A), `RECHECK_2026-12-21_POOL_AND_CHAPEL.md` (the two shared fixes),
`EVIDENCE_2026-12-22.md` (the measurements behind C2, C3 and the held lists).

## Landed

- [x] **The flagpole** (step 16), **on main since 2026-12-22, 05:41 UTC** (`ec1602666`). 25 Kenney flags out, one in-house
  pole at the drill field's centre, off the road. Both CTF flags, the hills, the banner lamps and the cannon untouched.
  Pictures: `pictures/step16-flagpole.jpg`. Checked: all routes from the 41 spawns unchanged, no new trap for bots,
  budgets no worse, the browser flows `ipad`, `warmvariants2` and `maps` pass, and a new menu picture is in.

- [x] **The visible repairs** (step 17), **on main since 2026-12-22, 06:54 UTC** (`60af06c91`), released by the owner. Four
  trees, five shrubs and four lamps off the walks and roads, the hanging armour down to the ground, the ground raised to
  Wexcombe's floor along Tamarack Street. Nothing built; no spawn, objective or route changed. Pictures:
  `pictures/step17-each-1.jpg`, `step17-each-2.jpg`, `step17-repairs.jpg`.
- [x] The audit, the restoration plan, the viewpoints, the room inventory (`ROOMS.md`), a new menu picture and card.

## A. The campus session can do alone

| # | Item | State |
|---|---|---|
| A1 | The audit, the roof and floor survey, the restoration plan, the viewpoints | done, on main |
| A2 | The visible repairs (step 17) | done, on main |
| A3 | A new menu picture and card, with the official tool (the old one was from 4 November) | done, on main. The tool chose the view: Wexcombe and the clock tower over Tamarack Street. A view of our choosing (MapMaker's Card shot) is a map setting, so it goes with a later map edit |
| A4 | Step lists for each hall's rebuild, tried on scratch copies | **DeVarne drafted** (2026-12-22): `draft-devarne-shell.json` empties it for the fit-outs and frees 342 solid blocks. Not applied; `pictures/devarne-draft.jpg`. Its court is in A7. The other halls as lane A's tools arrive |
| A5 | Two roof stairs (Harlan Pryce, Brennock) from a piece already in MapMaker | tried on a scratch copy: +1,540 m² of roof, no traps; **held** for the rework and C3 |
| A6 | The room inventory for lane A's prop groups and fit-outs (`ROOMS.md`) | done, on main |
| **A7** | **Four held step lists,** tried on scratch copies, in the browser's MapMaker too: **1.** `draft-walks.json`: the walk in front of Harlan Pryce round the low curved wall, and trees, lamps and chain posts off walks and road ends (`pictures/held-walks.jpg`). **2.** `draft-devarne-court.json`: DeVarne's walk in brick, the court's walk whole, two lamps by the gate tower (`held-court.jpg`). **3.** `draft-lamps.json`: a light at each of the 28 lamp posts, on from dusk to dawn (`held-lamps.jpg`). **4.** `draft-floors.json`: no more grass through the floors of DeVarne's north stair and the gym's front hall (`held-floors.jpg`) | **ready, not applied.** They wait for the owner (C4 + C6), who has not seen them yet, and 1 to 3 for `wip/headless-steps` on main. Checks: EVIDENCE_2026-12-22.md, sections 3 and 4 |

## B. Needs another lane

| # | Item | Who | Why it matters |
|---|---|---|---|
| B2 | The pool's ladder and the ground by the chapel (`wip/stj-pool-chapel`), claim STJ-POOL-SEAM; measured again and right at 2a0b2cca5 | core-feel | the pool is a trap today |
| B3 | The jump from the bottom of deep water; the bright line in the clear sky | lane B's lead names a writer | faults on every map |
| B4 | Requests 1 to 9 and 23: the pieces and the shared fix that remove faults seen today | lane A | the chapel's white wall, three open stairs, blank hall ends; hedges and trees drawn too low from far away, on every map. **1 is built** (`wip/kit-flagpole`; C5). **23 is built** (`wip/fix-far-plants`), from `patches/FAR_PLANTS.md`. **2 to 5 and 7 are built** (`wip/campus-pieces`), tried here on a scratch copy (`pictures/pieces-tried.jpg`): 18 solid blocks fewer, no route longer by more than 2 m, no traps. 6 was the map's fault and is in A7. The seven steps for this map are ready and held: `draft-campus-pieces.json`, MAPMAKER_REQUESTS section 3 |
| B5 | Request 18: headless steps for painting a part, placing a light, bending a path | lane A | **built** (`wip/headless-steps`, not on main yet) and tried here on 68 steps. A7 needs it on main |
| B11 | Requests 24 to 26: the ground beyond the map's edge, walks on hilly ground, lamps whose glass glows | the shared drawing code's owner, through lane B's lead | a bright line at the edge on 27 maps (**24 is ready to take: `patches/MAP_EDGE.md`**); grass through walks on 5 maps, 514 m² in the open, most of it on Iron Maw; lamps that light the ground and look unlit |
| B6 | MapMaker's memory fixes 2 to 5 on this map | lane A | long editing sessions |
| B7 | Prop groups, room fit-outs, repeat rules | lane A | every interior of the rebuild |
| B8 | Bots' routes through doors past the 14th | the bots' owner (QUEUE, routing) | the map has 482 openings |
| B9 | A look at the sky by the pool on a real machine | core-feel (QUEUE) | not seen here |
| B10 | Breakable single walls on set pieces (owner, 2026-11-29, a classroom's outside wall) | lane A (QUEUE) | asked for on this map |

## C. Needs the owner

| # | Decision | My recommendation |
|---|---|---|
| C2 | The stone: today's, the same rubble lighter, or a dressed limestone | **The same rubble, lighter, and its trim lifted with it.** It keeps your pattern and reads in sun and shade, on Low and High (EVIDENCE_2026-12-22.md; `pictures/c2-stone-18m.jpg`, `c2-stone-6m.jpg`). The limestone burns out to white in the sun. |
| C3 | Cover at the west team's spawns on the drill field? | **Yes: two grass banks along the field's walks, three hedges by the chapel and Harlan Pryce, six spawns moved behind them** (`draft-c3-banks.json`). It cuts the long view of a new player from 53 to 25 % of the ground at 60 to 100 m. The other choice, a hedge by each spawn, is `draft-c3-hedges.json`. EVIDENCE_2026-12-22.md, section 1; `pictures/c3-cover.jpg`. It comes before any new roof. |
| C5 | Lane A's new flagpole: take it for the drill field, and in which colour? | **Yes, in royal purple and white.** It has stone steps and a gilt ball, and it stops a shot; today's pole does not. Purple is one of the campus's two banner colours, it is equally far from both teams' colours, and its white band reads best against the sky. Crimson and gold, the other choice, is closer to the Embers, whose flag stands 4 m away. `pictures/flagpole-new.jpg`, `draft-flagpole-swap.json`. The lead put it to the owner on 2026-12-22 |
| **C4 + C6** | **The hour a match starts, and the four held lists (A7).** One question, because the lamps burn from 18:22: the start hour decides whether a match sees them. Your 24-minute day stays | **1. Start at 08:00.** A 10-minute match then runs from morning to 18:00. A 15-minute one, which this map suggests for its 12 a side, ends at 23:00 with the lamps on for its last 4 min 37 s. Today's noon start ends at 22:00 or at 03:00. **2. The walks and the floors first** (`held-walks.jpg`, `held-floors.jpg`): repairs, no lights, once `wip/headless-steps` is on main. **3. Then the court and the lamps** (`held-court.jpg`, `held-lamps.jpg`). They look good and hardly change how players see each other; bots do see someone in a lamp's light almost as well as by day. Measured: EVIDENCE_2026-12-22.md, section 4; `night-figures.jpg` |

**Already decided by the owner, so not asked again:** the visible repairs before the rebuild (C1, released 2026-12-22,
step 17); the officers' floor (the brief) and the west wing (the plan's
answers) go into Harlan Pryce's rebuild; ways up to the roofs come with the rework (2026-12-11); the 24-minute day
(2026-11-29); the chapel's nave at 3 to 4 tiles, planned at 3 (blueprint, 2026-12-02); the mirrored corner stays
(2026-11-30).

## Holds that stay in force

- No new construction, shell conversions or route changes before the wave 3 rebuild.
- One building a landing, with pictures to the owner first. Only the owner publishes.
- Performance comparisons keep map blob `380aa6d3161b`.
