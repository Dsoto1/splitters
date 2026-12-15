# Async model ownership after replacement and failure

[Audit status](STATUS.md) · [Inspected main at 3a2b25e944](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1)

**Check late characters and failed city tiles first.** In AS5 a character finishing during retirement left a live animation observer, a skeleton and an animation group after its mesh was gone. Ten redraws with one unavailable tile left ten untracked roots in a live Babylon scene. Each held a mesh after an empty map replaced the content and the city renderer was disposed. When the missing file became available on retry, the same test left zero. The other failures involve prop loading, the thumbnail queue and scene teardown. These paths are separate from [M02](M02.md).

The probes executed the pinned TypeScript callbacks with controlled input and real Babylon 9.32.0 objects. They did not start a game or render frames. Confidence is high in the reproduced behavior under those conditions. Frequency on real maps, user-visible pixels, retained bytes and timing impact remain unknown.

## AS1 · P1 · A failed tile leaves other copies outside the map lifecycle

[MapMaker](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/editor/editorView.ts#L662-L666) and [play](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L1991-L1998) both use [CityVisuals](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/cityVisuals.ts#L25-L62). Each tile is instantiated in the scene before the collective wait finishes. Positioning, ownership and the stale-build check happen only after every tile succeeds. One rejection bypasses all three and `setMap` converts it to fulfilled readiness.

| Two-tile replacement | Observed result |
|---|---|
| Both succeed | Early sibling enabled at origin while waiting, then placed at (64, 2, 15). Cleanup left zero. |
| Empty map supersedes a pending build, both old requests succeed | The generation check released both old copies. |
| One fails before or after its sibling loads | Previous map still present. Successful new copy remained at origin after city cleanup. |
| One fails after replacement or explicit city disposal | Same untracked copy survived. Full scene disposal released it. |

The repeated test shared the successful file across all ten redraws. The failing file started three times per redraw. Untracked roots increased by one each time. A failed request can therefore compound across edits even with working asset caching.

**Next step.** Give each build ownership of every copy immediately. Keep staged copies disabled until positioned. Retire them on supersession, failure or disposal, including siblings that finish later. Expose failure separately from completion so [the loading gate](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L4156-L4162) can keep progressing. Require zero untracked copies after all four orderings and the ten-redraw test. Keep previous-map visibility an explicit decision during replacement.

## AS2 · P1 · One unavailable prop can produce many unhandled rejections

[createPropNode](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/propVisuals.ts#L34-L47) creates two promise branches for the same result. One feeds [propLoaded](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/propVisuals.ts#L93-L99) and the other parents the copy. Both propagate rejection. [SpawnGate](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/spawnView.ts#L60-L78) observes only the first branch for selected roots.

| Injected failure | Loader starts | Unhandled promise rejections |
|---|---:|---:|
| One direct copy, including removal before failure | 3 | 2 |
| One direct copy observed by SpawnGate | 3 | 1 |
| Eight direct copies sharing one file | 3 | 16 |
| One static copy with no batch, unobserved / observed | 6 | 2 / 1 |

[MapMaker uses direct copies](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/editor/editorView.ts#L1212-L1220). On the [static fallback path](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/models.ts#L149-L175), a failed merge becomes a missing source. The direct fallback can retry the same file after the [failed load is evicted](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/models.ts#L78-L112). That explains six starts in this fixture. In the positive controls, a fresh ask recovered, and a successful load following removal left no model root.

**Next step.** Give setup and readiness one terminal result, observe its rejection even when nobody waits, and preserve failure information for callers. Distinguish unsupported merging from failed download. Verify zero unhandled rejections, one diagnostic per failed file, bounded retries and a functioning later retry. The counts above are native Node events under forced failure. They do not estimate browser errors in normal play.

## AS3 · P1 editor · A rejected thumbnail prevents unrelated work

[One editor instance](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/editor/editorApp.ts#L430-L434) shares [a serial queue](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/frontend/modelThumbs.ts#L75-L127) across [uncached palette pictures](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/editor/paletteBuilder.ts#L743-L775). The error handler deletes the cache entry but leaves a rejected queue tail. A failed picture and six further requests all rejected with the original error. The queued model, later model, tile, mount, map and retry never started. An existing cache hit and a fresh instance still worked. All seven requests succeeded in the no-failure control.

There is a second cleanup gap. [Mount thumbnails](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/frontend/modelThumbs.ts#L179-L205) enter their cleanup block only after both body and tires load. Tire failure stranded the body in the thumbnail scene. Success, body failure and a simulated final rendering failure left zero model roots.

**Next step.** Preserve each caller's rejection and advance the queue through a separately recovered promise. Start cleanup ownership at the first acquired model. Test mixed picture types, deduplication, retry and a missing tire file.

## AS4 · P2 · A completed load can register an empty root after scene disposal

[The scene guard](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/sceneGone.ts#L10-L15) frees the late container and returns it. [Instantiation](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/models.ts#L417-L431) continues after its await. In-flight, cached and newly delivered post-close containers all yielded a new live transform in a disposed scene with zero child meshes. The live-scene control had one child mesh. In the city test, [scene-only teardown](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L7710-L7738) left one new transform. Retiring the city owner first left zero.

**Next step.** Invalidate build owners before closing the scene and check scene lifetime after awaits before creating nodes. Define a handled cancellation outcome for consumers so early departure neither stalls readiness nor creates another rejection. The observed empty root alone cannot establish continued reachability after garbage collection or GPU retention.

## AS5 · P1 · Late character creation can outlive avatar retirement

A retired avatar can acquire an animator **after its animator cleanup step has passed**. In the controlled failure, Babylon removed the avatar root, placeholder, body mesh and body material. The scene still held one skeleton and one animation group. A subsequent animation notification still called the retired animator. Invoking the missed animator disposal released both resources and stopped further callbacks.

### When the gap opens

A [change of look](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L4541-L4551) or [departure](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L4875-L4879) retires the old avatar. With the default [deferred cleanup](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L5711-L5747), the view disables its root immediately and queues three steps. It tries to pool the animator, disposes any remaining animator, then destroys the tree. A [pending character](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characters.ts#L321-L335) can receive its [build turn](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L1463-L1474) after the frame's [retirement work](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L4472-L4475). The [completion callback](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L5523-L5539) accepts a disabled root until step three. It then attaches a new animator to the old avatar.

| Character completes | Animator created | Skeleton, clip and callback left after draining |
|---|---|---|
| Before step one or between steps one and two | Yes | 0 each |
| Between steps two and three | Yes | 1 each |
| After step three or after a synchronous flush | No | 0 each |

A promise callback cannot interrupt one synchronous [queue run](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/frameSpread.ts#L13-L48). It can run between frames. The test forced the [1.5 ms budget](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L541-L541) to expire at each boundary. A separate burst test put the pending avatar second and exhausted the budget by the first time check. With 27 retirements, the minimum share of 81 steps rounded up to five. That left the second avatar waiting only for tree disposal. With 26 or 34 retirements, the minimum was four or six steps and both controls passed. These inputs demonstrate reachability under the scheduler. Actual frequency remains unknown, especially for a single pending avatar whose first two steps do little work.

[Tree disposal](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/disposeTree.ts#L11-L32) stops animations targeting descendants and disposes nodes recursively. The animator [registers the scene observer](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/characterAnimator.ts#L607-L613) and [removes it on disposal](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/characterAnimator.ts#L3387-L3396). That path also invokes the character's [clip and owned resource cleanup](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characters.ts#L541-L547), including the [NPC skeleton](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characters.ts#L396-L398).

**Accumulation control.** Repeat the two-step cut ten times in one scene. Drop test references to each finished avatar, drain the queue, and notify the scene once per cycle. Counts of registered skeletons, animation groups and callback invocations per notification each rose from 1 to 10. Repeating the forced 27-avatar schedule gave the same result. The one-step and three-step cuts and the 26- and 34-avatar schedules all stayed at zero. Full scene disposal emptied the skeleton and animation group lists. Two runs matched. A separate ten-cycle positive control let the character attach while still active. Each cycle had one skeleton, one group and one callback before retirement, then zero of each afterward. The 27 refers to items in an artificial retirement queue. It is not a threshold for player counts.

**Suggested change.** Mark the avatar retired synchronously. Have pending completion dispose the character before fitting or attaching it whenever that flag is set. Preserve pooling for already built bodies. Recheck all four boundaries and the burst cases with zero residual observers, clips or skeletons. Include a live avatar control to verify normal builds still attach.

**Reproduction and scope.** The offline probe transpiles the selected view methods, build queue, character creation, animator constructor and disposal methods in memory. It uses Babylon 9.32.0 NullEngine, FrameSpread, OwnedAssets and disposeTree. It manually signals the scene observables and supplies a synthetic NPC rig with one idle clip, placeholder neighbors and a controlled clock. It stubs fitting, extra animation work, pooling and unrelated view services. The observer body counts calls. It tests retirement of the old avatar in isolation. No game startup, real assets, frame timing, memory size or visible symptoms were measured.

## Assignment boundaries and acceptance

| ID | Severity in the fixture and benefit | Estimated effort and dependencies | Regression to guard against |
|---|---|---|---|
| AS5 | High within a scene. Stop animation resources accumulating after retirement. | Medium. Coordinate with the character and view owner, including body pooling. | Never retire a live, hidden or reusable body solely because it is disabled. |
| AS1 | High on failed imports. Release successful siblings and preserve the last coherent map. | Medium. City renderer owner, check both editor and play. | A stale failure must never clear a newer map or leave readiness pending. |
| AS2 | Moderate. Stop cascading errors on one failed file. | Small to medium. Model loader and spawn readiness owners. | Preserve retries after a transient failure and fallback for unsupported models. |
| AS3 | High for the affected editor session. Keep new thumbnails working. | Small. Independent of the character work. | Keep picture generation serial, deduplicate requests and release partial models. |
| AS4 | Low observed impact. Avoid registrations after shutdown. | Medium. Coordinate shared loader behavior with AS1 and AS2. | Returning an unexpected empty result or rejection can break every caller. |

## Reproduction and limits

Use the pinned checkout and locked dependencies. The local probes ran on Node 24.22.3 with TypeScript 5.9.3. The first four probes produced byte-identical results on repeat. To reconstruct them, give the loader one deferred response per file, settle siblings in both orders and count actual scene members before full teardown. Inject terminal failures through the last retry. Observe native unhandled rejections after a turn of the event loop. Reuse the same thumbnail instance across the failure and the unrelated requests. For AS5 vary only the point at which the existing queue pauses. Detailed inputs are above. Diagnostic code stays outside Git.

The first four probes transpile the selected source files in memory and use Babylon NullEngine, scenes, containers, boxes and instances. They substitute deferred asset responses, small placement lists, catalog answers, empty fallback tables, thumbnail pixels and selected unrelated imports. They preserve the real [retry logic](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/retryLoad.ts#L7-L19) with zero waits. No production edits, network, GLB decoding, browser rendering or performance comparisons were involved. Confirm the proposed gates with real assets and a production client before estimating impact.
