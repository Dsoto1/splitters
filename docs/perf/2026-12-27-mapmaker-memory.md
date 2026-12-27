# What long sessions leave in MapMaker's memory (CAMPUS-TOOLS, 27 December 2026)

Asked for before any new feature for linked structures (docs/QUEUE.md, CAMPUS-TOOLS). On 22 December one ended match was
still held after every Test from the second on (docs/perf/2026-12-22-mapmaker-save.md, section 6). Two questions were open: does
it grow from Test to Test, and what holds that match?

**Answer.** No ended match is held any more, after none of ten Tests. There was one small leak, in the graphics engine: every
Test left a little on each of MapMaker's meshes for good. It is mended (`packages/client/src/editor/passLists.ts`), and after
that the memory stays level.

## 1. Ten rounds

St. Jasper's, 15 bots, 1280 × 720, one page: a prop moved a metre, Test, 20 seconds of play once its shaders are built, back to
MapMaker. Branch `wip/fixes-20261226-editor2` at 7ef589093, built, before the mend; alone on the machine; no page error.

    PROBE_MAP="St. Jasper's Military Academy" PROBE_ROUNDS=10 PROBE_MATCHES=0 PROBE_TEST_S=20 PROBE_BOTS=15 PROBE_SCENES=1 \
      PROBE_QUERY='&leaveprompt=1&tips=1&keycard=1&govern=auto' node tools/perf/memory-probe.mjs

| MB | empty | map open | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Script memory, garbage collected | 72 | 491 | 552 | 567 | 570 | 580 | 582 | 584 | 584 | 587 | 589 | 590 |
| The page's process then | | 1,249 | 2,435 | 1,772 | 2,133 | 1,782 | 1,978 | 2,039 | 1,783 | 1,869 | 1,803 | |
| The graphics process then | | 654 | 907 | 939 | 993 | 955 | 949 | 942 | 951 | 952 | 961 | |
| Ended matches still held | | | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- **Level from the first return to the last:** 6,530 meshes, 490 materials, 4,007 geometries, 188 textures on the graphics card
  (the one more after every Test of 22 December is gone too), 7,062 listeners and 33,946 page nodes; the tenth return had 2
  listeners and 4 nodes more.
- **In a Test** the page's process goes up to 3.1 to 3.6 GB; 4.7 while the probe reads the whole of its memory.

## 2. The leak

Only the script memory rose. What it was came out of a list of everything made since the first return and still there after the
fourth, by the function that made it (section 5). At its top stood the engine's `releaseRenderPassId`.

Babylon keeps two lists on every sub-mesh, `SubMesh._drawWrappers` and `SubMesh._currentMaterials`, with a place for each render
pass by its number. It numbers every pass anew and never gives a number twice. As a pass goes, it wrote an empty place under that
number on every mesh of every scene, and the lists grew up to it. MapMaker's scene is parked while a Test runs, not thrown away
(at Home too), and St. Jasper's has 6,600 sub-meshes there.

- **Who makes passes that come and go:** a Test 13 on Silo Complex and 14 on St. Jasper's, on Medium: its camera, the sun's
  shadows, the sky's six pictures, the lamps' mask, the outlines' four. A visit to Characters counted nine. All go through that
  one function.
- **Who else could collect them:** nobody with many meshes. The menu's own scenes have a handful, a match's goes with it.
- **The mend:** a pass that goes leaves alone what it never drew. Test: `passLists.test.ts`, on MapMaker's own view.

The same map, fourteen Tests in one page, each left two seconds after it began (so the warm-up of section 1 isn't in it):

| | map open | after 1 | 2 | 4 | 6 | 8 | 10 | 12 | 14 Tests |
|---|---|---|---|---|---|---|---|---|---|
| Entries on one of the two lists, before | 162,900 | 325,800 | 416,829 | 599,277 | 781,725 | 964,173 | 1,146,621 | 1,329,069 | 1,511,517 |
| the same, mended | 59,366 | 59,636 | 59,996 | 60,416 | 60,836 | 61,256 | 61,676 | 62,096 | 62,516 |
| of them in use | 6,600 | 6,600 | 6,600 | 6,600 | 6,600 | 6,600 | 6,600 | 6,600 | 6,600 |
| Script memory, MB, before | 504.5 | 531.4 | 547.1 | 568.3 | 572.9 | 578.2 | 583.2 | 583.3 | 586.7 |
| the same, mended | 492.7 | 517.7 | 531.4 | 555.9 | 559.0 | 563.5 | 565.4 | 565.7 | 566.4 |

- **It was small, but it had no end:** about 8.5 MB after fourteen Tests, at that rate 60 after a hundred. From the tenth Test to
  the fourteenth the memory still rose by 3.5 MB before and by 1.0 mended.
- **The first rounds' rise stays with the mend** (49 MB, 38 of them by the fourth Test): the shaders and models a Test builds, kept
  on purpose, and the last tested map's own data, which the next Test replaces.
- Silo Complex, 3 bots, four Tests: 2,700 entries became 22,472 before, 2,806 mended.
- (Before: 7ef589093. Mended: the same change as in f1431ede3, with main 540ab05ab merged in, whose St. Jasper's has 89 more
  sub-meshes.)

## 3. What held a match on 22 December

By reading, not measured: the downloads that wait behind the characters' files each held their match's scene, for up to 90 s after
its start. From the second Test on a match was left sooner than that. d5ceb5bcb lets go of them as the match goes; it came an
hour after that measurement.

## 4. Why more than on 22 December

The map has grown, not the program. In today's build the St. Jasper's file of 22 December (853afde93: 1,023 things, 4,345 meshes in
the editor) opens at 374 MB, today's (1,769 things, 6,538 meshes) at 486. On 22 December the first one took 392.

## 5. How to look again

- `tools/perf/memory-probe.mjs`, as above. With `PROBE_KEPT=1` it also lists what the rounds leave, by the function that made it:
  the browser's sampling heap profiler, next to no memory of its own.
- `PROBE_HEAP` (whole heap snapshots, for `heap-retainers.mjs`) can't be had of this map here: the page needs 12 GB to write one,
  and a container with 15 ended it.
- **A small rise is worth its list.** These lists grow in steps, so ten rounds looked like something that flattens out by itself.

## 6. Five quick Tests in a row, glass among them

What was left of MM-TEST-TEXTURE (docs/QUEUE.md): on 22 December one texture stayed on the graphics card after every Test.
Main's released build (`87d6aafb5`), St. Jasper's (1,844 things), 15 bots, each Test left eight seconds after it began, so
before its shaders were all built; alone on the machine; no page error. In the second run every breakable pane of the map was
shot out in each Test, 228 a second after its start and 228 four seconds later.

    PROBE_MAP="St. Jasper's Military Academy" PROBE_ROUNDS=5 PROBE_TEST_S=8 PROBE_MATCHES=0 PROBE_COLD=1 PROBE_SCENES=1 \
      PROBE_GLASS=1 node tools/perf/memory-probe.mjs

| Back in MapMaker | map open | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| Textures on the graphics card | 187 | 187 | 187 | 187 | 187 | 187 |
| the same, the glass broken | 187 | 187 | 187 | 187 | 187 | 187 |
| Script memory, MB | 496.3 | 545.0 | 559.4 | 569.0 | 580.6 | 583.3 |
| the same, the glass broken | 495.4 | 544.9 | 560.3 | 569.3 | 579.1 | 576.1 |

- **Nothing stays on the card, broken glass or not.** Meshes (6,620), materials (491), geometries (4,037), listeners (7,073)
  and page nodes (34,000) are level from the first or second return on.
- The script memory rises as in section 1, by the shaders and models kept on purpose; in the run with the glass it had
  stopped rising by the fifth.

## 7. A change of level, and what a lamp costs (MARKERS-KEPT)

The question (docs/QUEUE.md): things on a level that is left are put away and kept for coming back, 1,024 of them; St. Jasper's
puts away 1,968, so the rest are made again. Is it worth keeping more, and what does a lamp cost? Same build, 1280 x 720,
Medium, software drawing, one level at a time: Ground, up to 1 and 2, down again, and the same round once more.

| Milliseconds until the level stands | 0 to 1 | 1 to 2 | 2 to 0 | 0 to 1 again | 1 to 2 again | Script memory after |
|---|---|---|---|---|---|---|
| As it is (two runs) | 4,853; 4,215 | 3,261; 2,938 | 1,238; 1,188 | 3,445; 3,313 | 1,813; 1,752 | 590 MB |
| Up to 8,192 things kept (tried in the page) | 3,845 | 2,963 | 1,118 | 1,696 | 1,560 | 636 MB |
| Lamps made quietly (tried in the page) | 2,590 | 1,768 | 1,282 | 1,900 | 2,011 | 592 MB |
| both | 2,546 | 1,737 | 1,139 | 1,700 | 1,494 | 636 MB |
| **The mend, built (two runs)** | **2,728; 2,717** | **1,799; 1,802** | 1,313; 1,286 | **1,837; 1,960** | 1,574; 1,786 | 588 MB |

- **It was the lamps, not the number.** Going up to level 1 makes 1,302 things in 1.7 s; 1.64 of it are its 67 lamps, 25 ms
  each. The other 1,235, blocks, props and pickups, take 70 ms together.
- **Why a lamp is dear:** the engine writes every new light into each mesh of the scene, some 7,000 here, and has their
  materials asked again; then the container that holds our lamps takes it out of each of them. Neither is wanted: a lamp in
  the container lights the map without being in any mesh.
- **The mend:** MapMaker makes a lamp apart from the meshes that are there (`unheard` in
  `packages/client/src/editor/editorView.ts`): 1.2 ms each, with its fixture. Test: `editorRedraw.test.ts`, "nor does a lamp
  made anew". The engine's own switch for it (`dontAddToScene`) saves a quarter: the light is written into the meshes all the
  same.
- **The same picture:** nine places with lamps on three levels, main's build against this one: they differ in as many points
  as main's from itself (plants and clouds move), 119 lamps shine in both, and four of the pairs were looked at.
- **More things kept: not done.** On top of the quiet lamps it saves 0.2 to 0.5 s of a change of level already seen, for 44 MB
  more on this map.
- **Elsewhere lamps cost little:** 0.4 s of the 22 in which the map opened under the profiler, 0.09 of the 9.9 s until one
  stood in a Test. A match is left as it is.

## 8. Not measured

A real graphics card; the page as a player has it (`PROBE_PLAYER=1`); High, whose shadows make more passes; a session of hours.
