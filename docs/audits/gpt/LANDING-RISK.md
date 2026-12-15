# Which branches need coordination before the next landing?

**15 Dec 2026 · 20:06 UTC snapshot** · [Master list](MASTER.md) · [Earlier CI study](CI-THROUGHPUT.md) · Main [43d6a48f](https://github.com/Dsoto1/splitters/commit/43d6a48fc7054d708ec0a5efc022886d4926d456) · B’s check candidate [196470b9](https://github.com/Dsoto1/splitters/commit/196470b9103d3e4ca2c0d2d03d51787d8d2c8716)

**Prepare two handoffs first.** The save guard overlaps the newly landed map defaults. The host succession change overlaps B’s rejoin work if the current train lands. These are small, specific decisions about what the combined code must preserve. The other large cluster is mostly comments and imports. No need to serialize every change touching `session.ts` or `e2e/run.mjs`.

## LR01 · Preserve map defaults and the last readable save

B’s `fix-mapmaker-logic-caps` is already an ancestor of `fix-map-recovery`. They share **one** collision in `saveToLibrary`. Main [adds match defaults to the library entry](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/storage.ts#L102-L108). The [guard](https://github.com/Dsoto1/splitters/blob/683f1f878653b2f304d18dbbe5237fb38c0e1a75/packages/client/src/editor/storage.ts#L155-L162) serializes the stamped document, refuses an unreadable result and writes the checked bytes. Taking either side wholesale can drop part of that contract.

- Resolve once in the parent and carry it to the recovery work. Check normal and versioned writes. Save and reopen a v78 map with custom defaults, then attempt an invalid Logic save. Require unchanged previous bytes, timestamp and library index after rejection. Repeat with a newer unknown format and a stale open tab. Keep draft recovery tests separate.
- [Main is v78](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/mapKeys.ts#L11) after the [map train](https://github.com/Dsoto1/splitters/actions/runs/49617213451). The [v79 successor](https://github.com/Dsoto1/splitters/blob/72959333e3ddd996376d9c51a8455cd93e6a83e7/packages/shared/src/map/mapKeys.ts#L11) carries the older waterfall history. Never land the superseded v77 waterfall head separately. Ancestry alone does not preserve format order.

## LR02 · Preserve both sides of admission and succession

A’s `host-continuity` and B’s `fix-rejoin-full` touch one hunk in [the browser host](https://github.com/Dsoto1/splitters/blob/196470b9103d3e4ca2c0d2d03d51787d8d2c8716/packages/client/src/game/matchHost.ts#L898-L926) and one import in [the host test](https://github.com/Dsoto1/splitters/blob/134aaf7a3dc174b884cc26a1fb6ea01450f708de/packages/client/test/localHost.test.ts#L2). B identifies a returning guest before applying the full-host limit, validates the replacement and retires the old link. A records the [checkpoint reader version](https://github.com/Dsoto1/splitters/blob/134aaf7a3dc174b884cc26a1fb6ea01450f708de/packages/client/src/game/matchHost.ts#L907-L918) in the same spot. Starting again from the old full-host check can undo N07. Dropping the version can break succession.

**After B’s landing**, A should carry forward the new order and retain the capability field, including its legacy default. Test a valid same-key replacement at capacity, an unrelated join, a refused replacement while the old link remains usable and host loss immediately after a score. Include old and new checkpoint readers. Preserve both test imports and suites. Include the pending [map compatibility cases](MIXED-VERSIONS.md) when the design is approved. The text check says nothing about whether BT01, BT02 or MV01–MV03 are fixed.

## LR03 · Separate repeated mechanical overlap from lost coverage

| Pair or family | What overlaps | Smallest useful check |
|---|---|---|
| `perf-splitanim` and `perf-m1-review` × the view budget and four descendants | Ten pairs, one comment boundary. [Opt-in skinning](https://github.com/Dsoto1/splitters/blob/17c68ae44e2e9305cb0c13fc5517a896676e60c7/packages/client/src/game/perfSwitches.ts#L90) meets [view budget text](https://github.com/Dsoto1/splitters/blob/750e45fd306d181c3858e4f16cfc25a210b9a172/packages/client/src/game/perfSwitches.ts#L90-L93). | Keep both descriptions. Check opt-in and default switches separately. No runtime statement collided there. |
| `fix-facing-life` × four-seat chain | Six pairs, same import. [Facing helper](https://github.com/Dsoto1/splitters/blob/c32e562dd1e03eedf70c60d1971cff77739ac138/packages/client/src/game/session.ts#L210-L211) and [seat colours](https://github.com/Dsoto1/splitters/blob/e5f23644e77a0dbcd0c967c20c304c757e117f74/packages/client/src/game/session.ts#L210). | Retain both, run type checks and verify orientation after respawning each seat. |
| Lake palette × waterfall successor | [Lake constructor](https://github.com/Dsoto1/splitters/blob/f8f1a100d3ff1535b3a13e11433e6ddd48ed8a0f/packages/shared/src/editor/mapActions.ts#L28-L29) and [river helper](https://github.com/Dsoto1/splitters/blob/72959333e3ddd996376d9c51a8455cd93e6a83e7/packages/shared/src/editor/mapActions.ts#L28-L29) change adjoining imports. Queue edits also overlap. | Keep the owner’s Lake → ramp → waterfalls order. Exercise both actions, save and reopen after migration. |
| Group 1 × waterfall successor | The [existing flow list](https://github.com/Dsoto1/splitters/blob/0c225150e812a11883fc196e0de77322364f21fd/e2e/run.mjs#L18411) and the [High-quality water path](https://github.com/Dsoto1/splitters/blob/72959333e3ddd996376d9c51a8455cd93e6a83e7/e2e/run.mjs#L18966-L18971) edit the same `flashing6` entry. | Verify both moment lists still run. A parse pass alone can silently lose coverage. |

**Recorder route.** `perf-recorder` already contains [T01](https://github.com/Dsoto1/splitters/commit/2cde239039ad8f1387835462021891bc4bbacb27) and is an ancestor of both performance tips. It had zero unresolved text pairs, including against both reference commits. `perf-m1-review` includes `b600c539`. The additional `17c68ae4` split-animation commit is a write-up only. Count the recorder once. If the larger performance change stalls, the leads can consider the recorder on its own after syncing and checking the resulting revision. [Its older check](https://github.com/Dsoto1/splitters/actions/runs/49514471627) alone cannot qualify it on the new main. Keep the [Phase 3 gate](PHASE3.md).

**Release notes.** The [attributes](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/.gitattributes#L1-L4) use the union driver for HANDOFF and CHANGELOG. The [combined candidate](https://github.com/Dsoto1/splitters/blob/196470b9103d3e4ca2c0d2d03d51787d8d2c8716/CHANGELOG.md#L9-L19) preserves the 0.11.0 heading and the new map items above it, with three variants of the team-colour entry and two of random names, also on [main](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/CHANGELOG.md#L9-L16). Ask the release owner to consolidate the descriptions and confirm the boundary before tagging. The text driver can keep both variants of a sentence.

## How many pairs actually need attention?

| Reference | Diverged pairs | Same file, differing tips | Same non-doc path | Raw text overlap | Needs review in either order | Non-doc review |
|---|---:|---:|---:|---:|---:|---:|
| Branch against branch | 682 | 582 | 463 | 450 | 34 | 31 |
| Against main | 37 | 32 | 28 | 25 | 3 | 3 |
| Against B candidate | 34 | 30 | 29 | 23 | 4 | 4 |

Of 703 unordered WIP pairs, 21 are ancestor relationships. Among the remaining 682, only 46 had raw conflicts outside the two union files. Of 43 with raw non-document conflicts, 12 fit the runner’s text rules. Of 367 pairs sharing `e2e/run.mjs`, 16 had raw overlap and four need review. `session.ts` was 320 → 6 → 6. `view.ts` was 243 → 0 → 0. The three order-dependent risks are queue-only. Excluding heads carried by B’s train and the withdrawn waterfall tip leaves 25 non-document review pairs among 509 diverged pairs. These counts include repeated work across stacks. They measure neither defect counts nor the probability of CI failure.

The three main cases are the two save branches and the obsolete waterfall head. The B reference adds the host handoff. Its [combined run](https://github.com/Dsoto1/splitters/actions/runs/49635217748) contains the three [ready entries](https://github.com/Dsoto1/splitters/blob/a54f1b5bc655fc25dd9a24c6814ab991a3a210ce/docs/QUEUE.md#L108-L113) in order, release, camera test and full-host rejoin. A check candidate is only a conditional reference. Follow the [landing rules](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/docs/PROCESS.md#L109-L131), including alternating lock ownership, no new checks during a train, current main and prepush before the next turn. See [Master](MASTER.md) for later movement.

## Reproduce without touching the branches

1. From the 67 `wip/` refs at 20:06:18 UTC take the 38 with tip committer date 15 Dec UTC outside main, excluding `notes-*` and this audit. Includes historical or superseded heads with that date. This is a bounded set, independent of assigned status. Earlier scan at 20:00 UTC used 41 against [3a2b25e9](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1). Rebuilt the table after the map landing so the old team-name collisions leave the count.
2. Use `git merge-base --all` per pair, exclude ancestors, then `git diff-tree --no-renames --raw -r` from the unique base to both tips. Keep shared changed paths with different tip blobs. All intersections here were text with three blob versions. Non-doc excludes Markdown and `docs/`. This is separate from CI flow selection.
3. For each triple in both directions, inspect `git merge-file --object-id --diff3 --marker-size=13 -p` in memory. Treat the two union paths as reviewable notes outside the stop count. On queue and E2E overlap apply the main [document](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/tools/ci/docMerge.mjs) and [runner](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/tools/ci/e2eMerge.mjs) text rules. The helpers were read from the initial main. Both files and the attributes were unchanged through the map landing.
4. This estimates text overlap only. No WIP scripts, branch merges, worktrees, train commands, check pushes or CI jobs. Cross-file behavior, renames, multi-branch order, generated output, syntax and downstream flow checks remain for the leads. A clean pair cannot certify a landing.

## Pinned branch inventory

All names below have the `wip/` prefix. Parent shows nearest sampled ancestor, excluding main. Only `ci-throughput` already contained the new main at this snapshot.

| Branch | Tip | Sampled parent | Review against B candidate |
|---|---|---|---|
| `ci-throughput` | [26740333](https://github.com/Dsoto1/splitters/commit/26740333cc6cf5d4037242fd07c816fefcde5927) | — | — |
| `e2e-reliability` | [fefd501d](https://github.com/Dsoto1/splitters/commit/fefd501d9778c132b1b9068e916c3031edc3e122) | — | — |
| `fix-async-loads` | [b244ec08](https://github.com/Dsoto1/splitters/commit/b244ec0853b1cf58defd97649d19e6d3fc5cb5b6) | — | — |
| `fix-avatar-retire` | [1176255a](https://github.com/Dsoto1/splitters/commit/1176255a3bb1b2d8091899032d134187a40176d8) | — | — |
| `fix-browser-resume` | [5f945575](https://github.com/Dsoto1/splitters/commit/5f945575f0ef8a2c76fe10392d8211cd1552acf8) | fix-pad-lineup | — |
| `fix-display-scale` | [ef8de573](https://github.com/Dsoto1/splitters/commit/ef8de5738c8ad956f9cd56aff45b0dde7a49a6ef) | split-screen-terrain-far | — |
| `fix-facing-life` | [c32e562d](https://github.com/Dsoto1/splitters/commit/c32e562dd1e03eedf70c60d1971cff77739ac138) | — | — |
| `fix-hud-audit` | [670f1cc3](https://github.com/Dsoto1/splitters/commit/670f1cc346c64484c6e63c1998ddaffbb1b00a7c) | — | — |
| `fix-late-model-load` | [748d2a94](https://github.com/Dsoto1/splitters/commit/748d2a943ccb4cb5234a950afc746c051d0d5a29) | — | — |
| `fix-map-recovery` | [cde34c15](https://github.com/Dsoto1/splitters/commit/cde34c15deca9f6e5324f661ca3f468760c9479f) | fix-mapmaker-logic-caps | storage.ts |
| `fix-mapmaker-logic-caps` | [683f1f87](https://github.com/Dsoto1/splitters/commit/683f1f878653b2f304d18dbbe5237fb38c0e1a75) | — | storage.ts |
| `fix-pad-lineup` | [3af791b8](https://github.com/Dsoto1/splitters/commit/3af791b8553e7f5b3a5c63d1495a12be4d776d7c) | — | — |
| `fix-picker-owner` | [b150c755](https://github.com/Dsoto1/splitters/commit/b150c755a44ea2e19098aa01a964ef9bdf5fae04) | — | — |
| `fix-rejoin-full` | [d428e22e](https://github.com/Dsoto1/splitters/commit/d428e22ee3e89640cc052599f0c92c623ed41c88) | gpt-arch-tests | Included |
| `fix-splitscreen9` | [191a4c79](https://github.com/Dsoto1/splitters/commit/191a4c79cfea054e796600a90e76e869cd2f7553) | — | Included |
| `fixes-20261215` | [3df59a3c](https://github.com/Dsoto1/splitters/commit/3df59a3c0af0694d9d7520052f117006eb7c4b3e) | — | — |
| `gpt-arch-tests` | [2e61a896](https://github.com/Dsoto1/splitters/commit/2e61a896aad6b36bd8ed934f5ebbbd410499ed1b) | — | Included |
| `group1-sounds` | [0c225150](https://github.com/Dsoto1/splitters/commit/0c225150e812a11883fc196e0de77322364f21fd) | weapon-inverter | — |
| `host-continuity` | [134aaf7a](https://github.com/Dsoto1/splitters/commit/134aaf7a3dc174b884cc26a1fb6ea01450f708de) | match-integrity | matchHost.ts, localHost.test.ts |
| `match-integrity` | [f1598c7b](https://github.com/Dsoto1/splitters/commit/f1598c7bceb729516e37b1fae5923b88706fdbc7) | — | — |
| `perf-l01` | [9d12ac36](https://github.com/Dsoto1/splitters/commit/9d12ac3671894f1a79267a30fc7240b5b47565b6) | — | — |
| `perf-m1-review` | [81a54166](https://github.com/Dsoto1/splitters/commit/81a54166d959017eaf9c806a0ebdea931ce4fe5e) | perf-recorder | — |
| `perf-recorder` | [256301df](https://github.com/Dsoto1/splitters/commit/256301df3de3040230344ba4a13678b1be20edb7) | — | — |
| `perf-splitanim` | [17c68ae4](https://github.com/Dsoto1/splitters/commit/17c68ae44e2e9305cb0c13fc5517a896676e60c7) | perf-recorder | — |
| `release-0.11.0` | [3646b9b4](https://github.com/Dsoto1/splitters/commit/3646b9b40d97108d12d47c2cbd80658fa22276e9) | — | Included |
| `save-integrity` | [1fc0cd87](https://github.com/Dsoto1/splitters/commit/1fc0cd87fa9a53b858d52a3b1dc4bdc8264b64f7) | — | — |
| `split-screen-budget` | [750e45fd](https://github.com/Dsoto1/splitters/commit/750e45fd306d181c3858e4f16cfc25a210b9a172) | split-screen-four | — |
| `split-screen-far-glass` | [32ef2b7d](https://github.com/Dsoto1/splitters/commit/32ef2b7d425349ff44c6f0fd6e55a3d0d02fd308) | split-screen-render-step | — |
| `split-screen-four` | [e5f23644](https://github.com/Dsoto1/splitters/commit/e5f23644e77a0dbcd0c967c20c304c757e117f74) | — | — |
| `split-screen-pad-test` | [24eccc02](https://github.com/Dsoto1/splitters/commit/24eccc02056d4532a97401501b9df5850ccdefd7) | — | — |
| `split-screen-render-step` | [5ab076aa](https://github.com/Dsoto1/splitters/commit/5ab076aa4b62e0f2608a7cfe3930db374014a9c5) | split-screen-terrain-far | — |
| `split-screen-terrain-far` | [d9f419c7](https://github.com/Dsoto1/splitters/commit/d9f419c75987dea9c49abdfc72885af380768f0f) | split-screen-budget | — |
| `terrain-ground-tabs` | [222cce9a](https://github.com/Dsoto1/splitters/commit/222cce9ab121fdde1ee347fe759e148e4febfb30) | — | — |
| `terrain-lake-card` | [f8f1a100](https://github.com/Dsoto1/splitters/commit/f8f1a100d3ff1535b3a13e11433e6ddd48ed8a0f) | — | — |
| `terrain-ramp-vehicles` | [c10a7644](https://github.com/Dsoto1/splitters/commit/c10a76445357e650aa6dda78d07ed4de28910e18) | — | — |
| `terrain-waterfalls` | [67d720c6](https://github.com/Dsoto1/splitters/commit/67d720c68d59f66bc67b583d217cf54acde76ed5) | — | mapKeys.ts, migrate.ts |
| `terrain-waterfalls-v79` | [72959333](https://github.com/Dsoto1/splitters/commit/72959333e3ddd996376d9c51a8455cd93e6a83e7) | terrain-waterfalls | — |
| `weapon-inverter` | [0b3ff377](https://github.com/Dsoto1/splitters/commit/0b3ff377acca115d276a653d8a645f39c6bc6299) | — | — |

**Post-snapshot changes.** The [new recovery tip](https://github.com/Dsoto1/splitters/blob/63251ed755a4f85559e9b2c29f4d7dd9870bdfd6/packages/client/src/editor/storage.ts#L157-L191) creates library entries on **two** paths. At lines 165 and 189 neither includes the match defaults added on main. Reconcile both writers, even if Git flags just one. No integrated loss has been demonstrated. The [picker synced main](https://github.com/Dsoto1/splitters/commit/bc9f57ea4333f11d7a47772446410e9c44b7b97e). B has since published [admission tests and a proposal](https://github.com/Dsoto1/splitters/blob/0b5f29d77355f45336fd790d32b4390cf8a2d5b2/docs/ADMISSION_COMPATIBILITY.md#L70-L131) with an optional format field for owner review before v79. These follow-ups are outside the counts above.
