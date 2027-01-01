# Atomic Court moves to The Cul-de-sac: what it needs

**Built, 15:05 UTC: `wip/atomic-court-moved` 79d58ae964, from main 5ca2933558. Waits for the owner having played The Cul-de-sac.** One line in `MOVED_MAPS`, Deathmatch Classics' first map, the flows `hostcontrols` and `hostfriend` on Twin Spires, the count in `mapCategories.test.ts` (Modern 34), a changelog line.

Built page: a kept match, favourite, recent map and saved setup on Atomic Court name The Cul-de-sac; 6 a side, 36 players, a 27-player Deathmatch and Zombies each start there with the same mode and number. A joiner whose host is still on the page before plays Atomic Court with them. Both flows pass; 1,041 tests in 63 files pass with the new count. Not checked: stars, searches, a Host Service set to it, the map tour.

Prepared only. To be built on `wip/atomic-court-moved`, from main, after The Cul-de-sac has landed; it goes in once that map has stood on main and the owner has had it in hand.

**The change:** `atomic_court: 'maple_court'` in `MOVED_MAPS` (`packages/shared/src/map/retired.ts`). The file `maps/atomic_court.json` and its picture stay; taking the line out brings it back.

| Where | What it needs |
|---|---|
| `movedMaps.test` | nothing: it reads the table, and both conditions hold (below) |
| `maps/rotations/deathmatch_classics.json` | first entry becomes `maple_court`. No double: the list has no other |
| `hostcontrols` (`e2e/run.mjs` 38747 to 38752) and `hostfriend` (38866 to 38878) | pick another map: the picker no longer shows this one. Twin Spires is light (31 KB against 179) and its flows are short; both flows played once on it |
| `e2e/flowMap.mjs` 83 | the line goes to that map |
| `rotation.test` 93 to 94 | passes `atomic_court` through `validateRotation`, which will answer `maple_court`: another id there. **My earlier page said "nothing" for this file: wrong.** The other places use `MapRotation` alone: run and see |
| `zombies.test` 167 | reads the file itself: stays |
| `paintLooks.json`, `soundPass2.test`, `inspirations.ts`, the card picture | the file stays, so they stay |
| `CHANGELOG.md` | one line |
| `packages/server`, `infra` | nothing |

**Modes and sizes** (read with `mapPlayerCaps`):

| | Atomic Court, recommended and most | The Cul-de-sac |
|---|---|---|
| Team modes (Team Deathmatch, Capture the Flag, King of the Hill, Elimination, Fort Wars) | 12, 36 | 12, 48 |
| Deathmatch, Roulette, Last Man Standing | 9, 27 | 12, 42 |
| Zombies | 12 | 16 |

Every mode is there, each for more players. So a setup kept with 27 or 36 players fits and should keep its number; it is just no longer a full house. To be seen in the page, not only read.

**To check when built:** what players kept (star, Recent, Play again, setups at 27, 36 and for Zombies), both maps starred before (one star after), searches for "Atomic Court", a joiner on the new page with a host still on Atomic Court, a Host Service told to play it, the map's tour, the two flows.
