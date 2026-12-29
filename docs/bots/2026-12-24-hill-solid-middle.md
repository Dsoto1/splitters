# King of the Hill: something solid on the hill's middle (24 December 2026)

Branch `wip/fix-hill-solid-middle`, from main adf661a1f; failing test first (`hillSolidMiddle.test.ts`). QUEUE: HILL-ON-A-POLE.

## What was wrong
On St. Jasper's the first hill's middle (47, -13.5) is a stone base with a flagpole. Bots wanted to stand in it. Two faults:

1. A place to hold a hill from must be in sight of its middle (`BotBrain.watchSpot`). From inside the stone nothing is in
   sight, so every place failed and the bot took the middle itself.
2. One bot in three has to come within 1.6 m of the middle (`KothMode.botGoal`). The nearest floor is 2.1 m off.

Of 300 hills, flags and bomb sites on all maps, four have a middle that sees nothing: this one, two of Atomic Court's
hills and one of Halcyon Station's.

## The rule, for any map
With something solid on the middle, the nearest floor stands in for it: a place counts when it is a short walk from there, and
the circle to hold reaches a step past that floor. A hill with a clear middle keeps its rule. No map is changed.

## Numbers
Matches of five minutes, seeds 1 to 3, the same on both sides, bots only:

| hill | picks of the middle | picked places reached | bots freeing themselves on the hill |
|---|---|---|---|
| **St. Jasper's, flagpole** | 100 → 0 % | 0 → 49 % | **62 → 11** |
| St. Jasper's, clear hill (-128, 10) | 3 → 9 % | 81 → 82 % | 2 → 0 |
| **Atomic Court (28, 48)** | 100 → 0 % | 59 → 73 % | **47 → 0** |
| **Atomic Court (36, 10)** | 100 → 0 % | 55 → 74 % | **14 → 0** |
| Atomic Court, clear hill (32, 27) | 36 → 35 % | 76 → 78 % | 0 → 0 |
| **Halcyon Station (4, -2)** | 100 → 0 % | 81 → 86 % | 2 → 0 |

The time bots spend on the blocked hills hardly changes (St. Jasper's -6 %, Atomic Court -4 and -20 %, Halcyon +10 %; three
matches each, so read no more than "about the same" into it).

Run again: `node --experimental-transform-types docs/bots/2026-12-24-hill-solid-middle/hillspot.ts <worktree> <map> 1,2,3`.
