# ART01 on integrated main: matched views for Red Clay, River Silt and Rippled Sand (lane B, 21 Dec)

GPT asked: "B repeats the matched views and reports missing hardware evidence". The lead's ask, 04:23 UTC: the 6 m
readability views, solo, at Low, Medium and High, software rendering and labelled so.

**Method.** Lane B's readability harness, the same one as ART01-6m (`tools/perf/readability-shots.mjs`, plus a High
config at 1280×720).
- **Build:** main e29992f50 plus only the throwaway study map `art01_study`, on `proto/art01-integrated-b` 47db57604 (never
  merges; the generator from `proto/art01-study`, with its tint controls, which aren't on main, swapped for existing
  grounds; only the measured courtyards matter).
- **Grounds as on main:** Red Clay at scale 6, River Silt at scale 4 with shine 0.12, Rippled Sand at scale 3, base
  #b98f56.
- **Stops:** the Jade samples path (jp: `near` stands on clay, `silt` on the bank's silt) and the Sunken samples path
  (sp: `near` on sand, `silt` on the silt strip), at the same coordinates as before.
- **Rendering:** desktop 1280×720, solo; Low, Medium and High; ?test=1 (fixed light); **software rendering (SwiftShader),
  no GPU**.

Files:
- `grounds-low-medium-high.jpg`: rows clay, silt (jp), sand, silt (sp); columns Low, Medium, High; ground patch boxed;
- the harness's sheets, with greyscale;
- `readout.md`.

## Ground patch (lower left, 5–40 % across, 62–90 % down), greyscale mean / sd

| ground (stop) | Low | Medium | High | earlier |
|---|---|---|---|---|
| Red Clay (jp near) | 0.289 / 0.038 | 0.225 / 0.029 | 0.250 / 0.032 | 6 m run, 20 Dec: Low 0.289 / 0.038, Medium 0.224 / 0.029 |
| River Silt (jp silt) | 0.213 / **0.014** | 0.187 / **0.012** | 0.180 / **0.011** | not measured before |
| Rippled Sand (sp near) | 0.428 / 0.041 | 0.428 / 0.041 | 0.471 / 0.045 | round 3: Medium 0.428 / 0.041 |
| River Silt (sp silt) | 0.212 / 0.035 | 0.222 / 0.039 | 0.249 / 0.049 | patch takes in the sand edge on Medium/High (see picture) |

Targets, as in ART01-6m: sd ≥ 0.02 (under that, one flat tone), mean ≥ 0.190.

## What the pictures show

- **Red Clay** is unchanged from the 6 m measurement: same numbers on Low and Medium. Cracks read at every level, a
  little sharper on High.
- **Rippled Sand** reads clearly at every level; its numbers match round three.
- **River Silt is flat.** On the Jade bank it reads as one plain brown at all three levels (sd 0.011–0.014, below 0.02),
  only a faint speckle at 2–3 m. The Sunken numbers are higher only because the patch takes in the sand border (on Low
  the patch is silt alone but the edge is near; the silt itself looks the same). This matches the earlier view of silt as
  the weakest sample. In this software build no shine shows at these angles.
- **Low** draws the ground-to-ground borders (clay/silt, sand/silt) as hard stair steps along the terrain cells; Medium
  and High blend them. That comes from the study map's cell-by-cell grounds plus Low's unblended terrain, so it isn't
  ART01's; it is worth a look on a real map that mixes these grounds.

## Missing hardware evidence (not doable here: software rendering only)

- Silt's shine (0.12) on a GPU, at grazing angles 8–15 m, and in motion (shimmer).
- Any level on a real phone or tablet (mip and filter differences, shimmer of clay cracks and sand ripples in motion).
- Frame cost of the three grounds on hardware (paint time was measured in Node on 20 Dec; it is the same work at either
  clay scale).

Needs lane A or the owner with a GPU device.
