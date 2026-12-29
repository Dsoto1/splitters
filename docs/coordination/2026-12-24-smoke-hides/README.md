# SMOKE-SEE-THROUGH: smoke hides a fighter on High too

Lane B's core-feel session, 2026-12-24. Branch `wip/fix-smoke-see-through`, on `wip/fix-seat-smoke` 87edc61a2. Not merged with main, no prepush, no check run.

**What it does.** A marked smoke takes its own cover out of the picture's alpha as it is drawn; the corner shading's last step shades only what is left. The rule is used only in the picture the shading lies on, so Low, Medium and a split screen draw as before. No pass, draw or picture more.

**Marked:** the smoke grenade's cloud, the toxic cloud (its shell and the pack's cloud), a damaged vehicle's smoke, a wreck's and a flare's column (one effect). **Not marked:** fires, blasts, water, glass, dust; a burning patch's smoke and gas drifts either, because blasts and force waves share their material.

## A fighter 1.6 m behind the middle of a full 5 m cloud

Mean difference (0 to 255) between the pictures with and without the fighter, over their chest and head, Phase 0 Arena, 640 x 360, software drawing.

| | Difference |
| --- | --- |
| High, the old last step, noon / night (4 m cloud) | 2.16 / 0.87 |
| High, after, noon / night (4 m cloud) | 0.006 or less / 0.002 |
| High, after, noon, Reduce flashing on / off | 0.041 to 0.046 / 0.045 |
| Medium, noon | 0.098 |
| High, two players on one screen, noon, each view | 0.012 |

The new blend rule was used 39 times during the pair with one view on High, and never with two views or on Medium. 

**The check fails without the repair.** `highshading` in its final form (5 m cloud, limit 0.3), run once on the built game with only the old last step put back: 1.94, FAIL.

**The 5 m cloud at noon and at night, and a grenade really thrown.** Sand Gate, 960 x 540, each pair one frozen moment drawn with the old and the new last step (`thrown.jpg`: the thrown pair, noon above, night below). The grenade was thrown by the player with the G key; the fighter was then put behind the cloud where it landed.

| | Today | After |
| --- | --- | --- |
| Cloud put there, noon / night | 2.28 / 1.07 | 0.000 / 0.000 |
| Thrown, noon / night | 4.75 / 2.27 | 0.002 / 0.000 |

## Same moment, today's last step and the new one

`smokes.jpg`, `both.jpg` (smoke in front of a fire, behind it, beside it: no seam seen), `fires.jpg`. One frozen moment drawn with both last steps in one build, Sand Gate, 960 x 540. The colours an effect is mixed with are the same in both, so "today" is the old picture, but it is not a picture of the older build.

| | Pixels that change | The same picture drawn twice | Nearly white, today and after |
| --- | --- | --- | --- |
| Smoke grenade, noon / night | 15.9 / 11.8 % | 0.002 / 0.001 % | 0 / 0 |
| Camp fire, noon / night | 0.012 / 0.004 % | 0.004 / 0.004 % | 0 / 0 |
| Vehicle's blast at 0.12 s, noon / night | 0.024 / 0.025 % | 0.001 / 0.000 % | 14.74, 14.74 / 3.40, 3.40 % |
| Vehicle's blast at 0.35 s, noon / night | 0.015 / 0.021 % | 0.011 / 0.004 % | 14.79, 14.79 / 3.12, 3.12 % |
| Grenade's blast, three moments, noon | 0.005 % or less | 0.003 % or less | 0 |
| Grenade's blast, three moments, night | 0.159 % or less | 0.157 % or less | 0 |

**The few pixels at the vehicle's blast were time passing between the drawings**, not the repair: drawn again with the clock held still, at 0.12, 0.35 and 1.1 s, noon and night, no pixel of 518,400 differs. This is the blast's effect alone; in a match the dust it throws up is drawn as marked smoke, and was not measured with it. The fighter's green bubble is a spawn shield the script froze; it is in both pictures.

**Flicker.** No moment of the flicker check holds a smoke grenade, and none plays a blast on High. The `flashing` flow's blast moment, played on High by a local edit (not committed): 0 flashes with Reduce flashing on, within the limits. The flow's normal moments were not run; they play on Low, which this does not touch.

## Who reads the picture's alpha

- Bloom, colour grading, height fog and heat shimmer pass it on unchanged, so the last step gets it on foggy maps too (read in their shaders; not pictured).
- The last step reads it, then sets it to 1. Sun rays come after it and pass on what they get.
- A picture drawn to its own target (mirror, scope) is not the shaded one: the smoke blends there as before (unit test).
- Saved pictures and thumbnails: the editor's and the menu's own scenes have no corner shading.

## The browser check

A new flow, `highshading`: 222 s here, 56 s of it this check. It holds what was the desktop half of `ipad`, which had come to 426 s with the check in it, over the 400 s a flow may take. The times in `e2e/timings.json` (ipad 200, highshading 230) are estimates until CI measures them. Limit 0.3, noon only. `client/test/shadingVeil.test.ts` names what is marked and that no fire or blast is.
