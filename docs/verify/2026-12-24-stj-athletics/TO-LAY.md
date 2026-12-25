# The Athletics lists that are ready, for whoever lays them

25 December 2026. Everything here waits for the owner's yes, except the Harlan Pryce walk. No new lists come from this session: Harlan Pryce's dorm floors and what follows are lane A's.
"The campus scripts" are `docs/map-briefs/st_johns/scripts/` on `claude/cool-allen-ckicpb`; "here" is this folder on `wip/stj-athletics`. Each script stops and has written nothing if the lists do anything else than what was checked, and asks for the owner's words in `OWNER_YES`.

| In this order | Command, in a checkout of main | Own number | What must be on before |
|---|---|---|---|
| Harlan Pryce, the walk (231, with the belfry's posts) | campus scripts, `CEILINGS=no landing.sh <checkout> prycewalk` | `552fbaa402e9` | `walk` (on main) |
| The gym and the pool | campus scripts, `FLAG=no MAPLES=no landing.sh <checkout> gym` (or `yes`; the script says what each is) | `4863770b2758` or `1727aae1be2b`; the choices have their own, in `landing-own.tsv` | nothing of mine |
| Three starts and a pickup down to the ground | campus scripts, `landing.sh <checkout> starts` | `3d0c296c411f` | the front buildings (on main) |
| Washrooms and indoor places, thirteen lists in one | here, `scripts/landing-indoors.sh <checkout>` | `735fb010ca83`, the porch's step `20b562d8a53b` | the gym |
| The washstands two by two | by hand, five steps: [SINKS.md](SINKS.md), "What to take". First `patches/washstand-pair.patch` and `pnpm content:rebuild`, then `steps-washstand-pairs.json` | none | the patch. Without it the first step stops |
| Harlan Pryce's stair halls | by hand: `SEED=233`, `steps-pryce-stair-halls.json` with `tools/maps/apply-steps.ts` | `d0716a4b1196` | the washstand pairs: it needs 12 props, and with all other lists on the map one is free |

**Stays out:** list 232, the three hidden lamps (the lead, 25 December, 20:09 UTC).

**For lane A, no list:** `patches/hall-doorway.patch` and `patches/stair-floor-test.patch` fit today's main; `patches/room-ways.patch` goes on after the campus session's `teacher-desk.patch` ([OPENINGS.md](OPENINGS.md)).

**Rehearsed on 25 December, 20:26 to 20:31 UTC,** in a throwaway checkout of main `811eeb23c`, one after the other: `backdoors`, `prycewalk`, `gym` (both choices no), `devarne`, `landing-indoors.sh`, then the stair halls. Every script found its number.
Not in this rehearsal: `starts`, and the washstand pairs, for which I had not built the piece there; without it they stop, as they should. The pairs were checked on the common copy with their tests (SINKS.md). The number of the stair halls I worked out on this one map only.
