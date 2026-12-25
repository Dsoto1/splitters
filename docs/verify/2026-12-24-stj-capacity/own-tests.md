# Would the finished campus pass the game's own tests?

Capacity and validation, 25 December 2026. Each copy of `wip/stj-baseline` 4281fda61 (the chapel alone, and the runs of the patch: 1ee9ff6fb) stood in the place of `maps/st_johns.json` in a scratch
checkout, and everything ran that CI runs when this map changes, plus what it holds the map to at night. Nothing of that is committed, the
map itself was not touched.

## In short

- **No unit test found a fault in the map.** 2,873 tests in 212 files can read it. Seven of them, in six files, refuse the finished copy: three
  hold a number or a place that has moved on purpose, two are records that are rewritten when the map lands, two are the content check's.
- **The content check refuses it too, by a fault of its own.** Mended, it passes.
- **The chapel alone, which goes on the map first,** is refused by the content check too, for the same reason. Of the 30 test files that name this map
  29 pass with it; the thirtieth is the record of how each map looks.
- **The browser flows pass,** the two that CI doesn't pick for this map included.
- **The gate at night lets it through once drawing round 3 is in:** at most 650 draws are allowed with 64 players on High. At the same 18 starts today's map has 482 in the mean and
  565 at the dearest start, the finished copy 523 and **623**. Without that round the finished copy goes over at 4 of the 18, up to **685**, so the round has to land first. (Three starts outside the 18 are over
  the limit on today's map already, and CI's gate can't see them: [night-starts.md](night-starts.md).)

## What refuses it, and what to do

| Refuses | From which copy on | Why | What to do |
|---|---|---|---|
| `pnpm content:check`, and `tiles.test.mjs` with it | the chapel alone, and `1-front` | The check's own fault: a side of a building may be written with an anchor, and it took the anchor "corner" for an unknown style | [before-the-map.patch](before-the-map.patch), a finished commit. It goes into the second set of pieces (`wip/campus-pieces-2`), so ahead of the map |
| `indoors.test.ts` | `1-front` | It wants more than 150 props in Aldergrove Hall; there are 105 to 114, since a cadets' room is one prop | In the landing's own commit: the `150` in line 43 becomes `80`. Until then the test stays as strict as today's map allows |
| `botStairsFacing.test.ts` | `3-pryce` | It walks Harlan Pryce's middle stair as a switchback; the new middle has a straight one. From the hall's middle a floor down is 19 m now, not 30 | Done in the second set of pieces (469cefddcd): the switchback at the hall's west end |
| `botPoolLadder.test.ts` | `3-gym` | The ladder stands elsewhere | The campus session's `patches/pool-ladder-test.patch`. It fits the new gym only, so it goes with the map |
| `paintLooks.test.ts` | `1-front` | The record of how each map looks | With the map: `node --experimental-transform-types tools/maps/paint-looks.ts --write` |
| `setPiecePartIndex.test.ts` | `1-front` | The record of the parts a map hides: 22 entries, then 38 (`1-front`) and 76 (finished). **All of the old ones are the same, none is missing** | With the map: `UPDATE_PART_INDEX=1 node node_modules/vitest/vitest.mjs run packages/shared/test/setPiecePartIndex.test.ts` |

**Tried together:** with the patch, the two mended tests, the ladder's patch and both records rewritten, all seven files pass with the finished copy in place (111 tests), and
so does the whole content check. `rebed.test.ts`, which had refused the front before, passes on both copies.

**The chapel already needs the patch:** its rear door is written with such an anchor. On the 90 maps of main the mended check finds the same tiles and styles as
before. The stairs' test passes on today's map, on it with the chapel alone and on the finished campus, and still fails with the rule it guards switched
off (1.23 rad where 0.79 is allowed). The furniture count passes with `80` on all three.

## The gate at night: draws with 64 players

CI holds St. Jasper's to 650 draws a picture at night and in every full run (`pnpm perf:stjaspers`: High, 64 players, once spread over the map and
once bunched up). A map change doesn't start it, so a landing would be green and the night after it red.

| One run each, the gate as CI runs it | Players spread out | Bunched up | |
|---|---|---|---|
| Today's map | 528 | 397 | passes |
| Finished copy | **669** | 543 | **over 650** |

Four pictures each, at one start the match draws by lot: a warning, not a measurement. That was main's build with the second set of pieces, without drawing round 3.
[gate-starts.mjs](gate-starts.mjs) runs the same gate at all 18 starts that stand in the same place on every copy; [gate-who.mjs](gate-who.mjs) says what draws there. **With drawing round 3** (`wip/draw-round-3`
004811a79c: furniture that breaks joins the merged meshes, flowers are batched in wide squares), on the copy of 1ee9ff6fb, one run at each start:

| | Mean of 18 starts | Dearest of them | Over 650 among them |
|---|---|---|---|
| Today's map | 482 | 565 | 0 |
| The chapel alone | 487 | 584 | 0 |
| The chapel and the first buildings | 521 | 612 | 0 |
| **Finished copy** | **523** | **623** | **0** |

**It holds, with little left.** At the dearest start 42 of the 64 players were in view, each about 1.2 draws; with all of them it would be about 650.

**Without drawing round 3** (main 5b25bd824 and the second set of pieces), the same 18 starts: today's map 490 in the mean and 587 at the dearest, the finished copy 599 and **685**, over 650 at **4 of the 18**.

## The browser flows

CI picks `ipad`, `warmvariants2` and the map's own tour for a change of this map. **Two more play it that CI doesn't pick**, `splitbeds` and
`splitbedsapart`: they stand at fixed places in a hall and on the campus, so a fault there would show at night only. **All five pass** with the
finished copy in place (25 December, 00:24 UTC).

## Not proven

- MapMaker's times, which CI also holds this map to at night: not run here yet.
- The bots' scorecard passes: the eight matches CI plays on this map at night (two of three minutes in each of four modes). CI judges all maps together; judged alone, the finished copy keeps
  all 16 limits. Today's map misses one and the chapel alone three, all in capture the flag: this wide map sees few flags taken today already. In eight matches each it was 1.6 a match today and
  1.1 with the chapel alone, a difference chance makes.
- Two tests ran out of time while others ran beside them, and pass alone: `kitprops.test.mjs` with the finished copy, `mapCategories.test.ts` with today's map.

## How to repeat it

The unit tests: every file that names the maps folder or imports a module that reads it (`tools/ci/testChanged.mjs`, and the files under
`tools/content/test`, `tools/ci/test`, `packages/server/test`, `packages/host/test` that no list there names), with `ALL_MAPS=st_johns`:

```
cp <copies>/4-base.json maps/st_johns.json        # in a scratch checkout, never in a branch
ALL_MAPS=st_johns node node_modules/vitest/vitest.mjs run <files> --maxWorkers=2
node tools/content/build.mjs --check
PERF_DIST=<build with the copy> pnpm perf:stjaspers
CI=1 E2E_ONLY=ipad,warmvariants2,maps,splitbeds,splitbedsapart E2E_MAPS=st_johns node e2e/run.mjs
```
