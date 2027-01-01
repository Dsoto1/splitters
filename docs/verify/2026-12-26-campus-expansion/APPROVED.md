# The approved campus, as one landing

27 December 2026, St. Jasper's helper session (lane A). Branch `wip/stj-rooms-20261226`, on main 85e55854a.

**In short:** everything the owner approved for the campus on 27 December stands together on one branch and is ready for the check. Tests, browser flows and the draw gate are green, and no setting draws more than main does.

## What it holds

| Part | The owner's yes (27 December, UTC) | Page |
|---|---|---|
| The planting round the obstacle course and Harlan Pryce Hall's arched west entrance, together (steps 86, 87) | 13:01 | [PLANTING.md](PLANTING.md), [WEST-DOOR.md](WEST-DOOR.md) |
| Warmer stone, a mown lawn, the chapel's floor and woods, the red tower's paint (steps 88 to 90) | 12:09, "only where each preset preserves current performance" | [the looks' page](../2026-12-27-stj-looks/README.md) |
| 23 camp and vessel pieces under new names, five of them corrected so that each covers what the old one covers; no map uses them yet | 13:01 | [the kit's page](../../coordination/2026-12-27-camp-kit.md) |
| The 20 street lamps in black cast iron with glowing glass (step 92); the six street lanterns' posts stop every shot and sound like metal | 13:01 | [the lamps' page](../../coordination/2026-12-27-campus-lamps.md), [LAMPS.md](LAMPS.md) |

**Not in it,** because the owner's yes doesn't cover them: the cannon, the refectory's own banners, and the lit glass of the banner lamps and the pier's globes. How each comes back, and how each part above comes out again: [WAY-OUT.md](WAY-OUT.md).

## Checked

Run on 4e2500a27 (c3e89e444 merged in). Main 85e55854a, merged afterwards, adds one test file of our own tools and notes, no other code.

| Check | Result |
|---|---|
| `pnpm content:rebuild`, content check, typecheck | exit 0, exit 0, exit 0 |
| The tests nearest to the change (looks, piece numbers, campus pieces, kit, lamps, coverage map) | 323 passed |
| `pnpm test:changed` against main before next7 (3eb890453), whole, in six parts | 13,405 passed, none red at the end; five timed out at first and passed when run again, see below |
| Browser flows `editorpieces`, `editordress`, `editorground`, `editorenv`, `coverage` | pass; `editorpieces` and `editorground` at the second try, see below |
| `pnpm perf:stjaspers`, 64 players, High, limit 650 draws | spread 478, held on `spawn_2912` 600, all in one place 377 |
| `compare-pieces` on the five corrected camp pieces, 16 looks | no flag |

**What was red first** fell to my own overload, with too much running side by side on one machine. In `editorpieces` a click waited more than 30 s; in `editorground` the machine killed the page for want of memory. Five tests in five files (`botSquadClock`, `outOfBounds`, `parkedCreep`, `raceSettingsV39`, `mapRecovery`) ran past their time limit. Run again, both flows and all five files passed whole.

## Draw calls against main, every setting

Nobody on the map but you, both versions built the same way; every one of the 41 starts, six ways round, the middle of five frames.

| | Low, main | Low, now | Medium, main | Medium, now | High, main | High, now |
|---|---|---|---|---|---|---|
| Mean of 246 views | 184.0 | 183.4 | 264.2 | 266.8 | 363.1 | 364.5 |
| Middle view | 165 | 165 | 230 | 233 | 353 | 350 |
| Dearest view | 335 | 332 | 477 | 484 | 643 | 630 |

**No setting is dearer.** Single views differ by up to 50 draws both ways, but two counts of the very same version differ by up to 76: after each jump from start to start the levels of detail settle a little differently. So Medium, 1 % up, was counted again at the seven starts that moved most, on one build, with the parts laid on one after another:

| Medium, 42 views, one build | Mean | Dearest | Against main's map, view by view |
|---|---|---|---|
| Main's map | 272.1 | 462 | |
| + planting and west door | 272.3 | 462 | −9 to +9 |
| + looks | 272.3 | 463 | −9 to +9 |
| + street lamps: the whole | 272.2 | 465 | −7 to +9 |

High the same way, five starts, 30 views: main's map 363.5 in the mean and 613 at most, the whole 362.5 and 615, view by view −11 to +9. So no part is dearer than another count of itself.

## Looked at

Six places on every setting, main at the left, this branch at the right, noon: [Low](approved-low.jpg), [Medium](approved-medium.jpg), [High](approved-high.jpg). All 36 opened. The stone, the lawn, the chapel's floor and woods, the tower's paint and the street lamp look as approved on all three, and nothing is torn, floats or is missing.

The same pictures counted, a settled frame with the world standing still:

| | Low, main → now | Medium | High |
|---|---|---|---|
| The chapel's front | 225 → 219 | 300 → 297 | 424 → 420 |
| Its side | 196 → 194 | 269 → 272 | 353 → 358 |
| Its center aisle | 197 → 193 | 257 → 255 | 343 → 340 |
| The red tower | 83 → 89 | 117 → 122 | 172 → 180 |
| The court | 132 → 132 | 194 → 196 | 247 → 248 |
| The north street | 180 → 177 | 268 → 264 | 328 → 325 |

The tower's 5 to 8 more are the trees and bushes that stand round it now.

## Not tried

- A real phone, a real graphics card, WebGPU, split screen on this map.
- The whole test suite and every browser flow: GitHub's check runs them.
- Bots' matches on this exact state. The planting and the west door were played in 36 matches, and main's map in the same 36 ([WEST-DOOR.md](WEST-DOOR.md)); the looks change nothing a body meets, and each lamp stands where the old one stood.
