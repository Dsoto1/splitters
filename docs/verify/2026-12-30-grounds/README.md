# St. Jasper's grounds and quarters, one by one

The plan: [PLAN.md](PLAN.md). Pictures at 15:00 where nothing else is said.

## 1. The officer's front door, Aldergrove Hall (step 156)

![Before and now](1-officers-door.jpg)

- One dorm door in the opening from the upper hall to the flat: dark oak, brass knob and kick plate, TAC on its own plate, plaster above and beside. Beside it a small cast plate, MAJ CALDWICK, TAC OFFICER (a made-up name: NAMES.md).
- Shut at the start, not locked, opened by hand; it swings into the flat and stands against the wall there. The pair to the long wing and the stair to the attic and the roof are clear with it shut.
- In play (`packages/shared/test/officersDoor.test.ts`): a bot opens it once and walks through, from either side; with it shut a bot goes from the ground floor to the attic without touching it; rounds find no gap round the frame.
- In MapMaker: an option of Officer's End Bay, "Way into the flat, upper hall": Open (as first built) or Officer's door. The plate is a new look of a sign that was on the map already, so no new kind.
- The map is saved in format 83 from here on.

## 2. Solid walls outside the dormitories' shut rooms (step 157)

![Before and now](2-solid-walls.jpg)

- Dorm Bay (two rooms shut) has a choice for its shut side: **Window** (as first built, and what every map has that says nothing) or **Solid wall**: the hall's stone outside, plaster inside, no glass, sill, frame or pane left. The doors to the hall stand shut, the one ajar too.
- **All 14 placements were gone through.** In each, both rooms on the shut side are sealed: nobody gets in from the hall, and bulletproof glass kept them out from outside. So all 14 are solid now; none kept its windows. The other side of the same bays keeps its ordinary windows, which break.

| Hall | Floor | Face | Cell |
|---|---|---|---|
| Aldergrove | ground | east | 6, 1 |
| Aldergrove | first | east | 6, 3 |
| DeVarne, long wing | second | east | 5, -7 |
| DeVarne, long wing | second | east | 5, -5 |
| Harlan Pryce | ground | north | -15, -10 |
| Harlan Pryce | ground | south | -12, -9 |
| Harlan Pryce | first | north | -11, -10 |
| Harlan Pryce | first | south | -16, -9 |
| Harlan Pryce | second | north | -12, -10 |
| Harlan Pryce | second | south | -15, -9 |
| Wexcombe | first | north | 4, -11 |
| Wexcombe | first | north | 8, -11 |
| Wexcombe | second | north | 4, -11 |
| Wexcombe | second | north | 8, -11 |

- The rooms behind stand empty: 15 props fewer on the map (1,473 of 1,500) and one kind fewer (119 of 120).
- Aldergrove's Arched Window Heads hung over two of these walls; that piece can now dress one floor only (North side's floors).
- `packages/shared/test/shutRooms.test.ts`: every turn and mirrored, no way in for a round anywhere along the wall; a bay that says nothing is as it was.
- Other protected windows on the map (offices, the corner bays, the flat) are as they were.
