# The next map format step: four small things at once (NEXT-FORMAT)

Lane A, helper 3, 28 December 2026. **Built the same day, as map format 81.** The plan below stands as it was accepted; what came out
differently is in "As built" at the end. Read at main 9345604f3 (format 80), counted over our 90 maps.

Common to all four: every field is optional and absent on every map we have, so no map file, no stamp and no picture changes until somebody uses one. One migration step that changes nothing. An older page refuses such a map as it does for 80 ("This game runs a newer map format…"), in a match, in MapMaker and on a published slot; without that it would drop the new fields on saving.

## 1. Single walls of a set piece marked breakable

- **Today:** the tick is for a whole piece. A classroom bay marked breaks on both its outer walls.
- **Field:** `sides` on the copy's `breakWalls`, the very field a tile has, but in the piece's own frame: `"breakWalls": { "sides": ["0,0,0:S"], "health": 300 }`. Absent: every wall, as today.
- **Why by cell and side, not by part number:** 28 of the 116 pieces built of rooms have two parts in one cell, of which an option picks one (the bay's "East end"). By part number the mark would be lost when somebody changes that option.
- **In MapMaker:** with the piece selected, "Breakable walls" gets **All / Chosen walls**. With "Chosen walls" a click on a wall in the 3D view marks it or takes the mark off; the orange mark shows at once. A list alone won't do: 36 pieces have more than eight walls.
- **Pieces without such a wall** (structures, blocks) keep the warning they get with BREAK-FRONTS.

## 2. KEEP-FRAMES: "Keep current look" keeps the frames of doors and windows

- **Today:** the frame of an opening in a built wall is always in the theme's trim. At most 317 walls on 2 maps have such frames (one with a dressing of its own keeps it).
- **Fields:** `frames` (a material and a tint) on a block with openings, and a role `frames` for a copy of a structure or set piece, beside stone, trim, wood and the others. Absent: the theme's trim, or the wall's own dressing, as today.
- **"Keep current look"** writes the old theme's trim into both, only where a frame would change. New walls follow the new theme, as the dialog promises. One field for the whole map would be shorter, but new walls would get the old frames.
- **It gives one thing more for free:** a frame can be painted by itself.

## 3. Groups in groups, and what furnished a room (MAPMAKER_BLOCKS 3.2, landing 8)

- **Fields on a group:** `in` (the group it lies in); `from` (what furnished the room, where, how turned, how large) and `own` once a thing was moved by hand. 1,024 groups a map in place of 256. A group may hold groups only. None of our maps has a group today.
- **`from` names a room type and its roll,** as Dress room knows them since landing 7, or later a saved fit-out's id. Dress room then remembers after a reload what a room was dressed as, and Re-roll goes on from there.
- **In MapMaker:** a click picks the outermost group, Alt-click one thing; Ungroup opens one level; copies get new names throughout; the outliner shows them nested.
- **A change to 3.2:** it says a map whose group names a missing group, or goes in a circle, is refused. I would warn and take that group as outermost: play ignores groups, so a slip in one must not keep a map from being played.
- **Not in this step:** `room` and the part kind `group` on a saved piece. Nothing would write them before fit-outs (landing 9).

## 4. DOOR-NARROW: a door as wide as a house's

- **Today:** all 313 doors are 3 × 3 m. The opening for a house is there already, "Room door", 2 × 2.6 m: 60 of them on St. Jasper's (48 in built walls, 12 on rooms). So are our own oak and painted leaves, made for just that opening.
- **Field:** `size: "room"` on a door. Absent: 3 × 3 m. Two sizes that fit two openings, not a free width: a leaf must fill its frame. In a wall it cuts the Room door opening; put into one, it takes that size by itself.
- **What moves with it:** the leaf (one, on a hinge, in oak or painted), its collision, the way kept clear, the bots' blocker, fitting, MapMaker's card and mark. Sounds as the oak door's.
- **Clearance, to be proved:** 2 m less the largest body (0.94 m) leaves 1.06 m. All three body sizes walk through, in both directions, straight and at 45 degrees; a door won't close on somebody in it; bots of every size find the way.
- **A limit that stays:** the bots' routes tell 14 openings a map apart (`OPENING_BITS`), and St. Jasper's has 18 doors already. A locked door past that limit is one they walk up to in vain. MapMaker should say so on a **locked** one; doors that open by themselves are fine. The 1.5 m openings stay without a door: bots can't pass them.

## Order, a commit each, and what proves it

1. The number, the empty migration, the refusal both ways (a newer map at an older page, a newer host): from the tests of 80.
2. Single walls. 3. KEEP-FRAMES. 4. Groups. 5. The room door. Each can be taken back alone but for the number.
3. For each: a test that fails today; saved and opened again it is the same, also through copy, mirror, turn, undo and a structure's Save; one of each on the coverage map; pictures looked at, High and Low.
4. Over all 90 maps: drawn boxes, colliding boxes, bots' ground, doors, groups and stamps equal to main. No slower where unused.

Only the number is a wait: after 0.13.0 and lane B's check of an old page at a newer host. The rest can be built before it on its own branch.

## As built

| Part | Where it is written up | Its tests |
|---|---|---|
| Single walls | docs/design/2026-12-28-break-fronts.md for what breaks; this page, 1 | breakWallPick |
| KEEP-FRAMES | docs/MAPMAKER_PAINTING_PLAN.md, "Keep current look" | paintLayers, themeChangeWords |
| Groups, dressed rooms | docs/MAPMAKER_BLOCKS.md 3.4 | nestedGroups, groupsLimit, groupCard |
| Room doors | docs/BUILDING_KIT.md, "Room doors"; pictures: docs/verify/2026-12-28-room-doors | roomDoor |
| The number | map/migrate.ts, the step from 80 | mapFormat81, coverageMap |

**Different from the plan:**
- *Single walls:* no All / Chosen switch. **Choose walls…** beside the tick; a click or tap on a wall marks it or takes the mark off.
- *Groups:* a wrong link isn't mended in the file. Where groups are read it is left out, always the same way; a Save writes it as it was.
  A dressed room is one group, so a click picks all of it and Alt-click one piece.
- *Room doors:* every look takes both sizes, not oak and painted alone; the Arched door has one. The Room doorway joined the openings
  MapMaker offers: until now only step lists could put one in a drawn building.
- *The number came last,* not first: each part before it was built and tried at 80.

**Answers** (the lead, 28 Dec, 14:47 UTC): groups warn; two fixed door sizes; `trim` stays out.

**Measured:** an edit on St. Jasper's before and after the groups: no difference beyond the runs' spread (MAPMAKER_BLOCKS 3.4). The 89 maps
that were not edited: drawn and colliding boxes, breakable walls, fronts and warnings equal before and after, and before the number
came their doors and saved files too.

**Not tried:** Medium, a phone, a graphics card, a real tablet (its touch was tried as touch events in Chromium).

## Questions

1. Groups: warn, not refuse. Right?
2. Room door: two fixed sizes, not a free width. Right?
3. `trim` on a block (drawn only, no collision; planned for fit-outs with walls, landing 10) needs a number of its own later. Shall it ride along, so that pages are parted once less? It is small; I would leave it out, because nobody asked for it in this step.
