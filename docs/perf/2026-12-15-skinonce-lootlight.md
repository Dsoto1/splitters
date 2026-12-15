# skinonce and flashing5's lootlight moment

Lane B perf session, 2026-12-15. Lane B's train (check/train-20261215-141616, run 49560779988) failed e2e 16/16:
flashing5's `lootlight` moment, "Reduce flashing on: the moment showed what it records". `day_pickup_2`'s ring read a
mean contrast of 1.28 against `LOOT_RING_MIN` 1.3; the rings measured 1,300–2,900 px. Every other branch's check, and
main's trains, read about 800–1,000 px at a mean of 1.8–1.9. `check/perf-splitanim` itself (run 49515429754) read
~2,149 px at ~1.38 and passed narrowly. Lane B's lead pointed at this branch, and was right.

## What was found

- **It is `skinonce`** (skeletons worked out once a frame). On this branch's build, the whole flashing5 flow failed
  the first reading (1,206–2,461 px, mean 1.28–1.40) or inflated one of the two. With `&perfoff=skinonce` on the
  page's address, both readings read normally (642–1,181 px, mean 1.55–1.83). Locally that was 3 runs of 4 with it
  on against 0 of 3 with it off. Run alone, without the moments before it, `lootlight` passes either way.
- **What the measurement picked up:** the moment compares two frames, glows lit and glows held back, 31 frames
  apart, and counts as ring every pixel that changed by 2 % or more. With skinonce on, 24–41 % of the picture changed
  between the two frames, against ~3 % with it off. A picture of the difference shows speckle over the whole tile
  floor's grid lines. The view moved by part of a pixel between the two frames, so those pixels joined the rings and
  their low contrast dragged the mean down. Mesh, material and texture counts and pending loads were the same at
  both grabs.
- **The view hadn't settled.** With skinonce on, the camera stood 1.41–1.55 m up and the predicted player sat lower
  (y −0.056 against −0.017), not grounded. With it off, it stood at a steady 1.587 m. The run-to-run spread is what
  makes it pass sometimes.
- **Not found yet: why skinonce changes how the player settles.** Babylon's order in `scene.render` (animations,
  then before-render, then the shadow maps, then the cameras) is what skinonce assumes. The camera's height comes
  from prediction, not from a bone. The only colliders placed from bones are ragdolls. The next suspect is a bone
  that something changes between the shadow pass and a camera (a per-camera hook): with skinonce the camera would
  draw the shadow pass's pose. That fits a moved own-body or arms pose; it doesn't yet explain the camera.
  Ruled out for this failure since: the per-camera hooks (`beforeSeatDrawn`) are installed only in split screen,
  and flashing5 runs one seat. The result also varies from run to run under the frozen clock (the match runs on the
  page there), so something keeps real time: assets decoded off the page's thread landing on different frames is the
  next thing to check, with skinonce's cheaper frames shifting when they land.

## What changed

`skinonce` is **opt-in**: `?skinonce=1` (`animLod.ts skinOnceOn`, like `?splitanim=1`). It is no longer a perf switch
that is on by default. Without it, characters are skinned exactly as on main. `test/skinOnce.test.ts` checks that it
is off unless asked for, and the two behaviours with it on. Its measured saving (−40 % skeletons skinned in a two-seat
St. Jasper's match, docs/perf/2026-12-15-gpt-audit-review.md) waits until the cause is named. The limit
(`LOOT_RING_MIN`) is untouched.

**Not only a test problem.** The camera standing 1.41–1.55 m instead of a steady 1.587 m is the player's eye height in
play, not just in the measurement. skinonce stays off by default until the mechanism is named and fixed, so its gain
is off for players too. The owner's Mac session (docs/perf/2026-12-15-gpt-m1-review.md, item 2) measures two-seat play
both without and with `?skinonce=1`.

## Next (lane B perf)

1. Name the cause: with `?skinonce=1`, log which skeletons are prepared in the shadow pass and which bones change
   after it, in the frames after the `tunnel` moment.
2. Fix skinonce so the full flashing5 reads like main with it on, then turn it back on by default in its own check.
3. Separately, `lootlight` measures whatever else changes between its two frames. A still-view check before the
   first grab (the camera unchanged across a few frames) would make it fail for the right reason. That's an e2e
   change to propose to the flicker check's owners, not part of this fix.
