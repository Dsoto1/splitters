# Art baseline for ART01–ART03: Step Temple and Sunken Kingdom before new MapMaker surfaces (2026-12-18)

Lane B, for the owner's MapMaker art collections (GPT's PLAN.md, "MapMaker art direction", "For later implementation":
B compares the same camera path, quality and seat count before and after, recording texture bytes, draw calls, shader
warm-up and frame-time tails). Main at abb5e08584, before any ART01–ART03 material exists. Jade Empire's reference map
is `step_temple`, Sunken Dynasty's `sunken_kingdom`.

**Every number here is from software rendering** (headless Chromium, ANGLE on SwiftShader; no GPU on this machine).
Counts (draws, meshes, materials, shader programs) and texture bytes carry over to real machines; frame times only
compare runs on this machine with each other. Nothing here measures Safari, a Mac's GPU memory or a phone.

## Method

Tool: `tools/perf/art-baseline.mjs` (new). Results: `docs/perf/2026-12-18-art-baseline/<map>-<quality>-<views>v.json`,
the path `path-<map>.json`, the pictures of the path at Medium and High, one view, in `shots/`.

- A fresh page per repeat: `?test=1&seed=1&god=1&offline=<map>&gamemode=core.tdm&bots=1&seats=<1|2>`, 960×540, render
  scale sharp, no frame cap. The one bot is taken out and our seats can't be hurt: nobody fights, so only the world draws.
- The tool waits for the warm-up (`view.prewarmed`) and for the page to go quiet, then walks five stops. At each: the
  seats are put there (seat 2 at the same place, facing the other way), 8 s to settle (streaming, levels of detail),
  then 8 s measured: every frame's interval and draw calls (the engine's draw counter), and on one frame after, the
  active meshes and the materials they draw with, per view.
- The stops come from the map file and the scene's own rays on the first run, and are then **saved and reused**
  (`path-<map>.json`), so every later run walks exactly the same places:
  1. **approach**: the spawn nearest 22 m from the covered spot, looking at it;
  2. **covered**: the first point (by distance from the spawns' middle, on a 3 m grid) with a floor under a roof
     2.4–12 m up that the nav mesh reaches, facing its most open direction;
  3. **overhead**: 30 m over the spawns' middle, looking down (held there);
  4. **near**: the spawn nearest the middle, facing its closest surface 1.5–8 m away;
  5. **far**: the two spawns farthest apart, one looking at the other.
- **Texture bytes** are computed from every texture the engine holds (`getLoadedTexturesCache`): width × height ×
  layers × faces × bytes per texel (from its format and type; a compressed format by its block size: ETC2 RGB 4 bits,
  ASTC 4×4 and the RGBA ones 8), × 4/3 when it has mips. Each texture is put down to the materials whose active
  textures include it. Render targets and depth (shadow maps, post-processing) are counted in the total and shown
  apart, since art doesn't add them.
- **Shader programs**: the engine's compiled effects at the loading gate, after the warm-up, and at the end; "built on
  the path" is what the walk itself built after the warm-up had finished, which is where a new material that the
  warm-up misses would show (docs/perf/2026-12-18-r03-shaders-after-gate.md).
- **3 repeats** per map, quality and seat count. Tables give the median of the repeats and (min–max); frame times are
  each repeat's own percentile, and pooled over all repeats in the JSON (`pooledFrames`).

```
pnpm build
node tools/perf/art-baseline.mjs --map step_temple --quality medium --views 1          # 3 repeats, writes the JSON
node tools/perf/art-baseline.mjs --diff docs/perf/2026-12-18-art-baseline/step_temple-medium-1v.json after.json
node tools/perf/art-baseline.mjs --table a.json b.json …                                # these tables
```

`--diff` refuses to call two runs comparable when map, quality, seats, seed, size or path differ, prints every
headline number before and after with the change and the larger of the two spreads, and flags a change beyond the
spread, plus any texture new among the top 25. (`compare.mjs` reads the in-game performance recordings, a different
format, so the diff lives in the tool.) Use `--shots <dir>` for the pictures of each stop, for the picture review.

## The path

| Stop | Step Temple | Sunken Kingdom |
|---|---|---|
| approach | (33.5, 0, 25), 23 m from the covered spot | (24, 0, 24), 32 m from it |
| covered | (15.0, 0, 12.0): the temple hall, under its roof | (5, 0, −2): at the edge of a roofed gateway; the view is partly open sky |
| overhead | 30 m over (16, 16): the roofless courtyard's tiles | 30 m over (−3.4, −0.3): the dome's rim from above |
| near | (32.6, 4.0, 17.9): a carved wall 2.9 m away | (24, 0, 24), the approach's spawn: a wall 5.5 m away |
| far | 72 m between spawns | 210 m between spawns |

On Sunken Kingdom the approach and near stops share a spawn (it is both the middle spawn and the one nearest 22 m), and
its "covered" stop is only half under cover. They are kept as they are: the point is the same path every time.

## The numbers (3 repeats each; median, (min–max) when they differ)

| Run | Texture MB (all) | of which not render targets | Draws, median | Draws, max | Active materials on the path | Active meshes (5 stops, all views) | Programs at the gate | Built after the gate | Built on the path | Frame p50 ms | p95 | p99 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Step Temple · Low · 1 view (main 095740268) | 201.2 | 201.2 | 261 | 288 (286–288) | 74 | 1235 (1231–1237) | 132 (132–154) | 0 | 0 | 261 (259–273) | 330 (303–376) | 390 (315–439) |
| Step Temple · Medium · 1 view | 285.3 | 226.4 | 347 (334–348) | 499 (498–501) | 84 | 1569 (1564–1582) | 184 (183–203) | 0 (0–3) | 0 | 529 (524–567) | 720 (717–771) | 834 (764–858) |
| Step Temple · Medium · 2 views | 291.0 | 240.4 | 552 | 601 (601–605) | 82 | 2692 (2690–2695) | 190 (189–194) | 2 (0–2) | 0 | 642 (624–650) | 758 (712–793) | 818 (735–868) |
| Step Temple · High · 1 view | 382.3 | 270.5 | 427 (426–430) | 737 (678–739) | 84 | 1708 (1703–1720) | 193 (187–220) | 8 (6–16) | 0 (0–1) | 1303 (1222–1436) | 1761 (1668–1915) | 1904 (1686–2021) |
| Step Temple · High · 2 views | not measured: the page stopped answering (below) | | | | | | | | | | | |
| Sunken Kingdom · Low · 1 view (main 095740268) | 211.9 | 211.9 | 184 | 193 | 82 | 835 (834–835) | 149 (139–154) | 0 | 0 | 231 (227–231) | 259 (240–267) | 299 (250–317) |
| Sunken Kingdom · Medium · 1 view | 298.6 | 239.7 | 223 | 305 (304–305) | 93 | 942 | 188 (184–205) | 0 (0–4) | 0 | 503 (471–522) | 643 (637–702) | 703 (669–878) |
| Sunken Kingdom · Medium · 2 views | 304.3 | 253.7 | 318 | 461 (356–468) | 95 | 1485 (1468–1485) | 201 (187–204) | 0 (0–13) | 0 | 525 (521–531) | 574 (571–577) | 586 (582–608) |
| Sunken Kingdom · High · 1 view | 400.8 | 283.9 | 404 | 417 (417–577) | 93 | 970 | 242 (241–249) | 5 (1–7) | 0 | 1097 (1096–1125) | 1216 (1198–1222) | 1218 (1212–1324) |
| Sunken Kingdom · High · 2 views | not measured: the page stopped answering (below) | | | | | | | | | | | |

Per stop (first repeat; draws median, active meshes and materials per view, frame p50 ms):

| Stop | Step Temple Medium 1v | Step Temple Medium 2v | Step Temple High 1v | Sunken Medium 1v | Sunken Medium 2v | Sunken High 1v |
|---|---|---|---|---|---|---|
| approach | 357 · 339 · 69 · 644 | 551 · 320+212 · 77+71 · 574 | 456 · 376 · 72 · 1206 | 226 · 205 · 80 · 574 | 317 · 207+87 · 83+48 · 560 | 417 · 215 · 80 · 1201 |
| covered | 303 · 284 · 71 · 515 | 532 · 247+265 · 69+68 · 632 | 392 · 313 · 69 · 1202 | 158 · 139 · 64 · 429 | 355 · 155+178 · 67+79 · 538 | 305 · 145 · 64 · 1043 |
| overhead | 349 · 321 · 64 · 665 | 600 · 272+295 · 64+65 · 620 | 413 · 330 · 62 · 1352 | 185 · 167 · 58 · 447 | 342 · 152+155 · 59+62 · 456 | 349 · 166 · 58 · 1121 |
| near | 279 · 260 · 69 · 553 | 587 · 243+324 · 66+69 · 624 | 430 · 286 · 70 · 1163 | 223 · 208 · 80 · 572 | 310 · 208+85 · 82+45 · 563 | 408 · 215 · 80 · 1182 |
| far | 369 · 360 · 73 · 552 | 529 · 329+188 · 75+54 · 707 | 464 · 403 · 77 · 1477 | 224 · 223 · 78 · 442 | 245 · 207+34 · 78+27 · 515 | 404 · 229 · 79 · 1094 |

**Spread.** Texture bytes, active materials and the scene's meshes are the same in every repeat (to the byte). Draws
move by at most 14 (4 %) in a median and more in a max (one frame where a level of detail or shadow cascade changes).
Programs at the gate move by up to 20 (the warm-up is still building when play starts on SwiftShader), and so does
"built after the gate"; **built on the path was 0 in 17 of 18 repeats** and 1 in one High repeat, so a new material the
warm-up misses stands out at once. Frame time p50 moves by up to 10 % between repeats at Medium, p99 by up to 25 %
(about 15–25 frames are measured per stop at 0.5–1.4 s each: tails are thin; read the pooled tails in the JSON too).
A change beyond these spreads is a real change.

**What the numbers say.** Sunken Kingdom draws fewer calls than Step Temple (223 against 347 at Medium) but holds more
level textures (below). High adds about 100 MB, mostly shadow maps and render targets (depth 17 → 50 MB on Step Temple)
and the props' full-size textures, about 80 draws, and doubles the frame time in software. A second view adds 60 %
(Step Temple) and 40 % (Sunken Kingdom) draws and 6 MB of render targets, and only a little frame time here (one
software rasteriser is fill-bound and each view is half the screen).

## Top texture-memory users

Medium, one view (High in brackets where it differs). Materials named `meshy` are the Meshy prop models'.

| Step Temple | MB | Sunken Kingdom | MB |
|---|---|---|---|
| Meshy prop models (`meshy` materials: one 2048² and many 1024² sets) | 97.2 (119.2) | Meshy prop models | 87.4 |
| Level surfaces, merged: `levelColors_512` + `levelNormals_512`, 8 scanned surfaces | 22.4 | Level surfaces, merged: 19 scanned surfaces in the 512 arrays | 53.1 |
| Render targets (shadows, post) + depth | 59 (112) | Render targets + depth | 59 (117) |
| Character atlas (2048×1536) | 16.8 | Character atlas | 16.8 |
| Leaves (`/env/leaves.webp`, 1024×1280) | 7.0 | Leaves | 7.0 |
| Sky (`clear.jpg`, 2048×1024, no mips) | 6.3 | Sky (`sunset.jpg`), also the water's reflection | 6.3 |
| Muzzle flash (`/vfx/muzzle_flash.webp`, 1024²) | 5.6 | Muzzle flash | 5.6 |
| Procedural patterns, terrain and other raw textures | 28.6 | Procedural patterns, terrain and other raw textures | 29.0 |

The level arrays are where ART01–ART03 surfaces land: `levelMerge.ts` puts every scanned map surface into one layer
of a 512 px colour array and one of a normal array, and every procedural pattern into the 128 or 256 px arrays
(`patternSize`). **One scanned surface on a map costs 2.8 MB** (512² RGBA with mips, colour and normal: Sunken Kingdom's
19 layers are 53.1 MB, 2.8 MB each); **a procedural pattern 87 KB at 128 px, 350 KB at 256 px** (colour only). Merged
surfaces add no draw call and no sampler: the merged material already samples both arrays. Three exceptions
(docs/perf/2026-12-18-art-budget.md, section 1): a terrain ground with soft borders keeps its own 2D texture for the
blend material and adds one blend draw (Medium and High); a surface alone at its texture size on a map isn't merged;
and glowing surfaces never are.

## The per-surface budget

**The budget is docs/perf/2026-12-18-art-budget.md** (rules B1–B7, accepted by lane B's lead on 2026-12-18). This
baseline is how it is measured: each ART batch runs this tool on the same path before and after (`--diff`), and the
budget's probes (`samplers.mjs` for texture units, merged arrays and blend borders; `paint-times.test.ts` for a new
pattern's paint time) cover what this tool doesn't record. In short: a new surface is a procedural pattern (128 px, or
256 px where 128 repeats); a scanned set only with lane B's lead's yes; a map that adopts ART surfaces stays within
its level texture memory **+ 2 MiB** (not a share of the whole texture total: the whole is mostly Meshy props and
render targets, which art doesn't add); no new sampler on level programs (ART03's overlay: one shared texture); no new
program that the warm-up misses ("built on the path" stays 0, and the `warmvariants` flows pass); no draws for wear.

## Readability checklist (each batch, with the comparison pictures)

Check at phone size (about 390×844, landscape and portrait) and at split-screen size (two views of 960×540), in
greyscale, and on Low as well as Medium and High, clean and aged side by side, same stops and lighting as the baseline:

- [ ] **Step edges**: every tread's front edge reads from the approach and from overhead (a value step, not only a hue).
- [ ] **Openings**: doorways and windows read darker or lighter than their wall; the strongest pattern sits above the
      opening, not on the walkable strip.
- [ ] **Breakable cues**: glass, crates and breakable walls still look different from the new walls around them.
- [ ] **Team markings**: team colours, flags and spawn markings stay the most saturated thing in view; no new surface
      uses the team red or blue at full strength.
- [ ] **Walkable strip**: the path stays light and quiet; wear (ART03) sits at edges, corners and low joints, not across
      the route.
- [ ] **Greyscale**: the doorway and each tread still read with colour removed.
- [ ] **Low**: no contrast needed to navigate exists only in a normal map or the wear shader (Low draws no kit wear).
- [ ] **Distance**: no moiré or shimmer at the far stop (fine patterns at 256 px give way at distance).

## Limits

- Software rendering: frame times are SwiftShader's (fill-bound, 0.5–1.4 s a frame), comparable only on this machine.
  No Safari, no Mac or phone GPU memory, no driver's own accounting: texture bytes are computed from sizes and formats.
  A driver may store RGB as RGBA (the sky would then be 8.4 MB, not 6.3) and pad or skip mips; the before/after
  difference is what to read.
- Render targets depend on the window size; compare runs at the same `--size`.
- The per-material sums count a texture once for each material that uses it (the sky shows under the sky and the water).
  The totals count each texture once.
- Nobody fights on the path (one bot, removed): effects, decals and their programs are not exercised (that is the R03
  tool's and the `warmvariants` flows' job).
- Low (what phones run) was measured later, on main 095740268 (one view, 3 repeats). It keeps the same level arrays
  (Step Temple 23.8 MB, Sunken Kingdom 53.1 MB among its top textures) and has no render targets, so the level's share
  of texture memory is larger on Low than on Medium: about 12 % and 25 %. High with two views stays GPU-only. Shader counts at the gate depend on how far the warm-up got; read "built on the path".
- Step Temple at High with two views did not finish: the page stopped answering after the match started at 960×540 (over
  10 minutes without the warm-up finishing). Sunken Kingdom at High with two views, tried at 640×360, finished the
  warm-up after 5 minutes, then every call into the page took over 3 s for 10 minutes and the page closed. **High with
  two views is not measurable in software here**; it needs a GPU (the owner's machine, or a later runner with one):
  `node tools/perf/art-baseline.mjs --map step_temple --quality high --views 2` there makes that baseline the same way.
