# Pickups cast shadows only near a player (perf session, 2026-12-22)

`wip/fix-pickup-shadows` d037d7568 (`game/pickupBatch.ts`; `?perfoff=pickupshadows` turns it off). **Software rendering: counts
and pictures, no times.**

A batch holds every copy of a kind of pickup on the map, so as one caster it was always near the camera, and all its copies
were drawn into every cascade, every frame (they turn, so no cache can keep them). Each batch now casts through a second mesh that no
camera draws, holding the copies within 20 m of a player (out past 24 m: the band small clutter has). In split screen, near any player.

## Shadow triangles a frame (thousands), High; 10 s standing, 30 s walking
| | Before: average | After: average | | Before: heaviest | After: heaviest |
|---|---|---|---|---|---|
| Market Town, one player | 1,380 | 970 | -30 % | 1,540 | 1,151 |
| Market Town, first of two | 1,418 | 1,053 | -26 % | 1,599 | 1,267 |
| Market Town, second of two | 1,911 | 1,582 | -17 % | 1,953 | 1,650 |
| St. Jasper's, first of two | 660 | 384 | -42 % | 1,620 | 1,310 |
| St. Jasper's, second of two | 4,276 | 3,918 | -8 % | 4,438 | 4,085 |

Memory: 2.9 MB more on Market Town (14 meshes), 7.2 MB on St. Jasper's (23): each needs its own copy of the model's positions,
normals and picture coordinates, because a mesh's copies are kept with its geometry.

## What a player sees (`sheet.jpg`)
Eight kinds on each map from 4 m and from 30 m, drawn twice in one load. At 4 m a pickup and the ground round it are the same with and
without (at most 4 pixels of the crop differ by more than 8 levels). At 30 m a pickup loses its small shadow; whole-picture
differences are less than swaying trees make by themselves.

## Shaders
None was built for a pickup's shadow when the camera first came near one, in 32 views on the two maps. The counter does count: moving to
one new place on St. Jasper's built 6 that have nothing to do with this.

warmvariants and warmvariants2 pass on d037d7568: the fight builds no program the warm-up didn't.

## Memory follow-up
This branch rides with the copied shapes. `wip/pickup-shadow-share` a74001a2c shares the model's own buffers instead (lead's idea):
its unit test passes, its browser checks are still to run.

## Still to come
Medium; the seats swapped.
