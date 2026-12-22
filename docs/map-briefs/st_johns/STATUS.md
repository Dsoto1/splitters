# St. Jasper's: the live checklist

Kept by the campus session (lane B, under the splitters22 lead). Newest state: 2026-12-22. Priority first in each list.
Details: `AUDIT_2026-12-21.md` (what and where), `RESTORATION_PLAN.md` (order and dependencies),
`MAPMAKER_REQUESTS.md` (lane A), `RECHECK_2026-12-21_POOL_AND_CHAPEL.md` (the two shared fixes).

## Done on this branch, waiting for its landing

- [x] **The flagpole** (step 16). 25 Kenney flags out, one in-house pole at the drill field's centre, off the road. Both
  CTF flags, the hills, the banner lamps and the cannon untouched. Pictures: `pictures/step16-flagpole.jpg`.
  Checked: all routes from the 41 spawns unchanged, no new trap for bots, budgets no worse, the browser flows `ipad`,
  `warmvariants2` and `maps` pass, and a new menu picture is in.

Landed on 2026-12-21: the step sheets show our own pictures only, with a card for each reference (main, d443c19e7).

## A. The campus session can do alone

| # | Item | State |
|---|---|---|
| A1 | The audit, the roof and floor survey, the restoration plan, the viewpoints | done, on this branch |
| A2 | The repair pack (step 17): trees, shrubs and lamps off the walks, the hanging armour, the ground at Wexcombe | built and checked on a scratch copy, **held** until C1 |
| A3 | A new menu picture and card, with the official tool (the old one was from 4 November) | done, on this branch. The tool chose the view: Wexcombe and the clock tower over Tamarack Street. A view of our choosing (MapMaker's Card shot) is a map setting, so it would go with A2 |
| A4 | Step lists for each hall's rebuild, tried on scratch copies | as lane A's tools arrive |
| A5 | Two roof stairs (Harlan Pryce, Brennock) from a piece already in MapMaker | tried on a scratch copy: +1,540 m² of roof, no traps; **held** for the rework and C3 |
| A6 | The room inventory for lane A's prop groups and fit-outs (`ROOMS.md`) | done, on this branch |

## B. Needs another lane

| # | Item | Who | Why it matters |
|---|---|---|---|
| B1 | Review, check and land the flagpole | lane B's lead | the one released map edit |
| B2 | The pool's ladder and the ground by the chapel (`wip/stj-pool-chapel`), claim STJ-POOL-SEAM; the ground part wants one more condition first (RECHECK, section 2) | core-feel | the pool is a trap today |
| B3 | The jump from the bottom of deep water; the bright line in the clear sky | lane B's lead names a writer | faults on every map |
| B4 | Requests 1 to 9: the pieces that remove faults seen today | lane A | the chapel's white wall, three open stairs, blank hall ends |
| B5 | Request 18: headless steps for painting a part, placing a light, bending a path | lane A | three more repairs could be made at once: the white wall, the 28 dark lamp posts, the curved wall |
| B6 | MapMaker's memory fixes 2 to 5 on this map | lane A | long editing sessions |
| B7 | Prop groups, room fit-outs, repeat rules | lane A | every interior of the rebuild |
| B8 | Bots' routes through doors past the 14th | the bots' owner (QUEUE, routing) | the map has 482 openings |
| B9 | A look at the sky by the pool on a real machine | core-feel (QUEUE) | not seen here |
| B10 | Breakable single walls on set pieces (owner, 2026-11-29, a classroom's outside wall) | lane A (QUEUE) | asked for on this map |

## C. Needs the owner

| # | Decision | My recommendation |
|---|---|---|
| C1 | Release the repair pack (A2) before the rebuild? | Yes. It builds nothing and changes no route. |
| C2 | The stone: today's, the same rubble lighter, or a dressed limestone | The same rubble, lighter (B in `pictures/audit-2026-12-21-stone.jpg`): it keeps your pattern and reads in sun and shade. The limestone burns out to white in the sun. |
| C3 | Cover at the west team's spawns on the drill field? | Yes: sandbags, an obstacle wall and hedges at the edges. It comes before any new roof (RESTORATION_PLAN.md, section 5). |
| C4 | The hour a match starts. Your 24-minute day stays. Today it starts at noon, so a ten-minute match ends at 22:00 in the dark | 08:00: a ten-minute match runs from morning to 18:00. |
| C5 | Take the old step sheets out of the repository's history too? | Your call. It means rewriting `main`, which every session and checkout would feel. |

**Already decided by the owner, so not asked again:** the officers' floor (the brief) and the west wing (the plan's
answers) go into Harlan Pryce's rebuild; ways up to the roofs come with the rework (2026-12-11); the 24-minute day
(2026-11-29); the chapel's nave at 3 to 4 tiles, planned at 3 (blueprint, 2026-12-02); the mirrored corner stays
(2026-11-30).

## Holds that stay in force

- No new construction, shell conversions or route changes before the wave 3 rebuild.
- One building a landing, with pictures to the owner first. Only the owner publishes.
- Performance comparisons keep map blob `380aa6d3161b`.
