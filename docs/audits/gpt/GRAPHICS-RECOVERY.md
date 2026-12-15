# Graphics recovery after a lost context

[Audit status](STATUS.md) · [Main at 3a2b25e944](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1)

**Restore merged props and shadow geometry first.** After two simulated recoveries the engine still counted eight placed copies as drawn while requesting only zeros for their positions. Character fallback also has a gap when a previously hidden body comes into view before its textures finish rebuilding.

## GR01 · P1 · Merged props and static shadow proxies lose their geometry

The [game view](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L2042-L2076) and [backdrop](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/backdrop.ts#L487-L498) enable merging by default and pass false for retaining merged vertices. [Eligibility](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/propBatches.ts#L364-L370) includes static opaque models within the vertex limit, even below eight copies. The project's [earlier measurements](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/PERF_PROPS_2026-11-23.md#L95-L112) recorded 1,101 merged copies on St. John's and 280 on Maple Court. Those historical counts establish use of this path. Current map coverage remains unmeasured.

The [prop builder](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/propBatches.ts#L558-L591) clears Babylon's CPU geometry cache and repopulates the selected index list. [Shadow proxies](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/shadowProxy.ts#L149-L163) clear both. In Babylon 9.32.0, Geometry._rebuild recreates the index buffer from that list. Buffer._rebuild requests only the original capacity when vertex data is gone. ThinEngine fills that allocation with zero bytes.

### Isolated application test

Use an opaque frozen unit box and eight placements in one square. Build the real PropBatches and a separate one-box shadow proxy. Record the position and index payloads passed to WebGL bufferData. Signal loss, invoke Babylon's buffer rebuild, signal restoration and run stationary and moved-camera batch updates. Repeat once.

| Geometry | Initial position bytes | Position payload after each restore | Indices supplied after restore |
|---|---:|---|---:|
| Original box | 288 | Original hash | 36 of 36 |
| Eight merged copies | 2,304 | All zero | 288 of 288 |
| One shadow proxy | 288 | All zero | 0 of 36 |

The proxy still reported 36 indices. [GameView restoration](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L5565-L5571) rebuilds impact data and [the shadow depth cache](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/atmosphere.ts#L712-L715). Neither regenerates these meshes. Camera movement [normally changes only index selection](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/propBatches.ts#L487-L496). Keeping CPU data in both controls preserved the hashes. Explicitly calling the existing [cell builder](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/propBatches.ts#L521-L546) and [proxy builder](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/atmosphere.ts#L549-L581) on their retained sources also recovered every original position and index hash.

**High confidence, moderate implementation cost.** Regenerate live cells, including the backdrop, and static proxy batches on restore. Invalidate the depth cache after rebuilding. Avoid relying on camera movement or permanently retaining all duplicated vertex arrays. Budget the temporary memory and work on large maps. Acceptance requires matching positions and indices after two losses while stationary and during level changes, correct shadows and no duplicate mesh growth. Check unaffected thin instances and the merge-disabled path.

### GR01 · Independent pixel check across two losses

I reproduced the geometry failure in a standalone WebGL2 scene using Chromium 156.0.8078.79, ANGLE SwiftShader and Babylon 9.32.0. The scene ran on software WebGL without a game session. It used the [client's WebGL options and reverse depth](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/engine.ts#L77-L88), with the [GL state cache](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/glStateCache.ts#L205-L223) on and off. It loaded no map or user data.

Use a 192 × 64 canvas, a black background and an orthographic camera spanning six by two world units. Place identical white squares 1.3 units wide, each with four vertices and six indices, at the centers of the three columns. Build two through [PropBatches.buildCell](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/propBatches.ts#L521-L590) using one synthetic copy per cell. Keep the first cell's data and use the [game's discard setting](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L2044-L2048) on the second. Generate the third through [buildShadowProxies](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/shadowProxy.ts#L133-L166), hide its source and expose the normally shadow-only geometry to the camera with the same unlit material. This last step tests whether that geometry can draw. It does not measure actual shadow appearance.

Force loss and restoration with `WEBGL_lose_context`, wait for Babylon's restore notification, sample, reapply the second mesh's indices with `showLevels`, sample again, then rebuild from source and repeat the loss. Cross both state-cache settings with both proxy policies. For each stage wait for scene readiness, render eight frames, read back RGBA immediately after each render and count pixels with red above 128 per column.

| Stage | Data kept | Merged prop with data discarded | Proxy with data discarded | Proxy with data kept in paired run |
|---|---:|---:|---:|---:|
| Before loss | 1,760 | 1,760 | 1,760 | 1,760 |
| After either restore | 1,760 | 0 | 0 | 1,760 |
| After refreshing prop indices | 1,760 | 0 | 0 | 1,760 |
| After explicit regeneration | 1,760 | 1,760 | 1,760 | 1,760 |

Both runs agreed on all 224 readbacks per run. Every sample counted three active meshes. Drawing the discarded proxy produced `INVALID_OPERATION` (1282, insufficient buffer size) on the 64 affected samples per run. Keeping its data removed those errors while the merged prop still vanished silently. Rebuilding both from their sources recovered every pixel in the table. **A restore notification, active mesh counts and a clean GL error check together can miss lost scenery.**

Use a retained-data control and a real render check during acceptance. Compare the visible image and a shadow target separately. Keeping all vertex arrays indefinitely has a memory cost. A rebuild path must also handle changed detail levels, removed objects, a second loss and scene shutdown while it is running. Hardware incidence and time to recover remain open.

## GR02 · P2 · Reappearing characters can lose their fallback

[Body readiness](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/contextLosses.ts#L74-L82) ignores disabled meshes. [Polling ends](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L5577-L5586) when no active avatar is waiting. In crowds [above 24 poses](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L4434-L4441), the view can disable a whole avatar. [Reentry](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L4643-L4660) enables it again and selects the capsule using the old flag. [Pool reuse and late creation](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L5506-L5539) also turn the capsule off. The [existing test](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/test/contextRestore.test.ts#L70-L94) re-enables the hidden mesh and makes its map ready before checking it again.

Hold one blocking albedo texture's URL rebuild callback. Exercise the real view callbacks and 30 subsequent avatar update samples, including three [poll opportunities](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L4474-L4478). Call Babylon PBRMaterial.isReadyForSubMesh at each sample.

| Timing | Samples blocked at the texture | Samples with fallback |
|---|---:|---:|
| Visible throughout | 30 | 30 |
| Culled during restore, then visible | 30 | 0 |
| Hidden while waiting, then visible | 30 | 0 |
| Reused from pool after restore | 30 | 0 |
| Character delivered after restore with a pending map | 30 | 0 |
| Map already ready | 0 | 0 |

In all four missed cases the report declared recovery. Releasing the callback made the body eligible. A continuously visible body kept its capsule past 60 seconds. The [first recorded result](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/contextLosses.ts#L36-L43) remained the timeout snapshot by design. A second loss before the first body finished left the first report saying it was still coming back even after the second recovered.

**High confidence in the fallback logic, moderate cost.** Recheck body readiness on visibility changes, pool checkout and attachment after a restore. Allow pending bodies to resume checks independently of the report deadline. Preserve intentionally hidden meshes and first-person masks. Mark interrupted reports as superseded. Require uninterrupted fallback for a visible blocked body until readiness, including after a second loss. Test slow uploads and permanent failures.

## GR03 · P3 · Temporary texture wrappers accumulate and downgrade accounting goes stale

For one synthetic character map, replay a 2,048 px mip chain through [character capping](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characterTextures.ts#L181-L211), Babylon's URL texture rebuild and its proxy swap. Repeat three times. The [device policy](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/deviceBudget.ts#L222-L244) correctly stepped the simulated iPad's uploads from 1,024 to 512 px after loss. Desktop character uploads stayed at 1,024. Two installs created one budget timer on the capped device. The reduced cap persisted after the match.

On both profiles Babylon held one cached texture, while the [character registry](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characterTextures.ts#L146-L173) grew from one to four keys. The three temporary wrappers were still referenced after Babylon removed them from its cache. [Manager disposal](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characterTextures.ts#L471-L487) cleared the registry. Babylon's swap moved the hardware handle while the original texture still reported width 1,024. The capped device's estimate stayed at 1.3 MB for the test format despite the smaller upload.

**High confidence in object counts, moderate confidence in device impact.** Track live texture identities across swaps and account from actual mip dimensions. Avoid disposing a shared handle while dropping old registry keys. Moderate cost. Require a stable registry after three cycles, correct dimensions and a clean final disposal. The test establishes retained references within a match. GPU allocation and heap size remain unknown.

## GR04 · P3 · A hidden tab can miss the recovery warning

The [watchdog](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/crashReport.ts#L42-L50) checks visibility once at 20 seconds. Dispatch a WebGL loss, expire its timer while hidden and return to the foreground without a restore. The synthetic panel received no offer and no timer remained. Visible loss produced one offer, repeated loss replaced the timer and restoration cancelled it. [The application](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L377-L383) watches canvas events, so the timer also stops before successful engine rebuilding has been established.

**High confidence, small change.** Count visible waiting time, resume while a loss remains open and clear the watch on engine recovery. Verify one offer after 20 visible seconds, none after successful restoration and no duplicate listeners. Keep reporting voluntary.

## GR05 · P3 · WebGPU startup failure retains the abandoned engine

[Renderer selection](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/engine.ts#L47-L88) only enters the WebGPU branch when explicitly requested. That same condition bypasses the [four-frame survival probe](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/engine.ts#L18-L39). Default and unsupported cases selected WebGL2. In a separate test using Babylon's WebGPUEngine, let adapter discovery succeed and reject device creation. The fallback selected a fresh WebGL canvas, while EngineStore retained one additional WebGPU engine pointing at the old canvas. Direct disposal of that partially initialized engine threw before unregistering it.

**High confidence for the simulated failure, limited to opt-in startup.** Decide whether forced mode should run the probe. Use a cleanup path verified against partial initialization in the pinned Babylon version. Moderate cost with a dependency on engine lifecycle behavior. Test support failure, device rejection, immediate loss and successful startup. Require only the chosen engine and canvas to remain registered.

## Scope of the application tests

Node 24.22.3 and TypeScript 5.9.3 loaded the pinned modules and selected view methods in memory. Babylon 9.32.0 NullEngine supplied scenes, observables, geometry and material checks. The geometry test ran ThinEngine's real buffer conversion against a recording endpoint. Controlled doubles supplied timing, visibility decisions, avatar animation, texture delivery, decoding, device responses and unrelated view services. The application tests used no game startup, map assets or device measurements. The reported frame samples are controlled logic calls. Scene disposal removed the tested view observers.
