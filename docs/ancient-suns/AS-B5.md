# AS-B5 · material rendering and memory as lane A's collection grows (lane B perf session, 2026-12-20)
Study only (GPT ANCIENT-SUNS.md "Next work" 1 and "Lane B"; lane B lead's claim in notes-b HANDOFF). **Desk part now; the matched run waits for lane A's neutral fixture** (revision, dimensions, host settings, camera stops: their handoff item 2). Builds on ART-B1 (docs/perf/2026-12-18-art-budget.md) and the ART baseline tool (tools/perf/art-baseline.mjs, docs/perf/2026-12-18-art-baseline.md).

## The collection on main 9b987c761 (content/materials.json, unchanged since 0f9400f92, 8 Dec)
| Kind (patterns.ts `patternSize`, materials.json `texture`) | Count | GPU memory each, per map that uses it (RGBA8 + mips) | Download |
|---|---|---|---|
| Pattern 128 px | 67 | 85 KiB | 0 (painted at load) |
| Pattern 256 px (`FINE_PATTERNS`) | 27 | 341 KiB | 0 |
| Scan 512 px, colour + normal | 61 | 2.67 MiB | ≤ 2 × 160 kB JPEG |
| Total | 155 | (a map that used all: 177 MiB, 163 of it scans: a bound, not a map) | |
A ground with soft borders costs its surface twice (its 2D copy beside the array layer, ART-B1 §1).

**The collection's size costs nothing by itself**: memory and draws are per map, for the surfaces a map uses. What grows with the collection is what a map may choose, so the budget is per map (ART-B1 B2: a map that adopts new surfaces stays within its baseline + 2 MiB, new maps ≤ 24 MiB of level arrays).

## The two Ancient Suns reference maps, as measured for ART-B1 (High, at the gate; software, counts carry over)
| | Jade Empire (`step_temple`) | Sunken Dynasty (`sunken_kingdom`) |
|---|---|---|
| Level array memory | 22.9 MiB (scans 93 %) | 51.7 MiB (scans 98 %) |
| Arrays | 128 px × 3, 256 px × 4, 512 px × 8 (+ normals) | 128 px × 4, 256 px × 2, 512 px × 19 (+ normals) |
| Blend borders (unmerged draws) | 4 | 5 |
| Texture units: level / busiest | 3–6 / 10 | 3–6 / 10 |
| Low | same memory (arrays kept), no blend borders | same |

## What each kind of addition costs (per map that uses it)
- **A pattern (128 or 256 px):** 85 or 341 KiB; no draw, no program, no sampler (a layer in the existing array). Paint at load: ≤ 5 / ≤ 30 ms (ART-B1 B6).
- **A scan:** 2.67 MiB and a download; at Sunken Dynasty's 19 scans the level is already 51.7 MiB: a phone pays it on Low too.
- **A new texture side or material feature** (another size, a glow, an extra map): a new merged group (one more draw per 128 m chunk in view), new programs (warm-up and a warmvariants case), possibly a sampler (level programs at 6 of 16): the expensive kind; ART-B1 B3–B5 rule it out unless agreed.
- **A ground with soft borders added beside others:** +1 blend-border draw on Medium and High (and in a reflecting water's pass).

## The matched run (when lane A's fixture arrives)
On the fixture's revision and camera stops: `node tools/perf/art-baseline.mjs --map <fixture> --quality {low,medium,high} --views {1,2} --repeats 3`, before and after each finish batch (`--diff`): level array memory by side, 2D textures left after the merge (named), programs at the gate and built on the path (must be 0), draws per view (merged / blend / other, reflection apart), frame p50/p95/p99 with spread. Software here: bytes, counts and programs carry over; frame times compare runs on this machine only. **Hardware untested**: the owner's Mac recording is the hardware evidence.

## Untested / open
- No ART01 surface has landed (the collection is as on 8 Dec), so no "growth" has been measured yet. **Corrected (lead, 23:25 UTC):** lane A's ART01 (`wip/art01-clay-silt` ec552a5d1: Red Clay, River Silt, Rippled Sand; patterns `clay`, `silt`, `ripples`) paints at **128 px**, not 256 px (none is in `FINE_PATTERNS`): **3 × 85 KiB ≈ 0.25 MiB per map that uses all three, ≈ 0.5 MiB with soft borders** (the earlier "about 1 MiB, 2 with soft borders" assumed 256 px and was wrong).
- High with two views couldn't finish in software for ART-B1 (§3); on this fixture at 960 × 540 it does (below), but its frame times are not comparable (caveat below): GPU times are still the measurement that counts.


## Matched run on lane A's fixture (2026-12-20 23:25 to 2026-12-21 02:20 UTC; complete)
**Fixture.** `proto/as-span` cb044e729 (fixture revision b87251eef, read-only), map `art01_study`, span courtyards jc (jungle, style's own trim), dc (desert), jw (jungle, Worn Paving trim override), dw (desert, worn); lane A's host settings (`?test=1&seed=1&god=1&offline=art01_study&gamemode=core.tdm&bots=1&seats=N`), 960 × 540, clear, no day cycle; lane A's stops (`docs/design/art/art01a-paths/path-art01_study-<c>.json`, here as `AS-B5-paths/path-<c>-ab.json`; `-ba` = the same stops turned 180°, so in two seats the second seat faces the stop: both seat orders on the same stops).
**One command to repeat it** (before/after each ART02/ART03 finish): `docs/ancient-suns/run-as-b5.sh <fixture checkout, built> <out dir> "low high" "jc dc jw dw" "1v 2v-ab 2v-ba"`, then `node tools/perf/art-baseline.mjs --diff <before>.json <after>.json` per courtyard and config.

### Software observations (SwiftShader here; bytes, counts and programs carry over, times compare runs on this machine only)
**Paint time (MapMaker / load paint, ART-B1 B6, headless on ec552a5d1, `AS-B5-paint-art01.txt`):** Red Clay 2.3 ms, River Silt 2.4 ms, Rippled Sand 1.8 ms, all at 128 px: within B6's ≤ 5 ms (128 px median of 70: 1.55 ms, max 4.89 ms; 256 px: median 9.34 ms, graffiti brick's 186 ms outlier unchanged). Run beside a browser run (some contention possible).

**The full matrix (2026-12-21 01:55 UTC; Low and High × solo, two seats "ab" and "ba"; 2 repeats each, 24 configurations; `AS-B5-matrix.md` has every row).** Texture memory is the whole map's (all eight courtyards load together), so only draws per stop separate the courtyards.
| | Textures (whole map) | Level arrays | Draws per frame, median of stops (jc / dc / jw / dw) | Programs built after the gate | Frame p50 / p95 ms, pooled (software, this machine only) |
|---|---|---|---|---|---|
| Low, solo | 96.5 MiB | 15.9 MiB | 44 / 44 / 52 / 51 | 0 everywhere | 119–129 / 147–177 |
| Low, two seats (ab; ba identical) | 109.8 MiB | 15.9 MiB | 79 / 75 / 83 / 79 | 0 everywhere | 153–181 / 183–225 |
| High, solo | 266.2 MiB | 15.9 MiB | 157 / 156 / 168 / 161 | **3 / 2 / 3 / 3** (both repeats) | 710–835 / 758–888 |
| High, two seats (ab / ba) | 326.2 MiB | 15.9 MiB | 250 / 244 / 250 / 237 (ab), 247 / 248 / 247 / 243 (ba) | 0 everywhere | 421–642 / 459–843 |

What this says:
- **Draws per stop are deterministic** (the same in both repeats in 19 of 24 configurations; the other five differ only in a stop's maximum, by one frame's worth of moving bodies or a decal). The seat order doesn't change the totals (ab vs ba within 0–6 draws per median): two seats on the same stops cost the same whichever seat faces them.
- **The Worn Paving trim override costs draws on every setting**: jw vs jc +8 (Low solo), +4 (Low two seats), +11 (High solo); dw vs dc +7, +4, +5. Its material is drawn outside the merged level groups. For ART02 that is the measured price of a per-part paint override: a role-level finish costs nothing.
- **Level arrays are 15.9 MiB on every setting** (Low keeps every array; the quality settings change everything else). ART01's three 128 px patterns are inside that figure (≈ 0.25 MiB).
- **High's textures without render targets** are 158.6 MiB solo (the tool's 166.3 MB) and 171.9 MiB with two seats: the rest is render targets. A second seat adds 60 MiB on High (13 MiB of it non-target textures, the rest its targets) and 13 MiB on Low.
- **Programs after the gate (ART-B1 B4 wants 0): 2–3 on High solo, on every courtyard, in both repeats; none on Low and none on High with two seats** (two seats: 191 at the gate, nothing later; solo: 200 at the gate, then 3 more). **Named (2026-12-21 03:20 UTC, jc, High solo; the baseline tool's gate keys diffed at the end):** all three are the sun shafts' occlusion pass (`volumetricLightScatteringPass`): plain `UV1`, instanced/thin-instanced `UV1 UV2`, and the same with `ALPHATEST`. High drops the shafts with more than one view (skyEffects.ts `setCameras`), hence 0 with two seats. The pass draws only occluders whose bounds reach the sun's cone (`getCustomRenderList`), so each kind of occluder (instanced trees, alpha-tested leaves) builds its program the first time it covers the sun, mid-play. The warm-up's three frames never put them in the pass. A warm-up gap on every sunny High map, not ART01's: claimed as WARM-RAYS (HANDOFF).
- **Caveat: High with two seats has lower frame times than High solo** (p50 421–642 vs 710–835 ms) though it draws ~90 more per frame. The likely cause (by reading, not measured): with more than one view High leaves out its two full-view passes, the sun shafts and the height fog (skyEffects.ts `setCameras`: the mist is folded into the scene's fog instead), which in software are a large share of a solo frame. Don't read High two-seat times as "two seats are cheaper"; on hardware the frame is GPU-bound differently anyway.

**Readability from the pictures (`shots-*`, 960 × 540, Low vs High at the same stops; read by eye, not measured):**
- At the span, silt and near stops Low and High read alike. The silt floor, the paving strip's edge, the step edges, the water channel and the gate's key pattern all hold on Low.
- High adds soft contact shading under the steps and along the paving edge, and a darker channel bank. Low's water is flatter and lighter.
- The silt (River Silt, 128 px) reads as a smooth brown with little ripple at these distances, on both settings. A static damp band at 0.6 m (ART03) would sit on the walls' white plaster and the sandstone, where contrast is highest. On the silt floor it would barely show.
- **Worn trim (jw, dw)** turns the gate's key pattern to plain sandstone on both settings. That is the intended look; it is also the material that costs the draws above.
- Two seats (960 × 270 per seat) keep the same reads at the span, silt and far stops (the far gate and the paving strip still read on Low). In seat 2 the water channel fills the lower view at the silt stop, and its ripple pattern is the strongest contrast in that frame.

### Hardware conclusions
None: **missing** GPU results for every row (frame time on a real GPU at every setting, and whether High with two seats really costs less than solo). Bytes, draw counts and programs above carry over to hardware; times do not. Real-hardware cost comes from the owner's recording on the same fixture.

### Early constraints for ART02 and ART03 (engineering, ours)
- **ART02 finishes (jade, lapis) and a 128 px frieze per style:** as patterns at 128 px they cost 85 KiB each per map and no draw, program or sampler (B1, B3, B4). A finish that needs a gloss/metal response beyond `shine` (a new define) or 256 px makes new programs or a new merged group: avoid. A per-part paint override (like the diamonds' Lapis Paint, and the worn trim above) can break merging: measured above at +6 to +22 draws per stop for one trim role; keep finishes on roles, not per-part overrides, where possible.
- **ART03 static damp/salt bands at 0.6 m and procedural chips:** a band baked into the layer (or vertex colour) adds nothing; an overlay texture adds one shared sampler to level programs (6 → 7 of 16, B3) and its own warm-up variant (B4: warmvariants case). Chips as geometry add draws unless batched/merged. Low readability: Low keeps every array, so bands cost the same memory on Low; their contrast on Low (no blend borders, smaller render scale) is to be read from this run's Low pictures.

## AS-B5-WEAR: lane A's damp and salt Trim bands (ART03-G1-a), measured (core-feel, 2026-12-21 17:05–18:35 UTC)

**What was measured.** Lane A's code is `wip/art03-weathering` dc4d8cdb9, read-only. Its fixture tools are `proto/art03-g1` 6393efa09; I copied them and sized them to the cost line's 4 × 2 bays. Everything is on `proto/as-b5-wear` 90e4e91c3, which never merges. That branch holds the tools, two timing lines in session.ts, the sheets and the raw results.
- **The fixture:** two Build-tool houses, 4 × 2 bays, one storey, a doorway and a window:
  - ochre plaster (`core.plaster` × `#e8c078`);
  - Desert City's sandstone ashlar.
- **Clean vs worn:** the same map is served with the clean styles or with `damp: { role: "stone" }` plus lane A's salt looks. Both are served under one map id (`--same`). The backdrop and scenery are seeded from the map, and a first run with two ids drew different trees and backdrop, so those whole-scene counts are not used.
- **Count check:** each worn house adds 97 trim boxes (52 damp + 45 salt). 214 trim boxes on the worn map against 20 on the clean one, as lane A's cost line says.
- **Views:** solo at 6 m, at 18 m, and at 6 m looking down at the wall foot; two seats in both orders (seat 1 at the plaster house at 6 m with seat 2 at the sandstone house at 18 m, then swapped). Low, Medium and High, 1280 × 720.
- **Repeats:** solo loads went in the order worn, clean, clean, worn. Draws and triangles were identical between repeats.
- **Software rendering:** SwiftShader. Counts, bytes and vertices carry over to real hardware. Times only compare runs on this machine. **No hardware evidence: missing.**

### Cost (worn − clean, same map id)

| | Low | Medium | High |
|---|---|---|---|
| Draws per frame, solo (6 views) | +0 to +1 | +0 to +1 | +0 to +1 |
| Triangles drawn, solo | +2,052 to +2,936 | +2,052 to +2,936 | +2,052 to +2,936 |
| Draws, two seats (both orders) | +1, +2 | +1, +2 | **−12, −10** (see below) |
| Triangles, two seats | +4,988, +5,347 | +4,988, +5,347 | +14,665, +14,155 (shadow pass included) |
| Level vertices / indices | +5,912 / +8,808 | +11,822 / +8,808 | +11,822 / +8,808 |
| Geometry memory (CPU copies of vertex and index data) | +0.39 MiB | +0.39 MiB | +0.39 MiB |
| Texture memory | +0.08 MiB | +0.08 MiB | +0.08 MiB |
| Materials | 0 (368 / 373 / 374 either way) | 0 | 0 |
| Programs compiled | no change found: identical loads vary ±10–20 | same | same |
| Building the trim boxes (`buildMapDecor`, cold, from a copy) | 0.6–0.9 ms either way | 0.5–0.9 ms | 0.7–1.0 ms |
| Building the level's meshes (`view.buildMap`) | 312–324 → 340–370 ms | 312–313 → 314–320 ms | 387–391 → 334–345 ms |

**Notes on the table:**
- **Where the geometry goes.** The bands merge into the level's merged meshes (`map_merged_*`, plus one new chunk). On Medium and High they go into the shadow casters (`shadowProxy_*`) as well, which is why the vertices double there.
- **The draw drop on High with two seats.** With the bands, the level also merges into fewer meshes: the clean sandstone house kept its own `map_core.ashlar` mesh and two `shadowProxy_1` chunks, and those fold into the merged ones (shadow-caster meshes 13 → 9). On High's two views that is 10–12 fewer draws. This comes from how the level merges, not from the bands' own cost: per view, the bands themselves cost about one draw.
- **Mesh build times:** they swing ±40 ms between identical loads on this machine; no consistent difference.
- **Medium, two seats:** texture memory read +16 MiB on one load (160.8 → 176.8). Solo loads showed +0.08 MiB every time, so this is loading order (what had arrived when it was read), not the bands.

### Readability (the same screenshots, greyscale means)

Regions on the south wall beside the doorway:
- **foot:** 0.05–0.35 m over the ground;
- **salt row:** 0.6–0.7 m;
- **wall:** 0.75–0.95 m.

Contrast is 1 − foot ÷ wall: positive means the foot is darker than the wall.

| | Plaster, clean → worn | Sandstone, clean → worn |
|---|---|---|
| 6 m, Low / Medium | 0.01 → 0.31 | −0.04 → 0.22 |
| 6 m, High | 0.09 → 0.37 | 0.14 → 0.36 |
| 18 m, Low / Medium | 0.01 → 0.29 | −0.05 → 0.23 |
| 18 m, High | 0.06 → 0.32 | 0.01 → 0.27 |
| Salt row, edges across the row, 6 m / 18 m (all qualities) | 0.001–0.003 → 0.016–0.017 / 0.002–0.007 → 0.045–0.046 | 0.007–0.008 → 0.032–0.036 / 0.028–0.030 → 0.082–0.089 |

**What the readability numbers say:**
- **Damp:** in numbers, it holds at 18 m on every quality: the foot is about 30 % darker than the wall above it, against about 0 % clean. On screen at 1280 × 720 that is a band 7 px tall at 18 m and 22 px at 6 m.
- **Salt:** a 3 px row at 18 m, so its edge numbers there are mostly the band's own edges. At 6 m it reads as a thin pale broken line; on the ashlar it looks like a pale string course, as lane A wrote.
- **Low:** looks like Medium (the same means to the third decimal); High adds shadow and a darker foot.

### Pictures

On `proto/as-b5-wear`, docs/ancient-suns/as-b5-wear/ (sent to the lead first):
- `plaster-6m-18m.jpg` and `sandstone-6m-18m.jpg`: rows Low, Medium, High; columns 6 m without and with, then 18 m without and with.
- `foot-6m.jpg`: the wall foot.
- `split.jpg`: both seat orders.
- `high-foot-2x-p.jpg` and `high-foot-2x-s.jpg`: the wall foot on High at 2×, without on top, with below.

### Engineering reading (ours, not an art judgement)

At the cost line's size the bands are cheap:
- per view, at most one draw, about 2–3 k triangles per house in view, and +0.4 MiB of geometry for two houses;
- no material, no texture, no program, and under 1 ms to build.

Cost grows with the number of worn houses in view. It goes through the merged level meshes, not per house, so a street of them adds triangles more than draws. That is still to be measured on a real map when a style opts in (G3).

**Missing:** hardware frame times and GPU memory; a map with many worn houses; a phone.

### Estimate at city scale (not measured; arithmetic from the per-house numbers above)

**Desert City (`maps/qasr_medina.json`, format 66) has 17 houses:** 7 `house`, 5 `house_ashlar`, 5 `house_shop` tiles. They are kit tiles, not Build-tool buildings, so lane A's bands don't reach them today; this is the cost if each became a worn Build-tool house of the fixture's size. A 2 × 1-cell house (8 m cells) is about 4 × 2 bays like the fixture. They have two storeys, but damp and salt sit in the ground storey only (foot to 0.7 m), so the fixture's one storey is the right unit.

**Per worn house (half the fixture's two-house delta):** 97 trim boxes, about 2,956 level vertices on Low and 5,911 on Medium/High (shadow casters), 4,404 indices, 0.195 MiB of geometry, and 2.0–2.9 k triangles when it is in view (about double on High with the shadow pass).

| 17 worn houses (estimate) | Low | Medium | High |
|---|---|---|---|
| Trim boxes | 1,649 | 1,649 | 1,649 |
| Level vertices | ≈ +50 k | ≈ +100 k | ≈ +100 k |
| Indices | ≈ +75 k | ≈ +75 k | ≈ +75 k |
| Geometry memory | ≈ +3.3 MiB | ≈ +3.3 MiB | ≈ +3.3 MiB |
| Triangles, if every house were in one view | ≈ +34–50 k | ≈ +34–50 k | ≈ +70–100 k |
| Draws | a few: the bands merge into the level's merged meshes (one new chunk at most per merge group), not one per house | same | same |

**Against the limits that exist:**
- **Trim caps:** 1,649 boxes is about 10 % of `MAX_PLAYED_TRIM` (16,384, the map as played, setPieces.ts). Each house's 97 (or 214 for the fixture's two) is far under `MAX_TRIM_PIECES` (2,048 per building, buildingTrim.ts). Inside both.
- **Map file:** trim boxes are generated at load from the style, not stored, so the 3 MiB map file cap (`RESOURCE_BUDGETS.mapBytes`) doesn't move beyond the style fields themselves.
- **Merge caps:** `MERGE_MODEL_VERTICES` (120,000) is per prop model over the map (docs/PERF_PROPS_2026-11-23.md) and doesn't govern the level's merged meshes; +100 k vertices on Medium/High would be under it even if it did, for the bands alone.
- **Level geometry: no explicit budget exists.** docs/MAP_BUDGETS.md budgets entities, tiles, props, prop models, blocks, lights, environment species and the JSON size, and estimates draws (`DRAW_ESTIMATE_BUDGET` 136), but sets no number for the merged level's vertices, triangles or geometry memory. So "inside the per-map geometry budget" can't be answered yes or no; the nearest yardsticks are the measured scenes in MAP_BUDGETS (about 1.29 M triangles drawn on average in the 120-model study's views), against which +34–100 k is a few percent. Not measured on Desert City itself: its level's own vertex count is unknown here.

**Not in this estimate:** a real Desert City with worn styles (G3), hardware frame times, a phone, and how the 17 houses split across merge chunks (draws are the most uncertain row).

## AS-B5-WEAR-G2: weathering and friezes together (core-feel, 2026-12-21 23:40 to 2026-12-22 02:58 UTC)

**In short.** Together they cost what they cost apart, and neither changes how the other reads. The damp foot and the frieze read at 6 and 18 m; the salt line hardly does. With a cornice the bands read as one design; without one, on plaster and sandstone, the pale floor-slab edge right over the frieze makes a fourth stripe. **One defect to fix before a style gets a frieze: it lets a thin line of sun through the wall on High and Medium.**

**Everything here is software rendering (SwiftShader).** Counts, bytes and pictures carry over; times don't. No hardware evidence.

**Built from:** `proto/as-b5-wear-g2` 892dbab7c (never merges) = lane A's `wip/art02-frieze` ab2d94ba1 + main 933218222 + the fixture and tools. The bands' own code is identical to 417d2d112, where AS-B5-WEAR was measured. Houses: AS-B5-WEAR's two controls (ochre plaster and sandstone, jade frieze), the ochre one again on a 3.2 m terrace, and lane A's Jade Empire and Sunken Dynasty houses (roles copied unchanged from `proto/art02-g3` cc0c40b2d). Each plain, weathered, with the frieze, with both; the last two also with both and their cornice. One map id throughout, so nothing but the bands differs.

### Cost: both against plain (five houses)

| | Low | Medium | High |
|---|---|---|---|
| Trim boxes | 52 → 588 | 52 → 588 | 52 → 588 |
| Vertices | +17,052 | +34,102 | +34,102 |
| Geometry memory | +1.1 MiB | +1.1 MiB | +1.1 MiB |
| Textures | +1, +0.25 MiB | same | same |
| Materials | 0 | 0 | 0 |

- **Together = the sum of the two apart** in every row above, one player or two (vertices 1 % under the sum: faces shared where bands meet).
- **A view, one player, Low:** 0 or 1 more draw, 4.9 to 7.8 k more triangles outside, up to 11.6 k inside.
- **Two players:** Low +13.6 k triangles over both views and no draw. High +39 to 45 k triangles; its draws moved both ways between loads (205 to 219), so no draw cost can be read from them.
- Program counts and build times vary more between two loads of the same map than between versions: no conclusion. Medium's two-player texture memory is 161 or 177 MiB whatever the version (one 16 MiB target present or not).

### Readability (screenshots, luminance; 1 = as bright as the wall)

| High | damp foot 6 / 18 m | same place, plain | salt 6 / 18 m | frieze 6 / 18 m | frieze pattern contrast 6 / 18 m |
|---|---|---|---|---|---|
| Ochre plaster | 0.57 / 0.67 | 0.81 / 0.94 | 1.02 / 1.03 | 0.72 / 0.73 | 0.52 / 0.48 |
| Sandstone | 0.63 / 0.74 | 0.86 / 1.01 | 1.09 / 1.06 | 0.73 / 0.73 | 0.52 / 0.48 |
| Jade Empire | 0.58 / 0.68 | 0.79 / 0.93 | none: damp only | 0.71 / 0.72 | 0.51 / 0.47 |
| Sunken Dynasty, ivory tile | 0.62 / 0.74 | 0.78 / 0.93 | 1.03 / 1.01 | 0.60 / 0.59 | 0.53 / 0.42 |
| Sunken Dynasty with cornice, ivory plaster | 0.58 / 0.70 | not measured | 1.04 / 1.00 | 0.62 / 0.63 | 0.50 / 0.35 |

- **Alone or together the readings are the same** (within 0.01): no band drowns another.
- **Lapis is not weaker than jade in greyscale:** its band is darker against its wall. Its pattern fades sooner: 0.42 at 18 m, 0.35 on ivory plaster, against jade's 0.47 to 0.48.
- **Salt is the weak one:** 1 to 4 % off the wall except on sandstone, 4 px high at 6 m and 1 px at 18 m (1280×720).

### Busy, or one design?

- **Sunken Dynasty and any house with its cornice:** one design. The cornice covers the floor slab's edge and sits on the frieze.
- **Plaster and sandstone without a cornice, and Jade Empire without its:** the slab's pale edge (3.5 to 4.0 m, the floor's material) sits directly on the frieze and reads as a further, brighter stripe. The frieze isn't what makes the wall busy; the bare slab edge above it is.
- **From inside,** the frieze runs round the room and stops at the arch, as made. No weathering inside, as made.

### Repetition

- **Frieze:** one motif every 0.5 m, whole motifs to every bay. About 34 in view at 6 m, the whole house's 24 to 32 at 18 m.
- **Salt:** pieces 0.3 to 1.3 m, gaps 0.55 to 2 m, laid out from the building's own corner. **So every copy of the same house has the same salt line:** a row of them repeats it. Hard to see at its present strength.

### In motion (18 m, 24 steps of 4 cm sideways, Low and High)

- **Frieze and damp foot hold still:** each band's mean brightness moves at most 2.3 % between steps, the pattern's contrast by 1 to 2 levels of 255.
- **Salt winks on High:** at one pixel high, pieces of the line come and go from step to step (`strafe-crop.jpg`, plaster).
- **Not from the bands:** on High a dark hairline flashes between the window and the door on the tile house, plain too (`hairline.jpg`). It looks like the join of two wall pieces (not traced).
- This is a stepped camera and means over regions. It is not a video, and not a person's eye.

### The terrace (frieze foot 6.20 m up)

Whole motifs, no cut edge, read from the ground at 6 and 18 m on Low and High. The terrace's edge hides the damp foot from below.

### Defect: the frieze lets a line of sun through the wall

- **Seen:** inside both of lane A's houses, on High and Medium, a thin line of sun crosses the side wall and the floor with the frieze on. Not on the plain or the weathered house, and nothing on Low, which has no sun shadows (`light-streaks.jpg`).
- **Cause (traced, `tools/proto/asb5-g2-leak.test.ts`):** the wall's outer face is cut away behind a trim box. The shadow map then draws each sunlit face pulled inwards by up to 1.4 cm (`normalBias` 0.014, atmosphere.ts), which opens a slit along the frieze's top edge. Without the pull, frieze and plain house let in exactly the same sun.
- **Not only the frieze:** in the same trace the cornice opens one too, and a plain house has a small one at its door's lintel. Shipped styles have cornices; not looked at in the game.
- **Tried, doesn't help:** sinking the box 3 cm into the wall in place of 1 cm (the part inside the wall is cut away too).
- **Not fixed here.** The trim is lane A's and the shadow is perf's. One option, not tried: leave the wall's face whole behind trim for the shadow map only.

### Pictures

`proto/as-b5-wear-g2` 892dbab7c, docs/ancient-suns/as-b5-wear-g2/: `high-near`, `high-far`, `low-near`, `low-far` (four houses, plain / weathering / frieze / both), `high-far-crop` (18 m at 2×), `cornice-inside`, `two-views`, `terrace-below`, `strafe-crop`, `hairline`, `light-streaks`. They measure; they aren't a choice of style.

### Missing (hardware)

GPU time and memory; tile and band support on real GPUs; two views on High; a phone; Safari. Also not measured: a street of such houses, night, and other weather.

### For Cradle Pass 5

Lane A's CRADLE-5 entry (`wip/notes-lead`, docs/QUEUE.md) says what can be used now. What this adds:
- **Settled:** the frieze lays whole motifs at 6.20 m; weathering and frieze can be worn together at the sum of their costs; a cornice over a frieze is what ties them.
- **Open:** the frieze's landing, now also the sun line above; the owner's G3 picture choice; how far paint reaches on terraces and stairs; River Silt's contrast (not measured here); all hardware evidence.
