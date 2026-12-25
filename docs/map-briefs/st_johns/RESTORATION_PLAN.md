# St. Jasper's: the plan for the restoration (2026-12-21)

STJ-RESTORE-PLAN, by the campus session under lane B's lead. **Preparation only.** Nothing here is built before the
wave 3 rebuild (docs/MAP_REWORK.md) unless the owner releases a part of it. What is wrong or missing today, and how it
was measured, is in `AUDIT_2026-12-21.md`; the live checklist is `STATUS.md`.

**◆** marks a proposal that is the owner's to decide. Everything else follows from what the owner has already said.

## 1. What binds the work

- **"Leave as is for most part… heavily inspired not perfection remake… fun to play not just remind me of it"** (owner,
  2026-11-30). The layout stays, the mirrored corner included. Where a reference and play disagree, play wins.
- **Main campus only, until 23 December 2026.** That day, 20:14 UTC, the owner lifted it for the map's first buildings: the old
  parish church, the hall and the health centre south of Tamarack Street and all the neighbourhood houses get a simple refresh
  with today's pieces, with room for extra touches that serve play. Drafts on a scratch copy, pictures to the owner first.
- **Shells apart from interiors** (owner, 2026-11-30): the halls become shells; dorm rooms, washrooms, the mess and
  the classrooms come from room fit-outs and prop groups. What those have to hold, counted room by room: `ROOMS.md`.
- **The chapel's widths** are the owner's of 2026-12-02: nave 3 to 4 tiles, aisles about 1, back hallway 1, perhaps a
  2 × 2 room in each back corner. Its shape comes from the references, not from the sheet's sections.
- **MapMaker only,** with a committed step list for every landing. No hand edits, no map scripts.
- **One building a landing,** with matched pictures the owner sees first. Only the owner publishes.
- In-game names (NAMES.md), our own crest only.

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

**Changed by the owner on 2026-12-23: the main buildings first, the chapel at their head, the polish afterwards** (rows 0
to 10 below are the first proposal). What each building can take with today's tools, what waits, and the new order:
`BUILDINGS.md`. The chapel is drafted; the halls after it are planned without repeat rules and fit-outs where that works.

One landing each. The reasons are what the owner asked for first, what frees budget, and what other halls lean on.

| # | Landing | Why here |
|---|---|---|
| 0 | **Visible repairs** (section 6) | Small, no route changes. Released by the owner on 2026-12-22 and made: step 17. |
| 1 | **The stone and the light** ◆ (section 7) | It changes every picture after it, so it goes before the halls. |
| 2 | **DeVarne** | The owner's next hall. It holds the most solid blocks (596) while the map is over its block budget, so it frees room for the rest. |
| 3 | **Harlan Pryce and Ravelstone** | Two approved things are missing: the officers' floor and the west wing. |
| 4 | **The Sentinel Chapel** | The owner's own widths, and the worst fault on the map (its east end). |
| 5 | **Wexcombe, the clock tower and Coldbrook Gate** | One joined building; the mess hall's fit-out is the biggest interior. |
| 6 | **Brennock** | Follows the gate it shares; mostly classroom fit-outs. |
| 7 | **Aldergrove** | The long front's tall windows need the chapel's new window first. |
| 8 | **Lantern Hall** | Closest to its references already. |
| 9 | **Marchbank gym and Tolland pool** | Closest to done; joined, so they go together. |
| 10 | **Grounds and the final pass** | Beds, walks, lamps, plants, pickups, spawns, a performance run, a new menu picture. |

## 4. Hall by hall

Every hall gives back at least what it adds: solid blocks (3,093 of 3,000), prop models (120 of 120), props (1,464 of
1,500) and draws (131 of 136) are all full. "Look from" names views in `viewpoints.json`.

### DeVarne, the admin building

- **Keep:** place, three floors and a basement, the gate tower with its two mirrored stairs, the corner entrance, the
  office look, the roof stair, the sniper on the roof.
- **Change:** the gate tower no longer covers the third-floor windows behind it; paired windows and a lighter wall on
  the north front; the oak out of the entrance's line of sight (in the repair pack); a herringbone walk with lamps to
  the gate tower (ready as a held list, in plain brick); the hidden light strip, door name plates and brass stands in the office hall; portraits in the
  frames; the grass strip in the north stair closed (held list).
- **Needs first:** office fit-out, prop groups.
- **Play:** the only large roof on the map is reached here alone. A second way up (section 5) goes with this landing.
- **Look from:** `ref/n2-devarne-north`, `ref/n5-gate-tower`, `ref/n1-corner-court`, `around/devarne-*`,
  `inside/devarne-*`.

**Drafted fully furnished (2026-12-24), not applied: `draft-devarne-rooms.json`, 14 steps, one change** (`CAPACITY.md`). The rooms are
choices of the hall bays now: thirteen offices, each with a purpose of its own (registrar, commandant, records, meeting, waiting,
duty), paintings in six halls, the sixteen cadets' rooms complete. The 14 bays go from 342 solid blocks to 284 and from 150 props to
197. The owner's word for it (24 December, 00:50 UTC): every room one can walk into looks equipped for its purpose, and today's interior is
replaced only by a finished one, in a single change; an empty hall never lands.

**Older drafts on a scratch copy (2026-12-22), not applied** (`pictures/devarne-draft.jpg`):

- **`draft-devarne-shell.json`, 14 steps:** empties the 14 hall bays. Partitions, office fronts, furniture and ceiling
  lights go; walls, windows, roof, turrets and all the stairs stay. It frees 342 solid blocks, 150 props, 14 lights and
  3 prop models, so the whole map falls from 3,092 solid blocks to 2,750, under its limit of 3,000. Every route holds,
  with no traps for bots. **For copies only: it never lands** (the furnished list above changes the bays where they stand).
- **`draft-devarne-court.json`, 21 steps:** the walk along the court front in brick, ending at the terrace; the cobbled
  walk whole across the lawn; two lamps beside the way into the gate tower, lit at night. It needs lane A's new steps
  (request 18), not the fit-outs, so it can land before the hall's rebuild.

What the older draft showed about room fit-outs, should they come: **they have to bring the hall's walls.** The Build tool draws walls
on 4 m lines only, and the walls of these halls stand 1.35 m to either side of one. (Its second finding, 20 solid blocks an office
bay, is overtaken: the furnished offices keep their bays' walls and take no block more than today's.)

Still missing for the rest of this hall's list: requests 16 (the small office things), 20 (groups and fit-outs) and 22 (a bay
with one closed side, behind the gate tower). The paired windows (request 4) are there now, for the roof stair's end; the other
bays of the north front take theirs with the rebuild.

### Harlan Pryce and Ravelstone, the long dorm

- **Keep:** place and length, three floors, the forward centre with its turrets, the red cone, the arch, spruces and
  banner lamps, the marksman rifle upstairs.
- **Missing today:** its 60 cadet rooms have no washroom at all.
- **Change:** **the officers' floor:** on every floor, in the middle, a straight stair, the officer's door, an office and
  the bathrooms across the hall. **The west wing of reference 18:** low, with large round-arched openings and a dark
  double door. The band of small windows over the arch and the wide bay window on the top floor. Windows on both hall
  ends.
- **Needs first:** an "Officers' floor" option on the Hall Centre that stands there (the Dorm Office Bay has all its
  parts, for two floors); "End front" windows for the three-floor Stair End Bay; dorm and washroom fit-outs.
- **Play:** the officers' floor gives each long corridor a middle room to break the sight line, and the west team cover
  close to its spawns.
- **Look from:** `ref/p16-pryce-lawn`, `ref/p18-pryce-angle`, `around/pryce-*`, `inside/pryce-*`,
  `close/x33-pryce-arch`.

**Drafted with a new middle (2026-12-23), not applied: `draft-pryce-hall.json`** (`HALL_PIECES.md`). One set piece holds the whole
middle: the round arch, the band of small windows, the bay window, straight stairs, the officers' homes, offices and washrooms; with
it the low west wing and windows on both blank ends. The owner approved the look as pictured on 24 December, 00:40 UTC, and
placing it, as the third step after the chapel and the first buildings, on 25 December, 02:01 UTC (oversight list).

**Older drafts on a scratch copy (2026-12-22), which it replaces** (`pictures/pryce-draft.jpg`):

- **`draft-pryce-officers.json`, 74 steps:** the officers' floor in the middle of the hall, on all three floors. Of the
  four cadet rooms by the stair one becomes a washroom, one a shower room, and two together an office, so 48 of the 60
  cadet rooms stay. The empty front room on the third floor becomes the officer's quarters, behind a door of its own. A
  wall with shut double doors crosses the corridor; the way on leads round it over the open landing. 21 of its steps are
  skipped since 22 December (they placed pieces the owner wants out of the game). Lane A has written the same list with pieces of our
  own for them (23 December, `docs/coordination/2026-12-23-pryce-draft.md` on `wip/notes-b`): all 74 steps go through on a scratch
  copy, not yet looked at in a page. When the hall is taken up, that list is the one to start from.
- **`draft-pryce-wing.json`, 18 steps:** the low west wing before the hall's end door, with the Build tool: one room of 8
  by 8 m, two round arches to the lawn, a dark double door, a parapet round its roof. The ground is levelled first, and the
  two walks lead to the arches.

**It does what the officers' floor is for:** the longest clear view along the corridor falls from 62 m to 32 m on every
floor. With both lists every way still arrives, the worst 9 m longer, with no traps for bots. They add 18 solid blocks, 14
props and 4 lights, and no prop model. They apply after the held lists too.

What the draft showed about the fit-outs:

- **Thin walls have to come with them.** A block set by hand is at least 20 cm wide; the halls' partitions are 6 and 12 cm.
- **Joining two rooms** needs the partition between them gone first, so a fit-out for an office of two rooms has to take it
  out itself.
- **On the ground floor, set Z before Height.** Typed the other way round, a prop sinks 3 cm into the floor
  (MAPMAKER_REQUESTS.md, "Found while drafting").

Request 11 (the arch in the middle of the front, the band of small windows, the wide bay window) is answered by the new middle's own pieces.

### The Sentinel Chapel

**Step 20** (`steps-20-chapel.json`, 212 steps; `pictures/chapel-2-front.jpg`, `chapel-2-outside.jpg`, `chapel-2-inside.jpg`; the first
version: `chapel-draft-*.jpg`), approved by the owner as pictured on 23 December. Its seven pieces are on main since 24 December
(`9f8429ea4`, `CHAPEL_PIECES.md`); the map step lands by itself. Section 11 says what stands in it and what was checked. The plan it follows:

- **Keep:** place, the west front with its two turrets, the way in round each side, both spirals, the gallery, the
  organ, the altar, the back rooms and basement, every door.
- **Change:** the owner's widths; five tall traceried windows a side between stepped buttresses; a stone east end in
  place of the white wall; roofs over both spirals; red doors that read from the road, steps and two lanterns at the
  porch; wall lamps, hanging flags of our own and hymn boards in place of the office panels. A shrub in front of
  the basement roof's south-west corner (about 28.5, 51), where a pale patch will show once the ground fix is in.
- **Room for it:** the nave is 2 tiles wide today and each aisle 1. At 3 tiles, inside the owner's 3 to 4, the chapel
  grows 8 m onto the south lawn, which has the room; the cannon and the end of the chapel walk move with it. Toward the
  road there is only one tile. Three keeps the nave's height in proportion and leaves most of the lawn.
- **Needs first:** repeat rules, a two-storey traceried window with a stepped buttress, chapel lanterns.
- **Play:** the wider nave needs the pews broken by a cross aisle, or it becomes one long shooting lane.
- **Look from:** `ref/n9-chapel-front`, `ref/p4-chapel-lawn`, `around/chapel-*`, `chapel_edge/*`,
  `inside/chapel-*`.

### Wexcombe, the clock tower and Coldbrook Gate

- **Keep:** the sunk mess hall at 4 m as the owner sketched it, both dorm floors, the bathrooms, the clock tower's
  place, the skyway.
- **Change:** ceiling fans; windows and stone on the blank east end; the bare slab under the street wall; the clock
  tower landing's white edge; planting along the street. A raised landing at the DeVarne end only if a deck of half a
  metre reads well at 4 m ◆.
- **Needs first:** the mess fit-out, prop groups.
- **Look from:** `ref/p15-clock-arch`, `ref/a-aerial-south`, `around/wexcombe-*`, `inside/wexcombe-*`,
  `inside/clock-*`, `inside/skyway-*`.

### Brennock, the school building

- **Keep:** the fieldstone, the classrooms, the square corner tower, the double door to the skyway.
- **Change:** windows on the blank west end; classroom fit-outs that differ from room to room (science, map room,
  drill manual class) in place of 23 near-identical rooms. **Drafted** (24 December): `draft-brennock.json`, by choices of the
  classroom bay, so no fit-out is needed.
- **Look from:** `outside/o03-brennock-street`, `outside/o04-brennock-court`, `around/brennock-*`, `inside/brennock-*`.

### Aldergrove, the dorm by the cairn

- **Keep:** the L shape, the tower front, the round window, the name board, the porch, the railgun upstairs.
- **Change:** the long front's row of tall arched windows between buttresses; steps at the main door; flowers at its
  foot; something to find in the bare lobby. **Drafted** (24 December): `draft-aldergrove.json`, the windows and the main doors; the
  flowers come with the grounds.
- **Look from:** `ref/n3-cairn-aldergrove`, `ref/n4-aldergrove-long`, `around/aldergrove-*`,
  `inside/aldergrove-*`.

### Lantern Hall, the library

- **Keep:** the two floors, the red cone, the alcoves, the rows, the trusses, the one spiral, the bench, the glass.
- **Change:** white plaster inside the upper walls; windows or a blind arch on the annex's west wall; mulched beds.
- **Look from:** `ref/p14-grounds-library`, `around/lantern-*`, `inside/library-*`, `close/x19-annex-west`.

### Marchbank gym and Tolland pool

- **Keep:** the court, the arches, the scoreboard, the entrance rooms, the mezzanine, the round tower, the pool deck.
- **Change:** glass block bands high on the long walls, a banner on the end wall, a red padded wainscot; the pool
  link in the hall's own brick; a roof over the pool's spectator stair.
- **Needs first:** the pool's ladder fix in shared code.
- **Look from:** `ref/n12-gym-front`, `around/gym-*`, `around/pool-*`, `inside/gym-*`, `inside/pool-*`,
  `close/x18-pool-link-north`.

### Grounds

- **Entrance:** smaller field stones on the cairn; flowers on its bed.
- **Walks:** each ends at a door or another walk. The walk in front of Harlan Pryce goes round the low curved wall, and
  four walks come out of the front walls they ran into (done, step 18).
- **Ground against buildings:** floors meet the lawn (Fit ground to it), no bare slab edges.
- **Planting:** 241 of 4,000 plants are used, the one budget with room. Hedges and beds along the foot of each hall,
  leaf litter under the oaks, a hedge round the quad.
- **Lamps:** the 14 street lanterns in black, and a light at each of the 28 posts, none of which shines today (held list,
  `draft-lamps.json`; 201 of 256 lights with DeVarne's two). Whom they show, what they cost to draw and how many lights
  that leaves for the rebuild: EVIDENCE_2026-12-22.md, section 4. **At most 230 in all,** for the sake of phones.

## 5. Ways up, and safer spawns

The owner wants ways up for bots to the roofs and third floors (2026-12-11), in the map's rework. Three quarters of the
roof area has none today. Opening all of it would turn the match into a rooftop shoot-out, so this plan opens a few
roofs and leaves the rest closed.

**Tried on a scratch copy:** DeVarne's north stair already is a "Stair End Bay (3 floors, roof stair)". Putting that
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

**Tried on 25 December,** on copies of the finished campus, twelve matches a form ([page](../../verify/2026-12-25-upper-floors/README.md)): an opened roof alone draws no bot. Thirteen look-outs do (`draft-lookouts.json`), once a bot on a placed
spot may crouch or stand (`patches/placed-posts.patch`), and they need no new stair. The second stair at Wexcombe (`draft-wexcombe-roof-stair.json`) is worth its 4 blocks and 1 prop to people: the roof no longer hangs on one stair.
Brennock and Harlan Pryce stay as the table says.

**Spawns come first ◆.** The west team starts on open lawn. From 60 to 100 m away a new player's body is in view from
53 % of the ground, against 29 % for the east team, and the game's spawn choice looks for enemies within 50 m only.
Proposed: **two grass banks 1.5 m high along the two walks, two hedges by the chapel's front, and six spawns moved to stand
behind them or behind walls that are there already** (`draft-c3-banks.json`). That brings 53 % down to 27 % and leaves the
square clear. All of it is measured on the map with steps 18 and 19: EVIDENCE_2026-12-22.md, section 1. Sandbags are out: the map holds no more prop models.

## 6. The visible repairs, made (step 17)

The owner released them on 2026-12-22. `steps-17-repairs.json` has 15 steps: 13 moves (four trees, five shrubs, four
lamps off the walks and roads), the hanging armour pickup down to the ground, and the ground raised to Wexcombe's floor
along Tamarack Street. Before and after: `pictures/step17-repairs.jpg`.

Checked on the map: `validate-map` gives the same single warning; navigation has 0 traps and the same islands;
every spawn's route to every flag and hill is unchanged; no budget moves.

It builds nothing and changes no route, so it does not touch the reasons for the hold. It lands alone, after the
flagpole.

The other visible faults need a shared piece first (MAPMAKER_REQUESTS.md): the chapel's white wall, the three open
stairs, the hall ends, the pool link's brick, the annex wall.

**Five more lists are tried and held** (2026-12-22). The walks and what stands on them, and the floors with grass in them,
come first; DeVarne's court and the lamps wait with the start hour. These four need lane A's new steps on main. The fifth
leaves a single wall where two bays meet. What each does, with its checks: EVIDENCE_2026-12-22.md, sections 3 and 5. All wait
for the owner.

## 7. The stone and the light ◆

`pictures/audit-2026-12-21-stone.jpg` shows three views under three stones. It is a mock-up in the running game; no
file of the game was changed.

| | In the sun | In the shade |
|---|---|---|
| **A. Today** | good, a little brown | close to black |
| **B. The same rubble,** without its grey tint and with twice the light in the shade (`shadeLift` 0.24) | light buff, near the references; every stone still shows | brown-buff; windows, buttresses and turrets can be read |
| **C. Dressed limestone** (`core.pbr_limestone`), same light in the shade | burns out to cream-white, the stones hardly show | the clearest, a pale grey |

**Recommended: B, with its trim lifted too.** It keeps the rubble the owner picked, works in sun and shade, and needs no
new texture. Compared wall by wall on Low and High in EVIDENCE_2026-12-22.md, section 2: with the stone alone, plinths
and string courses turn darker than the wall in the shade, so the dressed stone needs the same lift. Lane A builds it
as a lighter finish beside today's stone, not a recolour, because any other building may use the stone. The owner
chooses.

**What it takes (looked up on 22 December):** two new finishes alone don't reach the halls' outside walls. A front brings its
own cladding and dressing (`PACK_FACADES` in `geometry.ts`), and neither paint nor a piece's Materials change them; Materials
reach its inside walls, its blocks and its trim. So the lighter stone is three more front kinds beside today's three, and a new
front kind has always been a step of the map format (`migrate.ts`, v27, v42, v46), so that an older page refuses such a map
instead of failing on it. In MapMaker it is then one choice on each of the campus's pieces, a list of about 260 steps that can be
prepared and undone as one.

**Time of day.** The whole day in 24 minutes is the owner's choice (2026-11-29) and stays. The map sets no hour to start
from, so it starts at noon and a ten-minute match ends at 22:00 in the dark. ◆ Proposed: start at 08:00, one setting in
MapMaker's Map card. A ten-minute match then runs from morning to 18:00. A fifteen-minute one, which this map suggests at
12 a side, ends at 23:00 and has the lamps for its last 4 min 37 s.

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
| Stone end, with its doorway, for the Basement Stair Bay | any cellar with a street end |
| Roof stair as an option on every Stair End Bay | every multi-storey hall |
| A coursed or lighter limestone with shade lift | castles, cathedrals, city halls |
| Black street lantern | Victorian and small-town streets |
| Steps for painting one part, bending a path, and placing a block in the headless tool (on main since 2026-12-22) | every map built from step lists |

## 10. Checks for every landing

1. `pnpm validate-map`, `pnpm nav-audit st_johns` (0 traps), every spawn's route to every flag and hill, flag to flag
   within 5 m of 258 m.
2. The roof and floor survey of the audit, section 6, before and after.
3. Budgets no worse than before (AUDIT, section 8).
4. A bot report on the same seeds before and after, once a route changes.
5. Pictures from the hall's viewpoints above: from the air, from the ground, from inside, at 12:30 and 17:00.
6. The unit tests that read this map, `pnpm prepush`, and the browser flows CI picks.
7. Performance comparisons keep the map revision they started on (blob `380aa6d3161b`).

## 11. The Sentinel Chapel (step 20)

**Approved by the owner as pictured, both winding stairs in fieldstone included** (recorded in the oversight list on 23 December
2026, 20:40 UTC). Its seven pieces are on main (24 December, 01:09 UTC, `9f8429ea4`); the map is step 20 of the campus,
`steps-20-chapel.json`, 212 MapMaker steps, and lands by itself. Only the owner publishes. What was measured on main's own map is in
`CHAPEL_PIECES.md`.

This is the final version, the third; what changed since the first is at the end of this section.

**What stands there.** The nave is three cells wide (24 m) with an aisle of one cell (8 m) on either side, five bays long.

- **The front:** two eight-sided stair towers with battlements, a porch between them with red doors and our shield, over it a
  softly pointed window 7.2 m wide and 7 m high in a band of pale stone. A low wall runs from each tower round to the
  aisle's corner, with laurels behind it.
- **Way in:** through the porch into an entrance hall. The nave is entered left and right of a wall, as today, and a tower
  with a spiral stair of rough stone stands on either side.
- **Upstairs:** a landing behind the great window joins both stairs to the gallery, with a block of pews against either side wall.
- **The nave:** five tall coloured windows a side between buttresses, a timber roof on trusses, two blocks of pews with
  gaps across them every 8 m, low arches into both aisles. Each aisle has a window at its west end.
- **The altar end:** a great arch, a raised floor, the altar under the round window, organ, lectern, pulpit, two groups of
  three flags.
- **Behind the altar:** a hall one cell wide straight across, a room of two by two cells in each back corner, and from the hall
  a stair down to a small office and a store.
- **Doors:** the porch; out of the south aisle by the altar; the back door of the hall. The north aisle leads on into the
  office.

**What moves with it.** 20 old pieces go. The chapel reaches 8 m further onto the south lawn and is 8 m longer to the west.
Two walks lead round it, and the cannon, five trees, the laurels, two starts, three pickups and a prize move. The two heaps
of cannonballs by the cannon go (an old kind of prop, two copies). Neither flag nor hill moves.

**Two old kinds of prop make room for the new ones,** so the map stays at its limit of 120. In both corner lounges of
Aldergrove the fireplace and the round rug, pieces of an old pack, give way to our own stone fireplace, on the wall between
the two windows, and our own library rug under the seats. Both stand elsewhere on the map already.

**What was checked on the scratch copy, beside today's map:**

| | Today | With the chapel |
|---|---|---|
| Ways from every start to flags, hills, pickups and mounts | 1,888 of 1,888 | 1,888 of 1,888 |
| Flag to flag | 257.7 m | 257.7 m |
| Traps for bots (`nav-audit`) | 0 | 0 |
| Solid blocks (limit 3,000) | 3,074 | 2,995 |
| Props (limit 1,500) | 1,464 | 1,494 |
| Kinds of prop (limit 120) | 120 | 120 |
| Lights (limit 256) | 171 | 191 |
| Draws | 131 | 131 |
| Eleven matches of Capture the Flag with 24 bots, 4 minutes each: kills | 1,649 | 1,613 |
| … flags taken, brought home | 22, 7 | 25, 4 |
| … killed on arriving | 9 | 3 |

The mean way from a start to a flag or hill grows by 0.5 m. Eight of the 205, from five of the 41 starts, grow by more than 5 m,
the longest by 20 m (starts near the chapel, and east of it, that now walk round its longer side); four get more than 5 m
shorter. **The rocket launcher moves** from beside the altar to the middle of the nave, its ammunition stays in the gallery, the
small health pack in the room below. The way to the rockets is 187 m on average instead of 174: bots come to them from the altar's
end only, as they come into the nave's middle today. `validate-map` has nothing to say any more; the
warning about solid blocks that today's map gives is gone.

The matches are from the final draft, on main `e9ebcaad6`, the same eleven seeds on both maps. No route search failed in any
of the 22, and the server's work a tick is the same (4.0 ms both). The first draft's matches, on an older main, had given 19
flags taken today and 12 with the chapel; now it is 22 and 25. Flags are taken so rarely that eleven matches say nothing about
it either way. The ways are measured on the final draft. The bodies' walks were on the second version; the final one differs from it in the
stone of the turrets' steps, in the ends of the roof over the landing, out of anybody's reach, and in ceiling boards that lie
1 cm lower.

A map of every spot a player can stand on in and around the chapel shows that bots reach the whole ground floor, the hall
and rooms behind the altar, the rooms below, both towers and all of the gallery. The only floor they miss, beside the
roofs, is two narrow gaps across the pews. Players' bodies of all three sizes walked 1,440 ways through it and moved at
random over floors and roofs for minutes; the two shafts and the slit beside the front window that this found are closed
(`CHAPEL_PIECES.md`).

**What changed since the first version:** the front's window (it was 5.1 × 5.8 m), the low walls on both sides alike, the
aisles' west windows, a truer green behind the altar, the gallery's pews (they had cut off its two corners), all walls'
feet (they go into the ground now), the roof behind the two towers, the flat-roofed ends' ceilings, and four battlements
made of fewer blocks. The final draft added the rough stone of the turrets' steps, lane A's wish, and the end of a headroom
warning under the towers' tops.

**On Low, and at night** (`pictures/chapel-2-below-low-night.jpg`). On Low at noon the coloured glass reads and the nave is
clear to play in. At 22:00 on High, with every lamp lit, a player stood 8, 16 and about 25 m away in the nave and in both
aisles and was compared with what is behind them, as for the lamps outdoors (`EVIDENCE_2026-12-22.md`). The numbers are the
distance in lightness: 0 can't be told apart, 100 is black on white.

| | A dark character | A light one |
|---|---:|---:|
| Nave, 8 and 16 m | 23, 24 | 18, 18 |
| Aisles, 8, 16 and 25 m | 7, 8, 8 | 17, 16, 15 |
| For comparison, the campus's walks at night today, 20, 40 and 60 m (Medium) | 7, 7, 7 | 17, 17, 16 |

- **The nave is not too dark to fight in.**
- **The aisles are as dark as the walks outside at night:** a light character shows, a dark one is hard to make out. Each bay's
  wall lamp lights the wall around it, hardly the floor or a player. The pews are nearly black too.
- It stays as it is for now; lighting is held.

**Medium** is lane A's look: 25 pictures from a match on the draft, right.

**Not checked yet:** after the owner's yes the list replayed in the browser's MapMaker, and a phone's cost.
