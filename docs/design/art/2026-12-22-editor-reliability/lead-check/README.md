# The lead's own check of the roof fault, without a browser (22 Dec 2026, lane A's second session)

The helper saw in the browser that a roof chosen in the Structure Designer is not saved. This repeats it with the
shared code alone, on main 104c7b02d (the lines are the same on main d123c5d56). To run it again: copy
`lead-check-roof.test.ts.txt` and `lead-check.vitest.config.ts.txt` to `tools/proto/` without the `.txt`, then
`npx vitest run --config tools/proto/lead-check.vitest.config.ts`. Result: `lead-check-roof.json`.

| Step | Roof |
|---|---|
| A room drawn with the Build tool | flat |
| Opened in the designer, Roof set to Hip there (`setRoofCommand` on the scratch map) | hip |
| The designer's Save, over the earlier version (`saveStructureCommand`) | **flat** |
| The same Save for a structure with no earlier version | hip |

Cause: packages/shared/src/editor/structureDesign.ts:287, `if (opts.prev?.building.roof) building.roof =
opts.prev.building.roof;`. Save takes the earlier version's roof whenever it had one. Whether that line was meant is
not known here (the clone's history ends before it). A roof set on the map, in the inspector, is kept.

## The same check on the lead's fix (18:42 UTC)

`wip/fix-designer-save` 92d212543 (DESIGNER-SAVE), the same test file, in a worktree of that commit:
`lead-check-roof-on-fix-92d212543.json`.

| Step | main 104c7b02d | the fix 92d212543 |
|---|---|---|
| A room drawn with the Build tool | flat | flat |
| Roof set to Hip in the designer | hip | hip |
| The designer's Save, over the earlier version | **flat** | **hip** |
| The same Save with no earlier version | hip | hip |

The branch's own `packages/shared/test/structureDesign.test.ts` ran here too: 20 tests, all pass. Neither is a
browser run; the browser replay, before and after, is in this folder's README.

## After Save and a reload: "your unsaved changes are here, and a newer save is in your maps" (19:30 to 19:38 UTC)

The helper saw this line in the browser after an ordinary Ctrl+S and a reload, on three builds. This check finds the
cause on the repository's own save bench (`packages/client/test/mapRecovery.test.ts`: the real `MapSaving`,
`storage.ts` and `localMaps.ts` over the in-memory IndexedDB), on the code main has now (`92d212543`, the code of
main `f2d779bb1`). No browser. Files: `lead-check3-draft-after-save.test.ts.txt` (the cases; lines 1 to 236 of
`mapRecovery.test.ts` go in front of it, unchanged) and `lead-check3-draft-after-save.json` (what each case found).

**When it happens.** A draft of an earlier edit is already stored (the autosave wrote it after a pause of 0.4 s or
more); one more edit is made; Save is pressed inside that edit's 0.4 s autosave delay, and the timer fires while the
Save's write is still under way. By the code the window lasts as long as the Save's write, so a larger map should
widen it; that was not measured.

| Case | In the tab after Save | What a fresh page finds | After a reload of the tab |
|---|---|---|---|
| The repository's own case (no earlier draft stored; the timer fires into a slow Save) | not dirty, no draft listed | the save, **no draft** | – |
| **An earlier draft stored**, one more edit, Save, the timer fires into the Save | not dirty, no draft listed | the save **and a draft equal to it** | the draft opens: dirty, with the line above |
| The same with nothing held: Save 390 ms after the last edit | not dirty, none | no draft | – |
| Save 398 ms and 399 ms after the last edit | not dirty, none | **a draft equal to the save** | – |
| Save 400 ms after the last edit | not dirty, none | no draft | – |

**Why.** Three steps in `packages/client/src/localMaps.ts` and `packages/client/src/editor/mapSaving.ts`:

1. The timer's draft write puts its entry in the page's list at once and its row in storage later
   (`writeDraftText`, localMaps.ts:1037-1041). Its storage write waits behind the Save's, which was started first
   and covers the drafts' stores too.
2. The Save's write finds the earlier draft's row, deletes it, and then takes the key out of the page's list
   (localMaps.ts:1226). By then that entry is the newer write's. The newer row lands in storage right after.
3. The Save then clears "a draft the autosave wrote while this Save waited" (mapSaving.ts:476,
   `clearCoveredDraft`). That begins with `if (!drafts.has(key)) return;` (localMaps.ts:1075): the list no longer
   has the key, so the row stays.

The row holds the very edit that was saved, with the base of the save before it. A reload reopens it as this tab's
draft and reads the maker's own Save as "a newer save".

**What follows for the maker** (each tried on the bench after that reload):

| Then | What happens |
|---|---|
| Ctrl+S | asks "Saved somewhere else": "…was saved somewhere else since you opened it (time): in another tab, or a file with the same map was imported." Choices: Save as a copy, Replace it, Cancel |
| Cancel | nothing written; the page stays dirty; the draft stays |
| Replace it | saved; "…in place of the newer save from another tab or file: that one stays in Versions…"; no draft left; one more version of the same content |
| Save as a copy | a second map, "… copy", in the library; the first keeps its draft |
| One more edit, Ctrl+S, Replace it | saved with the edit; no draft left |

**No saved work was lost in any of them.** The cost is a false warning after an ordinary Save, a question whose
text is untrue for someone with one tab, and a second map when "Save as a copy" is chosen.

**One change tried, in a throwaway worktree, then taken out again:** with the early return at localMaps.ts:1075
removed (the row is then always looked at in the write that deletes), the case above finds no draft, and the five
existing files (`mapRecovery`, `mapDrafts`, `localMaps`, `mapSaveGuard`, `refusedSave`: 148 tests) pass as they do
without it. That is a pointer for lane A's lead, who owns the fix and its test; it is not a fix made here. The
existing test of this case ("a slow Save the autosave fires into leaves no draft equal to the save",
mapRecovery.test.ts:262) has no earlier draft stored, which is why it passes today.

**In a real page** (the helper's table, "After Save and a reload", in this folder's README; `92d212543` built
here, software rendering): the same order in storage (the Save's write deletes the earlier draft; the timer's row
lands 0.3 to 0.5 s after it). The first Save of a new map leaves such a row (a room drawn, its draft stored, the name
given in the Save's dialog as the one more edit). The Save's write took 0.6 to 1.2 s there, so every Save within
0.4 s of an edit hit when an earlier draft was stored; with none stored the existing cleanup removed the row. The
same on `587b97e1e`, so it is older than today's designer fix.

**The released 0.12.0 has the same code:** `localMaps.ts` and `storage.ts` are identical in `4269f4c93` (v0.12.0)
and in `92d212543`, and `save()`'s last line and the 400 ms timer are unchanged. It was not run on 0.12.0.

Not established: the window on real hardware, and whether other routes leave such a row.

## The lead's fix for it, replayed (`wip/fix-draft-after-save` `b002f55c6`; 20:55 to 21:45 UTC)

Lane A's lead claimed the fault at 20:20 UTC and pushed the fix at 20:33 UTC. It was replayed here in a worktree of
that commit, built here; nothing of it was changed. (For one test run three source files were put back to main's and
restored; the worktree was clean after.) Software rendering, one machine.

**Headless.**

| Check | Result |
|---|---|
| This folder's failing case (an earlier draft stored; one more edit; Save inside the delay; the timer fires into the Save) | passes: a fresh page finds the save and no draft; the reload says "Back to "Mine" after the reload", not dirty |
| Save 390, 398, 399 and 400 ms after the last edit, nothing held back | no draft in any (398 and 399 left one before) |
| The four cases that recorded what the wrong warning led to (Ctrl+S after the reload) | no longer get there: nothing is unsaved, Save asks nothing |
| The fix's own test file on main's code (`d9a44c17c`; `localMaps.ts`, `mapSaving.ts`, `storage.ts` put back) | 6 of 103 fail, the six that describe the new behaviour; its four controls pass |
| The same file on the fix | 103 of 103 |
| The five save and draft files together (`mapRecovery`, `mapDrafts`, `localMaps`, `mapSaveGuard`, `refusedSave`) | 156 of 157 in one run beside a browser; the one is `refusedSave`'s "the second message stays its own full time on screen", timed out at 5.0 s (its limit). Alone that file passes 13 of 13 and the test takes 3.7 s here: a thin margin on a slow machine, not this fix |

`lead-check4-fix-headless.json`: what the first three rows found.

**A real page, the helper's timing script unchanged** (`relia-c8c.mjs` in this folder's parent; a build of the fix).
The first Save of a new map; edit, 1 s, Save; one edit and Save at once; edit, 1 s, one more edit and Save 0, 200 and
395 ms after it: **all six come back as saved, nothing unsaved** (before the fix four of these six brought the
warning). In storage the order is as before, and one write more: for the first Save of a new map the Save's write
ran 268 to 1250 ms after OK and deleted the earlier draft, the timer's draft row landed at 1660 ms, and the clean-up
deleted it at 2651 ms. `lead-check5-timing-on-fix.json`.

**The upgrade path: drafts made by the build before the fix, then the fix served at the same address**, in one
browser whose storage is kept (`lead-check5-upgrade.mjs.txt`, `lead-check5-upgrade.json`; before: `92d212543`):

| Made on the build before the fix | On the fix | Result |
|---|---|---|
| A left-over draft equal to the save (a new map, a room, 3 s, the first Ctrl+S with its name); its tab stays open | the tab reloaded | "Back to "Lead L1" after the reload"; not dirty; the screen is the save; the draft is gone from storage. Ctrl+S then asks nothing |
| **Control:** tab one has a real unsaved edit (Roof: gable); tab two opened the same map, set Posts: timber and saved | tab one reloaded | the red warning stays ("your unsaved changes are here, and a newer save … is in your maps"); dirty; roof gable on screen; the draft kept. Ctrl+S asks "Saved somewhere else"; Cancel writes nothing and keeps the draft |
| The same left-over draft, its tab closed | a fresh tab, File, Open…, its "Unsaved draft" row | "Opened "Lead L3": your save already holds what this draft held"; not dirty; the screen is the save; the draft gone, and its row gone from the list |
| **Control:** a clean save, one real unsaved edit (Roof: gable), its tab closed | a fresh tab, File, Open…, its "Unsaved draft" row | "Opened the unsaved draft of "Lead C3""; dirty; roof gable on screen; the draft kept |

12 of 12 rows pass. A first run marked two of them failed by this check's own comparison, which minded the order of
a document's keys; with the keys sorted both pass, and the first run's toasts, dirty marks and storage were the same
(the two runs made their drafts afresh).

Not looked at: a real machine's timing, other browsers, the fallback without IndexedDB in a page (the fix's own test
covers it headless), a draft whose map was deleted meanwhile, and more than two tabs.

## An edit made while a Save is writing (21:47 to 22:05 UTC)

GPT's list of 21:23 UTC asks one more thing of the fix: "a genuinely newer edit while autosave overlaps a quick Save.
Keep the newer draft recoverable." Tried in a real page (`lead-check6-edit-during-save.mjs.txt`,
`lead-check6-edit-during-save.json`): a map saved and settled; edit 1 (Roof: gable); 1 s, so its draft is stored;
Ctrl+S; edit 2 (Posts: timber) a set time after the key press; 6 s; a reload; Ctrl+S once more. Ten delays on the fix
(`b002f55c6`), five on the build before it (`92d212543`). Here the Save's write finished 1.0 to 1.25 s after the key
press.

| Edit 2 made … after Ctrl+S | 6 s later | After the reload | Ctrl+S then |
|---|---|---|---|
| 12 ms and 377 ms (fix); 5 ms (before) | on screen, unsaved; the save holds edit 1; **a draft with both edits is in storage** | both edits back, unsaved, with the red line "your unsaved changes are here, and a newer save (time) is in your maps" | asks "Saved somewhere else"; "Replace it" saves both edits, no draft left |
| 578, 965, 1093, 1522, 1948, 2440, 2761 and 3696 ms (fix); 527, 1248, 1909 and 2758 ms (before) | the same | both edits back, unsaved, with the plain line "your unsaved changes are here" | saves both edits, asks nothing, no draft left |

- **The newer edit was kept and came back in every case, on both builds: 30 of 30 rows on the fix, 15 of 15 before
  it.** The fix's clean-up never took the newer draft (it drops a row only when its edit is no newer than the save;
  the read and the delete are one transaction, `dropDraftIf`). This part worked before the fix and still does.
- **One thing is untrue, on both builds, and is not part of this fix:** an edit made within about 0.4 s after Ctrl+S,
  then a reload before the next Save. The page then says a newer save is in your maps, and Save asks whether to
  replace a map "saved somewhere else … in another tab, or a file with the same map was imported". The only save is
  this tab's own, a moment before the edit. Nothing is lost on any answer tried ("Replace it").
- By reading: a draft is stamped with the save the tab held when the draft was made (`flushDraft`, `base:
  this.base`), and the tab takes the new save as its base only when the Save has ended (`mapSaving.ts`, after
  `saveToLibraryChecked`: "A later edit (made while saving) keeps its draft"). A draft made in between names the
  earlier save, so the reload finds a save it does not name. Writing that draft once more when the Save ends, or
  reading a save of the tab's own document at an earlier edit as not newer, would end it; which, and whether at all,
  is lane A's lead's call.
- Where the line between the two rows lies depends on when the draft's timer fires against the Save's end; it was not
  traced further than the two rows above. "Save as a copy" and Cancel were not tried in this state, nor a tab closed
  instead of reloaded.
