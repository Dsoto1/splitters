# Every match on a big map began later by the search for its sun strips (MM-TEST-START, 24 December 2026)

On 24 December the speed gate `perf (mapmaker)` went red twice on lane A's tools batch (run 51586525277) by a single number:
MapMaker's Test on St. Jasper's was ready after 15,220 ms (limit 12,306 on that machine), then 13,162 (12,328). Nothing in that
batch is read when a match starts. The gate and its limits are unchanged (owner, 22 December).

## What had grown

Of 176 tries on GitHub since 19 December the 82 on machines of about the usual speed (factor up to 1.05), middle value of each
half day (3 to 12 tries), ms to "ready":

| 19 pm | 20 am | 20 pm | 21 am | 21 pm | 22 am | 22 pm | 23 am | 23 pm | 24 am |
|---|---|---|---|---|---|---|---|---|---|
| 6,288 | 6,390 | 6,605 | 6,854 | 6,278 | 6,022 | **7,159** | 7,149 | 7,900 | **8,622** |

The strips that keep lines of sun out of rooms (TRIM-SUN-SLIT, `packages/client/src/game/sunSkirts.ts`) reached main on
22 December at 11:59 UTC, their 5 mm lap on the 23rd at 23:09. They are looked for at every match's start, on the page's main
thread, wherever the sun casts shadows (Medium and High).

In this container (software drawing, St. Jasper's, 3 bots; a browser's own profile of each start):

- the build of 22 December, 08:50 UTC, which has no strips, is ready in 2.2 to 2.4 s, that of the 24th in 2.9 to 3.5 s; with
  the map of the 22nd the new build takes as long, so it isn't the map;
- finding the strips takes 0.79 s of it, and the garbage collector's share grew from 0.14 to 0.46 s beside it;
- the same build with the strips switched off (`?perfoff=sunskirts`) is ready 0.7 to 0.8 s sooner at the first start.

## The cure: the same strips, found faster

A strip belongs wherever two faces the sun reaches meet in an inside corner. St. Jasper's has 171,687 faces with 311,449 edges
to look at; 26,946 lines end up with 50,895 strips. What changed is only how the edges are kept and searched:

- **Numbers in long rows** instead of an object and four small lists for every edge.
- **A wider cell to look in, half a cell off.** An edge along an axis passes the origin at exactly 0 there. With a cell's border
  at 0 nearly every edge had to look in the neighbouring cell as well (1.16 million lookups; now 0.7).
- **The quarter an edge's face looks into**, as two axes: across a right-angled inside corner the other face has the opposite
  two, so three in four comparisons are settled by one number.
- **A run's faces measured once** in the strip's own measures, not once for every strip of the run.
- **Small functions and plain assignments.** `const [a, b] = [x, y]` goes through an iterator until the browser has fully
  compiled a function; in the innermost steps that alone was a seventh of the time (315 to 272 ms).

Tried and left out, because they gained nothing: shorter chains by putting the quarter into the key, leaving out edges that no
face of the map could meet (only 4,026 of 311,449), fewer reads of far-off memory.

## The same strips to the last bit

- All 90 maps, 601,691 strips: positions, normals and triangles equal number by number, old code against new.
- 3,132 random rounds: a piece of a map with a share of its faces taken out, turned by any angle, tilted, half of it turned, by
  quarter turns, each face up to 2.2 mm off its place, or moved up to 450 m away; 1.3 million strips, all equal.
- `packages/client/test/sunSkirts.test.ts`: the tests there pass unchanged, and "found quickly, the strips a plain search
  finds" compares the search with one that holds every edge against every other. 23 faults put into the search one at a time
  all make a test fail. The old code passes the same tests.

## The time

**The search alone**, first call in a fresh process, middle of seven, ms: St. Jasper's 797 before, **305** now; Neon Spire
131 and 53. All 90 maps one after another: 8,903 and 3,310.

**A Test from MapMaker** on St. Jasper's with 3 bots, in a browser in this container, two visits a build in turn, two Tests a
visit, ms from the press to "ready":

| | first Test | second Test | finding and building the strips, first / second Test |
|---|---|---|---|
| before | 3,116 and 3,297 | 2,907 and 3,022 | 650 and 741 / 548 and 591 |
| the cure | 2,778 and 3,718 | 2,520 and 2,772 | 303 and 362 / 313 and 332 |
| without strips (`?perfoff=sunskirts`) | 2,427 and 2,665 | 2,394 and 2,757 | none |

In the one slow start of the cure (3,718) the garbage collector took 861 ms where the others spend 190 to 560: a disturbance
of this container, kept here as it was measured. GitHub's machines need nearly three times as long as this container for a
start, so about a second less is to be expected there; the gate's next runs will tell.

## What is left

The strips still cost about 0.3 s of a start here. The weather's own meshes took 0.34 s where they took 0.28 on the 22nd. Both
are small beside the rest (a match's boxes, props and navigation), and neither is looked at further now.
