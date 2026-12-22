# MapMaker's reliability for own structures: an independent browser replay (22 Dec 2026)

A second look, in a real page, at the save faults lane A mended on 22 Dec. Findings only: nothing in the product was
changed. The fixtures are plain rooms, walls and blocks on a blank map; no map of the project was opened.

**How.** Headless Chromium with software drawing (SwiftShader), 1400 × 820, `?mode=editor&test=1`, low graphics, a fresh
browser profile for each script. Real mouse drags and clicks on the map, real keys, the inspector's own lists and
buttons. Three things are not the pointer: a palette card or button is clicked by its element, a selection is sometimes
set by an editor call, and the camera is placed by an editor call. Timings are from a busy shared machine, so they are
longer than on a player's computer. Graphics hardware was not measured.

| Name here | Commit tested | Where that code is |
|---|---|---|
| main before the fixes | 104c7b02d | main until 16:26 UTC |
| **OWN-STRUCTURES** | d170c5b58 | on main since 16:26 UTC as d123c5d56 (one line of docs/QUEUE.md differs) |
| **THIN-WALL** | 587b97e1e | on main since 16:35 UTC as f6962206d (only documents differ). Also "before" for DESIGNER-SAVE: lane B's 7518fb984 changed none of the designer's files |
| **DESIGNER-SAVE** | 92d212543 | on main since 19:08 UTC as f2d779bb1 (the editor's shared code is the same) |
| next round | b9b29ca48 | `wip/lane-a-next-3`, **not landed** |

## In short

| Fix | Does it hold in the page? |
|---|---|
| OWN-STRUCTURES (edits to a structure that is also in My structures) | **Yes** on the map: 1 of 5 edits kept before, 5 of 5 after, through Save, reload, reopening, Undo, Redo and Play. In the designer it left one fault, the roof, which DESIGNER-SAVE mended |
| DESIGNER-SAVE | **Yes** for all four things it names. Two behaviours changed with it, below |
| THIN-WALL (the corner door) | **Yes** for new doors. A file exported in the broken state still can't be imported |
| The next round, not landed (four parts replayed) | **Yes** for all four: long buildings, paint beside a linked copy, "Keep current look", the order of a saved file |

Still open, found here (nobody was asked to fix them in this work):

1. **After an ordinary first Save, a reload says "your unsaved changes are here, and a newer save … is in your maps".**
   Untrue; nothing is lost. Section "After Save and a reload". Lane A has a fix, not landed: `wip/fix-draft-after-save`
   b002f55c6, replayed in `lead-check/README.md` (this session's own checks), not by this replay.
2. **Placing one more copy of an own set piece takes back an edit made to the piece in the map**, on every copy. The
   message does not say an edit is lost; Undo brings it back. Check 7b.
3. **Moving the structure inside the Structure Designer moves every copy on the map** by as much at Save. "Also seen".
4. **R on a structure and a prop selected together parts them.** "Also seen".
5. **Two linked copies of a room can't always be set wall to wall**: a room drawn half an 8 m cell off refuses it with
   "its footprint overlaps", though the ground is free. Stage 3.
6. **Turning only the structure in the designer, then Save, now moves its props** (new with DESIGNER-SAVE).

## Stage 1. OWN-STRUCTURES on d170c5b58

Fixture: a room of 3 × 3 bays drawn with the Room card, saved in the Structure Designer as "Relia House" (so it is on the
map and in My structures), and a second linked copy placed from its card.

| Check | Steps | main before the fixes (104c7b02d) | with OWN-STRUCTURES (d170c5b58) |
|---|---|---|---|
| 1, on the map | Window, Door, Roof gable, Posts timber, Archway, one after another; Ctrl+S; reload; new tab, File, Open… | **FAIL.** Each edit drops the ones before it. After five only the archway is left, and that is what is saved. No message. My structures unchanged | **PASS.** All five after every step, after Save, reload and reopening; My structures unchanged |
| 1, in the designer | Window, Door, a room of 1 × 3 bays, Roof hip, Archway; Ctrl+S there; Back to map; Save; reload; reopen | **FAIL.** Each edit drops the ones before it, and Save writes **none of the five**, while it says "Saved Relia House · rev 2 · 2 copies on the map updated" | **4 of 5.** All five stay while editing; **Save loses the roof** (hip becomes flat), with the same message. Mended by DESIGNER-SAVE |
| 2, the advice for main before the fix: take it out of My structures, edit, put it back | "Delete from my pieces", five edits, "Save to my pieces", Save, reload; then the same in the designer | **Works on the map:** 5 of 5, both copies and the library right. **In the designer it is a trap:** its Save puts the structure back in My structures by itself, and of the next two edits the first is lost | not needed |
| 5, finishes on an own set piece (three free blocks, two copies) | Paint one span of copy 1; "Use style role"; "Make option", Off on copy 2; Materials on copy 2; Save, reload, reopen, export, import | PASS 12 of 12 | PASS 12 of 12 |
| 5b, finishes on an own structure | Paint a wall brick, another concrete; Style medieval; Materials: stone; a window; Save, reload, reopen, export, import | **FAIL.** The Materials choice drops both paints and the style; the window then drops the stone. Only the window is saved | PASS 10 of 10 |
| 6, Undo and Redo | Five Ctrl+Z, five Ctrl+Y over the edits of 1 (map and designer), 5 and 5b; each stop compared with the document as it was there | PASS (Redo brings back the lossy states, exactly) | PASS |
| 6, Play | PLAY TEST after 1 and 5; a ray at the wall, the arch, the piers, the span switched off | PASS | PASS |
| 7a, a wall of four free blocks, saved as a set piece, two copies | "Use style role": Stone; then another Style on copy 1; Save, reload, reopen | PASS: both copies change on screen, the map's piece holds the role, copy 1 takes its style, all kept | PASS, the same. **No difference between the two builds** |
| 7b, then a third copy from its card | click the card, click the map | **FAIL.** The older two go back to red brick; saved that way. Toast: "Placed Relia Wall; this map's copy of it now matches your library's". Ctrl+Z restores all of it | **FAIL, the same** |
| 7c, the same with a Build-tool structure | Roof gable on the map, then a third copy from My structures | PASS: the roof stays | PASS |

Page errors: none in stage 1, on either build. The picture of Play showed only the loading screen, so it is not kept; Play is
judged by the ray hits.

7b in plain words: a piece of your own that is no Build-tool structure is put into the map again from My set pieces each
time you place it (`placeSetPiece`); a structure is not (`placeStructure` keeps the map's version). The toast is not red
and does not say that an edit was replaced. It is a finding for the lead, not part of the OWN-STRUCTURES fix.

Pictures: `own-1-map-five-edits-before.jpg` and `own-2-map-five-edits-after.jpg` (the same five clicks: only the archway;
window, door, archway, timber posts, Roof "Gable");
`own-4-third-copy-takes-it-back.jpg` (7b on the fixed build: three red brick walls, though the piece was set to Stone).

**Beside lane B's evidence:** lane B's My structures suite (15:49 UTC, 17 of 17, on `wip/lane-b-next-2` b6ad727fb, a dev
server) called the editor's commands and had no "before"; this one compares main before and after with the pointer and
adds finishes, the advice, Undo, Redo and Play.

## DESIGNER-SAVE, before and after

Before: 587b97e1e (main until 19:08 UTC). After: 92d212543. Every row went through the designer's Ctrl+S, Back to map,
the map's Save, a reload, and a new tab with File, Open….

| Check | Before | After | Verdict |
|---|---|---|---|
| D1, the five designer edits of check 1 | the roof is lost | all five, map and My structures alike (12 of 12) | **mended** |
| D1, the roof alone: a room of the map opened in the designer, Roof hip, Save | saved flat | hip | **mended** |
| D1, + New structure: Roof hip, Save; Roof gable, Save | hip both times | hip, then gable | **mended** |
| D2, Name: Relia Hall in the designer's inspector, Save | old name everywhere, "Saved Relia House" | Relia Hall on the map, in My structures and on the card; the id is the same (`local.relia_house`), both copies still linked | **mended** |
| D3, a crate and a light in front of a wall; the structure alone turned R, R R, M, R M, R R R; Save. Two copies: one plain, one turned and mirrored | on the map up to 6.2 m from where the designer showed them | 0.00 m off in all five, on both copies | **mended**, but see "Changed behaviour" |
| D3b, the same with structure, crate and light selected together | up to 4.0 m off | R and R R: 0.00 m off. M and R M: the things are right beside their copy, but **the copies themselves moved** on the map (16 m, 8 m) | **mended**; the moving is under "Also seen" |
| D4, three copies (plain, mirrored, turned and mirrored); a room of 1 bay added to the west | the turned and mirrored copy moves 8 m | none moves | **mended** |
| D4, then a room of 2 bays added to the east | both mirrored copies move 8 m | none moves | **mended** |
| D4, Plinth 0.5 m on the map; Undo and Redo of the designer's Save on the map | right | right | no change |
| D5, posts, plinth, a stair, a style, "Use this view for the thumbnail", one Save each | kept | kept | no change |
| D5, a pickup placed in the designer | Save says "1 gameplay piece left out (they stay on the map)" | the same | see below |

- D4 in metres: a corner of the doorway wall stands at (41.8, 0.25) before the second room; after it at (49.8, 0.25)
  before the fix, and at (41.8, 0.25) with it. Pictures `dsave-1-…` and `dsave-2-…`. D4 before the fix is 2 failures of 6;
  an earlier third one, on the plinth step, was my script's own (it compared heights) and passes on both builds.
- Undo of the designer's Save on the map brings the map's version back. My structures keeps the saved one: after it the two
  differ, and nothing says so. The same before and after.
- The words "they stay on the map" are wrong for a pickup placed **in** the designer: it was never on the map. By reading
  the code it is gone after Back to map, which asks nothing after a Save. (By its commit, 633208875, on main since
  20:18 UTC, the designer now refuses such a pickup at once; not replayed.)

### Changed behaviour (not failures of the fix)

1. **Ctrl+Z after a rename in the designer.** Roof gable, then Name "Relia Barn", then Ctrl+Z. Before: the name goes back,
   the roof stays. Now: the name stays and **the roof goes back to flat**, because the name is kept beside the edits and is
   not an undo step. Ctrl+Y brings the roof back. The name can be put back by typing the old one; Save then writes the old
   name and the gable roof (tried). Nothing is lost, but someone who undoes a name undoes the edit before it.
2. **Turning the structure only to look at it.** Pick the structure in the designer, press R, Save. R turns the structure
   and leaves its crate and light where they lie on the ground. Before, Save kept them at their old walls. Now it saves
   what the designer shows: in the replay the crate and the light, outside the south wall, are **inside the room on every
   copy** (`dsave-3-…`, `dsave-4-…`). It is what is on screen, so it can be defended; but docs/STRUCTURE_DESIGNER.md says
   turning there "only shows it from another side", which is not true for its props.

### Also seen, the same before and after the fix

- **Moving the structure in the designer moves the copies.** Open in designer, right arrow once (8 m), Save, Back: both
  copies on the map stand 8 m further east. The designer says nothing. With the structure and its things selected, M can do
  the same (it flips over the middle of the selection): 16 m in the replay. The guide says copies stay where they stand.
- **R on a structure and a prop selected together, on the map or in the designer, parts them.** On the map the crate was
  7.18 m from the doorway and 9.76 m after R; in the designer 6.77 m, then 14.73 m. By reading: `rotateCommand`
  (`packages/shared/src/editor/operations.ts`, `turn4`) turns the structure's cell but not its half-cell offset (`bay`).

## After Save and a reload: "unsaved changes"

After a Save and a reload the page can say, in red: *Back to "Relia Eight" after the reload: your unsaved changes are here,
and a newer save (time) is in your maps. Save asks before replacing it.* Nothing was unsaved. This session's own check found the
cause without a browser (`lead-check/README.md`): the autosave's draft is written after the Save has cleared the drafts.
Here is when it happens in the page. Times are in ms from the key press (or from OK); the draft is written about 0.4 s
after the last edit.

| Case | Save's write finished | Last edit's draft written | Draft row left | After the reload |
|---|---|---|---|---|
| **N. A new map, a room, 3 s, the first Ctrl+S with a name** | 1193 | 1590 | **yes** | **red line, unsaved** |
| A. an edit, 1 s, Save | 1345 | 3 | no | as saved |
| B. one edit on a map just saved, no draft stored, Save at once | 852 | 1258, then cleared at 2275 | no | as saved |
| C. an edit, 1 s, another edit, Save 0 ms after it | 1237 | 1609 | **yes** | **red line, unsaved** |
| C. Save 417 ms after it | 1121 | 1478 | **yes** | **red line, unsaved** |
| C. Save 702, 687 and 631 ms after it (aimed at 350, 380, 395) | 1194, 1364, 1103 | 1562, 1835, 1471 | **yes**, all three | **red line, unsaved** |
| D. 40 copies of the room, Save 0 and 701 ms after the edit | 1504, 1432 | 1950, 1846 | **yes**, both | **red line, unsaved** |
| C on 587b97e1e (before DESIGNER-SAVE), Save 476 ms after it | 1238 | 1640 | **yes** | **red line, unsaved** |

- **Case N is the ordinary way to save a map for the first time.** The name typed in the dialog is itself an edit, made as
  OK is clicked, so the autosave is always due during that first Save. That is why nearly every other script here met the
  red line after its first Save.
- In every hit the page was clean before the reload and listed no draft; the row was in storage. Map on screen, draft and
  saved map were the same, piece by piece (name, copies, bays, roof, posts) and as whole documents. For D the draft was
  not compared (a second map's draft lay beside it); the screen was the same as the save.
- **Then Ctrl+S asks** "Saved somewhere else": *"Relia Eight" was saved somewhere else since you opened it (time): in another
  tab, or a file with the same map was imported.* Save as a copy, Replace it, Cancel (`reload-1-asks.jpg`). Cancel writes
  nothing and the page stays unsaved.
- **Can saved work be lost?** Not in anything tried here or on the headless bench in `lead-check/`: the draft equals the save. The cost is a
  false alarm, an untrue question, and a second map if "Save as a copy" is chosen.
- Not established: how often it happens on a player's computer. The Save's write took 0.6 to 1.2 s here; on a faster
  machine the window is shorter. The larger map (D) did not clearly lengthen it (1.0 and 1.2 s).
- **Correction:** `8-reload-after-save` in `results-own-structures.json` is an earlier try. In its first two cases the "one
  edit" was never drawn, in the third only four of five were, and its `sameContent` compares fields that always change. Only
  its third case (which hit) says anything. Use `results-reload-after-save.json`.

## Stage 2. THIN-WALL: a door in a one-bay wall

Fixture: a room of 2 × 2 bays with its south-west bay walled off by the Wall card. Then a door in the one-bay wall. Before:
104c7b02d. After: 587b97e1e (the code of f6962206d).

| Check | Steps | main before (104c7b02d) | with THIN-WALL |
|---|---|---|---|
| 3, from the wall's own card | click the wall, Door on its card | **FAIL.** A red toast of raw text: "Can't wall: door: [ { "origin": "number", "code": "too_small", "minimum": 0.05 …". But the door **is** in the map, and every redraw fails | PASS: a door, 29 parts drawn |
| 3, go on building | another room | **FAIL.** It can't be drawn; 12 page errors | PASS |
| 3, Export | File, Export; the blocks measured | **FAIL.** The file holds two blocks 6 mm thick (0.5 × 3.5 × 0.006 m) | PASS: thinnest 5 cm |
| 3, Save | Ctrl+S | **Refused, rightly:** "Not saved: the map would not open again (setPieceDefs 0 parts 7 size 2: Too small …). Your last save is kept; undo that change, then Save". The autosave says nothing | PASS |
| 3, reload; Open… | | the map as it was before the door: what came after it is gone | PASS: all there |
| 3, import the exported file | | **FAIL:** "Import failed: setPieceDefs.0.parts.7.size.2: Too small: expected number to be >=0.05" | PASS |
| 3, with the Doorway card | hover the wall, click | **FAIL.** Page errors on hover, the click builds nothing, and nothing is said. The rest of the map goes on working and saves | PASS |
| 4, a file exported in the broken state | import it | refused, the open map stays | **refused, the same line** |
| 4, that file with its two blocks set to 5 cm by a script, outside MapMaker | import; Roof gable; Save | opens whole; the edit makes the 6 mm blocks again: not drawn, not saved | opens whole; the edit is drawn (33 parts) and saved |
| 1 (map) once more on this build | the five edits | – | PASS, 11 of 11 |

MapMaker has no repair for such a file. Only an export carries the fault: Save refused it, so no map in a library should
hold it. How many such files exist is not known. If one turns up, only the thickness of the blocks under 5 cm has to change.

Pictures: `door-1-stuck-before.jpg` (the raw text; no door drawn; the second room missing), `door-2-after.jpg`.

## Stage 3. The next round (b9b29ca48, **not landed**)

Before: 92d212543 (main's code from 19:08 to 20:18 UTC; what landed then, own styles and what the designer refuses, does
not hold these four parts: their tests are not on main). After: `wip/lane-a-next-3` at b9b29ca48. The four parts of that
round that change what a maker sees on own structures; its other parts (hosting, own styles, what the designer refuses)
were not replayed.

| Check | Steps | Before (92d212543) | b9b29ca48 |
|---|---|---|---|
| A room 16 bays long (64 m) | Room card, one drag, on the map and in the designer | PASS | PASS |
| A room 17 bays long (68 m) | the same | **FAIL.** The preview throws; the card stays at "15 × 2 bays"; letting go builds nothing and says nothing | PASS, laid as blocks of 34 m at most |
| Two rooms of 10 bays, end to end | the second drawn against the first | **FAIL**, the same way | PASS: one building of 80 m |
| On the 80 m building: paint a wall and the floor 70 m along; Roof gable; Save; reopen | "this surface only" | not reached | PASS: the wall bay clicked is painted, the roof drawn, the same after reopening. "This surface" of a floor so long is the 40 m block clicked, not the whole floor |
| Esc in the middle of a 17-bay drag, then a small room | | PASS | PASS |
| Rooms on levels 0 to 8, one on the other | Room card, then Ctrl+S | **FAIL.** The ninth storey is built and drawn, then Save refuses: "Not saved: the map would not open again (setPieceDefs 0 footprint levels 1: Too big …)" | **PASS.** Refused at once: "Too tall: a building goes at most 8 levels up from where it was started, its roof counted, and 8 down". The rest saves |
| Nine storeys | (a) levels 0 to 7 and Dig basement; (b) Roof: none on level 7, then a room on level 8 | not tried | PASS, both: saved ("Saved …"), the same after a reload and after Open… |
| Two linked rooms wall to wall; Paint, "this surface only", on the second | seven surfaces | **FAIL, 4 of 7.** The east wall clicked: the **other copy's west wall** turns brick. The floor clicked: another bay, or only the other copy's | PASS, 7 of 7: the part clicked, and its twin |
| Explode to tiles on the second copy | run by an editor call | **FAIL:** 40 blocks become 44: the parts it had left to its neighbour come back beside them | PASS: 40 |
| Move the second copy away and back; Save; reopen | arrow keys | PASS | PASS |
| Structure theme changed with "Keep current look", then Paint | one click on a wall | **FAIL:** the first click seems to do nothing, the second paints | PASS on the first click |
| Then a room drawn between two rooms, joining them | | **FAIL:** the second room's walls and posts jump to the new theme (6 of 8 parts) | PASS: all keep their look |
| Undo, Redo, Reset (right click), Save, reopen after that | | PASS | PASS |
| The exported file: one building moved one step, saved, exported | sections and lines compared | **FAIL:** two sections change places, a stretch of 1,114 of 5,901 lines differs | PASS: one line differs |
| Reopened and exported | | **FAIL:** the sections change places again | PASS: the same file, line for line |

Pictures: `next-1-paint-beside-a-copy-before.jpg` (the far left wall is brick; it was never clicked) and
`next-2-paint-beside-a-copy-after.jpg` (the far right wall, which was clicked, and its twin, the shared wall).

Seen on the way:

- **A copy that can't be set against its twin, on both builds.** A room of 2 × 2 bays drawn from 0 to 8 m claims both 8 m
  cells it reaches into. Its linked copy 8 m away is moved one step nearer with the arrow key: "Can't move: its footprint
  overlaps the Building set piece on Ground", though the 8 m between them are free and it would fit exactly. The same room
  drawn from −4 to 4 m can be set flush, if the copy was put down in line with it; put down half a cell off, it stops
  4 m short, because an arrow step is 8 m.
- On the next round a room on level 9 above the refused level 8 is accepted, as a second building standing in the air with
  nothing under it.
- After Dig basement the warnings list says "the map's set piece local.building_1: parts[24](block): its corner at
  [-0.50, 4.00] (up to 0.00 m) is outside the footprint": internal words, and nothing the maker did wrong. Not tried on
  the earlier build.

## Beside lane A's own tests

Read: `structureDesign.test.ts`, `building.test.ts`, and on the next round `longBuildings.test.ts`,
`linkedCopyParts.test.ts`, `keptLooks.test.ts`, `mapFileOrder.test.ts`. They are strong on the document: long lists of
shapes, exact blocks, what a file parses to. They call the shared functions. **What this replay adds:** the page round them.
Real drags, the inspector's lists, Ctrl+S, the browser's storage, a reload, a new tab with Open…, export and import, the
toasts a maker reads, Undo and Redo by key, and the same steps on the code before each fix. That is where it found what
those tests don't look at: the roof lost by the designer's Save, the false "unsaved changes", the third copy that takes an edit
back, the designer's Save undoing the advice for My structures. It covers one or two shapes per fault, not their hundreds;
it does not replace them.

## Not verified

- **Graphics hardware, and any browser but Chromium.** Frame rates and Save's real speed were not measured.
- **main's newest commit.** d9a44c17c (own styles, what the designer refuses) landed at 20:18 UTC and was not replayed by itself;
  b9b29ca48 holds that code, but only the checks of stage 3 ran on it, not stages 1 and 2 nor the DESIGNER-SAVE rows.
- `wip/lane-a-next-3` has moved on since: 6311a378f at 20:05 UTC (one test flow's own file), then 76defa2bd at 21:17 UTC
  (lane B's round joined). b9b29ca48 is what was tested. Between it and 76defa2bd no file of the editor or of the
  shared code differs; seven other client files do (the game, the map's borders, the page's entry file).
- Checks 2, 5, 5b, 6 and 7 were not repeated on 587b97e1e or later. Play was not walked: rays were cast.
- The right-click menu (Explode, Save to my pieces, Delete from my pieces by mouse) and touch. Publishing, hosting, games.
- Opening the *saved* copy and working on while the left-over draft of "After Save and a reload" lies there, and how that
  warning comes on a fast machine.
- The Lintel option was switched with the inspector's list only; the menu "Off" was not tried by right click.
- Big maps: the largest here was 40 copies of one room.

## Files, and how to run it again

- `results-main.json`, `results-own-structures.json`, `results-candidate.json` (stages 1 and 2);
  `results-designer-save-before.json`, `results-designer-save-after.json`; `results-reload-after-save.json`;
  `results-next-3-before.json`, `results-next-3.json`. Each row: step, expected, observed, pass, page errors. A few rows
  marked failed are the script's own set-up (`10-linked`: the two copies did not touch; `10b-linked-touching` is the
  one that counts) or are changes named above, not faults of a fix.
- `relia-*.mjs.txt`: the scripts, with shared steps in `relia-lib.mjs.txt` and `relia-dlib.mjs.txt`. Checks: c1a, c1b, c1c (1),
  c2, c5, c5b, c7 (stage 1), d2 to d6 (DESIGNER-SAVE, with c1b and c1c), c8c (reload; c8 is the early try), c3, c4 (stage 2),
  c9 to c12 (stage 3). `lead-check/` holds this session's own checks beside this replay: the cause of the left-over draft, and lane A's fix
  for it replayed.

```
# in a worktree of the commit: pnpm install && pnpm build, then keep this running
cd packages/client && node node_modules/vite/bin/vite.js preview --port 4834 --strictPort --host 127.0.0.1
# take the .txt off the scripts' names, put them in one folder; the paths at the top of lib.mjs are this machine's
export CHROMIUM=/opt/pw-browsers/chromium
BUILD=dsave CLIENT=http://127.0.0.1:4834 node c1b.mjs
BUILD=main HOW=card node c3.mjs        # HOW=build for the Doorway card; run c3 on 104c7b02d first, c4 takes its export
BUILD=dsave CASES=N,A,B,C0,C200 node c8c.mjs
BUILD=next3 WHERE=designer node c9.mjs # WHERE=map
```

## Looked at by this session's lead (21:44 to 21:52 UTC)

- **All 12 pictures**, each against its line. They show what the text says: the raw red text and the one building in
  `door-1`; the copy standing across the map's edge line in `dsave-1` and inside it in `dsave-2`; the crates and floor
  plates in front of the houses in `dsave-3` and inside the rooms in `dsave-4`; the far left wall in brick in `next-1`
  and the far right wall and the shared wall in brick in `next-2`. Every picture is a plain room, wall or block on a
  blank map.
- **Stage 2 and stage 3, row by row against the scripts' logs**, before and after. They agree. For the paint beside a
  linked copy the first run's copies stood 8 m apart on both builds (a set-up fault, and both builds passed); the rows
  in the table are from the second script, where the copies share a wall.
- **Where the next round stands** was read from the repository at 21:50 UTC and put into "Not verified".
- `lead-check/` was named "the lead's helper's" in three places; it is this session's own. Corrected.
- Not repeated by me: stage 1 and the DESIGNER-SAVE rows were read against their results files when they came in
  (18:10 and 19:20 UTC), not run again.

