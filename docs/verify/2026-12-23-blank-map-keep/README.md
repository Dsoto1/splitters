# BLANK-MAP-KEEP: what MapMaker keeps of the map before (23 Dec 2026)

Every blank map opened in MapMaker left more pieces in the scene than the one before (216, 234, 255, 283). Looked at for
lane B's lead: the cause and one failing test. **Nothing is mended here.** Read and run on `a1f6f1b50` (the mode batch's
joined commit, on LANE-B-NEXT-5); the lines are that commit's.

## The cause

It is the building itself, not its preview. MapMaker keeps what an edit takes away, hidden, so that an undo has it back
at once (`EditorView.retire`, editorView.ts:1266, called for every thing the new document no longer has; up to 1,024 of
them, `RETIRED_MAX`, line 2253).

Opening another map goes the same way. `MapSaving.replaceDocument` (mapSaving.ts:648; New, Open…, a draft, a layout, coming
back from the menu) starts Undo again (`history.reset`, line 654) and then draws the new map (`refresh`, line 659), and
the drawing puts every thing of the old map aside for an undo that can't come any more. Their names never come back
either, so nothing takes them out again but 1,024 newer ones.

## How much

One page, software rendering, about a minute (`scripts/blank-keep.mjs`):

| MapMaker shows | pieces in the scene | of them switched off | things kept | heap |
|---|---|---|---|---|
| a blank map | 215 | 111 | 16 | 105 MB |
| St. Jasper's, from Open… | 4,388 | 365 | 32 | 464 MB |
| a blank map after it | **1,291** | **1,189** | **1,024** | 233 MB |
| left and opened again, three times | 1,298, 1,300, 1,311 | 1,194, 1,196, 1,207 | 1,024 | 236 MB |
| the kept things let go by hand | 190 | 86 | 0 | 212 MB |

So after one look at a big map, 1,121 pieces, 2,126 nodes and 24 MB of heap stay for as long as the page is open, leaving
MapMaker included. They are hidden: no picture is wrong, and the time of a picture was within what the runs differ by
anyway. (What the graphics card holds for them wasn't measured. The other 106 MB against the first blank map aren't these
things; I didn't look for what they are.)

## The failing test

`failing-test.patch` (one test in `packages/client/test/editorRedraw.test.ts`, "goes when another map is opened"): today
the scene has 90 pieces and nodes for the first blank map, then 144, 198, 252; it asks for 90 each time, and for 90 after
a map of 300 crates. With the kept things let go in a throwaway copy when the map changed, it passed, and the file's other
20 tests with it.

What a mend has to leave alone: undo and redo within one map (this file's other tests), and Versions… → Restore of the
open map, which is one undo step (line 976) and doesn't go through `replaceDocument`. A switch of maps that is put back because its draft couldn't be
written (`putBack`) brings the old Undo back; its things are then drawn anew, which is slower and right.
