# SAF-WEBGPU: Safari/WebGL overhead and WebGPU feasibility (desk study, 2026-12-21)

Task SAF-WEBGPU (lane B lead's helper). Read from main 6a977924c, GPT MASTER 023e72f1a "Safari on Mac", and lane B's
earlier notes (docs/perf/2026-12-20-safari-levers.md, 2026-12-18-r03-r04-safari-pacing.md, 2026-12-19-safari-capture.md).
**Nothing was run: no browser, no GPU, no Mac.** Every statement about our code has a file:line; every statement
about Safari's internals is general knowledge, marked *unverified here*. No product code changed.

## Summary

1. The engine is Babylon 9.32.0, WebGL2 by default; **a WebGPU path already exists behind `?renderer=webgpu`**
   (engine.ts:52-75), off by default because some materials draw flat white and effects land in the wrong place
   (engine.ts:42-47). No Safari-specific rendering code exists (Safari code is input, phones and iPad memory only).
2. **New finding: Safari and Chrome on the same Mac do not run the same uniform path.** Babylon's own exception list
   switches uniform buffers off for any user agent matching `Mac OS.+Chrome` (Babylon thinEngine.pure.js:3887), and
   Safari's user agent has no "Chrome". So Chrome on the Mac sends plain uniforms (which our glStateCache.ts filters)
   and Safari uses uniform buffers (`bufferSubData` + `bindBufferBase`, which our cache does not see). The
   Chrome-on-the-same-Mac control therefore differs in two things, browser and call mix. Not verified on a device.
3. Top 5 candidate levers (visuals identical), with where they live:
   a. A Safari-only A/B of `engine.disableUniformBuffers` (engine.ts:78, one line before any material exists).
   b. `getParameter` in the shadow cache's depth copy, 2 synchronous queries per cascade per frame
      (shadowCache.ts:262-263, called from 457/494/506).
   c. The canvas's own multisampling on High, where the pipeline already resolves 4x itself (engine.ts:78 `antialias`
      true; atmosphere.ts:354-362).
   d. Fewer main-pass draws by merging/instancing (levers doc, lever 1; R03-DRAW owns it).
   e. Bone matrices as a texture re-specified per animated skeleton per frame (Babylon default, never set in our code).
4. **WebGPU recommendation: experiment behind the existing flag, not a migration, and not now as a fix.** Reasons: the
   flag exists and is covered by one e2e flow; today it is *not* like-for-like (SSAO, the shadow cache, the level merge
   and the GL state cache are all off on WebGPU), so a WebGPU number would mix renderer cost with more draws and a
   different picture; 12 files carry GLSL-only shaders that need the GLSL-to-WGSL transpiler, which Babylon fetches
   from its CDN by default; and without a Mac nothing about Metal cost can be learned. A migration is the owner's call.
5. The owner's captures establish sustained slow frames in Safari and a 2.5x gap to Chrome; they cannot say whether
   the cost is per GL call, per pixel, in JavaScriptCore, or in the compositor. No capture records whether uniform
   buffers were on.

## 1. How the engine is created today

| Item | Value | Where |
|---|---|---|
| Babylon | `@babylonjs/core` `^9.30.0`, locked 9.32.0; loaders 9.32.0 | packages/client/package.json:13-14; pnpm-lock.yaml:50-55 |
| Default renderer | `Engine` (WebGL2) | packages/client/src/engine.ts:78 |
| WebGPU | `WebGPUEngine`, only with `?renderer=webgpu`, a chunk of its own | engine.ts:49-62 |
| WebGL options | `new Engine(canvas, true, { stencil: true, powerPreference: 'high-performance' }, true)`: antialias true, stencil true, adaptToDeviceRatio true at creation | engine.ts:78 |
| WebGPU options | `{ antialias: true, stencil: false, powerPreference: 'high-performance' }` | engine.ts:61 |
| preserveDrawingBuffer, desynchronized, alpha, premultipliedAlpha, failIfMajorPerformanceCaveat | not set (Babylon's defaults) | engine.ts:78 (absent) |
| Reverse depth | on, both renderers | engine.ts:63, 83 |
| Device ratio | Babylon's adaptation switched off after creation; the game sets `setHardwareScalingLevel(1 / ratio)` itself | game/displayScale.ts:42, 49 |
| Render ratio | Auto = min(dpr, 1.25); Native = dpr; Standard = 1; Performance = 0.75 | game/graphicsSettings.ts:189-200 |
| High's anti-aliasing | `DefaultRenderingPipeline(..., hdr = true)`, `samples = 4` where the budget allows, else FXAA | game/atmosphere.ts:354-362; game/deviceBudget.ts:141-155 |
| Sample counts | probed once on a 1x1 renderbuffer for RGBA16F and DEPTH24_STENCIL8 | deviceBudget.ts:163-183; atmosphere.ts:805-809 |
| Render loop | `engine.runRenderLoop(() => this.frame())`; the cap is checked first in `frame()` | main.ts:435, 448-451; game/framePacer.ts:16-27 |
| GL state cache | wraps uniform setters and `drawBuffers` on the context (WebGL only; `?perfoff=glcache`) | engine.ts:87-88; glStateCache.ts:79-150 |
| `?glnames=1` | one `getUniformLocation` per compiled program per frame, diagnostic only | engine.ts:90; game/glNames.ts:42-58 |

Notes:
- engine.ts:65 reads `if (forced === 'webgpu' || (await webgpuSurvives(engine)))`. Inside the `forced === 'webgpu'`
  branch the first operand is always true, so `webgpuSurvives` (engine.ts:24-40) never runs: a WebGPU device that is
  lost at startup is not caught there. Harmless on WebGL2; worth fixing before any wider WebGPU trial.
- **Safari-specific code today:** none in rendering. What exists: pointer and key handling (game/input.ts:293, 315,
  352), iPhone/iPad page behaviour (phone.ts:4-59), iPad memory budgets by user agent and touch points
  (game/deviceBudget.ts:47-52), a worker bundling note (editor/mapTestWorkerCore.ts:2), the smoke puff made in code
  after SAF01 (game/smokePuff.ts:2-4), a muzzle-star timing note (game/muzzleVisuals.ts:102). No frame cap, quality
  default or GL workaround keyed on Safari.
- **Babylon's own browser exceptions** (not our code, but they decide our call mix): thinEngine.pure.js:3878-3893.
  `Mac OS.+Chrome` disables uniform buffers (3887); Safari 15.4 only loses antialias and MSAA (3890-3892). Our docs
  already note the first half ("Chrome on a Mac runs without uniform buffers", docs/perf/2026-12-12-frozen-materials.md:32)
  but not its consequence for the Safari-vs-Chrome comparison.

## 2. WebGL usage patterns in our code that may cost more on Safari

"Found" = read in our code. "General" = knowledge about WebKit's WebGL (ANGLE on Metal, GL calls serialised to a GPU
process), **unverified here**. Per-frame counts are by reading, for one view on High.

### 2a. Found in our code, per frame in play

| # | What | Where | How often | Safe to remove or cache? |
|---|---|---|---|---|
| A | `gl.getParameter(READ_FRAMEBUFFER_BINDING)` and `(DRAW_FRAMEBUFFER_BINDING)` in `DepthCopy.copy` | game/shadowCache.ts:262-263 | Twice per copy; one copy per cascade per frame (457, or 494 on a redraw, or 506): 6 queries a frame with 3 cascades (atmosphere.ts:88-89), more with per-seat cascades (atmosphere.ts:486-499) | Yes: Babylon tracks the bound framebuffer (`_currentFramebuffer`, already used at content/characterAtlas.ts:354). Replace the queries with the tracked value. General: a synchronous query can force the GPU process to catch up; whether WebKit answers binding queries from a client-side shadow is unverified |
| B | The same `getParameter` also flushes our held `drawBuffers` | glStateCache.ts:41-60 (`getParameter` in USES_DRAW_BUFFERS) | With A | Goes away with A |
| C | `blitFramebuffer` of a 2048² depth layer, cache to map | shadowCache.ts:267; size atmosphere.ts:88 | 3 a frame (one per cascade), plus one back on each redraw | Needed by the static shadow cache (it saves drawing the static casters). General: depth blits on Metal are a full copy; cost unverified. Diagnostic control exists: `?perfoff=shadowcache` |
| D | Uniform uploads per draw | Babylon; filtered by glStateCache.ts:135-155 | Thousands of calls a frame before filtering (glStateCache.ts:4-5: about 4,000 for ~370 draws, a third redundant, measured on St. Jasper's in Chromium) | The filter only sees `uniform*` calls. With uniform buffers on (Safari, by section 1's exception list) the traffic is `bufferSubData`/`bindBufferBase` (Babylon engine.uniformBuffer.pure.js:55-76), outside the filter. The cache's counters are exported (engine.ts:15) but no reader was found in the recorder, so no capture shows the mix |
| E | Plugin uniforms bound on every draw even for frozen materials | environment/envMaterials.ts:139, 393, 580; game/cloudShadows.ts:123; content/kitWear.ts:146; levelMerge.ts:98; docs/perf/2026-12-12-frozen-materials.md:19-21 | Once per draw of a mesh using the plugin (trees, grass, level, cloud-shadowed materials) | Partly: values that are per frame, not per mesh, could be written once a frame. R03-DRAW's area; needs counting first |
| F | 400-530 draws a frame | docs/perf/2026-12-18-r03-r04-safari-pacing.md:19-35; MASTER (400/469/497) | Every frame | Lever 1 of the levers doc. Trees and grass are already thin-instanced (environment/environmentVisuals.ts:195, 395); level merged over array textures on WebGL2 (game/view.ts:2126-2133) |
| G | Thin-instance buffers re-uploaded | game/thinBatch.ts:126-127; game/pickupBatch.ts:146; game/glassVisuals.ts:391-394; game/waterVisuals.ts:1051, 1069; game/patchFire.ts:869-871; game/impactVisuals.ts:788-789 (partial); environment/environmentVisuals.ts:353-354 | Only when a batch is dirty (each call site is behind a dirty test by reading; not all traced) | Already conditional. Whole-buffer re-uploads for one changed copy could become partial (impactVisuals already does). Small |
| H | Bone matrices as a float texture, `texImage2D` per animated skeleton per frame | Babylon default `useTextureToStoreBoneMatrices = true` (Bones/skeleton.js:94); upload path skeleton.js:527, 549 and engine.rawTexture.pure.js:165. Our code never sets it (no hit in packages/client/src) | One per animated character per frame: 4.3 to 7.1 on average in the 00:31 capture, up to the visible bots | Switchable per skeleton to uniform arrays (our glStateCache passes lists over 64 numbers straight through, glStateCache.ts:27-28, 147). Which is cheaper on Safari is unknown; an A/B candidate, pixel-identical |
| I | MSAA 4x on an RGBA16F target with DEPTH24_STENCIL8, resolved by the pipeline, drawn to a canvas that is itself antialiased | atmosphere.ts:354-362; deviceBudget.ts:159-163; engine.ts:78 | One resolve of the HDR target per frame, plus the browser's resolve of the canvas at present | The canvas's samples look redundant on High: after the pipeline the canvas only receives full-screen passes (by reading; not verified that nothing draws after post). Medium and Low have no pipeline (atmosphere.ts:314 onward is High only) and rely on the canvas's antialiasing, and the attribute is fixed at context creation, so this needs care (section 4) |
| J | Post chain on High: bloom (threshold, blur x, blur y, merge), image processing, SSAO2 at half size with a full-size blur and its pre-pass (three screen-sized targets), height fog, sun shafts at half size, heat haze | atmosphere.ts:354-377, 543; game/skyEffects.ts:325, 371; game/heatHaze.ts:604 | About 12 full-screen draws a frame (pacing doc:21) | Pixel cost, not call cost. Quality: not a lever, only a diagnostic control (Medium) |
| K | Extra scene passes: depth renderer, water mirror (ratio 0.4, every frame when in view), cloud shade target | skyEffects.ts:352; waterVisuals.ts:630-634, 669; cloudLayer.ts:243 | Depth 32-46 draws; mirror 43 when the pond is in view; sun shafts 35 (pacing doc:27-33) | R03-DRAW: two depth renderers are requested for the same camera (skyEffects.ts:352 and waterVisuals.ts:669; game/sceneDepth.ts suggests they are shared, not traced). Mirror refresh is already adaptive (waterVisuals.ts:657) |
| L | Split-screen: one canvas, a viewport per seat, `scene.activeCameras` | game/view.ts:1888-1896 | Per seat | Not in the owner's captures (one view) |

### 2b. Found in our code, not per frame (load, menu, tools)

- `readPixels`: portraits and model thumbnails (frontend/portraits.ts:345, 450; frontend/modelThumbs.ts:285), the
  character atlas at load through a fence-based async read (content/characterAtlas.ts:340-360, called at :246), tools
  only at tools/sightSheet.ts:437, 470. None in a match's steady state by reading; the atlas read can happen while a
  body is being built in play (not traced per bot).
- `getParameter`/`getExtension` on a throwaway WebGL1 context for the GPU's name: firstLaunch.ts:51-55 and
  game/perfOverlay.ts:134-137 (once each; the overlay's only when opened).
- `toDataURL`/`getImageData` on 2D canvases for HUD pictures and dyes: game/hud.ts:1413-1556, game/rouletteHud.ts:71,
  content/dye.ts:80-125, levelMerge.ts:320-326. Made once and kept (by reading hud.ts, each is behind a "made already"
  test; not all traced). CPU canvases (`willReadFrequently`), not the WebGL canvas.
- Texture uploads in play are already spread over frames: game/lateUploads.ts:120-124 and game/deviceBudget.ts:240-244
  both wrap Babylon's `_prepareWebGLTexture`; KTX2 uploads are spread in content/characterTextures.ts (imported at
  game/view.ts:219).
- No `gl.finish`, `gl.flush`, `getError`, occlusion queries, GPU particle systems, `ParticleSystem`, node materials or
  sprites anywhere in packages/client/src (searched; the `flush()` hits are our own batches, e.g. game/view.ts:7986-7988).
- Shader compiles: Babylon uses `KHR_parallel_shader_compile` when the context offers it (thinEngine.functions.js:29,
  92, 127). General, unverified here: whether Safari 26 offers it. The recorder flags hitches with new programs
  (game/shaderNames.ts), and only 57 of 1,373 hitches in the 00:31 capture had one, so compiles do not explain the
  sustained rate whatever the answer.

### 2c. General knowledge about Safari's WebGL, unverified here

- WebKit runs WebGL through ANGLE on Metal in a separate GPU process; each GL call is validated and serialised. Many
  small calls cost main-thread time regardless of GPU load. (Same shape as the reasoning at glStateCache.ts:11-13.)
- Synchronous queries (`getParameter`, `getError`, `readPixels`, `checkFramebufferStatus`) can block on that process.
- Uniform-buffer updates per draw have been reported slow on ANGLE/Metal; Babylon's `Mac OS.+Chrome` exception exists
  for a related reason. Whether the same holds in Safari 26 is exactly what lever (a) would test.
- Safari has no `EXT_disjoint_timer_query_webgl2`, so no GPU time (the recorder notes it: game/session.ts:1008;
  game/perfRecorder.ts:51-52, 199).

## 3. WebGPU feasibility for this codebase

### What already works or is already written

- The opt-in path and its fallback (engine.ts:49-77); the renderer kind reaches the session and the recorder
  (game/session.ts:369, 1000, 1470).
- Material plugins with both GLSL and WGSL: 5 files (editor/groundGlass.ts:52-70; environment/envMaterials.ts:104-588,
  five plugins; game/cloudShadows.ts:84-130; game/propFade.ts:89-101; plus `ShaderLanguage.WGSL` in one more file).
  Plugins not seen with a WGSL branch in this read: content/kitWear.ts:103 and levelMerge.ts:71 (levelMerge is off on
  WebGPU anyway). Not verified line by line.
- e2e flow `webgpu` (e2e/run.mjs:22381-22453): the menu, a portrait that is a shaded character and not a white
  silhouette, the environment lab and the grass fade, on SwiftShader's WebGPU with a canvas shim. **No match is
  played on WebGPU in any test.**

### What would have to work (inventory)

| Area | Our dependence | State on WebGPU | Effort | Risk |
|---|---|---|---|---|
| Raw GLSL `ShaderMaterial`s | 9 files, 10 materials: weatherVisuals.ts:183, editor/buildAreaVisuals.ts:308, game/patchFire.ts:886, game/cloudLayer.ts:222, game/waterVisuals.ts:512, game/opticHousing.ts:107 and 143, game/muzzleFlash.ts:271, game/godotVfx.ts:1797 (about 50 ported effect shaders built at :1780-1781), game/scopeGlint.ts:78 | GLSL only (no `ShadersStoreWGSL` anywhere). Babylon transpiles GLSL through glslang + twgsl, loaded by `initAsync` (webgpuEngine.pure.js:391-395, 553-572); **by default from Babylon's CDN**, which our rule against loading from other hosts forbids (same rule as content/gltf.ts:24-27 for KTX2). We ship neither file | M to self-host and verify every shader transpiles; L to port all to WGSL | "Effects land in the wrong place" (engine.ts:43-44) is probably here: clip-space depth range and Y conventions differ |
| Custom post-processes | game/skyEffects.ts:325 (height fog), game/heatHaze.ts:604 (store at :210) | GLSL only | S each once the transpiler is in | Reverse depth and depth reconstruction in the fog |
| Babylon pipelines | DefaultRenderingPipeline HDR + 4x, SSAO2, volumetric light, depth renderer (atmosphere.ts:354-377; skyEffects.ts:352, 371) | **SSAO is switched off on WebGPU by us** (deviceBudget.ts:143); the rest is Babylon's | M: find why SSAO was excluded, re-enable, compare pictures | High looks different today on WebGPU |
| Shadows | CSM, 3 cascades, PCF high, per-seat generators (atmosphere.ts:88-110, 486-499) | Babylon supports it. **Our static shadow cache is WebGL2 only** (shadowCache.ts:20-21, 220): on WebGPU every static caster is drawn every frame | L: a WebGPU depth copy (`copyTextureToTexture`) inside Babylon's render pass structure | More shadow draws until done; an unfair comparison |
| Level merge | array-texture merge gated off on WebGPU (game/view.ts:2126-2127; levelMerge.ts:71-98) | Off: more main-pass draws | M: confirm why it was gated, add WGSL to the plugin | Same |
| GL state cache | WebGL only (engine.ts:87-88; glStateCache.ts:24) | Not needed on WebGPU | none | none |
| Clustered lights | Babylon's own on WebGPU (game/clusteredLights.ts:72, 154, 232) | Left to Babylon | S to check | Light look |
| Thin instances, instances, lines | 20 files, 182 uses; `LinesMesh` in 20 files | Babylon feature, engine-neutral | S to check | Low |
| Skinning | bone textures (Babylon default) | Engine-neutral | S | "Flat white materials" on characters was seen (engine.ts:43; e2e/run.mjs:22432 guards the portrait case) |
| KTX2 | transcoders for ASTC, BC7, RGBA, R8, RG8 served by us (content/gltf.ts:28-40); uploads patched through `_prepareWebGLTexture` (game/lateUploads.ts:120-124; game/deviceBudget.ts:240-244) | The patches hook a WebGL-named method; on WebGPU they find nothing to wrap, so upload spreading and the texture cap do not apply | M: equivalents for WebGPU's upload path | Upload hitches return; the iPad budget is bypassed |
| Readbacks | portraits, thumbnails, atlas (section 2b); the atlas's fast path needs `_gl` (characterAtlas.ts:342-344) and falls back to `tex.readPixels()` (:360) | Async on WebGPU; the fallback exists | S to check | Menu pictures (the flow covers one) |
| Raw GL use | shadowCache.ts:203-267, deviceBudget.ts:163-183 (`supportedSamples`, null on WebGPU: atmosphere.ts:322), glNames.ts:44, characterAtlas.ts:342, engine.ts:87 | Each already guards on `_gl`/`isWebGPU` | none | none |
| Diagnostics | `?glnames=1` is WebGL only (glNames.ts:44-45); recorder counts read `_drawCalls` and `_compiledEffects` (game/view.ts:1852, 7874, 7884; game/shaderNames.ts:8) | `_compiledEffects` differs on WebGPU (pipelines are cached elsewhere): the "new shaders" hitch flag may read zero | S-M | Recordings not comparable field by field |
| Split screen | viewports + `activeCameras` (game/view.ts:1888-1896) | Babylon feature | S to check | Per-seat cascades with no cache |
| Context loss | game/view.ts:1597-1606; game/contextLosses.ts | WebGPU device loss is a different path (engine.ts:24-40, currently never run: section 1) | M | Recovery untested |
| e2e and baselines | The suite runs headless Chromium with `--use-angle=swiftshader` (e2e/run.mjs:30948, 31246); only `webgpu` launches a WebGPU browser, with its own flags and a canvas shim because it cannot present headless (e2e/run.mjs:22381-22394) | If WebGPU became a default anywhere, screenshot baselines (`pnpm e2e:baselines`) and the flicker checks would still be exercising WebGL2 unless duplicated | L: a second renderer in CI means a second set of flows or baselines | The flashing checks (WCAG 2.3.1) would not cover the shipped renderer |

Rough size of "WebGPU at parity on High, one view": transpiler self-hosted (M), all GLSL shaders verified (M), white
materials and misplaced effects root-caused (M, unknown depth), SSAO (M), shadow cache (L), level merge (M), upload
spreading and budgets (M), recorder parity (S-M), device loss (M), CI coverage (L). That is a multi-week programme
with a visual sign-off per effect, which is why it is the owner's decision and not a perf fix.

### What an opt-in experiment could and could not show

The flag already exists, so "an experiment behind a flag" costs nothing new to offer. Without Mac hardware:

- **Can be learned locally (headless, SwiftShader WebGPU, one flow's shim):** whether a St. Jasper's match *starts* on
  WebGPU; which shaders fail to transpile or compile (console errors, as e2e/run.mjs:22398 collects them); draw and
  pass counts with the caches off; a list of what draws wrong against WebGL2 pictures at the same spots. This is a
  correctness inventory, and it would firm up the effort classes above.
- **Cannot be learned locally:** anything about Metal, Safari's WebGPU process cost, frame time, pacing or stalls.
  SwiftShader's WebGPU is a CPU rasteriser (the levers doc says the same). The transpiler is fetched from the CDN
  unless self-hosted, so a headless run without network access may fail before the first frame for that reason alone.
- **Would need the owner's Mac, later, if the owner wants it:** one recording with `?renderer=webgpu`. Even then it is
  not like-for-like until the shadow cache, level merge and SSAO match, so a slower WebGPU result would not mean
  WebGPU is slower, and a faster one would be with a different picture. The owner has finished recording; this is not
  requested.

## 4. Cheaper Safari levers that keep the picture identical

Ranked by expected value given what is known, which is little: each row says what would confirm it.

| Rank | Lever | Where | Why it might pay | Headless can show | Needs the Mac |
|---|---|---|---|---|---|
| 1 | **Uniform path A/B on Safari**: `disableUniformBuffers = true` right after the engine is made, behind a page switch first | engine.ts:78; Babylon thinEngine.pure.js:57-58, 3887 | The one known difference between the two browsers' call streams on that Mac. With it off, Safari sends what Mac Chrome sends, and our uniform filter (glStateCache.ts) applies to it | That both paths draw the same pictures (Linux Chromium runs with buffers on by default, so CI already covers that side; a run with them off covers the other); GL calls per frame by kind under each path | Whether it is faster. Could be slower: plain uniforms are more calls. No prediction |
| 2 | **No `getParameter` in the depth copy** | shadowCache.ts:262-263 (and 203, 224, 247 at setup) | Six or more synchronous queries a frame removed; also stops forcing our held `drawBuffers` out (glStateCache.ts:53) | Identical shadow pictures; the call count drop; unit test on the bindings restored | The size of the saving |
| 3 | **Draw count** (merge/instance the largest kinds) | levers doc lever 1; R03-DRAW | 400-530 draws; pays in any browser if cost is per call | Draw counts and pictures | The saving |
| 4 | **Canvas without its own multisampling when High's pipeline resolves 4x itself** | engine.ts:78; atmosphere.ts:354-362 | Removes a multisampled default framebuffer and its resolve at present | Whether anything draws to the canvas after post (if so the picture changes and the lever is dead); pixel comparison at High | The saving. Trade-off: the attribute is fixed at creation while quality can change in Options; Medium/Low and the menu use the canvas's antialiasing, so this means recreating the engine on a quality change or a reload. Medium effort, real risk |
| 5 | **Bone matrices: texture vs uniform arrays A/B** | Babylon skeleton.js:94, 527; not set in our code | One `texImage2D` per animated character per frame; character work rose with animated count in the 00:31 capture (4.82 to 7.42 ms as 4.3 to 7.1 characters), though that figure is JS time and includes animation evaluation | Identical poses; calls per frame | Which is cheaper |
| 6 | Per-frame plugin uniforms written once a frame, not per draw | section 2a row E | Fewer calls on frozen materials | Call counts | The saving |
| 7 | `powerPreference` | engine.ts:61, 78 | Already `high-performance`. Nothing to do; on a single-GPU Apple Silicon Mac it changes nothing (general, unverified) | n/a | n/a |
| 8 | `desynchronized`/low-latency canvas | not set | General: not honoured by Safari for WebGL (unverified). Not proposed | n/a | n/a |

Diagnostic controls only, never fixes: Medium, render scale Performance, MSAA off, fewer bots, `?perfoff=shadowcache`,
`?perfoff=glcache`, `?perfoff=levelmerge`.

Levers 1, 2 and 5 are small, pixel-identical and can each sit behind a `?perfoff=`-style switch (game/perfSwitches.ts)
so a later Mac session could A/B them on one build. Lever 2 is the only one that is safe to land on reading alone
(it removes work and cannot change output); the others need a measurement before they become defaults. All product
code under R03/R04 goes through the perf session.

## 5. What the owner's captures can and cannot tell us

Can:
- Sustained slow frames in Safari with and without the cap (19.0, 17.6 capped; 16.3 uncapped), so the cap is not the
  cause of the mean. Chrome on the same Mac at 47.0.
- Our JS-side stage times are higher in Safari for work that makes no GL calls at all: culling 5.3 vs 2.5 ms,
  characters 4.6 vs 2.8 ms. So part of the gap is JavaScriptCore vs V8 on our own code, or the main thread being
  slowed by something else (a contended GPU process would not slow culling). This is evidence *against* a purely
  per-GL-call explanation.
- Shader compiles are a small share of hitches (57 of 1,373; 110 of 1,799).
- Most of a long stall is outside our measured work (274 of 331 ms).

Cannot:
- Separate per-call cost, per-pixel cost and compositor time: no GPU timer in Safari, and the browsers ran at
  different pixel sizes (1870x1073 vs 2400x1197-1350) and from different positions.
- Say which uniform path each browser ran (not recorded; inferred from the user-agent rule only).
- Say whether the "scene" time difference (16.2 vs 9.0 ms) is GL submission or JS around it: the recorder's scene
  stage includes both (and camera 1's counts include shadow maps, per MASTER).
- Establish a leak, thermal throttling or a specific browser bottleneck (MASTER says the same of the 00:31 split).

Smallest additional evidence that would discriminate, local first:
1. **Local, headless, no owner:** GL calls per frame by function for the same St. Jasper's view with uniform buffers
   on and off (a counting wrapper like glStateCache's, or the existing `?glnames=1` machinery's approach), i.e. the
   two call streams the two Mac browsers are believed to run. It shows how different they are (count of
   `bufferSubData`, `bindBufferBase`, `uniform*`), not what they cost. It also checks the user-agent inference by
   running Chromium with a Mac Chrome and a Mac Safari user-agent string and reading `engine.supportsUniformBuffers`
   (the e2e already reads that property: e2e/run.mjs:13064, 21403).
2. **Local:** add `supportsUniformBuffers` and the GL cache's counters (engine.ts:15) to the recording's settings
   block, so any future capture states its path. Recorder change: the perf session's.
3. **Local, if a WebKit build can be installed:** Playwright (root package.json:57) can drive WebKit on Linux. It is
   not Metal and not Safari's GPU process, so it says nothing about speed, but it would show Safari's extension list
   as WebKit reports it (parallel compile, timer query) and catch functional differences. Not installed here
   (no browser cache found); not verified that it runs our scene.
4. **Mac only, not requested:** one build, Safari, the same still view, three pages: default, uniform buffers off,
   `?perfoff=shadowcache`. Three 60 s recordings would settle levers 1 and 2. Parked until the owner offers time.

## Uncertainty

- No Mac, no GPU, no Safari, nothing executed. All per-frame counts are from reading code and from lane B's earlier
  Chromium counts.
- The uniform-buffer difference rests on Babylon's regex and the standard user-agent strings of the two browsers; it
  was not observed on a device and no capture records it.
- Rows marked "by reading" were not traced through every caller. The list of plugins with WGSL branches is from a
  search, not a compile.
- Effort classes are estimates for planning, not commitments.
