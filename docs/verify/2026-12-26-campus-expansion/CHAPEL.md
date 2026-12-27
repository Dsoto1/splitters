# The chapel: an open middle aisle and new glass

26 December 2026, St. Jasper's helper session (lane A). Branch `wip/stj-rooms-20261226`, on [the grounds](GROUNDS.md): 020d1b9c7 (the pieces), 69a13beba (the map, step 78). The owner approved it at 17:40 UTC.

**In short: from the front doors one now sees and walks straight to the altar. Gallery, stairs and both side arches are open as before, the outside is the same. It costs three props and nothing else.**

## What is new

- **The middle aisle.** The wall under the gallery has a round-headed way 3.2 m wide, in line with the front doors and the aisle between the pews (2.4 m).
- **Six narrow shield windows,** three on each side of the way, seen from the nave and from the entrance hall. The shields are our own crest, a gold star, four plain fields.
- **The gallery's front:** a dark wooden rail of pointed arches the whole width of the nave, a round clock in the middle.
- **The tall window over the entrance** is figured from inside: a pointed arch over each light, coloured borders, pale diamond panes, stars, lanterns and shields, a round eye on top. From outside it is the old window, piece for piece (a test compares every piece).
- **The crest** hangs on the entrance hall's outer wall now; one sees it from the nave through the south arch.

It is two choices on two pieces: Great Chapel Bay, "Under the gallery: Open middle aisle"; Great Chapel Front, "Great window, inside: Figured glass". Nothing changes on a map that doesn't pick them. Steady colours: nothing glows or blinks.

| Count | With the grounds | With the open aisle | Limit |
|---|---|---|---|
| Solid blocks | 2,921 | 2,921 | 3,000 |
| Props | 1,494 | 1,497 | 1,500 |
| Kinds of prop | 118 | 118 | 120 |
| Lights | 224 | 224 | 256 |
| Draws (MapMaker's bar) | 131 | 131 | 136 |

## The line that is open now

| Seen at eye height | Before | Now |
|---|---|---|
| From the altar's step westwards | 26 m | 198 m |
| From the front doors eastwards | 13 m | 45 m |
| Places outdoors (of 4,215) that see the start in the aisle, `spawn_2919` | 36, at most 93 m away | 333, at most 182 m away |

- **No start moves.** The game passes over a start that a near enemy sees, so I leave it; the matches below say how it went.
- The rockets in the aisle and the prize before the altar are in plain sight of the front doors.
- From the nave one sees 9 other starts through doors and windows, 7 before: `spawn_2897` and `spawn_2904`, both more than 100 m away, are new.

## Checked

| Check | Result |
|---|---|
| Small, standard and large body through the aisle, both side arches, up the gallery's stairs and along it, both ways, walking and running | 192 of 192; least room over a way 2.50 m |
| Bodies let loose for 20 s, 144 small and 144 large | none caught, none shut in (the same before) |
| Bots' ways | 1,888 of 1,888; 36 are 5 to 6.5 m shorter, one is 18.6 m longer (start 2919 to hill 2940: the bot now leaves by the front doors, not through the rooms behind the altar) |
| Bots' traps | 0 |
| Content check, every generated file made again | right, byte for byte |
| Every unit test the change reaches (nearly all: the generated tables changed) | 1,026 files and 12,547 tests green. One was red: `rebed.test.ts` in this branch's old form, red before the chapel too; in the mended form that comes with main it is green |

## Matches with bots

Five modes, two seeds, three minutes each, on the grounds' map and on this one. Averages a match:

| | With the grounds | With the open aisle |
|---|---|---|
| Bots stuck | 20.6 | 24.8 |
| Searches for a way that failed | 0.5 | 0.5 |
| Killed at a start | 0.6 | 0.2 |
| Map covered | 22.4 % | 22.2 % |
| Kills | 68.7 | 72.7 |
| Bots inside a wall | 0 | 0 |

The open line shows no harm in them: fewer bots were killed at a start, not more. Ten matches are too few for finer differences.

## Looked at

Seven places on High and on Low, 15:00, the grounds' map beside this one: [High](chapel-high.jpg), [Low](chapel-low.jpg). And from near on both: the figured window from the gallery, the rail from behind, the shield windows, the crest. They come from this machine's software browser.

- **One flaw found and mended on the way:** the first arch was 3.6 m high, 10 cm more than the hall's ceiling, so its top stones were missing on the nave's side. The arch now ends under the ceiling.

## Not tried

A phone, a real graphics card, the browser tests.
