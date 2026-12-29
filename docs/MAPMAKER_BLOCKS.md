# MapMaker building blocks (phase 4): the plan

**Plan only, no code (2026-12-22, read from main 0a3a04951).** Three parts, in the owner's order. It goes on from
docs/STRUCTURE_DESIGNER.md, docs/MAPMAKER_DRESS.md and docs/MAPMAKER_BUILD_TOOL.md (the owner's nine answers). ROOMS.md,
RESTORATION_PLAN.md and the numbered requests (MAPMAKER_REQUESTS.md) are in docs/map-briefs/st_johns. `editor/…` and
`map/…` are in packages/shared/src, `client/…` is packages/client/src/editor. "Tried" means a small script, no game.

## 0. The short answer

Most of it exists already, so the plan is smaller than the old notes.

| Part | Already there | Missing |
|---|---|---|
| Linked copies | A copy can store its own style, Materials, paint, left-out parts and options, and the game reads them; Make unique (landing 2, built); Repeat (landing 5, built) | A wall or opening of its own, the buttons for a building |
| Prop groups | Group, name, move, turn, copy, ungroup; a library with pictures, export and import | Placing one off the 8 m grid with its back to a wall; cards among the props |
| Room fit-outs | Dress room: 25 room types, with doors, windows and lanes kept clear, in any room since landing 7 (3.3) | Exact places, walls, remembering what a room was furnished as |

- **Ten landings, three map format numbers** (section 5). Prop groups need no number.
- **Nothing new at run time:** the same blocks, doors, lights and props as today. The one new rule is a block that is only
  drawn (v82), and it goes the way a doorway's trim goes now.
- **Two bugs on linked copies that stand side by side** (section 1.1). Fixing them is landing 1.
- **Dropped from the old notes:** a field for one copy's props (they are things on the map), and stored repeat rules.
- **Not now: a structure inside a structure.** The game expands each placement once and names a part by it and one
  number (map/setPieces.ts:735, 113). Instead, group the copies and duplicate the group: they stay linked
  (editor/operations.ts:410).
- **Not here:** Build → Structures and retiring the Set pieces and Tiles tabs (QUEUE, phase 4): that moves panels.

## 1. Linked structures

| Today | Where |
|---|---|
| Copies share one definition. Every building edit is written by one function, for all copies | editor/buildTool.ts:130 |
| A copy's entry can hold a style (`pack`), Materials, paint, left-out parts and options. The game reads them before the structure's | map/schema.ts:1731, 1746, map/setPieces.ts:362, 371, 434 |
| MapMaker writes them for kit pieces, and for one linked copy of a building where that is the answer (1.6); else a building's style, Materials and paint go to the structure, so to all copies | editor/changeStyle.ts, editor/ownCopy.ts |
| **Only this copy** and **Make unique** work (1.5, 1.6; landing 2: docs/STRUCTURE_DESIGNER.md 6) | client/copyScope.ts, client/copyCard.ts |
| "⛓ Linked · N copies", all copies outlined, "N on this map" on the palette card | client/setPieceTools.ts:915, 581, client/structureOutlines.ts:27 |
| One click makes one opening; only walls can be dragged along | editor/buildTool.ts:1014, 944 |

### 1.1 Two bugs to fix first

A copy that touches another leaves the shared wall to it (editor/buildingJoins.ts:52). Its parts are then numbered
differently from the structure's own list, and several tools still look a part up in that list.

- **Paint lands on another part.** Tried on two linked rooms side by side, "this part only": of 18 clicks on the second
  one, 13 painted another part of it, or nothing (editor/paintTargets.ts:62).
- **Explode brings the shared wall back,** so it stands there twice (editor/setPieceEdit.ts:113; tried, 4 blocks more).
- **Mended by landing 3 (27 Dec):** paint stored by part number moved to another part when a neighbour that gives or takes the
  shared wall is moved or deleted, since the numbers after it shift. Addresses (section 1.3) end that. None of our maps has any.
  Tried 22 Dec 2026, on main and with the kept looks of `wip/fix-kept-looks-join`, two linked rooms side by side: with paint on
  one numbered part of the second, moving the first away sent it to another part for 13 of 18. Today's way to get there
  is "Keep current look" as the theme changes, which stores by number (18 to 22 numbers on such a room; since that evening
  only from a theme without a style of its own, 8 of 36: a style is kept as the copy's style): then 6 of the 18
  parts of the copy that stayed change their look when its neighbour is moved away, 4 of 18 when one is moved up to it.
  Landing 3 brings both as tests that fail first, and "Keep current look" stores addresses from then on. The two tests are
  written (`wip/fix-kept-looks-join` d5e99ba2b, marked as known to fail). **A cure without addresses was tried and left out**
  (45 lines: a look every copy agrees on moves to the building). With one copy deleted 102 of 14,601 parts look otherwise
  instead of 2,088, but a copy placed later wears the old look, "Clear its paint too" no longer clears it, and copies with
  a style of their own, hidden parts and maps that were kept before get nothing from it.
- The same mistake, read first and since tried (16 of 22 new tests fail on main, `wip/linked-copy-parts`): a storey's style
  by click (editor/changeStyle.ts:36), "keep the current look" and the look's layers (editor/paintLayers.ts:226, 369), deck
  levels (editor/buildTool.ts:2315), and paint on a flat roof's parapet.
- **Mended by landing 3 too:** exploding the copy that draws the shared wall. Its neighbour, alone then, drew its own wall beside
  the exploded one (44 parts, not 40; right when a copy is deleted). It stores that side as open now, and leaves out what only
  an open side has (a parapet over it, steps down from a plinth), so it stays exactly as it was.

The fix is what one-copy changes need anyway: **one function that returns a piece as this copy stands** (the structure,
its own changes, the walls left to neighbours), asked by every tool, as editor/adapting.ts:104 does already.

### 1.2 What a map maker will do

**Change one copy.** Pick a copy and change something. The first time, a strip by the pointer asks **All 4 copies · Only
this copy · Make unique**. The answer holds while that copy stays picked, and the card shows it. The dot is steady, never
blinking; the outliner and the tag over the copy carry it too:

```
Hall bay · copy 3 of 4                         ⛓ Linked · 4 copies · rev 2
Changes go to   [ All 4 copies | Only this copy ]            [ Make unique ]
● This copy differs: 2 walls, 1 material, 2 parts             [ Reset copy ]
  ● West wall, 2 windows: Wall   (the others: Sash window)         Reset
  ● Floor: Walnut                (the others: Terrazzo)            Reset
  ● Parts: 1 painted, 1 left out                                   Reset
```

| One copy may change | Stored on the copy | |
|---|---|---|
| Walls and openings on the bays it has: added, changed or taken out (a door of its own: after Make unique, 1.3) | `overrides.edges` | new, v80 |
| Paint on one part; one part left out | `overrides.paint`, `overrides.hide`, by the part's address | v80 (part numbers today) |
| Style (all its storeys), Materials | `pack`, `overrides.roles` | read today; only the button is missing |
| A prop or light | nothing: it is a thing on the map | works today |
| Floor plan, storeys, stairs, roof, plinth | refused: "This changes its shape: change all 4 copies, or Make unique" | the owner's 5a |

- **A shared style change** keeps what copies changed. The result line says "2 copies keep their own look · Clear
  overrides too" (the owner's 6a).
- **All copies, on a copy that has its own change right there:** that change goes, so you see what you did. Style and
  Materials work this way today (editor/buildTool.ts:218).
- **A wall two copies share** is one wall to the map maker, so a change for one copy is written to both sides.
- The Structure Designer always edits the shared structure. A mirrored copy takes everything but walls and openings: the
  Build tool passes mirrored copies over (editor/buildTool.ts:94).
- **Make unique** cuts a copy loose: its own structure (`local.hall_bay_2`) with its changes folded in, same place, turn
  and ground, one undo step. Refused when the map already holds 64 pieces of its own (map/schema.ts `MAX_MAP_SET_PIECE_DEFS`).
- **Repeat** is three commands. What they make are ordinary openings and copies, each free to change. On a wall's card:
  **Along this wall** (every bay, or every second), and **Same on the opposite side** or **on the storeys above**. On a
  copy, a kit piece or a group: **Repeat, N times, this way**, touching; copies stay linked. The chapel's five windows a
  side (request 13) are one opening, Along this wall, Opposite side.

**Example (ROOMS.md, DeVarne's third floor, 16 cadet rooms).** Built from parts, that floor is one hall bay placed 4
times: outer walls, windows and floors. The rooms inside are a fit-out (section 3). One bay's two west windows look at the
back of the gate tower (request 22). Click one, pick Wall, answer Only this copy; the second doesn't ask again. The other
three bays keep theirs. The chapel's one sacristy door needs Make unique first (section 1.3).

### 1.3 The data (v80)

```json
{ "id": "hall_3", "piece": "local.hall_bay", "x": 5, "y": -6, "z": 2, "rotation": 1, "overrides": {
    "roles": { "floor": { "material": "core.pbr_walnut", "tint": null } },
    "edges": { "0": { "0,0:S": "wall", "1,0:S": "wall" } },
    "paint": { "0:wall:h0,0": { "material": "core.pbr_plaster_white", "tint": null } }, "hide": ["0:post:2,0"] } }
```

- `edges` is storey → bay edge → what a building's own `edges` hold (map/schema.ts:1500, 1572). `open` takes a wall out. A
  wall between two of the building's bays says so (`{ "style": "wall", "inner": true }`): the key alone doesn't tell it from
  an outer wall, and a room added beside that wall later would turn one into the other.
  `paint` keys and `hide` entries are a part's number (kit pieces, old maps) or its address (map/schema.ts:1485).
- **A door only one copy has: after Make unique, for now** (GPT, 22 Dec). A number of its own from 5001 is not safe yet: the
  file already allows 1 to 9999 (map/schema.ts:1493) and the tool counts up from the highest in use
  (editor/buildTool.ts:2298), so a structure's own doors can reach the same number and take a name that logic uses. An
  opening without a door, and a wall, are free on every copy. Doors follow once numbers are given out safely, tried on old
  saves, a door added to all copies later, copy, delete, undo and with no number left.
- A change whose wall a later Save took away stays, does nothing, and shows as "1 change has no wall any more · Remove"
  (one undo step).
  A Save that moves the structure's origin moves these keys, as it moves the copies today (editor/structureDesign.ts:278).
- **Older maps:** a structure's own props and lights get their fixed names as the map opens (docs/STRUCTURE_DESIGNER.md 7);
  nothing else is converted. (St. Jasper's has 13 buildings of parts since, none with things of its own.) In a player's map,
  paint a copy holds by number moves to addresses on that copy at the next edit. Until v80 it moved to the structure, so to
  every copy.
- **Older client:** refuses the map with "This game runs a newer map format…" (packages/shared/src/protocol.ts:52). That
  is why it takes a number: an older MapMaker would drop these fields when it saves.
- **Limits a copy:** 4,096 edges, 32,768 addresses with paint and as many left out: more than any building has (at most 1,024
  parts, 17 of them slabs of 1,024 bays, each bay an address of its own: under 18,500), so no change a map maker makes gets there.
  The plan said 512 and 1,024: "Keep current look" on a large building holds more, and the map would not have opened again.
  A building's own paint and left-out parts have the same bound now (paint had none, left-out parts 1,024). A map: 1,024 placements and 64 own pieces, as today.

### 1.4 Repeat, as built (landing 5, 27 Dec 2026)

Commands that make ordinary openings and copies once (editor/repeat.ts). Nothing in the map says they were repeated, and
the map format is as it was.

**On a wall's card**, under Built as: a button for every way that has a free place, with how many it fills (`Every bay (9)`).
- A wall is straight: it ends where the building's outline turns or steps, and for an inner wall where no wall stands.
- Plain wall only. A door, another window, a bay left open or an inner wall that would meet the glass stays; the message says
  how many were left.
- Every second bay is counted from the wall you picked, both ways. An opening on a bay corner takes two bays.
- Opposite side and Storeys above take along every opening like it on its wall: for a chapel's ten windows, make one, press
  Every bay, then Opposite side.
- A way out isn't offered for the storeys above: it would lead into the air.
- A door takes the first one's kind, lock and way of opening. The button that opens the first one opens the new ones too.
- On a linked copy it changes all copies, as every change to a wall does today.

**Beside Duplicate:** a number (1 to 24) and N, E, S, W. Each copy touches the one before it.
- Buildings go on by whole bays, tiles and kit pieces by whole cells, props and blocks by their own size, turned as they
  stand. Spawns, lights and other things without a size: 4 m apart.
- A building an odd number of bays wide keeps one bay (4 m) free. (Two may share an 8 m cell since 28 Dec 2026, so a
  flush row could be had now; Repeat keeps its rule until that is decided.)
- Linked copies stay linked, groups stay groups, a lift takes its own platform along.
- Props on a slope follow the ground, and a building that snaps to the ground takes what is in it along.
- It stops where something is in the way, or at what a map can hold, and says what.
- The first ones and the copies are picked after, so a row goes again another way: two presses make a grid.

Step lists have it as `repeat` (docs/MAPMAKER_BUILD_TOOL.md 10).

### 1.5 Only this copy, as built (landing 3, 27 Dec 2026: data, rules, steps; the panel: 1.6)

**One place works a copy's own changes in** (editor/ownChanges.ts): the structure's choices with the copy's walls, openings,
paint and left-out parts make the building "as this copy has it", and everything is made of that: its parts, its trim, the
wall it shares with a neighbour, the way out the door check reads, the checks on its card, its ports. The other copies stay
the same objects, so nothing of them is drawn again.

**An edit for one copy** (editor/ownCopy.ts `onlyThisCopy`) is the Build tool's own command, run on the map as if that copy were
a structure of its own; what comes out otherwise than the structure has it is what the copy holds. So every rule of the tool
counts, and what it shows is what Make unique and the same edit would show (tried on 1,200 random buildings: 5,935 edits for one
copy, 5,808 for one and for all copies mixed, 908 on a wall two copies share; no difference).
Refused, with the way out in the words: a change of shape, and a door. A door walled up on one copy comes back, name and all,
when a door is put there again.

**A wall two copies share is one wall.** What is set there for one copy is seen, whoever draws it: the neighbour's opening goes,
and a side left open is left open by both. The wall's card, Erase and Opening take the building whose wall one sees; until now
they took the one whose bay the pointer was in, also where the window was the other's. An edit for one copy begins with what
one sees there too: the neighbour's window is erased from this side.

**A change to all copies, where the copy clicked has its own:** its own goes, so one sees what one did. It goes as well on every
other copy that has the same there (two copies made of one; "Keep current look", which gives all of them the same). A copy
with something else there keeps it. What the structure comes to have itself is no change of one copy's any more.

**What has no wall any more** stays with the copy and does nothing, also through a Save that moves the origin; it comes back when
the wall does.

**What all copies hold alike** the Structure Designer opens as the structure's, and Save takes it off them. The only copy left of
a structure is its building: its own changes are written there at the next edit.

**"Keep current look"** holds paint by address: it stays on its parts when the copy beside it goes or comes. Paint and left-out
parts held by number (older maps) go by address on that copy at the next edit, no longer to every copy.

Steps: `"only": true` on `opening`, `wall` and `erase` (a wall or opening); `hide`, `show` and `role` change one copy as before,
`hide` by address. Tests: onlyThisCopy.test.ts, thingNames.test.ts, keptLooks.test.ts, linkedCopyParts.test.ts.

### 1.6 The panel, as built (landing 4, 27 Dec 2026)

**The question** (client/copyScope.ts). The first change to a linked copy asks, in a strip by the pointer (under the list it was
picked in): **All 4 copies · Only this copy · Make unique**. Nothing is changed before the answer; Esc, a click beside it or
another tool calls it off, and the list shows again what is. The answer holds while that copy stays picked: until something
else is selected, or another copy is changed. Deleting a part, which leaves nothing selected, keeps it. **Undo of that very
change** takes the answer back as well, so the next change asks again; an answer given on the card stays.
- The strip keeps off the wall the change is about, on a phone's narrow window too: beside the pointer, else next to the wall
  (viewLabels.ts, `questionSpot`).
- What one copy can't have (its shape, a door, a storey's own style) greys Only this copy, with the reason under it. Where Only
  this copy was the answer, such a change asks again, and All 4 copies there is for that change alone.
- Make unique cuts the copy loose and makes the change on it: one undo step.
- A copy edited in place changes all of them, as it says. The only copy of a structure, a kit piece and the Structure Designer
  ask nothing, nor does Change style with the scope on Every copy.
- A paint stroke that runs on to another linked copy leaves it as it is and says so. The press there asks.

**The top of the card** (client/copyCard.ts): "Hall bay · copy 3 of 4", "⛓ Linked · 4 copies · rev 2", **Changes go to** with the
two buttons (none pressed: the first change asks), **Make unique**; under it what differs, a line each with **Reset**, and
**Reset copy**. What has no wall any more: "1 change has no wall any more", **Remove**. A wall two linked copies share goes back
on both sides. Every step is one undo step.

**The dot ●,** steady, marks a copy that differs: on its tag in the view, in the outliner, in the card's list of copies. After a
change to one copy that copy lights up as all of them do after a change to all (eased, dimmer with Reduce flashing).

**Where it is asked:** the wall's card (what the wall is, Repeat, its door), the Build tool (its card says whom the click is for,
the ghost is that copy's), a part picked with Alt-click and Delete (a post is left out of that copy), the bay inspector, the
building's rows (roof, plinth, posts, stairs, rules, basement: all copies or Make unique), Style, Storey styles, Materials,
Change style and Paint. A selection of several buildings changes all their copies, as before.

**After a change of style for all copies** that some of them cover with their own: "2 copies keep their own look · **Clear
overrides too**", in Styles and as a notice after a change on the card.

**Save as my style** on a copy in a look of its own puts the saved style on that copy alone; until then it went on all of them.

Tests: copyScope.test.ts, viewLabels.test.ts, makeUnique.test.ts, paintOwnFinish.test.ts (client), oneCopyLooks.test.ts,
copyDifferences.test.ts (shared); in the browser editorstructure (a window closed on one copy, then Reset) and editordress (a
style on one copy). By hand, with pictures, and two versions of the game against each other:
docs/verify/2026-12-27-only-this-copy/README.md.

## 2. Prop groups

| Today | Where |
|---|---|
| Group (Ctrl+G), name, pick, move, turn, mirror, copy as one; Alt-click takes one thing; Ungroup | editor/groups.ts:43, 81, 93, client/groupPanel.ts:15 |
| Groups travel with copy and paste, to other maps too | editor/clipboard.ts:45, 126 |
| Save a selection to a library: name, picture, export, import. It may hold tiles, blocks, props, doors, ladders, lights | client/setPieceTools.ts:1024, client/storage.ts:271, editor/setPieceEdit.ts:157, 205 |
| But a saved piece is placed on whole 8 m cells, and no two may share a cell (two buildings may, since 28 Dec 2026) | map/schema.ts:1706, map/setPieces.ts:806 |
| A prop dropped on a wall's side stands off it by half its shorter side. It doesn't turn, and knows no corners | editor/surfaceSnap.ts:86 |

ROOMS.md's groups 1 to 4, the cadet bunk among them, are one prop each already: merged, to save props. Group 5, the
washroom stalls, is two toilets and six thin blocks, so a group must take blocks and doors, not only props.

### 2.1 What a map maker will do

**Example (ROOMS.md, group 7): Sink row,** two cupboard sinks and two wall mirrors, 1.1 m apart, mirrors 1.1 m up.

1. Select the four props. On the card: **Save as prop group…** Name it "Sink row". The dialog shows it from above with
   its back marked: the wall it stands at. A button turns it.
2. It is a card in **Dress → Props → Prop groups**: My groups, Shipped, and In this map (the named groups on it).
3. Pick the card and point at the hall wall. The ghost turns its back to the wall and stands against it. In a corner it
   touches both walls. R turns it, Ctrl frees it. The status line: "Sink row · 4 things · against the north wall".
   Single props get the same as a tick in their options, **Stand against walls**, off until you tick it.
4. Click. The map has four ordinary props and a group named "Sink row". Move it as one, Alt-click one mirror, or Ungroup.

### 2.2 The data: no format number

A saved group is a set piece's definition in the family `groups` (a family is any short word: map/schema.ts:1670), in the
same library, with the same cards, pictures, export and import. Shipped ones are content/setpieces/groups.json. Its frame
is Dress room's own: centred, facing +Z, back at −d/2 (map/dressing.ts:186). Tried: a piece of props only, and one with a
block, pass the shipped pieces' checker as it is.

```json
{ "id": "setpiece.sink_row", "displayName": "Sink row", "category": "Washroom",
  "footprint": { "cells": [[0, 0]], "levels": [0, 0] }, "parts": [
    { "kind": "prop", "model": "prop.hh_cupboard_sink", "position": [-0.55, 0, 0], "yaw": 0 },
    { "kind": "prop", "model": "kit.cabinet.mirror_wall", "position": [-0.55, 1.1, -0.29], "yaw": 0, "solid": false },
    … the same two at x 0.55 … ] }
```

- On the map: `{ "id": "group_k2", "name": "Sink row", "members": ["p1", "p2", "p3", "p4"] }`, as since v31. It names its
  props and bakes nothing. Older maps and older clients see nothing new.
- **Limits:** 1,024 parts a saved group. The library holds 128 pieces of every sort (client/storage.ts; 64 until landing 6).

### 2.3 As built (landing 6, 27 Dec 2026)

Code: editor/propGroups.ts (saving, putting down), editor/wallStand.ts (standing against walls), client propGroupTools.ts (cards,
ghost, dialog). Pictures: docs/verify/2026-12-27-prop-groups.

**Putting one down.** Dress → Props has three lists: Prop groups (ours), My prop groups, Prop groups on this map (the named ones no
other card stands for). One click, one undo step: ordinary things in a group of that name.
- **At a wall** its back is 5 mm off it. Near one is enough: half its depth and 35 cm. Pointing at the wall itself, or at its top edge
  from outside, means the floor at its foot, on the side one looks into.
- **In a corner** it touches the second wall as well, or the building's corner post where that stands out. Between two walls too
  close for it, it stands in the middle and the status line says it is too wide.
- **R** turns it by quarters, each flush at the wall; in the open Shift+R turns it 15°. **Ctrl** or Shift: no wall, no grid.
- A wall is whatever is built, upright from the floor to 1 m and 75 cm wide or more, turned any way. A doorway's jamb is none, and
  nothing is pulled across a doorway.
- On a slope what stands on the group's floor stands on the ground there; what hangs or stands on another thing goes with it.
- Right-click with a group in hand takes a whole group away.

**Saving one.** Save as prop group… (beside Group in the inspector, and under My prop groups) takes props, blocks, doors, ladders and
lights, two or more, up to 32 m across. Its back is the side with a wall behind it, else the side its things turn their backs to;
the dialog draws it from above and **Turn it** picks another side. Heights are over the floor each thing belongs to, so a group
saved on a slope is level again on a floor. Tiles and set pieces go in a set piece, and it says so.

**Kept out.** Nothing of the two old asset packs goes into a group or comes down with one. A group that names a prop or material
this version of the game doesn't have is refused by name, from a file and from the library. A map holds 1,024 groups.

**Differs from the plan above:** the shipped Sink row is two of our sinks with mirror cabinets (one prop each), so two things, not four;
washroom stalls aren't among the shipped groups, as our toilets are from an old pack.

Step lists have it as `propgroup`, `group` and `ungroup` (docs/MAPMAKER_BUILD_TOOL.md 10).

## 3. Room fit-outs

| Today: Dress room | Where |
|---|---|
| It furnishes a room as one of 25 types, in one undo step, and keeps doors, windows, spawns, pickups and a lane clear | map/dressing.ts:33, 725, client/inspector.ts:443, 496 |
| It read the map's own tile rooms only, not a building's or a kit piece's, until landing 7 (3.3) | map/dressing.ts:1049, 1069 |
| Its arrangements are code, with no exact places. Props only: no walls, no doors | map/dressing.ts:151, 194, 376 |
| What a room was dressed as was forgotten on reload, and its props were no group, until landing 8 (3.4) | client/inspector.ts:435, 512 |
| It wants a 2 m lane. A cadet room has 1.93 m between bunk and desks | map/dressing.ts:553 |

### 3.1 What a map maker will do

**A fit-out is a saved group with a room round it.** Same file, library and cards. The saved room's size, and where each
thing stands in it, are the whole recipe. The 25 room types stay in the same list, under "Arranged for you".

**Example (ROOMS.md, cadet room, 3.9 × 5.6 m, 148 of them).** Bunk on the right wall, 4.2 m in; study pair on the left
wall, 4.1 m in; sink on the left wall, 1.4 m in; closets on the hall wall. Four props, and the door makes five.

```
Dress room · 3.9 × 5.6 m · door in the south wall
Dress as     [ Cadet room ▾ ]          Look  [ Vary ▾ ]   Mirror [ ]
Adds 4 props, no new models · props 1,468 of 1,500 · solid blocks +0
[ Dress room ]  [ Clear ]
      afterwards:  Cadet room · Lived in · 148 on this map   [ Fit all again ]
```

- **Making one:** furnish a room by hand, pick the room, **Save this room as a fit-out…** Type a name, nothing else.
- **Which rooms:** a tile room (today), a building's room (the bays with no wall between them: editor/building.ts:1182),
  or a rectangle dragged on any floor. The last two read their walls, doors and windows from the solid pieces round
  them. A kit piece's own furniture there is ticked off first (client/setPieceTools.ts:1380).
- **How it fits another room.** A thing at a wall keeps its wall and its metres in from the door's wall, which is how
  ROOMS.md gives every place. A thing in the middle keeps its share of the way across. Outside the fit-out's size range
  it is greyed, with the reason.
- **What doesn't fit is left out and named,** by Dress room's rules: in a doorway, before a window, on something already
  there, closing the lane. Margins that were fine in the saved room are fine here. Things without collision, like the
  closet fronts round the door, aren't checked.
- **Look** is the fit-out's options (`options` and `when`, as kit pieces have: map/schema.ts:1366, 1377): ready for
  inspection, lived in, packed for leave, each with the same number of props. **Vary** picks one from the room's place.
- **Swap:** Harlan Pryce's 60 rooms have no washroom. Pick one room a floor and choose **Washroom** in the same list.
- **Fit all again** brings every room of that kind up to date after the fit-out changed. The button first says how many
  rooms and props; it is one undo step; rooms changed by hand are left alone and counted.
- **Ungroup** opens a room into its groups and loose props. Again, it opens a group.
- **In a linked copy,** a tick **Same room in all 4 copies** furnishes each. They are things on the map, free to differ.
- **Walls.** A fit-out may hold blocks and doors, so one can be a whole hall bay: 8 × 16 m, the two hall walls, the
  partitions, four doors and four cadet rooms, 14 solid blocks as in the kit's Dorm Bay. Drag the rectangle down the
  hall: "6 bays, 2.4 m left over". DeVarne's shell needs this: its hall walls stand 1.35 m off the Build tool's 4 m lines.

### 3.2 The data (v81, v82)

The saved room, and what the map keeps. `[0, 0, 0]` is the middle of the floor, and the door's wall is the back.

```json
{ "id": "setpiece.cadet_room", "displayName": "Cadet room", "category": "Dorm",
  "footprint": { "cells": [[0, 0]], "levels": [0, 0] },
  "room": { "size": [3.9, 5.6], "min": [3.6, 5.3], "max": [4.6, 6.6], "lane": 1.9 }, "parts": [
    { "kind": "prop", "model": "kit.cabinet.closet_front_pair", "position": [0, 0, -2.79], "yaw": 0 },
    { "kind": "prop", "model": "kit.cabinet.sink_mirror", "position": [-1.61, 0, -1.43], "yaw": 1.5708 },
    { "kind": "prop", "model": "kit.table.desk_hutch_pair", "position": [-1.54, 0, 1.36], "yaw": 1.5708 },
    { "kind": "prop", "model": "kit.bed.bunk_chest", "position": [1.36, 0, 1.43], "yaw": 0 }] }

"groups": [
  { "id": "group_7c1", "name": "Cadet room", "members": ["p1", "p2", "p3", "p4"], "from": { "piece": "setpiece.cadet_room",
      "options": { "look": "lived_in" }, "at": [48.71, 8, -46], "yaw": 1.5708, "size": [3.9, 5.6] } },
  { "id": "group_8a2", "name": "Sink row", "members": ["q1", "q2", "q3", "q4"], "in": "group_8a1" }]
```

- **`in`** puts a group inside another (here the sink row in its washroom). A thing is still listed in one group only. A
  click picks the outermost group; a copy of a group gets new names throughout. **A map whose group names a missing group,
  or goes round in a circle, opens and plays** (lane A's lead, 28 Dec 2026; this said "is refused"): play ignores groups, so a slip in
  one must not keep a map from being played. The checks warn, and name the group; section 3.4 says what MapMaker makes of it.
- **`from`** says what furnished the room and where the room is. It follows the group where every edit already tidies
  groups (editor/groups.ts:141). One thing moved by hand adds `"own": true`, and Fit all again skips the room. Until there are
  fit-outs (landing 9) it names Dress room's room type, density and arrangement (`"from": { "room": "bedroom", "density": "full",
  "roll": 2, "at": …, "yaw": …, "size": … }`); `piece` and `options` come with them.
- **`room`,** and a marker kind `group` (which parts make which group), go on the definition (map/schema.ts:1667, 1443).
  `lane` is measured when the room is saved, 2 m at most.
- **Groups a map:** 1,024, from 256 (map/schema.ts:1894). St. Jasper's has 224 rooms and landings, and groups in them.
- **v82:** an office bay uses 32 solid blocks, and the map has room for 20 (RESTORATION_PLAN.md, section 4). Its posts,
  sills, caps and rails need no collision. `"trim": true` on a thin block only draws it. A doorway cut in a block makes
  such boxes already (map/geometry.ts:854).
- **Older maps:** nothing to convert. **Older client:** refuses, as for v80; it would drop all this on saving.

### 3.3 As built (landing 7, 28 Dec 2026)

Code: map/roomRead.ts (a room read from what is built round it), editor/dressRooms.ts (the commands), client dressTool.ts (the card and
the tool). Pictures: docs/verify/2026-12-28-dress-any-room.

**Which rooms.** Dress → Props → **Dress a room…** (also on a building's card, and in More). A click picks the room there; a drag
draws a rectangle on any floor, and it says while you draw whether it is one.
- **A tile room** is dressed as before, prop for prop (dressingKept.test.ts holds all 25 room types in four rooms).
- **A building's room** is the bay clicked and every bay with no wall between, on that storey. The same card is in Tile View for the
  bay picked there.
- **A drawn rectangle:** half a hall, or a kit piece's own room. Within a metre of a wall it goes out to the wall's face, or in to it; a
  side in the open stays as drawn and is no way in to keep clear. 2 m each way at least, 32 at most.
- **Refused, and it says why:** a wall runs through it (one of windows too), a stair stands in it, part of it has no floor (a stairwell,
  the edge of the storey), too small, too large. A kit piece's rooms stand off the 4 m lines, so a click there asks for a rectangle.

**What it reads.** Walls, doorways and windows as they stand: a turned, mirrored or linked copy with a window of its own reads as itself.
A wall is what is upright at eye height; a sill or a rail with a drop behind it is kept clear like a window, an opening one can walk on
through like a door. A cupboard, a counter or a pillar is furnished round. What already stands there is kept clear of.

**What it puts down** are ordinary props on the map, in that copy's room alone, one undo step. Dress again or Re-roll takes the last ones
away first, Clear and a right-click all of them; what you put there yourself stays. Inside the Structure Designer they belong to the
structure, as any prop there. The map file remembered nothing of it, so the card forgot the choice on reload, until landing 8 (3.4).

**Differs from the plan above:** a kit piece's own furniture isn't ticked off first; what it furnishes stays clear of it.

Step lists have it as `dressroom` (docs/MAPMAKER_BUILD_TOOL.md 10).

### 3.4 As built (landing 8, 28 Dec 2026)

Code: map/groupTree.ts (who lies in whom: the one place that reads `in`), editor/groups.ts (the commands), editor/dressRooms.ts (`from`),
client groupPanel.ts, outlinerPanel.ts and dressTool.ts.

**Groups in groups.**
- **Ctrl+G** on a selection with groups in it puts them into the new group as they are. **Ungroup** opens one level: what the group held,
  things and groups, moves up into the group it lay in.
- **A click** picks the outermost group, Alt-click one thing. The **Outliner** lists the groups first, each with those in it set in under it;
  a click there picks that very group, an inner one too, and its eye and padlock go for all it holds.
- **The group's card** has **Lies in**: another group of the map, or none. The group itself and those inside it aren't offered, and the
  command refuses them. A group left with one thing goes, and what it held moves up.
- Duplicate, Paste, Mirror and Repeat give every group of the copies a new name, and `in` follows to the copy.

**A wrong link in a file.** `in` that names no group, or a circle, is left out where groups are read, always the same way: circles open at
the first of their groups in the file. Nothing is changed in the map: opening it and saving it writes the link as it was, until you change
where that group lies yourself. The check says which group and why (`group.link`).

**What furnished a room.** Dress room makes one group of what it puts down, named after the room type, with `from`.
- The card reads it, so it knows a room again after a save, on another machine and for somebody else: "Dressed as a bedroom, arrangement 3."
- Moved or turned as a whole, or copied, `from` goes along. One thing moved, changed or deleted by hand: `own`, and the card says so.
- Dressed again, the group stays the same one: its place in another and a name you gave it are kept. **Dress all rooms** makes one a room.
- Rooms dressed before this have no group and get one when they are dressed again. A dressed room is no card under "On this map" in
  Dress → Props: it is furnished for the one room.

**Cost.** St. Jasper's with 1,024 groups: about 2 ms more an edit and 3 ms more for the Outliner's list (Node, median of 25). On the page, as the
map is (no groups), before and after this landing, six runs each: moving a block 899 and 721 ms of script, its longest stretch 157 to 305 and
162 to 368 ms, a click to select 47 and 44 ms: no difference beyond the runs' own spread.

**Not yet:** `room` and the marker kind `group` on a definition (nothing writes them before landing 9), and Fit all again.

## 4. What play sees, and what an edit costs

| | Linked copies | Prop groups | Room fit-outs |
|---|---|---|---|
| Play, collision, bots' routes, server | The same blocks, doors and lights, named as today (map/setPieces.ts:113, 115). A doorway on one copy is a way through on that copy only | The same props, blocks and doors. Play ignores groups (map/schema.ts:1761) | As prop groups. A `trim` block is in no collision and no route |
| Budget counters | The map as played (editor/budgetCounters.ts:186), so a copy's extra door counts once | As today | As today, and a new row for solid blocks: the checks warn past 3,000 (map/validate.ts:786), MapMaker shows none (editor/budgetCounters.ts:42) |
| Headless steps (editor/mapActions.ts) | `role` and `hide` change one copy today (:264, :258). `"only": true` on `opening`, `wall`, `erase` (`door` later, 1.3). `paint` is there once `wip/headless-steps` lands (request 18). New: `style`, `structure` (place a copy, seat and ground), `unique`, `reset`, `repeat` | New: `propgroup`, `group`, `ungroup` | New: `fitout` (a point in the room, or a rectangle), `refit` (all of one kind) |
| Redrawn after an edit | That copy, and a neighbour if their shared wall changed hands. The others keep the same objects (map/setPieces.ts:684, editor/editRegion.ts:24) | The things added | The room's few things. Fit all again keeps the ids of what stays, so only what differs is redrawn |
| Size of the map file | A few lines a changed copy | Some 300 bytes a thing (docs/MAP_BUDGETS.md:117) | St. Jasper's is 545 KB, and about 1 MB once all 1,306 props of its kit pieces are its own; 3 MiB allowed |

## 5. Format numbers and order of work

**None of these numbers is reserved** (owner, 22 Dec 2026, 17:42 and 23:35 UTC: v80 stays free). They only say which landings need one and in what order; the next approved format change takes the next free number, whichever it is, and these move up. (**v81 is taken now**, lane A, 28 Dec 2026: landing 8 with three other parts, docs/design/2026-12-28-next-format.md. The next free one is v82.)

- **v80** (landing 3): `overrides.edges`; addresses in `overrides.paint` and `overrides.hide`.
- **v81** (landing 8; built, 28 Dec 2026, with two parts of other plans: docs/design/2026-12-28-next-format.md): `in` and `from` on a
  group, a group with no things of its own, 1,024 groups a map. `room` and the marker kind `group` on a definition wait for landing 9.
- **v82** (landing 10): `trim` on a block.

First comes the memory measurement GPT asked for (CAMPUS-TOOLS in docs/QUEUE.md); landing 1 mends bugs and needn't wait.
Sizes are estimates from reading; the last column is where the new browser moment goes. A landing that touches
packages/shared/src or content/ runs all of CI (130 flows). That is every one but landing 4, which runs 22: the 15
editor flows, mapmakerRecovery, canyon, scenery, weaponsets, traffic, coverage and visual. One writer, one after the
other: landings 1 to 5 and 6 to 10 both write mapActions.ts and setPieceTools.ts, so they can't go side by side. The
other rooms of ROOMS.md (classroom, mess hall and so on) need no code: each is furnished once in MapMaker, saved, and
shipped as content.

**Five check runs, not ten** (lane A's lead): 1 with 2; 3 with 4 (v80); 5, 6 and 7; 8 with 9 (v81); 10 (v82). Each landing
keeps its own merge, so one can be taken back alone. **None of them waits for a map** (section 10). Lane A had
asked for 6 and 7, then v82, then 8 to 10, before 2 to 5, because St. Jasper's first halls need none of 2 to 5. GPT
(22 Dec, 13:32 UTC): the owner's order stands, 2 to 5 before 6 to 10; only the owner can change it.

| # | Landing | Size | First failing test | Main files | Flow |
|---|---|---|---|---|---|
| 1 | A copy read as it stands, by the `paint` step too | S–M | paintTargets: on a copy that touches another, the part clicked is the part painted (13 of 18 miss) | editor: buildingJoins, building, paintTargets, changeStyle, paintLayers, buildTool, setPieceEdit, mapActions | editorstructure |
| 2 | Make unique (built, 27 Dec 2026) | S | structures: a window in the unique one leaves the other copies' parts the same objects | editor: structures, mapActions; client: setPieceTools | editorstructure |
| 3 | Only this copy: data, rules, steps (**v80**; built, 27 Dec 2026: section 1.5), no doors yet (1.3); before it, fixed names for a structure's own props and lights; Explode leaves no second shared wall (1.1) | M | structures: one copy's window closed, the others untouched, the same after saving and loading | map: schema, mapKeys, migrate, setPieces; editor: buildingJoins, buildTool, structureDesign, mapActions | none new |
| 4 | Only this copy: the panel (built, 27 Dec 2026: section 1.6) | M | the browser moment: close a window on one copy, then Reset it | client: setPieceTools, wallCardPanel, buildTool, styleTools, structureOutlines, outlinerPanel, editorApp | editorstructure, editordress |
| 5 | Repeat (built, 27 Dec 2026: section 1.4) | S–M | repeat (new): ten windows from one | editor: repeat (new), mapActions; client: repeatRows (new), wallCardPanel, inspector | editorwalls |
| 6 | Prop groups (built, 27 Dec 2026: section 2.3) | M | propGroups (new): the sink row stands flush at a wall in all four turns, and in a corner | editor: propGroups (new), surfaceSnap, mapActions; content/setpieces/groups.json; client: paletteBuilder, placing, setPieceTools, storage, groupPanel | editorpieces |
| 7 | Dress room in any room (built, 28 Dec 2026: section 3.3) | M | dressing: a building's room and a drawn rectangle read the same as a tile room of that shape | map: dressing, roomRead (new); editor: dressRooms (new), mapActions; client: dressTool (new), inspector, bayInspector | editordress |
| 8 | Groups in groups, and what furnished a room (**v81**; built, 28 Dec 2026: section 3.4) | S–M | mapmakerEditing: Ungroup opens one level; a moved room's `from` moves with it | map: schema, mapKeys, migrate, validate; editor: groups, clipboard; client: groupPanel, outlinerPanel | editorground |
| 9 | Fit-outs: cadet room, washroom | L | fitOuts (new): in the Dorm Bay's own room, everything within 5 cm of its place today | map: dressing; editor: fitOuts (new), mapActions; content; client: inspector, setPieceTools | editorux |
| 10 | Fit-outs with walls: hall bay, office (**v82**) | M | fitOuts: an office bay counts 20 solid blocks, and its rails are in no collision | map: schema, mapKeys, migrate, geometry, validate; editor: fitOuts, budgetCounters; content; client: inspector, entityInspector | editorux |

## 6. Risks

- **A reader of part numbers is missed,** and paint lands wrong again. Landing 1's test runs every command that names a
  part on a copy that is turned and touches another.
- **Solid blocks.** St. Jasper's is at 3,092 of 3,000, so fit-outs with walls land only with the emptied halls.
- **Two ways to furnish one room:** the kit piece's own furniture and a fit-out. A hall changes over as a whole, and the
  fit-outs take their places from the kit's numbers, so both look the same meanwhile.
- **A wall that is only drawn would fool players.** `trim` is for thin blocks only, 0.4 m at most two ways.

## 7. Questions for the owner: answered on 22 Dec 2026, all four as picked (✓)

1. **When should MapMaker ask which copies a change is for?** a) ✓ At the first change to a copy; the answer holds while
   that copy stays picked, and the card shows it. b) After every change, as the old plan says. c) Never: a switch on the
   card, set to All copies. *Why a: one question, not five for five changes, and no surprise.*
2. **Repeat: a command or a living rule?** a) ✓ A command that makes ordinary windows and copies once. b) A rule kept in
   the map: lengthen the wall and windows appear. *Why a: a window you changed by hand never fights a rule.*
3. **A saved group or room changes. What about those already placed?** a) ✓ Nothing until you press Fit all again, which
   leaves rooms you changed alone. b) They all follow at once, as linked copies do. c) They never change. *Why a: 148
   rooms can be put right in one click, and none changes behind your back.*
4. **How should the 148 cadet rooms differ?** a) ✓ Vary: MapMaker picks one of the three looks from the room's place, the
   same each time, and you can set any room. b) You pick every room's look. c) All alike, as today. *Why a: the halls stop
   looking copied, at the same number of props.*

## 8. Answered by GPT on 22 Dec 2026 (MASTER c156bf567, "Lane coordination")

1. **A change whose wall is gone** stays visible, does nothing and can be removed, with undo. As picked.
2. **Groups in groups:** each group names the one it is `in`. Missing parents and circles are refused, copies get new names.
   As picked.
3. **Drawn-only blocks (v82)** land by themselves, with the offices. As picked.
4. **A door on one copy only after Make unique,** until door numbers are given out safely. Not my pick (from 5001 up): taken,
   section 1.3 says why.
5. **Partitions off the 4 m lines** are blocks in a fit-out. As picked.
6. **A structure's own props and lights get fixed names** (today they are numbered after its walls: editor/building.ts:1095)
   before one copy may change a wall, in landing 3 as its first commit. Paint and logic that point at them today keep
   pointing at the same things: a test on old saves.

Also from GPT: check one room at a time against the campus review (section 10), try the tools by themselves before any hall
changes over, and test the way through a room, there and back, before the 1.9 m lane is a rule. The Save memory measurement
still comes first, and no format number is reserved. Still open there: the order of the landings (section 5).

## 9. To measure

- One copy's change on St. Jasper's. **Measured** (27 Dec 2026, docs/verify/2026-12-27-only-this-copy): 153 ms on the slowed page,
  less than a Save with one copy (248 ms).
- A Save with ten copies, five of them different: **432 ms**, with none different 449 (main 424; the limit is 600). A map where
  100 copies all differ: one copy's change 156 ms, a Save of all of them 1.1 s (0.8 s when they are alike; no limit is set).
- A group's ghost. **Measured** (27 Dec 2026, St. Jasper's, page on Low, median of 90 moves): 4.6 ms a move with four things in hand,
  4.5 with two; a single prop 4.1 (9.1 before landing 6, which works a place out once a move, not twice), and 5.4 with "Stand
  against walls". The aim was 16.
- A room read. **Measured** (28 Dec 2026, St. Jasper's, 17,411 boxes, page on Low): drawing a rectangle costs 2.6 ms a move (median of 45;
  the longest 11), being told whether it is a room at every step; a click on a room 9 to 40 ms, reading one drawn 19 ms.
- One room fitted, and Fit all again on 148 rooms.
- Whether Dress room's 0.2 m grid takes today's cadet rooms with a 1.9 m lane: on paper there is 1.93 m.
- Bots' routes through a hall bay made by a fit-out, against the kit's Dorm Bay.

## 10. What St. Jasper's rooms change in this plan (22 Dec 2026)

The campus session read the plan against its 148 cadet rooms (docs/map-briefs/st_johns/BLOCKS_PLAN_REVIEW.md on its branch,
693aacbcf; every number below is its own). It fits them. These points are taken in, each with the landing that carries it:

1. **Landing 10 lands without the map** (10). Its test is a room of its own. Each hall then changes over in one step list.
2. **A fit-out may hold its door leaf** (9), hung in the room's own doorway: a prop, not a working door. A cadet room's doorway
   (1.5 m) is too narrow for the bots' routes, and the open leaf carries their way in (120 rooms). Routing knows 14 openings a
   map; this map has 482. So "in a doorway: left out" doesn't count for a leaf.
3. **The lane is measured as Dress room will measure it** (7 and 9). Between bunk and desks there are 1.93 m; its 0.2 m grid finds 1.8.
   Saved as 1.9, the room would refuse itself. So a room's lane is stored as that grid finds it, and the test saves a room,
   furnishes it again and walks the bots' route through before 1.9 m becomes a rule anywhere.
4. **A hall bay is one side of the hall** (10): its wall and two rooms, not both sides. 24 of the 148 rooms have a stair, a way in or
   a corner opposite.
5. **Two bays side by side share their wall** (10): the second leaves it out, as linked copies do. The kit doubles it 96 times today.
6. **Every room in a bay has its own `from`** (8), so one changed by hand doesn't stop Fit all again for its neighbours; and a bay has
   the choice "two rooms in one" (7.9 x 5.6 m, six pairs in Harlan Pryce).
7. **Two washrooms** (9): the halls' own (8 x 4.2 m) and one made of a cadet room (3.9 x 5.6 m).
8. **The fit test allows 1 cm, not 5** (9), and requests 27 (a moved prop sank into the floor) and 28 (walls thinner than 20 cm
   by hand) come before it: both built, `wip/fixes-a-20261223-moves`, in lane A's next check.
9. **The looks need models** (9). "Packed" wants a bare bunk, "lived in" an unmade one and untidy desks; only empty desks exist. They
   are built in-house first. The model counter shows 120 here where 151 are drawn, so it learns to count variants.

**Drawn only (v82), wider:** at most 0.4 m two ways, or at most 5 cm thick and 1 m the other ways (picture boxes). The kit's own
pieces may use it too: 294 of the campus's 514 thin blocks stand out at most 12 cm from a wall, lie flat on the floor or hang out
of reach. A partition (6 cm and more, over 1 m) stays solid. A counter for solid blocks comes with the first landing that is built.

**On section 8, the session agrees with every pick,** and wants v82 early. On doors it took the numbers from 5001: then
one bay makes a whole hall, and its way in is the one copy with a door. By GPT's answer that one bay is made unique instead.
Its first two halls don't meet this: they keep the kit's outer walls.
