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
This branch rides with the copied shapes. `wip/pickup-shadow-share` 6999cb446 shares the model's own buffers instead (lead's idea):
its unit test passes, its browser checks are still to run.

## On the round's build, b6ad727fb8: Medium, and the seats swapped (15:22-16:35 UTC)
Market Town, thousands of shadow triangles a frame. "Swapped": the two players trade how they turn and walk, not where they start.

| | average before | after | | heaviest before | after |
|---|---|---|---|---|---|
| Medium, one player | 361 | 237 | -34 % | 481 | 376 |
| Medium, two (one shared map) | 397 | 287 | -28 % | 521 | 424 |
| Medium, two, swapped | 392 | 282 | -28 % | 520 | 424 |
| High, two, swapped: first | 1,381 | 999 | -28 % | 1,678 | 1,263 |
| High, two, swapped: second | 1,930 | 1,601 | -17 % | 1,961 | 1,673 |

## The reach, in both seats (`pick-reach.mjs.txt`, `reach-high.jpg`, `reach-medium.jpg`)
Two players 143 m apart; a crossbow, a large health pack and large armour moved along each one's line of sight, 12 to 30 m and back,
then to and fro between 21 and 23 m. High and Medium alike, both seats alike:
- the shadow goes at 24.0-24.2 m and comes back at 19.8-20.0 m (to the pickup's near side), and nothing changes in the band between;
- past it no shadow map is asked to draw it;
- lost at the edge (23 m, the same moment with and without): Medium 8-21 of 921,600 pixels for the first player, 0 for the second;
  High 0 for both. Not checked: whether the floor there is in the sun, so a 0 may only mean shade;
- no program built.

## Shared shapes, `wip/pickup-shadow-share` 6999cb446 (High, `pick-lost.mjs.txt`)
| Added by the shadow meshes | copied shape | shared | shared, after a lost context |
|---|---|---|---|
| Market Town, 14 meshes | 3.27 MB | 0.006 MB | 0.35 MB |
| St. Jasper's, 23 meshes | 8.06 MB | 0.007 MB | 0.90 MB |

(The 2.9 and 7.2 MB above left out the index buffers. After a loss the index buffers come back as two each.) Context lost and restored
twice on each map: the pickups' part of the shadow pass is the same every time (80,456 and 24,192 triangles), no WebGL error; `arsenal`
and `warmvariants` pass. 
Leaving a map (`pick-leave.mjs.txt`, Market Town, from the menu and back): none of the pickups' buffers is left, all use counts at zero,
nothing deleted twice, with and without a lost context before. Back at the menu 37 buffers (1.9 MB) are held, on this branch and on
b6ad727fb8 alike. After a lost context some buffers are let go without a delete (made twice by Babylon), for the browser to free: 324
(30.9 MB) on b6ad727fb8, 372-378 (35-35.5 MB) with the shared shapes. A console line about deleting an object of another context, seen in
2 of 4 runs on the branch, came from five textures, not from buffers.

**The console line isn't the shared shapes' doing** (23:52 UTC, 23 December; `pick-leave-names.mjs.txt`, Market Town, High, a lost context before
leaving). On the control b6ad727fb8, without them, it comes in 2 of 4 runs, from 1 and from 3 textures; with the shared shapes
(0a3d5f34c) in the one run made today, from 1, besides the 2 of 4 before. The three with a name are the scope rifle's (`guns/scope_rifle.glb`,
images 0 to 2); the others carry none. They go when the match is left after the graphics context was lost and came back: a texture not yet made anew
still holds the old context's object, and deleting it is refused. Nothing stays behind: 37 buffers at the menu in every run. (Three
more runs with the shared shapes were cut off by the time limit and not made again; the control had answered.)

## Not covered
A real graphics card, three and four players, the reach on other maps.
