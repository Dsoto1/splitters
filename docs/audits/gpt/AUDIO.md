# Audio under load and across matches

[Audit status](STATUS.md) · [Inspected main at 3a2b25e944](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1)

**Correct the false footstep cues first.** The same misclassification triggers a playback request and an accessibility caption. For performance, the clearest low-risk experiment is rejecting lower-priority sounds before constructing their Web Audio nodes. Two listeners did share the nearest sounds correctly in the unequal-distance tests.

## AU01 · P1 · Remote riders and airborne players can trigger footstep captions

[Interpolated poses](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/interpolation.ts#L252-L274) carry grounded and zipline state. The [session](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L5678-L5683) passes them to [remoteSteps](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/sessionAudio.ts#L534-L556), which starts the trolley sound and continues accumulating horizontal distance toward a step. It skips seated riders but ignores ground contact. Even a surface probe that hits nothing [selects the default footstep](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L1561-L1564).

A remote actor started 5 m to the right and moved another 2.4 m in twelve 0.2 m increments. Each sample advanced the test clock by 1/60 s.

| Motion | Audio starts | Caption stack |
|---|---|---|
| Walking | Footstep | Footsteps, right |
| Riding a zipline | Trolley and footstep | Footsteps, right |
| Airborne | Footstep | Footsteps, right |
| Riding in a vehicle | None | Empty |
| Zipline with suspended audio | None | Footsteps, right |

[Local prediction](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/sessionAudio.ts#L404-L431) produced only the trolley on a zipline and nothing airborne. Captions [run before playback eligibility](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L584-L595) by design. The probe checked the [actual caption stack](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/soundCaptions.ts#L311-L343), without drawing a HUD.

**Moderate cue accuracy risk. Small change, high confidence.** Keep the trolley call, then reset the remote stride baseline while riding or airborne. Verify that neither creates a step or caption and that landing does not release accumulated travel. Include both seats and ordinary grounded NPCs. Check that a brief grounded flag change on stairs does not suppress valid steps.

## AU02 · P2 · Rejected sounds still construct full audio graphs

I called `remoteSteps` twice with the same slots, advancing each by 2.5 m between calls. Synthetic indoor footsteps arrived together at increasing distances from 2 m in 0.25 m increments, alternating between two listeners 100 m apart. The fixtures supplied a small room, no surface hit, and both local slots in addition to the remote requests. The [per-sound limit](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L39-L41) applies separately to local and world voices. The second listener faced 90° away from the first listener's heading. Reversing the event list held all positions fixed.

| Remote events | Order | Starts | Drops | Scheduled cuts | Nodes requested | Voices retained |
|---|---|---:|---:|---:|---:|---:|
| 64 | Nearest first | 6 | 58 | 0 | 320 | 6 |
| 64 | Farthest first | 64 | 0 | 58 | 320 | 6 |
| 96 | Nearest first | 6 | 90 | 0 | 480 | 6 |
| 96 | Farthest first | 96 | 0 | 90 | 480 | 6 |

Each request built a [source, gain, filter, HRTF panner and room send](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L601-L666) before [voice admission](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L668-L693). The 96-event nearest-first case counted 96 echo sends for six starts and touched 26 distinct [cached room probes](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/roomEcho.ts#L158-L181). Rejected sounds accounted for 450 node requests. In the reverse order each incoming sound won admission and [scheduled a 15 ms fade](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L709-L724) for a displaced voice once full. The six retained voices describe the mixer list. Physical overlap and browser cost remain unmeasured. Out-of-range controls requested zero nodes.

**Potential burst cost. Small change, high confidence in call counts.** Run the drop decision after caption delivery, readiness and range checks and before allocation. Defer cutting the old voice until the replacement is ready. Verify 30 graph nodes and six echo sends in either nearest-first case with unchanged captions and retained distances. This change alone preserves the farthest-first churn. Measure real arrival order before considering batching, which could delay cues.

### Two-listener and priority controls

- Swapping primary listeners preserved the same closest six, three per person, at 2–3.25 m. Each [caption hook](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/soundCaptions.ts#L315-L338) heard 32 or 48 eligible steps before mixing. Including both local slots in the remote list and running their predicted movement added exactly two local starts.
- At equal 5 m distances, submitting one side first gave it all six voices. Reversing submission flipped the result. Swapping primary listeners did not. [The equal-distance rule](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L96-L115) favors existing voices. A seat quota would change the shared mix and requires a design decision.
- A [vehicle crash](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/sessionAudio.ts#L760-L762) 3 m ahead of listener B created one correctly positioned source in either seat order. Replaying the event explicitly created a second source and reused the room probe. This does not establish duplicated transport events. Eight sound IDs filled the global 40 voices. A local sound displaced the farthest world sound and survived another 96 closer world requests.

A [second ear that turned](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L540-L565) placed an existing one-shot and a positioned loop consistently. With the second listener at x = 100 m, a sound at x = 103 m and the first listener facing +Z at the origin, turning the second from +X toward +Z moved both panner targets from 3 m ahead to 3 m right. Removing that listener put both targets at the world position. Updating the loop to x = 1 moved only that loop. These are scheduled panner values.

## AU03 · P2 · A transient decode failure persists across retries

Rejecting one of the [four footstep variants](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/content/sounds.json#L551-L575) left the entire sound unavailable. After restoring the decoder, three rounds of ensure, load and stopAll left the attempt count at four and playback silent. A failed lazy vehicle loop also stayed unavailable after a second request. A fresh system loaded both and three simultaneous requests for the vehicle loop shared one decode.

[Loading](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L458-L509) waits for every variant, catches the failure and keeps the completed promise. [Lazy requests](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L420-L443) also remember which IDs were requested. The [page creates one system](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L289-L294) and [passes it into each session](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L1125-L1136).

**Potential loss of a cue for the rest of the session. Moderate change, high confidence.** Retain usable variants and permit a bounded retry of failed files on explicit request or at the next session. Account for both caches and the bulk load promise. Verify recovery without a page reload, concurrent request sharing and no retry loop on a permanently missing file. Separate failed attempts from currently unavailable sounds.

## AU04 · P3 · Match exit misses active speech

Advancing the [announcer clock](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/announcer.ts#L291-L300) from 61 to 60 seconds and [ticking the queue](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/sessionAudio.ts#L305-L309) started one synthetic two-second line. [Session shutdown](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L2945-L2950) stopped a normal effect and scheduled all 14 loops to stop. The [spoken source](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L389-L406) received no stop and stayed connected through cleanup until its own end callback. [stopAll](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L862-L866) only visits voices and loops.

The [loop managers](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/loopAudio.ts#L90-L125) held 12 sources across 50 identical updates with six zones, four vehicles and two ambience beds. Two extra loops fit and a third was refused. All loop sources disconnected when the scheduled callbacks ran, with the longest requested delay 1.26 s. Zero logical loops immediately after shutdown still allowed [intentional fades](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/audio/audio.ts#L835-L849).

**Repeat control.** On one healthy system, run 20 cycles of load, ensure the same vehicle ID, start 14 positioned loops plus one footstep, call `stopAll` twice and invoke pending cleanup and end callbacks. The buffer map stayed at 126 IDs. There were no extra decode attempts and zero of 300 test sources had outgoing links after cleanup. The harness keeps source handles to count them. This says nothing about garbage collection, a browser's native memory or the size of the buffer cache in bytes.

**Low risk of brief speech overlap. Small change, high confidence in scheduling.** If leaving should silence speech, track active spoken sources and fade them on exit. Test rapid reentry, natural ending and repeated shutdown without cutting menu music. The probe found no persistent connection after natural ending.

## AU05 · P3 · Zipline sound throttling resets on the 65th unique rider

The [600 ms limiter](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/sessionAudio.ts#L521-L531) clears the entire history after writing its 65th key. With 64 earlier slots at 1,000 ms and their sounds already ended by 5,000 ms, a new rider started the trolley twice 16 ms apart. With 63 earlier slots there was no repeat. In extreme simultaneous tests 64 riders made zero extra requests on the next sample, 65 made 65 and 96 made 96. In those last two cases the mixer dropped the repeat requests.

**Small change, high confidence in the boundary, uncertain exposure.** Evict expired timestamps and keep recent keys through their cooldown. Verify zero requests at 16 ms and eligibility at 600 ms. The [browser match limit](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/constants.ts#L1-L25) makes the high-count case a lower priority. This fixture needs at least 65 distinct rider keys over its history. It does not establish that a normal 64-slot browser match reaches that condition. Keep the cap and avoid growing the timestamp map indefinitely.

## Reproduction and limits

Two Node 24.22.3 runs with TypeScript 5.9.3 reproduced the counts. To reconstruct the probes, use the pinned modules, the sound and voice manifests, a controlled clock with random draws fixed at 0.5, and stub sources that record node creation, connections, starts, scheduled stops and disconnects. Initialize a fresh mixer per ordering except for the explicit cache and shutdown sequences. Run nearest first, farthest first, equal distance grouped each way and out of range, with the two primary listener assignments and both event counts. Compare source starts, final voice distances, cuts and per-listener caption calls before invoking end callbacks. The room cache control hit the same cell at 1,999 ms, re-probed at 2,000 ms and held a single cell after the 257th distinct cell. Event counts are synthetic requests, independent of match size.

The probe executes the pinned audio, ear placement, room cache, session audio, caption, announcer and loop modules plus the session's room, surface and shutdown callbacks. It substitutes Web Audio nodes, timers, clock, random selection, fetch, decoder, sample generation, map queries, catalog lookups and unrelated gameplay services. No real audio, network, match or browser ran. These tests establish calls, lifecycle and priority decisions. They do not quantify audible quality, device CPU, frame time or incident rates.
