# AS-B5/B6: look D of the Jade Empire style, an independent look (lane B's reviewer, 2026-12-22 and 23)

**Verdict (2026-12-23, 01:13 UTC):**

1. **Look D is ready to be proposed for Jade Empire**, as it stands on a one-room house: nothing leaks (no line of sun or moon on any wall, at noon, 07:30 or night, High and Medium), band and damp foot read at 6 and 18 m on Low, Medium and High, in one view and in two, a fighter on the ground is as easy to see before D as before plain plaster on every setting, and D costs geometry only (no draw call, no material, one 0.09 MiB texture, no shader after the warm-up).
2. **What is missing, exactly:** (a) to be said with the proposal: a green or teal head at the band's height (feet 1.2 to 1.7 m above a floor) runs into the jade triangles; (b) three small faults to be fixed or accepted by whoever owns the trim, none of them a stopper: bright dots along the damp foot on High (Defect 1), the cornice's shadow drawn 5 % differently for the two seats on High (Defect 2), a faint 5-pixel spot of sun on an inner wall of trimmed houses at 07:30; (c) not answered here: frame time on real hardware, a whole street of D, and D on other pieces than this house (lane A's sheets cover those).
3. **What stays held:** switching the look on in any style, publishing anything, and every use beyond Jade Empire. This page proposes nothing by itself and changes no file of the game.

Everything here is from software rendering (SwiftShader, 1280x720; two players = two 1280x360 views, seat 1 on top). Counts, bytes and pictures carry over; no time here is a frame rate. Houses: seven identical neutral houses in one row (`tools/proto/asb5-jaded-fixture.mjs`), fronts facing south: ochre plain / cornice alone / D / band and damp without cornice, ivory plain / cornice alone / D. Readings are mean brightness (luma, 0 to 1) of fixed patches of the south wall, from PNGs. Sheets: `as-b5-b6-jade-d/outside.jpg`, `inside.jpg`, `two-players.jpg`, `fighter.jpg`, and for the last section `contrast.jpg`.

## Lighting

| Noon, one player, 6 m | Low | Medium | High |
|---|---|---|---|
| Ochre wall, plain / D | 0.588 / 0.565 | 0.588 / 0.565 | 0.644 / 0.618 |
| Damp foot against the wall above it, ochre D (ivory D) | -29 % (-25 %) | -29 % (-25 %) | -40 % (-37 %); a plain wall's foot is -19 % here already |
| Jade band, mean and contrast (sd) | 0.407, 0.188 | 0.385, 0.175 | 0.384, 0.181 |
| Band with the cornice against without | same | not looked at | -14 % at 6 m, -8 % at 18 m |
| Indoors, south wall: plain wall / band | 0.229 / 0.144 | 0.229 / 0.144 | 0.252 / 0.135 |

- **No sun line, at noon or at 07:30.** From inside, plain, cornice alone and D side by side: seven views each at 07:30 on High and Medium (all four walls, the corners, the wall's foot), six at noon on High. The thin line of sun the earlier study found is on none of the three. Sun comes in through the arch, the window and the door's plank gaps only, and the sunlit share of each picture is the same in the three houses to within 0.01 of the picture (never larger with trim).
- **A faint sun spot, trimmed houses only (07:30).** One soft spot, about 5 pixels, on the inner west wall: on High in the cornice-alone house (both views that show that wall), on Medium in the D house (one view of two); never in the plain house (8 pictures). It is not a mote: taken twice a few seconds apart in one page, and again in a separate load, it is at the same place each time (Medium, D house, the south-west view), and each time absent from the west view of the same wall. So it is sun let through, steady for a given view, there or not depending on where the camera stands. It has to be enlarged to be found. On High the same check: the cornice-alone house's spot is at the same pixel (x 693, y 405 of the south-west view, 0.13 brighter than the plain house there, 57 pixels over 0.08) in the first look, the second look and the earlier load. It belongs with the earlier study's defect: "a spot, with cornice or D, not plain", not a line.
- **Night (23:00), High and Medium, plain, cornice alone and D:** from outside (south front at 6 m, east wall at 18 m) and inside (south and east walls, the wall's foot). No line or spot of light on any of the three; the moonlit patches on the floor come through the window and the arch and are the same in the three houses (pixels brighter than the plain house's by 0.12: under 0.1 % of any picture). The band keeps its pattern in moonlight (spread 0.09 to 0.10 of its brightness 0.18; a plain wall there 0.05) and is drawn indoors; the damp foot is 47 % under the wall on High and 37 % on Medium (a plain wall's foot: 20 % and 4 %), so it reads darker at night than by day but stays a foot, not a hole. No shader after the warm-up.
- **Side walls from inside at noon on Medium** (north, east, west, foot, both south corners; plain, cornice alone, D): no line; the only difference between the houses is the band itself. No shader after the warm-up.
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
- **A fighter in front of D against the same fighter in front of plaster** (same spots, poses, light: 09:00, 0.6 m before the sunlit wall; light, dark and green body; `fighter.jpg`). Colour difference along the body's outline (dE; under 10 is hard to see), plain / D:

| Low, 6 m (18 m the same within 2) | light body | dark body | green body |
|---|---|---|---|
| Standing or crouched: legs against the wall's foot | 41 / 40 | 76 / 64 | 54 / 48 |
| Standing or crouched: body against the wall | 40 / 40 | 75 / 75 | 58 / 57 |
| On a 1.3 m crate: head against the band's height | 37 / 32 | 69 / 35 | 55 / **17** (18 m: 55 / **12**) |

  - **On the ground D hides nobody.** The band is above every head; the damp foot takes 12 to 15 % off dark and green legs and leaves them four to six times over the line; a light body loses nothing.
  - **At the band's height a green head runs into the jade triangles.** The plain wall has a pale strip at that height (the floor slab's edge), and against it all three bodies read well (37, 69, 55). Against D's band the light body keeps 32, the dark one halves to 35 and is still plain to see, the green one falls to 17 at 6 m and 12 at 18 m, where a third of those outline pixels are under 10. By eye: the green helmet merges with the triangles, the body below stays clear. It is the top 20 cm of a figure whose head is between 3.0 and 3.5 m.
  - **How often can that happen (by reading only):** I took `maps/jade_sanctum.json` as the Jade Empire placeholder. It is built from tiles and has no styled building, so no wall there gets D today. If its walls did: feet must be 1.2 to 1.7 m above a storey's floor. No crate, barrel or pedestal there reaches (tops 1.0 to 1.1 m: head under the band); four broken columns stand 1.8 to 1.9 m (head just over the band, shoulders in it); the six stairs pass through that height for about a metre of their run. So: no standing spot found with the head in the band, four near it, and stairs in passing.
  - **Medium** is Low again within 3 (on the crate, green 52 / 16 at 6 m and 54 / 14 at 18 m; dark 71 / 35).
  - **High**, plain / D:

| High, 6 m | light body | dark body | green body |
|---|---|---|---|
| Standing: legs against the wall's foot (18 m) | 33 / 33 | 57 / 48 (72 / 60) | 38 / 34 (51 / 40) |
| Crouched: legs against the wall's foot | 34 / 36 | 57 / 46 | 38 / 29 |
| Standing or crouched: body against the wall | 38 / 37 | 67 / 67 | 48 / 48 |
| On the crate: head against the band's height (18 m) | 35 / 33 (31 / 36) | 68 / 33 (75 / 33) | 50 / **18** (57 / **12**) |

    One cell stands on a faulty picture: crouched at 6 m before the plain house, the fighter had not yet crouched in the first of the three pictures (its outline has twice the pairs), so that cell's plain numbers are a standing fighter's. At 18 m on the crate only 4 outline pairs fall in the band's height; for the green body 2 of the 4 are under 10.
  - **Two views on High** (standing, 6 m, both seats at the same spot): the same as one view, and the two seats agree within 1 everywhere (body against the wall: light 40 / 40, dark 74 / 74, green 55 / 55; legs against the foot: light 41 / 38, dark 70 / 61, green 49 / 43). Two views on Low and Medium the same: body against the wall light 40 / 40, dark 74 / 74, green 57 / 57 (Medium 55 / 55); legs against the foot light 41 / 40, dark 75 / 63, green 55 / 48 (Medium 53 / 43); the seats within 1.5 of each other.
  - **Readability, in one line:** on every setting, at 6 and 18 m, in one view and two, D costs a fighter on the ground nothing that matters (the lowest number anywhere is 29, three times the line). The one place where D hides something is the band itself, for a green or teal head that is at 3.0 to 3.5 m, on Low, Medium and High alike. That is a thing to say when D is proposed, with where it can happen on the map it is proposed for; I do not hold it against D.

## Cost

All seven houses in one version per load (plain, cornice alone, D), the same stops, software rendering throughout. Whole scene after the tour; "a frame" is the 6 m stop at the ochre house.

| One view | Low: plain / cornice / D | Medium: plain / cornice / D | High: plain / cornice / D |
|---|---|---|---|
| Vertices, whole scene | 387,963 / 392,903 / 409,293 | 511,445 / 522,177 / 558,741 | 516,117 / 526,849 / 563,413 |
| Triangles, whole scene | 295,569 / 298,047 / 306,139 | 336,253 / 338,927 / 347,915 | 340,417 / 343,091 / 352,079 |
| Vertex and index memory, MiB | 31.82 / 32.13 / 33.18 | 36.72 / 37.04 / 38.14 | 37.02 / 37.34 / 38.44 |
| Texture memory, MiB | 136.24 / 136.24 / 136.33 | 154.94 / 154.94 / 155.02 | 205.66 / 205.66 / 205.74 |
| Meshes, materials, textures (count) | 462, 375, 195 in all three | 520, 380, 197 | 527, 381, 211 |
| Draw calls in a frame | 25 / 25 / 25 | 28 / 28 / 28 | 70 / 70 / 70 |
| Triangles in a frame | 60,586 / 62,926 / 70,588 | 64,960 / 67,300 / 74,962 | 104,066 / 106,406 / 114,068 |
| Shader programs at the end | 129 / 129 / 130 | 173 / 165 / 158 | 177 / 189 / 177 |
| Programs built after the warm-up | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| A frame's work in software, ms (comparison only, steps of 17) | 233 / 267 / 233 | 250 / 300 / 283 | 1,333 / 1,317 / 1,400 |

| Two views, Medium (6 m and 18 m together) | plain / cornice / D |
|---|---|
| Vertices; triangles, whole scene | 436,751 / 447,483 / 484,047; 310,897 / 313,571 / 322,559 |
| Vertex and index memory; texture memory, MiB | 27.74 / 28.07 / 29.16; 186.94 / 170.94 / 171.02 |
| Draw calls; triangles in a frame | 58 / 58 / 58; 149,872 / 154,638 / 169,976 |
| Programs after the warm-up; a frame in software, ms | 0 / 0 / 0; 367 / 367 / 367 |

- **D adds geometry to the walls' own meshes and nothing else:** no mesh, no material, no draw call at any of the six stops on any setting, one small texture (the band's, 0.09 MiB).
- **Per house, D against plain:** Low 3,047 vertices, 1,510 triangles, 0.19 MiB; Medium and High 6,757 vertices, 1,666 triangles, 0.20 MiB. The cornice is about a quarter of that (706 and 1,533 vertices, 354 and 382 triangles, 0.045 MiB). **Twenty houses in D: about 61,000 vertices on Low and 135,000 on Medium and High, 30,000 to 33,000 triangles, 4 MiB**, and still no draw call. The earlier study counted +34,102 vertices for five houses with band and damp, 6,820 a house; mine without the cornice is 5,224 a house (6,757 less the cornice's 1,533), about a quarter less. Not explained: its houses were lane A's of that day and mine are seven one-room houses of 12 x 8 m, and I did not measure theirs, so I cannot say whether wall length accounts for it.
- **A frame near a house draws about 10,000 more triangles with D** (7 to 17 %), 20,000 over two views. The software frame time does not separate the three versions: the differences are within the steps the measure can resolve and go both ways.
- **Programs:** the count at the end differs between loads of the same setting more than between versions (Medium 173, 165, 158), as the earlier study found, so it says nothing about D. On Low, where it is steady, D has one more program than plain and cornice alone (130 against 129), built during the warm-up, not after.
- **"No shader built after the warm-up", made right:** in the nine one-version loads above and the three two-view loads the count after the warm-up is 0, plain, cornice and D alike; so are the tours at 07:30 (High, Medium) and the noon side-wall tour (High). My first Low and High tours each showed +1. The same two tours run again with every late program logged by name built none (Low: the full tour with the sideways move; High: the core tour of the plain and the D house), so the one program is not named, did not come back, and cannot be laid at D's door or cleared from it: those first loads held plain and trimmed houses together. The fighter loads build 2 to 7 late: the fighter's own body and weapon, and the flat paint my outline measure uses. None is the wall's.
- **Two views on Medium, texture memory:** the plain load reads 186.94 MiB, cornice and D 170.94 and 171.02. The 16 MiB step is not the trim's (D's only texture is the band's 0.09 MiB, and the lower number is the trimmed one). The earlier study saw the same on Medium with two players, "161 or 177 MiB whatever the version (one 16 MiB target present or not)". Which target it is, is not explained: one load per version here, so I cannot say it follows anything but the load.
- Not measured: three repeats on High (one load each); two views on Low and High.

## Players, flags and pickups before plain walls (2026-12-23, 03:59 UTC)

Not D itself: the same measure on what a match puts in front of a wall, so that D's numbers above have something to stand beside. Sheet: `as-b5-b6-jade-d/contrast.jpg` (High, noon). A stage served in place of the review map for the length of a run (`tools/proto/asb5-contrast-run.mjs`; no map file, nothing switched on): one plain wall 20 x 4 m facing south, painted `core.plaster` tinted #e8c078 (ochre), `core.red_clay`, `core.plaster` tinted #f1dab2 (ivory) or `core.lapis`; a pale floor (`core.pbr_limestone`) and a dark one (`core.dark_brick`); one held bot of each team 0.6 m before the wall, Capture the Flag's two flags, a rifle and a small health pack on each floor. Low and High; noon, 07:30 and 23:00; 6 and 18 m; one view, and two views at noon. Reduce flashing at its default (on). Software rendering throughout.

**Hard to see** here means: the colour difference along the thing's outline (dE, as for the fighters above) has a median under 10, or a quarter of the outline is under 10. **By eye only:** the floor rings at 18 m (1 to 2 pixels tall), whether a tag of 6 pixels is noticed, anything in motion.

- **A match draws no team colour on a body, no outline and no glow.** The team shows only in the tag over the head, and by the viewer's side, not by team: a cyan diamond over a teammate, a red triangle over an enemy. The bodies are whatever the roster gave (here two dark ones, `core.warlord` and `core.boglurker`; I added `core.astronaut` as a light one at noon).
- **Tags:** never hard. Lowest is the red enemy tag on red clay at noon, 30 to 37 on Low and High, one view and two; everywhere else 45 to 100.
- **Bodies by day:** never hard. Dark bodies 39 to 73 at noon and 25 to 61 at 07:30 (lowest on lapis); the light body 28 to 63 (lowest on ivory, 28 to 33). 6 and 18 m agree within 10; two views agree with one within 10.
- **Bodies at night:** on Low 19 to 40, none hard. **On High both dark bodies are hard on all four walls at 6 m** (median 12 to 28, 26 to 43 % of the outline under 10; worst the body on red clay, 12 with 43 %), and one of them at 18 m too: they run into their own shadows on the moonlit wall. The tag over them stays at 50 to 76. A light body at night was not measured.
- **Flags:** the blue cloth is never hard (33 to 74). **The orange cloth before ochre plaster at noon is hard on Low** (9 with 51 % under 10 at 6 m, 10.5 with 25 % at 18 m; two views 11 with 32 % and 9 with 66 %) and on High in two views at 18 m (10 with 56 %); High one view 18 and 14. Before ivory 15 to 25, before clay 36 to 47, before lapis 63 to 98. At 07:30 and at night it clears ochre too (22 to 37). By eye the white stripe and the pole still say "flag"; the colour, which says whose, is what goes.
- **Pickups, 6 m, one view:** the rifle's yellow ring reads on both floors (pale 24 to 37 by day, 54 to 62 at night; dark 52 to 80). The health pack's green ring on the pale floor at noon is near the line (17 to 32, and 20 to 41 % of its edge under 10: hard by the quarter rule on four of eight walls and settings); on the dark floor 22 to 40 at noon and over 60 otherwise. The models: a black rifle on the dark floor is hard in about half the pictures and gone at night (median 3 to 4 on two walls); the health pack's dark rim is hard on the dark floor nearly always (3 to 18) and its white face carries it by eye. So on a dark floor the ring is what shows a pickup. In two views at 6 m the pickups 3 m before the wall are below the picture's edge; at 18 m the models read (24 to 60).
- **Defect 3: a weapon's floor ring sinks under the floor for part of every bob.** In 5 of about 40 pictures the rifle's ring is missing or a sliver (78, 743, 810 of about 4,500 pixels) while the health pack's ring is whole; the same view seconds later has it back. By the code: the pickup's root hangs `PICKUP_HOVER` 0.55 m over the floor and bobs 8 cm up and down every 2.1 s (`packages/client/src/game/view.ts`, `updatePickups`); a weapon's ring is 0.5 m under the root (`pickupVisuals.ts`, the 0.9 m ring), so its middle runs from 3 cm under the floor to 13 cm over it, and it is wholly under for about a fifth of the time; the health ring (0.4 m under) clears. Steps: `--q low --hours 7.5 --walls ivory`, pictures `c-low-s1-h7.5-ivory-east-6-a.png` (gone) beside `c-low-s1-h7.5-ochre-east-6-a.png`. Seen on a floor block whose top is at the pickup's own height; I did not check how shipped maps place theirs. On a dark floor at night that ring is all one sees of the rifle.
- **Not answered here:** flags and pickups before D's band itself (only the fighter's head at band height was, above); a four-way split (two views only); a light body at low sun and night; anything in motion; real hardware. A few dark marks on the wall in some High pictures at 07:30 are bullet marks from before the bots were held; they are outside every measured outline.

## Not looked at, and what only real hardware can answer

- Not looked at: a whole street of D (seven houses 40 m apart is the most that stood in one picture); the bright dots on a plain wall in the same grazing view (the plain house was not pictured from that corner on High); the sideways move on Medium; cost repeats on High and two views on Low and High; D on anything but a one-room, one-storey house (lane A's sheets cover the other pieces, see "Beside lane A's sheets").
- Real hardware only: frame time and whether twenty houses cost anything one can feel; texture filtering at a distance on a real GPU (the band at 6 px); how the dots and the shadow edge look in motion at a real frame rate; the seats' shadow difference at other resolutions.

## How it was done

`node tools/proto/asb5-jaded-fixture.mjs on`, build the client, then one page load per `tools/proto/asb5-jaded-run.mjs` call (`--q`, `--seats`, `--hour`, `--parts`); readings with `python3 -B tools/proto/asb5-jaded-analyse.py <raw> <out>` and `asb5-jaded-summary.py`; sheets with `asb5-jaded-sheet.py`; `fixture off` before every commit. Each picture is taken after every seat's eye adaptation has settled, drawn with the game's own frame call. The quick settling used for most pictures gave the same exposure and the same patch readings as the slow way to four decimals on Low, Medium and High (6 m outside and indoors, house D). One note for lane A's picture tool: its wait `prewarmed !== false` never waits (`prewarmed` starts as `null`).

## Against the earlier study (AS-B5-WEAR-G2, `docs/ancient-suns/AS-B5.md`)

Read only after the above was committed (0a0ed38bdc). Before that I had seen its measuring script for method, and from AS-B6's notes that two views on High read about 6 % darker than one and that seat 2's shadows differ.

- **Agree, reading:** damp foot and frieze read at 6 and 18 m. Its damp foot on the Jade Empire house on High is 0.58 / 0.68 of the wall; mine 0.60 / 0.68. Its frieze 0.71; mine 0.62 with the cornice's shadow on it and 0.72 without the cornice: the same band, and the difference is the cornice, which it did not have on that row.
- **Agree, one design:** a cornice over the frieze ties the wall together. I add that the cornice's shadow costs the band its top fifth at noon and no more.
- **Agree, motion:** band and foot hold still; it found at most 2.3 % between steps at 18 m, I find 1.1 of 255 on the band and up to 2.9 of 255 just under the cornice on High.
- **Differ, the sun line.** It found a thin line of sun on the side wall and floor inside lane A's houses with the frieze on, High and Medium, and traced it to the shadow map's inward pull at the frieze's top edge, with the cornice opening one too. On the houses as they are now (with the fix `packages/client/src/game/sunSkirts.ts`, e6dba73ca, in the build) I looked at all four walls and the floor from inside at 07:30 on High and Medium and at noon on High, plain, cornice alone and D: no line on any of them, and the sunlit share of each picture is the same for the three houses within 0.01. What is left is one faint spot of sun about 5 pixels across on the inner west wall at 07:30, on a trimmed house only (High: cornice alone; Medium: D), steady when the same view is taken again in the same page, and absent from the plain house ("Lighting"). So the line it found is gone here; a small remainder of the same kind is not. I did not take the control with the fix switched off.
- **Differ, the seats:** it lists two views on High as missing. I measured them: plain walls agree between the seats to under 1 %, the band under a cornice is 5 % lighter for seat 2, and two views are about 10 % darker than one here (AS-B6 says about 6 %; different places and hours).
- **New here:** the bright dots along the damp foot's top on High; the screen-wide darkening that makes the two seats differ on Low and Medium on any wall.
- **Cost, repeated:** its table (+34,102 vertices, +1.1 MiB geometry, one texture, no material for five houses with band and damp) and mine ("Cost") agree in kind: geometry in the walls' own meshes, one small texture, no material, no draw call. Per house mine is about a quarter lower without the cornice (5,224 against 6,820 vertices; not explained, see "Cost"), and its band texture is 0.25 MiB where mine reads 0.09.

## Beside lane A's sheets

Lane A's two folders on `wip/notes-lead` (`docs/design/art/2026-12-22-art02-g3-rooms/`, `…/2026-12-22-cradle5-fixed-pieces/`), read on 22 Dec at 22:45 UTC: their text and tables, not their 13 sheets. Both studies are software rendering, the same kind of neutral house (my ivory is their `q`), the same hour 12.25 and the same exposures at 6 m and 18 m (1.1124, 1.0792).

**Where both agree**
- Band and damp foot read at 6 and 18 m on both plasters and all three settings. Band darker than the wall under it, High, 6 m: theirs 39 % on ochre and 46 % on ivory, mine 38 % and 47 %; Low on ochre: theirs 32 %, mine 28 %. Damp foot: theirs 27 % and 25 % darker than a plain foot, mine 29 % and 25 % darker than the wall above (Low and Medium).
- The band's height on screen scales with the picture: theirs 24.7 / 8.6 px at 960x540, mine 30 / 9 px at 1280x720.
- The damp foot's top ledge shows as a dotted bright line on a wall in shade: their fault list and my defect 1 are the same thing.
- A cornice covers the pale slab edge; the cornice's shadow takes the band's top (their 12 cm, my "top fifth").
- No line of sun is left on High or Medium with the shipped strips. What is left is small: they count dots on the floor at noon 1.65 m in from the south wall (High up to 6 cm, Medium dashes 12 to 31 cm), with cornice alone as with D, never plain, moving from stop to stop. My spot on the west wall at 07:30 has the same marks (trimmed houses only, there in one view and not in another), so I now read it as one of their dots in another light, not as a mote.

**Where they differ, and why**
- Indoors they call the band dim (contrast 1.08 to 1.60); I call it clear. Same pictures in effect: mine is by eye and by the band's own contrast, theirs against the wall under it.
- I did not see their floor dots at noon. My noon views look at the walls and the wall's foot, and by eye at half size; a dot 14 to 22 grey levels over a patterned floor needs their method (the D house laid over the plain one with the same floor). Theirs.
- They measured a second light (a map that sets no hour: lower sun from the south-east); I measured 07:30 and 09:00. Different suns, the same outcome for the band.
- Their trim counts (plain 0, cornice 20, D 90 boxes a house) are from the shared code; my cost rows are from the running scene.

**What each saw that the other did not**
- Theirs only: the doorway's frame hides the band's lower third over the door; the arch cuts the band inside a repeat and carries none over its head; a 3 cm slip of the pattern at one joint; a dark dash at one wall joint at 18 m; two pale pixels under the cornice's cap; the control with the strips off; which of a mapmaker's pieces take trim. (Door and arch can be made out in my `outside.jpg` too; I had not named them.)
- Mine only: a fighter in front of the wall against the plain twin; low sun from inside; two players and both seat orders; the camera sliding sideways; the cost in the running scene; which program is built late.

**Which pieces wear D**

| Piece | Wears D | Source |
|---|---|---|
| A one-room house as a building with a style (the neutral houses of both studies) | In full: band outside and inside, damp foot outside, cornice | Seen myself (every picture here); theirs too |
| Room drawn with the Build tool | In full (2 x 1 bays: 12 band, 24 damp, 12 cornice pieces) | Theirs |
| Structure from the Structure Designer, each storey by its own style | In full | Theirs |
| Free-standing Build-tool wall | In part: band on both faces, damp on one, no cornice | Theirs |
| Own set piece of free blocks (a fixed piece) | No | Theirs |
| Own set piece of kit tiles and props (terrace, stair) | No | Theirs |
| A building saved together with anything else, or exploded, or saved "as my style" | No: the trim is dropped | Theirs |
| A tile-built map (walls from tiles, as `maps/jade_sanctum.json`) | No: no building, so no trim | Mine, by reading the map file; follows from theirs |

Nothing wears D until a shipped style gives the three kinds of trim; none does (theirs), and nothing here switches one on.

### Beside the owner's independent visual review

`docs/reviews/ancient-suns-visuals.md` on `claude/affectionate-gauss-yy858j` 4b28c0998; I read its section 2.2 only (what the look can reach) and nothing about the stages themselves.

- **It says most fixed walls cannot wear look D today. My table says the same, and the code agrees with both:** trim is worked out for a piece only if it is a building (`setPieceTrim`, `packages/shared/src/map/setPieces.ts:625`: `if (!b) return [];`). Kit tiles, fixed pieces and free blocks are not buildings, so they get none. Every wall in my pictures is a building's wall; I have no picture of a kit tile or a fixed piece in D, and by the code there is nothing to see on them.
- **One difference in the wording, small:** the review lists free blocks as taking none and does not mention a free-standing wall drawn with the Build tool, which lane A found takes D in part (band on both faces, damp on one, no cornice). That is lane A's check, not seen by me; by the code a Build-tool wall is building data, so lane A's row stands and the review's sentence is right for free blocks and silent on that wall.
- **What follows for this page:** everything measured here holds for building walls. If look D is to reach fixed walls by some later route, the fighter, sun and cost checks have to be made again on those pieces; nothing here speaks for them.
