# What a visit to MapMaker leaves behind (LEAVE-MAPMAKER)

Lane A's lead, 27 December 2026. Branch `wip/leave-mapmaker-20261227`.

**Before:** quitting MapMaker to the menu only hid it. The map stayed as a whole (its 3D scene, Undo steps, models, pictures, navigation mesh) behind every later match, though MapMaker always opens on a blank map, a saved one or the one asked for next time.

**Now:** the map goes as one leaves for the menu. A test's way back to MapMaker and a reload while editing are as before.

## Measured

St. Jasper's open in MapMaker, quit to the menu, then a match on Sandgate. One player, Low, a software-drawn page, script memory after a forced clean-up; one run each. `left.mjs` beside this page; the build is each branch's own source.

| | before | now | never opened MapMaker |
|---|---|---|---|
| **Home after leaving:** script memory | 739 MB | 251 MB | 134 MB |
| pictures on the card | 252 MB (177) | 63 MB (63) | 7 MB (12) |
| meshes | 6,890 | 27 | 5 |
| **The match after it:** script memory | 1,151 MB | 643 MB | 543 MB |
| pictures on the card | 506 MB (564) | 331 MB (457) | 311 MB (431) |
| meshes | 8,092 | 1,266 | 1,207 |
| scenes | 6 | 6 | 4 |

What stays: MapMaker's own scene with 16 meshes (its grid, ground and handles) and the scene of the palette's little pictures. The page's own elements (some 22,000) are lane B's EDITOR-PAGE-STAYS, a change of its own.

**Not shown:** that this has to do with the stutter on St. Jasper's. Lane B's perf session finds that one follows the view, not the memory (docs/perf/2026-12-27-stj-choppy). Nothing here was measured on real hardware.

## What was built

- `EditorApp.leave()` (editor/editorApp.ts), called by the menu alone (`main.ts`): hides MapMaker, stops its checks, writes a draft that was still waiting, then puts an empty map in the open one's place, which resets Undo and the selection, and lets go of what was loaded.
- `EditorView.dropLoaded()`: the previews, every model (`ModelLibrary.clear()`), the surfaces' pictures and materials that nothing wears any more.
- A bomb site's letter gives its picture back when its marker goes (`game/flagVisuals.ts`); before, each site of each map opened, and each change of one, left one of 128 × 128 behind.
- `MapChecks.leave()`: a navigation check still running is dropped, and its mesh with it.
- A second Quit without a map in between does nothing.

## Checks

- `packages/client/test/modelsLetGo.test.ts`: a library cleared holds no mesh, material or picture of its models, and loads the same model again; one still on its way when the library is cleared goes too.
- The flow `mapmakerRecovery`: a big map opened, quit with "Don't save": the map is gone from memory (a weak reference after a forced clean-up), under a quarter of its meshes and two thirds of its pictures are left (the sky's, the ground's, the icons, the bark and rock every plant wears), no model, no sign of its bomb sites, no Undo step, no check running; a reload opens the menu; MapMaker opens blank; **the same map opened again shows everything, and nothing is drawn with a material or picture that is gone.**

**Results (22:58 UTC, software, Chromium).** On this branch `mapmakerRecovery` passes (`editor` and `editorshell` too, on the commit before the bomb site's letter): Sandgate open 255 meshes, 33 pictures and 20 models; at the menu 16, 16 and none, the map gone. The same flow on main's code (f41520b7f with the doors' branch) is red at that check alone: the map still there, 294 meshes, 37 pictures, 20 models.

`left.mjs` also stands here for whoever measures it again: `BASE=<address of a build> node left.mjs <maker|try|fresh> [map]`.
