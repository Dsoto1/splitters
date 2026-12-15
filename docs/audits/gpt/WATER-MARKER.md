# WM01 · Idle water effects draw a white ring and cube at world zero

**15 December 2026 UTC · [Tested main](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1) · [Master list](MASTER.md)**

**Reproduced in isolation.** With no splashes alive, the renderer drew a soft white ring with a small pale cube at its center. A splash elsewhere made both disappear at a fixed camera position. This is a strong match for the reported mark in grass beside a concrete path. The screenshot alone cannot establish its draw calls, exact build or what changed during movement.

## Why it appears

[The scene supplies liquid bounds](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/scenarioVisuals.ts#L247) and [warms the effect for four seconds](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L2238-L2239). [WaterFx](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/waterVisuals.ts#L797-L846) creates a one-meter disc and a seven-centimeter cube at the origin. Both meshes stay active. [After warm-up](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/waterVisuals.ts#L941-L979) an empty batch sets its thin instance count to zero. Babylon 9.32.0 then draws the base mesh itself. The [soft ring texture](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/waterVisuals.ts#L1001-L1015) peaks at radius 0.41 m.

**Location check.** On [St. Jasper’s](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/maps/st_johns.json), a read-only [loadMap](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/map/validate.ts#L127-L133) puts (0, 0, 0) on the ground about 0.31 m beyond the edge of the five-meter concrete path `osm_738246769_5`. The sole water entity is at (172, 0, 21.5). At z = 0 the [terrain height](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/map/terrain.ts#L313-L327) goes from +1.6 mm to −1.6 mm between x = −0.4 and +0.4 m. That surface could hide part of the ring. The nearest authored pickup is 18.72 m away. The nearest authored pickup is 18.72 m away. No map edit is indicated.

## Evidence and acceptance

Two fresh Chromium 156.0.8078.79 WebGL2 SwiftShader runs produced identical observations and zero GL errors. Isolate the unchanged WaterFx class and texture helper in an otherwise empty 720 × 440 scene. Look from (2, 1.6, −1.7) at zero, add a hemispheric light, use a dark background and advance the clock manually. Count actual WebGL calls and pixels with red above 45/255 after shader readiness. No gameplay session or production server was used.

| Condition | Ring / drop submission | Bright pixels |
|---|---|---:|
| No liquid, before initialization | None | 0 |
| During 1,000 ms test warm-up | One parked instance each | 0 |
| Idle after warm-up | Two ordinary draws, 72 / 36 indices | 4,049 |
| Splash at (9.5, 0, 9.5), strength 0.4, age 60 ms | 1 ring / 8 droplets instanced offscreen | 0 |
| Same splash at 930 ms | 1 ring offscreen / ordinary cube at zero | 234 |
| Same splash at 1,430 ms | Two ordinary draws | 4,049 |
| Disable ring, then disable both | Cube alone, then neither | 234, then 0 |

**Suggested review by Lane B’s client effects owner.** Coordinate with the RawTexture lifetime work in the same file. These are separate acceptance checks. After warm-up require each empty batch to submit no geometry. Test the two batches independently, a fresh splash after idle, camera movement across zero, and a dry scene. Keep valid effects visible at their real positions and verify the warm-up still compiles the intended variants. The tested water source and map were unchanged through [later main](https://github.com/Dsoto1/splitters/commit/43d6a48fc7054d708ec0a5efc022886d4926d456).
