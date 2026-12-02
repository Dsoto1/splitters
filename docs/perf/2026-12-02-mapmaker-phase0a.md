# MapMaker phase 0, part A: stability and safety (2026-12-02)

A helper of lane A, `wip/mapmaker-0a`. The first part of phase 0 of "MapMaker rebuilt around parts" (docs/MAPMAKER_PARTS.md;
QUEUE plan step 3b): MapMaker opens St. Jasper's again, autosave and saves can't be lost quietly, and the two times phase 1
will gate (an edit, Test start) are measured and printed. Fixes 1a-1c of docs/perf/2026-11-29-mapmaker-stjasper.md.

## In plain English

- **A crash in a navigation check can't loop any more.** A check writes a mark to this browser's storage as it starts and
  takes it away when it answers, is stopped, or the page closes normally. MapMaker started with the mark still there
  (the tab died in a check) opens with navigation checks off, says so in a calm notice at the top with **Turn navigation
  checks on**, and shows a line in the issues list (`editor/navCheckGuard.ts`, `MapChecks.startGuard`). The owner's
  reload loop on the St. Jasper's remix ends at the first reload.
- **The check asks for less and can't ask for gigabytes.** Recast now frees its heightfield as soon as the compact one is
  made and its compact heightfield and contours as soon as the polygons are (a build with links kept all of them to the
  end): Recast's memory on St. Jasper's 128 → 89 MB. A build whose grid would pass 16 M cells (800 × 800 m at 0.2 m; the
  biggest shipped map, Iron Maw, is 5.8 M) stops with an error before allocating anything, so walls or ground far outside
  a map (a bounds bug, or a 2.5 km terrain, which the format allows) can't take the tab down. A big map's check (over 2 M
  cells) ends its worker when it is done, freeing its WebAssembly memory (`?perfoff=navend` keeps it, as before).
- **The y = -10,000 bounds don't reach the navmesh.** A breakable wall section with no boxes gets placeholder bounds at
  y = -10,000 (`sim/breakWalls.ts`), but those bounds are only used for blasts and debris: the navmesh's input on
  St. Jasper's with every set piece's walls breakable is the map and its ground (x -201..201, y -28.9..51.2,
  z -151..151). A unit test holds it (`shared/test/navMemory.test.ts`).
- **St. Jasper's check measured, in a browser and headless.** Without the owner's remix (not in the repo) the crash
  itself doesn't reproduce here: on `st_johns` with every set piece's walls marked breakable (19 sections) the check's
  worker peaks at about 0.6 GB, and the renderer at 1.5-1.6 GB during the check (0.6 GB at rest). What the remix adds
  that St. Jasper's doesn't have is still the open question of fix 1b; the guard, the cap and the report (below) are
  there for when it comes back.
- **Drafts in IndexedDB, failures said.** Drafts were in localStorage (five maps, a list re-parsed in full on each write
  0.4 s after an edit, a refused write ignored). They are in the library's IndexedDB now (database v2: `draftMeta` /
  `draftFiles`), one row per map written per draft, no other draft read; ten maps' drafts kept. Old drafts move in once
  (and are read from localStorage until the move is written). A refused draft write says so in a toast, once until one
  goes through. Save failures already did.
- **Versions.** Each Save keeps that save as a version (the last ten per map; the map and its version are one write).
  Open… → **Versions…** beside a saved map lists them; **Restore** brings one back as an edit (one undo step, the
  `setDocument` command), never written until you Save.

## Numbers

### The navigation check's build (headless: `tsx packages/server/src/tools/nav-memory.ts st_johns --walls`)

| St. Jasper's, every set piece's walls breakable | before | after |
| --- | --- | --- |
| input | 216,971 triangles, x -201..201, y -28.9..51.2, z -151..151 | same |
| grid / spans | 2010 × 1510 = 3.04 M cells, 3.42 M spans | same |
| Recast WebAssembly memory after the build | 128 MB | **89 MB** |
| the check process's peak (node) | 645 MB | 602 MB |
| check time (this machine, loaded) | 3.5-3.9 s | 3.5-4.3 s |

### In the browser (`?memory=1`; Chromium headless with software GL, this shared machine)

| St. Jasper's in MapMaker | navigation worker kept (`perfoff=navend`, as before) | ended after the check (now) |
| --- | --- | --- |
| renderer at rest on the starter map | 586 MB | 636 MB |
| renderer peak during the check | 1,491 MB | 1,600 MB |
| renderer 15 s after the check | 1,273 MB | **1,191 MB** |
| page script heap after the check | 104 MB | 93 MB |

The renderer numbers move by ±100 MB between runs here (other sessions share the machine); the worker ended after the
check frees about 80-120 MB of the renderer at rest.

### Edit and Test start (`node tools/perf/mapmaker-times.mjs`, after `pnpm build`)

St. Jasper's, three rounds each, medians (software rendering: the times are this machine's, compare runs on one machine):

| | 2026-11-29 (owner's Mac, DevTools) | now, here |
| --- | --- | --- |
| an edit that redraws the whole map (a set piece's walls breakable): `refresh` (of which `view.setMap`) | 2.2 s (2.16 s) | **459 ms (441 ms)**; rounds 779 / 459 / 400 |
| move a set piece 1 m: `refresh` (`setMap`) | | 601 ms (581 ms) |
| Test start: the match ready (`TEST ready`) | ~10 s | **4.6 s** (4.0 s in a second run) |
| Test start: the loading screen gone | | 57 s (software GL warming shaders) |
| navigation check after opening the map | (crashed) | 10.3 s |

Findings for phase 1 (not optimized here): every edit, a 1 m move included, still goes through `EditorView.setMap` for
the whole map (0.4-0.8 s here, 2.2 s on the owner's Mac with 2,500 more listeners), so the phase 1 gate of 100 ms an edit
needs edits that rebuild only their pieces (fix 3 of the 11-29 doc). The match is ready in 4-5 s here, under the 5 s
gate, but the loading screen stays up much longer on software GL (shader warm-up), so phase 1 should gate on the time to
the first smooth second on a real GPU (`tools/perf/test-start.mjs` measures it) rather than on `TEST ready`.

## How to measure again

- `node tools/perf/mapmaker-times.mjs [map name]` prints `MAPMAKER_TIMES map=… edit_ms=… edit_setmap_ms=… move_ms=…
  test_ready_ms=… test_loading_gone_ms=… nav_check_ms=… browser_peak_mb=… browser_after_check_mb=…` (`TIMES_JSON` for the
  numbers as JSON, `TIMES_QUERY=&perfoff=navend` for the kept worker).
- `pnpm --filter @tiletrigger/server exec tsx src/tools/nav-memory.ts [map] [--walls]`: the check headless, with its
  input, grid and Recast memory per step (`lastSoloReport`).
- In MapMaker, `?memory=1`: the status bar's memory readout's tooltip names the last navigation check's grid, triangles,
  spans and Recast memory, and says when navigation checks are off.
