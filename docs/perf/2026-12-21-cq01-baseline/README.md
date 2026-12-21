# CQ01-BASELINE: how Balam Nightclaw reaches the screen (perf session, 2026-12-21)

Lane B's part of the CQ01 Balam Nightclaw parallel study (lead 19:42 UTC; owner's direction; MASTER 512248e3e8 CQ01).
Tools and captures only, on `proto/cq01-baseline` (never merges); no product edit; the shared animator is lane A's.
**Software rendering** (Chromium headless, SwiftShader): no GPU-format, GPU-memory or frame-time claim for hardware.

> **Correction (2026-12-21 22:00 UTC).** The third rig in this file was called "Linktifa, a part-built Quaternius look"
> (`core.ranger`). That is wrong: `core.ranger` was retired on 2026-11-24 and `RETIRED_LOOKS` (looks.ts:408) resolves it
> to **`core.abe`, Honest Abe, a large Meshy body** in Balam's map format. Anything captured as `core.ranger` shows Abe.
> The old modular looks are in that retired list, so this baseline has **no non-Meshy contrast**. The third rig is now
> `core.abe` by name. Settings, Balam's rows and Ser Brannock's rows are unaffected.
>
> **Also withdrawn until measured:** "the cap is drawn only where it can't be seen". A swap is refused while a body is
> already drawn within 6.5 m of the camera (`swapShows`), so a near body, or a seat's own body in split screen, can stay
> at 1024. The `hold` and `crowdstaged` parts of the tool measure how often, and whether it shows.

## Capture settings (reuse these for lane A's before/after)

| setting | value |
|---|---|
| baseline revision | main **f96af5d8ad** (`pnpm build`, `vite preview`) |
| browser | Chromium 1243 (`/opt/pw-browsers/chromium-1243`), headless, `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` |
| renderer | WebGL2 (default; `?renderer=` not set) |
| viewport / device scale | 1280×720, deviceScaleFactor 1 (render 1280×720 at the default render scale: Auto = min(dpr, 1.25) = 1) |
| quality | Medium for pictures and solo/split pacing (`localStorage tiletrigger.graphics`); Low/Medium/High for the inventory; High for the crowd |
| sim | on the page thread (`localStorage tiletrigger.sim = main`), so the page reaches `window.__match` |
| first person | `localStorage tiletrigger.firstPerson` = `body` (Full body) unless named (`arms`) |
| URL | `/?test=1&seed=1&god=1&name=Tester&offline=<map>&gamemode=core.tdm&bots=<n>&look=core.aztecjaguar` (+ `&seats=2` for split) |
| maps | `arena` (solo, split, pictures); `st_johns` (St. Jasper's) High with 31 bots for the crowd |
| time of day | the map's own (`test=1` and `seed=1`: the same every load) |
| rigs | **Balam Nightclaw** `core.aztecjaguar` (you, and bot 1); **Ser Brannock** `core.brannock` (bot 2); **Honest Abe** `core.abe` (bot 3; asked for as `core.ranger` before the correction above). Bots dressed with `__match.swapLook(bot, look)` and held still (no move, no fire) |
| pictures | the game paused (render loop stopped, `performance.now`/`Date.now` held, HUD hidden), one body enabled, put `d` m in front of the camera and facing it; d = **0.7** (chest at eye height: what your own forearms fill), **3**, **10**, **30** m; FOV the game's default; each frame drawn 3 times before the picture; crops are the body's projected box |
| variants per picture | `game` (the game's own choice: 2048 inside 12 m, 1024 beyond, as characterTextures.ts does for others' bodies), `capped1024`, `sharp2048`, `aniso16` (anisotropy 16 on the rig's colour and normal maps; the game leaves Babylon's 4), `fullmesh` (the low-detail level taken off) |
| pacing | 20 s window after the bodies are built, turning a quarter turn a second; frame times from requestAnimationFrame; p50/p95/p99/max and frames over 100 ms |
| split seat orders | seat 1 Balam / seat 2 Brannock, and seat 1 Brannock / seat 2 Balam |
| tool | `tools/perf/cq01-baseline.mjs <inventory|pictures|firstperson|pacing> [out]` on this branch; CHROMIUM=…/chrome-linux64/chrome |

The weapons session's CQ01-RECOIL uses matching settings (f96af5d8ad, 1280×720, Medium, sim on the page thread, arena,
Balam then Ser Brannock as its control).

## What the code does to a character's maps (read at f96af5d8ad)
- **Files**: Balam's GLB (`characters/meshy_aztecjaguar.glb`, 2.49 MB) holds the full mesh (12,097 triangles) and its
  low-detail copy (3,021) in one file; colour 2048² KTX2 BasisLZ/ETC1S (12 mip levels, 868 kB; encoded at about 33 dB
  against lossless, tools/content/ktx2.mjs), normal 1024² KTX2 UASTC+Zstd (11 levels, 918 kB); roughness 0.6, metallic 0.1,
  no roughness map. 225 of 234 Meshy bodies are built like this; Ser Brannock is one of 3 with a 1024 colour map
  (not rebaked).
- **Transcode target**: no decoder options set; Babylon's defaults: colour ETC2 → ETC1 → BC7 → BC1/3 → …; normal ASTC →
  BC7 → ETC2 → …. Mip levels come from the file (made offline).
- **Sampling / anisotropy / mip bias**: nothing set for characters: glTF default trilinear, Babylon's anisotropy 4, no
  lodGenerationScale/offset. (Level textures get 8, props 4.)
- **The in-match cap** (characterTextures.ts): in a match, any character map over 1024 loses its top mip level before
  the transcoder: Balam's 2048 colour map arrives at 1024 (the normal map is already 1024). Only the colour map is
  sharpened back to 2048, and only for your own body always and others' nearer than max(12 m, sameMips + 4), back past
  20 m, at most 8 looks at once; distances divided by zoom. Menus, Character Select and `?mode=characters` are uncapped.
- **Device cap** (deviceBudget.ts): iPad/iPhone/≤4 GB devices cap every texture at 1024, 512 past the GPU budget. Desktop:
  none.
- **Graphics quality**: changes nothing on characters' meshes, maps or LOD; only anti-aliasing (High: 4× MSAA or FXAA;
  split High: FXAA), reflections (sky cube 0/32/64) and the colour grade.
- **LOD**: the low-detail mesh from 18 m × zoom (× 0.7 with more than 24 posed bodies), same materials and maps; per
  camera; no quality or split difference.
- **First person**: "Full body" draws your own Balam (always the 2048 colour map); "Arms only" draws the Quaternius
  ranger arms (`ranger.jpg` 1024, dyed), not Balam's.

## Results (software rendering; first pass 2026-12-21 20:00–21:00 UTC)
Data beside this file: `inventory.json`, `pictures.json`, `firstperson.json`, `pacing.json`; the pictures (crops of the
body's box) `<rig>-<d>m-<variant>.png`, `firstperson-<mode>-hip.png`.

### (1)(2) What the GPU holds, per quality (arena, 3 bots, 1280×720)
| body | colour map | normal map | anisotropy | sampling | triangles (full + low-detail) | geometry (CPU arrays) |
|---|---|---|---|---|---|---|
| your Balam | **2048²** (the sharp copy) | 1024² | 4 | trilinear | 12,097 + 3,021 | 1.43 MB |
| another player's Balam | **1024²** (capped in the match) | 1024² | 4 | trilinear | 12,097 + 3,021 | 1.43 MB |
| Ser Brannock | 1024² | 512² | 4 | trilinear | 10,997 + 3,294 | 1.27 MB |
- **Identical on Low, Medium and High** (graphics quality touches no character map, mesh or LOD). GPU textures in all:
  Low 252 (135.5 MB), Medium 262 (200.4 MB), High 284 (405.5 MB): the difference is post-processing and reflections.
- The transcoder picked **ETC2 RGB (0x9274) for colour and ASTC 4×4 (0x93B0) for normals** here: the formats a phone
  GPU gets; a desktop without ETC2/ASTC gets BC7 (Babylon's order). Mip levels: all present (from the file).
- Estimated GPU bytes (ETC2 4 bpp, ASTC 4×4 8 bpp, +⅓ for mips): Balam capped ≈ 0.7 MB colour + 1.3 MB normal; the
  sharp 2048 colour copy +2.7 MB per sharp look.
- Linktifa (part-built) didn't get a body in this run (the third bot's look swap didn't build in time): **missing**; next run.

### (3) Load time
- Fetch (local preview, so not network): Balam's GLB 2.43 MB in 16 ms; again for the sharp copy (a second request).
- **Missing**: transcode, upload and first-draw times separately (needs a hook on the KTX2 decoder and the first frame
  the body is in the active list); next pass.

### (4) Frame pacing (SwiftShader: 0.5–1.7 s frames, so tails can't be judged; relative only)
| case | frames in 20 s | p50 | p95 | max (ms) |
|---|---|---|---|---|
| solo | 40 | 500 | 567 | 567 |
| split, Balam seat 1 | 33 | 583 | 850 | 850 |
| split, Balam seat 2 | 35 | 567 | 700 | 717 |
| St. Jasper's High, 31 bots (⅓ each rig) | 13 | 1600 | 1750 | 1750 |
Split costs about +15 % per frame here; the seat order changes little (one run each). Hardware needed for real tails.

### (5)(6) Matched pictures: does our handling add to the gap? (pixels changed by more than 2 levels, inside the body's box)
| rig, distance (body height) | frame-to-frame floor | 1024 cap vs the game's choice | 2048 vs the game's | anisotropy 16 | full mesh (no low-detail) |
|---|---|---|---|---|---|
| Balam 0.7 m (1660 px) | 2,073 | **277,970 (30 %)** | 2,496 (= floor) | 1,834 (= floor) | 2,116 (= floor) |
| Balam 3 m (581 px) | 0 | **5,830 (2.8 %)** | 0 | 289 (0.14 %) | 0 |
| Balam 10 m (110 px) | 0 | 0 | 0 | 0 | 0 |
| Balam 30 m (33 px, low-detail mesh) | 0 | 0 | 0 | 0 | 0 |
| Brannock 0.7 / 3 / 10 / 30 m | ~2,000 / 0 / 0 / 0 | = floor / 0 / 0 / 0 | = floor / 0 / 0 / 0 | 4,777 / 71 / 0 / 0 | = floor / 0 / 0 / 0 |
- **The in-match 1024 cap is the only switch of ours that changes Balam's picture, and only near: 30 % of the body at
  0.7 m, 2.8 % at 3 m, nothing from 10 m.** The game already gives others' bodies their 2048 map inside 12 m (and your
  own always), so in normal play the cap is drawn only where it can't be seen; it shows when sharpening is refused (more
  than 8 sharp looks at once, a swap held while the body is on screen nearer than ~6.5 m, a device cap) or during the
  re-fetch after a body comes near.
- **Anisotropy 16, LOD switching, graphics quality: no visible difference** at any distance here (anisotropy 0.14 % at 3 m).
- **Looked at (0.7 m, `balam-0.7m-game.png` vs `-capped1024.png`)**: the belt glyph and the bracer pattern lose their
  detail at 1024. **But even the 2048 map shows square, blocky texels on the bracers** at this distance: the texel
  density on the forearms in the file itself (its rebaked 2048 colour layout) and ETC1S's ~33 dB, not our runtime.
- **First person**: "Full body" (the default) draws your own Balam's forearms with the 2048 map; **"Arms only" draws the
  generic Quaternius ranger arms (1024 JPEG skin), not Balam's** (`firstperson-body-hip.png` vs `-arms-hip.png`).

## Scoped recommendation (evidence first; no implementation; for the lead, then GPT and the owner)
1. **Runtime handling is not where Balam's gap is.** Quality, anisotropy, sampling, LOD distance and the transcode
   target change nothing visible from 3 m out; the 1024 cap is invisible where it applies. No runtime change recommended
   from this evidence. Optional, small: let the sharpening keep more than 8 looks or fetch earlier, only if a crowded
   close fight shows capped bodies (not shown here).
2. **The close-range gap is in the asset**: at forearm distance the 2048 colour map itself is blocky on the bracers.
   Alternatives for lane A (the asset pipeline owner), each with its cost to measure on the same captures:
   (a) **UASTC colour for hero characters** instead of ETC1S (the pipeline's own note: 42–52 dB against 33 dB; about 2×
   the file and the same GPU format class); (b) **more texel area for forearms and hands** in the rebake layout (no
   runtime cost); (c) a **detail normal/micro map** on skin and cloth (one more texture, small); (d) a 4096 source only
   where (a)/(b) aren't enough (memory ×4 for that map).
3. **"Arms only" first person shows generic arms for whole-body looks** (`whole.arms = ranger_arms`): a design question
   (Balam's own forearms in Arms only, or keep the generic arms) for lane A and the owner.
4. Next measurements on request: Linktifa's row; load phases (transcode/upload/first draw); a with/without picture of
   (a) on Balam's colour map (re-encoded locally on this proto); the same captures on lane A's prototypes.
