# SS9-MASK: splitscreen9's "own body left out of own view" read between frames (2026-12-20)

CI run 50627235301 (both attempts) read `body: true` for both seats once in splitscreen9, then passed on later reads.

**Mechanism (the perf session's; confirmed).** `GameView.render` puts each seat's character on its seat's hide layer
(`maskSeats`/`maskAvatar`) at the start of every frame, before the draw. A mesh that joins a character between frames
(its model replacing the capsule once loaded, a gun) is on the default layer until then. splitRide's `state()` read the
layers whenever its evaluate ran, so it could land in that gap.

- `ss9.mjs` (game build of main 08d9ad317 plus the water fix, which does not touch layers), three runs: a visible mesh
  added to each seat's character on the default layer and read in the same task reads `[true, true]`; one frame later
  `[false, false]`. One run also caught it by itself, 3 s into the match while models loaded (`before: [true, true]`).
- **A player never sees it.** A check on `scene.onBeforeCameraRenderObservable` (right before each camera draws) counted
  every draw where a first-person seat's camera would draw its own character's meshes: 0 of about 350 draws per run,
  across the match's start and 40 meshes added between frames. Nothing between `maskSeats()` and `scene.render()` in
  `GameView.render` makes character meshes (prop batches, indoor fill, sky, heat haze, eye exposure).

**The test fix.** `state()` reads in `scene.onAfterRenderObservable` (once), just after a frame is drawn, so every field
is what that frame's cameras drew with. No timeout or threshold changed.

`ss9b.mjs`, the read made at once after the mesh is added (5 times) and with the masking really broken (`maskAvatar` a
no-op, the characters on the default layer; 3 times):

| | main's `state()` | the new `state()` |
|---|---|---|
| mesh added between frames | `[true, true]` 5/5 | `[false, false]` 5/5 |
| masking broken | `[true, true]` 3/3 | `[true, true]` 3/3 |
