# CQ01-BASELINE: how Balam Nightclaw reaches the screen (perf session, 2026-12-21)

Lane B's part of the CQ01 Balam Nightclaw parallel study (lead 19:42 UTC; owner's direction; MASTER 512248e3e8 CQ01).
Tools and captures only, on `proto/cq01-baseline` (never merges); no product edit; the shared animator is lane A's.
**Software rendering** (Chromium headless, SwiftShader): no GPU-format, GPU-memory or frame-time claim for hardware.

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
| rigs | **Balam Nightclaw** `core.aztecjaguar` (you, and bot 1); **Ser Brannock** `core.brannock` (bot 2); **Linktifa** `core.ranger` (bot 3). Bots dressed with `__match.swapLook(bot, look)` and held still (no move, no fire) |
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

## Results
(filled in below as each part runs)
