# St. Jasper's: ~300 ms a frame at dusk and dawn (night sight), 2026-12-04

The owner's report (2026-12-04, M1 Pro, Chrome, High): after switching to another macOS desktop and back, St. Jasper's
lagged massively. An earlier report (2026-12-03) showed about 4 fps on a long-open tab, a ~285 ms wait on nearly every
frame, gone after a reload. Fixed on `wip/fix-tab-return`.

## What the files show

`tiletrigger-perf-st_jasper_s_military_academy-2026-12-04-00-32-19.json` (300 s, 63 players, High, 0.10.0 927fa3a) and the
10 s trace `…-00-32-26.trace.json`:

- **No hidden stretch in the recording.** Its per-second rows run every ~1 s from start to end, and no frame between 264 s
  and the onset took over 50 ms; a hidden tab stops frames (and the rows) altogether. The desktop switch was either
  outside the recording or too short to stop frames.
- **Before 269.6 s:** about 25 ms a frame (36–48 fps), the frame's own "other game JS" 1.1–2 ms.
- **From 269.69 s to the end (30 s):** 3–5 frames a second, 250–500 ms each; "other game JS" 300–450 ms a frame, every
  frame, steady (not growing, not catching up). Render, characters, effects, net and the server's tick (1.6–2 ms)
  unchanged. Every hitch's long-animation-frame entry is one `FrameRequestCallback` script of 380–490 ms: the time is in our
  own frame, not outside it, not a garbage collection, not the GPU.
- **The trace** (36 frames): in each frame the spans run 0–3 ms (net in, prop flames, effects, ragdolls: the end of
  `view.setCamera`), then nothing for ~280 ms, then `characters (update)`. So the time is in session.ts between the
  camera and `updateAvatars`: the HUD setters, sounds, `updateDayCycle`, the snapshot sample.

## The cause

`updateDayCycle` → `DayCycleView.applyNightSight`: for a character that sees in the dark (robots, aliens, cats), night sight
follows `darkAt(lookHours)`, which moves on every frame of each dusk (18:30–20:30) and dawn (04:30–06:00): two real minutes
and a minute and a half at the default 24-minute day. Each frame it set `scene.imageProcessingConfiguration.exposure`, and
Babylon's setter notifies `onUpdateParameters`; every material then walks every submesh of every mesh in the scene to mark
its image processing dirty (`Material._markAllSubMeshesAsDirty`): materials × meshes, ~1,000 × ~4,000 on St. Jasper's at
High. Once frames slow down the per-frame change grows, so it stays over the 1e-4 skip threshold for the whole ramp.

This fits both reports: the earlier "long-open tab" ran into a dusk or dawn (the day cycle runs by default since
2026-12-01), a reload restarts the match at the map's time (noon), and headless runs never saw it because automated runs
pin the day cycle and play characters that don't see in the dark. Coming back to a tab that slept makes the clock jump; the
look glides there, which can also land in a ramp.

Reproduced headless (`?offline=st_johns&gamemode=core.tdm&bots=40&daycycle=24`, Medium, SwiftShader, the time put on with
`dayCycle.offsetSeconds`, `testSeesInDark`), timing from the end of `setCamera` to `updateAvatars`:

| | before the fix | after |
|---|---|---|
| 15:00, sees in the dark | 1.4 ms | 2.1 ms |
| 19:12 (dusk), doesn't see in the dark | 1.7 ms | 1.7 ms |
| 19:12 (dusk), sees in the dark | **292 ms** (max 356) | 3.1 ms |
| 22:00 (night, eased in) | 2.4 ms | 6.9 ms |
| 05:12 (dawn), sees in the dark | **341 ms** (max 392) | 1.6 ms |

Ruled out on the way, same harness: the time of day itself for a character without night sight (every 3 hours, 1.3–6 ms);
a hidden tab for 60 s (frozen page, `visibilitychange` sent; right after the return and 30 s later the same 1.4–1.6 ms as
before); a 6-minute match with deaths and respawns and a dusk (1.3–4.7 ms throughout).

## The fix

`setExposureQuietly` (dayCycleView.ts) writes the exposure without the notice while the shaders' `EXPOSURE` define holds
(exposure other than 1 before and after; the world grade's is 1.05 and night sight only raises it): only a uniform changes,
and every material binds it on its first draw of each frame (`mustRebind` after the scene's cached material is reset), so
the picture follows. A change to or from exactly 1 still goes through the setter. Checked in the browser: the exposure set
quietly to 3 brightens the picture exactly as the setter does (mean 55.0 against 55.1, from 41.8).

Tests: `test/dayCycleView.test.ts` plays a whole dusk and dawn for a character that sees in the dark against Babylon's own
`ImageProcessingConfiguration` and counts its notices (10,847 before, 0 now); the `editorenv` flow's day cycle checks count
them while night sight eases in.

## The owner's two later recordings (01:26–01:30): not every map

- **Pantry Raid** (`…pantry_raid-2026-12-04-01-29-46.json`, 214 s, 54 players, High): no hidden stretch (rows every
  ~1 s), 36 fps throughout (17–49 ms a second's average), "other game JS" 1.1–5.3 ms a frame (the worst single frame
  88 ms). 12 frames over 100 ms, mostly outside our script (on average 110 ms outside, 30 ms our own work: the browser,
  a garbage collection). No slowdown.
- **Neon Galleria** (`…neon_galleria-2026-12-04-01-30-20.json`, 1.7 s): the first frame came 32 s after the one before
  (frames stopped for 32 s: a hidden tab, or the load), then 48 frames at ~34 ms, "other game JS" 1.6–1.9 ms. Coming back
  cost nothing.

So the slowdown is not every map, and not the return from a hidden tab: it is St. Jasper's (the most materials and meshes,
so the dearest walk) during a dusk or dawn with a character that sees in the dark.
