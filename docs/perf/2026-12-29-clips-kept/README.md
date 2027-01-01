# A body keeps its clips

A quarter of the memory that lasts in a Chaos fight of 64 was Babylon's `Animatable` (docs/perf/2026-12-28-lasting-count): starting a clip makes
a playback for each of the body's 70 joints, and walking, dying and getting up start clips all the time. Memory that lasts is what brings on
the big clean-ups, each of them one long picture.

**What changed (`characterAnimator.ts`, `shelf`).** A loop that is done with isn't stopped but put on a shelf: paused at weight 0, off the scene's
list, whole. When it starts again it comes back as if new: at its first frame, last on the list (clips blend in the order they started), and with
what its joints hold at that moment as the pose it is blended with. Eight a body (`CLIPS_KEPT`); the one put away longest is stopped for good when
a ninth comes. Off with `?perfoff=clipshelf`. A clip that plays once (a death, a hit) is as before.

**And a leak.** Babylon frees a playback only while it is on the scene's list. A body out of sight has its clips taken off it, so when such a body
was thrown away its playbacks stayed: 452 of them for one body, held by the clip's file, which all bodies of a look share, and each holding on
to the body's joints. They are now put back on the list first and stopped there.

**Measured** (`packages/client/test/clipShelf.test.ts`: one body's minute, picture by picture: walking, jumping, crouching, shooting, asleep out of
sight, dead and up again, thrown away asleep):

| | before | now |
|---|---|---|
| playbacks made | 2,450 | 565 |
| playbacks left once the body is gone | 452 | 0 |
| furthest any joint is from where it was before | | 0.0000000000007 |

Not measured yet: megabytes a second in a whole fight in the browser, and a real machine.
