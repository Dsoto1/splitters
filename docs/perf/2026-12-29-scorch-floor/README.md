# WALL-SCORCH-FLOOR: marks of a blast upstairs on the walls below (15:54 UTC 12-29, perf session)

Branch `wip/scorch-floor` e6522c576, on `wip/fx-one-buffer`. The owner's report: dark streaks high on both walls of a corridor after an explosion upstairs.

**The cause was the suspected one.** A blast leaves scorches on the walls round it, their middle 0.6 m over the floor. For a blast of radius 3 one reaches up to 2.9 m either way from there (3.8 for the largest), and a house's wall runs on through its floors, so the lower part, mostly the drips, came out in the storey below. The same happened upward from a blast near a ceiling.

**The mend:** as such a mark is laid, once, the physics is asked how far down and up the blast's own storey goes, in strips of about 0.8 m along the wall. Where a solid floor or ceiling stands between the blast and the wall beyond it, the mark is cut. Where the blast sees the wall beyond (a stairwell, a broken floor, under a table or a shelf), it goes on. Nothing is asked in later pictures. New file `splatStorey.ts`; the cut is in `splatClip.ts`.

**Pictures:** `storeys.jpg`. Left the room below, right the room of the blast; before above, after below. (The back wall's mark upstairs is there in both; before, smoke hides it.)

**Measured on St. Jasper's:** a blast of radius 3 at each of 392 places that have a corridor or room over another, the same mark both ways.

| m² of marks, all places | before | after |
| --- | --- | --- |
| on walls of the storey below | 716.9 | 0.5 |
| on walls of the blast's own storey | 3,084.2 | 3,083.8 |

Places with a leak over 0.05 m²: 316 before, 3 after, at most 0.2 m² each (not looked into). The asking costs 0.17 ms for a mark on average here (software browser), at most six marks a blast; the longest single one was 8 ms, seen once a run and not explained.

**Checks:** `scorchFloor.test.ts` (seven tests; five of them fail with the cut switched off): below and above, stairwell, missing floor, furniture, a room's corner. All tests that name marks and the flows `blastview` and `flashing` are green.

**Not touched:** blood, goo, oil and acid on a wall can hang about 0.3 m under their floor by the same reason, which a floor of usual thickness hides.

# WALL-SCORCH-SIDE: the same sideways (16:19 UTC 12-29)

One commit more on `wip/scorch-floor`, d48282c62 (`splatStorey.ts`, `splatClip.ts`). Where a cross wall stands beside the mark and the blast doesn't see the marked wall beyond it, at the mark's height or 1.2 m over it, the mark ends there. Through a doorway, over a half wall, past a pillar or a wardrobe it goes on (tests for each).

**Picture:** `next-room.jpg`. Left the washroom next door, right the room of the blast; before above, after below. (The haze is the blast's smoke.)

**Cost:** a mark beside a cross wall asks 59 rays instead of 50, others as many as before (74 in a corridor over a corridor). 0.18 ms a mark on average here; the longest single one this time 1.4 ms, so the 8 ms seen earlier was not the asking itself.

**The same 392 places,** marks on walls of the blast's own storey, m²:

| | before | after |
| --- | --- | --- |
| seen by the blast | 2,994.3 | 2,994.3 |
| not seen: on the marked wall, past something standing against it | 12.7 | 7.0 |
| not seen: on the marked wall, nothing between along it | 12.0 | 11.6 |
| not seen: more than 8 cm behind the marked wall's face | 57.5 | 56.1 |
| not seen: more than 8 cm before it | 1.4 | 1.4 |

- Of the 7.0 left, 5.6 lie at two neighbouring places. Probably the blast sees a part of the wall beyond there, and by the rule the mark then goes on; not traced.
- **The 56 m² behind the wall are a third way:** a mark reaches some 0.6 m into its wall and takes every face in there that looks the same way. That can be a recess, something inside the wall that nobody sees, or a face in the room behind. Which of them a player can see was not looked at. It would need a different test than this one.

180 tests in 25 files, `blastview` and `flashing` green.
