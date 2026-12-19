# Phase 4 · Startup and first confirmed input

[Phase 4](PHASE4.md) · [Loading audit](ARCH-LOADING.md) · [Source reviewed](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad)

**Ten of twelve pairs confirmed · 19 December 2026, 16:36:29 UTC.** On [main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4), each of Character Select, Quick Play and Custom has three confirmed pairs. Direct Jasper has one. Two Jasper cold attempts lost control continuity. The warm Character Select visits reused nearly every shared path. Warm match visits still transferred substantial model data with the test cache settings.

### Character Select · 19 December 2026 · 12:40:42–12:43:32 UTC

The live adapter passed the four simulated routes and 18 negative controls. These three pairs ran together, outside the planned rotation with game routes. Each cold run used a new Chromium 156.0.8078.79 process and context. The warm page reused that context and its HTTP cache with matched settings. Linux, two-CPU quota, 8 GiB, headless SwiftShader, 1280 × 720 at DPR 1, default Medium and Auto. No test mode. The local server sent uncompressed responses, revalidated HTML and cached static assets for an hour.

| Median across three pairs | Cold | Warm |
|---|---:|---:|
| Navigation to uncovered menu | 8.295 s | 5.294 s |
| Character Select click to ready grid | 7.369 s | 4.312 s |
| Portrait click to accepted preview | 0.319 s | 0.524 s |
| Choose click to confirmation at Home | 0.652 s | 0.700 s |
| Whole scripted visit including interaction waits | 27.638 s | 23.804 s |
| Completed page-target bytes at confirmation | 34,212,455 | 113 |
| Cache hits through confirmation | 196 | 778 |

Warm visits reached the grid sooner in all three pairs. The later preview and confirmation steps showed no consistent overall speedup. Each visit observed 12 visible portraits before the scroll and six afterwards. All six ended with one request in flight and zero failed requests or HTTP errors at the cutoff. Page-target bytes omit unfinished portions and can miss worker traffic. Resource Timing independently reported median transfers of 34,202,459 and 0 bytes. These automated loopback results do not describe a player’s network, a Mac’s rendering speed or the time to an in-match character model.

### Quick Play · first matched pair

**19 December 2026 · 13:18:10–13:25:11 UTC.** Same detached build, browser, 1280 × 720 canvas, DPR 1, default Medium and Auto and local cache setup as Character Select. The WebGL 2 worker reported Sandgate TDM, teams of eight, one human and 15 Easy bots on both visits. Live offline seeds were uncontrolled and spawn locations differed. Both routes used real clicks, pointer lock and keyboard events. The probe required a positive forward command, unchanged life, movement in both local state and the draw position and a scene frame after command observation.

The cold page observed sequence 807 on scene 56 and movement through 57. The warm page observed sequence 742 on 52 and movement through 53. Start to session took 10.628 s cold and 8.739 s warm. Both observed one request in flight at the control frame. The full series follows.

### Sandgate · six matched pairs through 16:36:29 UTC · 19 December 2026

**Warm visits reached the playable marker earlier in five of six comparisons.** Four of six reached the confirmed movement frame sooner from the start click. Only three of six did so from W. A menu or session marker alone cannot establish responsive control. The automation waited 60.9–100.1 s between the candidate marker and the actionable canvas click on this software renderer.

| Pair and UTC window | Start click to later frame, cold / warm | W to later frame, cold / warm | Scene IDs at command → later frame, cold / warm |
|---|---:|---:|---|
| Quick 1 · 13:18–13:25 | 201.74 / 168.18 s | 23.12 / 15.36 s | 56 → 57 / 52 → 53 |
| Custom 1 · 15:23–15:30 | 166.89 / 163.73 s | 13.43 / 9.87 s | 49 → 50 / 46 → 47 |
| Custom 2 · 15:39–15:47 | 183.60 / 191.22 s | 9.64 / 13.30 s | 54 → 55 / 51 → 52 |
| Quick 2 · 15:55–16:02 | 185.50 / 168.19 s | 14.42 / 16.77 s | 53 → 54 / 53 → 54 |
| Quick 3 · 16:21–16:29 | 198.76 / 208.00 s | 26.72 / 42.67 s | 57 → 58 / 55 → 56 |
| Custom 3 · 16:29–16:36 | 184.30 / 165.93 s | 17.65 / 13.68 s | 46 → 47 / 46 → 47 |

All 12 visits matched the first Sandgate pair’s build, viewport, settings, mode and roster. The local player was Dale. Custom confirmed offline selection. Cold means a fresh process and context. Warm means a new page in the same context. Settings were fixed, but the offline seeds, spawns and requested assets could vary.

| Median of three pairs per route | Quick cold | Quick warm | Custom cold | Custom warm |
|---|---:|---:|---:|---:|
| Navigation to playable marker, seconds | 99.205 | 88.487 | 102.592 | 90.848 |
| Start click to confirmed frame, seconds | 198.764 | 168.186 | 183.597 | 165.931 |
| W to confirmed frame, seconds | 23.117 | 16.768 | 13.435 | 13.300 |
| Completed page-target bytes | 103,559,378 | 95,849,946 | 99,963,382 | 100,013,171 |
| Resource Timing transfer bytes | 103,570,589 | 95,860,769 | 99,975,005 | 100,024,559 |

### Direct Jasper · first matched pair

**Direct Jasper · two unconfirmed cold attempts.** Both used the [default offline population](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/main.ts#L686-L711). The observed roster was one human plus 11 Normal bots despite team settings of 12 and 12. These are separate from the 63-combatant split tests. Both reached the match and accepted a trusted canvas click, pointer lock and W. Neither captured a positive forward command before losing continuity. At 15:30–15:38 the combined control check could not isolate the cause. At 15:47–15:55 the life ID changed from 22,280 to 27,717 while the player was alive and locked at the rejection sample. Neither has a warm comparison. Neither counts as successful or proves the game discarded input.

**Pair 3 · 16:02:35–16:21:14 UTC.** The observer added a passive read of the same pending queue before rendering on this route. That read can capture a command retired before the next animation poll. The synthetic retirement case passed and all 18 negative controls were rejected. Both real visits confirmed a positive command, the same life and movement through a later scene. The cold visit observed sequence 1138 at scene 78 and movement through 79. Warm observed 1258 at 87 and movement through 88.

| Marker | Cold | Warm |
|---|---:|---:|
| Navigation to playable marker | 288.063 s | 235.301 s |
| Marker to canvas click | 274.508 s | 173.595 s |
| W to later scene | 37.105 s | 35.724 s |
| Navigation to later scene | 627.190 s | 456.229 s |
| Completed page-target bytes | 105,687,049 | 103,389,392 |

Same build, viewport and renderer as Sandgate. One human, 11 Normal bots. These software intervals include automation delays. They cannot establish physical latency, player FPS or how long an avatar appeared as a capsule. A serial batch of two fresh pairs began at 16:37:42 UTC to replace only the excluded attempts. Keep those exclusions visible.

### What the cache comparison establishes

For each path, count the first warm request only if it completed by the control or selection marker and the cold visit transferred bytes on that path. **Character Select showed 583 hits among 584 such paths in each pair.** Quick Play showed 7/823, 5/824 and 4/822. Custom showed 3/827, 5/830 and 3/826. Jasper showed 1/758. The equivalent first-request count on cold pages was zero. Repeated requests within a page can still hit its cache.

In all six warm Sandgate visits the largest transfer category on overlapping paths was `/models/` at 28.83–31.00 MB. The first warm Jasper run transferred 38.52 MB there. Totals include subsequent requests through the same cutoff. Matching paths omit query strings and do not prove identical contents. Chromium used a 24 MiB disk cache and 4 MiB media cache. These settings limit how well the comparison represents a player’s browser. Check residency and version keys under normal browser cache settings before attributing repeat transfers to the game.

All 14 accepted match visits had zero failed requests or HTTP errors at cutoff, with one to five requests in flight. Worker traffic and unfinished transfers can be missing. Keep the [pinned build](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) separate from later warm-up changes.

## What counts as ready

The [historical benchmark](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/tools/perf/first-load.mjs#L35-L81) uses test mode and checks a visible menu. [Test mode skips boot](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L55-L65). The new Playwright collector omits that flag. It records the historical predicate alongside [canvas reveal](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L121-L131), attachment of the boot overlay and [release of pointer input](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/index.html#L21-L23). A click must be trusted, target the intended element at its actual coordinates and produce the expected app transition. Playwright waits for actionability without forcing clicks.

| Route | Action and confirmation |
|---|---|
| Quick Play | [Play](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L1202-L1216) opens the picker. Click [Team Deathmatch](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L1540-L1561). Verify the button’s map and match mode. |
| Custom match | Open setup. Require [Here](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L2885-L2914) selected before Start, then a session with the menu closed. |
| Direct St. Jasper’s | Navigate to [`?offline=st_johns`](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L654-L663). Verify the actual session map. The first click is on the canvas. |
| Character Select | Wait for [the grid](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L3419-L3423) and loaded, visible portraits. Where scrollable, require a trusted wheel event, changed scroll position and visible images. Preview an unlocked alternate, choose it and confirm [the new look on return](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L3702-L3721). |

For matches, record the [session hook](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L3201-L3212), loading screen disappearance and live play separately. Movement is [suppressed during countdown](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L5222-L5243). After a real [canvas click](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L1206-L1219) and pointer lock, hold W. Require a new [positive forward command](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/prediction.ts#L542-L556) in the [prediction queue](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/prediction.ts#L619-L623), the same living player, a later scene frame and movement in both predicted and drawn positions. Record the first observed qualifying animation frame. This is an upper bound that includes driver scheduling. Hardware presentation, exact earliest capability and server acknowledgment remain unverified. Lost lock, missing readers or a missed queue sample leave that run unconfirmed.

## Offline controls

The same serialized observer and route driver ran against a synthetic DOM, clock, input queue and Playwright interface. The old menu marker passed before overlay release on every menu route. Rejection cases covered early, covered, untrusted or ineffective clicks, online setup, wrong map, countdown, missing lock, stale or zero movement, automated input, no movement, frozen rendering, life changes, broken pictures, failed scrolling and unchanged selection.

At one synthetic cutoff, five requests had started, four ended and one remained open. Completed responses accounted for 130 bytes, rising to 580 after the late completion. Cache hits, HTTP errors, failed loads, misaligned clocks and four invalid local requests were checked separately. Synthetic bytes only.

## Execution protocol

The executable adapter remains local under the documentation-only audit claim. From the loading fixture directory with the audit environment loaded, run `node selftest.mjs`. After integrated-main eligibility and a fresh full production build, set `MAIN_TREE` to its clean detached checkout, `MAIN_SHA` to its full commit, `DIST` to that build and `CHROMIUM` to the browser executable. Run `RUNS=3 node run.mjs --live > loading.jsonl`. The runner checks main and the integration markers, checks the asset version and required public files, records entry hashes and serves only the local build with the [hub handler](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/site.ts#L55-L72).

Each route gets three serial cold/warm pairs in rotating order. Cold starts a fresh Chromium process and context. Warm opens a new page in the same context. The default uses 1280 × 720, SwiftShader and unthrottled loopback. If headless pointer lock fails, keep the failures and rerun the whole matrix with `HEADED=1` on an isolated display. Never substitute injected movement. Separate mismatched maps, modes, teams, settings and selected portraits.

Review page-target CDP requests at each marker for completed encoded bytes, failures, cache hits and in-flight counts. Resource Timing is a separate cross-check. Worker-only traffic and partial bytes can be absent. [WebDriver changes first-launch settings](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/firstLaunch.ts#L67-L79) and [tutorial prompts](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L1383-L1403). Confirm real first visits separately before making player-facing claims.
