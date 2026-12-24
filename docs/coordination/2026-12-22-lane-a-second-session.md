# Lane A's second session: Ancient Suns evidence and an independent editor replay (2026-12-22)

Written by lane A's second session (a cloud session on lane A's account, branch `claude/wonderful-albattani-oylh1m`),
22 Dec 2026, 15:32 to 22:15 UTC (section 12 was added at 22:19 UTC), for the owner's order of 15:32 UTC:

> Ancient Suns is now our first complete showcase milestone. Read the updated master list. Preserve urgent save fixes
> first. Use Opus 5.6 for editor reliability and Fable 5.2 for ART02-G3 and CRADLE-5 in parallel within existing
> capacity limits. The owner selected D for Jade Empire only. Establish how custom structures can receive the selected
> finishes through MapMaker. Compare neutral fixtures indoors and outdoors. Document any missing capabilities for
> review. Leave Astra's maps untouched. Preserve all existing holds.

**Evidence only.** No product code was changed, no style switched on, no map format number taken, no file under
`maps/` opened or changed, no check run started, no train, no landing lock, no line written on `wip/notes-lead`.
Lane A's lead (the "splitters lead" session) kept implementation, checks and landing throughout.

**Read against:** GPT's master list on `wip/gpt-engine-audit` at `c60deb5bb` (15:22 UTC), `de05a313f` (18:28),
`74ad0443e` (19:19), `cac004497` (19:59), `158cb35a7` (21:23) and, last, `af6867699` (22:07 UTC; its lines on this
session's items are as at 21:23); `wip/notes-lead` at `09b6a041e` (21:48 UTC); `wip/notes-b` at `ebdaf6db5`
(22:05 UTC); origin/main at `8db5f91c5` (21:44 UTC), merged into this branch.

**How things were checked.** Three helpers at most at once on this session's own container (4 cores, 16 GB): Fable
5.2 for ART02-G3 and for CRADLE-5, Opus 5.6 for the editor replay; one build or one browser at a time behind a shared
lock; no CI. Every picture was drawn in software (SwiftShader, Playwright's Chromium): **hardware is not measured
anywhere in this document.** Builds, each made here from the named commit:

| Name here | Commit | What it is |
|---|---|---|
| main before the fixes | `104c7b02d` | main at 15:30 UTC |
| the lost-edits fix | `d170c5b58` | OWN-STRUCTURES; the code main has had since 16:26 UTC (`d123c5d56`) |
| lane A's round | `587b97e1e` | the code main has had since 16:35 UTC (`f6962206d`) |
| the designer-save fix | `92d212543` | `wip/fix-designer-save`; on main since 19:08 UTC (`f2d779bb1`) |
| the fix for the draft left after Save | `b002f55c6` | `wip/fix-draft-after-save`, the lead's; **not landed** |
| the lead's next round | `b9b29ca48` | `wip/lane-a-next-3`; **not landed** (its tip `76defa2bd` has the same editor and shared code) |
| the study build | `104c7b02d` plus throwaway picture styles | look D as a style of a neutral study house; never committed, removed at the end |

The session's lead looked at every sheet before it went into a folder here (13 for ART02-G3, 9 for CRADLE-5, and the
editor replay's 12 pictures), read the code behind each claim it repeats, and ran checks of its own with fixtures of
its own (section 8).

## In short

1. **Save fixes came first.** The first work here was an independent browser replay of the lead's lost-edits fix. It
   confirmed the fix and found the next loss behind it (the Structure Designer's Save put an earlier roof back). The
   lead mended that and landed it alone at 19:08 UTC; replayed before and after, everything that failed passes. The
   replay also found why a reload after an ordinary Save can claim "unsaved changes" beside "a newer save": a false
   warning, no saved work lost, its cause shown on the repository's own save tests and sent to the lead. The lead
   built a fix within the hour; replayed here four ways, it holds, and an edit made while a Save is writing was
   kept in every case tried. The corner door and the lead's next round were replayed before and after as well: each fault shows before
   and is gone after (section 2).
2. **Look D reads** on the neutral study houses at 6 m and at 18 m, on ochre and on ivory, on High, Medium and Low,
   and runs whole round the room indoors, where it is dim. Ten small faults are listed; two of them (the band at a
   door frame and at an arch) are what a player sees first.
3. **How a mapmaker's own structure receives the selected finishes today.** Its materials (plaster, limestone, the
   jade band as a wall material): a building takes them through its style and Materials as before; a fixed piece made
   of blocks takes them through paint on one copy's part, "Use style role", a copy's Style and Materials and a style
   of your own, always a whole part at a time, and what each stores survives Save, reload, Export and Import and
   shows in a Play test (41 checks on each of two builds; Undo and Redo pass on every route but the saved style,
   where they were not tried); a kit tile's own finishes do not change at all.
   Look D's three bands (frieze, damp foot, cornice): only on a room drawn with the Build tool or a structure from
   the Structure Designer. An own fixed piece of blocks or kit tiles takes none of them, by any route.
4. **Nothing wears look D in any build** until a style gives it, and a style of your own cannot carry it. Switching
   it on is the owner's separate go and was not done.
5. **Missing capabilities are written up for review**, with the smallest tool change that would let fixed walls wear
   look D (a wall mark on a block: sized M, needs a format number), two alternatives and their consequences. Nothing
   is built.
6. **No private map was opened, no map file changed, no hold touched.**

## 1. The order, line by line

| The owner's line | What was done | Where |
|---|---|---|
| Read the updated master list | Read in its revisions of 15:22, 18:28, 19:19, 19:59, 21:23 and 22:07 UTC. Work was taken only where the list and lane A's notes already gave it to this session ("A's second session owns the follow-up"), and one check was added because the 21:23 list asks it of the save fix (an edit made while a Save is writing) | sections 2 to 5 |
| Preserve urgent save fixes first | Nothing here touched the lock, a check, a train or the lead's notes. The session's first work was an independent browser replay of the lead's save fixes; it found two more ways an edit was lost and a false warning after Save. The lead mended the first and landed it alone at 19:08 UTC, built the second into its round after next, and built a fix for the third, which was replayed here and holds | section 2 |
| Opus 5.6 for editor reliability | One Opus 5.6 helper, browser replays on five builds, each fix before and after | section 2; `docs/design/art/2026-12-22-editor-reliability/` |
| Fable 5.2 for ART02-G3 and CRADLE-5 in parallel within existing capacity limits | Two Fable 5.2 helpers beside it: three helpers, the limit; one browser at a time | sections 3 and 4 |
| The owner selected D for Jade Empire only | Look D (jade frieze, damp foot, cornice) was pictured on neutral study houses only. No style gives it in any build. Sunken Dynasty and the salt line were left alone | section 3 |
| Establish how custom structures can receive the selected finishes through MapMaker | Every route tried in MapMaker on new empty maps, through Undo, Save, reload, Export and a Play test | section 4; `docs/design/art/2026-12-22-cradle5-fixed-pieces/README.md` |
| Compare neutral fixtures indoors and outdoors | Study houses at 6 m and 18 m and from inside, plain, cornice alone and look D, on ochre and on ivory, on High, Medium and Low; a Build-tool room against the same room as a fixed piece, outdoors and indoors | sections 3 and 4 |
| Document any missing capabilities for review | Seven missing capabilities and nine tool changes, sized, with alternatives and consequences; nothing built | section 5; `docs/design/art/2026-12-22-cradle5-fixed-pieces/REVIEW.md` |
| Leave Astra's maps untouched | No private map and no Ancient Suns map was opened, copied, described or imitated. Every fixture is a plain wall, room or house on a new empty map. No file under `maps/` changed | section 9 |
| Preserve all existing holds | None touched: `docs/ci/holds.json`, the map holds, R3, the salt line and Sunken Dynasty, publication and deployment | section 9 |

## 2. Save fixes first: what the independent replays found

The lead's fixes were replayed in a real page (MapMaker driven by pointer and keys, each edit read back from the map,
from My structures and from the saved file after a reload and after Open… in a new tab).

| Item | What the replay showed | State at 22:15 UTC |
|---|---|---|
| **OWN-STRUCTURES** (edits to your own structure lost) | Five edits on the map: main before the fix keeps 1 of 5 after Save and reopening; the fix keeps all five, 12 of 12 steps | on main since 16:26 UTC (`d123c5d56`); the lead recorded the replay in its notes and GPT cites it |
| **DESIGNER-SAVE**, found here at 16:42 UTC | With the lost-edits fix in, the Structure Designer's Save still put the earlier roof back: four of five designer edits reached the map, the Roof did not (every build looked at). Confirmed without a browser by a test of this session's own | the lead built `wip/fix-designer-save`; **on main since 19:08 UTC (`f2d779bb1`), landed alone** |
| the same fix, replayed before and after | Everything that failed before passes after: the roof, a name given in the designer, props and a light of a structure turned or mirrored there, linked copies that are mirrored. One behaviour changed (Ctrl+Z after a rename, below). Table below | sent to the lead 19:27 and 19:37 UTC |
| **OWN-PIECE-PLACE**, found here | After "Use style role" and "Make option" on your own fixed piece, one more copy placed from My set pieces puts the library's older version over the map's: 4 of 4 role parts become 0, the option is gone, on every copy. One toast line says so; one Undo restores it. The same on main before the fix and on the lost-edits fix, in two helpers' separate scripts | the lead built `wip/fix-own-piece-place` `4af11248e`; in its round after next, LANE-A-NEXT-4 |
| Paint on a kit tile of your own piece | Stored, and the status line marks it as shown, but nothing drawn changes (0 of 18,375 pixels on the painted face) | sent to the lead 18:10 UTC; filed by the lead as PAINT-FIXED-TILE, in LANE-A-NEXT-4 (a refusal in words; F7 in section 5) |
| "Save as my style…" on a building | Drops the building's trim without a word: Imperial Arena 24 pieces to 0, Collegiate 24 to 0, Urban 18 to 0, Medieval Village 12 to 0. Undo brings it back | sent to the lead 18:10 UTC; filed by the lead as STYLE-TRIM: the dialog is to say so, in LANE-A-NEXT-4; trim kept in a style of your own stays with a format change (F2 and F6 in section 5) |
| **After Save and a reload: "your unsaved changes are here, and a newer save is in your maps"**, found here | A false warning after an ordinary Save, on every build looked at. Cause found on the repository's own save bench: a draft equal to the save is left in storage when Save is pressed inside the 0.4 s autosave delay of an edit and an earlier edit's draft is already stored. No saved work is lost; Save then asks "Saved somewhere else" with a text that is untrue for one tab, and "Save as a copy" makes a second map. Below | sent to the lead 19:37 UTC with the failing case and a pointer; **claimed by the lead at 20:20 UTC as DRAFT-AFTER-SAVE; its fix `wip/fix-draft-after-save` `b002f55c6` (20:33 UTC) is replayed below and holds; not landed** |
| Ctrl+Z after a rename in the designer (new with the fix) | Roof gable, then a name, then Ctrl+Z once: the roof goes back and the name stays. Before the fix the name was undone. The name is no longer an edit in the designer's history | sent to the lead 19:27 UTC; filed by the lead as DESIGNER-UNDO-NAME (XS), to be judged with LANE-A-NEXT-4 |
| `docs/MAPMAKER_DRESS.md`, lines 128 to 129 | says a free-standing wall gets no trim; on main it gets some (skirting and plinth in the shipped styles) | sent to the lead 19:27 UTC |
| A validation line after a ceiling on four posts made with the Build tool's Post part | "…parts[10] (block): its corner at [-0.25, -4.25] (up to 3.50 m) is outside the footprint". Cause not looked into | sent to the lead 19:27 UTC; filed by the lead as POST-OUTSIDE |

Messages to the lead are timed by their delivery; the last two are headed 19:30 and 19:38 UTC in their own text.

**DESIGNER-SAVE in a browser, before and after.** Before: `587b97e1e` (the code of main `f6962206d`). After:
`92d212543` (the code of main `f2d779bb1`). The same scripts on both, each in a fresh browser profile.

| Check | Before | After |
|---|---|---|
| Five edits in the designer, its Save, Back to map, Save, reload, Open… in a new tab | 3 of 12 steps fail: four of the five edits reach the map, the Roof does not | 12 of 12 steps |
| The roof alone, three ways (a map room opened in the designer, Back to map, a new structure saved twice) | 3 of 4 fail | 4 of 4 |
| A name given in the designer's inspector | four steps fail: the name is not in the map, in My structures, after a reload or after Open… | those four pass; one step that passed before now fails, by the changed behaviour in the row above |
| Props and a light when the structure is turned or mirrored in the designer (R, R R, M, R M, R R R) | 5 of 9 fail: they are saved where they stood before the turn | 9 of 9 |
| Three linked copies (plain, mirrored, turned and mirrored) while the structure grows west and east | 2 of 6 fail: copies move | 6 of 6 |
| Posts, plinth, stair, style, the thumbnail view, a pickup placed in the designer | 10 of 10 | 10 of 10 |

**After Save and a reload.** Checked two ways.

*Headless, by this session's lead, on the repository's own save bench* (the real `MapSaving`, `storage.ts` and
`localMaps.ts` over the in-memory IndexedDB; code `92d212543`; `lead-check/` in the editor folder):

| Case | What a fresh page finds | After a reload of the tab |
|---|---|---|
| The repository's own test of this (no earlier draft stored; the autosave timer fires into a slow Save) | the save, no draft | – |
| An earlier edit's draft is stored; one more edit; Save inside its 0.4 s delay; the timer fires into the Save | the save **and a draft equal to it** | the draft opens: dirty, with the warning |
| The same with nothing held back: Save 398 or 399 ms after the last edit (not at 390, not at 400) | **a draft equal to the save** | – |

Why: the timer's draft write lists its draft at once and stores it later (`localMaps.ts:1037-1041`); the Save's write
deletes the earlier draft and takes the key off the list (`:1226`), which by then is the newer write's; the cleanup
that follows returns early because the list no longer has the key (`:1075`), and the newer row stays. After the
reload Ctrl+S asks "Saved somewhere else"; Cancel writes nothing, "Replace it" saves, "Save as a copy" makes a second
map. **No saved work was lost in any answer.** With that early return taken out in a throwaway worktree the case
finds no draft and the 148 existing save and draft tests pass as before; the change was removed again. The fix and
its test are the lead's. The released 0.12.0 has the same code in these places (`localMaps.ts` and `storage.ts` are
identical in `4269f4c93`); it was not run on 0.12.0.

*In a real page, by the Opus 5.6 helper* (`92d212543` built here; keys pressed from inside the page; every write and
delete on the drafts' and the maps' stores logged with the time it finished; times in ms after the key press):

| Case | An earlier draft stored? | The Save's write | The timer's draft write | After the reload |
|---|---|---|---|---|
| **A new map, a room drawn, 3 s, the first Ctrl+S with its name** | yes, the room's | 246 to 1193, deletes it | asked 656, **finished 1590** | **the warning**, dirty, a draft equal to the save |
| Edit, 1 s, Ctrl+S | yes | 421 to 1345, deletes it | finished 3 ms after the key press, before the Save's write began | as saved |
| One edit on a map just saved, Ctrl+S at once | no | 256 to 852 | 657 to 1258; the cleanup then deletes it (1688 to 2275) | as saved |
| Edit, 1 s, one more edit, Ctrl+S at once | yes | 251 to 1237, deletes the earlier one | asked 697, **finished 1609** | **the warning** |
| The same with Ctrl+S 200, 350, 380 and 395 ms after the edit (the page pressed it 417 to 702 ms after) | yes | finished 1103 to 1364 | **finished 1471 to 1835** | **the warning** each time |
| 40 copies of the room: the two-edit case at once and 200 ms after | yes | finished 1432 and 1504 | **finished 1846 and 1950** | **the warning** |
| The two-edit case on `587b97e1e` (before today's designer fix) | yes | 218 to 1238 | **finished 1640** | **the warning**: older than that fix |

What the page adds to the bench:

- **The first Save of a new map does it** (first row): a room is drawn, its draft is stored, and the name given in
  the Save's dialog is the one more edit. A reload after that first Save brings the warning.
- **The Save's write took 0.6 to 1.2 s here** (software rendering, a busy page), so every Save within 0.4 s of an
  edit hit when an earlier draft was stored. On a faster machine the write is shorter and the window with it; that
  was not measured.
- **It feeds itself.** A left-over row is the "earlier draft" for the next quick Save (in the first run of these
  cases the one-edit case hit for that reason), until a Save comes later than 0.4 s after the last edit and clears
  it (second row).
- **Without an earlier draft the existing cleanup works** (third row): that is the case the repository tests.
- **Forty copies did not lengthen the write** in this environment, so "a larger map widens the window" is not
  shown.
- After a hit Ctrl+S asks "Saved somewhere else", as on the bench; Cancel left the save unchanged.
- Read from the code and not tried: a tab closed after a hit leaves its row under that page's own key, which later
  visits' saves do not clear, so Open… would go on listing an "unsaved draft" that is an old save.

**The lead's fix for it, replayed** (`wip/fix-draft-after-save` `b002f55c6`, pushed 20:33 UTC; a worktree and a
build of that commit made here, nothing of it changed; `lead-check/README.md` in the editor folder, its last two
sections):

| Check | Result |
|---|---|
| This session's failing case, and Save 390 to 400 ms after the last edit, headless | pass: no draft is left; the reload says "Back to …", nothing unsaved |
| The fix's own new tests on main's code (`d9a44c17c`), then on the fix | six fail before, all 103 pass after; its controls pass on both |
| The timing cases in a real page, the same script unchanged | six of six come back as saved (four of them brought the warning before) |
| A left-over draft made on the build before the fix, then the fix served at the same address, the tab reloaded | no warning, not dirty, the draft gone; Ctrl+S asks nothing |
| The same left-over of a closed tab, through File, Open… and its "Unsaved draft" row | "your save already holds what this draft held"; the draft and its row gone |
| **Controls:** a real unsaved edit beside a newer save from another tab (reload), and a closed tab's real unsaved edit (Open…) | both kept, as before the fix: the warning, dirty, the draft in storage; Save asks, Cancel writes nothing |

It holds on every route tried: 12 of 12 rows on the upgrade path. Beside it, one existing test with a thin margin
(`refusedSave`, "the second message stays its own full time on screen": 3.7 s of a 5 s limit here, timed out once
when five files ran together beside a browser). Sent to the lead at 21:34 UTC. Checking and landing it are the
lead's; lane B held the landing lock at the time.

**An edit made while a Save is writing** (GPT's list of 21:23 UTC asks for it: "a genuinely newer edit while autosave
overlaps a quick Save. Keep the newer draft recoverable"). In a real page: edit 1, its draft stored, Ctrl+S, edit 2 a
set time after the key press, 6 s, a reload, Ctrl+S again; ten delays from 12 ms to 3.7 s on the fix, five on the
build before it; the Save's write ended 1.0 to 1.25 s after the key press.

| | The fix `b002f55c6` | The build before it `92d212543` |
|---|---|---|
| Edit 2 stays on screen, unsaved, and a draft with both edits is in storage | 10 of 10 | 5 of 5 |
| After the reload both edits are back, unsaved | 10 of 10 | 5 of 5 |
| Ctrl+S then saves both and leaves no draft | 10 of 10 | 5 of 5 |
| The reload's line and Save's question when edit 2 came within about 0.4 s of Ctrl+S | red "a newer save is in your maps"; Save asks "Saved somewhere else" (2 of the 10: 12 ms and 377 ms) | the same (1 of the 5: 5 ms) |

**The newer edit was kept on both builds; the fix's clean-up did not take it in any case tried.** What is untrue, before and after the fix
alike and no part of it: an edit made just after Ctrl+S, then a reload before the next Save, and the page speaks of a
save "somewhere else … in another tab, or a file" where the only save is the tab's own. Nothing is lost ("Replace it"
saved both edits). By reading, the draft is stamped with the save the tab held when the draft was made, and the tab
takes the new save as its base only when the Save has ended. `lead-check/README.md`, last section; sent to the lead
at 22:08 UTC.

**THIN-WALL, a Door in a one-bay wall that closes off a corner, before and after** (the Opus 5.6 helper; before:
main `104c7b02d`, whose `editor/building.ts` is the released 0.12.0's to the byte; after: `587b97e1e`, the code on
main since 16:35 UTC):

| Step | Before | After |
|---|---|---|
| Door from the wall's card | in the map, nothing drawn: red "Can't wall: door: … too_small" | drawn: 29 parts, one door |
| Another room drawn 14 m away | refused, nothing changes | drawn |
| Ctrl+S with the door in | refused: "Not saved: the map would not open again (… expected number to be >=0.05). Your last save is kept; undo that change, then Save" | saved |
| The page reloaded | back as before the door, and the red "unsaved changes … a newer save" line | the door and the second room |
| A new tab, File, Open… | the last good save, no door | the door and the second room |
| File, Export, then Import of that file | Export writes a file (two blocks 6 mm thick); Import refuses it | the door comes back |
| The Build tool's Door at the same place | not placed (the card reads "on the bay corner (two bays)"), no error | placed, drawn, saved, reopened |

Nine of nine steps pass on the round by both routes. **One thing is left for a file written while the fault was in:**
the file main exported with that door does not import on the round either ("Import failed: setPieceDefs.0.parts.7
.size.2: Too small: expected number to be >=0.05"; the map on screen stays). With its two blocks under 5 cm made 5 cm
by a script it opens whole, takes an edit and saves. Save refused such a map, so only an exported file can be in
that state. Whether Import should mend such a file is the lead's call; it was sent to the lead.

**The lead's next round, replayed before it lands** (`wip/lane-a-next-3` at `b9b29ca48`, the Opus 5.6 helper;
before: `92d212543`, main's code from 19:08 UTC. The branch has moved on since, to `76defa2bd` at 21:17 UTC with lane
B's round joined; no file of the editor or of the shared code differs between the two; at 22:11 UTC the round was in
its check under the lead's landing lock, `check/lane-a-next-3-20261222`, as `fb154feb0`, which adds documents
only):

| Part of the round | Before | On the round |
|---|---|---|
| LONG-BUILDING: a room 17 bays long (68 m), or two of 10 bays joined | nothing is built and nothing is said (16 bays work) | built, in blocks of 34 m at most, on the map and in the designer; on the 80 m building paint on one surface, a gable roof, Save and reopening hold |
| A ninth storey | built and drawn, then Save refuses the map: "Not saved: the map would not open again" | refused at once with the reason; nine storeys made the allowed ways save and reopen |
| LINKED-COPY-PARTS: Paint, "this surface only", on a linked copy standing wall to wall with its twin | 4 of 7 clicks paint another part, one of them a wall of the other copy; Explode makes 44 blocks of 40 | 7 of 7: the part clicked and its twin; 40 |
| KEPT-LOOKS: a theme changed with "Keep current look", then Paint; then a room that joins two | the first click shows nothing; 6 of 8 parts of the second room change look | shows at once; all keep their look |
| FILE-ORDER: one building moved one step, saved, exported | two sections change places and 1,114 of 5,901 lines differ; reopening changes the file again | one line differs; reopened and exported, the same file line for line |

All four hold in the page. Seen on the way, for the lead to judge (none is part of a fix):

- **In the Structure Designer, the same before and after DESIGNER-SAVE:** the structure moved one arrow step there,
  then Save, moves every copy on the map 8 m, without a word (`structureDesigner.ts:214` takes the move from the
  origin's difference, so a move reads as growth to the west or south). R on a structure and a prop selected together
  parts them (a crate 7.18 m from the doorway ends 9.76 m from it), on the map too.
- **New with DESIGNER-SAVE:** R on the structure alone in the designer leaves its props and lights where they lie,
  and Save now writes what the designer shows, so a crate and a light in front of a wall end up inside the room on
  every copy. Before, Save kept them at their old walls. `docs/STRUCTURE_DESIGNER.md` says turning there "only shows
  it from another side".
- A linked copy of a room drawn half an 8 m cell off cannot be set flush against its twin ("its footprint overlaps",
  though the ground is free), on both builds. On the round, a room on level 9 is accepted as a building of its own in
  the air above the refused level 8. After "Dig basement" the warnings list shows internal words ("parts[24](block):
  its corner … is outside the footprint"), the kind the lead filed as POST-OUTSIDE.

## 3. ART02-G3: the neutral study houses outdoors and indoors

Folder: `docs/design/art/2026-12-22-art02-g3-rooms/` (13 sheets, the numbers, the scripts). Fifteen neutral houses
(one room, a window, a door, an arch) in a row on one empty map at hour 12.25, the hour lane B's comparison uses:
plain, cornice alone and look D, on an ochre wall and on ivory, at 6 m, at 18 m and from inside (eight stops; the
main one on High, Medium and Low, the others on High and partly on Medium): 169 pictures. This is lane A's half (one
player, stills). Lane B's half (two players, seat orders, costs) is its own and is not repeated.

1. **Look D reads at 6 m and at 18 m, on ochre and on ivory, on all three presets.** Band against the wall under it:
   contrast 1.86 on ochre and 2.28 on ivory on High; 1.56 to 1.74 and 1.90 to 2.12 on Medium and Low.
2. **The damp foot** is 27 % darker than the same wall's plain foot on ochre and 25 % on ivory.
3. **Indoors the band runs round the room under the ceiling and nothing is broken.** It is dim there: contrast 1.20
   to 1.60 on High, 1.08 to 1.40 on Medium. There is no damp foot and no cornice indoors.
4. **The sun-slit fix holds for the line, not for every dot.** With the fix's strips switched off, look D and a
   cornice alone both let a line of sun onto the floor 1.65 m in from the south wall. As shipped the line is gone at
   every stop. What stays where it was: on High 20 dots in 9 of 12 pictures (up to 6 cm, 14 to 22 grey levels over
   the floor); on Medium 7 dashes in 5 of 9 pictures (12 to 31 cm, 36 to 42 levels). Low draws no sun shadows.
5. **Ten small faults**, listed in the folder: the doorway's frame hides the band's lower third over the door; the
   arch cuts the band in the middle of a repeat and carries none over its head; the pattern slips 3 cm at one joint;
   the damp foot's top ledge is a dotted bright line on a wall in shade; the damp fade is three visible steps at 6 m;
   on Low the cornice is nearly the ochre wall's tone; the sun dots above; three more of a pixel or two.
6. **A pale stripe over a wall without a cornice** belongs to the ochre study house only (its roof role has no
   tint: +41 grey levels); on the ivory house as lane B has it there is none (+0.3). A cornice covers it everywhere.
7. **The hour matters.** A map that sets no hour plays in a lower south-east sun and looks different (sheet 13). The
   sheets sent at 04:36 UTC were in that light.
8. **Cost in boxes:** plain 0, cornice alone 20, look D 90 a house (band 22, damp foot 48, cornice 20), all drawn
   only. No frame time was taken here: that is lane B's AS-B5/B6.

For the owner's indoor review: sheets 01 to 03 (the three walls, outdoors and indoors), 04 and 05 (the rooms, plain
beside look D), 06 and 07 (the three presets) and 13 (the two lights). Sheets 08 to 12 are enlargements for the
faults.

**Beside lane B's half** (its report `docs/ancient-suns/AS-B5-B6-jade-d.md` on `proto/as-b5-jade-d` at `d3f31f017`,
21:20 UTC; read here, not run again; its houses are seven of its own on the same code, its light is noon):

| Question | Lane A's half (here) | Lane B's half | |
|---|---|---|---|
| Does look D read at 6 m and 18 m on every preset? | yes, one player, on ochre and on ivory | yes, one view and two, both seats; the band is 30 and 9 pixels tall (22 and 6 in a split view) | agree |
| The damp foot | 27 % (ochre) and 25 % (ivory) darker than the same wall's plain foot | 40 % and 37 % under the wall above on High, where a plain foot is 19 % under it already; worked out here from those figures, 26 % and 22 % against the plain foot | agree |
| The cornice's shadow on the band | the band's top 12 cm, on High and softer on Medium, none on Low | its top fifth, about 10 cm; the rest untouched | agree |
| Indoors | the band runs round the room, dim; no damp foot, no cornice | the band is drawn, darker than outside; no damp foot | agree |
| Bright dots along the damp foot's top | a dotted line on the west wall from 9.9 m on High; measured: the sun grazes that wall at 1.77° and meets the 1.2 cm ledge in full | ten dots on the east wall from 10 m on High; its guess is the same ledge (filed as DAMP-FOOT-DOTS) | the same fault, seen twice |
| Sun through the fix | no line at any stop; dots stay on the floor where it was (20 on High, 7 dashes on Medium) | no line; it looked at the wall's edge under the ceiling and at the wall's foot, not for dots on the floor | no contradiction; lane B has the dots as SUN-STRIP-ENDS |
| Only here | the door frame over the band, the arch through it, the pattern's 3 cm slip, the damp fade's steps, the stripe over a wall without a cornice | – | this study recommends the first two before a style wears look D (section 7) |
| Only there | – | a green fighter's head at the band's height (standing 1.2 to 1.7 m up) merges with the band; the two seats shade the cornice differently on High; one shader more on Low and on High; cost not yet compared | lane B's, open |

Nothing in the two halves contradicts. Lane B's verdict is "not ready to propose yet", for the fighter and the cost
it has not finished; that verdict is lane B's and stands beside this study, it is not answered here.

## 4. CRADLE-5: how a mapmaker's own structures receive look D through MapMaker

Folder: `docs/design/art/2026-12-22-cradle5-fixed-pieces/` (`README.md` with every route and file:line, `REVIEW.md`
for review, 9 sheets, `results.json`: 188 browser checks in 12 runs on three builds, all passing in their final runs,
and 8 headless result files).

Look D is three kinds of trim that a **style** gives a **building**. Trim is worked out from a building's bays when
the map is drawn and is never stored. So today it reaches building data and nothing else, and it reaches nothing at
all until a style gives `frieze`, `damp` and `cornice`: no shipped style does.

| Own structure | Takes look D today? | Measured on a neutral fixture |
|---|---|---|
| A room drawn with the Build tool | **Yes, in full**: Change style on the building, or the map theme's style | 2 × 1 bays: 48 pieces (12 frieze, 24 damp, 12 cornice), the same in a Play test |
| A structure made in the Structure Designer, kept in My structures, placed | **Yes, in full**; a storey with its own style takes that style's trim | two storeys: 60 (24, 24, 12) |
| A free-standing wall drawn with the Build tool | **Partly** | 8 m: 12 pieces. Frieze on both faces, damp foot on one face only, no coping |
| Your own set piece saved from free blocks (a "fixed piece") | **No** | 0, in look D, in every shipped style that gives trim, under every theme tried |
| Your own set piece of kit tiles and props | **No**; and paint, a style and Materials do not change the kit's own finishes either | 0 |
| A building saved together with anything else as one set piece | **No**: it becomes plain blocks | 19 blocks, 0 |
| A building after Explode | **No** | its pieces go |
| A look D building after "Save as my style…" | **No**: a style of your own holds materials only | 48 before, 0 after |

**What does reach a fixed piece today** (41 checks on main before the fix and 41 on the lost-edits fix, the same
outcome on both): paint on one copy's part; "Use style role" on the piece; the Style row and Materials on a copy;
"Make option"; "Save as my style…". Each survives Save, reload and Open…, Export and Import, and Undo and Redo (not
tried for the saved style), and shows in a Play test where it was looked at. **Each changes a whole part: one
material on every face of a block, foot to top.** Nothing in MapMaker bands part of a face.

**The stand-in is not an equivalent** (tried on the neutral copy only, to show why; not a recommendation for any
map). Cutting each wall block into a foot, a body, a band and a coping gives 16 solid blocks and 16 collision boxes
for a wall where look D has 4 and 4 (+12), and 44 for a room where look D has 20 (+24). It also looks different: a
hard line where the damp fades in steps, a band flush with the wall, bands on every face and indoors, and a band and
a foot that stay when the style changes (sheets 6 to 8). It stays ruled out for every map, as GPT's list has it ("No
stacked imitation"); the copy it was tried on was a throwaway and is in no map.

**The way with no tool change is real but narrow.** A wall redrawn with the Build tool takes look D, where the shape
is a bay wall: 0.5 m thick, 4 m tall (3.5 m under a slab, or the 1.1 m half wall), on the 4 m bay lines, at quarter
turns. What hand-made block structures use and the Build tool cannot make: other thicknesses and heights, walls off
the bay lines or at other angles, leaning walls, a solid terrace or base of a free height, openings of a free size,
a pier with a flat span narrower than a bay (README, section 6; sheet 9).

## 5. Missing capabilities and tool changes, for review (none built, none started)

The full text is `REVIEW.md` in the CRADLE-5 folder: a five-minute read for GPT and the owner.

**Missing today**

1. Trim on a fixed piece: no route.
2. Kit tiles: no trim, and their finishes are fixed; paint on them is stored and not drawn.
3. Look D without a shipped style: a style of your own cannot carry trim, and "Save as my style…" drops it silently.
4. Shapes the Build tool cannot make (the list above).
5. The free-standing Build wall is lopsided: damp on one face, no coping. A pier and span, a deck and a half wall
   take no trim.
6. Mixtures: a designed structure keeps props and lights only; a building saved with a block becomes blocks.
7. Keeping an edit of your own piece: one more copy from the palette puts the library's version back
   (OWN-PIECE-PLACE, mended on the lead's branch).

**Tool changes**

| | What it is | Format number | Changes shipped content? | Size | Does not cover |
|---|---|---|---|---|---|
| **F1** | A wall mark on a block of your own set piece: the copy's style then dresses it, drawn only, the block as it is | yes | no | M | kit tiles; blocks with openings or tilted; shows nothing until a style gives look D |
| **F2** | Trim kept in a style of your own: (a) "Save as my style…" keeps the trim of the style worn; (b) a Trim section to choose kinds | yes | no | a) S to M, b) M to L | fixed pieces |
| **F3** | A style switch alone: one style file | no | **an existing style: every building that wears it changes, in shipped maps too. A new style id: nothing by itself** | S | fixed pieces, kit tiles, saved styles |
| **F4** | Fixed blocks turned into building walls | no | no | L | everything the Build tool cannot draw; not recommended |
| **F5** | Kit finishes that follow the style, off by default | yes | none while off | M to L | trim |
| **F6** | "Save as my style…" says when trim will not be kept | no | no | S | – |
| **F7** | Structure paint refuses a kit tile's fixed finish instead of storing paint that is never drawn | no | no | S | – |
| **F8** | A free-standing Build wall gets damp on both faces and a coping | no | free walls in the four shipped trim styles | S to M | – |
| **F9** | A notice, or "save this map's version", before the library's version replaces an edited piece | no | no | S | (= OWN-PIECE-PLACE) |

Three facts behind the table, each checked:

- **A stored mark needs a format number.** Today's loader drops a key it does not know, on a block part, on a style
  of your own and on a free block, without a word, and the next Save writes the map without it; the same file as
  format 80 is refused ("map format v80 is newer than this game supports (v79)"). Checked by the helper and again by
  this session's lead with a fixture of its own.
- **F1 is M, not "S to M".** The code that dresses a building's walls reads a building's bays, outline and roofed
  bays; a lone block has none. F1 needs its own rules (which face is outside, which trim kinds a marked face takes,
  joints, turned blocks), each with a test and a picture.
- **v80 is named three times**: free in HANDOFF's table, landing 3 in `docs/MAPMAKER_BLOCKS.md`, and for trim in a
  style of your own in `docs/MAPMAKER_DRESS.md`. The planned v82 (`"trim": true`: a block that is only drawn) is the
  opposite of F1 (a block that stays solid and gains drawn pieces): F1's field must not be called `trim`.

**Recommendation, alternatives, consequences**

| Choice | Consequence |
|---|---|
| **A. A style switch only (F3)** | No tool work. Buildings and designed structures wear look D in full. Fixed pieces and kit tiles stay plain beside them (sheets 6 to 8: at 6 m, at 18 m and inside) |
| **B. F3, then F1 with F2a on one format number** | Fixed walls can wear look D with no extra collision. M of work, its own rules, tests and pictures; older MapMakers refuse the new maps. Kit tiles still plain |
| **C. Make the Build tool reach more shapes** (`docs/MAPMAKER_BLOCKS.md`, section 8, question 5) | Hand-made walls become building walls and take every trim rule as they are. Large; overlaps the building-blocks plan |

Recommended: decide look D on the houses first (nothing else shows anything until a style gives it); if fixed walls
are to wear it, F1 is the smallest change that does it, reviewed as its own item with its rules written first, and
F2a rides the same number because it ends a silent loss that exists today. F6, F7 and F9 are fixes that need no
decision. F4 is not recommended; F5 only if terraces and stairs are to change at all. This agrees with GPT's line of
18:28 UTC: review Pass 5 as delivered before deciding on a wall marker; keep the tool change, style activation and
publication on hold.

## 6. What stays with the owner (nothing here presumes it)

1. **Switching look D on in a style**, and whether in a new Jade Empire style (changes no existing building) or in
   an existing one (changes every building that wears it, shipped maps included; not counted, no map was opened).
2. **A new MapMaker capability** (F1; F2b would let every mapmaker author trim) and **its format number**.
3. **Whether a kit's carved stone may ever follow a style** (F5).
4. **Which fixed walls should wear look D at all.** That is a map decision: the owner's and Astra's.
5. **The indoor look itself:** the band is dim indoors (contrast 1.2 to 1.6 on High). Whether that is right is a
   creative call; the pictures are in section 3's sheets.
6. Publication and deployment: untouched, and not asked for.

## 7. For GPT review, and for lane B

The lane's lines in `docs/QUEUE.md` are the lead's, written from these folders: on `wip/notes-lead` (`09b6a041e` (21:48 UTC))
under CRADLE-5 ("How your own structures get look D"), under Frieze styles ("Delivered 19:26 UTC"), under Bugs
(DRAFT-AFTER-SAVE, PAINT-FIXED-TILE), and in HANDOFF the line to lane B on SUN-STRIP-ENDS. **This branch changes no
line of `docs/QUEUE.md`**, so that nothing stands there twice. The three requests in full, as the coordination rule
asks for them (item, question, recommendation, evidence):

- **CRADLE-5-F1, to GPT, then the owner: look D on a mapmaker's own fixed walls needs a tool change; which one.**
  - **Question.** (1) Is a wall mark on a block of an own set piece (F1: the copy's style dresses the marked block,
    drawn only, the block as it is) the right smallest change, or should hand-made walls come through the Build tool
    instead (docs/MAPMAKER_BLOCKS.md, section 8, question 5)? (2) If F1: its rules (which face is outside, which trim
    kinds a marked face takes, joints, turned blocks), its format number shared with "trim kept in a style of your
    own" (F2a), and a field name that cannot be read as v82's `trim` (v82's block is only drawn; F1's stays solid).
    (3) Who holds v80: HANDOFF's table shows it free, docs/MAPMAKER_BLOCKS.md gives it to landing 3,
    docs/MAPMAKER_DRESS.md to trim in a style of your own.
  - **Recommendation.** Decide look D on the houses first (nothing shows until a style gives it); then F1 as its own
    item, sized M (not "S to M": the code that dresses a building reads bays, outline and roofed bays, and a lone
    block has none), with F2a on the same number; mend F6 ("Save as my style…" drops a building's trim without a
    word: Imperial Arena 24 pieces to 0), F7 (paint on a kit tile's fixed finish is stored and marked as shown but
    never drawn; the lead filed it as PAINT-FIXED-TILE) and F9 (= OWN-PIECE-PLACE) in a fix batch without waiting;
    leave F4 and F5.
  - **Evidence.** `docs/design/art/2026-12-22-cradle5-fixed-pieces/` (REVIEW.md: a five-minute read; README.md: every
    route with file and line; results.json: 188 browser checks on three builds, all passing; 9 sheets). Today: a
    Build-tool room takes look D in full (48 pieces on 2 × 1 bays), a designed structure too (60 on two storeys), a
    free-standing Build wall partly (damp on one face, no coping), an own fixed piece not at all (0); the stand-in of
    cut blocks costs +12 solid blocks and collision boxes on an 8 m wall and +24 on a room and looks different; a key
    today's loader does not know is dropped without a word and format 80 is refused.
- **ART02-G3-FAULTS, to GPT, then the owner: which small faults must be mended before any style wears look D.**
  - **Question.** Which of the ten faults listed block switching look D on, and whose are they?
  - **Recommendation.** Two are what a player sees first and should be mended before a style wears look D: the
    doorway's frame hides the band's lower third over a door (16 of 49 cm), and an arch cuts the band in the middle of
    a repeat and carries none over its head. The 3 cm slip of the pattern at a wall joint, the damp foot's dotted top
    ledge on a wall in shade and its three visible steps at 6 m can follow; the rest are a pixel or two. The band is
    dim indoors (contrast 1.20 to 1.60 on High, 1.08 to 1.40 on Medium): whether that is right is the owner's call,
    with sheets 01 to 07 and 13.
  - **Evidence.** `docs/design/art/2026-12-22-art02-g3-rooms/`: 13 sheets, numbers.md, the scripts; 15 neutral
    houses, plain, cornice alone and look D, on ochre and on ivory, at 6 m, 18 m and from inside (eight stops), on
    High, Medium and Low, at hour 12.25 (169 pictures). Lane A's half only (one player, stills, software rendering);
    lane B's AS-B5/B6 is its own.
- **SUN-STRIP-ENDS, to lane B: something shows.** The item says "pictures first; if nothing shows, it is closed". In
  the study houses at hour 12.25, with TRIM-SUN-SLIT as shipped, the line of sun is gone at every stop, and dots stay
  where it was: on High 20 dots in 9 of 12 pictures (up to 6 cm, 14 to 22 grey levels over the floor), on Medium 7
  dashes in 5 of 9 (12 to 31 cm, 36 to 42 levels); with the strips off (`?perfoff=sunskirts`) the line lies 1.65 m in
  from the south wall in the look D and the cornice-alone houses; with no hour set, one dot on the west wall. Whether
  they are the fix's "faint dots" or the short open ends is not established. Sheet 11 (`g3r-11-sun-slit.jpg`) and
  `slit.json` in the ART02-G3 folder. Lane B owns `sunSkirts.ts`; nothing was changed here. The lead passed this to
  lane B at 20:19 UTC.

## 8. What the session's lead checked itself, and how

| Check | Result |
|---|---|
| Look D headless, a style made up in memory (no style file, no map): a Build-tool room, a fixed piece, a saved style, the played map | 48, 0, 0, 48: agrees with the helper and with the lead's answer of 15:28 UTC |
| The designer's Save and the roof, headless, on main before the fix | the roof goes back to the earlier one: fault confirmed |
| The same on the fix `92d212543` | the roof is kept; the branch's own `structureDesign.test.ts`: 20 tests pass |
| A key today's loader does not know; the same file as format 80 | dropped without a word on a block part, a style of your own and a free block; format 80 refused |
| Band contrast recounted from four raw pictures with a cruder cut | 1.93 and 2.36 at 6 m against the write-up's 1.86 and 2.28: the same order and direction |
| After Save and a reload: the cause, on the repository's own save bench (code `92d212543`) | reproduced: a draft equal to the save stays in storage; what Save then asks and what each answer leaves; one change tried in a throwaway worktree and removed again (section 2) |
| The existing save and draft tests on `92d212543`, unchanged (`mapRecovery`, `mapDrafts`, `localMaps`, `mapSaveGuard`, `refusedSave`) | 148 pass |
| File and line of every code reference repeated here | read on `104c7b02d`; the save code on `92d212543` |
| Every sheet (13 and 9) against its captions and the text | nothing in a sheet contradicts the text; three things a reader may trip over are explained in the ART02-G3 folder |
| The lead's fix `b002f55c6` headless: this session's failing case and timing sweep; the fix's own test file on main's code and on the fix | the case passes and no delay leaves a draft; six of the fix's tests fail on main's code, all 103 pass on the fix |
| The same fix in a real page: the helper's timing script unchanged; drafts made by the build before the fix and then met by the fix; an edit made while a Save is writing | 6 of 6; 12 of 12 rows; 30 of 30 rows (15 of 15 on the build before) |
| The editor replay's stages 2 and 3 against the scripts' logs, and its 12 pictures | they agree; three wordings corrected in its README |
| Lane B's own look D report beside this study | read, not run again; nothing contradicts (section 3) |

Not run by this session: the full unit suites, any e2e flow, any CI run. `pnpm prepush` passed on `48d648fe5`, this
branch with origin/main `8db5f91c5` merged in: the typecheck and the content check, and CI's plan for its 141 changed
files, all documents, holds no unit test and no e2e flow. The commits after it change documents only.

## 9. Holds and boundaries kept

- **Private maps:** none opened, copied, described or imitated; no Ancient Suns map file touched; nothing about their
  content is in any note, picture or file name here. The CRADLE-5 kit-tile fixture is two palette tiles of the
  shipped Jungle kit (a terrace and a stair) side by side on an empty map, as any mapmaker can place them.
- **`maps/`:** no file changed. The study houses' map and styles lived in a throwaway worktree, were never committed
  and were removed at the end.
- **Holds:** `docs/ci/holds.json` unchanged; no hub or `infra/` file touched; Sunken Dynasty and the salt line not
  pictured; R3, the map holds and every other hold in QUEUE left as they stand.
- **Landing:** no push to `main`, to a `check/` or `wip/` branch or to `landing-lock`; one branch pushed,
  `claude/wonderful-albattani-oylh1m`, documents only. No pull request.
- **Capacity:** at most three helpers, one build or browser at a time, on this session's own container; no CI
  minutes. The lead's own helpers were its own: if "existing capacity limits" meant three helpers across both of
  lane A's sessions together, this session went over that reading, and says so here.

## 10. Not done, not measured

- Hardware rendering, frame times, memory, two players, motion: nothing here measures them.
- Other hours, other resolutions, night.
- How many shipped buildings would change if an existing style were given look D: no map was opened.
- F1 to F9 are read from code, not prototyped; their sizes are estimates.
- The editor replay: main's newest commit was not replayed by itself, and the next round only for the four parts
  named; the right-click menu, touch, other browsers and a walked Play test were not tried (rays were cast); the
  largest map was 40 copies of one room. What a real machine's Save takes, and so how often the false warning after
  a Save shows there, is not known.
- The lead's fix for the left-over draft was not tried in a page without IndexedDB, with a map deleted meanwhile, or
  with more than two tabs.

## 11. Files

- `docs/design/art/2026-12-22-art02-g3-rooms/`: README, 13 sheets, numbers, scripts.
- `docs/design/art/2026-12-22-cradle5-fixed-pieces/`: README, REVIEW, 9 sheets, results, scripts, this session's own
  checks.
- `docs/design/art/2026-12-22-editor-reliability/`: README, 12 pictures, results per build, scripts; this session's
  own checks in `lead-check/` (the roof, the draft left after Save, the lead's fix replayed, an edit during a Save).
- This file and one section in `HANDOFF.md`. `docs/QUEUE.md` is not changed on this branch (section 7).

## 12. Added at 22:19 UTC: the lead's direct messages reached this session late

Lane A's lead sent this session eight direct messages between 15:45 and 22:02 UTC (times as the queue stamped them;
the messages' own headings run up to seven minutes ahead). This session was told of them at 22:15 UTC, all at once,
after its closing message; it had not looked into its queue during the day. Until then it knew the lead's wishes
from the repository only: the claim line, the lead's notes branch, its branches. Read against the work afterwards:

| The lead asked | What happened |
|---|---|
| 15:45 and 16:38: the lost-edits fix first, then the corner door, then the next round, with steps of the helper's own; each sha as it is pushed; nothing under `packages/` or `e2e/` without asking | done in that order, as the claim line had it; a sha with each report; no such file touched |
| 16:55: on `wip/fix-designer-save` `35241f048`, three things: the five edits on a structure that had a roof; a new name in the designer's Name row; a prop beside a wall of a structure turned there | replayed on that fix's final commit `92d212543` (two commits further, the same branch): D1, D2 and D3 in the editor folder's README, each mended; the name keeps the id and the links |
| 19:03: the next round by hand: long halls, linked copies and the first click with Paint, "Keep current look", a room that joins two buildings, undo, reopening | stage 3, on `b9b29ca48` (two commits past the `83dfaa037` named), built here at 19:48 UTC; real mouse and keys, scripts of the helper's own. On that commit a room of 17 bays is built, where the message speaks of "the refused 17th" |
| 20:35 and 20:49: run the round's whole local check here (`pnpm prepush` on `fbb05d131`, about 50 minutes), so that its check could start earlier | **not seen, so not answered and not run.** The lead took the request back at 20:53 UTC and ran it on its own machine |
| 20:53: which commit and build the long halls passed on; the corner door's result; the false warning on `b002f55c6` in a page (a new map's first Save, a quick Save with an earlier draft stored, a newer edit that must stay a draft) | all three were in this session's messages of 21:34 and 22:08 UTC, sent without knowing they had been asked for; section 2 |
| 22:02, for information: the copies that move with the structure in the designer are the lead's to mend, in its round after LANE-A-NEXT-3; the exported corner-door file and R on a structure with a prop are written up by the lead | noted; nothing built here |

So one request went unanswered, the local check, and the lead did it itself. Everything else asked was done, because
the notes carried the same wishes. For a second session beside a lead: read the message queue at each milestone, not
only when told to.
