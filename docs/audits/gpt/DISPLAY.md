# Resolution changes and graphics memory

[Master list](MASTER.md) · [Findings](FINDINGS.md) · [Tested main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) · 15 December 2026

**Keep the player's chosen scale through display changes.** Standard and Performance could draw four times the requested pixels or a quarter of them depending on the direction of the move. High's post-processing retained old sizes temporarily, and its memory budget could be wrong even on a fresh launch. These are independent software WebGL tests. They establish no device frame rate or cause for an owner's hitch.

## DS01 · P1 · Display density changes can override the selected scale

For each mode, start a new page at the first device pixel ratio (DPR). Resize to 656×368 CSS pixels, change only DPR, then resize to 640×360. Read the WebGL drawing buffer. The expected size comes from [the selected mode and current DPR](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/graphicsSettings.ts#L155-L165).

| Setting | 1 → 2 actual / expected | 2 → 1 actual / expected | 1.25 → 2 actual / expected |
|---|---|---|---|
| Performance (75%) | 960×540 / 480×270 | 240×135 / 480×270 | 768×432 / 480×270 |
| Standard (`sharp`) | 1280×720 / 640×360 | 320×180 / 640×360 | 1024×576 / 640×360 |
| Auto | 1280×720 / 800×450 | 400×225 / 640×360 | 1280×720 / 800×450 |
| Native | 1280×720 / same | 640×360 / same | 1280×720 / same |

**Nine mismatches in 12 transitions.** All nine persisted through another resize on the new display. Returning to the starting DPR restored all 12. Switching again and calling the real scale setter also restored all 12. Same-DPR resizes passed. Changing DPR alone did not deliver a resize event in this emulation. In that interval Native remained at its previous size. The table measures after an observed resize, independently of that effect.

[WebGL startup](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/engine.ts#L75-L88) enables Babylon device-ratio adaptation. [The app](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L377-L385) applies the [chosen scale](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L415-L419) on startup and on settings changes. A resize only calls the engine. In Babylon 9.32.0, `Engines/abstractEngine.pure.js` lines 1197–1221 multiply the hardware scaling level by old DPR divided by new DPR. On a move from 1 to 2 this doubles both dimensions, bypassing Auto's 1.25 ceiling and changing fixed ratios.

**Acceptance for the existing renderer owner.** Give one place responsibility for the final scale, including any split-screen cap. Observe DPR changes as well as size changes. Test browser zoom, monitor moves with and without resizing, fullscreen, and switching in and out of split screen. At each transition compare the actual drawing buffer against the effective mode within one pixel per side. Record effective resolution and reason for any cap alongside the [recorded preference](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/perfRecorder.ts#L291-L301). Coordinate with the [existing render-step claim](https://github.com/Dsoto1/splitters/blob/735ad2cb2b9dd6641ad77be2ed514cd8c9096d19/HANDOFF.md#L8-L10). That work was outside the tested revision.

## DS02 · P1 · High's sample budget can go stale or underestimate the chosen buffers

Use a simulated 2 GB device, one camera, WebGL2 with four samples available and High graphics. The [small-device policy](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/deviceBudget.ts#L50-L68) allows 450 MiB overall. Its [render-target share](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/deviceBudget.ts#L117-L149) is 112.5 MiB. Ambient occlusion was off in both trials.

| Path to 1920×1080 | Samples requested | Samples reported by GL, colour / depth-stencil | Model at requested count | Same model using actual samples |
|---|---|---|---|---|
| Start at 320×180, enlarge | 4 | 4 / 4 | 118.65 MiB | 118.65 MiB |
| Start at 1920×1080 | 2 | 4 / 4 | 71.19 MiB | 118.65 MiB |

**Two causes.** [Atmosphere chooses once](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/atmosphere.ts#L317-L345). Resizing recreated full-size targets but kept four samples. Calling `highEffects` with the new dimensions recommended two. Even a fresh choice of two was rounded up here. In the instrumented repeat, both GL requests for two samples returned four via `getRenderbufferParameter(RENDERBUFFER_SAMPLES)`. The adapter reported RGBA16F and depth24/stencil8. Together their multisample component data represents 94.92 MiB at four samples. The project's estimate adds one resolved copy. Actual driver memory may differ.

**Acceptance.** Re-evaluate at a stable effective size or when crossing a budget threshold. Use supported sample counts common to both formats and verify the realized choice. Fall back to one sample with edge smoothing when necessary. Compare fresh and resized paths, upward and downward, and check a return from [split-screen overrides](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/atmosphere.ts#L380-L407). A transient second set of targets also matters during the change.

## DS03 · P1 · Repeated resizes keep many old High targets temporarily

In each of two device profiles, warm up at 320×180. For `i = 0…29`, grow to `(480 + 4i) × (270 + 2i)`, render twice, return to 320×180, render twice. Then stay still. These are live WebGL texture handles, counted at the end of each step by successful creates minus matched deletes.

| Profile | Warm | After 10 cycles | After 20 | Peak sampled | After 30 | 12 more frames | 112 more frames | After disposal |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Small memory, High, five post-process stages | 9 | 59 | 109 | 139 | 134 | 119 | 9 | 0 |
| Desktop, High, ten stages including ambient occlusion | 17 | 107 | 197 | 251 | 242 | 215 | 17 | 0 |

**The small-memory case crossed its target allowance even at these modest sizes.** In the second run, multisample renderbuffers alone went from 2.64 MiB of logical component data to a sampled peak of **200.07 MiB** at the last enlargement (596×328). After 12 additional frames back at 320×180 they still represented 174.24 MiB, then returned to 2.64 MiB by frame 112. For each live multisampled renderbuffer, multiply GL-reported width × height × samples × total colour, depth and stencil bits ÷ 8. Sum across objects and divide by 1,048,576. This excludes resolved textures and other allocations. It cannot tell us physical residency, compression, tiling or driver overhead.

**Bounded in this test.** Babylon 9.32.0 `PostProcesses/postProcess.pure.js` lines 524–554 and 655–668 cache by size and expire inactive targets after more than 100 activations. The warm counts returned, including framebuffers and renderbuffers. Disposal returned all three counts to zero. A single snapshot during a resize could be mistaken for a permanent leak. The burst can still matter on small devices.

**Acceptance.** Exercise a drag through many unique sizes, a two-size toggle, repeated fullscreen entry and rotation on a constrained device. Compare the peak with a policy that coalesces changes or limits cached sizes. Verify the last size, quality and viewport, and that disposal releases old targets. Measure driver memory or context loss separately before estimating player impact.

## DS04 · P2 · A failed preference write silently defeats a scale change

At 1440×900 CSS pixels and DPR 2, start at Auto. Reject only storage writes. Request Performance and a 30 FPS cap. Both writes threw. The frame cap took effect in memory, but the scale remained Auto at 1800×1125. Restore writes and choose Performance again. The buffer became 1080×675. The [scale setter](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/graphicsSettings.ts#L116-L138) emits an event, and the listener rereads the old preference. The [Options handler](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/frontend/frontEnd.ts#L4366-L4372) does not check the outcome. [LD05](LAUNCH.md) covers partial setup on first launch.

**Acceptance.** Keep the live choice for the session, distinguish it from persisted settings, and show when saving failed. Verify the menu, live buffer and recorder agree during failure and recovery. A normal fullscreen enter and exit with an intervening same-DPR resize passed here. Fullscreen state was verified separately from the emulated viewport change.

## Method and limits

Chromium 156.0.8078.79, Playwright, ANGLE SwiftShader and Babylon 9.32.0. Two runs on the same pinned source. Use a standalone full-viewport canvas and the actual `createEngine`, graphics settings, fullscreen functions, and the initialization and resize statements from the linked `main.ts` in a small wrapper. Set DPR and CSS viewport through Chromium emulation. Read native drawing-buffer dimensions, event counts, canvas assignments and hardware scale. The initial Auto example requested 2880×1800 before the app applied 1800×1125. This is an observed startup size, with no measurement of resident memory at that point.

For the target tests instantiate the real High `Atmosphere` with a free camera, directional light and empty scene, shadow rendering disabled. Simulate `navigator.deviceMemory` of 2 and 8 GB. Check actual post-process dimensions, draw calls, target caches, resources and GL errors. Add per-attachment queries in the second run. No context loss or GL error was observed. No match, map, physical display, production service, WebGPU workload or hardware timing was involved.
