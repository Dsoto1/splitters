# St. Jasper's: the plan for the restoration (2026-12-21)

STJ-RESTORE-PLAN, by the campus session under lane B's lead. **Preparation only.** Nothing here is built before the
wave 3 rebuild (docs/MAP_REWORK.md) unless the owner releases a part of it. What is wrong or missing today, and how it
was measured, is in `AUDIT_2026-12-21.md`; the live checklist is `STATUS.md`.

**◆** marks a proposal that is the owner's to decide. Everything else follows from what the owner has already said.

## 1. What binds the work

- **"Leave as is for most part… heavily inspired not perfection remake… fun to play not just remind me of it"** (owner,
  2026-11-30). The layout stays, the mirrored corner included. Where a photo and play disagree, play wins.
- **Main campus only.** The houses, the church and everything south of Tamarack Street are not touched.
- **Shells apart from interiors** (owner, 2026-11-30): the halls become shells; dorm rooms, washrooms, the mess and
  the classrooms come from room fit-outs and prop groups. What those have to hold, counted room by room: `ROOMS.md`.
- **The chapel's widths** are the owner's of 2026-12-02: nave 3 to 4 tiles, aisles about 1, back hallway 1, perhaps a
  2 × 2 room in each back corner. Its real shape comes from the photos, not from the sheet's sections.
- **MapMaker only,** with a committed step list for every landing. No hand edits, no map scripts.
- **One building a landing,** with matched pictures the owner sees first. Only the owner publishes.
- In-game names (NAMES.md), our own crest, nothing of the school's.

## 2. What has to exist first

| Needed | State today | Who | What waits for it |
|---|---|---|---|
| Buildings from parts, saved structures, linked copies | In MapMaker | done | nothing |
| Styles, trim from the style, one storey in another style | In MapMaker (Collegiate Gothic has string courses, plinth, sills, cornice and pilasters) | done | nothing |
| Per-copy changes, Make unique, repeat rules | MapMaker phase 4, not built | lane A | the chapel's matching sides, dorm floors |
| Prop groups | not built (QUEUE) | lane A | every interior |
| Room fit-outs: dorm, washroom, classroom, office, mess | not built (QUEUE) | lane A | every interior |
| MapMaker's memory on this map, fixes 2 to 5 | open; only fix 1 is in | lane A | working on this map in the editor for long |
| A lighter campus stone | not started | lane A, owner's eye | every hall's pictures |
| The pieces in MAPMAKER_REQUESTS.md | asked for in this branch | lane A | named hall by hall below |

## 3. The order

One landing each. The reasons are what the owner asked for first, what frees budget, and what other halls lean on.

| # | Landing | Why here |
|---|---|---|
| 0 | **Visible repairs** ◆ (section 6) | Small, ready, no route changes. Needs only the owner's release. |
| 1 | **The stone and the light** ◆ (section 7) | It changes every picture after it, so it goes before the halls. |
| 2 | **DeVarne** | The owner's next hall ("DeKoven's side"). It holds the most solid blocks (596) while the map is over its block budget, so it frees room for the rest. |
| 3 | **Harlan Pryce and Ravelstone** | Two approved things are missing: the officers' floor and the west wing. |
| 4 | **The Sentinel Chapel** | The owner's own widths, and the worst fault on the map (its east end). |
| 5 | **Wexcombe, the clock tower and Coldbrook Gate** | One joined building; the mess hall's fit-out is the biggest interior. |
| 6 | **Brennock** | Follows the gate it shares; mostly classroom fit-outs. |
| 7 | **Aldergrove** | The long front's tall windows need the chapel's new window first. |
| 8 | **Lantern Hall** | Closest to its photos already. |
| 9 | **Marchbank gym and Tolland pool** | Closest to done; joined, so they go together. |
| 10 | **Grounds and the final pass** | Beds, walks, lamps, plants, pickups, spawns, a performance run, a new menu picture. |

## 4. Hall by hall

Every hall gives back at least what it adds: solid blocks (3,092 of 3,000), prop models (120 of 120), props (1,464 of
1,500) and draws (131 of 136) are all full. "Look from" names views in `viewpoints.json`.

### DeVarne (DeKoven), the admin building

- **Keep:** place, three floors and a basement, the gate tower with its two mirrored stairs, the corner entrance, the
  office look, the roof stair, the sniper on the roof.
- **Change:** the gate tower no longer covers the third-floor windows behind it; paired windows and a lighter wall on
  the north front; the oak out of the entrance's line of sight (in the repair pack); a herringbone walk with lamps to
  the gate tower; the hidden light strip, door name plates and brass stands in the office hall; portraits in the
  frames; the grass strip in the south stair closed.
- **Needs first:** the ground fix in shared code (the 26 cm overhang), office fit-out, prop groups.
- **Play:** the only large roof on the map is reached here alone. A second way up (section 5) goes with this landing.
- **Look from:** `photo/n2-devarne-north`, `photo/n5-gate-tower`, `photo/n1-corner-court`, `around/devarne-*`,
  `inside/devarne-*`.

### Harlan Pryce and Ravelstone (Scott Johnston / Hazelwood), the long dorm

- **Keep:** place and length, three floors, the forward centre with its turrets, the red cone, the arch, spruces and
  banner lamps, the marksman rifle upstairs.
- **Missing today:** its 60 cadet rooms have no washroom at all.
- **Change:** **the officers' floor:** on every floor, in the middle, a straight stair, the officer's door, an office and
  the bathrooms across the hall. **The west wing of photo 18:** low, with large round-arched openings and a dark double
  door. The band of small windows over the arch and the wide bay window on the top floor. Windows on both hall ends.
- **Needs first:** an "Officers' floor" option on the Hall Centre that stands there (the Dorm Office Bay has all its
  parts, for two floors); "End front" windows for the three-floor Stair End Bay; dorm and washroom fit-outs.
- **Play:** the officers' floor gives each long corridor a middle room to break the sight line, and the west team cover
  close to its spawns.
- **Look from:** `photo/p16-pryce-lawn`, `photo/p18-pryce-angle`, `around/pryce-*`, `inside/pryce-*`,
  `close/x33-pryce-arch`.

### The Sentinel Chapel (Noble Victory Memorial Chapel)

- **Keep:** place, the west front with its two turrets, the way in round each side, both spirals, the gallery, the
  organ, the altar, the back rooms and basement, every door.
- **Change:** the owner's widths; five tall traceried windows a side between stepped buttresses; a stone east end in
  place of the white wall; roofs over both spirals; red doors that read from the road, steps and two lanterns at the
  porch; wall lamps, hanging flags of our own and hymn boards in place of the office panels.
- **Room for it:** the nave is 2 tiles wide today and each aisle 1. At 3 tiles, inside the owner's 3 to 4, the chapel
  grows 8 m onto the south lawn, which has the room; the cannon and the end of the chapel walk move with it. Toward the
  road there is only one tile. Three keeps the nave's height in proportion and leaves most of the lawn.
- **Needs first:** repeat rules, a two-storey traceried window with a stepped buttress, chapel lanterns.
- **Play:** the wider nave needs the pews broken by a cross aisle, or it becomes one long shooting lane.
- **Look from:** `photo/n9-chapel-front`, `photo/p4-chapel-lawn`, `around/chapel-*`, `chapel_edge/*`,
  `inside/chapel-*`.

### Wexcombe (Welles), the clock tower and Coldbrook Gate

- **Keep:** the sunk mess hall at 4 m as the owner sketched it, both dorm floors, the bathrooms, the clock tower's
  place, the skyway.
- **Change:** ceiling fans; windows and stone on the blank east end; the bare slab under the street wall; the clock
  tower landing's white edge; planting along the street. A raised landing at the DeVarne end only if a deck of half a
  metre reads well at 4 m ◆.
- **Needs first:** the mess fit-out, prop groups.
- **Look from:** `photo/p15-clock-arch`, `photo/a-aerial-south`, `around/wexcombe-*`, `inside/wexcombe-*`,
  `inside/clock-*`, `inside/skyway-*`.

### Brennock (Stangeland / Cord), the school building

- **Keep:** the fieldstone, the classrooms, the square corner tower, the double door to the skyway.
- **Change:** windows on the blank west end; classroom fit-outs that differ from room to room (science, map room,
  drill manual class) in place of 23 near-identical rooms.
- **Needs first:** the classroom fit-out.
- **Look from:** `outside/o03-brennock-street`, `outside/o04-brennock-court`, `around/brennock-*`, `inside/brennock-*`.

### Aldergrove (Smythe), the dorm by the cairn

- **Keep:** the L shape, the tower front, the round window, the name board, the porch, the railgun upstairs.
- **Change:** the long front's row of tall arched windows between buttresses; steps at the main door; flowers at its
  foot; something to find in the bare lobby.
- **Needs first:** the chapel's window and buttress piece; the dorm fit-out.
- **Look from:** `photo/n3-cairn-aldergrove`, `photo/n4-aldergrove-long`, `around/aldergrove-*`,
  `inside/aldergrove-*`.

### Lantern Hall (Memorial Hall), the library

- **Keep:** the two floors, the red cone, the alcoves, the rows, the trusses, the one spiral, the bench, the glass.
- **Change:** white plaster inside the upper walls; windows or a blind arch on the annex's west wall; mulched beds.
- **Look from:** `photo/p14-grounds-library`, `around/lantern-*`, `inside/library-*`, `close/x19-annex-west`.

### Marchbank gym (Farrand) and Tolland pool (Gerber)

- **Keep:** the court, the arches, the scoreboard, the entrance rooms, the mezzanine, the round tower, the pool deck.
- **Change:** glass block bands high on the long walls, a banner on the end wall, a red padded wainscot; the pool
  link in the hall's own brick; a roof over the pool's spectator stair.
- **Needs first:** the pool's ladder fix in shared code.
- **Look from:** `photo/n12-gym-front`, `around/gym-*`, `around/pool-*`, `inside/gym-*`, `inside/pool-*`,
  `close/x18-pool-link-north`.

### Grounds

- **Entrance:** smaller field stones on the cairn; flowers on its bed.
- **Walks:** each ends at a door or another walk; the low curved wall follows the north walk instead of crossing it.
- **Ground against buildings:** floors meet the lawn (Fit ground to it), no bare slab edges.
- **Planting:** 241 of 4,000 plants are used, the one budget with room. Hedges and beds along the foot of each hall,
  leaf litter under the oaks, a hedge round the quad.
- **Lamps:** the 14 street lanterns in black, and a light at each of the 28 posts, none of which shines today (85
  lights are free). Its cost gets a look on a real machine.

## 5. Ways up, and safer spawns

The owner wants ways up for bots to the roofs and third floors (2026-12-11), in the map's rework. Three quarters of the
roof area has none today. Opening all of it would turn the match into a rooftop shoot-out, so this plan opens a few
roofs and leaves the rest closed.

**Tried on a scratch copy:** DeVarne's south stair already is a "Stair End Bay (3 floors, roof stair)". Putting that
piece in place of the west stairs of Harlan Pryce and Brennock takes 4 steps, no new prop model, 2 props and 16 more
entities. Roof with a way up goes from 1,635 to 3,177 of about 6,600 m². No new traps for bots.

| Roof | Opens | What it sees of the spawns | Proposal |
|---|---|---|---|
| Brennock, over the court | 599 m² | 9 of the west team's 12, from 86 m and more; none of the east team's | open, with the drill field's cover |
| Harlan Pryce | 845 m² | 9 of the west team's 12, **from as near as 31 m**; 1 of the east team's | open only after the drill field has cover: whoever holds it looks down on the west team |
| DeVarne (open today) | 494 m² | 7 of the west's from 138 m, 10 of the east's from 51 m | a second way up, so one stair no longer decides it: a roof stair at Wexcombe's east end |
| Aldergrove | about 615 m² | not measured | for balance on the east side; needs a roof stair in the tower-front bay (lane A) |
| The loft over the chapel's gallery | 69 m² | | the spirals carried up one floor, in the chapel's landing |
| The chapel and the pool | 1,414 m² | | **stay closed:** they overlook the lawn, the road and the drive |

Not tried yet: how bots use the opened roofs, and what a full match does with them. That is part of the landing's checks.

**Spawns come first ◆.** The west team starts on open grass: six of its twelve spawns see 88 % or more of the ground
within 80 m, with cover 8 to 30 m away. Proposed: training cover that belongs on a drill field (low sandbag walls, an
obstacle course wall, hedges), 3 to 8 m from the spawns, placed so no hill or flag can be watched from behind it.

## 6. The repair pack, ready and held ◆

`steps-17-repairs-HELD.json` was run on a scratch copy of the map only. It has 15 steps: 13 moves (four trees, five
shrubs, four lamps off the walks and roads), the hanging armour pickup down to the ground, and the ground raised to
Wexcombe's floor along Tamarack Street. Before and after: `pictures/held-repairs.jpg`.

Checked on the scratch copy: `validate-map` gives the same single warning; navigation has 0 traps and the same islands;
every spawn's route to every flag and hill is unchanged; no budget moves.

It builds nothing and changes no route, so it does not touch the reasons for the hold. It is still held: the flagpole is
the only map edit the owner has released. My recommendation is to release it and land it on its own after the flagpole.

The other visible faults need a shared piece first (MAPMAKER_REQUESTS.md): the chapel's white wall, the three open
stairs, the hall ends, the pool link's brick, the annex wall, the grass in DeVarne's stair.

## 7. The stone and the light ◆

`pictures/audit-2026-12-21-stone.jpg` shows three views under three stones. It is a mock-up in the running game; no
file of the game was changed.

| | In the sun | In the shade |
|---|---|---|
| **A. Today** | good, a little brown | close to black |
| **B. The same rubble,** without its grey tint and with twice the light in the shade (`shadeLift` 0.24) | light buff, near the photos; every stone still shows | brown-buff; windows, buttresses and turrets can be read |
| **C. Dressed limestone** (`core.pbr_limestone`), same light in the shade | burns out to cream-white, the stones hardly show | the clearest, a pale grey |

**Recommended: B.** It keeps the rubble the owner picked, works in sun and shade, and needs no new texture. Lane A builds
it as a lighter finish beside today's stone, not a recolour, because any other building may use the stone. The owner
chooses. Until then a piece's Materials in MapMaker can already show another stone on one hall, without code.

**Time of day.** The whole day in 24 minutes is the owner's choice (2026-11-29) and stays. The map sets no hour to start
from, so it starts at noon and a ten-minute match ends at 22:00 in the dark. ◆ Proposed: start at 08:00, one setting in
MapMaker's Map card. A ten-minute match then runs from morning to 18:00, and a long one still sees the whole day.

## 8. What MapMaker can do now that it couldn't when the campus was built

The campus was finished on 2 December. These came after it, and each has a place here:

| New since then | Where it helps |
|---|---|
| Buildings made of parts, saved structures, linked copies; the Structure Designer | every hall: draw one bay well, repeat it, change it once |
| Styles, and trim that follows the style (string courses, plinth, sills, cornice, pilasters) | every front; it is drawn only, so it costs no solid blocks |
| One storey in another style | Wexcombe's mess hall under its dorms, DeVarne's third floor |
| Roofs from the Build tool: flat, gable, hip, lean-to, cone | the red cones, Lantern Hall's hip, the annex |
| Tall ladders inside, and up an outside wall onto a roof | the gym and clock towers; a second way up where a stair doesn't fit |
| Decks, steps, seats and floor holes | the chapel's altar steps, the pool's upper seats, a raised landing |
| Flatten to an exact height, Ramp, Plateau, brush falloff | the ground against every wall |
| Doorway sill check with "Fit ground to it" | the doors of Aldergrove, the chapel and the gym |
| Rules that paint the ground by slope and height, a plants brush that keeps off paths | worn edges, beds, hedges, leaf litter |
| Weather, clouds, hour of day, map rules and match defaults in the Map card | section 7 |

## 9. What other maps would gain

| Made for the campus | Also good for |
|---|---|
| The better Flagpole (request 1) | parade grounds, town halls, embassies, forts |
| Officers' floor as a room fit-out: office, washroom, stair hall | barracks, hotels, hospitals, schools |
| Dorm, classroom, mess and washroom fit-outs | any school, barracks or prison map |
| Two-storey traceried window with a stepped buttress | the Victorian Gothic sector, churches, castles |
| Closed stone end for the Basement Stair Bay | any cellar with a street end |
| Roof stair as an option on every Stair End Bay | every multi-storey hall |
| A coursed or lighter limestone with shade lift | castles, cathedrals, city halls |
| Black street lantern | Victorian and small-town streets |
| Steps for painting one part, bending a path, and placing a block in the headless tool | every map built from step lists |

## 10. Checks for every landing

1. `pnpm validate-map`, `pnpm nav-audit st_johns` (0 traps), every spawn's route to every flag and hill, flag to flag
   within 5 m of 258 m.
2. The roof and floor survey of the audit, section 6, before and after.
3. Budgets no worse than before (AUDIT, section 8).
4. A bot report on the same seeds before and after, once a route changes.
5. Pictures from the hall's viewpoints above: from the air, from the ground, from inside, at 12:30 and 17:00.
6. The unit tests that read this map, `pnpm prepush`, and the browser flows CI picks.
7. Performance comparisons keep the map revision they started on (blob `380aa6d3161b`).
