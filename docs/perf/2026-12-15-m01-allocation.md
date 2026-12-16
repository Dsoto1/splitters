# M01: what fills the heap between full collections (St. Jasper's, two seats; 63 players on the cloud, 64 on the Mac)

Lane B perf session, 2026-12-15. GPT phase 2 rank 1 (docs/perf/2026-12-15-gpt-phase2-review.md): in a two-seat,
63-combatant St. Jasper's match, which allocations survive the minor collections and fill the old space until a full
collection clears it. Measurement only; no game code changed.

## Answer

- **On the owner's Mac** (the four recordings of 2026-12-15, docs/perf/2026-12-15-real-hardware.md; 64-participant
  matches by the host's count, not the 63 their header shows), the heap
  grows **10–17 MB a second between full collections on St. Jasper's: 350–400 KB a frame**. A full collection
  comes every **22–34 s** and clears **0.3–0.7 GB**, down to a floor of **1.3–1.5 GB**. Maple Court: 8.5–12.8 MB/s,
  floor 0.8–1.0 GB.
- **Every one of the 14 full collections in the four recordings costs a hitch** in its second: the worst frame is
  1.5–2.4 times that recording's usual worst frame, 15–40 ms longer with one seat and 25–70 ms longer with two.
  None is a freeze.
- **The 1.45 s freeze in the two-seat St. Jasper's recording is unlikely to be a full collection, but this doesn't rule
  one out.** It came 2 s after one (at 7 s the heap fell 2,061 → 1,803 MB). The freeze's own second (9 s) freed
  nothing (1,803 → 1,817 MB). The heap is read once a second, so a collection inside the pause whose space was filled
  again before the next reading can't be excluded (GPT's M1-BASELINE.md says the same). The real-hardware
  report's first suspect, "a collection's pause on a 1.8–2 GB heap", is withdrawn. The freeze stays unnamed until
  step 6's trace (the T01 recorder's `scriptMs`, long tasks and LoAF scripts).
- **What survives, named** on the cloud machine with V8's sampling heap profiler, keeping only what the scavenges
  did not free. The cloud draws about one frame a second, so per frame:

| Source | KB a frame that survive (cloud) | Grows with | Where |
|---|---|---|---|
| Starting clips: Babylon's new `Animatable` and `RuntimeAnimation` for every clip a body starts, held while it plays | 88–91 | events (clip starts) | `characterAnimator.ts` `play` (1624), `driveClipGait` (1269), `trigger`, `holdDeathPose`; `_registerTargetForLateAnimationBinding` (487) |
| Babylon's own frame (`view.render`): animation values (`_setValue`, `_interpolate`), cloned matrices, render lists | 70–86 | **frames** | `view.ts:7523` and below |
| Sleeping bodies: the `parked` set of a body falling asleep, rebuilt on every change | 56–81 | events (a body leaving or entering a view) | `characterAnimator.ts` `park` (1436) and `unpark` (1453), from `setDormant` |
| Interpolated poses: `interp.sample()` builds a new array of 63 poses, several times a frame | 16–44 | **frames** | `interpolation.ts:182`, from `session.ts` 1752 (aim assist), 4279 (each seat's poses), drawFrame |
| Decals: the receiver lists a blood or scorch decal gathers | 19–23 | events (hits) | `splatDecals.ts:555` (`receivers` < `gather`) |
| Gun-hold measuring: the handguard and torso surface, measured once for each gun and hand | 5–22 | events (pickups) | `guardUnderside.ts:172`, `torsoSurface.ts` |
| The rest: minimap, `setRot`, atmosphere's custom render list, pickups `filter`, props | 36–52 | mostly frames | long tail, none over 6 KB |
| **Inside the frame, in all** | **337–374** | | |

Outside the frame loop, per second: body builds (`characters.ts create` and Babylon's glTF loader, the body pool's
misses) **130–360 KB/s** that survive, and match messages (`localTransport.ts` `onmessage`) **90–100 KB/s**.

**How it adds up on the Mac.** The event sources (clip starts, dormancy, decals, gun measuring, body builds,
messages) should come at about the same rate per second on the Mac as here: together about 0.6–0.7 MB/s, a
twentieth of what the Mac promotes. The frame-driven part here is ~170 KB a frame (Babylon's frame, the
interpolated poses and the tail). At the Mac's frame rates that is ~8 MB/s at 51 fps (17.4 measured) and ~4 MB/s at
25 fps (9.8 measured): **about half of the Mac's fill is named**. The rest needs a profile on the Mac itself, below.

## How it was measured

- The Mac's numbers come from the recordings' per-second `heapMB` (`performance.memory.usedJSHeapSize`). Growth is
  summed over the seconds between drops; a drop is a fall of more than 30 MB in a second.

| Recording | Seats | fps | Growth between full collections | KB a frame | Full collections (s: before → after, MB) | Worst frame in that second vs the recording's usual worst frame (median of per-second maxima) |
|---|---|---|---|---|---|---|
| St. Jasper's 1 | 1 | 51.2 | 17.4 MB/s | 347 | 8: 1,849 → 1,455; 34: 1,887 → 1,476; 57: 1,835 → 1,458; 91: 1,883 → 1,469; 113: 1,797 → 1,484; 129: 1,907 → 1,498 | 42, 60, 29, 43, 64, 49 ms vs 27 |
| St. Jasper's 2 | 2 | 25.2 | 9.8 MB/s | 398 | 7: 2,061 → 1,803; 34: 2,046 → 1,338; 65: 1,689 → 1,341 | 77, 103, 124 ms vs 48 |
| Maple Court 1 | 1 | 50.7 | 8.5 MB/s | 172 | 22: 944 → 783; 50: 1,030 → 807 | 53, 44 ms vs 28 |
| Maple Court 2 | 2 | 22.3 | 12.8 MB/s | 582 | 23: 1,315 → 968; 50: 1,260 → 975; 72: 1,206 → 976 | 87, 132, 124 ms vs 55 |

- Cloud: `tools/perf/client-perf.mjs`, St. Jasper's, two seats 4 m apart, 63 players (61 drawn), Medium, governor
  off, 480×270, SwiftShader. Measured once the match had settled (152 s; unacknowledged inputs under 30), after a
  30 s warm-up, on the branch's build with source maps.
  - `PERF_ALLOC=survivors` (new): a 20 s profile of everything, then a 90 s profile without the objects a scavenge
    freed, with a GC trace over the same 90 s.
  - Run A: V8's default young generation (a scavenge every ~2 s, about every 2 frames here).
  - Run B: `PERF_JS_FLAGS=--max-semi-space-size=1` (new; a scavenge every ~170 ms, closer to how often one comes in
    wall time on a fast machine). The frame's survivors barely moved between A and B (337 → 374 KB a frame), so
    they are long-lived objects, not an artefact of the slow frame rate.
  - Run C: `PERF_COUNT_ANIM` (new) counted the events. With both cameras turning a quarter turn a second there were
    **~20 dormancy changes a second** (11 parks, 10 unparks), **1.8 clip starts** (`play`) and 0.5 death poses.
    That is ~4 KB a park and ~45 KB a started clip (its Animatables and RuntimeAnimations).
- Cloud totals: everything allocated **12–14 MB/s**; what survived the scavenges **0.6 MB/s** (A) and **0.8 MB/s**
  (B). The old space grew 0.4–0.9 MB/s, so no full collection came in 90 s; minor collections took 1.3 ms/s (A) and
  7.8 ms/s (B).

## Caveats

- The cloud draws ~1 frame a second, so "per frame" and "per second" cannot be told apart from one run. The split
  above is by mechanism: whether the code runs once a frame or once an event. The two Mac recordings of each map
  differ in seats as well as frame rate, so they cannot settle it either.
- The bench turns both cameras a quarter turn a second, so it changes dormancy more often than a player standing
  still and less than one spinning. The 20 a second is this bench's rate, not a game constant.
- `heapMB` is `performance.memory`, which Chrome rounds. Seconds and drops are clear at this scale; small slopes
  aren't.
- About half of the Mac's fill is unnamed. A body that is visible is drawn and animated every frame at 50 fps, so
  anything it keeps for a few frames survives the scavenges there. That isn't reproducible at one frame a second.

## What would name the rest (proposals, not started)

1. **A profile on the Mac** (owner, about 5 minutes; Chrome only): St. Jasper's, two seats, 63 players (two players
   and 61 bots, the Phase 3 workload), the match
   running. DevTools → Memory → "Allocation sampling", tick "Include objects discarded by minor GC" off and "major GC"
   on (or the defaults, then send both). Record 60 s, then Save the profile. The profile is source-mapped against
   the build (`PERF_SOURCEMAPS`) and summarised with the same tools (`tools/perf/cdpSteps.mjs sumSampling`).
2. **The heap's floor** (1.3–1.5 GB on St. Jasper's, 0.8–1.0 on Maple) is its own target. Every full collection
   has to mark it. GPT phase 3 item 1 (a heap snapshot census by retainer) answers it.

## Candidates for later (each needs its own before/after; none started)

In order of named size, frame-driven first (those scale with the Mac's frame rate):

- **Interpolated poses once a frame**: `interp.sample()` is called by aim assist, by each seat's poses and by the
  frame, each building 63 new poses. One shared sample a frame (keyed on `now`) would make it one. 16–44 KB a frame
  here. Low risk if the callers don't keep or mutate the array (to check).
- **Babylon's animation values** (`_setValue`, `_interpolate`): new Quaternion and Vector3 values a frame for every
  animated property. That is Babylon's code; our lever is fewer animated bodies (split-aware animation level, step 3,
  `?splitanim=1`, already lowers the animated count 10–40 %).
- **The sleeping bodies' set**: `park` builds a new `Set` of the clip's animatables on every dormancy change and
  `unpark` deletes from it. A flag on the animatable, or a kept array, would allocate nothing. ~4 KB a change; matters
  when cameras turn.
- **Clip starts**: Babylon makes new Animatables and RuntimeAnimations on every group start (~45 KB). Keeping
  groups started at weight 0 instead of stopping and starting them is how `trigger` already works for shots. Widening
  it is an animation change (pictures and motion review), so last.

The 1.45 s freeze is not on this list: no collection is shown in it, and a trace is what names it.

## Tools added (wip/perf-splitanim)

- `PERF_ALLOC=survivors`, `PERF_SURVIVE_S`: the survivors-only profile and its GC trace (`tools/perf/cdpSteps.mjs`
  `alloc(…, survivors)`).
- `PERF_JS_FLAGS`: V8 flags for the page.
- `PERF_COUNT_ANIM=setDormant,play,…`: CharacterAnimator calls a frame and a second (setDormant: real changes only).
