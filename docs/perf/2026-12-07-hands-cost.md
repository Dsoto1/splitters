# Hands on guns cost 9x (2026-12-07)

**Report:** the owner's perf recording, 2026-12-07 21:52 UTC, St. Jasper's CTF, 51 players, M1 Pro, Chrome, High,
build acc4ba4, against 12-06's (cd88122): characters 3.62 → 8.07 ms a frame, of which "hands on guns (in clips + aim)"
**0.54 → 5.02 ms** (p95 0.97 → 9.88), with fewer characters (36.8 → 21.9 a frame). Branch `wip/fix-hands-cost`.

## Cause

The recording's hands time is two modes, not a crowd cost: its per-second averages sit at **~9.0 ms** for 12 s, then
~1.0-1.3 ms for 13 s, then ~9.0 ms again for 24 s, whatever the number of characters in view (2.6 to 48). A constant
9 ms is one character's hold: **your own first-person pistol**. The ~1 ms stretches are another gun (a rifle's
arms-only hold measured 0.98 ms on the grip page, see below).

Fix batch 2026-12-06b (train 9476d8546, landed 12-07; `beaeefb99`, `6d9d134fa`) added `game/skinGuard.ts` to the
first-person pistol hold: after each step of the hold (the close and thumb, the trigger finger, the support hand)
`easeChains` measures the seams between the fingers as drawn and binary-searches the share of the pose that keeps
them whole, and `palmOnTips` measures the support palm's and the shooting fingertips' skin. That is 2 to 17 measures a
step, a few dozen a frame. Each measure skinned every seam point on the CPU by reading **each of its influences'
joints again through `freshWorld`**, a few hundred to a thousand world-matrix reads a measure (plus a Vector3 or two
allocated per read). Under the arms-only view the chain tops out at the camera, which `freshWorld` didn't handle, so
every one of those reads was Babylon's forced compute of the whole 15-20 matrix chain: ~10 ms a frame. In full-body
first person `freshWorld` works out only the stale part, so it was ~1.7 ms.

Nothing else in hand IK or grips changed between cd88122 and acc4ba4 (`git log cd88122..acc4ba4` on
characterAnimator.ts, skinGuard.ts, hand*, grip*: only those two commits); the 233 looks re-processed by
`tools/content/arm-seams.mjs` changed texels, not geometry or skeletons.

## Fix

- `skinGuard.ts`: the skin points are packed once per mesh and hand (`SkinSet`: each influence's joint index, bind
  place and weight in flat arrays, the joints listed once); `drawnInto` reads **each joint's world matrix once a
  measure** and skins the points with plain arithmetic into a reused array. `seamStretch` and `skinReach` use it;
  `easeChains` reuses its measure buffers. `handMesh`'s finger lookup is cached per mesh. Same numbers as before
  (double precision kept), same search, same holds.
- `freshWorld.ts`: a camera with no parent may top the chain: it is brought up to date by its own cache (a change
  counts up its `_childUpdateId`) and the chain under it is worked out as under any parent, only what is stale. A
  camera with a parent still takes the forced compute. This speeds every arms-only first-person hold, not only the
  pistol's.
- `skinGuardWork` counts world reads, measures and vertex reads; `skinGuard.test.ts` pins the shape (two world reads a
  measure for a skin held by two joints, no vertex reads after the first, no rebuild per frame), and
  `freshWorld.test.ts` that an unchanged chain under a camera computes nothing and a moved camera gives the forced
  compute's numbers.
- `tools/perf/match-profile.mjs`: `PROF_GIVE=<weapon>` (your own player holds it), and the split reports `hands`.

## Numbers (headless here, SwiftShader; this box's JS ran the old pistol hold at about the M1 Pro's 9-10 ms)

Grip page (`?mode=grips`, Cai, the game's own animator, ms a frame from a CPU profile of an unminified build, 10 s):

| Hold | `gripPlaced` before | after | of which the guard before → after |
|---|---|---|---|
| Pistol, arms-only first person | **10.16** | **0.47** | 9.0 → 0.15 |
| Pistol, full-body first person | 1.71 | 0.49-0.60 | 1.35 → 0.25 |
| Rifle, arms-only first person (no guard) | 0.98 | 0.19 | - |
| Rifle, full-body first person | - | 0.25 | - |

Match (`PROF_MAP=st_johns PROF_MODE=core.ctf PROF_BOTS=50 PROF_GRAPHICS=high PROF_GIVE=core.pistol`, full-body first
person, ~1 frame a second here, so ms a second ≈ ms a frame): your own `gripPlaced` 2.39 → 0.70, its guard
(`easeChains` + `palmOnTips`) 1.53 → 0.11; the other characters' `placeWeapon` (third person, untouched) 4.2-5.2 with
the crowd in view. The split's `hands` 4.55 → 3.61 is mostly those others at this frame rate.

On the owner's scene this should put the pistol's 9 ms back to about 0.5 ms or under for your own hands, and the
rifle's ~1 ms stretches lower than on 12-06 (arms-only under the camera now works out only what changed). The
owner's next recording is the check.

## The holds

Pictures, 1280x720 at device scale 1, the grip page before (main) and after: `docs/pictures/hands-cost-{before,after}-
dale-{pistol,rifle}-{first,body,third}.jpg` and `hands-cost-{before,after}-abe-pistol-first.jpg`. First person is the
same pixel for pixel (mean difference 0.00-0.03 of 255); third person differs only by the idle clip's frame (third
person runs no guard and no camera chain).
