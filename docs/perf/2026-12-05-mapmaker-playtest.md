# MapMaker playtest at 30 fps: what the editor keeps during a Test (2026-12-05)

QUEUE Bugs "MapMaker playtest runs at 30 fps" (owner's recordings 2026-12-05, M1 Pro, Chrome, High, Backwoods Lodge
TDM, 16 bots, build c9ab7f9): frames at ~33 ms while the game's own work is ~15-17 ms, so vsync halves 60 fps; the
editor's page stays alive under the Test (23,600 DOM nodes, 6 scenes, 34 render targets, 870 MB of GPU textures); one
52 ms hitch with an 8 ms pointer-lock change handler. Fix batch `wip/fixes-20261205h`.

## Measured: the same map from the menu and from MapMaker

`tools/perf/playtest-cost.mjs backwoods "Backwoods Lodge"` (new): High, 16 bots, TDM, 480 x 270, SwiftShader in this
container (frames ~1.8 s here: compare the two paths with each other, not with 60 fps). For each path, after 20 s of
play: the game's frame split, the page's DOM, Babylon's scenes and what they have running, a CPU profile, and the
pointer-lock change handlers timed (the event sent three times, with the style pass it forces).

| | DOM nodes (in #editor) | scenes | engine textures | js ms/frame | render ms/frame | pointer-lock handlers (ms) |
|---|---|---|---|---|---|---|
| from the menu | 1,844 (390) | 4 | 382 | 34.0 | 58.8 | 0.9, 0.2, 0.3 |
| from MapMaker, before | 25,074 (23,721) | 6 | 388 | 23.6 | 59.6 | 0.6, 0.1, 0.1 |
| from MapMaker, after | 1,346 (0) | 6 | 396 | 29.5 | 49.5 | 0.8, 0.2, 0.0 |

Found:
- **Nothing of the editor runs per frame during a Test.** The main loop draws only the match (`main.ts` frame: one
  mode at a time) and `EditorApp.frame` returns while it is hidden; the editor's scene (887 meshes, 73 textures, 6
  before-render observers) is never rendered, so its observers and render targets don't run. The CPU profile of a
  Test has no editor function in its top 25; the game's own split matches the menu's within this machine's noise.
- **The DOM was the one live difference**: 23,700 hidden elements in the document under the match. Hidden
  (`display: none`) they are not laid out, but the match's document-wide lookups (the pause menu's
  `querySelectorAll`), style invalidation and the style pass forced by the pointer-lock change's `focus()` walk them.
- The pointer-lock handlers cost under 1 ms here on both paths: the owner's 8 ms one is not reproduced without his
  machine (its style pass is the browser's, and a 25,000-node document makes it bigger).
- The editor's GPU textures stay on the card (the same engine; engine textures 388 vs 382 here, the owner's 870 MB on
  the Mac). Freeing and rebuilding them around a Test would make every Test start and every return slower; not done.

## Fix: MapMaker's page leaves the document during a Test

`editor/editorDom.ts` `parkEditor` / `unparkEditor`: when a Test starts (`main.ts` → `EditorApp.hide(true)`) what the
hidden `#editor` holds moves into a holder outside the document (the same elements, listeners and references, the
empty `#editor` stays); `EditorApp.show()` puts it back before anything draws. MapMaker's `$` still finds its elements
while parked. Moving them takes a few ms once at the start. The page during a Test: 25,074 → 1,346 elements (the
menu's own match has 1,844). E2E: the `editor` flow checks the page is out while TEST plays and back after.

Still open: whether this brings the owner's Test under the 16.7 ms budget needs his recording (the 18 ms "outside our
code" is the browser's and the GPU's; a smaller document makes the browser's share smaller, the GPU's is not touched).
