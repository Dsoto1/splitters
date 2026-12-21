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
