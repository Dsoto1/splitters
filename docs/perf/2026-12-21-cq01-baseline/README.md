# CQ01-BASELINE: how Balam Nightclaw reaches the screen (perf session, 2026-12-21)

Lane B's part of the CQ01 Balam Nightclaw parallel study (lead 19:42 UTC; owner's direction; MASTER 512248e3e8 CQ01).
Tools and captures only, on `proto/cq01-baseline` (never merges); no product edit; the shared animator is lane A's.
**Software rendering** (Chromium headless, SwiftShader): no GPU-format, GPU-memory or frame-time claim for hardware.

> **Correction (2026-12-21 21:49 UTC).** The third rig in this file was called "Linktifa, a part-built Quaternius look"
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
| St. Jasper's map file | `maps/st_johns.json` blob **380aa6d3161b**. The map is due to change (flags round the circle); a comparison on a later main puts this file back on both sides and says so |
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
- **First person, one player**: "Full body" draws your own Balam; "Arms only" draws the Quaternius ranger arms
  (`ranger.jpg` 1024, dyed), not Balam's.
- **First person, split screen**: always the arms-only pair (view.ts drops the first-person body for every seat;
  docs/SPLIT_SCREEN.md's table: "arms only"), so a split player never sees Balam's own forearms in first person.
- **A swap refused near you**: a body already drawn within 6.5 m keeps the map it has (`swapShows`). A body's first drawn
  update may swap, but only if the 2048 copy is already in; that update asks for the copy, and once it has come the body
  counts as shown, so the swap is refused for as long as it stays drawn and near.

## Results (software rendering; first pass 2026-12-21 20:00–21:00 UTC, second pass to 2026-12-22)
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
- The third rig had no body in this run (the tool waited on a field avatars don't have; fixed).

**Memory, second pass** (`memory.json`; estimated from sizes and formats, not read from a GPU):

| body | textures | geometry |
|---|---|---|
| your Balam (2048 colour) | 4.25 MB | 3.40 MB |
| another player's Balam (1024) | 2.25 MB | 3.40 MB |
| Ser Brannock | 1.25 MB | 2.99 MB |
| Honest Abe | 2.25 MB | 4.79 MB |
| arena, Medium, whole scene | 188 MB, characters 17.7 | 55.5 MB, characters 25.7 |
| St. Jasper's, High, 16 bots, whole scene | 708 MB, characters 44 (6 %) | 390 MB, characters 66.8 (17 %) |

### (3) Load time (two runs; one 9–13 s first draw is mostly the software renderer's slow frames: compare the rigs only)
| from the look swap to | Balam | Brannock | Abe |
|---|---|---|---|
| first draw, first body of the look | 10.5 / 10.9 s | 9.9 / 11.3 s | 9.7 / 12.7 s |
| first draw, second body of the look | 3.0 / 4.4 s | 2.8 / 2.9 s | 2.8 / 1.9 s |

First body: one file (2.4 / 1.1 / 2.6 MB), two KTX2 decodes (1.1–1.4 s added up), two map uploads (second run only: the
first run's reader took the size from the wrong argument). Balam's maps arrive at 1024. Second body: no fetch, decode or
upload. No rig is consistently slower.

### (4) Frame pacing (SwiftShader: 0.5–2.3 s frames, 12–40 frames a case: tails can't be judged; relative only)
| case | p50, two runs | p95 | max (ms) |
|---|---|---|---|
| solo | 500 / 517 | 567 / 683 | 567 / 717 |
| split, Balam seat 1 | 583 / 567 | 850 / 700 | 850 / 767 |
| split, Balam seat 2 | 567 / 633 | 700 / 850 | 717 / 867 |
| St. Jasper's High, 31 bots | 1600 / 1683 | 1750 / 2267 | 1750 / 2267 |

The two seat orders swap places between the runs: no difference claimed. Real tails need hardware.

### (5)(6) Matched pictures: does our handling add to the gap? (pixels changed by more than 2 levels, inside the body's box)
| rig, distance (body height) | frame-to-frame floor | 1024 cap | 2048 | anisotropy 16 | full mesh |
|---|---|---|---|---|---|
| Balam 0.7 m (1660 px) | 2,518 | **287,483 (31 %)** | 2,835 | 2,320 | 2,794 |
| Balam 3 m (581 px) | 0 | **6,187 (3 %)** | 0 | 313 | 0 |
| Abe 0.7 m (1707 px) | 2,980 | **67,708 (7 %)** | 3,981 | 4,588 | 3,224 |
| Abe 3 m (565 px) | 0 | 14 | 0 | 207 | 0 |
| Brannock 0.7 m (2280 px) | 2,357 | 2,636 | 2,584 | 1,150 | 2,771 |
| Brannock 3 m (419 px) | 0 | 0 | 0 | 96 | 0 |
| all three, 10 m and 30 m (low-detail mesh at 30) | 0 | 0 | 0 | 0 | 0 |

Second pass (2026-12-22), each against the game's own choice; the first pass gave Balam 277,970 and 5,830 for the cap.
- **The in-match 1024 cap is the only switch of ours that changes Balam's picture, and only near: 31 % of the body at
  0.7 m, 3 % at 3 m, nothing from 10 m.** It costs Balam's fine patterns four times what it costs Abe's plain cloth. The game means to give others' bodies their 2048 map inside 12 m (and your
  own always); where it refuses to, the cap shows (the hold probe below).
- **Anisotropy 16, LOD switching, graphics quality: no visible difference** at any distance here (anisotropy 0.14 % at 3 m).
- **Looked at (0.7 m, `balam-0.7m-game.png` vs `-capped1024.png`)**: the belt glyph and the bracer pattern lose their
  detail at 1024. **But even the 2048 map shows square, blocky texels on the bracers** at this distance: the texel
  density on the forearms in the file itself (its rebaked 2048 colour layout) and ETC1S's ~33 dB, not our runtime.
- **First person**: "Full body" (the default) draws your own Balam's forearms with the 2048 map; **"Arms only" draws the
  generic Quaternius ranger arms (1024 JPEG skin), not Balam's** (`firstperson-body-hip.png` vs `-arms-hip.png`).

### (7) Does a player on this screen get the 2048 map? (the hold probe, 30 loads)
Five loads a case, a different seed each, every update of characterTextures.ts logged from the page's first
(`hold.json`; arena, Medium, 1280×720, software). "Own-view hands" is what the player sees in first person.

| case | own-view hands | seat 1's body at 1024 | seat 2's body at 1024 |
|---|---|---|---|
| solo, Full body | Balam's forearms, **2048 on 5 of 5** | 0 of 5 | |
| solo, third person | (body in view) | 0 of 5 | |
| split, Balam / Balam | generic ranger arms | **5 of 5** | 1 of 5 |
| split, Balam / Abe | generic ranger arms | **5 of 5** | 1 of 5 |
| split, Abe / Balam | generic ranger arms | **5 of 5** | 1 of 5 |
| split, third person, Balam / Balam | (body in view) | **5 of 5** | 2 of 5 |

It follows the seat, not the character. Solo has no refusal: the first-person body is not "drawn" to this rule.

**Why, first cause: refused near the camera.** A body's first drawn update asks for the 2048 copy; the copy came 8–16 s
later here; by then the body counts as shown, and a shown body within 6.5 m never swaps. Both bodies were first drawn
behind the loading screen, and the copy was in 46–59 s before play. `prepare()` (seat 1's look, with the warm-up) came
after that first draw on every split load, so it did not help. Seat 1 is always near: distance is measured from seat 1's
camera. Seat 2 was refused with one seed, where the seats started 4 m apart in height on the same spot (the rule reads
0 m; at 4 m a height-aware rule would refuse too).

**Second cause, third person only.** In third person a player's slot is not passed as "own", so the body follows the rule
for other players, measured from seat 1's camera: seat 2's body was sharpened, then went back to 1024 at 22 m from seat 1
(1 of 5 loads), 3 m from its own player's camera.

**What frees a refused body.** Moving seat 2 14 m or more away: 3 of 3, and it stays 2048 when it comes back. A respawn:
4 of 4 when the other seat wears the same look, **0 of 8** when it doesn't: the copy had gone unused past its 15 s limit,
was loaded again, and refused again. These runs are slow, so the death lasted longer than 15 s; the default respawn is
2–3 s, so at full speed a respawn is expected to free it. Not measured.

**Not tested:** a respawn in solo third person; three and four seats; another player's or a bot's body (the crowd part).

**Would change on a real GPU (unknown, not estimated):** the gap between the first draw and the copy, whether `prepare()`
comes before the first draw, and whether the copy outlives a death. The refusal itself does not depend on speed: the copy
is loaded asynchronously, so a body that asks on its first draw cannot have it on that draw.

**Does it show?** Matched pairs of the paused split frame, Balam's body at 1024 and at 2048; pixels changed in the one
player's view (frame-to-frame noise in brackets). Side by side, 1024 left: `1440/pair-1440-2.5m.png`,
`1440/pair-1440-1.5m.png`, `1440/pair-tp.png` (third person, crop enlarged twice).

| body seen at | 1280×720 (a view 360 px tall) | 2560×1440 (a view 720 px tall) |
|---|---|---|
| 2.5 m, by the other player | 2,789 (82) | 35,355 (554) |
| 1.5 m, by the other player | 17,008 (104) | 91,112 (480) |
| 3.1 m, your own body in third person | 744 (0) | 14,501 (2) |

Looked at: at 1280×720 and 2.5 m the two can hardly be told apart. At 2560×1440 the belt face, the collar and the bracer
pattern are plainly blurred at 1.5 m, and softer but easy to miss at 2.5 m. Honest Abe at 1280×720 and 2.5 m: no
difference (70 against 79 of noise).

### The held swap: alternatives (nothing built)
A sharp copy of one look's colour map is about 2.8 MB on the card as ETC2, 5.6 MB as BC7 (calculated, with mips). It is
already loaded today for a refused body, and not shown.

| | what changes | fixes | costs and risks |
|---|---|---|---|
| A. Leave it | nothing | nothing | the copy is paid for and not shown for seat 1 |
| B. Swap freely until play starts | while the loading screen is up, bodies count as not drawn for this rule (a line or two in view.ts `sharpenNear`, one unit test) | seat 1 and seat 2 at the start of a match, every load here | no memory, nothing visible (behind the loading screen). Not the respawn on a slow machine, not third person past 20 m |
| C. A seat's own body may swap at any time | `own` bodies skip the refusal (characterTextures.ts) | the start and every respawn | one sharpness step can show, to the other player or in third person; the module promises swaps never show |
| D. Third person keeps "own" | the seat's slot passed for ownership, apart from which view is first person | the second cause | touches how the view is told its seats; more to test. Needs B or C as well |
| E. Prepare every seat's look | session.ts, `prewarm`'s `own` as a list | nothing by itself: seat 1's look is prepared today and it is refused on 20 of 20 | up to 2.8–5.6 MB a seat for 90 s |
| F. Count height in the distance | characterTextures.ts | nothing seen here | small |

**Recommended: B, as a low-priority fix.** It is the smallest change, costs no memory, cannot be seen happening, and puts
to use a copy that is already loaded. The benefit is modest: split screen only, on detailed characters, when the players
stand within about 2.5 m of each other on a large screen, or a player uses third person. Nothing is broken without it, so
**A (leave it) is reasonable** if split screen has better uses for the time. C would cover more, but gives up the rule that
a swap never shows. D only if third person in split screen matters.

### (8) St. Jasper's crowd: do bodies near you get their 2048 map? (staged)
High, 16 bots in 16 looks held in an arc, map blob 380aa6d3161b (`crowdstaged*.json`). 14 bodies within 12 m have a 2048 map to give.

| staging | at 2048 | at 1024 | why |
|---|---|---|---|
| standing at 7–11.5 m | 8 nearest | 6 (from 9.6 m) | the limit of 8 looks, as designed |
| put straight at 2.5–6 m | 1 | 13 | refused near the camera (69 refusals) |
| from 16 m, 0.5 m a frame | 1 | 13 | the same: about 11 frames between 12 m and 6.5 m |
| from 13 m, 0.08 m a frame (a 5 m/s run at 60 frames a second) | 4 | 10 | 8 is the most it allows; bodies at 3.4 m were left at 1024 (90 refusals) |

So a group that comes close together can leave some near bodies at 1024 while farther ones have 2048. **How often in real
play is unknown.** The staging is harsh (everyone at the same distance, so the nearest eight keep changing), and the slow
frames distort it: copies are dropped after 15 s unused, which is about nine frames here and 900 at full speed. The last
walk made 34 copies for 14 looks and 44 swaps, which may be that effect alone. It needs a count on a real GPU.

The one at 2048 in the second and third rows is another Balam, sharing the player's own copy. The picture pair can't be counted (about 44,000 of 921,600 px
change between identical frames there; the swap adds up to 2,300); by eye at 1280×720 the 2.5–6 m pair looks the same
(`crowdstaged-near-capped.png`, `-sharp.png`).

## The rest of the recommendation
- **The solo player's forearms are not limited by our runtime**: 2048 on every load. What is still soft at 2048 is in the
  map itself, and **texel area counts first** (`texels.json`, tool part `texels`; hip view, 1280×720): the forearms on
  screen draw from about 8,000 texels a side of the arm, 0.2 % of the 2048 map. Half their area on screen is stretched
  past 27–46 pixels a texel (5–7 pixels across), and over 99 % of it is magnified. No compression setting can add detail
  there. Compression still shows: its 4×4 blocks are 20–27 pixels wide at that stretch, which fits the squares seen on the
  bracers. Half the stretch needs four times the forearms' share of the map. A larger screen stretches it further.
- Quality, anisotropy, sampling and LOD distance change nothing visible from 3 m out: no change recommended.
- **Other players near you**: section (8) shows the refusal reaches them too. Option B does not help there. Nothing proposed
  until a real GPU says how often it happens; at 1280×720 it could not be seen in the crowd.
- "Arms only", and all of split screen, show generic arms for whole-body looks: a design question for lane A and the owner.
