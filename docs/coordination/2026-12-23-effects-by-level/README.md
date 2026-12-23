# BLAST-DARK: effects by graphics level (a study, nothing to land before the owner has chosen)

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
