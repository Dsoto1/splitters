# St. Jasper's: the live checklist

Kept by the campus session (lane B, under the splitters22 lead). Newest state: 2026-12-22. Priority first in each list.
Details: `AUDIT_2026-12-21.md` (what and where), `RESTORATION_PLAN.md` (order and dependencies),
`MAPMAKER_REQUESTS.md` (lane A), `RECHECK_2026-12-21_POOL_AND_CHAPEL.md` (the two shared fixes),
`EVIDENCE_2026-12-22.md` (the measurements behind C2 and C3).

## Landed

- [x] **The flagpole** (step 16), **on main since 2026-12-22, 05:41 UTC** (`ec1602666`). 25 Kenney flags out, one in-house
  pole at the drill field's centre, off the road. Both CTF flags, the hills, the banner lamps and the cannon untouched.
  Pictures: `pictures/step16-flagpole.jpg`. Checked: all routes from the 41 spawns unchanged, no new trap for bots,
  budgets no worse, the browser flows `ipad`, `warmvariants2` and `maps` pass, and a new menu picture is in.

## Done on this branch, waiting for its own landing

- [x] **The visible repairs** (step 17, released by the owner on 2026-12-22). Four trees, five shrubs and four lamps off
  the walks and roads, the hanging armour down to the ground, the ground raised to Wexcombe's floor along Tamarack
  Street. Nothing built; no spawn, objective or route changed. Pictures: `pictures/step17-each-1.jpg`,
  `step17-each-2.jpg`, `step17-repairs.jpg`.
  Merged onto the landed flagpole (`1ad397e02`) and checked there: the pre-push check (1,654 tests), the build and the
  same three browser flows pass; collision, routes, traps and budgets as before. The menu picture was taken again and
  shows the same view, so it stays. One bot test that plays on this map needed a longer match (its own commit).

## A. The campus session can do alone

| # | Item | State |
|---|---|---|
| A1 | The audit, the roof and floor survey, the restoration plan, the viewpoints | done, on this branch |
| A2 | The visible repairs (step 17) | done, on this branch |
| A3 | A new menu picture and card, with the official tool (the old one was from 4 November) | done, on this branch. The tool chose the view: Wexcombe and the clock tower over Tamarack Street. A view of our choosing (MapMaker's Card shot) is a map setting, so it goes with a later map edit |
| A4 | Step lists for each hall's rebuild, tried on scratch copies | **DeVarne drafted** (2026-12-22): `draft-devarne-shell.json` empties it for the fit-outs and frees 342 solid blocks; `draft-devarne-outside.json` adds two lamps by its gate tower (its brick walk waits for request 18). Not applied; `pictures/devarne-draft.jpg`. The other halls as lane A's tools arrive |
| A5 | Two roof stairs (Harlan Pryce, Brennock) from a piece already in MapMaker | tried on a scratch copy: +1,540 m² of roof, no traps; **held** for the rework and C3 |
| A6 | The room inventory for lane A's prop groups and fit-outs (`ROOMS.md`) | done, on this branch |

## B. Needs another lane

| # | Item | Who | Why it matters |
|---|---|---|---|
| B1 | Check and land the visible repairs (step 17) | lane B's lead | the flagpole (step 16) is on main; the repairs are merged onto it and tried there |
| B2 | The pool's ladder and the ground by the chapel (`wip/stj-pool-chapel`), claim STJ-POOL-SEAM; measured again and right at 2a0b2cca5 | core-feel | the pool is a trap today |
| B3 | The jump from the bottom of deep water; the bright line in the clear sky | lane B's lead names a writer | faults on every map |
| B4 | Requests 1 to 9 and 23: the pieces and the shared fix that remove faults seen today | lane A | the chapel's white wall, three open stairs, blank hall ends; hedges and trees drawn too low from far away, on every map. **1 is built** (`wip/kit-flagpole`; C5). **23 is built** (`wip/fix-far-plants`), from `patches/FAR_PLANTS.md`. **2 to 7 are claimed** (`wip/campus-pieces`); which copies here take what is ready and held: `draft-campus-pieces.json`, MAPMAKER_REQUESTS section 3 |
| B5 | Request 18: headless steps for painting a part, placing a light, bending a path | lane A | **built** (`wip/headless-steps`, not on main yet). The 28 dark lamp posts, the curved wall and DeVarne's brick walk can be prepared as held step lists now; the chapel's white wall comes with request 2 |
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
| C4 | The hour a match starts. Your 24-minute day stays. Today it starts at noon, so a ten-minute match ends at 22:00 in the dark | 08:00: a ten-minute match runs from morning to 18:00. |
| C5 | Lane A's new flagpole: take it for the drill field, and in which colour? | **Yes, in royal purple and white.** It has stone steps and a gilt ball, and it stops a shot; today's pole does not. Purple is one of the campus's two banner colours, it is equally far from both teams' colours, and its white band reads best against the sky. Crimson and gold, the other choice, is closer to the Embers, whose flag stands 4 m away. `pictures/flagpole-new.jpg`, `draft-flagpole-swap.json`. The lead put it to the owner on 2026-12-22 |

**Already decided by the owner, so not asked again:** the visible repairs before the rebuild (C1, released 2026-12-22,
step 17); the officers' floor (the brief) and the west wing (the plan's
answers) go into Harlan Pryce's rebuild; ways up to the roofs come with the rework (2026-12-11); the 24-minute day
(2026-11-29); the chapel's nave at 3 to 4 tiles, planned at 3 (blueprint, 2026-12-02); the mirrored corner stays
(2026-11-30).

## Holds that stay in force

- No new construction, shell conversions or route changes before the wave 3 rebuild.
- One building a landing, with pictures to the owner first. Only the owner publishes.
- Performance comparisons keep map blob `380aa6d3161b`.
