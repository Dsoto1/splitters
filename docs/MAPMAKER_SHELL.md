# MapMaker's shell (MapMaker 2a: one grid and the shell)

What MapMaker 2a changed round the view (docs/QUEUE.md "2a One grid and the shell"; docs/EXPERIENCE_REVIEW.md 7.1,
8 and 9, answers 2, 3, 4 and 8). Nothing here is stored in the map: old maps load and play the same, and no map
format number changed.

## One grid, with names

- The **4 m bay grid is always on**, on the storey being edited; every second line (the 8 m tile) is stronger. View →
  Grid says "always" and can't be turned off (a browser that kept "grid off" from before shows it anyway). Full grid
  and Snap are as before.
- **Every bay has a name**: a row letter and a column number, "C4" (shared `editor/bayNames.ts`). Rows run from the
  map's north edge (A, B … Z, AA, AB …), columns from its west edge (1, 2 …). The edges are the playable boundary
  (the map's bounds, else its terrain); a map with neither (a sky map without a boundary) names the 40 × 40 bays round
  the middle. Bays outside have no name ("Outside the map").
- Where the names show: the column numbers along the north edge and the row letters along the west edge, in the view
  (every second bay, one atlas mesh, `edBayNames`) and in Plan view's margins; the status bar's **Bay C4** under the
  pointer; the pointer tag on the level ("Ground · C4"); the hover card ("bays C4 to D5" for a tile's cell, a
  building's bay); the Build tool's preview ("6 × 4 bays · 24 × 16 m · C4 to H7"); Plan view's scale bar ("· 5 bays");
  the counts start with the map's size ("40 × 40 bays · 160 × 160 m").

## New maps start with parts

- New map has **Start with**: *A room of parts* (the default: a 2 × 2-bay Room with a door in its south wall, made with
  the Build tool's own commands, round the spawn) or *An empty site* (the ground and the spawn). No tile room any more.
- MapMaker opens Build on **Parts**; Tiles is still a tab of Build.

## The File menu

One **File** button in place of the six file buttons (`fileMenu.ts`); the items keep the old ids:

| Item | What it does |
| --- | --- |
| New map… | the New map screen |
| Open… | saved maps, drafts and templates |
| Save (Ctrl+S) | the **first Save asks the name** (a dialog, the name pre-filled; a new name is one undoable rename); a saved map saves at once |
| Versions… | the map's last ten saves, Restore on each (a map never saved says so) |
| Export file / Import file… | as before |
| Play with friends… | saves the map (asking its name the first time; refused while it has errors), then the menu's Match Setup opens on it set to **Host online** (a join code and an invite link) |
| Publish… | the owner only |

## Test leaves the workspace bar

- The workspace tabs are Build, Props, Gameplay, Logic, Environment and Paths.
- **▶ Play test** (F5) and **▶ Here** (Shift+F5) stay on the top bar; Play test's **▾** holds its size (Recommended: the map's saved teams, or you and the bots picked; Custom size: so many per team, or in all, for the next test only, `playTestSize.ts`), the bots and their skill.
- **Bot test** is View → Bot test (and the tool bar's ⋯ menu); **Plan view** is View → Plan view, K, the ⋯ menu and
  the Plan button on the level strip.
- **Measure** is on Build's and Gameplay's tool bars, **Notes** and Bot hints on Gameplay's (a bar stays at ten tools for a laptop); every tool is also in the ⋯ menu.

## The Map card

Map settings became the **Map card** (the title, the rail's Map entry, the empty inspector's "Map card…"): the same
fields, moved into five folding sections (each remembered in this browser; About open at first):

1. **About**: name, description, category, size ("Built on" bays · storeys), picture, card shot, notes.
2. **Modes and players**: mode, also offered, team setup, players, players by mode.
3. **Rules**: weapon set, combat rules, bots, everything breaks, physics (gravity, falls), boundary.
4. **Look**: Structure and Ground themes, sky, time of day and weather, blood.
5. **Saves and publishing**: Versions, Export, Play with friends, Publish (owner); the map ID, tier and test map.

## A refused edit, in words
Every edit has a label, the one the undo list shows: something done ("Move", "Add team") or the name of a thing ("Building
plinth", "Stair type"). When an edit is refused the message is a right sentence for both: "Can't move: …", and "Building
plinth: nothing changed. …". What a label says after a colon ("Wall: Window") is left out. One function makes the words
(shared `editor/commands.ts` `refusalWords`; `EditorApp.run` and the Paths tool use it). A new label starts with a word of
our own, never with a name out of the map ("Turn House"). A first word that isn't in the function's list of deeds reads
right by itself, so nothing needs listing. Only a thing whose first word is in that list needs its own line in the
function, as "Set piece" has.

## Problems as pins

Each problem with a place on the map (its tile, thing or structure) is a **numbered pin** over the view, the number it
has in the Problems list (where pinned rows show their number in its colour; a thing with several problems has one pin, "2, 3", coloured by the worst); a click (with Select in hand; other tools reach through the pins to what they build or paint) selects and
frames it, as the list's row does (`problemPins.ts`). Map-wide problems have a number but no pin. Pins show for the level being edited
and below, not in Plan view or the Structure Designer, at most 40. They are steady badges (Reduce flashing: nothing
blinks or pulses), editor-only, never in play. View → Problems as pins turns them off (remembered in this browser).

**What an error holds back.** Test, a bot test run, the spawn check and Play with friends are refused while the map has
an error, in the first one's words. The map's own errors are worked out on the spot. Navigation's come from its check,
about a second after the last edit: if only they stand in the way, and that check looked at the map before the last edit,
the map is checked again at once, and what was asked for starts by itself once the answer is clean ("Checking your last
edit first…"; the next edit drops it: `EditorApp.errorsFor`, `MapChecks.askAgain`).

**In the ground.** A pickup or a player start more than 5 cm under the ground is a problem of its own, with how deep it
lies ("Pickup 26 lies 38 cm under the ground"; `pickup.buried`, `spawn.buried`, shared `editor/buried.ts`). The check goes
by the ground as MapMaker shows it, so it also names what the ground was raised over later. What stands in a tunnel or a
cellar isn't named: the ground is cut away there, or a floor right under it carries it. Our own maps' list, with what lies
in floors and walls (the check doesn't ask about those): docs/reviews/2026-12-23-buried-things.md.

## Tests

The e2e flow `editorshell` checks the new map's start, the bay names (status bar and view), the File menu's Save
naming and Versions, Play test's ▾, the Map card's sections and the pins. Flows written for the old tile starter get
it from `newMap(page, size)` (an empty site plus the one `core.room` tile, as old maps still have); `newMap(page,
size, { start: 'room' })` makes the new start.

# MapMaker 2b: Adapting

A building of parts adapts to its footprint (docs/QUEUE.md "2b Adapting"; map format **v65**). Each part a building
has comes from a rule over its bays, walls and openings (shared `editor/building.ts` `deriveBuilding`, now returning
each part's rule; `editor/buildingShapes.ts` the shapes; `editor/adapting.ts` the rules' words, "Why this shape?" and
the checks). **Old maps load unchanged**: a building's stored parts are what is played until that building is next
edited (the v63 → v65 step changes nothing), and the hover says so ("drawn before MapMaker 2b").

## The rules

- **Corners**: the posts where walls meet (B2b's; the switch is the Posts row's None).
- **Ceilings**: a room's ceiling (the storey above's floor, else a roof slab). Switch: Ceilings off leaves the rooms open
  to the sky (or to a roof over them).
- **Roofs from the footprint**, the building card's Roof: Flat (with a parapet), None, **Gable**, **Hip**, **Lean-to**
  and **Dome** (the `cone` kind). One roof over each rectangle of the top storey's roofed bays; the gable's ridge runs
  along the longer side, the lean-to rises to the north or east, a square hip is a pyramid. 35° (a lean-to 25°), its top
  always under a storey (rise at most 3.5 m), everything inside the outline (no eaves past the footprint). A **solid
  wedge**: courses of 0.5 m fill it under a tilted skin (0.25 m), with barge boards and a ridge cap, so nothing stands
  inside it and shots stop in it. Under a gable's and a lean-to's skin lies a **lining** of the wall's material, as deep as
  the courses' steps, and a last strip closes a lean-to's high wall, so no end is open; it shows as a band under the
  boards. (Until 2026-12-24 both were missing: under the boards one looked, and shot, through the roof. A building saved
  before is drawn as it was until its next edit: `deriveStored`. Courses that reach up into the skin would not do: the
  level is drawn a hair behind what stands on it, on a slope by about a pixel's depth (`LEVEL_DEPTH_BIAS`), and what lies
  3 cm under a roof's top shines through it from 20 m on.) The boards are cut square to the slope; what that leaves open at
  the eaves, and the skin's end at a lean-to's high wall, an upright block at each end covers, **drawn only** and in its
  board's look (`boardEnds`; docs/MAPMAKER_DRESS.md, "Look only"; 2026-12-25).
  Where the skin ends the courses show (a gable's two ends; a
  lean-to's two ends and its high side): that is wall, so a gable's and a lean-to's courses take the **walls' material**
  (the look's `stone`, the card's Materials), not the roof's (step 3.0 of docs/MAPMAKER_DRESS.md, 2026-12-12). A hip's
  are all under its skin and keep the roof's. A building drawn before 3.0 keeps its roof-coloured ends until its next
  edit redraws it.
  A **hip's** slopes narrow upward, and there are only boxes to lay them with: up to twelve strips a side, about half a
  metre deep each, as wide as the slope is a little over their middle, cut from one slab so that their tops lie in one
  plane (`slopeStrips`: laid one by one on whole millimetres, their edges showed as rows of dots on a light roof). Four
  **boards** run up its hip lines over the strips' corners, the ridge's **cap** (a pyramid's is a square on its tip) takes the boards' upper ends, and a flat
  **foot** out to the outline shuts the slit under the skin at the eaves; the boards' lower ends are closed like a
  gable's (`hipLines`, `boardEnds`; 2026-12-25). Until then there were four strips a side, as wide as the slope is at
  their lower edge: their corners stood out along every hip line like the teeth of a saw, by a metre on a house 8 m deep.
  A house saved before keeps its roof until its next edit; its paint then goes on by place (`roofsKept`): each strip takes
  the colour of the one that lay at its height on its side, the boards the cap's, the foot a lowest strip's. No new engine primitive: tilted blocks (`pitch`, `roll`) the map already has, so physics, the navmesh
  and the faces are as for any block. A pitched roof has no parapet; the dome keeps the drum's.
- **Fitted stairs** in **sockets** (the Build tool's Stair parts: Stair, L stair, U stair, Spiral stair, Ramp, Ladder;
  R turns them). Every flight is 3 m wide (a bot's navmesh keeps 0.8 m off each edge):

  | Kind | Socket | Stepped onto from | Arrives |
  | --- | --- | --- | --- |
  | Straight, Ramp | its bay and the next (1 × 2) | the bay behind its first step | past its top (else beside it) |
  | L | 1 × 2 and the bay right of the top (3 bays) | the bay behind | right of its top bay |
  | U | 2 × 2: up its bay, back down the one to its right | the bay behind | behind where it comes back down |
  | Spiral | 2 × 2 round their shared corner, ¾ turn | the fourth bay of the socket | over that fourth bay |
  | Ladder | its bay | its bay | over the wall it stands against |

  An L, U, spiral or ramp arrives only where its shape leads (refused, saying where, when that bay isn't in the building);
  a straight flight keeps phase 1's side landings. The stairwell above is open over the socket (a spiral's fourth bay
  stays floored: it is where you arrive). **Change stair type** (the building card's Stair rows) offers only kinds with
  the same socket and way out: straight ⇄ ramp. Placed without a direction, a stair turns to have room to step on and
  floor to step off.
- **Stairs side by side join** (owner, 2026-12-12): straight flights, or ramps, in bays beside each other and climbing
  the same way (as long as each other, with the same treads) join into one wide staircase: each widens to the bay line
  on its neighbour's side (a pair is 7 m wide, three 11 m), with handrails only down the outer sides, over one shared
  stairwell. Each is still its own stair: erase or turn one and the rest narrow again. A stair stepping off to a side,
  an L, U or spiral stair and a ladder don't join. (`stairJoins`, buildingShapes.ts; nothing is stored.)
- **Stairwell rails**: the floor round a stairwell gets a railing on each open side but the one the stair arrives over.
  Switch: Rails.
- **Supports** (1d's open point (b), "a room standing in the air has no supports"): a floor with no storey of the
  building under it (an overhang, a balcony, a room drawn on Level 1 over open ground) is carried by posts at its
  outline's corners, with a footing on the ground, a beam under the outline and knee braces on posts over 3 m (never
  lower than 2.25 m over the foot). Timber for a timber building, else stone, half a footing in from the outline. A room
  drawn on an upper level over open ground is stored on the ground level (its storey on the level drawn), so its
  supports reach the ground. Switch: Supports.
  **What a post stands on:** the highest of the building's floors and ceilings right under it (a flat roof is the
  ceiling of the room under it), else the ground outside (under a building on a plinth, that much below its floor).
  Where that floor or ceiling is open under the post (a stairwell, a hole, a ceiling taken out) it goes on down. Until
  2026-12-22 it was the highest floor in any bay round the corner, else the height of the ground floor: under a room two
  storeys over another the posts went down through the lower room; beside a taller house, or on a plinth, they ended in
  the air. Parts painted or left out by hand keep their numbers through the change (a footing or brace a post has no
  more leaves its number free, a new one comes last), and a map saved before keeps its posts, as drawn, until that
  building's next edit (`supportParts`, `deriveStored` in `editor/building.ts`).
  **Per bay (v70):** the bay inspector's "Supports here: On / Off" on a bay that hangs (and for the whole floor), or
  Erase on a support post, turns off single bays; the posts and beams follow the bays still carried, so a shared post
  stays. The choices are kept under the building's switch. The Air check then names only the bays left hanging.
- **Dig basement** (the building card): a storey under the ground floor with every bay of it, walled round, and a
  straight stair up placed where every floor stays walkable; then the Basement level is in hand. The ground is cut round
  it by the structure's ground step (docs/STRUCTURE_DESIGNER.md section 14). A basement's outer walls take doors, never
  windows (they hold back the ground): no style whose opening has a sill (`isWindow`; until 2026-12-25 a step list could
  put Twin sash or Classroom windows, a Shopfront or an Embrasure there; a basement saved with one is drawn as it was).

The switches are stored per building in v65's `building.off` (`ceilings`, `supports`, `rails`; absent: all on).

## Seeing why

- **The hover** (Select, on the part's level): "Made by Roof: The building's Roof: Gable over each rectangle…", the rule
  and what it did (`partRuleOf`, one derive per building per document).
- **Why this shape?** on the building card: every rule with how many parts it made and why, with an on/off switch for
  Corners, Ceilings, Rails and Supports (each one undo step). The panel stays open as the card redraws.
- **Checks** on the card: **Walkable** (every floor can be walked to from the ground storey's doorways and open sides,
  through doorways and open edges, up and down the stairs from where you step onto them; a flight whose first step is
  against a wall says so), **Headroom** (a stair whose stairwell is closed over it, or with no floor at its top) and
  **Air** (a floor in the air: an upper storey's with its supports off, or the building's own ground floor on an upper
  level, as a room drawn from Level 8 up has it, with nothing within the level under it: no ground, roof, set piece,
  tile, block or prop). In bay names: "Level 1: 3 bays can't be walked to … (C4, C5, D4)". They are on the card only:
  the Problems list doesn't run them (`placedChecks`, `editor/adapting.ts`; a card on St. Jasper's takes 1 to 2 ms).
- **More's** Add supports, Add ceiling and Build up are hidden while only buildings of parts are selected (they adapt by
  themselves; asked anyway, a toast says how), and stay for tiles, blocks and set pieces of tiles.

## 2a's leftovers

- The **bay names** along the north and west edges lean back toward the camera (50° from upright) and grow with the
  camera's distance, in quarter steps up to 2.5 × (no shimmer while zooming); their near edge stays 0.4 m outside the
  build area, so they never cover a bay.
- **Plan view's pointer tag** (and the status bar's bay) says the bay under the pointer as soon as Plan opens or closes,
  without a mouse move.

## Decisions (where the review was silent)

The wedge from tilted blocks (no engine primitive); no eaves past the footprint; the gable ridge along the longer side;
one roof per rectangle (an L-shaped top meets in two roofs, no valley pieces); the dome two rings of tilted panels under a flat cap (a heap of stepped stars until 2026-12-31);
sockets 3 m wide with room to step on (from bot navigation: a 1.5 m flight has no navmesh), so the L takes 3 bays and
the U and spiral 2 × 2; L turns right (R turns it round); supports to the floor or ceiling under them or the ground,
never through one; rails round stairwells only (a terrace's edge is the user's railing); Dig basement adds a straight
stair; the "before" pictures are the same scene with the rule off (or phase 1's straight stairs).

## Tests (2b)

`packages/shared/test/adapting.test.ts`: each roof inside its rect, under a storey, no tilt past 45°, solid through, the
footprint check clean (tilted blocks checked by their eight corners now, `map/setPieceCheck.ts`); each stair kind's socket
and arrival, its top level with the floor, **a bot's route in at the door, up it and back down** (the navmesh), the
refusals, Change stair type; rails; supports (posts, footings, the room's ground level, bots walking under it); each
part's rule, the hover's lookup, the switches; the checks; Dig basement (one undo step, no windows); cover (a wall, a half
wall, a roof); v65 (an old building's stored parts kept). The e2e flow `editoradapt` drives the card, the palette, the
hover, Dig basement, More, the bay names and Plan view's tag, and takes the pictures `docs/pictures/mapmaker-2b-*.jpg`.

# MapMaker 2c: Openings on the wall

A wall's openings and its doorway's door live on **the wall's card** (docs/QUEUE.md "2c Openings on the wall"; map format
**v66**). With Select, click a wall: of a building of parts, or a tile's side. The card says where it is ("north side
of C4", the storey) and its cover ("full: bullets stop"), and the wall gets a steady outline (no blink).

## The card

- **Built as**: wall, half wall, window, arch, slit, doorway, arched doorway, gap or none (a building wall; an opening too
  wide for one bay is made a corner opening, as the Openings tool did). Quick buttons for the common ones: Door, Double
  door, Window, Arch, Slit, Gap. A tile's side has the tile edge styles (Auto says what it resolves to) and Glass.
- **Its door** (a doorway only): **Kind** (from the building's look, or a door style), **Opened by** (Walking up, Pressing
  E, Locked: a rule opens it, or a button on the map), **Starts open**, and "Logic names it: Door in Building (north side of L19)" (the name in the rules' door lists; its id on hover).
  A new door is opened and shut by hand (*Pressing Use*; owner, 2026-12-30); a door there already opens as it did: a doorway that says nothing
  opens as one walks up. A built-in piece with doors has the choice **Doors** (*Open by themselves*, what every copy says that says nothing;
  *By hand*, which a new copy is given). A piece's sliding, blast and vault doors open by themselves either way.
  - A building's doorway keeps its door in the wall's edge (`BuildingEdge.door`: kind, locked, startOpen, press, team and
    a `ref`), so moving, joining and resizing a building carry it. The door part gets the id `sp_<placement>_d<ref>`,
    kept across edits, so logic (Open door, Close door, Toggle door) can name it; the logic panel's door list offers
    these doors ("Door in House 2 (north side of C4)").
  - **From the building's look** (step 3.0 of docs/MAPMAKER_DRESS.md, 2026-12-12): a doorway with no kind chosen hangs
    the door of the look the building wears (the copy's Look, else the map theme's: oak, blast, saloon or sliding),
    kept on the door part as `{ role: 'door' }`, as a kit set piece's door is; where no look names a door (the
    Prototype theme) it is the sliding steel door, as before. A building drawn before this keeps its door until its
    next edit redraws it.
  - **Arched / double**: the doorway becomes an arched doorway (`door_arched`), its door the arched kind in every look;
    a look whose door is the Arched door gives a square doorway its square sibling, the Oak door.
  - **A button**: the door is locked and the card writes the rule "button pressed → toggle this door"; picking
    anything else takes that rule away (only a rule of exactly that shape: one the user wrote stays).
  - A tile's doorway holds a **door entity**, as before: "Hang a door" places one fitted to the doorway; the card edits
    it (kind, opened by, starts open, the same button rule).
- **Linked copies** share the wall (and its door's options); a button's rule names the copy that was clicked.
- **A mirrored building's** wall shows its place, its cover and what it is built as, and why nothing changes it there: no
  Build tool works on a mirrored building (M turns it back, or Open in designer).

## What retired

- The **Walls tab** (Build's advanced pane) and the **Walls tool** (toolbar and the O key, now free). The edge tool is
  still there for scripts and old flows (`setTool`), out of reach of the menus.
- **Door leaves leave Gameplay's palette.** Doors are made on a wall's card now. Existing door entities still load,
  play and edit in the entity inspector. Gameplay keeps the free-standing ones in **Gates & Force Fields**: portcullis,
  garage door, roll-up door, bookcase door and force field.
- The `door` step (`editor/mapActions.ts`, docs/MAPMAKER_BUILD_TOOL.md "Headless actions"): `{ "do": "door", "edge": [x, y, "N"], "kind": "oak", "opens": "press" }`
  (`opens`: near, press, locked, or a button's id).

## Old maps

**Old maps load and play unchanged**: v65 → v66 changes nothing. A building drawn before 2c has doorways with no door
options; its doors are played as before (the look's door, opens as you walk up) with their old index ids, and get a
`ref` id the first time their card changes them. Door entities in tile doorways are untouched. Bots path through doors
as before (the door part is still an `auto` door).

## Decisions (where the review was silent)

The door's options in the edge, not a separate list (edits that rekey edges carry them); a door's id from its own `ref`,
not its index (other parts' ids shift as a building changes); "opened by a button" as a lock plus a written rule (the
user sees and can edit the rule in Logic) rather than a new door field; a window or wall over a doorway drops its door,
setting a doorway again keeps it; the picked wall is the face under the pointer (upright faces only; floors and roofs
keep the building's card); tile doors stay entities (a tile side has nowhere to keep options); the "before" picture is
`docs/pictures/review-mm-doors-three-palettes.jpg` (doors in four places).

## Tests (2c)

`packages/shared/test/wallCard.test.ts`: the wall under a click (and a corner opening's far half), the door's options
and id, the ref kept across edits and dropped by a window, an arched door, the refusal off a doorway, undo, **a bot's
route from outside to inside through the door**, the button rule added, re-picked and removed (the logic validates),
the logic panel's door list, a tile side's door and middle, v66 (an old map's played entities unchanged);
`mapActions.test.ts` the door step; `keymap`, `palette` and `editorLayout` tests for what retired. The e2e flow
`editorwalls` drives the card on a building wall and a doorway (Window, undo, Door; kind, Pressing F, a button and its
rule, the logic panel's list, back to Walking up) and on a tile side (Hang a door), and takes the pictures
`docs/pictures/mapmaker-2c-*.jpg`.

# MapMaker 2d: Fights on the grid

**View → Fights** draws, in any workspace (and in Plan view), how the map fights (docs/QUEUE.md "2d Fights on the grid";
docs/EXPERIENCE_REVIEW.md 7.1 and 9, answer 5a). It is Bot test's sightline and exposure checks run on the map as it
stands, without a bot match. **Nothing is stored in the map: no map format change.** Editor-only, never in play.

## What it draws

- **Lines of sight in bays**, coloured by the **range band** they suit, from the weapon table (shared `editor/fights.ts`
  `fightBands`): **close** up to 3 bays (shotguns and SMGs, teal), **mid** 4-8 bays (rifles and carbines, amber),
  **long** 9 bays and more (rifles and snipers, pink). The edges are the SMG family's falloff (content/weapons/
  families.json): close is as far as it does full damage (`start`, 15 m), mid as far as it has fallen to its least
  (`end`, 35 m), in whole bays rounded down; retuning that family moves the bands. A line's length is in whole bays,
  rounded (the assault rifle's "best within 25 m" is a 6-bay line, mid). From each place (eye to eye, the bots' sight
  test) its longest line in each band is found. For each band, the lines of places whose longest line of all is in that
  band come first (where that range is all there is: a room's close fights, a yard's mid ones), then the longest of that
  band from anywhere else; a line whose two ends are near a kept one's is the same view and left out; at most 24 of each
  band are drawn. (On St. Jasper's and Rockfall Canyon every sampled place sees 9 bays or more somewhere, so without the
  second step only long lines showed.) The longest six of each band say their length ("9 bays") by their middle.
- **Cover heights** on low walls and props: from each place, rays a little over the floor in eight directions; what
  they meet within 2.5 m has its top found by a ray down just behind its face, and a second ray further on must be no
  higher (a stair or a slope keeps rising; a half wall or a crate doesn't). Cover a crouched player hides behind (up
  to a standing eye) is blue, cover only someone lying down hides behind is lilac: a cap along its top and a tick to the
  floor, and up to 24 labels ("1.1 m"), one in each 8 m square.
- **Spawn exposure**: each spawn's label (how much of the map sees it, "seen to 12 bays"; red with a "!" when half the
  map or more sees it, the validator's `spawn.exposed` share) and its three longest lines of sight (white; red when
  exposed).
- **Big maps** (owner, 2026-12-10): a map with **more than 16 spawns** (`SPAWNS_ALL_SHOWN`; Rockfall Canyon has 16,
  St. Jasper's 41) shows no spawn labels or lines while the camera is far off; the key says "41 spawns: select one,
  or come closer". A **selected spawn** always shows its label (moved up over a problem pin or label in its way) and
  its longest lines; **up close**, a spawn's label shows once a bay at it spans 40 px on screen
  (`SPAWN_ZOOM_BAY_PX`), so the spawns near the camera show and the far ones don't. Up to 16 spawns every spawn shows,
  as before. The rule is the spawn count because it is the map's own data and does not change as the camera moves.
- **Labels** never cover one another, the tool bar, the level strip, Plan view's bar or the key: spawns are placed
  first, then the lines' bays, then cover heights, and one that would overlap a shown one waits until the camera moves.
  They also keep off the problem pins (2a), and the pins keep off one another: in the Problems list's order, a pin
  that would overlap one on show hides until the camera comes closer (the list has every problem).
- **A key** under the view: the three bands with their guns and how many lines of each, the two cover colours, and what
  it is doing ("Measuring the map as it stands…", or how many lines, places and ms it took in the background).

## The cards' fight lines

The selection's card says what it is **in a fight** ("In a fight" row), as the review's cards do:
- a **building**: its **longest line inside** (both ends in its bays, on any of its storeys) and its **longest line from
  inside out** (through its doors and windows), each in bays and band;
- a **wall** (the 2c card, a building's wall or a tile's side): the longest line from the bays either side of it, on its
  storey;
- a **spawn**: how much of the map sees it and from how far, in bays (before, only after Bot test's Check spawns).

With Fights off, the rows say "View → Fights measures its lines of sight"; when a measurement lands the rows change in
place (the card is not drawn again, so a field being typed in keeps its place).

## Off the edit path

The measuring (`mapFights`, shared `editor/mapTest.ts`) runs in a **worker of its own** (`mapTestWorkerCore.ts`, the
`fights` job; it stays while Fights is on and ends when it is turned off). It runs **on the navmesh the map's navigation
check already built** after the edit (mapChecks.ts `prebuilt`, with the document it is of), so only the level's physics
is built again, and only once that check has answered (polled once a second). An edit costs the page nothing it didn't
cost before; with Fights off nothing runs at all (the `pnpm perf:mapmaker` gate is unchanged). Up to 300 places are
measured pair by pair (each pair once), cover round up to 400. On a map whose navigation check is off, the map is
measured as it is once edits pause for a second.

Reduce flashing: steady lines, labels and key; nothing blinks or pulses. Every mesh is named `edMapTest…`, so photo
mode and the card shot leave it out.

## Decisions (where the review was silent)

- The band edges from the SMG family's falloff (start and end), which gives the review's 3 and 8 bays from the table.
- The lines drawn are each place's longest line in each band, some of every band (24 each), rather than every pair.
- Cover found from the navmesh's places with rays (what a player standing there has), not from the parts' kinds, so
  props, crates, sandbags and half walls all count; full-height walls aren't labelled (they are full cover).
- A building's card gives two lines (inside, and from inside out); the wall's is the longest from its two bays.
- Fights is not remembered between visits (it measures in the background; off when MapMaker opens).
- All storeys are drawn at once (lines cross storeys through stairwells and windows); Plan view shows them from above.
- The Map card has no fights line (the review gives it none); the key under the view is the map-wide summary.

## Tests (2d)

`packages/shared/test/fights.test.ts`: the bands from the weapon table and in words, lengths in bays, each place's
longest line (each pair asked once), the lines drawn (every band, one per view, at most so many), the longest line from
an area and inside a room, a building's bays on the map, cover heights (a half wall, a crate; not a full wall, a kerb or
a stair; one per square), and `mapFights` on a real map with the navigation check's navmesh handed over. The e2e flow
`editorfights` builds a room of parts with a door on an empty site, turns View → Fights on, checks the bands, the key,
the lines and labels, the building's, wall's and spawn's cards, makes a wall a half wall (measured again, its cover
height found), the Gameplay workspace and Plan view, a big map (18 spawns added: zoomed out no spawn labels or
lines, a selected one's label and lines, up close the near ones' labels; nothing shown overlapping), and Fights off;
on a real big map it selects the most exposed spawn and comes close to it too; with `E2E_SHOTS` it takes the pictures
`docs/pictures/mapmaker-2d-*.jpg` (with `E2E_FIGHTS_MAPS`, on real maps too).
