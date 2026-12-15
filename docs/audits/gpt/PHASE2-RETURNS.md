# M01b · Ten warmed returns and retained resources

**Phase 2 · 15 December 2026 · [Status](STATUS.md) · [Active match](PHASE2-MEMORY.md) · [Original finding](AUDIT.md#finding-m01)**

**P1 investigation · High confidence in the counts and observed retaining paths.** The worker and disposed scene checks passed at the later checkpoints. A separate browser test reproduced one extra cache entry per Babylon raw texture clone. See M01b.2 for the small regression fixture. The growth of the script heap requires its own allocation comparison. The first and latest setup screens are a separate, bounded P2 finding.

This series uses [the same production client](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f) and Linux host as the active match census, Chromium 156.0.8078.79, Playwright 1.56.1 and Babylon 9.32.0. The setup and checkpoint controls below differ from the Jasper measurements.

**Ten consecutive matches completed in one tab.** Each worker reported 16 combatants on Maple Court in two teams of eight. All ten first playing checks still had incomplete prewarm. Every exit check had a completed prewarm marker and zero pending scene items. On returns 1, 3 and 6, the first post-GC check could still reach the old view, scene, HUD and transport. The second check could reach none of the sampled old match objects on any return. The first return alone fell from 185.26 to 104.81 MiB between those checks.

**The settled script heap increased across returns 2–10.** From return 2 to 10 it rose from 102.12 to 120.91 MiB (+18.79 MiB). Separately, backing storage rounded to 21.33 MiB on every second check from visit 2. CDP listeners stayed at 1,067, nodes rose by 17 and live document elements rose by eight. CDP reported five documents and five frames after each return, with one attached Playwright frame. The engine registered three scenes, five meshes, four materials, five geometries, 11 scene textures and two render targets, with no page workers after return. The loaded internal texture cache gained one entry per visit after the first. The heap drift has no established cause from a single terminal heap snapshot. Treat it as a follow-up signal. A retained match per exit is unsupported by the reachability checks.

At the 30-second checkpoint the page still held 118.83 MiB of script heap, 16.71 MiB above return 2. Listeners, nodes and loaded texture counts were unchanged from the second check on visit 10. The initial and later checks do not all have the same elapsed time. CDP queries run after the main counters and can delay the next match. Compare the second checks with one another, and use the final delay as a separate test of how much clears. A follow-up should collect comparable heap snapshots after returns 2, 5 and 10 with a fixed roster and the same delay on each, then compare constructors and retaining paths.

## Measurement boundary

The external Playwright driver runs the existing production build of `066948e` on localhost. It starts a fresh Chromium profile at `/?test=1` and reuses one page. It seeds `cs.arcade` before the front end reads preferences, then uses Custom match → Start match → Leave match each time. The setup is built-in Maple Court (`maple_court`), Team Deathmatch (`core.tdm`), explicit teams of eight, normal difficulty, one local seat, map voting off. It bypasses the editor entirely. This isolates returning to the main menu. The earlier three-match test started from MapMaker, ran Medium and exited during prewarm, so the two series have different baselines.

Headless Chromium 156.0.8078.79 runs SwiftShader with a 960 × 540 viewport and the Low graphics preference. Before page load the driver replaces `drawArrays`, `drawElements`, `drawRangeElements`, `drawArraysInstanced` and `drawElementsInstanced` with no-ops on the WebGL 1 and 2 prototypes where available. The app still assembles scenes and submits resource work. These samples cannot measure real draw costs, driver reclamation, VRAM residency, frame pacing or GPU leaks.

The driver waits for a nonempty local inventory, `playing` and a non-null `view.prewarmed`, then holds for at least 850 ms. It verifies map, population, mode and tick through the simulation worker before leaving. The start gate has timeouts in [`packages/client/src/game/session.ts`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/session.ts#L4074-L4106). The prewarm marker is set separately in `game/view.ts:2356`. It proves that routine reached its end. It does not guarantee all background uploads or promises have completed.

After the home screen reappears, target checkpoints are 0.65 s, 4.5 s and, for the final visit, 30 s. Each sample requests two CDP garbage collections before `Performance.getMetrics`, `Runtime.getHeapUsage`, `Memory.getDOMCounters` and `window.__memory.sample()`. Heap MiB is `JSHeapUsedSize / 2²⁰` for the page. CDP node counts include more than live elements. The app counts elements in the main document and estimates texture sizes from Babylon’s loaded cache. These are separate measures.

Weak references track each match’s exposed hooks, view, scene, transport, local state, HUD, input, audio, a geometry and a mesh when present. Additional CDP prototype queries count scene instances, documents and element wrappers at baseline and selected returns. Probe object groups are released. A weak map records the first observation of detached wrappers, without owning the objects. Repeated GC changes normal lifetime and a single run cannot establish a universal memory bound.

## Return measurements

| Visit | Early heap MiB | Heap MiB | Backing storage MiB | Listeners | CDP nodes | Documents | Elements | Effects | Textures |
|:--|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Pre-match | — | 44.6 | 17.4 | 96 | 2,528 | 1 | 953 | 3 | 11 |
| 1 | 185.3 | 104.8 | 21.3 | 583 | 5,489 | 5 | 1,007 | 168 | 13 |
| 2 | 102.1 | 102.1 | 21.3 | 1,067 | 8,333 | 5 | 1,008 | 171 | 14 |
| 3 | 177.9 | 105.7 | 21.3 | 1,067 | 8,338 | 5 | 1,010 | 171 | 15 |
| 4 | 108.8 | 109.0 | 21.3 | 1,067 | 8,339 | 5 | 1,011 | 172 | 16 |
| 5 | 111.4 | 111.4 | 21.3 | 1,067 | 8,339 | 5 | 1,011 | 172 | 17 |
| 6 | 191.1 | 112.3 | 21.3 | 1,067 | 8,342 | 5 | 1,012 | 172 | 18 |
| 7 | 114.0 | 114.2 | 21.3 | 1,067 | 8,344 | 5 | 1,013 | 172 | 19 |
| 8 | 116.5 | 116.6 | 21.3 | 1,067 | 8,346 | 5 | 1,014 | 172 | 20 |
| 9 | 119.3 | 119.3 | 21.3 | 1,067 | 8,348 | 5 | 1,015 | 173 | 21 |
| 10 | 120.7 | 120.9 | 21.3 | 1,067 | 8,350 | 5 | 1,016 | 173 | 22 |
| 30.0 s later | — | 118.8 | 21.3 | 1,067 | 8,350 | 5 | 1,016 | 173 | 22 |

The early column is the first post-GC heap reading. The other columns describe the second checkpoint on the same visit unless labeled otherwise. Backing storage comes from CDP’s separate `Runtime.getHeapUsage` call. Effects are cache entries in `engine._compiledEffects`. Textures are entries in the loaded texture cache.

## Reachability checks

| Visit | Scene instances / disposed | Detached element wrappers | Initially seen at baseline | First seen on return 1 | First seen on return 2 | First seen on return 5 | First seen on return 10 |
|:--|--:|--:|--:|--:|--:|--:|--:|
| Pre-match | 3 / 0 | 2 | 2 | 0 | 0 | 0 | 0 |
| 1 | 3 / 0 | 349 | 2 | 347 | 0 | 0 | 0 |
| 2 | 3 / 0 | 739 | 2 | 347 | 390 | 0 | 0 |
| 5 | 3 / 0 | 740 | 2 | 347 | 0 | 391 | 0 |
| 10 | 3 / 0 | 697 | 2 | 347 | 0 | 1 | 347 |
| 30.0 s later | 3 / 0 | 697 | 2 | 347 | 0 | 1 | 347 |

CDP prototype queries count JavaScript wrappers in the main world, a subset of DOM nodes. The columns on the right report when a detached wrapper first appeared in these selected queries. Observation time is not creation time.

## Match verification

Each exit sample used the worker’s combatant count for the population check. Client avatar count can differ. Prewarm duration and exit tick describe this shared test environment. They should not be used to compare startup performance.

| Match | Tick at exit | Warm at first playing check | Prewarm reported ms | Avatars | Pending items at exit |
|:--|--:|:--|--:|--:|--:|
| 1 | 7,902 | No | 90,486 | 14 | 0 |
| 2 | 8,919 | No | 71,118 | 16 | 0 |
| 3 | 6,402 | No | 69,679 | 14 | 0 |
| 4 | 6,135 | No | 95,098 | 16 | 0 |
| 5 | 7,590 | No | 85,067 | 14 | 0 |
| 6 | 5,360 | No | 59,093 | 15 | 0 |
| 7 | 5,314 | No | 58,686 | 16 | 0 |
| 8 | 4,351 | No | 45,799 | 16 | 0 |
| 9 | 2,999 | No | 33,491 | 16 | 0 |
| 10 | 3,504 | No | 38,714 | 16 | 0 |

## M01b.1 · Custom match retains its first and latest screens

**P2 · reproduced in the browser · high confidence for this build · small, bounded cleanup.** A separate fresh page visited Custom match and clicked Back ten times, without launching any match. A weak reference to each `.screen.play` root allowed a direct test of which screens survived. Every checkpoint requested two GCs. This reproduced the document and listener jump without involving a game scene. The exact intermediate peaks can vary with load.

| Menu-only checkpoint | Screens still reachable | CDP listeners | CDP nodes | Documents | Live elements |
|---|---|---:|---:|---:|---:|
| Home | None | 102 | 2,530 | 1 | 953 |
| Return 1 | 1 | 589 | 5,444 | 5 | 954 |
| Return 2 | 1 and 2 | 1,065 | 8,227 | 5 | 954 |
| Return 10, early | 1 and 3–10 | 4,634 | 28,952 | 5 | 954 |
| After another pause | 1 and 10 | 1,065 | 8,227 | 5 | 954 |
| After removing the reduced-flashing listener | 10 | 580 | 5,386 | 5 | 954 |
| After clearing the panel reference | None | 96 | 2,545 | 5 | 954 |

The delayed check waited another 2.5 seconds plus the standard 0.6-second settle interval. The two interventions were sequential, in that disposable tab only. CDP confirmed the single `tiletrigger:reduce-flashing` window listener and removed it. The first screen became collectible. Then `window.__front.setupPanel = null` released the tenth. The two interventions together removed 969 counted listeners and 5,682 nodes while the live element count stayed flat. The page script heap changed by just 0.15 MiB across those two checks. This is a cleanup opportunity, with no evidence here that it explains a large session slowdown. The four additional CDP documents persisted through both interventions, so those counters alone cannot identify retained match documents.

In [`frontEnd.ts`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/frontend/frontEnd.ts#L1943-L1954), `FrontEnd.arcade` registers the one-time accessibility listener at lines 1943–1951 in the same scope that creates the map browser. It also saves the [current setup panel](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/frontend/frontEnd.ts#L2295-L2304). `go` replaces the visible contents at line 819. [`docs/PERF_MAPMAKER_TRACE_2026-11-15.md`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/docs/PERF_MAPMAKER_TRACE_2026-11-15.md#L328-L334) already notes one retained latest panel and a separate fullscreen-footer fix. This control adds evidence for the first panel and separates the delayed spike from both long-lived references.

**Follow-up.** Move the preference callback into a module-level function, preserving updates to `html.calm`. Release the obsolete panel reference when leaving the setup screen, including the transition via a match, while keeping pause setup working. Repeat both paths and require no old setup screens after the delayed collection. Check Back, re-entry, gamepad hints and reduced flashing toggled both inside and outside Custom match. Keep the rapid-return peak as a separate observation.

## What the final heap contained

The complete terminal snapshot after the late return contained 3,009,507 nodes. The local parser traversed strong edges from the roots, excluding weak and shortcut edges and labeled WeakMap key/value relationships. The following shortened paths explain reachability. They do not assign a retained byte total to each root.

- **Five documents resolved.** One HTML document and four XML documents were present. All four XML paths run through Blink’s `SVGImage → IsolatedSVGDocumentHost → Page → LocalFrame → Window → XMLDocument`. The four additional frames belonged to isolated SVG image documents. There was one attached Playwright page frame throughout.
- **Setup screen.** `Window → __front → setupPanel → div#match-setup` confirms the menu’s direct ownership of one setup panel. Of 697 detached wrappers at the late query, 689 were under `div.screen.play` roots. Of the 697, 347 were first observed detached on visit 1, 347 on visit 10, two at baseline and one on visit 5. The separate menu-only control identifies the paths for the first and current screens.
- **Loaded textures.** A path through `Window → __deviceBudget → closure context → engine → _internalTexturesCache` reached 22 entries. Slots 0–11 also had texture-wrapper links. Slots 12–21 were distinct internal objects with no incoming strong links observed except the cache array and its backing store. Each had an empty URL, no retained upload buffer or view, mipmaps enabled, a ready flag and `_hardwareTexture → _webGLTexture → WebGLTexture`. The trace therefore isolates a recurring category of retained WebGL handles. The path through the budget hook does not imply the hook created the entries or that removing the hook would release them.

The engine’s cache estimate went from 10.1 MiB after visit 2 to 10.8 after visit 10. It stayed 10.8 at the late check. The game rounds to tenths using dimensions, format and mipmap assumptions in [`packages/client/src/memoryReadout.ts`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/memoryReadout.ts#L62-L115). This is independent of the script heap change. A handle count does not by itself measure memory resident on the graphics device.

## M01b.2 · P2 · Cloning the ripple texture leaves one extra WebGL texture in the engine cache

**Confirmed in a warmed match and a standalone Babylon.js control · high confidence · limited measured size.** The ten-match rise is consistent with this path. The separate provenance run pinpointed the allocation. It opened one new tab with the same map, graphics, teams and draw suppression. WeakMap records associated Babylon texture factories and cache insertions with stack strings, IDs and wrapper observations. The worker reported 16 combatants, tick 2,999, playing, prewarm complete and zero pending scene items at exit.

- In the separate trace, the engine began with 11 loaded entries. The two render targets were 4 × 4 sinks. A 128 × 64 dynamic environment texture with an owning wrapper accounted for one of the two additional entries at home. The other was the raw ripple clone’s abandoned internal texture.
- [Maple Court has one water volume](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/maps/maple_court.json#L6916-L6929). The observed route was [GameView.buildMap](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/view.ts#L2077) → `ScenarioVisuals.build` → `create` → [water → liquidMat → ripples](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/scenarioVisuals.ts#L1668-L1748). Low uses the fallback surface at line 1685. Line 1745 creates a 128 × 128 mipmapped RGBA `RawTexture`. Line 1713 calls `tex.clone()` so the new wrapper can scroll and scale independently.
- In the [locked version](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/pnpm-lock.yaml#L141), [Babylon.js 9.32.0 RawTexture](https://unpkg.com/@babylonjs/core@9.32.0/Materials/Textures/rawTexture.js) calls `createRawTexture` at line 44. Lines 69–76 of `clone` construct a second wrapper with null data, creating a fresh internal texture. [The WebGL factory](https://unpkg.com/@babylonjs/core@9.32.0/Engines/Extensions/engine.rawTexture.pure.js) uploads and caches it at lines 174–203. The clone then replaces its internal pointer with the original’s and increments the original’s reference count, leaving the temporary internal in the cache.
- In that run ID 52 was the original, at two references with data. ID 53 was allocated inside `RawTexture.clone`, with null data, one reference, source 3 (Raw), format 5 (RGBA), type 0, mipmaps on, empty URL and a WebGL handle. ID 52 left the cache. ID 53 had no observed wrapper or release and remained at slot 12 through both post-exit checks. These IDs are local to the provenance run. The ten-match snapshot shows the same shape for its ten extra entries. That snapshot alone cannot identify each allocation site.

**Independent regression fixture.** A fresh, separate Chromium WebGL2 context imported the installed engine, scene and texture modules only. No game or draw override ran. On a single engine, each row created one scene and one 128 × 128 mipmapped RGBA base texture. After making copies, the fixture disposed every wrapper including the base, then the scene. IDs below belong to this fixture.

| Copies per scene | Cache before | After wrapper disposal | After scene disposal | New IDs left in cache |
|---|---:|---:|---:|---|
| 0 clones | 0 | 0 | 0 | None |
| 1 clone | 0 | 1 | 1 | 2 |
| 4 clones | 1 | 5 | 5 | 4–7 |
| 10 clones | 5 | 15 | 15 | 9–18 |
| 4 independent textures | 15 | 15 | 15 | None |

The extra entries were ready internal textures with one reference and WebGL handles. At four bytes per texel with the readout’s mip approximation, each costs about 85.3 KiB, or 0.83 MiB for ten. This small observed leak does not establish the cause of the 16.71 MiB delayed script-heap delta. The control establishes a cost per clone on this dependency and backend. Other maps, quality tiers and rendering backends need their own checks.

**Suggested repair and acceptance · Small local change or moderate dependency work.** Verify a Babylon version that avoids the unused allocation, or give each fallback surface a separately owned texture from the same ripple pixels while preserving independent UV scale and scrolling. Keep the engine cache intact. For a dependency fix, require zero extra IDs on every fixture row after disposal. For an application workaround, keep the unmodified clone fixture as the upstream reproduction and require the replacement path to return to its starting count. Repeat ten warmed Low matches and check that no new ownerless 128 × 128 raw handle survives each return. Include multiple fallback surfaces and a dry map, then visually check independent flow, scale and shaded-water tiers with real drawing enabled.

## Where to test this resource path

A read-only scan of the 90 tracked top-level `maps/*.json` documents at the measured revision found 34 files matching at least one predicate below. This is a source inventory of candidate fixtures. Some files are test maps. Counts overlap across columns and exclude nested paths, map expansion, river construction and editor refreshes. They cannot predict live allocations.

| Raw entity predicate | Files | Entities | Candidate control |
|---|---:|---:|---|
| `kind === 'water'` without a lake flag | 32 | 95 | `maple_court` has one. `sunken_kingdom` has ten. |
| `kind === 'block'` with `field` truthy and `behaviour === 'solid'` | 5 | 12 | `express_lobby` and `serene_city` have four each. |
| `kind === 'zone'` with explicit gravity other than 1 | 3 | 5 | `halcyon_station` and `obsidian_orb` have two each. |

[WaterVisuals.shaded](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/waterVisuals.ts#L251-L253) selects the shader above Low. [ScenarioVisuals](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/scenarioVisuals.ts#L1657-L1719) also calls `liquidMat` for unshaded lakes and rivers. Its [pattern helper](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/scenarioVisuals.ts#L1768-L1795) clones 64 × 64 raw textures for [field bands](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/scenarioVisuals.ts#L1800-L1815) and [gravity motes](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/scenarioVisuals.ts#L1845-L1859). The pattern paths are source-supported candidates only. A focused test should preserve each surface’s independent scale, scroll rate and wrap state while checking internal texture identity and disposal. Compare Low with Medium on the same map, then exercise fields and gravity zones separately. St. Jasper’s has none of the three raw signatures. This small Low-path resource issue cannot explain the large Medium Jasper readings.

## Existing cleanup and scope

The exit path is visible in [`packages/client/src/game/session.ts`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/session.ts#L2878-L2949). It closes transport, aborts listeners, disposes the view, replaces test hooks and empties the two scoreboards. [`game/localTransport.ts`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/localTransport.ts#L569-L600) also removes simulation hooks and terminates the worker. [`game/view.ts`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/view.ts#L7580-L7612) disposes the scene and scrubs callbacks from ready effects via [`effectScrub.ts`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/effectScrub.ts#L13-L26). A compiled-effect count can remain elevated without retaining each match scene.

The published five-round Iron Maw Test measurements in [`docs/PERF_EDITOR_IDLE_2026-11-24.md`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/docs/PERF_EDITOR_IDLE_2026-11-24.md#L82-L126) and ten plain Iron Maw matches in [`docs/PERF_MAPMAKER_TRACE_2026-11-15.md`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/docs/PERF_MAPMAKER_TRACE_2026-11-15.md#L286-L345) are useful context. They used other maps, builds, session conditions and sampling rules. Compare the direction within each series. For the next acceptance run, repeat with actual rendering on target hardware. Include both early exits and fully warmed exits, a fixed roster, the main menu alone, and MapMaker Test/Back as separate routes. Record textures by identity, creation stack, dimensions, disposal, references and engine cache membership at the delayed check. Keep GPU-process and device memory counters separate from page heap and the cache estimate.
