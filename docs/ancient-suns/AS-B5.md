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
- High with two views can't finish in software here (ART-B1 §3): a GPU-only measurement.


## Matched run on lane A's fixture (started 2026-12-20 23:25 UTC; in progress)
**Fixture.** `proto/as-span` cb044e729 (fixture revision b87251eef, read-only), map `art01_study`, span courtyards jc (jungle, style's own trim), dc (desert), jw (jungle, Worn Paving trim override), dw (desert, worn); lane A's host settings (`?test=1&seed=1&god=1&offline=art01_study&gamemode=core.tdm&bots=1&seats=N`), 960 × 540, clear, no day cycle; lane A's stops (`docs/design/art/art01a-paths/path-art01_study-<c>.json`, here as `AS-B5-paths/path-<c>-ab.json`; `-ba` = the same stops turned 180°, so in two seats the second seat faces the stop: both seat orders on the same stops).
**One command to repeat it** (before/after each ART02/ART03 finish): `docs/ancient-suns/run-as-b5.sh <fixture checkout, built> <out dir> "low high" "jc dc jw dw" "1v 2v-ab 2v-ba"`, then `node tools/perf/art-baseline.mjs --diff <before>.json <after>.json` per courtyard and config.

### Software observations (SwiftShader here; bytes, counts and programs carry over, times compare runs on this machine only)
**Paint time (MapMaker / load paint, ART-B1 B6, headless on ec552a5d1, `AS-B5-paint-art01.txt`):** Red Clay 2.3 ms, River Silt 2.4 ms, Rippled Sand 1.8 ms, all at 128 px: within B6's ≤ 5 ms (128 px median of 70: 1.55 ms, max 4.89 ms; 256 px: median 9.34 ms, graffiti brick's 186 ms outlier unchanged). Run beside a browser run (some contention possible).

**High, solo, first pass (2 repeats each, identical draws between repeats):**
| Courtyard | Textures (whole map) | Level arrays | Draws per frame median / max over the path | Programs built after the gate (between stops; none during a stop) |
|---|---|---|---|---|
| jc | 279.1 MB | 15.9 MB | 157 / 167 | 3 |
| dc | 279.1 MB | 15.9 MB | 156 / 160 | 2 |
| jw (worn trim) | 279.1 MB | 15.9 MB | 168 / 206 | 3 |
| dw (worn trim) | 279.1 MB | 15.9 MB | 161 / 180 | 3 |
Texture memory is the whole map's (all eight courtyards load together), so it doesn't separate the courtyards; draws per stop do. **The Worn Paving trim override costs draws**: jw vs jc +12 at the span, +13 at the silt stop, +16 far; dw vs dc +6 span, +22 near, +20 far (the override's material is drawn outside the merged level groups; to confirm in the mesh lists). **2–3 programs are built after the gate on every courtyard's path** (ART-B1 B4 wants 0): not named by the tool yet; to name with the shader-names recorder in the next pass.

### Hardware conclusions
None yet: **missing** GPU results for every row (frame time on a real GPU, High with two seats). Real-hardware cost comes from the owner's recording on the same fixture.

### Early constraints for ART02 and ART03 (engineering, ours)
- **ART02 finishes (jade, lapis) and a 128 px frieze per style:** as patterns at 128 px they cost 85 KiB each per map and no draw, program or sampler (B1, B3, B4). A finish that needs a gloss/metal response beyond `shine` (a new define) or 256 px makes new programs or a new merged group: avoid. A per-part paint override (like the diamonds' Lapis Paint, and the worn trim above) can break merging: measured above at +6 to +22 draws per stop for one trim role; keep finishes on roles, not per-part overrides, where possible.
- **ART03 static damp/salt bands at 0.6 m and procedural chips:** a band baked into the layer (or vertex colour) adds nothing; an overlay texture adds one shared sampler to level programs (6 → 7 of 16, B3) and its own warm-up variant (B4: warmvariants case). Chips as geometry add draws unless batched/merged. Low readability: Low keeps every array, so bands cost the same memory on Low; their contrast on Low (no blend borders, smaller render scale) is to be read from this run's Low pictures.
