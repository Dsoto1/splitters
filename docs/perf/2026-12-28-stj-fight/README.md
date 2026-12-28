# STJ-FIGHT: the fight's part of 45 FPS on St. Jasper's

Branch `wip/stj-fight` (6bb90a89b) off main d9d3b17a5. Every time here is from software drawing in a test browser: it says what makes a picture long, not how long it is on a player's machine.

## Step 1: comparing High's passes
Pause → Settings → Advanced: performance → **Compare graphics passes** (button.png). Close the menu and stand still for about 90 s; a file is saved. `node tools/perf/compare.mjs <file>` prints it. Six turns of 1.25 s for each part; with Reduce flashing on (the default) four of 1.7 s. Opening the menu, resizing the window or leaving stops it and puts everything back.

A whole run by the button (64 fighters, Chaos, High, 640×320, turns lengthened to 9 s because software draws a picture in 1.4 s): printout.txt. Afterwards every pass was in its old place, the shadow map as before, no graphics error. In this run ambient occlusion and the combat effects could not be told apart from nothing; the report says so.

## The hitch when heat haze starts or ends
Putting a screen pass on or taking it off made Babylon ask every material again (883 on this map). The picture after it: 60 to 197 ms before, 22 to 53 with the mend (usual ones 21 to 49). Pictures with the haze on and off are the same pixel for pixel. In the owner's recording of 02:41, 21 pictures have 28 to 55 ms of scene work, nearly all at the edges of seconds with haze: it names the two scene peaks at 31 and 39 s. Only a new recording can show the gain there. Off with `?perfoff=quietpass`.

## What makes pictures long in a Chaos fight (step 2's list)
Two starts, 63 bots, High, 75 s, draw calls left out, profiler on (so all times are too long; compare them only with each other). Pictures over 50 ms: 189 of 2,360 and 270 of 2,247. Time inside those pictures, ms:

| Cause | start 1: pictures, sum, most | start 2 |
|---|---|---|
| Marks laid on surfaces (scorch, blood, burning ground) | 47, 672, 81 | 75, 1,200, 111 |
| of it: finding the triangles under them | 23, 211, 44 | 50, 375, 50 |
| Two hands on a pistol, third person | 57, 733, 79 | 68, 845, 48 |
| of it: measuring a character model's hand, its first pistol | 24, 327, 49 | 35, 395, 27 |
| Garbage collection | 44, 237, 15 | 72, 695, 180 |
| A new light: every surface asked again | none | 1, 33, 33 |

Garbage collection's 180 and 119 ms pictures (59 s, start 2) are software's; how long it takes on the owner's machine isn't known.

## Step 2, first part: marks, hands, a new light
Each its own commit and switch on `wip/stj-fight`.

| Commit | What | `?perfoff=` |
|---|---|---|
| f12d26e44 | A mark looks for triangles only where it lies, not in a cube round it; and it takes them all (the limit of 4,000 was counted twice, so big marks on busy ground lacked pieces) | markbox |
| 28426eb26, 4fd0b7cde | Big surfaces get their triangle grid after loading too, a millisecond at a time, nearest first | gridsahead |
| de85fef56 | Each character's hand is measured soon after its first body is built, one at a time | handsahead |
| ad1ac857f, aa3dd16fe | The ground's scorch waits when the picture's time for marks is spent; a third of those waiting is laid each picture | scorchlater |
| 5b81967a4 | The fires' two lights are made with the map | firelights |

**One scorch of 6 m at 120 spots of St. Jasper's (marks.mjs, no fight, no profiler), ms, median / 90 of 100 / most:** before 2.1 / 3.6 / 9.0, now 0.9 / 1.9 / 6.1. The first time at a spot: 1.0 / 2.7 / 15.4. Triangles gathered: 620 to 54 (median). Laid both ways in one page, all 120 have the same corners once the limit is mended; before that two of 120 lacked pieces. Surfaces that got their grid only at the first mark: 28 to 0.

**Six blasts in one picture (blasts.mjs, Cedar Lane):** that picture's marks 26 to 5 ms; all six lie four pictures on; same corners, and no pixel of the ground compared differs by more than 6 of 255 (six-scorches.png: at once above, put off below). Burning ground is laid at once as before.

**The same two starts of the Chaos fight (bots don't fight the same fight twice, so read this as a direction; profiler on):**

| | start 1 before | now | start 2 before | now |
|---|---|---|---|---|
| Pictures over 50 ms | 189 of 2,360 | 111 of 2,587 | 270 of 2,247 | 281 of 2,387 |
| over 75 ms, after the first 5 s | 15 | 4 | 54 | 39 |
| over 100 ms, after the first 5 s | 3 | 2 | 10 | 5 |
| Two hands on a pistol in those pictures, ms | 733 | 236 | 845 | 268 |
| of it measuring | 327 | 34 | 395 | 86 |
| Marks in those pictures, ms | 672 | 558 | 1,200 | 755 |
| 95 of 100 pictures under, ms | 56 | 49 | 64 | 62 |

With only the marks' first two commits the count of long pictures had not fallen (193 and 295): the pile-up of blasts was the reason, hence `scorchlater`.

Left in the longest pictures: a vehicle's explosion (its burning ground, several marks and flames, all on time: 23 ms of a 172 ms picture), closing pistol fingers round the trigger (`padOnTrigger`, in `characterAnimator.ts`, lane A's), and drawing many different things.

## What the effects throw away
Two Chaos starts, 63 bots, High, 75 s each, draw calls left out; every object and array by the code that made it (garbage.mjs, garbage.py), megabytes a second. The fights differ from run to run.

| | start 1 before | now | start 2 before | now |
|---|---|---|---|---|
| Everything on the page's heap | 70.8 | 64.4 | 75.6 | 60.6 |
| All effects | 19.0 | 9.7 | 25.0 | 9.7 |
| of them marks | 9.1 | 1.5 | 8.7 | 1.2 |
| the effects' colours on High (`wayBack`) | 1.4 | 0.2 | 7.5 | 0.6 |
| fires | 1.6 | 1.8 | 1.7 | 1.4 |
| sparks, debris, lights, zones, blast effects together | 0.7 | 0.8 | 1.0 | 0.9 |
| Drawing the scene (not ours) | | 36.7 | | 33.2 |
| Characters (not ours) | | 14.7 | | 14.9 |

- b7c740e7e, `?perfoff=markcut`: marks cut out in arrays used again (`splatClip.ts`) in place of Babylon's decal. Every corner, normal and texture coordinate equal as the graphics card gets them. A 6 m scorch 0.9 to 0.6 ms (median), 4.6 to 1.6 (most).
- 499a6a948, no switch, as the result is the same to the last bit (300 looks compared): `frameFit.ts` fits 728 colours again whenever the look shifts a little; it made arrays for each. 1.8 to 1.0 ms a time.

**Full clean-ups:** before 1 and 1 in 75 s, after the marks 0 and 1 (two drops in one moment), at the end 0 and 0. Too few to call it a gain.

What is left in the effects is spread thin: particle steps about 1.5, bullet holes and tracers 1.3, fires 1.5. Not worth more work now.

## What drawing the scene throws away (list only, nothing changed)
Start 1 of the Chaos fight on 65fcfc9ed's game (499a6a948), 63 bots, 75 s, by source file through the build's source maps (drawgarb.cjs). Inside `scene.render`: High 33.4 MB/s (1,148 kB a picture; 25.2 charged to Babylon's functions), Medium 24.0 (710 kB; 16.6 to Babylon's).

**A quarter of Babylon's share isn't Babylon's.** The profiler charges a small function to the one it is built into. With `?perfoff=glcache` (our `glStateCache.ts` off) `setMatrices`, `setArray`, `bindAttachmentsForEffect`, `_afterRenderingMeshStage` and the pipeline's `setMatrix` leave the list, and a picture throws away 889 kB in place of 1,148.

| | High MB/s | Medium MB/s | Whose doing |
|---|---|---|---|
| 1. Uniforms and draw targets sent (the five above) | 6.8 | 1.2 and up | **Ours**, `glStateCache.ts`: an array for every call, a string and an array for every switch of targets (High only: the pre-pass) |
| 2. `Mesh.render` | 1.9 | 1.5 | Babylon alone: walks two lists of steps with an iterator for each mesh drawn (1.3 of it) |
| 3. A caster asked whether its shadow shader is ready (`shadowGenerator.isReady`, `_prepareShadowDefines`) | 1.4 | 0.4 and up | Babylon builds the shader's text for every caster and cascade; how many are asked is `shadowCache.ts` (lane A) |
| 4. Animation values between two keys (`_interpolate`, `_setValue`) | 1.3 | 1.5 | Babylon alone; how many bodies run is ours |
| 5. The sun bound for each mesh (`_bindLight`, `bindShadowLight`) | 1.2 | 0.6 and up | Babylon alone: puts the names of its numbers together for every draw |
| 6. Colour settings bound for each PBR mesh (`imageProcessing.bind`, `setFloat4`) | 1.2 | not in the first 18 | Babylon: its PBR material sends them even when the whole picture is graded afterwards, as on High; the plain material doesn't |
| 7. `_evaluateActiveMeshes` | 0.7 | 0.8 | Babylon's walk; its length is lane A's hidden meshes |
| 8. `Matrix.multiply` | 0.6 | 0.6 | Ours: about two thirds from `characterAnimator.ts` (lane A) |
| 9. `getWorldMatrix` | 0.5 | 0.6 | Half from `firstPersonBody.ts` `place` |
| 10. A shader's text built again (`materialDefines.toString`) | 0.4 to 1.5 | 0.4 | Asked for by see-through materials that count as changed; which ones isn't known yet |

`drawElementsType` (0.6) is left out: it is there with the cache on and off, and at least part of it is the measuring script's own hook. One 75 s fight each, so a row may be off by a few tenths.

## The list's three, mended
| Commit | What | Shown by |
|---|---|---|
| 9a33a4e06 `gllean` | our GL cache makes nothing for a call | 4.5 million calls of a fight (High, Medium) and 3.7 million with four views went to both versions: the same sent and dropped. High 1,148 to 889 kB a picture inside `scene.render`, Medium 710 to 603 |
| b5111f76d `gradeonce` | the picture's grading only to shaders with a place for it | High 157 shaders, 154 without a place; Medium 133; MapMaker 20; none judged wrongly |
| bf2254fa8 `markrest` | a burning mark rests once spread | its shader's text was made anew over 9,000 times in 1,496 pictures |

With the last two High is at 870 kB a picture.

## Marks drawn together: a mark is one mesh (`wip/stj-marks`, `?perfoff=markone`)
Marks come in bursts: the busiest quarter of the moments has 70 to 96 draws of them, the most 217. Nearly all touch another mark there, so marks can't share a mesh without changing which lies on top. But some 60 of 100 are cut into two to five meshes, one for each depth offset under them. One mesh a mark: 96 to 41 and 74 to 38 draws in the busiest quarter (worked out from the counts).

**It changes the look** (mark-once.png: today, one mesh, where they differ; everything drawn in one go with time stopped, today's version twice differs by 0 pixels). Today the parts of a mark come through each other: a dark block with a straight edge where grass meets a path (rows 1 and 4), nearly black on a road from some way off (row 2), a white line under a scorch black (row 3). Now a pixel is darkened once, by the stencil: the mark is even, and a white line shows through as grey.

### Proof of the stencil (12:56 UTC 28 Dec, software; e841c9268, main e7aac62e4 merged after it: bebf8dc07)
1. **Fresh in every picture and view.** At each of 6 pictures with the clock running, the same instant was drawn again with numbers never used before: 0 pixels differ, for the plain view and a scope's narrow one. Low, Medium and High with one view, High with two, three and four, Low with four, and four of these again with burning oil. The control, a stencil left uncleared on purpose, shows 39 to 1,605 wrong pixels. (sten2.mjs)
2. **Which targets have a stencil: every one the marks are drawn into, 8 bits.** Low and Medium straight to the page (4 samples); Medium with heat haze; High with 4 samples; High with ambient occlusion and haze (three colour attachments); split views on High and Low. Not tried: views at 75 % scale. One without: a second camera's target made for the test (nothing in the game has one with the world in it); there the hidden part of a mark would darken twice.
3. **Numbers coming round:** a mark or glow only gets a number no other lying one has (e841c9268); the test lays 700 past one that rests.
4. **The strongest offset for the whole mark** (thin.mjs: a bright bar 5 and 20 cm high lying on the mark, 30 and 60 m, with and without a scope, three spots; marks-thin.png). The mark creeps up the bar's foot by at most about one row of pixels more than today, whatever the distance. A thing only a pixel or so high can go under it: a 2 cm strip at 15 m without a scope was covered wholly, today by half.

**Marks on marks** (marks-overlap.png, 12 views: blood on scorch, two scorches, oil on fire): as today, without the hard blocks. **Cost of laying one:** 0.7 ms in the middle both ways, 1.1 against 1.3 at the 95th of 100: no gain claimed. **Thrown away for a mark:** 55 to 61 kB against 110 to 121 (mem1.mjs, six rounds). **Flows** on the final code before the merge: physicsfx, flashing, splitfour; blastview and warmvariants on the commit before it.

## Plain materials asked whether they are ready: looked at, not built (13:08 UTC 28 Dec, bebf8dc07, software)
St. Jasper's, 63 bots, Chaos, one 60 s fight each (ready.mjs; the profile is taken before anything is hooked in).

| | High | Medium |
|---|---|---|
| Page's script a picture | 17.0 ms | 14.7 ms |
| of it all readiness checks (`isReadyForSubMesh` and what it calls) | 0.45 ms (2.6 %) | 0.42 ms (2.8 %) |
| Asked a picture: frozen, answered at once | 90 | 106 |
| Asked and gone through in full | 107 | 131 |
| Shader settings written out as text again | 0.3 | 0.4 |

The text written again each time was the marks' and is gone with `markrest` (on main). What goes through in full now are things that move or change: mounts, held guns, bodies, marks, puffs. The still ones that could be frozen as well (kit parts, glass, city bricks) are 13 of the 107 on High, some 0.05 ms a picture if each costs the same. Not worth the risk of a frozen material missing a change.

## The owner's recording of 13:03 (build 8a0574038), and what it led to (15:45 UTC 28 Dec)
The recording itself stays private; these are its numbers. 34.3 pictures a second (28.1 the night before), 9.1 over 50 ms a minute (73.9).
- **The page's work sets the pace.** Of 1,992 single pictures: length = 1.03 x page work - 0.02 x chip + 3.3 ms; correlation 0.95 with the page, -0.01 with the chip. In the lightest (page 14 ms) the length stops at 17 to 18 with the chip at 19: the next wall.
- **The recorder doesn't slow it:** the seconds in which its chip timer rests take as long (0.0 +- 0.5 ms, corrected for what was drawn).
- **The 22 long pictures:** 8 lie at one of six big memory clean-ups; 6 have some 33 ms extra inside the drawing; 4 have 20 to 29 ms in effects; 4 are mixed.

### A gun new in your hands: 33 ms (`wip/stj-beside` e2c99a605, `?perfoff=picbeside`)
In 4 of those 6 texture memory rises by 20 to 55 MB in the same second, the only such rises in the recording: the 2048 JPEG of a held gun, which Chrome decodes on the page as it is uploaded. Now decoded beside the page. Seven Chaos guns handed over in a fight, twice each way (beside.mjs, software): the 2048 map holds the page 10 to 16 ms instead of 64 to 88, a 1024 map 2 to 4 instead of 12 to 33. 0 pixels differ.

### The long moments in effects: marks (`wip/stj-marks2` af933ec5e)
spikes.mjs names what ran in each effects span over 8 ms, gatherlog.mjs what each mark was gathered from. St. Jasper's, 63 bots, Chaos, High, 90 s, software; both runs of a seed differ in what happens in them.

| | Seed 3 before | now | Seed 5 before | now |
|---|---|---|---|---|
| Marks laid | 270 | 238 | 192 | 253 |
| Collecting their surfaces, ms together | 630 | 226 | 422 | 234 |
| Middle one, ms | 1.4 | 0.8 | 1.3 | 0.8 |
| Over 3 ms | 65 | 5 | 37 | 2 |
| Over 8 ms | 7 | 0 | 5 | 0 |

- `markmovers`: vehicles (20,000 to 55,000 triangles), ammo boxes, rockets in flight and their flames, chunks and the plain blast ball no longer take marks. **It changes the picture** (vehicle-scorch.jpg): a blast beside a vehicle left no scorch on the ground, as the vehicle's triangles took up all a mark may be made of, and shreds hung in the air once it drove off.
- `markindex`: the list of what a mark may lie on is made again over 30 pictures (0.04 ms a picture) instead of whole within a mark (up to 30 ms).
- The embers' heat: sums that come to nothing left out; the same to the last bit.
- Flows blastview, physicsfx, flashing green on the commit before the ammo boxes.
- The same three flows green on af933ec5e itself.

### Effects in the walk over the scene's meshes: looked at, not built (16:07 UTC 28 Dec)
walked.mjs: of 3,817 meshes in the scene 676 are handed to the walk in the mean picture of a fight, 38 of them off (nearly all pickup batches), 310 drawn. Pooled effects not in use are not among them: `meshSelection.ts` leaves out what is switched off. About 90 are effects in use: marks 27, blood drops 22, chips 18, smoke and dust 24.

walkcost.mjs: each family left out of the walk in turns of 40 pictures, one page load, two fights of 150 s, software. The walk takes 2.5 to 3.3 ms.

| Left out | How many | Saves, fight 1 | fight 2 |
|---|---|---|---|
| nothing (control) | 0 | 0.17 ms | 0.00 |
| blood drops and chips | 12 | -0.05 | -0.09 |
| smoke and dust | 9 to 16 | 0.01 | 0.36 |
| marks | 13 to 20 | 0.15 | -0.24 |
| far bodies (`_lod`) | 44 to 46 | 0.01 | -0.18 |
| pickup batches | 43 to 48 | 0.29 | 0.19 |

The control shows what a difference is worth here: some 0.2 ms either way. None of the effects stands clear of it in both fights. Only the pickup batches lean the same way twice, by little more than the control.
