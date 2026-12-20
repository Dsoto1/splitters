# SAF01 follow-up: smoke appearance verified in Chromium; Safari steps for the owner (2026-12-20)

Lane B weapons session, handed over whole by the perf session (2026-12-20). GPT MASTER, "Safari on Mac" / SAF01 asks
for one build: confirm a grenade cloud renders, from 9 m and from inside, then repeat to exercise the cached puff
texture, with matching views. Build: **main 9b987c761**. SAF01's fix is on it: the puff is made in code, white with
only its alpha shaped (a6319a069, landed in train 081545 as dba6f4c16;
[docs/perf/2026-12-18-saf01-smoke.md](2026-12-18-saf01-smoke.md)).

## How

fx-shots' own St. Jasper's smoke setup (`tools/perf/fx-shots.mjs`; St. Jasper's is `st_johns`): an offline match with
no bots (`?test=1`), by day, at High and at Low, in Chromium's software renderer (SwiftShader), 960 × 540. A temporary
probe, copied from fx-shots, ran two clouds at the same spot. The copy is kept as
[smokev-probe.mjs.txt](2026-12-20-saf01-smoke-verify/smokev-probe.mjs.txt); no file in the repo was changed.
- **Cloud A:** radius 5 and 18 s, as the match lays a smoke grenade, 9 m ahead. One picture from where it was thrown,
  one from inside.
- **Cloud B:** the same again at the same place. At Low, A had gone first. At High, A was still fading when the wait
  timed out, so B's pictures overlap A's last moments; they share the texture either way.

The probe read the texture and material from the scene after each cloud. It also read the puff texture's pixels back
from the GPU (`readPixels`), so these are the pixels the shader samples.

## Results

| | High | Low |
|---|---|---|
| Cloud A from 9 m | a soft grey cloud against the building, the lamp post and the road seen faintly through its edge | the same, a little denser at Low |
| Cloud A from inside | the view hidden: flat grey, the wall's outline faint | the same |
| Cloud B (cached) from 9 m | the same as A ([zoom](2026-12-20-saf01-smoke-verify/smoke-cached-high-9m-zoom.jpg)) | the same as A |
| Cloud B from inside | the same as A | the same as A |
| Puff textures and materials in the scene | 1 texture (`smokePuff`), 1 material (`arsenal_smoke`) for both clouds, the material using that texture | the same (a new scene, a new single texture) |
| The puff's pixels on the GPU | 4,096 pixels, 1,116 fully clear. **0 not white, 0 whose channels differ** | the same |

Pictures: [smoke-views-high-low.jpg](2026-12-20-saf01-smoke-verify/smoke-views-high-low.jpg), with High on the top row
and Low on the bottom. Each row is: A from 9 m, A inside, B from 9 m, B inside. Log:
[run2.log](2026-12-20-saf01-smoke-verify/run2.log).

**In Chromium the cloud renders as ARSENAL.md describes: soft grey, concealment intact, no dots.** The second cloud
uses the same cached texture and material and looks the same. The texture the GPU samples has no colour in it at all,
so the mechanism SAF01's fix removed (a canvas edge whose channels differ, turned into saturated dots) cannot occur
with this build's puff. Nothing animates differently and no brightness changed: there is no flicker question.

An earlier run (run 1, kept out of the pictures) put cloud B 14 m to the side. It landed behind a wall and partly
indoors, so its 9 m view showed no cloud. That was placement, not rendering; its inside view was hazy as expected,
and its texture read the same.

## What this does not settle: Safari (owner steps)

Nothing here runs WebKit, so SAF01 stays open until the owner looks in Safari on the Mac. The owner can do this from
**main 9b987c761 or later** (the fix is in):
1. **The cause, on any page** (it draws the *old* canvas puff, so it still works with the fix in). In Safari, open
   Develop → Show Web Inspector → Console and paste the line in
   [2026-12-18-saf01-smoke.md](2026-12-18-saf01-smoke.md), "What the owner can confirm in Safari". **A number above
   0 confirms the cause.** 0 means look further (the High pipeline's 4× MSAA resolve under see-through cards, or the
   fog inside the cloud).
2. **The look, in the game:** St. Jasper's, Safari, Graphics High. Throw a smoke grenade on open ground. Look from
   about 9 m, then walk inside. Then throw a second one at the same place once the first has gone (the cached
   texture). Expected: soft grey smoke, the view hidden inside, no dots, no flicker.
3. **Once more on Low** (no MSAA). Dots on High but not on Low, with the fix in, would point to the MSAA path, not the
   texture.

A picture of each view (9 m and inside, first and second cloud) matches this doc's pictures for comparison.
