# St. Jasper's, capacity and validation: what is counted, measured and checked

Role 4 of the [campus team](../../coordination/2026-12-24-stj-team/README.md): one honest budget for all four roles, and the check every handover passes. Nothing here is on the
map. Times and pictures are this container's (4 cores, drawn in software): they compare two copies, they don't say how fast a phone is.

## Where things stand

| | Result | Page |
|---|---|---|
| **The finished campus**: today, the chapel alone, chapel and front, the whole copy | the chapel and the tennis court are on main; every stage keeps the map's limits; the front has been on the owner's phone: 5 % longer a picture | [finished-copy.md](finished-copy.md) |
| **The game's own tests on it** | seven of 2,873 tests refuse the finished copy, none for a fault in the map; the scorecard, the night gate and the browser flows hold | [own-tests.md](own-tests.md) |
| **The phone test** | **the owner's phone has measured: with the front a picture takes 22.1 ms instead of 21.1, none reaches 33.3.** Nothing speaks against the front | [results](phone/results-2026-12-25.md), [the page](phone/page/README.md), [the zip](phone/README.md) |
| Handover 1, the chapel's outside and the grounds | holds | [page](handover-1-outside-and-grounds.md) |
| Handover 2, the drill field's assault course | holds | [page](handover-2-drill-field.md) |
| Handover 3, the tennis court's fence | holds; it opens the ground to sight | [page](handover-3-tennis-court.md) |
| **Handover 4, the nine front buildings as they will land** | holds: nothing failed, about a tenth more draws than today, 605 of 650 at the dearest of 18 starts at night (five others are over it, as before the front) | [page](handover-4-front-stage.md) |
| **Handover 5, Harlan Pryce as it will land** | holds: no dearer than the front, 607 of 650 at the dearest of 18 starts at night (five others are over it, as on today's map), one small flaw in the west wing | [page](handover-5-harlan-pryce.md) |
| **Handover 6, the gym and the pool as they would land** | holds, not yet approved by the owner: nothing more to draw, flags taken almost three times as often, three starts off the dear east rim; one bare step to mend | [page](handover-6-gym.md) |
| **Handover 7, the walk's 54 small mends and the joined paths** | holds: nothing failed; draws as with Harlan Pryce (High 5 more, from the forest outside the map), the same five starts over 650 at night, ways and matches as before | [page](handover-7-walk.md) |
| **Every start at night** | five of 41, all at the east rim, are over the limit of 650 draws: 654 to 723 with Harlan Pryce (on main), 675 to 736 with the front alone, 656 to 698 before any new building; four with the joined paths (677 to 714), two with the gym (665, 711); CI's gate can't see them | [page](night-starts.md) |
| **One material for our own furniture** (KIT-ONE-MATERIAL) | built for Low, and it holds: the front draws 198 instead of 225 on a phone, main's map 189 instead of 205; no picture takes longer, and they look the same. A patch, not on main yet | [page](one-kit-material.md), [every map](kit-one/by-map.md) |
| Flowers and tufts in squares of 256 m instead of 64 | fewer draws; on main since 24 December | [wide-squares.md](wide-squares.md) |
| **Squares about the map's middle** (MIDDLE-SQUARES) | on the drawing round: Low 4 to 27 % fewer draws by map, High 2 to 6 %; the five dearest night starts at the east rim lie 23 to 53 draws under 650 with the mirror's fix beside it | [middle-squares.md](middle-squares.md) |
| **The same squares on main** | on all 86 public maps that may be opened: Low 13.6 % fewer draws, High 4.0 %; the pictures alike with shadows, in two and four views and after a lost graphics context | [middle-squares.md](middle-squares.md), its last two sections |
| **After the campus round** (26 December) | the kept shadow, the round and the last count at the rim and in the rooms | [campus-round.md](../2026-12-26-stj-capacity/campus-round.md), [last-count.md](../2026-12-26-stj-capacity/last-count.md) |
| The first count, 24 December: where the extra draws come from, and the wash basin that saved nothing | closed | [first-count.md](first-count.md) |

## How a handover is checked

`check.sh <branch or sha> <folder> [--places <places.json>] [steps.json …]` does everything that needs no browser, in one go: counts and limits, the 96 double partitions, model files,
the two old packs, all 1,888 ways of the bots, traps, floors shut off, walks of three body sizes, bodies let loose, headroom. `ALONE="<seed>:<steps.json>"` checks a list on today's map.

| For | Script |
|---|---|
| Draws and triangles at fixed places, pictures | `draws.sh`, `squares.mjs`; which mesh they belong to: `draws-by.ts` |
| Draws at night with 64 players, at chosen starts | `gate-starts.mjs`, `gate-who.mjs` |
| Matches with bots, on the same seeds | `matches.ts` |
| Sight and rounds across a piece of ground | `fence.mts` |
| Whether two models meet bodies and rounds alike | `same-boxes.ts`, `shots.ts` |
| A spot where a body is caught | `spot.mts`, `narrow.mts`, `gap-widths.mts` |

**A saving counts when a measurement improves, not when a counter falls.** A wall moved into a tile is grouping, not speed.
