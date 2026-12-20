# FLICK-dim: what the 10° field figure sees (2026-12-20)

Lane B, the split-screen session. GPT MASTER 601da3b19 asked for a diagnostic before any stricter gate: capture the affected window, its timing, the opposing transitions and red coverage; compare stock, steady, localised and white controls, split views included; check repeatability and false positives. **No change to e2e/flicker.mjs, its thresholds, any effect or CI03-dusk's coverage.** The branch `wip/flick-dim-field` never lands.

## How it was measured

- **CI's own readings.** Every flicker moment prints its 10° field count ("within a 10° field N transitions/s") in the e2e log. All first-attempt CI runs since 2026-12-19: 60 runs, 6,839 readings (`ci-collect.sh`, `ci-field-tally.txt`).
- **Local recordings, dumped and analysed window by window.** On this branch only:
  - The flashing flows' grabber can draw a control over the recorded picture, by recorded frame (`E2E_FLASH_SYNTH`). The blink is on two frames and off one at 30 fps (10 Hz).
  - `E2E_FLASH_DUMP` writes each run's 60 frames (160 × 90).
  - `field.mjs` replays flicker.mjs's own `fieldPerSecond`, with the same functions, windows, area, delta and darkMax. It writes out what that function only counts: the worst window's place, its transitions (time, direction, size, frames), the opposing pairs, its largest one-frame step, its brightness range, and red in the same window (red transitions/s, largest share of the window saturated red).
  - `strip.mjs` draws a run's frames with the worst window outlined.
- **Controls:**
  - steady: a constant opaque layer.
  - dimFull / dimEdge: the night-sight cue's green, opaque or as a vignette.
  - cueEdge: the cue's own look at its own strength, blinking.
  - localWhite / redLocal: a box of 2.6 % of the screen, just under a quarter of a 10° window.
  - localWhiteQ / redLocalQ: a box of 5 % of the screen, about half a window.
  - white: full screen.
  - Moments: `dusk` (the day scene), `muzzle` in two views (split, measured over the whole screen), and `scope` stock twice.

## Stock moments on CI (no control)

With **Reduce flashing on**, the setting the check holds to its limit, only one moment's field count goes over 6 transitions a second: `scope`, in 30 of 56 readings (5–10, median 7). Every other moment with the setting on stays at 5 or below (blast at most 5, barrels and inside 4, tunnel 4).

With the setting off, which the check reports but doesn't hold, the field count is high where a small bright thing flashes fast: muzzle, bolts, pair and pairtp at 21, shotlight 20–21, goostream 11, alarm 8–9, blast 0–13, scope 8. These are the gun's and the bolts' own flashes in a small part of the screen. The whole-screen measure passes most of them (pairtp, shotlight, scope 0 transitions/s) because they cover less than a quarter of the screen.

Repeatability: a moment that plays the same each time reads the same each time (bolts, pair, pairtp, goostream: always the same count). Moments with motion or timing in them vary (scope on 5–10, blast off 0–13, barrels off 4–11).

## The scope moment: a real local swing, made by the player's own input

`scope-on-strip.png`: 18 frames of `scope` with Reduce flashing on, its worst window outlined (top centre). The moment raises the scope three times in two seconds (frames 2, 17, 32) and then makes hard turns every sixth of a second. Each time the scope comes up, the window goes from dark grass and sky to the magnified white floor, a one-frame step of about 0.53 there. The surround fades in (Reduce flashing), but the magnified picture inside it is there at once. Locally: 6 and 7 transitions/s in two runs, 10–11 transitions in the window over 2 s, 7–9 of them opposing pairs. The whole screen reads 0 (the change covers less than a quarter of it).

So the field figure isn't wrong here. It sees a real luminance swing in a 10° field, made by a player scoping in and out faster than once a second over bright ground. A gate on the field count would fail this moment and no other stock moment with the setting on.

## Controls

| Control (dusk, one view) | Setting | Whole screen | Field | Worst window | Opposing pairs | Red in window |
|---|---|---|---|---|---|---|
| stock | on / off | pass, 0/s | 2 | lower centre (the lamps easing on) | 1 / 2 | none |
| steady layer | on / off | pass, 0/s | 0 | none | 0 | none |
| cue's own look blinking (cueEdge) | on / off | pass, 0/s | 2 | lower centre | 1 / 2 | none |
| local white, 2.6 % of the screen | on / off | pass | 11 / 6 | top left | 4 / 1 | none |
| local white, 5 % (localWhiteQ) | on / off | **pass, 0–1/s** | **21** | top left | 38 | none |
| local red, 2.6 % | on / off | pass | 2 | (box under a quarter of every window) | | 0 |
| local red, 5 % (redLocalQ) | on / off | **pass, 0/s, red 0/s** | **19 / 21** | top left | 18 / 22 | **21 red transitions/s, 48 % of the window red** |
| dim full screen, cue's green, opaque | on / off | fail, 21/s | 21 | every window | 38 | none |
| white, full screen | on / off | fail, 21/s | 21 | every window | 38 | none |

| Control (muzzle, two views) | Setting | Whole screen | Field | Red in window |
|---|---|---|---|---|
| stock | on | pass, 1/s | 1 | none |
| local white, 2.6 % (top view) | on | pass, 1/s | 8 | none |
| local white, 5 % | on | **pass, 1/s** | **21** | none |
| local red, 5 % | on | **pass, 1/s** | **21** | **21 red transitions/s** |
| dim full screen, opaque | on | fail, 21/s | 21 | none |

(With the setting off the muzzle flashes themselves fail the whole-screen measure in two views, as on CI, so the controls add nothing there.)

`localWhiteQ` was recorded twice (dusk and dusk2): the same numbers each time. `localWhiteQ-on-strip.png` shows the control: on two frames, off one, inside the top-left window.

## What this says

1. **The whole-screen measure misses a flash confined to one 10° field.** A 10 Hz white or saturated-red blink over 5 % of the screen (about half of one 10° window) passes the check with Reduce flashing on, in one view and in two. By WCAG 2.3.1's own definition (a quarter of any 10° field) it is a general flash, and the red one a red flash. The field figure catches both, and red in the window catches the red one. No shipped effect is shown doing this: with the setting on, CI's 60 runs show no stock moment over 6 in the field but `scope`.
2. **The field figure's only stock hit with the setting on is `scope`:** a real local swing, made by a scripted player raising the scope three times in two seconds. Whether a player's own rapid scoping counts against the effect is a design question, not a measurement fault.
3. **The night-sight cue, as built, adds nothing** to dusk's field count (2, as stock). Only the synthetic opaque versions trip anything, and those trip the whole-screen measure too.
4. **Red is measured over the whole screen only.** A red flash in one field (5 % of the screen) gives the whole screen 0 red transitions; the same measure in a 10° window gives 21/s.
5. **Repeatable** where the moment is deterministic; moments with motion vary by a few counts between runs.

## For a decision (GPT, then the lead; nothing changed here)

- **Option A, keep as is:** the field figure stays report-only. Risk: a future effect that flashes in a small part of the screen passes, as `localWhiteQ` and `redLocalQ` do.
- **Option B, gate the field count and the field's red with the setting on (stricter only).** It catches both controls. Today it fails one stock moment, `scope` (5–10 with the setting on), and that needs a decision first: make the scope's view change ease in with Reduce flashing as its surround does, or treat a player's own rapid input as outside the gate (and have the moment raise the scope at most once a second).
- **Option C, B but with the setting off reported, not held**, as today. This doesn't change the setting-off picture.

Any of these would be its own branch and claim, with the flicker flows run on every moment. CI03-dusk's coverage is unaffected.

## The gate against every moment, locally (2026-12-20 ~11:00 UTC)

`wip/flick-field-gate` e4869d66e (the field's luminance and red rates fail over 6 with the setting on; with three or four views, both settings), built and run here: flashing, flashing2 to flashing13, flashingSplit to flashingSplit4, one run each. **All 17 pass; no moment newly fails here.** Readings per moment: `2026-12-20-flick-dim-field/gate-local-tally.txt`.

- Setting on, field luminance: `scope` 5 (the highest), `inside` and `tunnel` 4, `barrels` and `eyeout` 3, the rest 0-2. Field red: `alarm` 3, the rest 0-2.
- Four views (flashingSplit4, both settings held): field 0-1.
- Not held by the gate: one or two views with the setting off (muzzle, bolts, pair, pairtp 21; shotlight 20; goostream 11; blast 9-10; alarm 9, red 9; scope 8).

On CI `scope` read 5-10 with the setting on, over 6 in 30 of 56 runs since 12-19, so with the gate as built it would fail about half its CI runs: it needs one of the two options in QUEUE (FLICK-gate) before the gate can land. No other moment came within 2 of the limit there or here.
