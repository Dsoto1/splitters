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

**Checks:** `scorchFloor.test.ts` (seven tests; those for the storey below, the stairwell, furniture and a room's corner were seen failing before the mend; the one for the storey above had its blast in the wrong place at first, so it was never seen failing for the right reason): below and above, stairwell, missing floor, furniture, a room's corner. All tests that name marks and the flows `blastview` and `flashing` are green.

**Not touched:** blood, goo, oil and acid on a wall can hang about 0.3 m under their floor by the same reason, which a floor of usual thickness hides. A scorch can also go sideways past a cross wall into the next room; not reported, not measured.
