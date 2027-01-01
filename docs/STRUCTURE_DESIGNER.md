# MapMaker's Structure Designer (step 1.5 spec; signed off by the owner 2026-12-05; part A built, section 14)

**The owner's words (2026-12-04):** "we need a structure designer that isolates these builds so someone can create and
drop them in any terrain height (the structure might have underground portions but the user should be able to snap or
free place that in the terrain)". **The owner's split (2026-12-04, "ok"):** step 1.5 takes the isolated design space,
saving a structure, Snap / Free placement with basements sinking into the terrain (the terrain cut or flattened round
the footprint, as an option) and linked copies that all update; phase 4 keeps per-copy changes, Make unique, per-copy
styles and the rest of linked-copy work (QUEUE, plan item "1.5 Structure Designer").

This doc is how a player uses it and what it is made of; docs/MAPMAKER_BUILD_TOOL.md is the Build tool it builds on
(phase 1, the joins of section 11, the floors of section 12, the landing of section 13 on `wip/mapmaker-landing`).
The owner tried the mock and took every recommendation (2026-12-05, "Recs are ok": section 12). **Part A** (the data
and placing: sections 4, 5's Edit in place, 6 to 9) is built, section 14; **part B** (the designer itself: the design
space, Save, name and thumbnail, Open in designer) follows on its own branch.

**The mock:** `docs/map-briefs/mapmaker/structure-designer-mock.html`, one self-contained page (open it in a browser;
fake isometric geometry, the real flow, light and dark, phone width). Its "What to try" panel walks the flow and ticks
each step: **+ New structure** opens the designer on its own flat ground; two touching rooms join; a door; a stair
brings only a landing on Level 1; a room drawn over the landing on Level 1 (Ground ghosted under it, the stairwell
outlined); a basement room below the datum, in the earth; props inside; **Save** (name, thumbnail); back on the
hillside map, a copy placed with **Snap · Average**, another with **Snap · Lowest** turned 90°, a third at a **Free**
height; a copy selected shows all its linked copies; see-through ground shows the basement in the earth; **Ground:
Fit / Cut / Leave** on a copy; **Edit in place** (a window on one copy appears on all three); **Open in designer**,
change, **Save**: every copy updates.

**The owner's rule** holds: it grows out of what MapMaker has (set pieces, `setPieceDefs` / `local.*`, v60 buildings,
the Build tool, levels and 1d's guides, Fit ground, ground bores, the set-piece library, Test). No second way of storing
a building, nothing per map: a structure is data in the map, its copies are placements, the ground round it is worked
out when the map loads.

## 1. What it is, and how it's opened

A **structure** is a v60 building (a set piece made of parts, MAPMAKER_BUILD_TOOL section 4) that has a name, a
**datum** (its ground level) and may hold props and lights. Every building MapMaker makes is one; the designer is where
one is made or changed on its own, away from the map.

The **Structure Designer** is a mode of MapMaker, not a separate app: the map is put away (kept, with its undo history),
the top bar turns amber and says "Structure Designer · Gatehouse", and **◀ Back to map** and **Save** take the place of
the mode tabs. It opens:

1. **From the palette:** Set pieces → **My structures** → **+ New structure** (also a button on the Parts tab, and
   "New structure" in Ctrl+K). An empty structure on its own ground.
2. **From a placed building:** select it, **Open in designer** in the inspector (or the right-click menu). A building
   never saved (phase 1's `local.building_N`) opens too; its first Save names it and puts it in My structures (question 8).
3. **From the library:** right-click a card in My structures → **Edit in designer**. If this map has copies, Save
   updates them.

## 2. The design space

- **The ground and the datum.** Flat ground at height 0; a dashed amber line marks it on the cutaway earth under it,
  labelled "ground 0.00 m". The structure's **datum** is the top of its ground storey's floor (level 0): on the ground,
  or on its plinth over it, as a building drawn on a map stands. Everything of the structure is measured from its datum;
  on a map that is what Snap and Free set (section 4). A plinth given here, or taken away, brings the floor up or down
  with all that stands on it; what stands on the ground outside stays there (`onGroundOutside`, editor/buildTool.ts).
- **The ground.** A scratch map of 64 × 64 m (16 bays; it grows when the structure nears an edge), grass on top, the
  earth below shown as a cut block. Nothing else from the map is there. It uses the map's theme (or the default) and the
  styles of your own the structure wears, so it looks as it will; Save brings those styles onto the map with it
  (docs/MAPMAKER_DRESS.md section 6). Time of day from View.
- **Levels.** The level strip as on a map, from the deepest basement to the top storey and one past each (the schema
  allows −8 to +8). Levels below 0 are **basements**: Basement 1, Basement 2. On a basement level the ground turns
  see-through by itself (phase 0's see-through ground) and the basement is drawn over it.
- **One floor at a time (1d).** The level being edited is solid; the levels above and below are ghosted. PgUp onto a
  level shows each stair from below arriving (its stairwell outlined, its top step) over a faint trace of the walls
  below; PgDn shows the opening each stair needs above (MAPMAKER_BUILD_TOOL section 12). Nothing new: the same guides.
- **Tools.** The Build tool's Parts tab as on a map (Room, Floor, Wall, Openings, Stair, Ladder, Erase, the presets;
  Shift+O), the Props palette (props and lights), Select inside the structure, Ctrl+K. The same shared commands
  (`editor/buildTool.ts`) on the structure's definition, so every rule holds here as on a map:
  - **Touching or overlapping rooms join** (one wall between touching rooms; an overlap is one room; section 11).
  - **A stair adds only a landing** on the level above: its stairwell and the bay it arrives in, no walls, no roof
    (owner; `wip/mapmaker-landing`). A room drawn over the landing takes it in.
  - **Basement walls.** A basement storey's outline walls are walls against the earth: drawn in the style's base
    material (stone courses) with the earth line on them; same collision as any wall. Openings in them: question 3.
    With a plinth there is none, as on the map (docs/MAPMAKER_BUILD_TOOL.md, "Plinth and porch steps"); a structure
    drawn on the Basement alone has a basement too, since Save counts its storeys from Ground.
  - **Only what a structure can hold** (question 7; `withDesignJoined`). Tiles, fixed set pieces, loose blocks, gameplay
    pieces, paths, bot hints, notes and a 257th prop or light are refused as they are placed or pasted, with the reason;
    the Tiles and Set pieces tabs and the liquids are not offered. A preset brings its rooms without the tile's loose
    blocks of cover, and says so. So is any change to what is the map's own: the scratch ground (T and Shift+B say so
    before the stroke), and the Map card's settings (Ctrl+K doesn't list them there). A structure pasted there joins
    with its props and lights. A mirrored structure takes no more parts until it is mirrored back (M); the Build
    tool's card says so before the click. (Until 2026-12-22 the designer took them all: Save left the pieces out, the
    pasted props were lost, and a room drawn by a mirrored structure turned it over.)
- **Props and lights inside** belong to the structure: every copy has them, at the same place in the structure's frame.
  They land on the edited level's floor (1d's rule), never on the roof above.
- **Issues** (the inspector, as the map's issues list): "Ground has no way in (a Door on an outer wall)", "Basement:
  no way down", a stair's headroom, a room no stair reaches, the part count near the limit (section 9).
- **Test structure** (inspector): plays the structure alone on that flat ground, you at its first door, through
  the map's Test (section 8). Bots on request.
- **The inspector** shows what Save takes: name, roof, plinth, stairs, style, Materials. Where a copy stands, its ground,
  mirror and turn, and its breakable walls belong to that copy and are set on the map; their rows aren't shown here
  (2026-12-22: they were, and what one set in them was lost).
- **Undo.** The designer has its own undo history while it is open, with a name typed in the inspector as a step of its
  own (the name is no part of the scratch map: `EditHistory.execute`'s `beside`); **Save** is one undo step on the map
  ("Gatehouse changed: 3 copies"), so Ctrl+Z on the map takes a whole save back. My structures keeps the saved version
  (it is every map's), and the Undo says so; Update to rev N or a Redo brings it back to the map.

## 3. Save, name and thumbnail

- **Save** (Ctrl+S, top bar or inspector). The first time it asks a **name** (1–60 characters, the set piece's
  `displayName`); the id is `local.<name>` (made unique), the category **My structures**. It goes in the map's
  `setPieceDefs` (the map plays anywhere) and in this browser's library (`cs.setpieces`, as Save as set piece today,
  64 at most). Export / Import move it between browsers as `.setpiece.json`, with the styles of your own it wears; the
  owner's Export for content/setpieces ships one (that export must keep `building`: `officialSetPiece` drops it today).
- **What it writes** is the structure as it stands in the designer: storeys, walls, stairs, roof, style, Materials and
  paint, posts, plinth, its props and lights, and its name (the inspector's Name row; the first Save suggests it, and a
  later one keeps the id, so the copies stay linked). Turning, mirroring or moving it there (R, M, the arrow keys, a
  drag) only shows it from another side or elsewhere on that ground: its props and lights go along, each copy on the map
  keeps its own turn and place, and props and lights are saved where they stand against its walls.
  (Until 2026-12-22 Save put the roof the structure had before back, kept the old name, and moved the props of a
  structure turned there.) A plinth given there, or taken away, raises or lowers every copy by it, as the building card
  on the map does, so the ground outside stays where it is; so does Update to a newer version. (Until 2026-12-23 the
  copies kept their floor and the plinth went into the ground. A copy saved so before is raised with its Height.)
- **What all its copies hold alike of their own** ("Keep current look", the same change on every copy) is the structure's own
  once it is opened from that map: walls and openings, paint, parts left out, style and Materials. The designer shows it as
  they look on the map, it stays with its parts through every change there, and Save takes it off the copies
  (docs/MAPMAKER_DRESS.md, "Old data"; docs/MAPMAKER_BLOCKS.md 1.5). Where copies differ, each keeps its own through a Save
  (on the same walls, also when the origin moves), except
  what was changed in the designer: a style or Materials chosen there show on every copy. Before 2026-12-22 the numbers
  stayed on the copies and pointed at other parts after a Save, the designer showed the map theme's look, and a style or
  paint given there did not show on the map.
- **Revision.** Each Save adds 1 to the structure's `rev`; the library card and the inspector show it (question 4).
- **Thumbnail.** Drawn from the structure itself, as the palette draws every set piece today (`paletteBuilder.ts`: the
  piece alone on an empty map): a three-quarter view from the south-east over the datum, the ground cut at the datum so
  a basement shows under it. **Use this view for the thumbnail** (inspector) keeps the designer's camera angle
  (`building.thumb`: yaw and pitch only). No image is stored or uploaded (docs/MULTIPLAYER_DIRECTION.md).
- **Back to map** with unsaved changes asks: Save and go back, Discard, Keep designing. The map's copies change only
  on Save.
- **The structure's origin** is its ground storey's south-west bay. If a change grows it west or south, Save moves each
  copy's anchor so the copies stay where they stand (none jumps). How far is measured in the structure's own frame
  (`movedInFrame`): moved about the scratch ground as a whole, by an arrow key or a drag, it moves no copy (until
  2026-12-22 one arrow step moved every copy 8 m). A mirrored copy is turned over about the middle of
  its footprint, which moves as the structure gets wider or narrower; its anchor makes up for that too, on Save, on
  Edit in place, a room joined, a plinth's steps and Update to a newer version (`copyInPlace`, editor/buildTool.ts;
  until 2026-12-22 it jumped, by 8 m or more).

## 4. Placing it on a map

Pick it under **My structures** and move over the map: a see-through ghost of the whole structure follows the pointer,
its footprint's middle under it, sitting where it would land, with a card: "Snap · average · ground level 7.40 m
(ground here 5.9–8.8 m)". Click places a **linked copy**; keep clicking for more; Esc stops. The inspector shows the
placement choices while placing and for a selected copy (the same controls change it later, one undo step each):

- **Snap** (default) sits the structure's datum on the terrain under its ground storey's footprint, worked out from the
  ground as made at the footprint's corners:
  - **Average** (default, question 1): the mean height. On a slope the uphill side is partly in the earth, the downhill
    side on a plinth (until Fit fills it).
  - **Lowest**: the lowest corner. Nothing hangs; the uphill side is in the earth, as a basement's would be.
  A Snap copy **follows the terrain**: when the terrain under it is edited (Flatten, the brushes, Fit ground), MapMaker
  re-seats it in the same undo step. The height is stored as a number (`lift`, section 7), so play never works it out.
  What stands in the building, lies on its roof or hangs on its walls goes up or down with it (27 December 2026;
  `mapThingsRaised`, as onto a plinth), here and under Free.
  Taken up or down into something that stands there, it is said at once (`pushedIntoWords`), and the edit is done all the same.
- **Free** sets the datum's height directly: a number field and a slider (0.25 m steps, Shift for 0.05 m), PgUp/PgDn
  for 4 m. It stays at that height whatever the terrain does. Parts below the terrain sink into it; parts above it
  stand on the plinth or float (phase 2's supports fill under them; until then the issues list says "hangs 2.1 m").
- **Turn:** R, quarter turns on the 4 m bay grid (question 6). Position snaps to bays (v60's `bay` offset).
- **Ground** (per copy, question 2), worked out when the map loads, never stored in the terrain:
  - **Fit** (default): the terrain inside the footprint comes to just under the datum, and round it is eased back into
    the hill over Fit ground's blend (6 m, `GROUND_FIT_BLEND`, with its bank rule: 2 m out for every metre up or
    down), raising and lowering. A pad with banks; nothing hangs, nothing is buried above the floor.
  - **Cut**: only lowers: the terrain inside the footprint comes to just under the datum; outside, the hill stays, so
    it stands against the uphill walls as earth (the walls below it are earth-side walls) and the downhill side keeps
    its plinth.
  - **Leave the terrain**: nothing changes. Where the ground as made comes up through the ground floor, MapMaker shows
    it red and the issues list says so, with the fixes "Cut" and "Fit".
  - **Basements always sink.** Under every option, Leave and a baked copy included (and a building drawn by hand with a
    basement), the ground's surface over a basement's footprint is taken out (the exact clip ground bores make,
    `groundBore.ts` `bore.cut`), so the basement is in the earth and the ground storey's slab covers it. (Part A cut
    them under Fit and Cut only; the lead's review, 2026-12-05: a Leave or baked copy kept a ground sheet across its
    basement, and a bot moving coarsely in a big match was stood up on it, in the ground storey's slab.) The earth meets the basement's outline walls (bores' `bore.rim`); a basement
    opening whose outside is earth: question 3.
  - **Bake into the ground** (a button under Ground) writes what Fit made into the map's terrain (today's Fit ground,
    stored, one undo step) and sets the copy to Leave, for a map maker who wants to sculpt it by hand afterwards.
- **What it can't do:** overlap another structure's footprint on the same levels (the ghost goes red, "Overlaps
  Gatehouse"), or go past the map's edge.

**On the map, beside other buildings.** A copy is a set piece like any other: it can be moved (its Snap re-seats),
turned, deleted ("Delete copy": the structure stays in My structures). A Room or Floor drawn against a copy on the map
does not join it (question 5): touching buildings draw one wall between them at derive time, as they do today
(`editor/buildingJoins.ts`), and the hover card says "next to Gatehouse (linked): Edit in place to change it" (of a
mirrored one: "next to Gatehouse (mirrored), not joined: turn it back (M) or Open in designer to change it").

## 5. Edit in place, or open in the designer

Both edit the structure itself, so both change **every linked copy**; they differ in what is around you.

- **Edit in place** (inspector, or double-click a copy): the Build tool works on that copy, in its frame (turn and
  height), with the map round it: the terrain, the neighbours, the view. The other copies and buildings are drawn
  half see-through; the level strip is the structure's (its Ground is the datum, wherever it stands). The hint bar
  says "Editing in place: Gatehouse · every change goes to all 3 linked copies · Done (Esc)". Each change is live and
  one undo step on the map. Good for a window that should face the square, or a door at the path's end. It doesn't open
  on a mirrored copy, on which no Build tool works: it says so, and to turn it back (M) or use the designer; it ends
  when the copy is mirrored or deleted meanwhile (docs/MAPMAKER_BUILD_TOOL.md, "A mirrored building").
- **Open in designer**: the structure on its own (section 2). Changes are a draft until Save. Good for anything
  bigger: storeys, basements, the inside.

Today (phase 1) editing a building whose definition another copy shares gives that copy its own `local.building_N`;
1.5 replaces that with linked edits. Making one copy different is phase 4 (Make unique, Only this copy: built since,
docs/MAPMAKER_BLOCKS.md 1.5 and 1.6).

## 6. Linked copies, and how a copy shows it's linked

- **Linked by default:** every copy placed from My structures shares one definition in the map (`setPieces[].piece`
  is the same `local.*` id). An edit to the structure, in place or by Save, re-derives it once and re-expands each copy.
- **Which version counts:** a structure in My structures stands there as it was last saved, under the same id. On the
  map, and on the designer's scratch map, the map's own version is the one that is drawn, checked and changed
  (`piecesFor`); My structures' newer one comes in only with Update to rev N (question 4a). A fixed piece of your own
  follows the same rule, with Use your library's version (docs/BUILDING_KIT.md). A shipped piece is never replaced by a
  map's.
- **How a copy shows it:**
  - The inspector's first row: **⛓ Linked · 3 copies** and the revision, then the list of copies (Copy 1 · Snap avg ·
    1.70 m · 0°…), each a click to select it.
  - Selecting or hovering a copy outlines **every** copy of the structure on the map (the selected one solid, the
    others dashed) with a tag over each: "⛓ Gatehouse 2/3". A structure with one copy on the map gets neither (the
    house walkthrough, 2026-12-12: "⛓ Building 1/1" and a second gold frame over the selection's own said nothing),
    and a tag is hidden rather than drawn over the tool bar, its hint line or the level strip (`viewLabels.ts`; the
    problem pins and the designer's Front mark follow the same rule).
  - After an edit or a Save, the changed copies' outlines stay lit for about 1.5 s and fade: a steady outline, no
    flash, under Reduce flashing as without it (CLAUDE.md, "Accessibility").
  - The outliner groups the copies under the structure's name; the library card says "3 on this map · rev 3".
- **Make unique** (landing 2 of docs/MAPMAKER_BLOCKS.md; `structures.ts` `makeUniqueCommand`), on the card of a copy that
  has others: this copy gets a structure of its own, and from then on a change to it changes nothing else. By itself it
  changes nothing one sees or runs into, on no copy and no neighbour.
  - **It is named after the old one,** the next number free on the map and in your library: Hall bay 2,
    `local.hall_bay_2`; from Hall bay 2 it counts on to 3.
  - **What the copy held of its own is the structure's:** its walls and openings, style, Materials, paint and left-out parts. The
    copy keeps its
    id, place, turn, mirror, seat, ground, height, options, breakable walls and group, and its place in the map's order (so a
    wall it shares with a neighbour is drawn by the same one of the two). One thing stays with the copy: where folding in a
    left-out part or a floor painted in part would give a ladder or an unnamed door behind it another number, that paint and
    those parts stay with it, as they are.
    On a building saved by older rules and not edited since, all of it stays with the copy: such a building is drawn as it
    was until its next edit.
  - **It is rev 1,** as after a structure's first Save. It must have a rev: that is what makes a building a placed copy, so a
    room drawn beside it still doesn't join it. And your library has no structure of that name, so no Update is offered.
  - The other copies and their structure aren't touched. Where one is left alone it is what the last copy of a structure has
    always been: one drawn on the map and never saved takes in a room drawn beside it again.
  - **Refused** when the map holds 64 set pieces of its own already. The only copy of a structure has a line there instead of
    the button. A mirrored or turned copy is cut loose like any other and stays mirrored or turned. While a copy is edited in
    place the edit goes on, on its own structure. The designer has no such button: its scratch map holds the structure
    itself, not a copy of it.
  - Steps for a list: `{ "op": "unique", "id": "<the copy>" }` (docs/MAPMAKER_BUILD_TOOL.md).
- **A change to one copy that stays linked** (Only this copy): built (map format v80; docs/MAPMAKER_BLOCKS.md 1.5 and 1.6). The
  first change to a linked copy asks: all copies, only this copy, or Make unique.

## 7. Map data (format v61)

v60 stores a building as a set piece made of parts (`setPieceDefs[].building`, its storeys from level −8 to +8 of its
placement, derived `footprint`, `ports`, `parts` always written) and places it with `setPieces[]` (`x`, `y`, level
`z`, `rotation`, `bay`). 1.5 needs three things v60 can't say: a height that isn't a whole 4 m level, how the ground
meets a copy, and props inside a building. So **one bump, v61**, all optional fields, nothing new at the top level:

```jsonc
// setPieceDefs[]: one per structure
{ "id": "local.gatehouse", "displayName": "Gatehouse", "family": "building", "category": "My structures",
  "building": {
    "roof": "flat",
    "storeys": [                                   // as v60; z < 0 are basements (below the datum)
      { "z": -1, "bays": ["0,0", "1,0", "2,0", "3,0", "0,1", "1,1", "2,1", "3,1"], "stairs": [{ "kind": "straight", "bay": "3,0", "dir": "S" }] },
      { "z": 0, "bays": ["0,0", "1,0", "2,0", "3,0", "4,0", "0,1", "1,1", "2,1", "3,1", "4,1", "3,2", "4,2"],
        "edges": { "1,1:S": "door", "4,1:E": "window" }, "stairs": [{ "kind": "straight", "bay": "1,0", "dir": "S" }] },
      { "z": 1, "bays": ["0,0", "1,0", "2,0", "0,1", "1,1", "2,1"] }
    ],
    "things": [                                    // new (v61): props and lights, as set-piece parts carry them (no id),
      { "kind": "prop", "model": "kit.crate_a", "position": [13.2, 0, 6.1], "yaw": 0 },    // `position` in the structure's
      { "kind": "light", "position": [2, 3.2, 6], "yaw": 0, "color": "#ffd98a", "range": 8 } // frame, y from the datum
    ],
    "rev": 3,                                      // new (v61): Save count (question 4)
    "thumb": { "yaw": 0.6, "pitch": -0.5 }         // new (v61), optional: the thumbnail's camera angle
  },
  "footprint": { ... }, "ports": [ ... ], "parts": [ ... ] }   // derived, things included: a parts-only reader plays it
// setPieces[]: one per copy
{ "id": "gate2", "piece": "local.gatehouse", "x": 7, "y": 1, "z": 1, "rotation": 1, "bay": [0, 0],
  "lift": 1.15,                                    // new (v61): metres over level z; the datum is z * 4 + lift
  "seat": { "mode": "snap", "at": "lowest" },      // new (v61): MapMaker's choice; play reads only z and lift
  "ground": "fit" }                                // new (v61): "fit" | "cut" | "none"; absent: "none"
```

- **`lift`** (0 ≤ lift < 4, written to 0.05 m) keeps `z` a whole level, so the level strip, the cells a copy claims
  (`setPieceFootprint`) and every reader that knows levels still work; MapMaker writes `z = floor(datum / 4)`.
  Expansion adds `lift` to every part's height. Placements without it are where they are today.
- **`seat`** is for MapMaker only (re-seating when the terrain changes; the inspector's choice). Free: `{ "mode": "free" }`.
- **`ground`** feeds the ground as played (section 8). Absent is "none", so every v60 map plays as it did.
- **`things`** are `PropEntity` / `LightEntity` without ids, as set-piece parts already are (`SetPiecePart`), their
  `position` in the structure's frame (metres from its origin, y from the datum); expansion appends them to the derived parts. The
  shipped `SetPiecePart` kinds already include props and lights, so the parts-only reader needs nothing new.
  **Their names (map format v80, 27 Dec 2026):** each goes by a number of its own, its place in the list unless it has a
  `ref`. In play it is `sp_<copy>_t<number>`, left out of a copy or the structure it is `0:thing:<number>`. Until v80
  both counted the parts before it, so a rule that switched a lamp off switched off another one, or none, once a wall
  of the building came or went. The designer keeps the numbers through a Save, and a new thing never takes one that
  was used (`lastThing`). Old maps are translated as they open: logic and left-out things mean what they meant
  (`migrate.ts` thingNamesV80; `thingNames.test.ts` on a save of v79).
- **No new top level, no per-map code.** `migrate.ts` gets the identity step 60 → 61 (old maps have none of these).
  The build's branch claims v61 in HANDOFF (lane B keeps v61 free today; this spec takes no number).
- **Limits** stay the schema's: 64 `setPieceDefs` a map, 1024 parts a definition (the designer warns at 900),
  16 storeys.

## 8. What bots, the navmesh and Test need

- **The ground as played** gains one step, beside the bores and the ground kept under floors (`settle.ts`
  `terrainUnderFloors`, `groundBore.ts` `shapeGroundAtBores`): for each copy with `ground`, its pad (Fit) or cut (Cut)
  shapes the terrain's heights near it, and each basement's footprint below the datum is a ground cut (the exact clip).
  Worked out from the ground as made every time the map loads or MapMaker shows it, never stored, in shared code, so
  the client, Test, the navigation check, the host and the dedicated server see the same ground.
- **Navmesh:** built from the map as played as today: the copy's expanded boxes and the ground as played (cuts
  included, as tunnels' are). A basement is reached by its stair; the landing and stairwell are parts like any other.
  No new nav code. The designer's issues list runs the same walkable check on its scratch map ("a room no stair
  reaches", "Basement: no way down").
- **Bots:** they read the expanded parts and the navmesh as today, so each copy is just geometry to them. Bot hints
  (`map.botHints`) stay on the map (question 7). Cover and the shot checks of phase 2 apply per part kind, so a copy
  needs nothing per structure.
- **Test on a map:** unchanged (the checks' navmesh and faces handed to Test, MAPMAKER_BUILD_TOOL section 9). A
  structure edited in place is one more changed region.
- **Test structure (designer):** the same Test on a scratch map: the structure on flat ground with a
  border, a spawn at its first outer door (else at the edge), optionally 4 bots; nothing of it is saved.
- **The server:** it already expands set pieces and works out the ground as played; v61 adds the `lift` and the
  ground step, both in shared code.

## 9. Perf gates

The phase 1 gates stay and cover the designer and placing (`pnpm perf:mapmaker`, St. Jasper's; dev box / CI runner):

| What | Dev box | CI |
| --- | --- | --- |
| An edit in the designer (a room on a 3-storey structure with a basement), redrawn | 100 ms | 200 ms |
| Opening the designer on a 200-bay structure | 300 ms | 600 ms |
| Save of a structure with 10 copies on St. Jasper's: every copy re-expanded, the ground worked out again near them, redrawn | 300 ms | 600 ms |
| Moving the placing ghost: Snap height, the ghost and its pad redrawn | 16 ms a move (60 a second) | (not gated) |
| Loading a map with 30 copies with Fit: the ground step's share | 20 ms | 40 ms |
| Test ready on a big map with 10 copies | 5 s | 10 s |

- Snap reads the footprint's terrain corners only (a 6 × 4 bay footprint is 35 heights): no full-terrain work per move.
- The pad and cut are worked out only in the squares round each copy, and only for copies that moved, changed or whose
  ground changed (the editor's changed-region redraw, section 9 of the Build tool doc); a structure's Save redraws the
  union of its copies' regions.
- The runner-speed baseline scales the CI gates as today (`tools/perf/runnerSpeed.mjs`).

## 10. What phase 4 still adds

- **Per-copy changes:** built (docs/MAPMAKER_BLOCKS.md 1.5 and 1.6): walls and openings, a style, Materials, paint, a part left
  out. A prop on one copy is a thing on the map, as before.
- **Make unique**: built, section 6. **Explode** (a copy back into loose parts).
- **Per-copy styles** (with phase 3's styles), repeat rules (the chapel's matching sides), MapMaker prop groups and
  room fit-outs, the linked-copies badge on the palette card, a structure inside a structure.

## 11. Inputs

| Input | Does |
| --- | --- |
| + New structure / Open in designer / Edit in designer | open the designer |
| Ctrl+S, Save | save the structure (the first time: name it) |
| Esc in the designer | drop the part; ◀ Back to map leaves |
| Click a My structures card, then click the map | place a linked copy (keep clicking for more) |
| R | turn the copy being placed or the selected copy; turn a stair in hand |
| PgUp / PgDn | level up / down (in the designer and in place); while placing Free, the height ±4 m |
| G | see-through ground |
| Double-click a copy | Edit in place; Esc or Done ends it |

## 12. Open questions for the owner

Each has a recommendation (✓); "recs" takes them all. **Decided (owner, 2026-12-05): recommended** ("Recs are ok"):
1a, 2a, 3a, 4a, 5a, 6a, 7a and 8a.

1. **Snap's defaults.**
   a) ✓ Snap · Average with Ground: Fit (a level pad eased into the hill; nothing hangs, nothing buried above the floor).
   b) Snap · Lowest with Fit (more of the uphill side in the earth, less fill downhill).
   c) Snap · Lowest with Cut (the hill left as it is round the walls; plinths downhill).
2. **The ground round a copy.**
   a) ✓ Worked out when the map loads, from each copy's Ground choice (it moves with the copy, nothing stored, undo
   is free); **Bake into the ground** writes it into the terrain when a map maker wants to sculpt it by hand.
   b) Written into the terrain when the copy is placed (as Fit ground today; a moved copy leaves its pad behind).
3. **Openings in basement walls.**
   a) ✓ Allowed; on a map, one whose outside is earth is an issue with the fixes "Cut a trench" (a cut in front of it,
   worked out like the rest) and "Make it a wall"; a basement on a hillside can walk out on its low side.
   b) Never: basement outer walls are earth-side walls only.
   c) Only on walls the designer marks "exposed".
4. **A structure in the library and the maps that use it.**
   a) ✓ Each map carries its own copy of the structure (it plays anywhere). Saving updates this map's copies and the
   library. Another map using an older revision says "Gatehouse rev 3 in your library (this map: rev 2): Update" and
   never changes by itself.
   b) Every map updates to the library's revision when opened.
   c) Maps never update from the library.
5. **A Room or Floor drawn on the map against a placed copy.**
   a) ✓ It stays its own building (one wall between them, as touching buildings are drawn today; the hover card says
   "Edit in place to change Gatehouse"). The join rule still holds inside the designer and in place.
   b) It joins the structure, changing every copy.
   c) Refused.
6. **Turning a copy.**
   a) ✓ Quarter turns on the 4 m bay grid (joins, ports and the bay grid stay true).
   b) Any angle in 15° steps (off the grid: no joins or ports with neighbours).
7. **What a structure can hold.**
   a) ✓ Its parts, props and lights (doors come from its openings). Spawns, pickups, flags, logic, NPCs and bot hints
   stay on the map: the designer refuses them (section 2).
   b) Everything, gameplay pieces too (each copy brings its own spawns and pickups).
8. **The buildings already on maps** (phase 1's `local.building_N`, joined buildings, presets).
   a) ✓ Each already is a structure: Open in designer works on any; its first Save names it and puts it in My
   structures; nothing converts by itself, and one that two placements share becomes linked only when saved.
   b) Only structures made in the designer are structures; a map's buildings stay as they are.

## 13. Checks for the build

- Unit: `lift` and `seat` (Snap average and lowest from the ground as made, re-seat on a terrain edit, Free kept),
  the ground step (Fit, Cut, None; basement cuts; a copy moved takes its pad), `things` expanded with the copy (turned,
  lifted), v61 migrate and the parts-only reader, Save moving copies' anchors when the structure grows west or south,
  linked edits (in place and by Save) re-expanding every copy, a Room on the map against a copy not joining it.
- E2E: a new `editorstructure` flow (the mock's steps: new structure, rooms joined, door, stair and landing, Level 1,
  basement, a prop, Save, three copies by Snap average, Snap lowest turned and Free, see-through, Ground options, edit
  in place, open in designer and Save, Test from here inside a copy's basement).
- Perf: section 9's rows added to `pnpm perf:mapmaker`.
- Pictures (CLAUDE.md, "Pictures"): a structure in the designer on every level, and copies on a slope with each Ground
  choice, top-down, from inside (the basement), and at each level of detail.

## 14. As built: part A (the data and placing, `wip/structure-designer-a`)

**Map format v61** (shared `map/schema.ts`, `migrate.ts` identity step 60 → 61, all fields optional): `lift` (0 to
3.95 m, 0.05 m steps), `seat` (`{ mode: 'snap', at: 'average' | 'lowest' }` or `{ mode: 'free' }`) and `ground`
(`fit` / `cut` / `none`) on `setPieces[]`; `things` (up to 256 props and lights without ids, in the structure's frame),
`rev` and `thumb` on `setPieceDefs[].building`. Derived `footprint`, `ports` and `parts` are still written (`things`
appended to the parts by `deriveBuilding`), so a reader that knows only parts plays a copy the same (unit-tested).

**Where things live:**
- `map/structureGround.ts`: the datum (`z * 4 + lift`) and `seatAt` (a whole level and a lift; a lift of 4 rolls
  over), Snap (`snapHeight`: the ground storey's bay corners, as made; a datum within 0.16 m of a whole level is caught
  on it, `LEVEL_CATCH`, since a new map's flat ground lies 0.15 m under Ground), `reseated`, each copy's pad (Fit: footprint and
  basements to 0.05 m under the datum, eased back over `max(6, 2 × |rise|)` m, at most 40; Cut: only lowered inside
  the footprint) and its basement cuts (the bores' exact clip, from 0.55 m under the basement's floor to just under
  the datum), `withStructureGround`, `bakedTerrain`, and the issues (`structure.ground`: the ground comes up through
  the ground floor under Leave; `structure.lift_tiles`: a lifted copy's tile parts stay on whole levels).
- The ground step runs inside set-piece expansion (`setPieces.ts` `expand`): the expanded map's terrain is the shaped
  one and its basement cuts (on the expanded map, `basementCuts`) join `mapGroundBores`, so MapMaker's view, Test, the navigation check, bots, the host and
  the server all play the same ground with no code of their own. Old maps (no `ground`) keep their heights; Leave
  changes no heights. Every basement is cut, whatever its copy's ground (`shapesGround`; since part B1: before, Leave
  and baked copies had none).
- `editor/structures.ts`: placing (`placeStructureCommand`), seat, ground and Bake commands, `withStructuresReseated`
  (MapMaker's `run` wraps every command: a terrain edit, move or turn re-seats the Snap copies in the same undo step),
  the inspector's copy rows.
- `editor/buildTool.ts`: linked edits. Every Build tool edit on a copy (`writeBuilding`, `writeMerged`) changes the
  one definition all its copies share; the `local.building_N` split-off is gone (a shipped `setpiece.*` structure is
  copied once to a free `local.*` id and every copy moves to it). A copy is a **structure** (`isStructureCopy`) when it
  has a seat or lift, its building has a `rev`, it is a shipped piece, or two placements share it; a Room or Floor
  drawn against one stays its own building (`buildingsToJoin` skips it), unless it is the copy being edited in place.
  Hand-drawn single buildings still join as in phase 1. Erasing a structure's last bay removes every copy.
- The client: My structures (Set pieces tab), the placing ghost and card, the inspector's rows (`setPieceTools.ts`),
  the copies' outlines and tags and the changed-copies glow (`structureOutlines.ts`: thin lines easing out over 1.5 s;
  with Reduce flashing on, dimmer, capped at 0.55 and eased in; never a step up), Edit in place (`editorApp.ts`
  `editInPlace`, Esc ends it).
- `officialSetPiece` (the owner's export) keeps `building` and `options` now.

**Deviations from sections 4 to 6, for part B or phase 4:**
- `lift` moves a copy's entity parts (walls, floors, things); tile parts stay on whole levels (an issue says so). The
  Build tool makes no tiles, so only old presets placed lifted show it.
- Double-click a copy still opens the bay inspector; Edit in place is the inspector's button.
- While editing in place the other copies are not drawn half see-through, and the level strip stays the map's.
- The placing ghost shows the structure and its card, not the pad (the pad shows once placed).
- Basement openings to earth (question 3's "Cut a trench") are not built yet: such an opening is not flagged.
- The outliner does not group copies under the structure, and the library's "Update to rev N" (question 4) waits for
  part B's Save.
- ~~A basement's cut is found by the expanded tiles list it was made for (a WeakMap); a reader that filters the tiles
  into a new list (the editor's per-level views) loses it and sees the pad only.~~ Fixed in part B1 (the lead's review,
  2026-12-05): the map as played carries its basements' cuts itself (`basementCuts`, `terrainCuts.ts`
  `StructureGroundCuts`, set by the expansion, read by `mapGroundBores`), so a spread, a filtered tile list, a
  structured clone to a worker and JSON keep them; never in a file (the schema drops it; expanding sets it again).

**Checks:** `packages/shared/test/structures.test.ts` (v61, Snap and Free, the ground step, linked copies, joins),
`packages/client/test/setPieceLibrary.test.ts` (the owner's export), the `editorstructure` e2e flow (pictures with
E2E_SHOTS, `editorstructure-*`), and `pnpm perf:mapmaker`'s structure rows: an edit to a structure with 10 linked
copies (gate 600 ms on CI), the placing ghost's move (reported, target 16 ms) and the ground step for 30 Fit copies
(gate 40 ms on CI). On this dev box (2026-12-05, St. Jasper's, runner baseline ×1.30): a structure edit with 10
copies redrawn in 162 ms (the median of 5; target 300), the ghost 0.4 ms a move, the ground step for 30 Fit copies
3 ms, Test ready in 5.1 s with the 10 copies on the map; the unit gate (30 copies on a hill) about 5 ms.

## 15. As built: part B1 (the designer mode, `wip/structure-designer-b1`)

No new map format: the designer writes v61's `building.things`, `rev` and `thumb` (section 7).

**Opening it:** "+ New structure" (the My structures card, the Parts tab's button and Ctrl+K "New structure"); "Open
in designer" on a selected copy (the inspector's structure rows); "Edit in designer" on a My structures card (its
right-click menu). The top bar turns amber with the structure's name and rev, Save, Test structure and Back to map;
the map's file, test and mode controls hide (only Build and Props stay).

**Where things live:**
- `shared/editor/structureDesign.ts`: the scratch map (`designerMap`: flat ground, 64 m or the
  structure's span + 64, a spawn on its south edge, the structure unturned at level 0 round the middle, its things as
  the scratch map's props and lights), `withDesignJoined` (every designer command: a part drawn apart or a basement
  under the structure joins it in the same step, its things go along with it and up onto its plinth, and the ground
  grows when the structure nears its edge),
  `designedStructure` (storeys back to level 0, the origin at the ground storey's south-west bay, things in its frame),
  `saveStructureCommand` (rev + 1, category My structures, every linked copy updated and moved by how far the origin
  moved, turned with the copy, so a structure grown west or south doesn't jump; one undo step "X changed: N copies"
  or "X saved"), `updateStructureCommand` / `newerInLibrary` (Update to rev N), `designIssues`, `designTestStart`
  (just outside the first outer door, facing in), `structureGroups` (the outliner's groups).
- The client: `structureDesigner.ts` (the mode: its own EditHistory while the map's waits; Save runs on the map's
  history and the browser library; Back to map asks Keep designing / Discard / Save and go back when unsaved; the
  inspector's panel with the issues list, Save, Test structure, "Use this view for the picture" and Back),
  `designerVisuals.ts` (the earth cutaway: brown sides down to 12 m, the dashed amber ground line and its label;
  steady, nothing blinks), `setPieceTools.ts` (My structures cards with pictures rendered from the structure, at the
  saved camera angle when one was set; "Update to rev N" on a card and a copy when the browser library holds a newer
  rev; nothing updates by itself).
- Levels: the shared Build tool and level strip from Basement up; on basement levels the ground is see-through
  (part A's ground glass); the level being edited solid, the others ghosted (the Build tool's level view).
- Part A's deviations fixed: Edit in place draws the other copies half see-through (`EditorView.seeThrough`) and the
  level strip names the copy's levels from its own ground level; the outliner groups copies under "⛓ Name (N)".

**Deviations:**
- The mode tabs narrow to Build and Props (Terrain, Logic and the rest belong to a map).
- Test structure starts you outside the first door with no bot option.
- Update to rev N replaces the definition; anchors don't move (a copy of a structure that grew west or south since is
  updated where it stands, so it can shift by the growth; Save on the same map moves them). What the copies hold of
  their own stays on its parts, by address.
- Double-click on a copy is still the bay inspector (part A).
- ~~The scratch map's spawn shows a validation warning in the designer's panel (harmless).~~ Fixed in fix batch 2026-12-07
  (the experience review): in the designer the map's Validation panel and problems pill hide (the designer's own issues
  are in its panel), the Outliner lists the structure's things without the scratch spawn (`designerOutline`), and the
  map's Logic panel closes as the designer opens and stays shut there.
- A basement level is named "Basement" (one basement level), not "Basement 1".
- Back to map draws the map again in place of the scratch one, from what the view had worked out for it before
  (`EditorView.park` and `unpark`): the hidden faces are worked out again only where a Save changed something, and the
  map's things, kept hidden while designing, come back as they were. On St. Jasper's that is 0.7 s of work; before,
  when everything was made anew, 2.4 s (software browser, 25 December 2026). The gate (section 9, "Save … redrawn") is
  timed on the map as the Save's own step (undone and done again: every copy re-expanded, the ground worked out again
  near them, redrawn); Back to map's time is reported (`design_back_ms`).

**The lead's review of part A (2026-12-05), folded in here:** basements always sink, whatever the copy's ground (Leave
and baked copies kept a ground sheet across the basement, and a bot moving coarsely in a big match was stood up on it:
`shapesGround`, test `structureBasementPlay.test.ts`); the basements' cuts ride on the map as played (`basementCuts`,
read by `mapGroundBores`), not on a WeakMap keyed by its tile list, so a structured clone to a worker, JSON or a
filtered tile list keeps them (section 14's last deviation); the stray `packages/shared/props-of.tmp.ts` removed.

**Checks:** `packages/shared/test/structureDesign.test.ts`, the outliner tests, the `editorstructure` e2e flow's
designer steps (new structure, rooms joined, door, stair and landing, Level 1, basement, props, save, back to map,
copies updated, edit in place see-through, outliner groups; pictures `editorstructure-designer-*`), and
`pnpm perf:mapmaker`'s designer rows (section 9: opening on a 200-bay structure, an edit, Save with 10 copies),
timed as the page's work (the call and the redraw after it, not SwiftShader's frames). On this container (2026-12-05,
St. Jasper's, runner baseline ×1.05): opening the designer on a 206-bay, 4-level structure 177 ms (gate 600 on CI),
an edit in it 18 ms (gate 200), Save of a structure with 10 linked copies redrawn on the map 313 ms (gate 600; the
median of 6, from 263 to 397), Back to map 823 ms (reported).

**Plants placed again only where they change (2026-12-05).** The first check run (47566520276) measured the Save at
740 ms on CI's runner (gate 635 there): the copies grew a basement bay, so Snap seated them again, their Fit pads and
the ground round them changed, and the editor placed every plant on the map again (half the Save's redraw). Foliage
placement draws every random number before a plant is kept or skipped, so a 32 m chunk whose heights, floors and
ground cuts are unchanged keeps the plants it had: `FoliageVisuals.grow` places only the chunks that changed
(`changedChunks` in `packages/client/src/foliage.ts`; everything again for another seed, grid, paint, other water,
or a height changed under water), the same plants as placing it all (`packages/client/test/foliage.test.ts`). The
same run's `editorstructure` failed on the runner (a drag right after the designer opened went where the pointer had
been): the flow now holds the pointer until MapMaker's hover is under it.

**The train's red run (2026-12-06, run 47585711352), fixed.** Three failures with blast-pass and oil-fire beside B1:
- *Save with 10 copies, 627 ms on CI (gate 600).* With main merged the Save still re-did whole-map work. Now:
  plants are skipped by run (the random stream kept where each run of cells in one 32 m chunk column starts, so a
  run with no changed chunk jumps to the next run's stream, where it used to walk every cell drawing numbers), and only
  floors near a changed chunk are covered; props are re-bedded only where the boxes or the ground as played moved
  (`groundRegion` in `shared/editor/editRegion.ts`, 6 m round the moved heights), not all of them; laying the paths
  looks for a road's nearest point only within its reach (`layPathsIntoTerrain`: off the road `nearest` scanned every
  point of it, and a ring road's box is the whole map; the same ground on every map in maps/); MapMaker keeps the last
  laying when the ground moved only away from every road (`relaidPaths`) and lays again for a cut only when a road runs
  through it deep under the ground (`cutsUnderPaths`); the ground's glass twins (a level below ground) are made with the
  scene's dirty marking held, where each setting walked every mesh. Local, the same container: 313 → 225 ms (median of
  6, 194 to 287). Seen, not fixed: the glass keeps a twin for every ground material it ever saw (the ground rebuilt
  makes new ones), a small leak from part A.
- *A second check (run 47610024173) on a slow runner (×1.24):* Save 790 ms against 746, with perf (mass), community and
  progression red too (listed flakes); and `editorstructure` again, see below.
- *`editorstructure`, "a room west of the structure".* The drag began under the level strip at the view's bottom left
  (`#ed-levels`), so it never reached the map; the flow now aims the camera so the drag lies clear of it, and says
  where the pointer was and what it was over when the hover never comes. That message then showed the real cause: the
  view's `project()` reads the scene's transform matrix, updated only when a frame is drawn, so on a slow runner the
  drag's points were projected with the camera from before the flow's `look`. `look` now waits for frames and `at`
  brings the matrix up to date first.
- *`flashing3`, the oil fire.* The failure was `after: 1`, not the light (`lights` is always 0 and isn't checked): the
  fire's end fell on the recording's last frame, a race. It now ends 78 ticks after it starts (1.3 s), three frames
  before the recording ends.

## 16. As built: part B2 (free building, `wip/structure-designer-b2`)

QUEUE plan item 1.5, "Part B scope" (2), the owner's words (2026-12-05): "every part anywhere, on open ground or in a
building (wall, floor, ceiling, roof, stair, opening, room); a part on open ground starts its own small structure,
touching a building joins it with the one-wall rule; a Room is a shortcut for floor + walls + ceiling, each then
changed on its own". Neither this spec nor the mock draws it (they predate the scope), so it is built on the Build
tool's rules as they are: no second way of storing a building, one undo step a part, in MapMaker and the designer alike.
"Part B also" (5) to (7), automatic posts, mitred wall caps and the Post part, are not in this part (built in B2b, section 18);
B3 is the level view and Plan view.

**Map format v62** (shared `map/schema.ts`, `migrate.ts` identity step 61 → 62): a building storey's optional bay lists
`noFloor` (bays with no floor slab), `ceiling` (a ceiling put there by hand) and `noCeiling` (a ceiling taken out). A
bay is still a bay of the storey (it claims its cell, holds its edges and stairs); what stands on it is now its own:
- **Floor:** every bay but stairwells and `noFloor`.
- **Ceiling:** the bays the roof rule covers (a room's: bays joined with no wall between, with a wall or opening round
  them), but not floorless ones; then `ceiling`, less `noCeiling` (`ceilingBays` in `editor/building.ts`). Under the
  storey above's floor the ceiling is that floor; elsewhere it is the roof slab, with its parapet unless the building's
  roof is None. Walls stop under it as before.
- **Walls** as before: an outline edge is a wall unless stored otherwise.
- A bay with nothing left on it (no floor, no ceiling by hand, no wall or opening round it, no stair) goes when the
  building is written; its neighbours' sides toward it are left open, so taking out a free-standing wall never stands
  a wall up beside it. Maps without the lists derive exactly as before (every test of the Build tool unchanged).

**The parts** (shared `editor/buildTool.ts`; the Parts tab gains **Ceiling** and **Roof**):
- **On open ground** a part starts a small structure of its own (`freePiece`, placed like a Room by `placePiece`:
  touching or over a building, it joins it with `mergeCommand`'s one-wall rule; in the designer `withDesignJoined`
  joins it to the structure as any part):
  - **Wall** (a drag of bay edges): the bays on the pointer's side of the line (each edge's own bay), no floor, no
    ceiling, their other sides open. A run partly along a building and partly on open ground is both, one undo step.
  - **Opening:** its wall stands with it (a corner opening: its two bays along); "Leave open" says there is no wall.
  - **Stair:** a small floor of its own (the flight's two bays and the bay it steps off at the top; a ladder: its bay
    and the one past the wall it stands against, that wall between them), every side open, then the stair and its
    landing above (section 13), one undo step. It climbs north until R turns it.
  - **Ceiling** and **Roof** (a drag): floorless bays with a ceiling: a slab at the storey's top, with its parapet (a
    canopy).
- **In a building:** **Ceiling** puts a ceiling over the bays (one taken out comes back); **Roof** too, and turns a
  building whose roof is None Flat for these bays only (its other rooms are marked `noCeiling`, so they stay unroofed).
  A **Room** drawn over bays brings back their floor and ceiling (Room = floor + walls + ceiling); a **Floor** brings
  back a floor.
- **Erase by part** (Shift+click with the part in hand, or right-click): with **Floor** the bay's floor only (its walls
  and ceiling stay; a ceiling the room rule gave it is kept by hand), with **Ceiling** or **Roof** its ceiling only
  (where the storey above has floor there, the hover card says to erase that floor), with **Wall** or an opening the
  edge. The Erase part works as before (a wall within a metre, else the stair, else the whole bay). A stairwell and a
  stair's bays keep their floor rules (refused, with the reason).
- The hover card says what a part on open ground does: "A wall standing on its own · a small structure of its own", or
  "· joins Building".
- Headless steps (`editor/mapActions.ts`): `ceiling` and `roofpart` (`rect`), and `erase` with `target.kind` `floor` or
  `ceiling`.

**Decisions taken where nothing was marked** (the simplest each time):
- A free part's bays are on the **pointer's side** of the edge drawn (no choosing a side).
- A ceiling on open ground, or on a storey with nothing over it, **is a roof**: Flat with its parapet (one roof rule;
  phase 2's roofs change it). Ceiling and Roof differ only where a building's roof is None.
- A stair on open ground stands on a **floor** of its own (the landing above needs a bay to arrive over); floating
  parts on upper levels stand in the air until phase 2's supports, as rooms there do now.
- Shift with a part erases **that part** (the Build tool's section 5 input: "Shift + drag: erase parts of that kind");
  the hover card shows the part's own action until the click.

**Checks:** `packages/shared/test/freeBuilding.test.ts` (each part on open ground, joining, Erase by part and putting
back, the bay that goes, stairwell rules, Roof on a None building, v62 migrate and the parts-only reader, the lists
through a merge with a turned building and the designer's shift), the new e2e flow **`editorfree`** (a free wall run, a
Room joining it with one wall, a door, a ceiling and a stair on open ground, a room's floor and ceiling taken out and
put back with Shift, a Roof over a terrace and its undo, Tests from inside and outside near and far, a wall drawn apart
in the designer joining the structure; pictures `editorfree-*` with E2E_SHOTS).

**Perf** (`pnpm perf:mapmaker`, St. Jasper's, the helper's box, gates ×1.00): edit 88 ms (gate 200), a structure edit
with 10 copies 109 ms (600), the designer opened on a 206-bay structure 138 ms (600), an edit there 13 ms (200), Save
with 10 copies 269 ms (600; B1's run on this box 225 ms, on CI 423 ms), Back to map 762 ms (reported), Build tool room
966 / opening 974 ms command to drawn (refresh 83 / 52 ms). Derive work grew by three set lookups per bay; no gate moved.

**Not in B2** (B2b, its own branch): posts, wall caps and the Post part ("Part B also" 5-7). B3, the level view and Plan
view, as planned.

## 17. As built: part B3 (the level view cleaned up, and Plan view, `wip/structure-designer-b3`)

QUEUE plan item 1.5, "Part B scope" (3) and (4), the owner's words (2026-12-05, recommendations signed off, no mock):
"the level view cleaned up: one grid, on the active level only, fading a few bays from the pointer; levels above cut
away (faint outlines), below dimmed; the preview's outline on the active floor with hidden parts dashed and dimmer, a
drop line to the ground on upper levels; PgUp/PgDn glides the camera a storey, the active level tinted and named by the
pointer" and "Plan view: a top-down floor plan of the active level, a key to switch, drawing works in it". All of it is
the editor's own view (`EditorView`), so MapMaker and the Structure Designer get it alike. Nothing is stored: no map
format number (v62 stays the latest).

**The level view:**
- **One grid** (`editor/buildAreaVisuals.ts`): only the level being edited has one (the other levels' blue grids are
  gone); the Build tool's 4 m bay lines are part of it (fainter), not a second grid. It is drawn round the pointer
  where the pointer meets the level, solid within 1.5 bays and gone by 5 bays (`LEVEL_GRID_FADE`, a smooth step in the
  grid's shader, so it follows the pointer with no rebuild; the lines are made again only when the pointer moves a
  4-cell step). It lies on the ground where the ground rises over the level (a meadow's bumps hid a flat grid). With
  the pointer off the view the grid goes. The top bar's Full grid is as before (the whole build area, no fade).
- **The active level tinted** round the pointer: a faint wash of the level grid's green (alpha 0.14) on its plane,
  fading as the grid does; steady, nothing blinks.
- **Named by the pointer**: a small tag beside the pointer with the level strip's name for the level (Ground, Level 1,
  Basement; in place, the copy's own names), `#ed-level-tag`.
- **Levels above cut away** (`editor/editorView.ts`): what stands above the level being edited (a building's upper
  storeys and roofs, tiles on higher levels) is not drawn, only a faint pale-blue outline (owner, 2026-12-11: "make the
  upper level cages fainter"; it was every box's twelve edges, a dense cage). Per cut-away level, a building draws one
  outline of its footprint round its 4 m bays (lines at the level's floor and top, uprights only at the corners: the
  selection's `bayOutline`, as lines); anything else (another set piece, a tile, a free block, a prop, and a building's
  pieces on a level it has no bays on, such as a roof parapet) one box round its pieces on that level
  (`editor/footprintOutline.ts` `aboveOutline`, pure; test `packages/client/test/footprintOutline.test.ts`). The level
  right above at alpha 0.25, higher ones at 0.14, by vertex alpha (a line system's own `alpha` is drawn without
  blending: the old 0.16 showed solid, so 0.1 really blended was all but invisible; tuned by looking, under the
  selection's faint 0.35). One line system, made again only when what stands above changed. Picks skip
  the cut-away levels. **Show all levels** (H) draws them again, ghosted, as before. Pictures:
  `docs/pictures/mapmaker-above-fainter.jpg` (before | after, a three-storey building edited on the Ground).
- **Which level a drawn box is on** (`boxLevels`, `editor/surfaceBoxes.ts`: the view, what Alt-click and the wall's card
  pick, and what props land on all go by it): a slab (a floor box up to a metre thick) by its top, anything else by its
  middle. Two things look like slabs and aren't: what an opening leaves of a wall never goes over that wall's own level,
  and a strip higher than it is wide or deep (the wall over a window, a beam) goes by its middle, unless it lies within
  0.6 m under the level's line, where the floor itself is (a round floor is cut in strips). The wall over every window,
  door and arch vanished with the levels above before.
- **Below dimmed**: the levels below stay as they were drawn, see-through at 40 % (MapMaker's ghosting). *Choice:* a
  darker opaque look would need a second set of materials for every style; the ghost already reads as dimmer than the
  solid active level, so it stays (the simplest that matches the rest of MapMaker).
- **The preview's outline** (`editor/levelView.ts`, `LevelMarks`; maths in shared `editor/levelView.ts`): the Build
  tool's preview (Room, Floor, Ceiling and Roof drags, a wall run, an opening's edge, a stair's or an erase's bay) is
  outlined on the active floor, green where it can go and red where refused or erased. Where something stands in front
  of it, its hidden parts show through dashed and dimmer (a dashed copy drawn over everything at 40 %).
- **A drop line**: when the active floor stands more than half a metre over the ground (an upper level, or the
  designer's Level 1), a line from the outline's middle down to the ground (the terrain as drawn, else 0 m) with a cross
  at its foot, dashed where floors below hide it. None on the Ground or in a basement.
- **PgUp / PgDn glide** the camera a storey (0.3 s, eased); a level strip click glides by as many storeys. A second
  press before the glide ends goes on from where the camera is. In test mode (`?test=1`) the glide is instant unless a
  flow sets `levelMarks.glideSeconds` (so other flows' clicks land where they aim).

**Plan view** (`editor/planView.ts`, K or View → Plan view, which MapMaker has had since the overhaul's phase 3): the
level being edited from straight above, cut 0.6 of a storey over its floor. New here: it is a **floor plan**: every
wall, post or block the cut goes through is drawn solid dark with a light edge (the cut leaves a wall's top open, which
from above read as nothing). Drawing works in it as in 3D: the Build tool's drags and clicks (the pointer's ray points
straight down), the preview's outline and the grid round the pointer; PgUp / PgDn change the level it shows. In the
Structure Designer too (K, or the View menu, which the designer keeps).

**Decisions taken where nothing was marked** (the simplest each time):
- The fade is a fixed few bays (1.5 solid, 5 gone), not scaled with the camera's distance.
- The outline and drop line are for the Build tool's preview (in MapMaker and the designer); tiles' and set pieces'
  placing ghosts keep their own outlines.
- One drop line from the preview's middle, not one per corner.
- Plan view keeps its key K (no new key).

**Checks:** shared `packages/shared/test/levelView.test.ts` (the fade, the outline of each kind of preview, dashes, the
glide), client `packages/client/test/levelGrid.test.ts` (one grid on the active level, round the pointer, the tint, the
bay lines in the same grid), and the new e2e flow **`editorlevels`** (one grid round the pointer, tinted and named;
Level 1 cut away to outlines and Show all bringing it back; the outline, dashes and drop line on Level 1, none on the
Ground; PgUp / PgDn gliding a storey; Plan view drawing a wall with the cut walls solid; the designer alike; pictures
`editorlevels-b3-*` with E2E_SHOTS at device scale 2, copied to `docs/pictures/structure-designer-b3-*.jpg`).

## 18. As built: part B2b (posts, capped wall tops and the Post part, `wip/structure-designer-b2b`)

QUEUE plan item 1.5, "Part B also" (5) to (7): "automatic posts where walls meet (corners, T and X joins, free ends),
their look from the building's style (square, round, stone quoins, timber, none), turned off per building or changed per
post; mitred or capped wall tops (half walls, railings, parapets) so joins look clean; the Post part (post, pillar,
column) in the Build palette, placeable anywhere". With it 1d's open points (c) to (e).

**Map format v63** (shared `map/schema.ts`, `migrate.ts` identity step 62 → 63; old maps keep their stored parts until a
building is next edited, and no map in `maps/` or set piece in `content/` is a building of parts):
- `building.posts`: the look of the posts that come by themselves where walls meet (`square`, `round`, `quoin`,
  `timber`, `pillar`), or `none`. Absent: from the building's style (timber, wood, log: timber; brick, gothic, stone,
  ashlar, collegiate: quoins; else square).
- `storey.posts`: per grid corner (keyed by the bay it is the south-west corner of), a look, or `none` to turn a
  joint's post off there. On a corner where no walls meet it is a post standing alone (the Post part).
- A block doorway's `ends`: where a whole-side style's long trim (a half wall's cap, a railing's top rail) ends, so caps
  meet cleanly at a corner (one runs through, the other stops at its cap).

**Joints and posts** (`editor/building.ts`, `storeyJoints`, `postSpec`, `buildPost`): a joint is a grid corner where a
storey's wall runs end. A post comes by itself at a free end, a T, an X and an outside corner (an L with at most two of
its four bays inside); not along a straight wall or at an inside corner. Its core is the walls' meeting square; each
look grows from it (square 0.1 m, timber 0.06 m, a pillar's plinth and capital 0.2 m round a 0.08 m shaft, quoins:
stones long along one wall then the other, the wall's own stone between). **The walls stop at the post** (no two faces
on one plane), and a post never stands past the piece's outline (what collides stays inside the footprint): on the
outline it is flush with the outside, standing out from the walls inside. The same with no wall at it: over the bays the
building has there, so those along an open side stand in one line with the ones at its ends (POST-OUTSIDE; a house saved
before 2026-12-25 keeps the ones that stood half outside until its next edit). A post over full walls under a slab stops at
the slab; with nothing over it, it stands 0.14 m over the wall (never over the piece's top level); over half walls or
railings, 0.14 m over their cap. A round column needs room all round: on the outline, where it has none, it is drawn
square. Openings keep clear of posts as of a wall across. Posts are capped at 320 parts a building (a look of many
pieces falls back to square posts, then posts stop), so a building stays within a piece's 1024 parts.

**Capped wall tops:** a half wall or railing side is laid out along its own length (no full-height sliver where the
old door-fit moved it off a corner), a full wall cut at a half wall stops at the half wall's face (no hole over the
corner), and a yard of half walls or railings gets no roof. The flat roof's parapet wears a coping (0.1 m, 0.05 m out
from its inner face, flush outside), the one through a corner running to the outline, the other stopping at its coping.

**The Post part** (Build palette: Post, Pillar, Column; `postCommand`, `eraseCommand` with `{ kind: 'post' }`): click a
bay corner. Where walls meet it changes that joint's post; elsewhere in a building it stands alone on the corner; on open
ground it starts a small structure of the bay the pointer is in (no floor, open all round), joining a building it
touches. Shift+click (or Erase near a corner with a post) takes a post out: a joint's turns off (`none`), one put by hand
goes, and a structure with nothing else in it goes with it. Merges, a turned placement and the designer's shift carry
posts (`mergeCommand`, `cornerToFrame`, `shiftBuilding`). **The building card's Posts row**: From its style (the
default, naming the look), a look, or None. Headless steps: `post` (`at` [X, Y], `look`, `level`, `bay`) and `posts`
(`id`, `look` or `style`).

**1d's open points:** (c) old tiles' stairs get guides: `tileStairLinks` reads their steps as drawn (levels, stairwell
bays, the way they climb, the top step) and the level guides and the Build tool's stairwell line take them with the
buildings' stairs. (d) A prop over a stairwell drops onto the stair or the floor below (the level's plane is skipped
there). (e) The Wall part on a roof with no storey there already worked after B2 (it joins the building as its storey
above, floorless); now tested.

**Decisions taken where nothing was marked** (the simplest each time): posts flush with the outline outside (no
drawn-only blocks exist, and a neighbour's walls meet at the cell edge); a free Post part stands in the corner of the bay
the pointer is in; the per-corner look is changed with the Post part (no row in the bay inspector); a round column on the
outline is drawn square.

**Checks:** shared `packages/shared/test/buildingPosts.test.ts` (joints, every look valid and with no shared plane,
style looks, per-corner changes, the budget, caps and copings, the Post part, merge, turn and shift, v63, 1d's (c) and
(e)), the B2 tests updated for walls stopping at posts, and the e2e flow **`editorposts`** (the derive's posts, caps and
copings; the Pillar card and a click with the pointer, Shift+click and undo; the Posts row; pictures `editorposts-*`,
copied to `docs/pictures/structure-designer-b2b-*.jpg`, before and after).
