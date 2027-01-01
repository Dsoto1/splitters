# Panes for built houses: a design page (1 January 2027)

Nothing is built for the game. Read on main 28db6d6aa9; the numbers come from a scratch copy of St. Jasper's with panes put in by a script (`trial.mts.txt`). `brick-house.jpg`: today, and with panes.

**In short:** it can be done without a new map field or format number. My pick: new buildings get panes by themselves; a building already on a map stays as it is, also when it is edited, until its maker presses "Glaze windows".

## What there is

- docs/MAPMAKER_BUILD_TOOL.md says windows are unglazed in phase 1, "glass per edge comes with styles, phase 3". Styles have come since; glass for buildings has not. `deriveBuilding` makes no pane, and a glazed tile is refused when it is turned into a building ("Glazed windows come with phase 3").
- Everything a pane needs is on main: a building is stored as ordinary parts, a block part may be `glass: 'breakable'`, and St. Jasper's plays 80 such blocks today besides 382 panes in tiles.
- Only St. Jasper's has such windows among the shipped maps: 12 buildings, 108 window sides, 136 panes (pairs and classroom rows have several).

## How a window gets its pane

`deriveBuilding` adds a glass block part, 6 cm thick, in each opening of a window style (`GLASS_EDGE_STYLES`, `windowOpenings`), in the middle of the wall. It is the set pieces' pane: it stops people, lets a shot through at 80 % and breaks at the first hit.

In the trial all 136 panes stand in their windows, one shot breaks each, and the way is open after it. The map loads and validates without an error.

| Way | Format number | Old maps | Verdict |
|---|---|---|---|
| **A. A part of the building** | none | keep their stored parts | **my pick** |
| B. Worked out when a match loads | none | all change at once, and an older page counts the map's things differently from the host: wrong things break on its screen | no |
| C. A choice stored on each window | yes, a new field | unchanged | only if single windows need bulletproof glass |
| D. Loose Glass Panels set by a button | none | unchanged | panes stay behind when the house moves |

**On and off without a field:** a building already keeps a list of parts left out by hand (`hide`, by address). A pane gets an address of its own, such as `0:glass:0,0.S`, which the format's rule for addresses allows. An old building edited for the first time has its panes put on that list, so an edit never glazes a house unasked. "Glaze windows" takes them off; one window can be left open the same way.

## What it does

| | Today | With 136 panes |
|---|---|---|
| Panes the match keeps | 462 | 598 |
| A tick, 32 bots, three rounds | 3.24, 2.98, 2.43 ms | 2.87, 3.23, 2.69 ms: no difference to see |
| Of it, glass | 10 µs | 13 µs |
| State sent to whoever joins | 10.2 KB | 12.0 KB |
| Glass meshes in view round the 12 houses, middle / most | 8 / 18 | 18 / 45, of about 200 / 590 things in view |
| Map file | 747 KB | 776 KB |
| Largest building | 66 parts | 86 (1,024 allowed) |

- **Breakables budget:** 80 → 216 of 1,024, since glass blocks count and tile panes don't. The softer warning "over 150 breakable or moving blocks" appears; panes should be left out of that count, as tile panes are.
- **Shots:** every shot looks at every standing pane. That is in the 13 µs, but few shots fell in the trial (at most one pane broke in 24 s). A heavy fight was not measured.
- **Bots:** they don't walk through windows today. They notice people behind glass more slowly and hear less through it, as elsewhere. One thing to mend first: only 14 openings on a map get a mark that keeps routes off them while shut, in the map's order, and panes take places there though nobody walks under a window. On St. Jasper's all are glass already, so nothing changes; on a map with a house and a board barricade the panes could push the barricade out. Glass should come last in that list.
- **Players:** a house's windows are no longer a silent way in or out, until somebody breaks one. Glass comes back next round unless the map says sooner.
- **An older page:** plays it right, since glass blocks in buildings' parts are nothing new to it. An older MapMaker shows the panes, but drops them when it edits that house.
- **Window bars:** they are part of the wall's trim and stay when the pane breaks; on set pieces they go with it. They stop nobody. Better later, in drawing only.
- **MapMaker** draws each glass block as a mesh of its own: up to 136 more on St. Jasper's. Play draws them together.

## Risks to test

1. Paint and left-out parts are found by address or number, and older rules of derivation are told apart by comparing parts. Panes go last, and today's unglazed buildings become one more "age" of the rules, as domes did yesterday.
2. A wall left to a neighbour (two houses side by side) must not get two panes.
3. Arched windows: the pane is a rectangle; its corners should vanish in the wall. Not looked at closely.
4. A breakable wall with a window takes tile panes along; for a building's pane that link does not exist.

## Smallest first step

One commit in shared code, nothing visible on any map: `deriveBuilding` makes panes for a building made new, unglazed ones are recognised and keep their open windows through an edit, and glass goes last among the openings. Tests: every shipped and coverage map expands to the same parts as before; a new house's windows stop a body and break; an edited old house stays open. Then the "Glaze windows" button, then St. Jasper's houses, if the owner wants them closed.

**For the owner to decide:** whether houses on St. Jasper's should have glass at all, since it shuts their 108 windows to anyone climbing through until the glass is broken, and whether new houses should have it by themselves.

Not tried: a real graphics card, a phone, players online, a fight with many shots, fog and night.
