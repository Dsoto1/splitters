# Tile Trigger · MapMaker capacity and recovery

16 December 2026 · [Main c8634f80c](https://github.com/Dsoto1/splitters/commit/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39) · format v79 · [Master list](MASTER.md) · [Community maps](COMMUNITY-DISCOVERY.md)

**Protect the library first.** The current importer can report success while displacing every saved piece. There is room to offer more history and terrain choices within the current format. Neither a new map format nor a higher upload ceiling is needed for these first steps.

| ID | Evidence | Recommendation |
|---|---|---|
| [CL01](#cl01) | Saving a 65th distinct item removes the oldest. A batch can replace the whole collection. | Address silent loss before raising either library limit. |
| [CL02](#cl02) | Twenty labels are shown for a 500-step stack. Two tabs can leave 11 ordinary versions. | Offer 100 browsable steps, protect milestones separately and count ordinary versions transactionally. |
| [CL03](#cl03) | Two proposed rectangles used fewer navigation cells than Huge. A 640 m square needed nearly four times as many. | Start with 320 × 160 and 400 × 200 m in both orientations. Profile larger choices separately. |
| [CL04](#cl04) | All 90 compact files reopened and retained their canonical hashes. Storage fell about 40% before compression. | Test an internal compact writer and keep the current safety limits. |

These were four parallel investigations. They authorize no production changes. The [audit claim](https://github.com/Dsoto1/splitters/blob/efbd67f3bfb025383ef6b128e31996a9858628ad/HANDOFF.md#L8-L10) covers documentation alone. The probes read pinned source and data with Node 24.22.3 on Linux. They used in-memory fixtures or isolated temporary storage. No map file was changed. No live account, game session, shared branch, deployment or CI job was used for testing.

**Coordination.** Lane B already owns [MR01–MR06](https://github.com/Dsoto1/splitters/blob/f29ba42b6a7df9b358332f79d5a581444959347d/docs/QUEUE.md#L152) and [LR01](https://github.com/Dsoto1/splitters/blob/f29ba42b6a7df9b358332f79d5a581444959347d/docs/QUEUE.md#L161). The [recovery branch](https://github.com/Dsoto1/splitters/commit/df2bd7d9f1c1b7d4378cb92a1a883703a591305d) was inspected separately. Its [check](https://github.com/Dsoto1/splitters/actions/runs/49777223243) failed on editorpieces, editortools and mapmakerRecovery. These probes give no explanation for those failures. Keep the existing recovery work first. Review storage changes with B after both writers are verified. Lane A can check the file, host and join contracts before any change to serialization. All proposals are subject to the existing feature order and claims.

## CL01

### How a successful import can displace prior work

**Protect originals before expanding to 256.** Importing 64 distinct new pieces into a full library produced 64 successful writes and left **zero of the original 64**. A separate limit drops input after item 64 before validation. This affects reusable browser entries. Embedded map copies have separate limits of [64 pieces](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/schema.ts#L1885-L1889) and [32 looks](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/schema.ts#L1352-L1353).

Node 24.22.3 with `--experimental-transform-types` ran the pinned [piece](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/storage.ts#L173-L207) and [look](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/storage.ts#L269-L303) save/list functions against in-memory `localStorage`. Use numbered, valid copies of `setpiece.trench_end` as `local.p001` onward and looks with glass set to none as `my_l001` onward. Restore the 64-item snapshot between trials.

| Trial | Observed result |
|---|---|
| Save 1–64, then 65 | Both libraries reported success and kept 65 through 2. |
| Update 1 at capacity, then add 65 | Update preserved all 64 IDs and moved 1 to the front. Adding 65 removed 2. |
| Reject writes one byte below the prior value | Both saves returned false and preserved earlier bytes. A separate injected read failure followed by a successful write retained only 65. |
| Import 65 valid pieces in a 32,176-byte JSON array | 64 definitions, zero problems. Item 65 passed alone. Invalidating item 1 gave 63 definitions and one problem. A valid file padded to 2 MiB passed, one byte more failed. |
| Seed 256 in each legacy key, update the newest | Both lists initially read 256. Each update cut its list to 64. An older tab could undo a capacity increase on those keys. |

The [parser](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/storage.ts#L239-L260) slices first. The [editor](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/setPieceTools.ts#L982-L1000) counts successful writes. Replaying validation and saves for IDs 65–128 displaced IDs 1–64. Two writes with one ID left one entry. The probe covered storage functions. Browser UI, IndexedDB migration and browser quotas remain untested.

Each save rewrites a JSON array. Modeling 256 distinct IDs in the current wrapper with fixed-width names and ISO dates produced **138,241 UTF-8 bytes** for `trench_end`, **1,169,921** for `courtyard_gate_wall`, **14,607,105** for `hall_centre` and **28,929** for simple looks. The large example crosses an illustrative 5 MiB budget at 92 entries. Browser accounting and other origin data vary.

**Recommended acceptance criteria**

1. Refuse overflow explicitly, preserve originals, allow deliberate same-ID updates and report skipped, conflicting and invalid imports. Keep the file-size guard. Block writes after unreadable storage.
2. For expansion, use per-ID IndexedDB records following the [map migration pattern](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/localMaps.ts#L186-L235). Verify IDs, timestamps and content before retiring legacy data. Preserve a readable fallback and retry after denied or aborted writes.
3. Test repeated and interrupted migration, stale tabs, reload, same-ID edits and 65/256/257 distinct saves in both libraries. With adequate space all 256 must reopen. At quota or the chosen ceiling, report refusal and preserve prior entries. Check batch counts against durable IDs and keep map limits unchanged.

**Keep an export path.** A full collection export should include an entry count and version, then show a preview of conflicts and skipped entries on import. Keep import limits explicit. Splitting a large archive must preserve a way to reconstruct the entire collection. A silent cap of 64 on the receiving side would undermine backups.

## CL02

### MapMaker undo visibility and named checkpoints

**Recommendation for review.** Let makers browse the latest 100 steps in a scrollable menu and keep the 500-step session limit. Plan named checkpoints separately with lane B after save recovery. Both are proposals.

#### What makers can reach

The [editor uses the default limit](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/editorApp.ts#L557-L560) of [500 steps](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/editor/commands.ts#L529-L568). [Undo history](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/topBar.ts#L190-L259) requests [20 labels](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/topBar.ts#L14-L15), newest first. Selecting a row undoes through that step. The [fixed menu](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/editor.css#L533-L557) has no local height or scroll bound. Raising the row count alone risks putting older choices off screen.

In Node 24.22.3, I ran the pinned `EditHistory` with numbered, in-memory metadata edits. I checked label order, every Undo and Redo result and the document after each step. The 100-label column reports a direct method call.

| Edits | Current label count | Requesting 100 | Undo steps available | Earliest reachable edit |
|---|---:|---:|---:|---|
| 0, 1, 19, 20 | All | All | All | Initial state |
| 21, 99, 100 | 20 | All | All | Initial state |
| 101, 499, 500 | 20 | 100 | All | Initial state |
| 501 | 20 | 100 | 500 | 1 |

After 101 edits, 100 undos reached edit 1 and fired 100 change callbacks. Redo reached edit 2. A new edit cleared Redo. [Reset](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/editor/commands.ts#L641-L648) cleared both stacks. A 100-edit stroke took one undo. A whole-document restore round-tripped in one Undo and Redo, matching the [Restore command](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/mapSaving.ts#L461-L481).

#### What survives reopening

I passed numbered strings and distinct timestamps to [the version writer](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/localMaps.ts#L435-L473) using the [repository’s in-memory storage helpers](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/test/memoryIndexedDb.ts#L7-L90). One writer kept saves 11 through 2 after reopening. A simulated failed twelfth write preserved all ten and save 11. The localStorage fallback kept the latest file with zero versions.

**The ten-save limit depends on a fresh list.** Two module instances loaded saves 11 through 2, then wrote 12 and 13 in sequence. Both dropped 2. A fresh instance listed eleven versions, 13 through 3. This reproduced excess retention on pinned main. No data loss was observed in this case. The probes exercised neither a browser nor the recovery branch.

Lane B’s separate [recovery code at df2bd7d9](https://github.com/Dsoto1/splitters/blob/df2bd7d9f1c1b7d4378cb92a1a883703a591305d/packages/client/src/localMaps.ts#L731-L783) checks the saved copy, protects newer drafts and can preserve unreadable bytes. Its [retention rule](https://github.com/Dsoto1/splitters/blob/df2bd7d9f1c1b7d4378cb92a1a883703a591305d/packages/client/src/localMaps.ts#L703-L707) exempts recovery notes. The [version list](https://github.com/Dsoto1/splitters/blob/df2bd7d9f1c1b7d4378cb92a1a883703a591305d/packages/client/src/editor/mapSaving.ts#L641-L665) still displays save dates and map names. A maker needs a separate label for a milestone that survives routine saves.

#### Acceptance checks

- **History.** Show up to 100 labels and the total available. Keep row 100 reachable by keyboard and pointer on short screens. Verify Escape, focus return, repeat labels, Undo through the chosen row and stepwise Redo. Invalidate stale choices after a revision or document change. Check responsiveness with all 100 callbacks.
- **Checkpoints.** Start with naming an existing readable save. Preserve an immutable copy under a unique ID outside ordinary pruning. Show date, size and label separately. Verify survival across reload and 11 more saves, including a stale or older tab. Read current retention metadata inside the write transaction. Keep recovery records separate and require explicit confirmation before deletion, including [map deletion](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/localMaps.ts#L297-L309).
- **Failure and restore.** Simulate quota refusal, unavailable IndexedDB and unreadable versions. Preserve prior saves, drafts and checkpoints, offer Export and report failure. Restoring on the same map should create one undoable edit. Require an explicit checked Save to replace the library copy.

**Storage choice.** There is [no fixed map-count limit](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/localMaps.ts#L1-L16). Main keeps [10 rolling drafts across maps and 10 ordinary versions per map](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/localMaps.ts#L49-L52). Without IndexedDB the fallback has [five drafts](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/localMaps.ts#L383-L398) and no version history. The hub’s [50-version official publishing history](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/server/src/publish.ts#L10-L34) is a separate system. A local save still needs an export for recovery outside this browser.

For a later capacity trial, 30 drafts and 30 ordinary versions per active project are candidate ceilings. At the 3 MiB file limit, 30 full versions of one map alone could occupy 90 MiB before overhead. Fifty could occupy 150 MiB. Measure available space and actual serialized bytes. Warn before quota exhaustion and preserve unsaved work. Offer export and deliberate cleanup. Do not silently discard drafts, named checkpoints or recovery records. Confirm the write and readback before calling any backup successful.

## CL03

### Larger and rectangular presets

**Recommendation for lane B.** Start with explicit 320 × 160 and 400 × 200 m choices in both orientations. Preserve the 160 m default, all existing squares, Sky, player suggestions and layout precedence. Both rectangles fit the current Terrain tool and stay below Huge's navigation grid estimate. Treat 480–640 m options as profiling cases pending owner direction on larger footprints. The present format already represents these grids.

#### Two entry points give different results

[New map](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/newMapSetup.ts#L33-L75) passes one side at fixed 2 m. [The dialog](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/mapSaving.ts#L261-L294) selects by a single number, so a rectangle sharing a width with a square needs its own key. [Create terrain](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/terrainTools.ts#L567-L579) accepts width and depth separately and clamps each typed side to 32–400 m. Reuse its [spacing and rounding logic](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/terrain.ts#L268-L296). Show actual dimensions, orientation, 4 m bays and grid spacing before creation. A 321 × 159 input resolves to **320 × 160 at 2.5 m**. A 399 × 199 input resolves to **400 × 200**. Presets should resolve exactly.

#### Measurements at c8634f80

Node 24.22.3 ran the pinned `terrainSpacingFor`, `newTerrain`, `starterTerrainRules`, [`terrainTriangles` and `terrainBoundary`](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/terrain.ts#L329-L373) in memory. All four corners sampled at −0.15 m on every row. JSON bytes are UTF-8 for the compact flat terrain alone with default ground, starter rules and empty foliage. Mesh bytes sum the returned position and index buffers. Full [editor saves](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/validate.ts#L634-L653), painted terrain and expanded maps have different sizes. [Raw and expanded checks](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/budgets.ts#L15-L20) remain 3 MiB each.

| Ground in m | Grid in m | Vertices | Triangles | JSON B | Mesh B | Estimated nav cells |
|---|---:|---:|---:|---:|---:|---:|
| 96 × 96 | 2 | 49 × 49 | 4,608 | 9,643 | 84,108 | 240,100 |
| 160 × 160 | 2 | 81 × 81 | 12,800 | 26,155 | 232,332 | 656,100 |
| 240 × 240 | 2 | 121 × 121 | 28,800 | 58,319 | 521,292 | 1,464,100 |
| 320 × 320 (Huge) | 2 | 161 × 161 | 51,200 | 103,279 | 925,452 | 2,592,100 |
| 320 × 160 | 2 | 161 × 81 | 25,600 | 51,917 | 463,692 | 1,304,100 |
| 400 × 200 | 2.5 | 161 × 81 | 25,600 | 51,920 | 463,692 | 2,030,100 |
| 400 × 400 | 2.5 | 161 × 161 | 51,200 | 103,281 | 925,452 | 4,040,100 |
| 480 × 240 | 3 | 161 × 81 | 25,600 | 51,918 | 463,692 | 2,916,100 |
| 480 × 480 | 3 | 161 × 161 | 51,200 | 103,279 | 925,452 | 5,808,100 |
| 600 × 200 | 4 | 151 × 51 | 15,000 | 30,638 | 272,412 | 3,040,100 |
| 640 × 320 | 4 | 161 × 81 | 25,600 | 51,918 | 463,692 | 5,168,100 |
| 640 × 640 (stress control) | 4 | 161 × 161 | 51,200 | 103,279 | 925,452 | 10,304,100 |

**Why area matters.** The estimate divides each span including 1 m barriers at each end by [0.2 m](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/nav/index.ts#L45-L46) and multiplies. Recast uses [combined geometry](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/nav/index.ts#L257-L277) and [rejects over 16 million cells](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/nav/solo.ts#L233-L250). Extra geometry and [a fitted 4 m margin](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/geometry.ts#L1449-L1473) can enlarge the span. Coarsening 640 × 640 m from 2 to 4 m cuts triangles from 204,800 to 51,200 and mesh bytes from 3,694,092 to 925,452, while both grids still imply 10.30 million nav cells, 3.98× Huge. This trades sculpting detail for fewer triangles. A forced 800 × 800 m at 4 m fits the terrain schema yet implies 16,080,100 nav cells with barriers. These are geometry calculations. The independent Recast checks below test the grid estimates. The geometry pass did not measure client frames or hardware capacity.

**Existing evidence.** Read all 90 top-level `maps/*.json` blobs with Git. Of 49 terrains, 10 are rectangular and four exceed 320 m on at least one axis. These include [St. Jasper’s](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/maps/st_johns.json#L18657-L18664) at 400 × 300 m, [Iron Coast](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/maps/iron_coast.json#L6298-L6305) at 380 × 320 m with 78,385 vertices and [Iron Maw](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/maps/iron_maw.json#L15921-L15928) at 480 × 480 m with [408 × 408 m bounds](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/maps/iron_maw.json#L16269-L16280). Correct [the budget guide](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/docs/MAP_BUDGETS.md#L9-L16) to distinguish [161 default and 321 hard vertices per side](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/terrain.ts#L47-L54). The [400 m soft warning measures entity centres](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/validate.ts#L732-L735). Iron Maw's centre span is 380 m. An empty large preset can pass that check.

**Acceptance for the lane.** Test matching dimensions and centres from both entry points, swapped axes, odd rounding, Sky, manual selection after changing players, controller and keyboard selection, template round-trip, fitted walls and edge collision. Save, reopen and undo a resize with painted cells near each edge. Verify both byte gates and the minimap. Compare Huge, each candidate and Iron Maw on the same hardware and content density. Record actual Recast bounds, cells, build time and peak memory, editor stroke and undo latency, load time, bot traversal and frame-time tails for one and two local views. Keep larger choices out of automatic suggestions until the leads review those results.

#### Navigation builds on flat ground

I replayed the sizing calculation through [NavWorld.build](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/nav/index.ts#L252-L280) with Recast 0.43.1. Each build ran serially in its own Node process. After navigation initialization, I passed terrain triangles at −0.15 m and four perimeter barriers. Timing covers the build call only. The [Wasm heap](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/nav/solo.ts#L71-L103) starts at 64 MiB and grows in steps. The table shows its final capacity, which differs from live allocations, peak process RAM and total scene memory.

| Ground in m | Actual grid cells | Build time in ms, all valid runs | Final Wasm MiB |
|---|---:|---|---:|
| 320 × 320 | 2,592,100 | 2,462 / 2,414 / 2,297 | 64 |
| 320 × 160 | 1,304,100 | 901 / rotated 935 | 64 |
| 400 × 200 | 2,030,100 | 1,710 / 1,686 / rotated 1,795 | 64 |
| 480 × 240 | 2,916,100 | 2,547 | 76.81 |
| 400 × 400 | 4,040,100 | 4,555 | 112.38 |
| 480 × 480 | 5,808,100 | 7,681 / 7,260 | 161 |
| 600 × 200 | 3,040,100 | 2,310 | 76.81 |
| 640 × 320 | 5,168,100 | 4,920 | 142.81 |
| 640 × 640 | 10,304,100 | 16,028 | 284.56 |
| 800 × 800 | 16,080,100 | Rejected by the 16 M guard | — |

All 15 successful builds matched the estimates. Both diagonals between points 6 m inside the corners returned two route points on each build. A query from the centre to 10 m beyond the east edge returned no route each time. The 800 m control stopped before the heightfield. A preliminary route call used arrays where the API expects x/y/z objects. I corrected the fixture and excluded that run.

The 480 m square took roughly three times the Huge build time on this machine. A long rectangle can add room at much lower cost. These are small samples on empty terrain with no obstacles, fitted bounds, gameplay or rendering. The 480 m case uses Iron Maw’s dimensions only. The measurements cannot establish a safe device tier or predict frame rates.

## CL04

### Compact serialization and save compatibility

**Use compact JSON first for private local copies.** Preserve the readable repository format for reviews and keep the current [3 MiB checks](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/validate.ts#L71-L79) on files and [expanded content](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/validate.ts#L361-L375). The [8,192 entity cap](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/mapKeys.ts#L12-L17) also applies after expansion.

| 90 files, bytes summed | Existing representation | Compact representation | Saving |
|---|---:|---:|---:|
| Repository JSON, before migration | 24,783,473 | 14,976,993 | 39.6% |
| Same, gzip each separately | 1,976,317 | 1,782,676 | 9.8% |
| Current editor serializer, after migration | 24,771,950 | 14,970,894 | 39.6% |
| Same, gzip each separately | 1,973,538 | 1,780,115 | 9.8% |

**Reproduction.** Read the 90 top-level [map files](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/maps) with Git, including test fixtures. They were versions 50–66. Measure UTF-8 bytes using Node Buffer.byteLength and default zlib gzipSync per file. Compare the raw blob against JSON.parse followed by JSON.stringify and one newline. Next run both through loadMap with forEditing true. Compare the resulting current editor document written with the [production serializer](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/validate.ts#L633-L653) against JSON.stringify of the same document with one newline. No repository map was regenerated.

- All 90 original and compact inputs returned deeply equal editor results, including 16 validation issues across 13 maps. All loaded. The two current writer forms reopened with equal editor and default play-load results on all 90. The [canonical hash](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/map/identity.ts#L43-L55) of each migrated document survived the compact reopen. Both writer forms returned equal map identities. Deep equality matters because the hash excludes editor-only fields.
- Reloading each JSON-encoded played document with the played flag succeeded 90/90. St. Jasper’s was the largest expanded result at 1,455,435 bytes and 5,154 entities despite a 344,769-byte compact editor file. Formatting offers no equivalent reduction in navigation or runtime work.
- Negative control on compact St. Jasper’s with trailing JSON whitespace, forEditing true. 3,145,727 and 3,145,728 bytes loaded. At 3,145,729 bytes the loader returned budget.bytes. The [4 MiB import screen](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/editor/storage.ts#L160-L163) and [6 MiB inflated transport limit](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/net/peerZip.ts#L57-L64) serve different purposes.

**Before changing a writer.** Confirm both LR01 save paths preserve match defaults, protected recovery copies, release identity, Unicode, unfinished maps and quota failures. Include authored v79 files, mixed old/new tabs and a set-piece-heavy map whose file fits while expansion exceeds the limit. Verify import, export, publish validation and actual network joins separately. The probe exercised the loader and serializer in memory. It measured neither browser quota nor wire traffic. No higher cap, downlevel compatibility or speedup is established.
