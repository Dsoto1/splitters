# GPT audit status

**[Open the Tile Trigger master list](MASTER.md)** · [Find a fix by audit ID](FINDINGS.md) · [Roadmap, owner decisions and shelved items](PLAN.md)

**21 Dec 2026 · 14:25 UTC · [Owner delivery sequence](MASTER.md#owner-delivery-sequence).** E02 and [ART01](MASTER.md#art01-landing-order) landed. [Main CI](https://github.com/Dsoto1/splitters/actions/runs/50816348820) passed on [3dcd041de](https://github.com/Dsoto1/splitters/commit/3dcd041de75873126aa267b4d29577fa6709f719). [071015](https://github.com/Dsoto1/splitters/blob/92a41eda58f6743a6df3e1c10f76693251609295/docs/QUEUE.md#L647) landed BT04-P fixes 2–5 and AS-F1/F2. A reports [19/19 checks](https://github.com/Dsoto1/splitters/blob/db24782b560ad24fbdd6548cc90f614d86f0e809/tools/proto/art01-verify.result.json) for Red Clay, River Silt and Rippled Sand. B’s [River Silt comparison](MASTER.md#mapmaker-art-collections) found low contrast. Train [121819](https://github.com/Dsoto1/splitters/actions/runs/50799015848) passed on retry and [landed ART02 jade and lapis plus AS-E1/E2](MASTER.md#already-on-main). The [earlier ART02 checks](https://github.com/Dsoto1/splitters/blob/209eac7cf96d300c6ee9c847ed44463bbadf4543/docs/design/art/2026-12-21-art02-verify.md#L3-L7) cover a branch build. A’s integrated comparison is pending. B [claimed AS-B6](https://github.com/Dsoto1/splitters/blob/17cae3b88b4ec34e25fa8d9dad0e912b026e6dca/HANDOFF.md#L105-L108) for both seat orders. [damp and salt](https://github.com/Dsoto1/splitters/blob/f4c9b78e5006e73fe463474158e045eafd522fda/packages/shared/src/editor/buildingTrim.ts#L299-L309) are on an unchecked branch. B’s [105420](https://github.com/Dsoto1/splitters/actions/runs/50784851012) landed the three split fixes, CSS retry and MV-WORDING. B keeps new features on hold after [three nightly bot failures](MASTER.md#lane-coordination). Four hub holds remain. B’s [Group 2 choices](MASTER.md#group-2-gameplay) await the owner.

**[MapMaker · P1](MASTER.md#mr06-recovery-risk).** Preserve old browser profiles before opening the library. MR06-X, X2 and DUP landed in [223919](https://github.com/Dsoto1/splitters/blob/6a977924c16c9ba1694fd84fdc937cf4c93abc30/docs/QUEUE.md#L604). On [6a977924c](https://github.com/Dsoto1/splitters/commit/6a977924c16c9ba1694fd84fdc937cf4c93abc30), B reports [9/9 cross-store and 24/24 interrupted-cleanup cases](https://github.com/Dsoto1/splitters/blob/8f82549133217ff4c698124f5bdbc66fb1b22ac1/docs/core-feel/2026-12-20-mr06-main-verify.md#L4-L16) passed. A discarded draft can reappear after interrupted cleanup without IndexedDB. Keep independent replay, cancellation and mixed-version checks open.

**Verification.** M01e, SS9-MASK and the Safari tools landed. [B’s TDM replay](https://github.com/Dsoto1/splitters/blob/634c5f67716ee8e21f8a3925d3e8559fe6a5c788/docs/perf/2026-12-21-m01-main-verify.md#L15-L33) on 6a977924c found no retained scene or worker. Reconcile the earlier recap discrepancy. [B verified M01f](https://github.com/Dsoto1/splitters/blob/cccbab014cb1e233e7b2f4781540703645288c0c/docs/perf/2026-12-21-m01f-forts-held.md#L100-L128) on 7fc1e5053. No held matches or workers on 18 returns in software Chromium across solo and two seats. Independent replay remains open. B reports [2 close respawns in 1,417](https://github.com/Dsoto1/splitters/blob/390b0e56462660c04c4b0e128f4334b7dd37f100/docs/core-feel/2026-12-21-integrated-navplanks-spawnstack.md#L16-L29) on 92a41eda5 and no same-tick overlaps. [SP01 and WX-SHELTER](MASTER.md#sp01-and-split-screen-checks) with SS-SEAT2-SHADOW landed in [105420](https://github.com/Dsoto1/splitters/actions/runs/50784851012). B reports passes on [2cc7b6ece](https://github.com/Dsoto1/splitters/commit/2cc7b6ece7b8f3b1d33910b51694c038173ea36e) for [one shooting order](https://github.com/Dsoto1/splitters/blob/2a283081af81e38a9049106ba8d370c49929b660/docs/QUEUE.md#L620), [same-camera shadows](https://github.com/Dsoto1/splitters/blob/2a283081af81e38a9049106ba8d370c49929b660/docs/QUEUE.md#L322) and [both rain orders at unit level](https://github.com/Dsoto1/splitters/blob/2a283081af81e38a9049106ba8d370c49929b660/HANDOFF.md#L105). The other shooting order and independent checks remain open. [SS-BEDS](MASTER.md#lane-coordination) remains separate after the hall reading failed. The [revised test](MASTER.md#sp01-and-split-screen-checks) leads aim by one frame. B’s [stepped shooting comparison](https://github.com/Dsoto1/splitters/blob/df4ea17c5297cd92f206e3bed26b5bb45a070ca3/docs/perf/2026-12-21-lagcomp-trace/README.md#L107-L140) found a one-frame gap on a local hub. [LAGCOMP-ROUND](MASTER.md#lagcomp-round) awaits an owner decision on a prototype. B observed zero skips in 242 [software Jasper callbacks](MASTER.md#safari-on-mac). Safari attribution remains open. The Safari tools [retry](https://github.com/Dsoto1/splitters/actions/runs/50656859270) passed. B’s [WARM-NUS-W](https://github.com/Dsoto1/splitters/blob/e1fb6f7df20ba066e7b09e79fd7e4bf20d7905ec/docs/perf/2026-12-20-warm-nus-weapons-review.md#L81-L102) found new railgun flash compilation during play. The first [performance run](MASTER.md#failed-or-cancelled-checks) was cancelled after two railgun warm-up failures. The [performance check](https://github.com/Dsoto1/splitters/actions/runs/50774388445) passed on 84b29e43f without WARM-CLOUD. [B’s perf3 listing](https://github.com/Dsoto1/splitters/blob/17cae3b88b4ec34e25fa8d9dad0e912b026e6dca/docs/QUEUE.md#L280) needs a fresh check on [61952834f](https://github.com/Dsoto1/splitters/commit/61952834f67a3b297ea5c5e0e2a8e4c9e8ced76a). [Perf2 and split4](MASTER.md#ready-and-outside-main) are in CI. [B’s order](https://github.com/Dsoto1/splitters/blob/17cae3b88b4ec34e25fa8d9dad0e912b026e6dca/HANDOFF.md#L60) shelves R03-CULL and COARSE15. Keep WARM-NUS, smoke, split water, ordered delivery, Jasper and FLICK-gate open.

[Lane coordination](MASTER.md#lane-coordination) addresses [B’s BOT-GUNS report](https://github.com/Dsoto1/splitters/blob/17cae3b88b4ec34e25fa8d9dad0e912b026e6dca/docs/core-feel/2026-12-21-bot-guns.md#L3-L32), the melee claim and separate placement and utility questions. [Rift Atlas and Echoes](PLAN.md#rift-atlas-and-echoes) remain design work. [CQ01](MASTER.md#cq01-roster-wide-character-quality) is queued.

**21 Dec 2026 · 13:04 UTC · [MapMaker Director](PLAN.md#mapmaker-director).** DIR01–DIR04 are on the later roadmap. The first proposed test covers camera playback, skipping and return to play. No implementation claimed.

**20 Dec · 23:24 UTC · [Campaign planning](MASTER.md#campaign-and-mapmaker-additions).** The owner and GPT retain design and authorship of all seven [Ancient Suns maps](ANCIENT-SUNS.md). [Story](STORY.md) and [first route study](TWO-SUNS.md) documented. [Parallel technical studies](ANCIENT-SUNS.md#first-handoff) are underway. A supplied the neutral fixture. B reported weather and team balance issues. [AS-B4 guidance](MASTER.md#campaign-and-mapmaker-additions) separates the reporting bias from the map results. No map or release changes. B reports [Chromium smoke coverage](MASTER.md#safari-on-mac). Safari remains open.

**19 Dec 2026 · 01:50 UTC · [TRAIT01](MASTER.md#trait01-character-traits).** Owner queued the [roster proposal](PLAN.md#trait01-character-traits) for a later feature slot. No implementation or balance tests claimed.

**19 Dec 2026 · [St. Jasper’s on Safari](MASTER.md#safari-on-mac).** Lane B reports 16.3 FPS in the new High capture with 63 bots, following the owner’s 15.9 FPS on 18 Dec. Neither capture measures the visible placeholder duration. Keep frame pacing separate from character loading.

**[Delivery and coordination](MASTER.md#rolling-pipeline).** [Train 163902](https://github.com/Dsoto1/splitters/blob/3b61cfdfd3bf62d0e72101b736f06fb6742b2066/docs/QUEUE.md#L514) brought MR05/MR06 and recovery keys to [3b61cfdfd](https://github.com/Dsoto1/splitters/commit/3b61cfdfd3bf62d0e72101b736f06fb6742b2066). N09 landed on [13707caad](https://github.com/Dsoto1/splitters/commit/13707caad1f79f2e9afcf17e77d10f4833d6b222) and [passed the gap retest](PHASE4-RECOVERY.md). B’s [193646](https://github.com/Dsoto1/splitters/actions/runs/50530754143) landed on [46c995bfb](https://github.com/Dsoto1/splitters/commit/46c995bfbe33257113b04db930e791725d946f14) with CL01, CI03 and body readiness. The Colourvision redraw fixture landed in 002418. The per-palette split is separate. [CI05](MASTER.md#decisions-and-blockers) retains the gun-report tool under the owner’s decision. No hub deployment authorized by that choice.

**[QA48](MASTER.md#qa48-trial) · expired 19 Dec at 13:17:26 UTC.** Incomplete closeout. [Last checkpoint](https://github.com/Dsoto1/splitters/blob/86eda4ba4079e4de73f272f7ff500551fc215e62/docs/audits/gpt/FINDINGS.md#L96-L104) covers findings through 09:22 and CI through 09:18:01 UTC. Follow up on BT04, HC04, durable saves, minimap and fallback draw coverage under existing IDs. No extension.

**19 December 2026 · 11:34 UTC · [Phase 3](PHASE3.md) · 4 of 4 complete · [Resource lifetime passed](PHASE3-RETURNS.md) · [S04 independently verified](PHASE3-SIMULATION.md) · Four creator investigations complete · [Phase 4 local checks complete](PHASE4.md) · Phase 2 complete · [Initial audit](AUDIT.md) · [Benchmark ledger](BENCHMARKS.md)**

Use branch `wip/gpt-engine-audit` in `Dsoto1/splitters`. Its purpose is independent engineering review. All reports are Markdown in `docs/audits/gpt/`. Phase 1 also has a coordination entry in HANDOFF. No production changes, merges, check branches, pull requests or queue submissions were made by this audit.

## Current review · Creator tools and Community Maps

**16 Dec · 13:20 UTC.** [CL01–CL04](CREATOR-CAPACITY.md) and [CM01–CM02](COMMUNITY-DISCOVERY.md) at [c8634f8](https://github.com/Dsoto1/splitters/commit/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39). The four owner-requested P1 investigations ran in parallel. Navigation builds were serialized. The credit and public search review adds separate product guidance. Documentation only under the existing claim.

**Completed.** Reproduced silent library eviction and import truncation. Verified 500 undo steps and a 100-label request, stale writer retention and the fallback. Measured 15 successful flat navigation builds and the oversize refusal. All 90 compact maps reopened with matching hashes. A separate account-store and card probe distinguished a listing name from creator credit.

**Outstanding.** Protect original entries before raising limits. Validate real IndexedDB migration, two tabs, quota, controller focus and restoration. Measure populated maps and complete writer and network checks on v79. Require visible creator credit, distinguish legacy listing identity and keep private work out of discovery. The [roadmap](PLAN.md#proposed-for-review) separates proposals from implementation.

**Blockers and next steps.** [224555](https://github.com/Dsoto1/splitters/blob/ee2c2e276a1b57125e1dccb4865dcae915a88f92/docs/QUEUE.md#L521) brought the equal-time revision check to [ee2c2e276](https://github.com/Dsoto1/splitters/commit/ee2c2e276a1b57125e1dccb4865dcae915a88f92). B reports [22/22 library and 19/19 editor passes](https://github.com/Dsoto1/splitters/blob/491a38c70de62304bc565b0bb9be490e4188b029/docs/core-feel/2026-12-19-mr06-browser-verify.md#L5-L16) including the six equal-time races. Keep [mixed-version and cancellation checks](MASTER.md#mr06-recovery-risk) open. [B’s Chromium checks](https://github.com/Dsoto1/splitters/blob/785b2a1ec103736409af22a45eb6928b7be836bc/HANDOFF.md#L132-L161) passed 17/17 for CL01. Keep recovery checks separate from library capacity.

## Previous review · MapMaker, terrain and Switchwater

[Visual roadmap](PLAN.md#visual-roadmap) · [Design decisions](PLAN.md#proposed-for-review) · [Adopted rules](PLAN.md#rules-worth-revisiting)

**Owner decision · 16 Dec 2026 · 02:46 UTC.** The owner approved [GR-A2 for Lane A](MASTER.md#lane-coordination). Scope covers implementation and testing of the deployment monitor. The hub hold and separate production approval remain in force.

**Delivery evidence · 21 Dec · 14:24 UTC.** The [official client asset](https://trigger.toshiroplay.com/assets/index-DE8uoZDj.js) identifies [2cc7b6ece](https://github.com/Dsoto1/splitters/commit/2cc7b6ece7b8f3b1d33910b51694c038173ea36e) through 105420. [Build evidence](MASTER.md#how-to-read-and-refresh-this-list) includes E02, ART01, 053805 and 071015. ART02 and AS-E1/E2 are still outside this build. Hub revision unknown. Preserve backup and deployment approvals.

**Completed.** Three parallel source reviews at [43d6a48f](https://github.com/Dsoto1/splitters/commit/43d6a48fc7054d708ec0a5efc022886d4926d456). The [changes since the design review](https://github.com/Dsoto1/splitters/compare/43d6a48fc7054d708ec0a5efc022886d4926d456...16500426c294e6a869b9d9dc9a52b2f6e7a53676) add the release, camera test and rejoin work at [16500426](https://github.com/Dsoto1/splitters/commit/16500426c294e6a869b9d9dc9a52b2f6e7a53676). That comparison predates the Lake and Ramp landing. The main menu baseline image changed. Review the proposed interaction against the integrated picker before any implementation.

| Proposal | Conclusion and open evidence |
|---|---|
| [Terrain joins](WORLD-COHESION.md) | A path overlap can change apparent height at a distant door. After v79, work with the terrain team to check a dry crossing for changes in appearance and traversal. |
| [Home and MapMaker](EXPERIENCE-PROPOSAL.md) | [Menu and editor assignments](https://github.com/Dsoto1/splitters/blob/f284171172d0232dca3a67aa4de72397c47d029a/docs/QUEUE.md#L166-L167). A trims the menu before the label. B landed search and the fix for [UX01](https://github.com/Dsoto1/splitters/blob/c0b2d51630af0ec69bbee9408f5d4f8b03d30de1/HANDOFF.md#L13-L15). Verify the [editor change](FINDINGS.md#editor-shortcut-to-verify). |
| [Switchwater](SWITCHWATER.md) | Two permanent routes with a timed bridge as an optional test. Check [both lanes’ conditions](PLAN.md#proposed-for-review) after recovery verifies. Construction remains on hold. |

**Release gates.** Keep the menu import guards, verify restored shadows with proxies present, recheck account saves after trim and preserve the separate setup cleanup. Co-op, match endings and account saves require the prior backup and same-day approval. [Hub evidence](MASTER.md#decisions-and-blockers) remains unresolved. The independent watch owns verification of the mounted changes and both lifetime fixes.

**Historical results below.** Earlier integration and deployment references describe the state at each investigation. See the [current master list](MASTER.md) for today’s status.

## Earlier results · Match endings, camera counters and landing order

**15 Dec · 20:14 UTC.** Three parallel investigations completed. Fixture baseline [3a2b25e9](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1). The map train [passed on retry](https://github.com/Dsoto1/splitters/actions/runs/49617213451) and reached [43d6a48f](https://github.com/Dsoto1/splitters/commit/43d6a48fc7054d708ec0a5efc022886d4926d456) during the review. Later main was compared in source only. A separate screenshot follow-up is recorded below.

| Completed | Evidence and remaining work |
|---|---|
| [Match endings](MATCH-ENDINGS.md) · 98 executions | ME01 produced a 41–40 win on the board and a loss in the same team’s career summary. Fix the scoring boundary first. ME02 and ME03 need explicit order for simultaneous events. |
| [Camera calibration](PERFORMANCE-CALIBRATION.md) · two matching 528-frame runs | T03 credited an empty view with 12 triangles. A02 flagged a masked body with no draws. Reconcile pass counts and submitted frames before judging per-seat savings or visible poses. |
| [Landing risk](LANDING-RISK.md) · 38 WIP heads at 20:06 UTC | LR01 and LR02 identify save and rejoin overlaps. LR03 separates comments and imports from actual coverage. Check B’s newer recovery implementation in both save paths. |
| [White ring and cube](WATER-MARKER.md) · WM01 | Reproduced on isolated water effects at zero active particles. Check the reported map view separately. |

**At the time of the 20:14 UTC review.** Both lanes took the prior eleven items. [B’s admission proposal](https://github.com/Dsoto1/splitters/blob/0b5f29d77355f45336fd790d32b4390cf8a2d5b2/docs/ADMISSION_COMPATIBILITY.md#L70-L131) then needed owner review for MV01 and MV02. Both that decision and the scoring order have since been [approved](PLAN.md#owner-decisions-and-evidence). The release, camera-test and rejoin changes were then in a [combined check](https://github.com/Dsoto1/splitters/actions/runs/49635217748). The watch is active at 0 of 4. Culling is on main. The full recorder including T01 remains outside it. No Phase 3 measurements or WIP code execution.
**Tracker review · 20:21 UTC.** [A’s assignments](https://github.com/Dsoto1/splitters/blob/e0cc00667e10b3fd065e5e6e0716b5160e621fd6/docs/coordination/2026-12-15-gpt-audit-set-5.md#L5-L11) and [B’s queue](https://github.com/Dsoto1/splitters/blob/a16f520d02093f5bac51b00d15a197ec3e4ea1fe/docs/QUEUE.md#L151-L156) cover all nine items above. The owner then needed to choose among [A’s rule options](https://github.com/Dsoto1/splitters/blob/e0cc00667e10b3fd065e5e6e0716b5160e621fd6/docs/QUEUE.md#L143-L145) before implementation. B published the [white marker fix](https://github.com/Dsoto1/splitters/commit/ac136004b1176524af31b22c4106f5f2420a7db8) on its branch and claimed camera calibration. [B’s first measurements](https://github.com/Dsoto1/splitters/blob/9b0c7d6b09f518dec37340613f92c676886ebf7a/docs/perf/2026-12-15-l01-startup.md#L22-L45) on the branch put input release 1.34–1.47 s after ordinary menu readiness in one run per route. Main CI passed. The linked client identified `43d6a48` (0.10.0) at 20:21 UTC. [Master list](MASTER.md) tracks the checks and outstanding owner decisions.

**Next steps.** Verify one scoring boundary across consumers. Coordinate the save and admission handoffs. Keep the hourly gate on the integrated recorder, then run the memory and per-camera depth checks. Run route and lifecycle checks as their fixes land. See [Master](MASTER.md) for live delivery status.

## Previous results · Workers, rosters and mixed releases

**15 Dec · 19:56 UTC.** Three parallel investigations completed on [main 3a2b25e9](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1). The highest priority is **BT03**. A human joining in place of a bot erased that side’s earned kills and changed the winner in both score controls. The [master list](MASTER.md#workers-rosters-and-mixed-releases) and [11 new entries](FINDINGS.md#workers-rosters-and-mixed-releases) distinguish suggested routing, existing lane work and what needs verification.

| Completed | Results and next checks |
|---|---|
| [Bot and player transitions](BOT-TRANSITIONS.md) · Two identical runs at 41 checkpoints, four additional co-op controls | Preserve CTF tie-break kills, verify A’s TDM ledger and reconcile spectator and held-seat capacity. Check awards and co-op score ownership separately. |
| [Worker recovery](WORKER-RECOVERY.md) · 42 short trials, three longer startup cases and 33 lifecycle pairs | A step exception left the worker taking commands without advancing. A failed command consumed its successor. Explicit disposal cleared the tracked objects. Test terminal failure, queue recovery and cancellation. |
| [Mixed releases](MIXED-VERSIONS.md) · Six builds, four documents, 144 admissions, five replacements and four reconnect paths | 36 guests failed map validation after host admission. 260 common-field snapshot checks passed. Negotiate map support before replacing a connection and preserve permanent refusal reasons. |

**Scope and blockers.** No gameplay launches, live service tests, deployment, WIP execution or CI submissions. The tests use isolated code paths and synthetic peers. Worker failures were induced. The release matrix models old and new tabs across updates and rollback. Neither failure rates in use nor a hardware performance diagnosis follow from these cases.

**At that review.** The recorder was still outstanding. Both leads had assigned the previous 13 findings. See [current checks](MASTER.md#what-needs-to-land).

## Previous results · Host migration, browser interruptions and MapMaker

Three parallel investigations ran in isolated fixtures on [main 3a2b25e9](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1). No live matches, production accounts, shipped map edits or Phase 3 measurements. The [master list](MASTER.md#continuity-recovery-and-input) and [findings register](FINDINGS.md#continuity-recovery-and-input) track the 13 entries, including overlaps and one open measurement question.

| Completed | Outstanding and next steps |
|---|---|
| [Host migration](HOST-CONTINUITY.md) · Two matching runs, 31 assertions each. A fresh overtime handoff changed the winner. A switch and handoff also changed Team Deathmatch totals. | Preserve sudden death. Verify A’s [ledger](https://github.com/Dsoto1/splitters/commit/e9e42fc806b105d21529ed0de895ed140c7aa801) after landing. Separate a wrong restore from a stale checkpoint. Test refusal and timeout with real peers before concluding two hosts persisted. |
| [MapMaker recovery](MAP-RECOVERY.md) · 20 isolated browser cases. A delayed save, an import and two tabs each exposed lost drafts. | Protect newer work first. Recheck the [E01 recovery change](https://github.com/Dsoto1/splitters/blob/683f1f878653b2f304d18dbbe5237fb38c0e1a75/packages/client/src/editor/mapSaving.ts#L478-L522), old-tab saves and fallback failures after integration. Account save work is separate. |
| [Browser interruptions](BROWSER-RESUME.md) · 36 keyboard trials, 12 release controls, 24 touch trials and two long freezes. Jump survived 30 and 180 seconds. | Clear queued gameplay actions and cancelled gestures. Old controls cleared after disposal. Confirm message age on return before attributing a visible stall. |

**At the preceding review.** The owner approved save implementation and CI improvements. See the [later hub approval and backup requirement](PLAN.md#owner-decisions-and-evidence). The first v77/v78 attempt stopped on a [unit timeout](https://github.com/Dsoto1/splitters/actions/runs/49617213451/job/152802733039). See [current checks and dependencies](MASTER.md).

## Previous results · CI and engineering throughput

**15 Dec · 18:52 UTC.** [Completed the seven-day audit](CI-THROUGHPUT.md) on 379 Actions runs through [main 3a2b25e9](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1). Reviewed attempt logs, landing locks, earlier green checks, planner behavior and 60 landings. For 70 exact matches, median check submission to main was 206 minutes. The last green candidate reached main in a median 1.6 minutes across the 60 landings.

**At publication.** [CI01–CI06](FINDINGS.md#ci-and-landing-throughput) were open for review. Prioritize B’s existing camera test follow-up and immediate failure diagnostics. Preserve the combined check. The four-plan comparison projected 6.26 fewer E2E runner-hours, concentrated in one camera change. Only three of 99 eligible plans shrank across the week. No trial has run and no policy was changed.

**Update.** [CI plan approved](https://github.com/Dsoto1/splitters/blob/cd7bea3f097929fb3af138b638e27da57ecb6def/docs/QUEUE.md#L139-L141). A built [retry and failure reporting](https://github.com/Dsoto1/splitters/commit/83e358aacbbe63269458f18bb2573875b269a4e4). B’s camera follow-up subsequently landed and [B’s analysis and file split](https://github.com/Dsoto1/splitters/blob/14a310a025b5b7faaed0acfd0b1f998fe4335b30/HANDOFF.md#L32-L39) records the next steps. The [hub proposal](PLAN.md#owner-decisions-and-evidence) now has implementation approval.

## Previous results · Progression, resolution and release changes

Three parallel investigations completed on [main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1). **Prioritize preserving saves across accounts and retries.** [Lane A](https://github.com/Dsoto1/splitters/blob/d8b1bc65655dc69da643f357f84c76b495ab3bb8/docs/QUEUE.md#L139-L144) is reproducing the four P0 save cases and has queued launch recovery. [Lane B](https://github.com/Dsoto1/splitters/blob/acce35f59f08e9dfd7a368a5b67c7b1a9fa1b650/HANDOFF.md#L25-L31) claimed display changes and proposed sharing settings handling with LD05. As of 15 Dec 18:26 UTC, all 21 findings have owners. At that earlier review no implementation tips were visible. [Subsequent work](MASTER.md#save-launch-and-display-work) includes save and display changes. The [later proposal](PLAN.md#owner-decisions-and-evidence) separates client and hub work. No real accounts or player data were used.

| Report | Evidence | Next step |
|---|---|---|
| [Career and Story](PROGRESSION.md) · SV01–SV12 | B opened Story after A reset and signed out. B's saved stage and character were erased on the test hub and later on B's original device. Separately, an empty startup sync blocked 21 uploads and lost the first win. A lost reply could double 225 XP to 450. | **P0** Isolate account and guest records, including reset times. Give each match a durable identity and make retries safe before draining existing queues. |
| [Display and GPU memory](DISPLAY.md) · DS01–DS04 | Nine of 12 density transitions missed the selected resolution. Buffer data for multisampling alone peaked at 200.07 MiB against a 112.5 MiB target allowance in the small-memory fixture. Handle counts returned to baseline. | **P1** Coordinate with the existing renderer owner on effective scale, realized samples and cached sizes. Verify on hardware. |
| [Launch and updates](LAUNCH.md) · LD01–LD05 | Cold imports in old tabs repeatedly hit 404 after a release change. A missing entry script left the timeout unarmed. Direct-route failures reached the crash handler without restoring the menu. | **P1** Keep old assets reachable during rollout and provide a safe recovery path for early startup and direct entry. Protect unsaved work. |

**Checks and limits.** Independent repetitions agreed. The tests used isolated modules, a temporary profile store, two miniature local releases and software WebGL. Separately, 86 repository tests passed in 14 targeted suites. Vitest ran the client suites for career stats and tally, guest, optics and preference sync, Story matches and resets, device budget, GL state cache, first launch and file fetching, plus the shared career, campaign progress and unlock suites. No live-site failure rate, hardware frame rate or player losses were measured.

**At that review.** The previous cleanup candidate failed the old-screen assertion on both attempts. See the [revised batch](MASTER.md#failed-or-cancelled-checks) and [current verification status](#phase-3--independent-verification).

## Previous results · Match integrity, character scheduling and graphics recovery

Three parallel investigations on [main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) are complete. **Prioritize host scoring and team changes together.** In an isolated 32 versus 32 Team Deathmatch fixture with two local humans, the host went from B leading 7–6 to awarding A a 13–0 win after one spectator return. No further points were earned. Keeping the headcount at 32 per side did not protect the result.

| Report | Reproduced | Recommended next assignment |
|---|---|---|
| [Team changes and HUD](HUD.md) · HU01–HU08 | A transfer applied on the last tick. Cancelling after a balancing bot moved left a 3–3 game at 4–2. The board could reverse the leader. A same-instance restart could award a win at zero new kills. The minimap could omit the nearest opponent. | **P0 · Simulation** Preserve earned points, team identity and pending pairs across roster changes. Reset match state cleanly. Apply the [proposed early cutoff](HUD.md#team-lock) at request and commitment. **P1 · HUD** Consume authoritative totals and lock state on both seats. Verify map and label fixes separately. |
| [Graphics recovery](GRAPHICS-RECOVERY.md) · GR01–GR05 | A merged prop went from 1,760 visible pixels to zero on each of two WebGL restores. Rebuilding recovered all pixels. The retained-data control stayed visible. A reappearing body could miss its fallback. | **P1 · Renderer** Rebuild discarded geometry and verify pixels and shadows. **P2** Recheck characters on reentry. Track wrapper retention, the hidden-tab warning and opt-in engine cleanup separately. |
| [Stalls and queued characters](HITCHES.md) · A04a–A04c | A 250 ms simulated gap admitted 15 real bodies. A delayed shared dependency let 16 finish without another turn. Retired requests consumed the entire first batch. Neither long Jasper stall had a burst of permits in its recording row. | **P1 · Character scheduling** Bound expensive work after a pause. Track completion separately from admission. **P2** Gate on readiness and cancel stale builds. Keep the original stalls unattributed. |

**Evidence and limits.** The checks used isolated modules, controlled inputs, standalone software WebGL and five existing owner recordings. Separately, 91 repository tests passed across 14 targeted suites. No game session, device performance measurement or integrated fix verification ran. The team cutoff values are proposals. The confirmed scoring errors concern host results in fixtures. They establish neither player misconduct nor individual account rewards.

**At that review.** Body culling was enabled. The recorder was pending. Diagnostics and raw captures stay outside Git.

## Previous results · Effects, frame pacing and audio

**Three parallel investigations completed on [main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1).** Keep the existing controller and cleanup work in place. The audio owner can address AU01 independently. Coordinate FX01 and FX02 with the split-screen renderer owner. Pair GV01 with that work for regression coverage before using the same timing signal to drive more quality decisions.

| Report | Reproduced | Recommended next check |
|---|---|---|
| [Effects by seat](FX-FAIRNESS.md) · FX01–FX02 | Under deliberate overload, all 192 effects near Player 1 ran on time. Near Player 2, one ran on time, 127 ran late and 64 expired. The first camera also affected admission and update frequency after scheduling. | **P1 · FX01** Test distance to every active camera and schedule each job once. In the two-view control, peak scripted work rose from 3.5 to 6 ms. Measure that tradeoff. **P2 · FX02** Verify downstream detail separately. |
| [Pacing and quality](FRAME-GOVERNOR.md) · GV01–GV02 | At the default 60 cap, perfect 90 Hz and 144 Hz inputs admitted 3,600 draws in 60 s yet reached maximum cuts. All late gaps followed deliberate skips. A 5 s excluded pause could also advance a decision on one new sample. | **P1 · GV01** Distinguish scheduled skips from frames delayed by work. In automated combined tests use `?govern=auto&fxbudget=auto`. **P2 · GV02** Require fresh evidence after a pause. The cap interaction does not explain the uncapped Jasper trace. |
| [Audio and captions](AUDIO.md) · AU01–AU05 | Remote airborne and zipline motion triggered footstep cues. In one 96-event burst the 90 rejected sounds still requested 450 audio nodes. Failed decodes persisted. Speech could outlast shutdown. A 65th rider key erased the cooldown history. | **P1 · AU01** Reset stride tracking off the ground and on ziplines. **P2 · AU02–AU03** Preserve caption delivery, check admission before constructing nodes and retry failed assets safely. **P3 · AU04–AU05** Confirm speech policy and bound rider history. |

**Evidence and limits.** Repeated isolated module checks, controlled callbacks and separate replays of existing owner timestamps. Eight existing suites passed, 131 tests in all, covering the governor, pacer, event queue, audio, loops, captions, split listeners and announcer. The healthy audio control kept the buffer count at 126 IDs over 20 cycles and left no outgoing links on 300 simulated sources after cleanup. These tests establish decisions and call counts. Player-visible frequency, native memory and hardware costs remain open. Raw traces and diagnostic code remain outside Git.

**Scope at that review.** No gameplay measurements, production changes or changes to another agent’s branch. [Current verification status](#phase-3--independent-verification).

## Previous results · Split-screen controls, asset cleanup and frame delivery

**Recommended order.** Fix controller assignment first. Character cleanup, failed map loading and editor thumbnails can proceed independently with their respective owners. Coordinate menu changes with T02 and character changes with the renderer owner. No agent branches or shared coordination files were changed.

| Report | Reproduced or measured | Next decision |
|---|---|---|
| [Controller ownership](CONTROLLERS.md) · I01–I04 | 120 cases. Losing the guest pad between Continue and seat assignment transferred the host’s pad to the guest in all six index pairs. Stable devices kept separate controls. Guest A could select Again. | **P0 · I01** Revalidate the chosen lineup before assigning seats. Preserve valid assignments, prompt on loss and verify on physical controllers. Give Player 1 control of the picker. |
| [Late loads and cleanup](ASYNC-LIFETIME.md) · AS1–AS5 | Ten forced retirement races left ten skeletons, animation groups and active callbacks until scene close. Adjacent schedules left zero. Ten failed city redraws left ten untracked copies in another scene. One file failure also produced 16 unhandled rejections across eight placements. | **P1 · AS5 and AS1** Close the retirement gap and release partial map builds. Separately contain prop errors and restore the thumbnail queue after rejection. These are distinct from [M02](M02.md). |
| [Chrome frame delivery](M1-DELIVERY.md) · T04, N11, R05 | Three timing checks agree on 1,342 presentations after startup. All 23 gaps around 50 ms followed over 33.336 ms between submissions. Of 2,314 messages from the worker, 2,219 were posted during a render callback and handled later. | **P1 measurement** Align submission gaps and message age with frame IDs. Count unchanged prop uploads before changing the renderer. Deferred cleanup tasks accounted for at most 0.514 ms in any of those 23 intervals by task start. |

**Scope and blockers.** The first two reports used isolated modules from [main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1), synthetic devices and controlled lifetimes. The timing report uses the separate owner trace on 6842bdc8 and a non-rendering prop test on that revision. No gameplay runs, hardware predictions or integrated fix verdicts. The controller sequence and actual incidence of late loads are unknown. The trace misses both earlier long stalls. [Phase 3](PHASE3.md) still awaits the full recorder on main. Raw data and diagnostic code stay out of Git.

## St. Jasper’s · Console error reproduced on the recorded version

Reviewed the screenshot and three owner recordings against [main 6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad). The checks used offline analysis and isolated callbacks, setup rules and queues. No game was launched. The raw captures and report code remain private.

| Priority and evidence | Completed | Next step |
|---|---|---|
| P1 · [M02 model cleanup](M02.md) | The console column points to the successful load callback. Two late completions after disposal caused two unhandled errors and left two loose scene nodes in Babylon. A local control eliminated both failures. | The client owner can fix both promise paths now. Test delayed success, rejection, mixed outcomes, valid hidden objects and replacement before callbacks run. Verify disposal exactly once. |
| P1 · [T02 roster](M1-JASPER.md) | All 436 complete frames showed two passes. Both host samples recorded 22 bots. With two humans that would match Jasper’s 12v12 default. Explicit 32v32 produced a target of 64 in the setup check. | Track selected size through map changes, final rules and actual assigned seats. Confirm 62 bots and two humans for the requested 32v32 control. Keep the 63-person audit fixture separate. |
| P1 diagnosis · [N01 warning and hitch](M1-JASPER.md) | A queue burst reproduced the 31-snapshot warning. Interleaved seat updates prevented merging. The game logged a 527.5 ms hitch. Chrome began recording 26.531 s after the game export ended and spent 1,084 ms starting the CPU profiler. | The warning, exception and hitch have no proven common cause. Match session and seat changes to worker delivery, and capture a hitch inside both recordings with profiler startup identified separately. |

**Blockers.** Neither detailed trace covers the 527.5 ms hitch. The [Phase 3 recorder prerequisite](PHASE3.md) is still outstanding on this revision of main. Two measured major collections in the device trace provide timing only. Allocation survival, depth queries, simulation replay and cleanup checks remain pending their integration gates.

## Earlier preparation for the Mac session

| Completed investigation | Evidence | Decision for the existing owners |
|---|---|---|
| [Frame budgets](M1-BUDGET.md) | Even setting all intervals over 50 ms to zero and keeping the full valid count leaves 35.02 ms on Maple B and 37.12 ms on Jasper B. Both exceed the 33.33 ms budget for 30 FPS. | Measure per-camera draw families on both maps, then hand placement cost and counts on Maple. Keep ordinary frame pacing separate from freeze diagnosis. |
| [Recorder and workload checks](M1-INTEGRITY.md) | The 366 valid hitches contain 361 browser event matches, including 85 possible repeat copies. A new local host check rejected 26 adverse roster and timing cases. | Keep every valid hitch. Use stable event identity before counting unique browser stalls. Confirm 2 assigned humans and 61 bots from the host and keep a 64-player control separate. |
| [Chrome trace analysis](M1-FREEZE.md) | The reader separated worker and window callbacks on a non-game Chromium page. An independent calculation matched 271.118 ms of timed coverage inside a 577.476 ms test window. | A device trace spanning the freeze and recovery is still needed to identify its cause. Keep unknown time visible. |

**Outstanding evidence.** The budget calculations use the original 0.10.0 captures. The new browser checks used stand-ins. No game ran for this preparation. Integrated roster, recorder and culling behavior still need direct checks. An existing device trace can be analyzed against its own build. For new comparisons, follow [lane B’s proposed single Mac session](https://github.com/Dsoto1/splitters/blob/6d6338570f3db665f32dd2053e8173d39c9d87b3/docs/perf/2026-12-15-gpt-m1-review.md#L93-L113) after integration. Keep normal timing, DevTools Performance and allocation profiling in separate runs. All raw captures and diagnostic scripts stay outside Git.

## Owner’s original M1 Pro recordings · Reconciled

[Analysis and corrected timing](M1-BASELINE.md) · Build 0.10.0 (`cbbb441`), before body culling. All four original performance exports were checked locally. **The Jasper stall is present.** The browser logged render start 1,415.9 ms into a 1,462.0 ms entry. About 46.1 ms remained after rendering began. The cause of the long delay is still open. A correlated browser performance trace remains necessary.

Maple B recorded 299 valid intervals over 50 ms and Jasper B recorded 61. Sustained load remains on both even when those intervals are excluded. The headers count avatars plus one. The Jasper B hitch samples report 62 bots. **Keep the requested 63-combatant check unchanged** and verify 61 bots plus two humans directly before comparing it to any other workload. The later recordings are presumed split-screen from the original brief and sequence.

## Phase 4 · Integrated testing

[Run order and validation](PHASE4.md) · [Split-screen](PHASE4-SPLIT.md) · Multiplayer [recovery](PHASE4-RECOVERY.md) and [traffic](PHASE4-NETWORK.md) · [Endurance](PHASE4-ENDURANCE.md) · [Loading](PHASE4-LOADING.md)

**[Phase 4 local testing complete](PHASE4.md) · 20 December 2026, 03:14 UTC.** Four investigations closed on [main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) with a separate [N09 retest on 13707caad](PHASE4-RECOVERY.md). [Jasper seat reversal](PHASE4-SPLIT.md) confirmed that the primary seat reconciled on every delivered public snapshot at either location. Most of the extra seat’s delay occurred after delivery. All 120 paired synthetic requests reached the same recorded scene end on both seats. Drift rules out fixed-view ratios. The software renderer cannot establish device latency.

**Remaining engineering checks.** Verify release of the [M01 retained scene](PHASE4-ENDURANCE.md) on [280252986](https://github.com/Dsoto1/splitters/commit/280252986485c4ceee71910a96616b3c5b478a72) against a no-recap control, then isolate [B’s M01c cases](https://github.com/Dsoto1/splitters/blob/d378e1ca15ce01f511f36134683dccfa88300478/docs/QUEUE.md#L52) on bb670e48c with the roster confirmed. Repeat [M01d and M01e](MASTER.md#lane-b-phase-4-follow-up) on integrated main with the corrected setup. Check [N05 host accounting](PHASE4-NETWORK.md) at send time and preserve tick and life boundaries when independently checking N01/N02 on 0336accaa. [Loading](PHASE4-LOADING.md) closed with 12 matched pairs. Target-device frame pacing, physical latency and character placeholder duration remain separate questions.

## Three parallel investigations · Completed independently of Phase 3

All three used the same detached [main at 6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad). The evidence comes from isolated module fixtures, a production bundle analysis and tracked asset sizes. No games ran, and the fixtures used no live network connections or browsers. Hosted multiplayer has two reports so the bandwidth model and recovery cases can be reviewed separately.

| Investigation | Strongest evidence | First decision |
|---|---|---|
| [Split-screen input and backlog](ARCH-SPLIT.md) | In a 32-pair burst Player 1 reconciled 32 times and Player 2 once. A solo burst across a respawn acknowledged the new life while retaining the old facing. A simple split merge repeated the failure on both seats. | Protect the first sample of each life and all seat transitions before reducing replay work. |
| [Hosted upload](ARCH-NETWORK.md) | Both compression paths round-tripped 60,390 synthetic messages. At 96 combatants and 16 recipients, modeled snapshot upload was 1.50 Mbit/s spread and 3.32 packed. With eight players and eight spectators the host formula showed 142.84 of 285.68 KiB/s. | Count aggregate application bytes including spectators. Keep compression and the held-slot list. |
| [Hosted joins, recovery and prediction](ARCH-RECOVERY.md) | Same-player replacement succeeded at 15 of 16 places and failed at 16 until the old link closed. Two simulated tabs repeatedly exchanged slot 0. A separate slot reuse test returned an old position for up to three samples after an absence. | Distinguish deliberate replacement from connection loss. Keep interpolation history separated across a confirmed departure. |
| [Startup and loading](ARCH-LOADING.md) | A single delayed portrait allowed the menu probe to pass while the normal overlay still intercepted clicks. The first menu scheduled 259 shipped portraits. Direct St. Jasper’s entry could wait on Sandgate. | Measure ordinary time to accepted input before changing preloads. Test the requested map independently of the featured map. |

**Build and regression controls.** The entry and its static imports passed the repository’s 810,000-byte gzip budget at 788,048 bytes. The menu with Sandgate reached 1,382,922 gzip bytes. The offline Jasper path reached 5,092,354. These totals count distinct JavaScript files for each path. The browser can defer requests and reuse cached files.

On the same revision 24 client tests passed across `interpolation`, `snapshotMerge`, `liveMatch` and `rejoinPolicy`. Three shared tests passed under the `interest management` filter in `bigMatch.test.ts`. Seven other tests in that file were excluded. These selected suites cover existing behavior. The new failures came from the independent fixtures in the reports.

### Suggested order for engineering review

These are recommendations for the existing owners. No implementation assignments, coordination changes or new branch claims were made. Severity reflects the consequence in the fixture. Frequency in real sessions is still unknown.

| Priority and severity | Work to consider | Dependencies and acceptance |
|---|---|---|
| P0 · High correctness risk | N03 · Preserve facing across a merged respawn | Add the solo and two-seat failure cases to the session owner’s tests before any dispatch optimization. Require the new life and its first facing together. |
| P0 · High correctness risk | N07 · Decide how to transfer one occupied place | One owner across admission and reconnect handling. Confirm a single transfer, no automatic retry by the displaced tab and unchanged limits for other players. |
| P0 · Moderate correctness risk | N09 · Stop carrying a previous occupant’s pose across a gap | [Observed gap verified](PHASE4-RECOVERY.md). A retains the [no-gap follow-up](MASTER.md#other-lane-priorities) if a slot can change occupants between snapshots. |
| P1 · High measurement value | N05 and L01 · Correct upload accounting and the startup benchmark | Separate host statistics and tooling tests can proceed in parallel. Coordinate server edits with N07. Verify counting connections and an ordinary menu with one delayed image. |
| P1 · Moderate performance risk | N01, N02 and N04 · Count work per seat and stop all predictors at intermission | Keep session changes with the N03 owner. Require parity at round boundaries and evidence of real bursts before changing dispatch. |
| P2 · Moderate | N06, N08 and N10 · Bound retries and quantify traffic and queue pressure | Pair retry cleanup with N07. Distinguish discarded inputs from delayed ones. Preserve admission limits pending representative traces. |
| P2 · Moderate | L02–04 · Explore image scheduling, direct entry and bundle reachability | Wait for L01’s interaction marker. Coordinate app startup edits with reconnect changes in the same file. Protect immediate Character Select and editor entry. |

**Still open.** Live incidence, player-visible timing, sustained network throughput and device-specific impact require separate measurements. These results establish reproducible conditions to check. They do not qualify any Claude branch or change the Phase 3 prerequisites.

**Architecture publication checks.** The repository’s change selectors found zero associated tests or browser flows. The focused unit runs above were selected independently. The production bundle analysis used a larger Node heap after the default heap ran out and examined public assets separately from the emitted code.

## Phase 3 · Independent verification

**19 December 2026 · 11:34 UTC · All four checks complete.** [Memory](PHASE3-MEMORY.md) and [depth](PHASE3-DEPTH.md) ran on [65cf1fd2b](https://github.com/Dsoto1/splitters/tree/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930). Check 4 closed with [RawTexture on 0f7188a57](PHASE3-RETURNS.md#scrolling-textures) and [setup release on 973484586](PHASE3-RETURNS.md#setup-screens). [S04](PHASE3-SIMULATION.md) passed on integrated main [d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) with a matched control at [7a6df0c22](https://github.com/Dsoto1/splitters/commit/7a6df0c22b58e369fdcc08b4a6f7315e1382384d). No required Phase 3 corrections or retests remain.

| Requested check | Completed so far | Next step |
|---|---|---|
| 63-player, two-seat St. Jasper’s | [Five complete natural GC cycles](PHASE3-MEMORY.md) across two runs. In the longest filtered cycle, 68.035 MiB of the 179.304 MiB estimate included Babylon animation-group startup. The separate census identified 410.63 MiB in distinct stores. | Compare starts, fade re-entry, live tracks and disposal on matched avatar transitions. Retention and M1 attribution remain open. |
| Depth queries | [Both cameras culled bodies](PHASE3-DEPTH.md). All 280 decisions matched the box checks. The 1,633 paired draws yielded 278 depth-only rejections and zero GL errors. The 41,643-triangle mesh still passed outside and failed on depth inside facing −X in both seat orders. | Keep the per-camera visibility control. Confirm any proposed optimization preserves both views. |
| Route timing and FitCheck | [26-run replay](PHASE3-SIMULATION.md) on [d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4). On [7a6df0c22](https://github.com/Dsoto1/splitters/commit/7a6df0c22b58e369fdcc08b4a6f7315e1382384d) all four original refreshes took eight ticks each and entry reused the boarding check. All 77 local tests passed. | Investigate slow Jasper clump ticks beyond S04. Of 210 overruns in 4,500 ticks, 180 had no mounted check. [B’s vehicle comparison](MASTER.md#s04-and-ci05) is separate. |
| Resource lifetime · RawTexture | [Verified on 0f7188a57](PHASE3-RETURNS.md). Zero extra IDs in ten warmed returns, the six-effect fixture and the dry control. | Keep the independent texture path. The underlying clone control still leaks. |
| Resource lifetime · menu setup | [Passed on 973484586](PHASE3-RETURNS.md#setup-screens). Zero old roots or panels after delayed collection across ten Back visits, re-entry and ten warmed returns. Reduce flashing and the host Rules control responded. | Keep the two exit paths and the live-panel control. Broader heap growth remains separate. |

The audit branch is documentation only. Each result names its own integrated main revision. The four checks establish a baseline across those revisions. They do not establish deployment or a hardware speedup. All figures below describe earlier phases.

## Phase 2 results and decisions

| Investigation | What the measurements support | Next decision |
|---|---|---|
| [S04 · 96 combatants](PHASE2-SIMULATION.md) | 23,400 timed ticks and a separate call trace. Jasper clump exceeded 16.67 ms on 54 of 4,500 sweep ticks. A seated driver made 3,001–3,335 physics queries on each of five selected ticks. | **P1** · Time periodic clearance separately from path search in lane A’s existing work. Keep general bot frequency unchanged pending that measurement. |
| [M01a · Jasper memory](PHASE2-MEMORY.md) | At 63 players the page reached 1,967.5 MiB, then read 933.8 MiB before the requested collections. After collection the 32- and 63-player runs held 331 and 412 MiB of identifiable buffers, respectively. | **P1** · Pair lifecycle checkpoints and collection intervals with the exact hardware frame before assigning the M1 stall. |
| [M01b · Ten warmed returns](PHASE2-RETURNS.md) | No sampled old match roots at the second checks. Script heap rose 18.79 MiB from return 2 to 10. A separate match and a standalone Babylon control isolated one abandoned internal texture per raw clone. A menu-only control isolated the first and latest setup screens. | **P1** · Trace heap growth between comparable delayed returns. **P2** · Verify the ripple texture fix independently of setup cleanup. Ten 128 × 128 clones account for an estimated 0.83 MiB in the texture model. |
| [R02 · Visibility](PHASE2-VISIBILITY.md) | Up to eight local wall faces covered 128 of 255 individual indoor prop tests on Glasswork Office, but only one of 85 repeated-model groups. In four Jasper frames 278 of 1,686 selected draws failed only on depth. One 41,643-triangle mesh passed outdoors and failed indoors in both seat orders. | **P2 research** · Quantify which real batches a conservative selector can remove. Keep cameras independent and defer runtime culling until moving-image comparisons and timing justify it. |

## Coordination and baseline

The Phase 2 package sources and maps are [main at 066948e49c](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f). [Main advanced to 051c48a5](https://github.com/Dsoto1/splitters/compare/066948e49c04dbc02879c09ba0fcf03947039b7f...051c48a5144a284e00f601dfa31e1ceec4780ca9) during the audit. That train changed the client, including body culling, split-screen handling, session, audio and recorder work. The shared simulation, server, lockfile and liquid material sources used here were unchanged between those pins. Keep the browser results tied to the measured version.

The [lane B review](https://github.com/Dsoto1/splitters/blob/70028dc056ea687022d6e18774a80395781d75dc/docs/perf/2026-12-15-gpt-audit-review.md) and [later queue snapshot](https://github.com/Dsoto1/splitters/blob/2a6a1ab6d5919c647c91b1450b96f46bc5fbcabb/docs/QUEUE.md) assign S03/S04 to the existing bots helper and show first-pose work in progress. [T01 recorder alignment](https://github.com/Dsoto1/splitters/commit/2cde239039ad8f1387835462021891bc4bbacb27) and [A05 per-seat sizing](https://github.com/Dsoto1/splitters/commit/b242f4e19c7b171cbd23c1fa121e86d5cf73e587) are visible in lane B history. The references identify owners and active work. These measurements do not qualify their changes.

## Phase 2 recommendations at publication

1. **Protect existing P0 work.** Keep editor save integrity, first-event delivery, first visible pose and recorder alignment with their present owners. Independently rerun their fixtures after integration.
2. **Lane A’s S03/S04 owner** can add mounted clearance counts and a separate timer to the existing replay. Preserve the original order, rotate cold-process order and compare both raw and screened tails. Validate behavior before changing route scheduling.
3. **The client memory owner** can add matched delayed snapshots to the current instrumentation. A separate dependency reproduction needs no changes to gameplay or renderer code. Coordinate any eventual liquid-material or menu fix with the owners of those files.
4. **Renderer research** can use the recorded views as adverse cases after the active renderer and recorder changes settle. Keep the two-seat order reversal, transparent openings, mixed batches and moving-camera controls. No portal or culling implementation is requested.

## Open evidence and limits

Four M1 game exports are now available. The underlying browser trace and 20 full pose reports remain unavailable. Script growth after warm returns, the exact share of slow ticks attributable to clearance, and the cost of a conservative visibility selector remain open. Software WebGL results support counts only. Recheck integrated builds on physical GPUs, with a real recorder trace, across both seat orders and stable input queues. Compare online play separately. Four-seat behavior, WebGPU and cross-browser performance remain unqualified.

The 63-player control used an in-memory score-limit override because the initial match ended before prewarm. Browser exclusions include two Jasper worker attempts under contention that missed the warm gate, an optional object query that crashed the main-thread control after its memory census, and unfinished WebGL results. These exclusions and the successful controls are described in the individual reports. No unready depth result was treated as hidden geometry.

## Publication checks

Phase 2 used Node 22.24.0 for the changed-file selectors. `pnpm ci:plan`, `pnpm test:changed` and `pnpm e2e:changed` returned successfully with zero mapped unit tests or browser flows. The benchmark and browser experiments in the reports ran separately. All phase 2 paths were checked against the initial audit commit, including whitespace and report links. The branch is for oversight, with no landing request.

## Phase 1 results

The [phase 1 report](AUDIT.md) contains 32 findings and proposals with priorities, evidence, confidence, source links, risks and verification. Section 10 contains the timing and structural comparisons. Sections 12 and 13 cover concurrent work, acceptance criteria and remaining tests. The [ledger](BENCHMARKS.md) records test selections, controls, exclusions and the procedure behind each diagnostic. The Low and split-reach retries both passed the initial readiness check. The camera routes differed across configurations. Their counts do not establish a performance gain.

### Completed phase 1 investigations

- Reviewed ownership, architecture, recent trains, perf-pass-2, recorder, hand alignment, split work and shelved experiments. The browser results use main before the newer body-culling change. Lane B’s [approved six steps](https://github.com/Dsoto1/splitters/blob/16ca1fde5c5c79bc444a8257ba386c172b9b8cd8/docs/QUEUE.md) are mapped to the findings in section 12.
- Built the production client. Ran focused main and WIP tests, six real-rig characterization cases, timing and queue fixtures, editor persistence and rule checks, terrain undo, large-panel DOM counts and three same-tab menu returns. A scenario test timed out under contention. All 20 tests in its file passed on rerun at the original timeout.
- Ran 32- and 96-bot wall-time measurements, five-seed clump and eight-vehicle tests, a 360-snapshot comparison, real two-seat browser probes and separate GL draw-suppressed counters. The clump ratio passed at 1.122. St. Jasper's 96-bot clump exceeded 16.67 ms on 56 of 900 ticks here.
- In the initial three-return test the first return left one disposed scene reachable. It cleared on the second return and stayed clear on the third. This short early-exit series cannot certify leak freedom.

### Original high-priority findings for requalification

| Priority | Review first | Next proof |
|---|---|---|
| P0 | [E01](AUDIT.md#finding-e01) and [E02](AUDIT.md#finding-e02) — unreadable latest edits and a lost first true event | Full editor Save, reload, undo, recovery and Test with disposable documents. |
| P0 | [A01](AUDIT.md#finding-a01) and [A02](AUDIT.md#finding-a02) — early visibility while animation has yet to start | Per-life clip writes, final palettes and seat-specific first visible captures in cold and late joins. |
| P0 | [T01](AUDIT.md#finding-t01) — hitch attribution uses the wrong frame | Deterministic interval and overlap assertions before interpreting long stalls. |
| P1 | [N01](AUDIT.md#finding-n01), [N02](AUDIT.md#finding-n02), [T03](AUDIT.md#finding-t03) — paired snapshot delivery, backlog and second-camera totals | Replay burst ordering, add synchronized clocks and reconcile pass counts. |
| P1 | [A03](AUDIT.md#finding-a03), [R01](AUDIT.md#finding-r01), [S02](AUDIT.md#finding-s02), [E03](AUDIT.md#finding-e03) — repeated palettes, culling validation, movement debt and undo retention | Qualify the existing lane B work, test timed respawns and compare exact undo histories. |

### Phase 1 build checks

The four package type checks passed in phase 1. The initial Node 24 pre-push run reported a content mismatch. [C05](AUDIT.md#finding-c05) isolates 26 signed-zero differences across nine conifer GLBs. A separate full `pnpm content:check` on Node 22.24.0, matching CI’s major version, passed. The Node 24 run was stopped after that result. No complete pre-push pass is claimed. The change selector found zero associated unit tests or browser flows. The [ledger](BENCHMARKS.md) explains the check results. No generated file changed.
