# KTX2 probe fixture (test only)

`ktx2-probe.glb` is a 0.4 m box with three KTX2 maps: colour 2048 px ETC1S, normal 2048 px UASTC, metal-roughness 1024 px ETC1S, each with a full mip chain. `make.mjs` makes it with `tools/content/ktx2.mjs`.

- **Provenance:** ours, in-house. Its pictures are drawn in code by `make.mjs`; no Meshy, pack or downloaded art. Made 2026-12-20 by lane B (the weapons session).
- **Use:** only the KTX2 probe (docs/verify/2026-12-20-ktx2-fixture/ on `wip/notes-b`) loads it. The probe serves it in place of gun models, so the loader's non-character KTX2 path runs in a match.
- **Not content:** it is never in content/ or packages/client/public/, never shipped, and has no lock or provenance entry. It is not one of lane A's KTX-P1 pilot assets.
