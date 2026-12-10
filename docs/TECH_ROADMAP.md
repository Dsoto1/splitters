# Tech roadmap: how far the browser can go

The owner asked (2026-12-03): "Crysis (2007) had incredible visuals/FX, physics, gunplay and huge maps. Can we reach
that in the browser? Would we need a standalone installer, and would that make the browser version defunct?" Then:
how could lighting, water, the sun and physics go to the next level, and is foliage complete?

This survey read the code on main plus the MapMaker branch (2026-12-03). Docs can lag behind the code, so every claim
below was checked in `packages/`. Sizes: S = days, M = 1–2 weeks, L = several landings.

## The answer

**Reachable in the browser:** the Crysis *look and feel* on a map up to about 1 km. That means sharp sun shadows, a
moving sun, soft haze, sun shafts, dense grass and forests that sway, convincing water, physical deaths and debris,
vehicles that are real bodies, and walls that break. Crysis ran on 2007 graphics cards. A 2024 laptop's card is many
times faster, and WebGL2 and WebGPU can use it. Most of this is already built (see the table).

**Not reachable, or not worth it:**
- **Crysis-size islands (4 km and more) with everything live.** The limits are a browser tab's memory (an iPad's is
  far smaller, docs/LOADING.md "Small-memory devices"), download size, and one JavaScript thread for drawing. A big
  island needs streaming (loading near, unloading far) and a new terrain system. That is a real project (Phase 3
  below), not a setting.
- **Fully dynamic bounce lighting (real-time GI)** as in CryEngine 3. Too costly for the browser. Cheaper tricks get
  80 % of the look (see Lighting).
- **Everything physical and synced in a 64-player match** (every hut and tree breaking, for everyone, the same way).
  The host would choke. Cosmetic physics on each player's machine is fine, and it is what we do now.

**Installer?** Not needed for the look. A desktop wrapper (Phase 4) adds Steam and a little more memory headroom,
and it runs the same code. The browser version stays the main one, since every map, MapMaker and hosting live there.
**Use Electron, not Tauri:** Tauri draws with the system's web view (Safari's engine on macOS, WebKitGTK on Linux),
so each machine would behave like a different browser. Electron ships the same Chromium everywhere.

Gunplay has its own spec (docs/GUNPLAY_SPEC.md, docs/GUNPLAY_GAPS.md) and is not covered here.

## Where we are

| System | Status | What exists (files) | What's missing |
|---|---|---|---|
| Sun shadows | **Built** | Medium: one 2048 map in a box that follows you. High: 3 cascades to 120 m, soft edges (PCF), a static-shadow cache that redraws a cascade a frame as the sun moves (`game/atmosphere.ts`, `game/shadowCache.ts`, `game/shadowCasters.ts`) | Shadows from lamps; contact shadows on small detail |
| Ambient light | **Partial** | A sky/ground light (hemispheric), raised under roofs when lamps are off (`game/indoorFill.ts`); SSAO on High; sky reflections on Medium and High: the sky picture(s) drawn into a small environment cube, blended with the day cycle, calmed indoors (`game/skyEnvironment.ts`, docs/LOOK.md "Sky reflections", 2026-12-04) | No diffuse image-based light (the cube gives reflections only). No bounce light and no light probes |
| Lamps | **Built** | Clustered lights, 256 a map (`game/clusteredLights.ts`, `game/scenarioVisuals.ts`) | No shadows from lamps; muzzle flashes and explosions light the world through a few short-lived lamps (`game/flashLights.ts`, 2026-12-06) |
| Post-processing | **Partial** | ACES tone mapping, colour curves and vignette on every tier (`game/graphicsSettings.ts`, docs/LOOK.md "The grade"). High adds bloom, half-size SSAO and 4x MSAA (FXAA where there's no MSAA) | No screen-space reflections, no TAA (eye adaptation and a grade per sky, blended with the time of day: Look pass 1, docs/LOOK.md) |
| Sky and sun | **Partial** | Photo skies (equirectangular) plus drawn starfield and plain skies (`shared/map/backdrop.ts`, `backdrop.ts`). Sun disc and sun shafts on High (`game/skyEffects.ts`) | The sky is a picture: no physical sky that changes colour with the sun, no moving clouds, no cloud shadows |
| Day cycle | **Built** | 24 min by default. Light, sky blend and haze move every frame, shadows follow each second, lamps and windows switch at dusk, night sight (`shared/map/dayCycle.ts`, `game/dayCycleView.ts`) | Night skies with moonlit clouds; stars that fade in |
| Fog and atmosphere | **Built** | Height fog as a screen pass (mist pools in valleys), weather haze (`game/skyEffects.ts`) | Light-scattering fog (sun glow in the mist) |
| Weather | **Partial** | Rain, storm, snow, blizzard, fog banks; one draw each; fades under roofs; no lightning by design (`weatherVisuals.ts`, docs/MAP_BUDGETS.md "Weather") | Fixed per map: no change during a match. No wet surfaces or puddles, no snow cover building up |
| Water | **Built** | One shader: 2 scrolling normal maps, Fresnel, colour by depth, shore foam, sun glint. High: a planar mirror of the largest body. Underwater view, splashes and ripples. Swimming and wading in the sim. Lava and acid (`game/waterVisuals.ts`, `shared/sim/liquids.ts`) | Flat surface (no real waves). Water bodies are axis-aligned boxes: no rivers along a path (planned in MapMaker phase 5). No buoyancy, boats or wakes, no caustics |
| Foliage | **Built (verdict below)** | 43 generated species (`content/environment/*.json`, `tools/content/environment.mjs`). Thin instances per 64–512 m square, levels of detail, a crossed-card far stand-in, wind in the vertex shader, density and range by graphics tier (`environment/environmentVisuals.ts`, `envMaterials.ts`, `envLooks.ts`, `foliage.ts`). MapMaker: ground paint grows grass, flowers and pebbles; the Plants brush paints trees and rocks with presets, filters, keep-clear zones and seasons (`editor/envTools.ts`, `shared/editor/envBrush.ts`, `envSeason.ts`) | True impostors for far trees, grass that fades out (it thins today), grass that bends under feet and wheels, light through leaves, trees that break |
| Physics in the match | **Built** | Rapier 0.21 (WebAssembly) in shared code. Players on a character controller; vehicles on a real rigid body with sprung wheels and tyre grip (`shared/sim/physics.ts`, `wheelPhysics.ts`, `suspension.ts`). Runs on the host: the dedicated server or the browser's match worker | Tank tracks and hovercraft (queued: driving physics steps 5–6). Physics barrels are built (synced); other loose props aren't |
| Cosmetic physics | **Built** | Each client's own effects world: 3-tier ragdolls with joint limits, 300 awake bodies at most; debris that bounces and settles; glass shards (`shared/sim/effectsPhysics.ts`, `game/ragdoll.ts`, `ragdollBudget.ts`, docs/PHYSICS_FX.md) | Ragdolls run on the page's thread (see Workers) |
| Destruction | **Partial** | Breakable wall sections the map maker marks, leaving stubs, teeth and rubble (`shared/sim/breakWalls.ts`). Breakable props, glass panes, breakable blocks (150 a map) | Trees never break (they are cover). No craters, no building collapse, no vehicle damage you can see |
| Particles and FX | **Built** | Binbun's Godot packs played by our own particle player: CPU simulation, one draw per emitter (`game/godotVfx.ts`, 2.5 k lines). Lasting effects capped by tier (4/10/16 within 70 m, `lastingFx.ts`). Blast haze, heat haze (`heatHaze.ts`), bullet holes, blood, smoke | Particles simulated on the GPU (needs WebGPU). FX that light the world |
| Map size | **Limited by design** | 400 m footprint (soft), terrain 161 × 161 points (hard, 320–400 m), 8,192 entities. The whole map is built at load. Models download one by one when needed (docs/MAP_BUDGETS.md, docs/SCALING_STUDY_2026-11-15.md) | Streaming, terrain levels of detail, spawn-first build (queued) |
| WebGPU | **Opt-in, behind** | `?renderer=webgpu`, with a probe and a fall-back to WebGL2 (`engine.ts`) | See "Surprises" |
| Workers | **Mostly built** | The match itself (bots, navmesh, Rapier, rules) already runs in its own worker for offline, MapMaker TEST and browser-hosted matches (`game/simWorker.ts`, `localTransport.ts`). MapMaker's checks run in workers too | Still on the page: drawing, the prediction physics, ragdolls and debris, the particle sim, snapshot decoding. No SharedArrayBuffer (it needs cross-origin isolation headers) |
| Perf budgets | **Built, CPU-measured** | CI: first-load JS ≤ 810 kB gzip (`tools/ci/bundle-budget.mjs`), draw-call budget with 96 players on Frost Basin, ragdoll budget. Map validator budgets. iPad texture and memory cap (`game/deviceBudget.ts`) | No GPU time measured in CI: CI draws with SwiftShader (a CPU renderer). Real GPU numbers come only from the owner's M1 Pro recordings |

### Surprises found
1. **Physics and AI are already in a worker** for local and browser-hosted matches. What's left is the cosmetic side.
2. **The WebGPU path has fallen behind WebGL2.** Several performance wins are WebGL2-only: the GL state cache
   (`glStateCache.ts`), the static shadow cache (docs/PERF_SHADOW_CASTERS_2026-11-17.md), and the merged level
   (docs/LOOK.md: "WebGPU draws the level unmerged"). The "flat white" WebGPU bug that `engine.ts` cites was most
   likely fixed by `content/brdf.ts`, but nobody has re-checked it on a real Mac. Our own shaders (water, fog, weather,
   VFX) are GLSL, which Babylon has to translate on WebGPU. docs/PHASE1.md and docs/TECH_ARCHITECTURE.md still say
   "WebGPU by default". They are stale.
3. **No environment lighting on PBR materials.** This is the cheapest big visual win on the list. (Reflections built 2026-12-04: Lighting item 1.)
4. **There is a desktop precedent already.** The Host Service (`packages/host`) is a packaged Node app that opens a
   Chromium app window (`appWindow.ts`). Its queued code-signing work is exactly what a desktop wrapper needs too.

### Foliage: the honest verdict
**Complete for today's 400 m maps, and better than most browser games.** Everything the 2026-11-15 scaling study
asked for is built: instancing, levels of detail, wind, density by tier, per-cascade shadows, shared batches per
species, 43 species, presets, seasons and MapMaker brushes. The owner's standing call is "nothing until a profile says
it costs" (QUEUE, Scaling 6a). It is **not yet Crysis-grade** up close or far off:
- the far stand-in is two crossed cards, not a true impostor (a picture from every angle);
- grass thins out at its range instead of fading out;
- grass doesn't bend under feet or wheels;
- leaves don't glow when lit from behind;
- trees can't be shot down.

These are polish items, each S–M, except breakable trees (L, a gameplay change).

## Next level, per system (best payoff for cost first)

**Lighting and shadows**
1. **Environment light from the map's own sky (S–M).** *Built 2026-12-04 (reflections only; docs/LOOK.md "Sky reflections").* Pre-filter the sky picture into a small environment map and set
   it as `scene.environmentTexture`. Metals, guns, wet rock and car paint then pick up the sky. With the day cycle,
   blend two of them as the sky pictures already blend. Biggest look-per-hour item here.
2. **Eye adaptation plus a colour lookup per sky (S).** Built (Look pass 1, 2026-12-04: `game/eyeAdaptation.ts`, shared `map/skyGrade.ts`; docs/LOOK.md). Walking out of a dark building should briefly dazzle (eased,
   see Reduce flashing). Each sky can get its own grade (warm dusk, cold night).
3. **Light from muzzle flashes and explosions (S–M).** Built (Look pass 1, 2026-12-06: `game/flashLights.ts`; docs/LOOK.md "Light from shots and blasts"; Low 2, Medium 4, High 8). A few short-lived clustered lamps. The cluster system already
   prices them per pixel. Cap them at 4–8 at once.
4. Later: shadows from a few chosen lamps (M); screen-space reflections on High for wet floors and polished interiors
   (M; skip until materials ask for it). Real-time GI: **not worth it**. Baked light probes per room are the cheaper
   path if interiors look flat (L).

**Sun, sky and weather**
1. **A physical sky (M):** a sky shader that colours itself from the sun's height (blue noon, orange sunset, real
   twilight), with the photo skies kept as a cloud layer over it. Makes the day cycle look continuous.
2. **Moving clouds and cloud shadows (S–M):** a scrolling cloud layer and the same noise darkening the ground. Cheap,
   very "Crysis".
3. **Weather that changes in a match, plus wet surfaces (M):** rain arrives over minutes; surfaces darken and shine
   (roughness down, environment light from item 1 shows it); puddles in low spots. Depends on Lighting item 1.

**Water**
1. **Real waves on big water (M):** move the surface's vertices in the shader (a few Gerstner waves) near the camera.
   Keep it calm by default, a map setting for sea maps. Swimming stays on the flat box, so the sim is unchanged.
2. **Rivers along a path (M–L):** already in MapMaker phase 5 ("rivers and lakes"). Flowing normal maps along the
   river's direction come with it.
3. **Buoyancy for boats and floating debris (M):** only worth it with a boat vehicle. Caustics: cosmetic, S, low priority.

**Foliage** (after the owner's profile, per Scaling 6a)
1. **Grass that fades instead of thinning (S):** a dithered fade per plant in the shader. Removes the visible edge.
2. **Grass bending round players and vehicles (S–M):** a small texture of trample spots around the camera, read by the
   wind shader. Very noticeable in an FPS.
3. **True impostors for far trees (M):** bake views from many angles in `tools/content/environment.mjs`. Better
   horizons on forest maps at the same cost. Then: light through leaves (S). Breakable trees (L, gameplay: cover changes).

**Physics**
1. **Ragdolls and debris off the page's thread (M):** move `EffectsWorld` into a worker and send poses back. Protects
   the frame in mass deaths. Do it when a profile shows ragdoll steps in the frame.
2. **Driving physics steps 5–6 (M–L, already queued):** tank tracks, hovercraft, skid marks, load-based engine sound.
3. **Loose props players can kick (M):** small objects (cans, chairs) as cosmetic bodies on each client, never synced.
   Cheap atmosphere. Synced pushable props in general: **not worth it** at 64 players.
4. **Physics barrels (built, December 2026):** the exception: explosive barrels and gas cylinders are synced bodies on
   the host (asleep as fixed shapes until pushed, 24 awake at most, only moved ones sent; docs/PHYSICS_FX.md). Crates
   and other props could follow the same rule.
   Later: craters (L: terrain changes the navmesh), vehicle damage you can see (M).

**Particles and FX**
1. **FX that light the world (S–M):** shared with Lighting item 3.
2. ~~**Heat haze over fires and exhausts (S)**~~ **built (Look pass 1, 2026-12-06):** one screen pass while heat is in view, columns over fires, fresh blasts and driven vehicles' exhausts (game/heatHaze.ts, docs/LOOK.md "Heat haze").
3. **GPU particles (M, WebGPU only):** move `godotVfx.ts`'s simulation to compute shaders once WebGPU is the default.
   Until then the CPU player is fine: one draw per emitter, capped by tier.

**Map size and streaming:** see Phase 3. Spawn-first build order (M, queued as Scaling 5) comes first.

**WebGPU:** see Phase 1.

## Ultra graphics setting, possible later (owner, 2026-12-04: "take notes for possible later Ultra graphics settings (high+)")

A tier above High, for strong desktop GPUs, opt-in, never the default. Not queued: notes only, picked from when the
owner asks. Most items need WebGPU as the default first (Phase 1).

- **Screen-space reflections (M):** wet floors, polished interiors, puddles from Look pass 2's weather. Falls back to
  the sky reflection (Look pass 1) where the screen has no answer.
- **Screen-space bounce light (SSGI, M–L, WebGPU):** sunlit walls and floors tint the shadows near them. The cheap
  stand-in for real-time GI.
- **Baked light per room (L):** light worked out once when the map is saved, stored with it, near-free to play. Static
  only (lamps switched at dusk need two bakes). Worth it only if interiors look flat after Look pass 1.
- **Shadows from a few chosen lamps (M):** MapMaker marks which; capped.
- **Higher everything:** 4096 shadow maps and a fourth cascade, longer grass and tree ranges, full-size SSAO, more
  lasting effects, volumetric fog that catches the sun and lamps (M).
- **GPU particles (M, WebGPU):** denser smoke, sparks and debris.
- **TAA with upscaling (M):** smoother edges and foliage; render below screen size and sharpen, to pay for the rest.

**Full path tracing: no** (owner agreed, 2026-12-04). Neither WebGL2 nor WebGPU gives pages the ray-tracing cores;
WebGPU ray tracing is a proposal, not shipped. Compute-shader path tracing without those cores is far too slow for
60 fps. Native games that do it need an RTX 4080/4090 class card plus upscaling, frame generation and denoising. A
desktop wrapper uses the same Chromium, so it doesn't help; only a native-engine rewrite would, and that is not
recommended. Revisit only if browsers ship ray-tracing access, and then for Ultra only.

Every Ultra item follows the Reduce flashing rules below and passes the perf flows on High unchanged (Ultra is extra,
never a cost to the tiers below).

## Phases (after or beside the owner's plan in docs/QUEUE.md)

The owner's order stands: catch-up first, then MapMaker rebuilt around parts (phases 0–6), the campaign build-out,
convergence maps, the remaining maps, and split screen. Nothing here moves ahead of it. The visual items above are
small batches that can ride beside it, once catch-up is done, when the owner picks them.

**Phase 1: WebGPU becomes the default (M–L, beside the MapMaker phases).**
1. Re-check `?renderer=webgpu` on real machines: the owner's M1 Pro, a Windows card, an iPad (S). Pictures of every
   map at High, both renderers.
2. Bring the WebGL2-only wins to WebGPU: the merged level, the static shadow cache, and our GLSL shaders written in
   WGSL (M–L).
3. Default to WebGPU where the probe passes and the frame is no slower; keep WebGL2 as the fall-back (S). Fix
   docs/PHASE1.md and docs/TECH_ARCHITECTURE.md.
4. Only then: GPU particles and GPU culling of foliage (M each).

**Phase 2: workers for what's left (M, when a profile asks).** The match is already in a worker. Next: the effects
world (ragdolls, debris), then snapshot decoding (the binary snapshot item left in QUEUE's performance batch).
SharedArrayBuffer needs cross-origin isolation headers on the site and the hub, so check it against the multiplayer
direction (docs/MULTIPLAYER_DIRECTION.md) first.

**Phase 3: streaming for large maps (L, after MapMaker phase 5 Terrain, with the owner's "one large island" goal).**
The owner said 400 m stays the cap until the small maps work great, then plan for a Far Cry-like island (Scaling 7b).
In order:
1. Spawn-first build order (queued, Scaling 5).
2. Terrain in tiles with levels of detail, past 161 × 161 points (a map format change; the Terrain workspace should be
   built with tiles in mind).
3. "Far always resident, near streamed" squares (docs/SCALING_STUDY_2026-11-15.md §1).
4. A tiled navmesh (queued as L) and interest management for the host.
5. Texture streaming (low mip first).

A 1–2 km island in the browser is realistic on desktops; on iPads only with a smaller draw distance.

**Phase 4: the desktop wrapper (M, around launch).** Electron, the same build, Steam overlay and achievements. It
shares code signing and self-updates with the queued "Signed Host Service downloads" and "Host Service installer".
The browser version keeps everything; the wrapper adds a Steam page, no tab limits and a host built in. Do it after
1.0's features are in, not before.

## Reduce flashing: rules for every new effect

Per CLAUDE.md "Accessibility" and docs/LOOK.md "Reduce flashing" (on by default):
- **Eye adaptation:** cap how bright it gets and ease it over about a second or more; never a white-out on leaving a
  tunnel. With the setting on, a smaller range.
- **Lights from muzzle flashes and explosions:** with the setting on, a steady low glow with no strobing on automatic
  fire. Brightness capped; no large saturated-red flash.
- **Lightning stays out**, as `weatherVisuals.ts` already decided. A storm may darken; it must not flash.
- **Sky, clouds and wet surfaces:** clouds can't strobe sunlight. Keep cloud-shadow edges soft and slow.
- **Water glints, wave sparkle, heat haze:** no rapid high-contrast flicker; at most one blink a second at low
  contrast with the setting on.
- Every new kind of bright moment gets a moment in the flicker check (e2e `flashing`–`flashing5`, `FLASHING_PARTS` in
  `e2e/run.mjs`) and must pass it.

## Risks

- **No GPU in CI.** Every CI frame time is SwiftShader. A visual item can pass CI and still cost 3 ms on a real card.
  Each item above needs an owner recording (M1 Pro, plus an iPad for anything on by default) before it's called done.
- **iPad memory.** Environment maps, impostor atlases, a second sky and streaming all cost GPU memory. The iPad
  already crashed on High (QUEUE Bugs). New textures go through `deviceBudget.ts`'s cap.
- **WebGPU drift.** Each WebGL2-only optimisation widens the gap. New render work should land for both, or say which
  one it skips.
- **Two renderers, two shader languages.** Until Phase 1 step 2, each custom shader is GLSL first and translated on
  WebGPU (slower to start, harder to debug).
- **Map format changes.** Weather in a match, waves, rivers and tiled terrain touch map data. Bump the format with
  migrations (docs/TECH_ARCHITECTURE.md), never by hand-editing maps (CLAUDE.md "Maps").
- **Shipped maps' look.** Lighting items 1–2 and a physical sky change every map's colours. They need before/after
  pictures for the owner, like the world grade had.
- **Scope creep against the owner's plan.** None of this should start during catch-up or ahead of the MapMaker phases
  unless the owner says "now".
