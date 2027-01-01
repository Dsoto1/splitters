# BLAST-DARK: effects by graphics level (the study, and the build the owner said yes to)

## The build (24 December): `wip/blast-dark`, from main 6a523e4c2. The owner's yes: 17:10 UTC

`build-sheet.jpg`: today and new, by day and at night, on High, Medium and Low; a blast, its smoke, a wreck's fire. On High the fire was cream and is orange. On Medium and Low only the smoke changes, from black to dark grey. Nothing gets brighter on any level.

**New since the fifth round:** a fire's pale core goes most of the way white goes on High, in its own hue (ed7e0d24f, e2a480019); and the sum of 18 terms runs only where something is to be seen (39c198943).

**Cost, main's page against the new one**, frame by frame in turns, night, 1280 x 720, no graphics card (SwiftShader). "Worst" is a vehicle's blast, a barrel and a burning wreck within 3.2 m of the eye. Every run is here, not only the best:

| page | level | moment | main, median / 95th (ms) | new | median of new minus main | middle half (ms) |
|---|---|---|---|---|---|---|
| e2a480019, first run (small commands beside it) | High | nothing burning | 605 / 629 | 609 / 670 | +5.1 ms, 0.8 % | -6 to 18 |
| | High | one grenade, 8 m | 685 / 820 | 689 / 737 | +3.8 ms, 0.6 % | -4 to 16 |
| | High | worst | 1693 / 2028 | 1868 / 2187 | **+175.9 ms, 10.4 %** | -25 to 330 |
| e2a480019, second run (alone) | High | worst | 1655 / 1930 | 1803 / 2048 | **+153.3 ms, 9.3 %** | -7 to 288 |
| | Low | worst | 1514 / 1831 | 1529 / 1773 | +6.0 ms, 0.4 % | -196 to 99 |
| **39c198943, the final form** (small commands beside the first moment) | High | nothing burning | 673 / 889 | 697 / 850 | +18.1 ms, 2.7 % | -67 to 101 |
| | High | one grenade, 8 m | 846 / 999 | 860 / 998 | +30.3 ms, 3.6 % | -62 to 105 |
| | High | worst | 1778 / 1965 | 1896 / 2102 | **+116.3 ms, 6.5 %** | -35 to 221 |
| 39c198943, second run, the two pages' places in the browser swapped (alone) | High | worst | 1810 / 2010 | 1866 / 2008 | **+44.3 ms, 2.4 %** | -69 to 140 |

60 pairs in the first run, 96 in the last, 64 in the others.

**What it costs now: about 4 % of the worst moment.** The two runs of the final form read 6.5 and 2.4 %, the second with the two pages' places swapped. All 160 pairs together: 2.8 % by the median pair, 3.8 % by the mean, 3.4 to 3.8 % in the quickest quarter of the frames. The goal was about 5 %. With nothing burning or one grenade it is 3 to 4 % by the one run there is, which is within its noise.

Before the last change it was 9 to 10 %, too much; the fifth round had read 6.6 % on and off within one page, and the part that keeps added light as bright as it was had come after that.

**Where the cost sat:** most of a flame's rectangle is empty, and the sum ran there too. One page, High, the worst moment, the shader's forms in turns from frame to frame, 40 rounds: as built 9.3 % over the form without the way back, only where something is to be seen (brightness times cover above 0.002) **1.5 %** (its quickest tenth 2.0 %). Leaving out five of the 18 terms besides brought nothing more, so they stay.

**The same picture:** all 66 effects of the game drawn in both forms, as built and only where something is to be seen, one after another in the same instant (Sandgate, High).

- By day, 11 of the usual ones: where nothing moves, the two are at most 2 of 255 apart. Single pixels are up to 73 apart (at most 0.0011 % of the picture), but the same form drawn twice has more of them (0.0012 to 0.11 %): something small moves in the scene.
- At night, all 66: more than 2 apart in at most 0.0043 % of the pixels, but for the large bomb: 0.030 %. Drawn again with five others, the bomb was more than 2 apart in 0.0002 %, the same form drawn twice in 0.0004 %: something passing in the scene had been in the first picture. In all six the same form twice was as far apart as the two forms.

---
## Fifth round (21:41 UTC): 4d36b0ab1, the lead's three points

**1. When the fit runs.** While the map loads: once, 69 and 77 s before play opened on this machine, 12.5 and 16.9 ms in the page (the 40 ms were Node's first run). Nothing is fitted at the first blast. Starting the first blast took 52.5 and 62.1 ms with the fit and 60.3 ms without it; its first frames 545 and 576 ms against 597 (software drawing). No difference to see; two loads with, one without.

**2. The streaks** (`streaks.jpg`). They are added light, not see-through layers, and the fit can't tell added light from a solid colour, so weighting it couldn't help. Added light now takes a quarter less of the correction. Mean strength of colour where it acts, Medium / High today / first sum / now: vehicle at night 0.38 / 0.18 / 0.46 / 0.39, a moment later 0.27 / 0.12 / 0.29 / 0.24, vehicle at noon 0.44 / 0.29 / 0.46 / 0.42, barrel at night 0.41 / 0.29 / 0.45 / 0.41.

**Cost again** (60 pairs): nothing 2.0 %, grenade 1.7 %, worst moment **6.6 %** (middle half 49 to 278 ms of some 2,300). 4.6 % over the noise: inside the goal, only just. The round before read 5.3 %; the two aren't far enough apart to call one dearer.

**3. Two players** (`two-players.jpg`): both views show the same fire. `flashingSplit` on High passes (blast and muzzle).

**Flicker check once more on this version, High, thresholds untouched: all eight moments pass, and both in split screen** (flashing, 9, 10, 11, 12; flashingSplit). 0 flashes and 0 red flashes with Reduce flashing on. Saturated red, most of the screen at any moment: with it on 4.1 % (oil fire), all others 1.1 % or less; with it off the blast 14.1 % (4.6 % the round before, 9.3 % in split screen; today's look 0.0 %), oil fire 2.9 %. No red flash was counted in any run, on or off.

**Who can be seen:** as the round before. 18 of 20 within 4 points of today; at night with the fighter before the blast 60 to 53 and 66 to 59 %.

## Fourth round (19:32 UTC): a short sum instead of the formula, f1398360c

**A table was built first and dropped** (725fa9f96): a strip read twice a pixel cost 57.8 % in the worst moment (nothing 0.2, grenade 6.6). Of that worst moment one read was about 29 %, two 52 to 59 %; everything around it 2 %. On a machine without a graphics card a texture read is dear; a graphics card would weigh it differently, not measured.

**Now** the shader works out a sum of 18 terms whose numbers are fitted to the exact way back (`frameFit.ts`). They are fitted again only when the look has changed noticeably: 2.8 ms at the median, 40 ms the first time, in Node on this machine. During a running day that is one such step now and then, not spread over frames.

**Cost** (High, noon, 1280×720, on and off frame by frame, 60 pairs): nothing 2.1 %, grenade -1.3 %, worst moment **5.3 %** (median; middle half 8 to 246 ms of some 2,200). So about 3 % over what "nothing" reads: inside the goal. Low and Medium skip it behind one test; not timed there.

**Picture against the exact formula ae1a15a5b** (`sum-against-exact.jpg`; pixels where both builds draw today's look alike): where it acts the mean difference is 3 to 15 of 255 (95 in 100 pixels within 5 to 26), over the whole picture 0.4 to 6.8. Single pixels differ by up to 157; moving things in the scene are among them, so that is an upper bound. **One sees it:** the see-through streaks of a vehicle's blast are redder than with the exact formula, and redder than on Medium. Two causes are possible, not told apart: the fit, and that see-through layers no longer allow for what lies behind them. Mean light where it acts: at most as today, but for noon smoke (54 to 61) and burn ring (136 to 141).

**Who can be seen** (`who-can-be-seen-sum.jpg`, 20 cases): 18 within 4 points of today. Lower at night with the fighter before the blast: 60 to 54 and 66 to 59 % of the fighter's pixels stand out. In the pictures the fighter still reads.

**Flicker check on High** (moments with a blast, burning things or poison; the flows run on Low, so High was set by a local switch that isn't committed; thresholds untouched). All pass, with Reduce flashing on 0 flashes and 0 red flashes in each:

| flow, moment | result | flashes/s off | saturated red, on / off, % of the screen |
|---|---|---|---|
| flashing, blast | pass | 1 (today 3) | 0.1 / 4.6 (today 0.0 / 0.0) |
| flashing10, barrels | pass | 1 (today 1) | 0.3 / 4.5 (today 0.1 / 0.0) |
| flashing10, oilfire | pass | 0 | 4.1 / 0.9 (today 0.0 / 0.3) |
| flashing11, fireball | pass | 0 | 1.1 / 1.4 |
| flashing11, binbunfx | pass | 0 | 0.0 / 0.0 |
| flashing12, chemburst | pass | 0 | 0.0 / 0.0 |
| flashing12, cookoff | pass | 0 | 0.1 / 1.1 |
| flashing9, farblast | pass | 0 | 0.0 / 0.1 |

"Today" is another build (e87aa33b4) on High, measured for flashing and flashing10 only. **There is more saturated red than today**, never a red flash; one run each. Split screen was not run.

## What it costs, and who can be seen (17:15 UTC). ae1a15a5b, High

### Cost: too much when fire fills the view

One page, noon, 1280 x 720, no graphics card (SwiftShader), the same frozen moment; `scene.render()` and one `readPixels`. On and off take turns frame by frame, not 60 frames at a time: in blocks this machine drifted by up to 8 %. 60 pairs each.

| | on, median / 95th (ms), two halves | off | median of on minus off |
|---|---|---|---|
| nothing in view | 1373 / 2021, 1436 / 1711 | 1352 / 1578, 1446 / 1691 | 2.3 % (nothing to pay for: this is the noise) |
| one grenade, 8 m | 1546 / 1968, 1520 / 1729 | 1443 / 2001, 1499 / 1731 | 4.8 % (about half of it noise) |
| wreck fire, vehicle blast and barrel within 3.2 m (`cost-worst.jpg`) | 3752 / 4592, 3668 / 4449 | 2353 / 2839, 2307 / 2853 | **60 %** |

The parts, same worst moment, 20 turns:

| | over off |
|---|---|
| as built (up to four rounds, and the assumed background once more) | 65 % |
| the background's term worked out once a frame, not per pixel (same picture) | 58 % |
| that, and at most two rounds | 46 % |
| that, and one round | 35 % |

So it is the formula itself, once for every layer of every pixel, more than its rounds. A real graphics card will give other numbers; none was measured.

**Two rounds, in numbers** (night, where the rounds matter; hue Medium / four rounds / two): orange core 32 / 29 / 25; with a stronger step (exponent 0.3) 30 and as bright. Fire 27 / 25 / 26 with that step. At noon no difference. One round turns night fire red again (hue 17).

**Suggested instead, not built:** a small table (colour in, colour to write out) worked out once when the map's grade changes, rounds included, read once per pixel. To be measured before anyone relies on it.

### Who can be seen: the same as today

The same frozen effect with the fighter there and gone; how much the fighter's own pixels differ (0 to 255), today / proposed. `who-can-be-seen.jpg`.

| | noon | night | |
|---|---|---|---|
| behind the launcher blast, 0.3 s | 9 / 9 | 5 / 5 | hidden, both |
| 0.7 s | 5 / 6 | 3 / 3 | hidden, both |
| 1.1 s | 25 / 25 | 9 / 9 | hard to see, both |
| 1.5 s | 72 / 72 | 36 / 36 | visible, both |
| in front of it, 0.3 s | 85 / 81 | 76 / 74 | visible, both |
| 0.7 s | 53 / 54 | 27 / 26 | visible, both |
| 1.1 s | 73 / 74 | 24 / 24 | visible, both |
| 1.5 s | 90 / 90 | 34 / 34 | visible, both |
| behind the wreck fire | 34 / 34 | 22 / 23 | head and chest visible, legs hidden, both |
| in the toxic cloud | 71 / 71 | 37 / 37 | visible, both |

Nobody hidden shows up. The one place with less contrast is a fighter in front of the blast at 0.3 s: 4 % less, because the fire behind is orange and no longer cream.

---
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
