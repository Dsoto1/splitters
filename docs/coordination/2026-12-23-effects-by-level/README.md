# BLAST-DARK: effects by graphics level (a study, nothing to land before the owner has chosen)

## Third round (15:50 UTC): what warns is never fainter. This is the proposal now

`owner-sheet.jpg` (made again), `toxic-night.jpg` (Medium today, High today, High proposed); code `proto/effects-by-level` ae1a15a5b, real build. Below it the second round, whose code is the same but for this rule; its figures for the toxic cloud and for High's darker fire no longer hold.

**The rule (the lead's):** added light keeps the hue worked out, then is scaled to the brightness it has today. The cloud, the burn ring and the aura turned out to be blended layers, not added light, so the rule also reaches a blended layer by how see-through it is (in full up to 60 % cover, not at all when solid).

How much brighter the effect makes the floor on High, in linear light (0 to 100):

| | bright floor (noon): today / proposed | dark floor (noon): today / proposed | night: today / proposed |
|---|---|---|---|
| toxic cloud | 6.67 / 6.67 | 4.15 / 4.12 | 6.52 / 6.50 |
| jump pad | 24.21 / 24.13 | 14.04 / 13.94 | 16.33 / 16.31 |
| burn ring | 14.45 / 13.73 | 5.69 / 5.66 | 8.67 / 8.43 |
| aura | 7.84 / 7.38 | 6.06 / 5.75 | 6.72 / 6.64 |

The burn ring and the aura lose up to 6 %: their nearly solid lines keep the solid colour's rule.

It also lifts the see-through parts of the fires: wreck fire at night 164 94 33 (Medium 209 107 25, second round 150 79 26), hue 28 (Medium 27).

**Reduce flashing on and off, High, noon and night** (58 pairs of pictures): the brightest pixel rises by at most 0.6 of 255, the 99th percentile by 0, the mean by 0.3. Single smoke pixels gain up to 24. Low and Medium are as in the second round. The flicker flows have not run.

---
## Second round (14:50 UTC): the hue is kept. What follows below it is the first round

`owner-sheet.jpg`, code `proto/effects-by-level` fd8d5a0a8, every picture from a real build of it ("today" is the same build with the change switched off).

High now turns its own tone map round, as the lead worked out (`lead/`), with three differences:
- **The map's grade is read from the scene** (exposure, contrast, colour curves) in place of fixed numbers. `lead/frame.py` leaves the sky's grade out: white measured 238 at Sandgate's noon, that formula gives 211. At night the grade is 0.92 / 0.99 / 1.13 for red, green and blue.
- **Too much for one channel: the colour aimed at is darkened as a whole and worked out again** (up to four times). Shrinking the written colour once left the wreck fire's core red (hue 19 at night, Medium 27); now 26.
- **White stays as bright as today.** It has no hue to keep, and the vehicle blast's core looked dull grey.

Hue over the whole effect, in degrees:

| | Medium | High today | High proposed |
|---|---|---|---|
| barrel, night / noon | 28 / 30 | 34 / 34 | 28 / 31 |
| grenade, night / noon | 27 / 29 | 33 / 33 | 28 / 30 |
| wreck fire, night / noon | 27 / 27 | 40 / 38 | 26 / 27 |
| camp fire, night / noon | 16 / 16 | 349 / 14 | 15 / 15 |
| toxic cloud, night / noon | 78 / 66 | 81 / 61 | 79 / 57 |
| vehicle blast, first moment, night / noon | 13 / 20 | 359 / 22 | 11 / 21 |

**What stays different:** High is somewhat darker than Medium in the brightest fire (wreck fire at night 150 79 26, Medium 209 107 25). The toxic cloud on High at noon is fainter than on Medium and than today: added light over a bright floor, where the assumed grey is too dark. The camp fire's foot is duller than on Medium.

**Reduce flashing on and off, all three levels, noon and night** (grenade, vehicle, barrel; the launcher blast with it on only): the brightest pixel rises by at most 1.5 of 255, the 99th percentile by at most 0.1. The mean of the picture rises by up to 4.9 on Low and Medium (black smoke turned grey; single smoke pixels up to 58) and by at most 0.2 on High.

**Cost, not measured:** the effects' shader does more work per pixel on High, up to five times round the formula where fire is bright. Low and Medium pay nothing but one comparison.

**Why a fighter behind the camp fire shows through on High:** ambient occlusion (SSAO, High only). It is worked out from the solid things and laid over the finished picture, effects included, so what stands behind an effect darkens it. With its strength at 0 the fighter and the crate are gone. It does the same through the vehicle blast's white ball. Not cured, today and proposed alike.

---
# First round


Core-feel, 2026-12-23. Code: `proto/effects-by-level` febaf6ee6 (from main 2e7eb438f), `godotVfx.ts` only.
Pictures: `noon-blasts.jpg`, `noon-others.jpg`, `night.jpg`; the level is written on every picture. Sandgate, the same frozen moment of each effect.
They were made on an earlier build with the same shader lines swapped in; a real build of the prototype was compared at noon on Medium and High (below).

## Why it differs
The effects write finished display colours. On Low and Medium that is what one sees. High tone maps the whole frame afterwards, so they are brightened and paled a second time: fire turns cream, glows whitish.

## Proposed
1. High: the effect allows for the frame's tone map, with a little more colour (x1.3), and is never written brighter than today.
2. All levels: explosion smoke has a dark grey floor in place of black. What is already brighter stays as it is.
Low and Medium change only in the smoke.

## How close High comes to Medium (mean RGB where the effect shows, noon)
| effect | Medium proposed | High today | High proposed |
|---|---|---|---|
| wreck fire | 221 115 28 | 191 154 92 | 189 103 33 |
| camp fire | 204 132 105 | 196 168 159 | 191 122 96 |
| portal | 235 105 26 | 205 157 89 | 206 89 29 |
| toxic cloud (added light) | 144 151 73 | 156 159 91 | 137 136 77 |
| pad (added light) | 149 149 137 | 146 146 140 | 132 141 138 |
| status burn (added light) | 176 138 67 | 161 137 82 | 159 129 79 |

## Where it does not match
- Added light can't match exactly, as what lies behind it isn't known: the pad and the burn ring stay about as far off as today, the toxic cloud is fainter on High than today (it warns of danger, so look at that one).
- The barrel's ground glow on High turns yellow, slightly olive, where Medium is orange. The camp fire's foot is slightly green.
- The vehicle blast's white core stays whitish on High; only its streaks get some colour back.
- The formula was fitted at Sandgate's noon. A map's own grade moves the result by up to about a fifth (Sandgate at night, Frost Basin).

## Reduce flashing
Grenade, launcher blast (player behind) and barrel, noon and night, today against proposed. On: Low, Medium, High. Off: Medium and High at both hours, Low at night only.
- The brightest pixel and the 99th percentile never rise by more than 1 of 255; on High they fall or stay.
- Low and Medium: the mean of the picture rises by 0.4 to 4.7, which is the smoke going from black to grey. A few pixels where the smoke lies over something bright gain up to 20.
- Vehicle blast: Low and Medium unchanged, High slightly dimmer. It was measured before the smoke lift became a floor.
- No flicker flow has been run.

## The player behind the smoke
A launcher blast, a fighter 3.5 m behind it. At 0.7 s and 1.1 s the fighter is hidden on every level, today and proposed alike; at 1.5 s visible on all. The grey smoke does not give a hidden player away, and does not hide one longer. The lift changes colour only, not the smoke's shape or how see-through it is.

## The real build
At noon it gives the study's colours: blasts within 0 to 2 of 255 in the mean picture difference (the first moment aside, whose puffs fall differently each run), fires 0 to 8. Toxic on High was 18 off because the floor was lit lighter in that run; the cloud itself looks the same.

## Other shaders that write colour themselves (from reading the code, not pictured)
None of these allows for High either: `patchFire.ts` (burning ground), `muzzleFlash.ts`, `scopeGlint.ts`, `opticHousing.ts`, `cloudLayer.ts`, the rain and snow in `weatherVisuals.ts`, `editor/buildAreaVisuals.ts`. `waterVisuals.ts` does. `smokePuff` is a texture on an ordinary material and should be right on its own; not confirmed.
