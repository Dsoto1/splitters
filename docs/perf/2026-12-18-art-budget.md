# ART-B1: the per-surface budget for MapMaker art collections (proposal)

2026-12-18, lane B's perf session. This is a proposal for the lead (HANDOFF, "Lane B: MapMaker art collections ART01-ART03"). It is lane B's budget for each new surface in ART01 (terrain), ART02 (finishes) and ART03 (weathering). Lane A's catalog is the only source of materials, and lane A's inventory (`wip/art-a-inventory`, docs/design/art/2026-12-18-art-inventory.md) describes how they are made.

Measured on the client built from 1f5406b8e (main abb5e0858 with the warm-up fix); paint times on main 7b449a1c4. This container renders in software (SwiftShader), so the counts and byte sizes carry over to real hardware, but the times don't. Probes: [samplers.mjs](2026-12-18-art-budget/samplers.mjs) (programs, texture units, level arrays, blend borders) and [paint-times.test.ts](2026-12-18-art-budget/paint-times.test.ts) (pattern paint time).

## 1. What a surface costs today (from the code, then measured)

- **The merged level** (levelMerge.ts, WebGL2, on by default) draws every opaque surface that doesn't glow from shared **array textures**. There is one group per texture side: 128 px and 256 px patterns, and 512 px scans (colour + normal). Each group is one material, a few programs and one draw per 128 m chunk. A new surface becomes **one more layer** in its group's array. The per-style textures nothing else uses are freed after the merge (`dropUnused`).
- **Exceptions:**
  - **Grounds with soft borders.** The soft borders between terrain grounds (`buildTerrainBlend`) are alpha-blended meshes, one per ground, and are not merged. Their material is a clone of the ground's, so the ground's own 2D texture stays uploaded beside its array layer (from the code; not measured on its own).
  - **Glowing surfaces and lone sides.** A glowing (`emissive`) surface stays its own mesh and material. So does a surface alone at its texture side on a map.
- **Bytes per surface, per map that uses it** (RGBA8 with mips, ×4/3):

| Kind | GPU memory | Download |
|---|---|---|
| Pattern, 128 px | 85 KiB | 0 (painted at load) |
| Pattern, 256 px (`FINE_PATTERNS`) | 341 KiB | 0 |
| Scan, 512 px colour + normal | 2.67 MiB | ≤ 2 × 160 kB JPEG |
| …and a ground with soft borders | the same again (its own 2D copy) | — |

Lane A's figures (inventory section 8) agree.

- **The two reference maps** (High, at the gate):

| | Jade Empire (`step_temple`) | Sunken Dynasty (`sunken_kingdom`) |
|---|---|---|
| Level arrays | 128 px × 3, 256 px × 4, 512 px × 8 (+ 8 normals) | 128 px × 4, 256 px × 2, 512 px × 19 (+ 19 normals) |
| Level array memory | **22.9 MiB** | **51.7 MiB** |
| of which scans | 21.3 MiB (93 %) | 50.7 MiB (98 %) |
| Merged level meshes | 85 | 68 |
| Blend borders (unmerged draws) | 4 (stone, grass, moss, dirt) | 5 (sand, stone, gravel, mud, moss) |
| Texture units, level programs | 3–6 | 3–6 |
| Texture units, busiest program | 10 (PBR props) | 10 |
| **On Low:** level arrays | the same, 22.9 MiB | the same, 51.7 MiB |
| **On Low:** blend borders; units (level / busiest) | none; 3–4 / 8 | none; 3–4 / 8 |

  Memory is almost all in scans; patterns are a rounding error. Low keeps every array, so a phone pays the same level memory as High. The level programs' six units are the two arrays, the cloud shadow, the shadow map and the clustered lights' two textures. The busiest program is a PBR prop with 10. iOS and the WebGL2 minimum allow 16 (SwiftShader reports 32).
- **Load time to paint a pattern** (CPU, this container, each of 94 painted once more under a fresh id):
  - 128 px: median 1.5 ms, max 4.7 ms.
  - 256 px: median 9.4 ms, max 30 ms, except `core.graffiti_brick` at **192 ms**: an existing outlier, noted for lane A and not blocking.

## 2. The budget (proposed)

Each rule names what is measured and where. "The baseline" is the ART-B baseline helper's run (`wip/art-b-baseline`, tools/perf): the same camera path on both maps, one and two views, Medium and High.

| # | Rule | Measured by |
|---|---|---|
| **B1 Texture bytes** | A new surface is a procedural pattern at **128 px**. **256 px** (`FINE_PATTERNS`) only where 128 px visibly repeats at eye height. A **512 px scan** only where no pattern reaches the look, with the lead's yes per surface (it is also a download decision). Costs as in the table: 85 KiB, 341 KiB or 2.67 MiB per map that uses it, twice for a ground with soft borders. | the level arrays' layers × side (samplers.mjs), the baseline's texture bytes by material |
| **B2 Per map** | ART surfaces change no shipped map until that map's own rework (lane A's rule: ids, bases and themes untouched). A map that adopts them keeps its level texture memory **within its baseline + 2 MiB** (that is, patterns only), unless it drops scans to make room. New maps aim at **≤ 24 MiB** (Jade Empire's level). Sunken Dynasty's 51.7 MiB is the outlier: swapping scans for patterns in its rework is the biggest memory win there is (each scan swapped frees 2.3–2.6 MiB). | baseline before/after on the map |
| **B3 At most one new sampler set** | ART01 and ART02 add **no** sampler: a surface is a layer in the existing colour (and normal) arrays. ART03's overlay may add **one** shared texture, for the whole overlay (as kit wear does: one 384 px webp). That takes the level programs from 6 to 7 of 16. Nothing else adds a texture unit to level programs: no roughness, AO, height or detail maps per surface. | samplers.mjs: max units of programs with `levelColors` ≤ 7 |
| **B4 Shader variants** | A new surface must land in an **existing** program: side 128, 256 or 512; not glowing; no new material feature (extra maps, parallax, alpha). Then it adds no program at all. Anything that does add one (a new side, a new define, ART03's overlay) joins the loading gate's warm-up and gets a case in the `warmvariants` e2e flow that fails without it. ART03's overlay is **one define for all level programs at a quality** (on Medium and High, off on Low, like kit wear). Per-surface on/off and strength ride in vertex data (as `levelB` does), never in defines, so the program count per quality doesn't double. | `warmvariants` (no program after the gate); the program count at the gate, before/after |
| **B5 Draw calls** | Wear adds **no** draw calls: it is baked into the layer or carried in vertex data, and static. No new texture side: it would make a new merged group, one more draw per 128 m chunk in view. A new ground on a map that borders another adds its blend-border draw (and again in a reflecting water's pass): a map adopting ART grounds swaps grounds, or adds at most **one** over its baseline (Medium and High; Low draws no soft borders). | draws per view (one and two views) on the baseline path |
| **B6 Load CPU** | A new painter takes **≤ 5 ms at 128 px, ≤ 30 ms at 256 px** with paint-times.test.ts on this container (today's maximum apart from the graffiti outlier). | paint-times.test.ts |
| **B7 Frame time** | On the baseline path, the frame-time p95 and p99 stay within the baseline's own run-to-run spread, in one and two views, Medium and High. Real-hardware cost (Safari, the owner's Mac) is checked in the owner's next integrated recording (QUEUE, "Hardware recordings"). | the baseline script, before/after |

**What this means for ART01-a** (red clay, river silt, rippled sand as three new 256 px patterns): about 1 MiB per map that uses all three, twice for grounds with soft borders: about 2 MiB. That fits B2. They add no program, no sampler and no merged group, but up to 3 blend-border draws on a map that adds them rather than swaps.

## 3. What the baseline must record, so the budget can be checked

The baseline is `tools/perf/art-baseline.mjs` and docs/perf/2026-12-18-art-baseline.md (`wip/art-b-baseline`), reviewed against this list on 2026-12-18:

| Need | In the baseline tool | Status |
|---|---|---|
| 1. Level array memory by side; 2D textures alive after the merge | every texture's bytes from size, format and mips, put down to materials; top 25 | yes. Blend borders' 2D copies appear in the per-material sums, but aren't named as such: samplers.mjs names them |
| 2. Programs at the gate, built on the path; level programs' texture units | gate, after warm-up, built on the path (0 in 17 of 18 repeats) | yes, except units: samplers.mjs |
| 3. Draws per view, merged / blend / other, reflection pass apart | draws per stop (engine counter), active meshes and materials per view | yes, as totals; the split is samplers.mjs's mesh lists |
| 4. Frame-time p50/p95/p99 with spread, ≥ 3 runs, Medium and High, 1 and 2 views | 3 repeats, per-repeat and pooled tails | yes, except High with two views (software rendering can't finish it: GPU only) |
| 5. Paint time of a new pattern | — | paint-times.test.ts |
| 6. Low | — | next run to add (`--quality low --views 1`) |

Fit for its job: a batch runs `--diff` on the same path, and the probes here cover the rest.

1. Level array memory by side: layers × side² × 4 × 4/3, colour and normal. Also the 2D textures still alive after the merge (blend borders, glowing surfaces, lone sides), each named with its material.
2. Programs at the gate, and programs built after it on the path (must be 0). Texture units of the level programs.
3. Draws per view: merged meshes, blend borders and the rest, one and two views, with the reflection pass counted apart.
4. Frame time p50/p95/p99 with run-to-run spread (at least 3 runs), Medium and High, one and two views, fixed seed, light and camera path.
5. Pattern paint time for any new pattern (B6).
6. Low as well as Medium and High. Measured here: Low keeps the same arrays, normals included, so phones pay the full level memory. It draws no blend borders, so B5's border draws are a Medium and High cost.

## 4. For lane A (via the notes)

- **`core.graffiti_brick` paints in 192 ms at load** (256 px; next slowest 30 ms). It is paid inside the loading gate on maps that use it. It's a candidate for a cheaper painter, but not urgent.
- ART01-a as proposed (three 256 px patterns, no new tint code) fits the budget. Lane B measures the samples on the baseline path before they land.
