# Fallen fighters: before and after (DEATH-POSE, 24 Dec 2026)

`wip/fix-death-pose2` 5666e8445 (five commits) against main as it was. Bodies recorded the same way on both sides by
`recorder.mjs.txt`: a page with a made clock (17, 60 and 150 ms a frame), fighters killed where they run beside the
fight's own deaths, a blast every six seconds, 44 dead in one blast, the page behind for 6 s, and every body walked up to.
Counts and pictures from software drawing; no word on a real machine's frame rate.

## Pictures

- `1-missing-and-standing.jpg` (Runway Nine, Medium, 47 fighters)
  - A: seven killed behind you, then you turn round. Before: blood, no bodies. After: they lie there.
  - B and B-near: thirty-one die, and a moment later eleven nearer you. Before: those that had to stop to make room stand
    there dead, arms up. After: all lie.
- `2-far-bodies.jpg` (C1 to C4): killed 45 m off, then you walk up. Before: arms and legs in the air or through the
  floor. After: on the floor.
- `3-slope.jpg` (Coldwater Gulch, 20 fighters): killed behind you on a hillside, then you turn round. Before: the left one
  lies level inside the hill, only its feet out. After: along the slope.
- `4-wall.jpg` (Runway Nine, 20 fighters, 667e7ed82): killed half a metre before a wall, out of view, then you walk up.
  Before: in the wall, the legs out. After: along it.
- `record-sheet.jpg`: the first recording, before anything was changed.

## Counts, ordinary fights

Runway Nine with 63 fighters on Low, Medium and High, one and two views; Market Town, Glasswork Office and Coldwater
Gulch with 20 on Low. A limb is "bad" with a hand or foot over 45 cm up, or two joints 10 cm or more under the floor.

| | before | after |
|---|---|---|
| bodies that stopped | 2,456 | 2,440 |
| not there when you turn round | 557 | 0 |
| far bodies (three physics parts) with a bad limb | 429 of 535 | 33 of 519 |
| ... of these on open ground | 219 | 0 |
| ... of these with a hand or foot in the air | 272 | 1 |
| laid down out of view on Coldwater Gulch, a limb or more in the hill | 36 of 140 | 4 of 133 |
| near bodies (ten parts) leaning more than 35 degrees | 13 of 1,028 | 18 of 1,003 |
| a skin off its joints, a rest pose, a pose report | 0 | 0 |

The 33 left all lie against something standing within reach (a wall, a crate, a vehicle): the arm or leg goes into it.
Leaning is the same physics as before; it stays, by the lead's word.

## Counts, many at once and the page behind (Runway Nine, six runs each)

| | before | after |
|---|---|---|
| bodies that stopped | 586 | 577 |
| stopped to make room | 26 | 7 |
| ... of these with a limb in the air or standing | 26 | 0 |

39 bodies before and 44 after lay with their trunk inside something solid and are left out of both tables. Most of them
are the recorder's own doing: its ring of 44 stands partly in a wall.

## What the bodies cost that are there now

The most it can be: all 32 bodies a match keeps died out of view, and you stand still and look at the lot, turning a
little. The same bodies switched off and on in turn, twelve times 30 frames each, everyone else held still. Milliseconds
are the page's own work with the drawing not carried out: a comparison, not a frame rate.

| Runway Nine | draw calls | triangles | page's work, typical |
|---|---|---|---|
| Low, 47 fighters, one view | 365 to 402 | 1,055k to 1,153k | 29.5 to 30.7 ms |
| Low, 63 fighters, one view | 310 to 339 | 797k to 911k | 19.0 to 20.0 ms |
| Low, 47 fighters, two views | 479 to 540 | 1,480k to 1,659k | 39.3 to 43.0 ms |
| Low, 63 fighters, two views | 387 to 447 | 967k to 1,172k | 23.4 to 25.4 ms |
| High, 63 fighters, one view | 540 to 607 | 2,090k to 2,329k | 38.6 to 40.2 ms |
| High, 63 fighters, two views | 772 to 870 | 2,166k to 2,482k | 70.2 to 74.7 ms |

That is one to two draw calls and three to eight thousand triangles for each body and view, the same as for a body that
fell in view, which was there before too. The number kept is as it was: 32, the oldest goes first (96 in Zombies).

## Beside a wall or a crate (the sixth commit, 667e7ed82)

A body laid down out of view fell a metre behind where the fighter stood, whatever stands there: a limb in it in 108 of
893 before (82 of 918 with the first five commits), the whole trunk in 17 of 910 (12 of 930). Now it lies to the first
free side: the way it was thrown, its left, its right, the other way round; none free, the way it was thrown. One short
ray a side along the ground, once a death; in view nobody is turned. On 766 deaths of bot matches on the four maps, laid
down by the game's own code: two joints or more inside something 68, now 17; the trunk 13, now 0; 76 turned; 1.1 rays
each. The nine runs counted again on this commit:

## The same nine runs, before, with five commits and with all six

Ordinary fights; what is inside something solid counted the same way for all three, limbs and trunk apart.

| | before | five commits | six commits |
|---|---|---|---|
| bodies that stopped | 2,473 | 2,452 | 2,503 |
| not there when you turn round | 567 | 0 | 0 |
| laid down out of view | 910 | 930 | 907 |
| ... the trunk inside something solid | 17 | 12 | **0** |
| ... a limb or more inside, the trunk outside | 107 | 88 | **62** |
| far bodies (three physics parts) | 535 | 519 | 564 |
| ... the trunk inside something solid | 0 | 0 | 0 |
| ... a limb or more inside | 274 | 32 | 38 |
| near bodies (ten parts) with a limb or the trunk inside | 0 of 1,028 | 1 of 1,003 | 1 of 1,032 |
| a skin off its joints, a rest pose | 0 | 0 | 0 |

The far bodies' limbs are as the first five commits left them: the sixth touches only bodies laid down out of view.
Many at once (six runs of a ring of 44 and a blast): bodies stopped to make room with a limb in the air or standing, 26
before, 0 and 0 after.

## A far body that stayed sitting (25 Dec 2026)

`deathPose.test.ts` failed once on GitHub ("core.ember, killed far off": the neck 0.50 m up, the limit 0.36), in a check
whose change has nothing to do with bodies. The throw has a little chance in it (`Math.random()`), so the test sees new
falls each time. Repeated with chance numbers written down, three looks thrown four ways on a flat floor:

| 4,800 far bodies (60 steps a second) | before | after |
|---|---|---|
| stopped sitting up, the head half a metre over the floor | 9 | 0 |
| time until a body stops, on average | 73.3 steps | 73.5 steps |

About one far body in 530, so one run of that test in about 45. It came down on its hips with the chest upright and was
tipping over slowly; its hips hardly moved, and that counted as lying still for the 0.35 s after which a body is stopped.
Now one that isn't lying counts as at rest only when its trunk has stopped turning (`TIPPING`, 0.3 rad/s); it stops within
its two seconds as before, or once it leans against something and is still. Near bodies (ten parts, 480 falls): the same
but for three that stop 0.1 to 1.3 s later. Three of the falls are tests with their chance numbers. No pictures of this:
it is counted from the joints' heights.

**Thrown against a wall** 0.9 m and 0.5 m behind them, at 1.5 to 5 m/s (120 falls each; `count-stops.test.ts.txt`: every
fall has a twin with the same chance numbers that isn't stopped for ten seconds):

| | far, 0.9 m | far, 0.5 m | near, 0.9 m | near, 0.5 m |
|---|---|---|---|---|
| hips upright when stopped, before | 9 | 19 | 19 | 23 |
| ... after | 3 | 7 | 15 | 17 |
| ... the twin after ten seconds | 2 | 5 | 14 | 7 |
| would sink 12 cm or more further, before | 11 | 13 | 11 | 21 |
| ... after | 6 | 11 | 9 | 20 |
| steps until it stops, before and after | 78, 82 | 77, 88 | 120, 133 | 106, 127 |

Most that would sink further sit with the hips on the floor and the back against the wall, and slide down it for two to
ten seconds more. Nothing is done about them here: a fallen fighter propped against a wall looks right, and each second
is a body kept awake.

**Whether the last step costs near bodies anything (23:45 UTC 12-25, twelve runs, closed):** the step that turns a body toward the
free side acts only on bodies laid down out of view. Near bodies that stopped with the trunk tilted more than 35 degrees, Runway
Nine, 63 bots, two views, Low and High, three runs each way: 19 of 1,296 with the step, 29 of 1,356 without. The difference is
within chance (about one in five), so the step neither causes the leaning nor cures it.
