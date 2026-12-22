# AS-B5/B6: look D of the Jade Empire style, an independent look (lane B's reviewer, 2026-12-22)

**Verdict: not ready to propose yet, for one reason: the question that matters most (is a fighter as easy to see in front of D as in front of a plain wall) is only half answered.** Everything that was measured speaks for D: nothing leaks, the trim reads at 6 m and 18 m on every setting and in both seats, and it built no shader after the warm-up. Two small defects were found (bright dots along the damp foot on High; the cornice's shadow drawn differently for the two seats on High). The cost comparison and the plain-wall twin of the fighter pictures did not get a turn on the shared machine before this was written; "Not looked at" lists them. With those two in and the dots dealt with, I expect "ready with these changes".

Everything here is from software rendering (SwiftShader, 1280x720; two players = two 1280x360 views, seat 1 on top). Counts, bytes and pictures carry over; no time here is a frame rate. Houses: seven identical neutral houses in one row (`tools/proto/asb5-jaded-fixture.mjs`), fronts facing south: ochre plain / cornice alone / D / band and damp without cornice, ivory plain / cornice alone / D. Readings are mean brightness (luma, 0 to 1) of fixed patches of the south wall, from PNGs. Sheets: `as-b5-b6-jade-d/outside.jpg`, `inside.jpg`, `two-players.jpg`, `fighter.jpg`.

## Lighting

| Noon, one player, 6 m | Low | Medium | High |
|---|---|---|---|
| Ochre wall, plain / D | 0.588 / 0.565 | 0.588 / 0.565 | 0.644 / 0.618 |
| Damp foot against the wall above it, ochre D (ivory D) | -29 % (-25 %) | -29 % (-25 %) | -40 % (-37 %); a plain wall's foot is -19 % here already |
| Jade band, mean and contrast (sd) | 0.407, 0.188 | 0.385, 0.175 | 0.384, 0.181 |
| Band with the cornice against without | same | not looked at | -14 % at 6 m, -8 % at 18 m |
| Indoors, south wall: plain wall / band | 0.229 / 0.144 | 0.229 / 0.144 | 0.252 / 0.135 |

- **No sun line.** From inside at noon on Medium and High (and Low), the wall's edge under the ceiling and the wall's foot show nothing a plain house doesn't: sun comes in through the arch, the window and the door's plank gaps only (`inside.jpg`). Low sun (07:30) and night were not looked at.
- **The cornice's shadow does not swallow the band.** At noon on High it darkens the band's top fifth (about 10 cm; those rows fall to 40 to 85 % of their unshadowed value), the rest is untouched; the band's contrast stays (sd 0.181 against 0.188 unshadowed). On Medium the same, softer. Low has no shadows.
- **Indoors** the band is drawn (darker than outside, pattern clear), the damp foot is not (outside walls only): one design inside and out.
- **Defect 1, High only: a row of single bright pixels along the top of the damp foot on a wall the sun only grazes** (east wall at 12:15, seen from the south-east corner at 10 m: 10 dots on ochre D and on ivory D, none on Low). Steps: `--q high --parts extra`, picture `high-s1-h12-mix-b-corner-od.png`, about x 690 to 790, y 417 to 426. My guess: the damp slab stands 1.2 cm proud (`TRIM.damp.proud`, `packages/shared/src/editor/buildingTrim.ts`), its narrow top catches sun the shadow map is too coarse to keep off, and being thinner than a pixel it shows as dots. They will crawl when the camera moves. Whether a plain wall's own edges do the same there was queued, not looked at.

## The two players' views

Same place, seat 1 against seat 2 (both orders), exposure equal in every pair (1.112 at 6 m, 1.079 at 18 m, 1.248 indoors).

| Seat 2 against seat 1, 6 m | Low | Medium | High |
|---|---|---|---|
| Plain house: wall middle / foot / band zone | -1.7 / -6.7 / +2.4 % | -1.7 / -6.7 / +2.4 % | +0.6 / +0.7 / +0.5 % |
| D: wall middle / damp foot / band | -1.8 / -8.8 / +2.6 % | -1.7 / -8.8 / +2.7 % | +0.7 / +0.6 / **+4.8 %** |
| Cornice alone: band zone | +2.4 % | +2.8 % | **+5.1 %** |

- **Low and Medium: the seats differ by the same amount on the plain house as on D**, and indoors too (foot -8.8 %, top +4 to 6 %). It follows the screen, not the wall: whatever is low in seat 2's view (the screen's bottom edge) is darker, whatever is high in it (the screen's middle) lighter. That looks like one darkening toward the screen's edges laid over both views together instead of each view having its own. Not D's doing; a finding about the shared screen on Low and Medium (not on High, where a plain wall agrees to under 1 %).
- **Defect 2, High: under a cornice the band is about 5 % lighter for seat 2** (0.349 against 0.366 on D; 0.399 against 0.419 on cornice alone; plain houses agree). In the cut-outs (`two-players.jpg`, bottom row) seat 1's cornice shadow is longer and softer, seat 2's thinner and sharper: each seat seems to get its own shadow cascades (`Atmosphere.seatShadows`, `packages/client/src/game/atmosphere.ts`) and they don't cut the same. It comes with the cornice, not the band; 0.02 of brightness, hard to see without the cut-outs.
- Two views on High read about 10 % darker than one view on High everywhere, the plain house included (wall 0.579 against 0.644). Seat 1's team tag shows as a small light-blue dot in seat 2's 18 m view.

## Reading

| | Low | Medium | High |
|---|---|---|---|
| Band's height in the picture, 6 m / 18 m, one view (two views) | 30 / 9 px (22 / 6) | same | same |
| Damp foot, 18 m, against the wall above | -27 % | -27 % | -32 % |
| Camera sliding sideways 12 x 4 cm, largest jump of a patch's brightness, of 255: plain / D | 6 m 0.9 / 0.5; 18 m 0.0 / 0.0 | not looked at | 6 m 1.0 / 0.9; 18 m 0.7 / **2.9** |

- **Band and damp foot read at both distances on every setting, in one view and in two.** At 18 m in a split view the band is 6 pixels tall and its triangles still separate. The band is the same picture on ochre and on ivory (0.407 on both); the damp foot is the wall's own colour darkened, so it follows the plaster.
- **Crawl:** none on Low. On High at 18 m the patches under the cornice step by up to 3 of 255 between positions (plain house: under 1): the cornice's shadow edge moving, small, and only real hardware in motion can say whether one sees it.
- **One design or busy?** Outside it holds together: foot, plain middle, band, cornice, three clear storeys of tone (`outside.jpg`). The band is the strongest thing on the house (contrast 0.18 against a plain wall's 0.01) and it sits above head height (3.0 to 3.5 m), so it does not sit behind a fighter standing on the ground. A whole street of it was not looked at.
- **A fighter in front of D (the half that was measured):** Low, 09:00, standing 0.6 m before D's sunlit wall, 6 m away, eight bodies (`fighter.jpg`). Colour difference along the body's outline (dE; under 10 is hard to see), legs against the damp foot / upper body against the plain wall above: light body 40 / 40, dark body 64 / 75, green body 46 / 58; the share of outline with dE under 10 is at most 5 % for any body. So the damp foot costs a dark or green body about 15 to 20 % of its legs' contrast and leaves it four times over the line; a light body loses nothing. **Missing: the same pictures against the plain house, 18 m and 30 m, crouched, on the crate (head against the band), High, and two views.**

## Cost

- Trim is part of the map's merged wall meshes (`map_merged_*`, one material), so by construction it adds triangles and vertices to those and no mesh, material, texture or draw of its own; I did not get to confirm that with loads of all-plain against all-D houses.
- **Shader programs built after the warm-up, with all seven houses in view over a whole tour: Low +1, Medium 0, High +1 (one view); Medium 0 (two views).**
- Whole scene with the seven houses (not a comparison): Low 399,870 vertices, 136 MiB textures, 33 MiB geometry; High 539,816 vertices, 206 MiB textures, 38 MiB geometry.
- Not measured: plain against cornice alone against D per setting, one and two players, three loads on High, and so what twenty houses would add.

## Not looked at (by 20:30 UTC), and what only real hardware can answer

- Not looked at: cost comparison (above); fighter against the plain twin, other distances, poses, High, two views; low sun (07:30) and night, from inside and outside; Medium sideways move; whether the bright dots appear on a plain wall; the west and north walls in sun; a whole street. None of these loads ran: they waited in the machine's queue until I stopped them at 20:27 UTC for a landing. Each is one call of `tools/proto/asb5-jaded-run.mjs` (fighter: `--hour 9 --parts fighter --looks core.astronaut,core.stealthop,core.greenarmy`; low sun: `--hour 7.5 --parts none --tours "near,inS,inE,inSE@o0,od"`; cost: `--serve 0|c|d --parts cost`).
- Real hardware only: frame time and whether twenty houses cost anything one can feel; texture filtering at a distance on a real GPU (the band at 6 px); how the dots and the shadow edge look in motion at a real frame rate; the seats' shadow difference at other resolutions.

## How it was done

`node tools/proto/asb5-jaded-fixture.mjs on`, build the client, then one page load per `tools/proto/asb5-jaded-run.mjs` call (`--q`, `--seats`, `--hour`, `--parts`); readings with `python3 -B tools/proto/asb5-jaded-analyse.py <raw> <out>` and `asb5-jaded-summary.py`; sheets with `asb5-jaded-sheet.py`; `fixture off` before every commit. Each picture is taken after every seat's eye adaptation has settled, drawn with the game's own frame call. The quick settling used for most pictures gave the same exposure and the same patch readings as the slow way to four decimals on Low, Medium and High (6 m outside and indoors, house D). One note for lane A's picture tool: its wait `prewarmed !== false` never waits (`prewarmed` starts as `null`).

## Against the earlier study (AS-B5-WEAR-G2, `docs/ancient-suns/AS-B5.md`)

Read only after the above was committed (0a0ed38bdc). Before that I had seen its measuring script for method, and from AS-B6's notes that two views on High read about 6 % darker than one and that seat 2's shadows differ.

- **Agree, reading:** damp foot and frieze read at 6 and 18 m. Its damp foot on the Jade Empire house on High is 0.58 / 0.68 of the wall; mine 0.60 / 0.68. Its frieze 0.71; mine 0.62 with the cornice's shadow on it and 0.72 without the cornice: the same band, and the difference is the cornice, which it did not have on that row.
- **Agree, one design:** a cornice over the frieze ties the wall together. I add that the cornice's shadow costs the band its top fifth at noon and no more.
- **Agree, motion:** band and foot hold still; it found at most 2.3 % between steps at 18 m, I find 1.1 of 255 on the band and up to 2.9 of 255 just under the cornice on High.
- **Differ, the sun line. This is the open point.** It found a thin line of sun on the side wall and floor inside lane A's houses with the frieze on, High and Medium, and traced it to the shadow map's inward pull at the frieze's top edge, with the cornice opening one too. I saw no such line, but I only looked at noon towards the south wall (side walls at a slant, `inside.jpg`); the low-sun views of the side walls that would show it (07:30, `inE`, `inSE`) did not get a turn. So I neither confirm nor clear it, and I did not check whether the houses' present version (6a55d5152) changed anything there. Until that view is taken, treat its defect as standing: it alone would make D "ready with this change", not "ready".
- **Differ, the seats:** it lists two views on High as missing. I measured them: plain walls agree between the seats to under 1 %, the band under a cornice is 5 % lighter for seat 2, and two views are about 10 % darker than one here (AS-B6 says about 6 %; different places and hours).
- **New here:** the bright dots along the damp foot's top on High; the screen-wide darkening that makes the two seats differ on Low and Medium on any wall.
- **Not repeated:** its cost table (+34,102 vertices, +1.1 MiB geometry, +1 texture of 0.25 MiB, no material for five houses with both bands). I have no numbers of my own to set against it; if they hold, twenty houses with band and damp would add roughly 136,000 vertices and 4.4 MiB of geometry on Medium and High, before the cornice, which it did not count.
