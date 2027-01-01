# Lamps that light through walls: what they cost

1 January 2027. The campus map from main e12330ed0, 1280 x 720, one view, seven rounds each, medians. **Software drawing: it overstates painting, so read the percentages as an upper guess for a real graphics card.** Raw figures and scripts: `2027-01-01-lamps-through-walls/`.

**Is a cure worth building? No.** Leaving out exactly the lamps that change no pixel saves 2 to 6 % of a frame on Medium in every view where that could be tested, 2 to 5 % in the four outdoor views, while two runs of the same thing differ by up to 2 %. On High there was no clear saving. Everything larger (up to 26 %) comes from lamps that visibly light what you see.

## What held and what didn't
- **Held:** the office passage, the mess hall and the dorms of the first run (4 to 6 %), and the four outdoor views measured again below with everything standing still.
- **Didn't:** the first table's "about nine lamps in ten change nothing" outdoors. Its picture drifted, so its test could not fail. Of the lamps it called "no effect", 35 to 46 in each of those views do change pixels. Its "no effect" column counts for nothing in the rows marked **no**.
- **"No free line to the lamp" is not a safe rule** for leaving one out: it changes 7,000 to 33,000 of 921,600 pixels outdoors.

## The four outdoor views again, everything stopped (Medium)
The page's clock frozen (`e2e/frameClock.mjs`) and the engine's own time step set to nothing, which drives the wind; one page load a view. Three untouched pictures (before, after the lamps, at the end) were **equal pixel for pixel** in every view. Each lamp whose reach touches the view was switched off alone; the others were tried in groups, split down to single lamps. The set left out was then checked as a whole: equal pixel for pixel too.

| View | Lamps that can go without one pixel changing | Frame | Without them | Same thing twice (A/A) | If all without a free line went | The test can fail: strongest lamp changes |
|---|---|---|---|---|---|---|
| Entrance | 189 of 243 | 852 ms | −5.3 % | +1.7 % | 18,367 pixels, by up to 71 of 255 | 22,316 pixels |
| Green | 170 of 243 | 922 ms | −1.9 % | +0.4 % | 7,165 pixels, by up to 73 of 255 | 5,664 pixels |
| Chapel | 145 of 243 | 768 ms | −2.2 % | −1.6 % | 13,039 pixels, by up to 77 of 255 | 20,993 pixels |
| North road | 180 of 243 | 871 ms | −4.8 % | −1.3 % | 33,026 pixels, by up to 62 of 255 | 28,496 pixels |

Medians of nine rounds; single rounds scatter by 10 % and more, so read these as "a few per cent". Raw figures: `still-<view>.json`, script `still.mjs`. Nothing was measured while walking, where the set would have to be worked out again and again; that cost is not in these numbers. Not proven: a real graphics card, split screen, Low.

# The first run
## Medium
| View | Frame, ms | Nothing changed | "No effect" lamps off | All without a free line off | All lamps off | Lamps off | Still pixels changed: nothing switched / limit per lamp | Test holds |
|---|---|---|---|---|---|---|---|---|
| Entrance | 890 | 0 % | −14 % | −15 % | −20 % | 225 / 225 of 243 | 41,130 / 82,260 | **no** |
| Green | 934 | +2 % | −15 % | −14 % | −23 % | 214 / 214 of 243 | 17,057 / 34,114 | **no** |
| Chapel | 770 | −3 % | −13 % | −9 % | −21 % | 212 / 212 of 243 | 100,223 / 200,446 | **no** |
| Dorms | 826 | −1 % | −4 % | −13 % | −22 % | 220 / 233 of 243 | 13 / 26 | yes |
| Gym | 622 | −1 % | −3 % | −5 % | −13 % | 233 / 233 of 243 | 340 / 680 | roughly |
| North road | 880 | +1 % | −13 % | −15 % | −17 % | 231 / 231 of 243 | 188,910 / 377,820 | **no** |
| Office passage | 1218 | +2 % | −6 % | −26 % | −36 % | 226 / 238 of 243 | 0 / 25 | yes |
| Mess hall | 1080 | +2 % | −4 % | −22 % | −36 % | 228 / 237 of 243 | 1 / 25 | yes |

## High
| View | Frame, ms | Nothing changed | "No effect" lamps off | All without a free line off | All lamps off | Lamps off | Still pixels changed: nothing switched / limit per lamp | Test holds |
|---|---|---|---|---|---|---|---|---|
| Entrance | 1053 | +1 % | −9 % | −8 % | −12 % | 230 / 230 of 248 | 8,317 / 16,634 | **no** |
| Green | 1144 | −2 % | −9 % | −10 % | −14 % | 219 / 219 of 248 | 14,338 / 28,676 | **no** |
| Chapel | 1035 | +4 % | −1 % | +2 % | −14 % | 217 / 217 of 248 | 99,561 / 199,122 | **no** |
| Dorms | 1085 | +2 % | −10 % | −10 % | −19 % | 229 / 238 of 248 | 66 / 132 | yes |
| Gym | 842 | +1 % | +4 % | −5 % | 0 % | 238 / 238 of 248 | 181 / 362 | roughly |
| North road | 1122 | +8 % | −1 % | −17 % | −15 % | 236 / 236 of 248 | 88,821 / 177,642 | **no** |
| Office passage | 1497 | −3 % | +5 % | −23 % | −31 % | 231 / 243 of 248 | 0 / 25 | yes |
| Mess hall | 1350 | −1 % | −6 % | −17 % | −24 % | 234 / 242 of 248 | 0 / 25 | yes |

- "Without a free line": no straight line from the lamp to any of up to 20,736 points seen. "No effect": of those, the lamps whose switching off changed no more still pixels than the limit.
- The five outdoor views other than the dorms switch off the same lamps in both columns, so a difference there is noise. On High anything under about 8 % means nothing.
- The grid always held all 243 lamps (248 on High), in 11 layers, wherever one stood.

## What changes in the picture
Compared for all eight views, each with the lamps without a free line on and off, on Medium in one sheet of small pictures (480 px wide, so a faint change can have been missed) and the two rooms on High, larger. Leaves, grass and clouds move by themselves and are left out.
- **Office passage:** the clearest. The ceiling goes from cream to grey and the upper walls lose light (a fifth of the picture changes clearly). Lamps of other rooms and floors brighten it today.
- **Mess hall:** the floor and the left wall dim a little.
- **Dorms:** two lit upper windows and the pillars beside the gate go darker.
- **Chapel:** the lit patch of wall right of the red door goes.
- **Entrance:** the far lit wall on the left, the vehicle in the gateway and some windows dim.
- **North road:** the top row of windows on the left dims.
- **Green, gym:** nothing found beyond what moves by itself.

Somebody may well have come to like the office passage and the lit windows as they are.
