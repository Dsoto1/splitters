# POSE-CAP: twelve turns a picture for posing characters

29 December 2026, core-feel. Branch `wip/pose-cap` on main ca3576203, switch `?perfoff=posecap`. Cause and first idea:
[DRAWS-JUMP](../2026-12-29-draws-jump/README.md), cure A.

## What costs

St. Jasper's, 32 against 32, CTF with Chaos weapons, High, one seat. What `scene.animate` took in 10,900 pictures of a
fight, laid out by what was posed (a least-squares fit on this machine, in ms):

| posed | ms each |
| --- | ---: |
| far (coarse detail) | 0.26 |
| 8 to 15 m (fingers kept) | 0.32 |
| near (full) | 0.58 |
| more, when the hands close on a gun for the first time | 1.44 |

**So a crowd is not dear because it is a crowd, but because many take a gun in hand at once.** The first grip of a gun
(a new life, a change of weapon) is worked out whole at any distance: 1.4 to 1.8 ms in the hands alone, against 0.06 for
a far fighter's later poses. Chaos hands out new guns all the time. That fits the owner's pictures, where the hands were
8 to 13 ms instead of 0.7.

## What is built

- **Twelve turns a picture.** A pose takes one, a first grip four. Whoever gets none stays due and is asked again.
- **At once, and counted:** the dead and dying, everybody near enough to be posed in every picture (about 15 m; with a
  scope farther), and whoever stands within 1.2 m of a view's line of sight. Not one whom a wall hides.
- **Then those left over**, whoever is latest for their size on the screen first: at 20 m, due every second picture, before
  one at 150 m, due every twelfth. One never posed yet (hidden until then) and one whose gun is not in the hands yet
  (the gun is hidden) count as due every second picture.
- **Nobody waits more than 10 pictures.** A long queue is spread evenly over that time, over twelve if it must be, or its
  rest would be overdue together.
- One cap for the whole picture, however many views; near and aimed at are asked of every view.

Only the place that asks the clock changed: `animLod.ts` (`PoseTurns`, `StepClock`), `updateAvatars` in `view.ts`. Nothing
in the animators or the hands.

## Two fights, before and after

| | first fight, before | after | second fight, before | after |
| --- | ---: | ---: | ---: | ---: |
| pictures | 11017 | 11014 | 11022 | 10941 |
| posed in one, mean | 4.25 | 4.01 | 4.92 | 5.10 |
| posed in one, most | 29 | 21 | 22 | 20 |
| first grips in one, most | 25 | 5 | 15 | 5 |
| turns in one, most | 104 | 22 | 67 | 27 |
| pictures over 20 turns | 75 | 3 | 30 | 3 |
| posing, 99th of 100 (ms) | 10.4 | 7.9 | 10.9 | 11.0 |
| posing, 999th of 1000 (ms) | 23.3 | 12.4 | 20.2 | 20.2 |
| pictures over 15 ms of posing | 46 | 7 | 32 | 31 |
| longest wait (pictures) | 0 | 8 | 0 | 8 |
| pictures with somebody waiting | 0.0 % | 6.5 % | 0.0 % | 11.7 % |

The two runs of a fight are not the same fight picture for picture (the bots decide differently once a picture took
another time), so read the most and the tails, not the means.

**The second fight's worst pictures by time are no fewer** (31 against 32 over 15 ms of posing), though the picture with
15 first grips (60 ms here) is gone. What the 31 are: in 15 of them six or more fighters stood within about 15 m, who are
posed in every picture whatever the cap says (this run had a knot of them at 267 to 290 s, and five deaths instead of
three); in 5 two or more came out from behind a wall; in most of them single hands took 2.5 ms and more that take 0.3
otherwise (one picture of 90 ms among them), which the count does not explain and I have not traced. Before, the same single
slow hands stood in 26 of the 32.

**Twelve or eight?** With eight, somebody was waiting in 42 % of all pictures (12 %: twelve), over ten fighters in 1,650
of 10,900 (99), and one queue never emptied for 378 pictures: then the far ones are not spread, they are animated less
often all the time. The most posed was 15 instead of 20. Twelve stays.

By the owner's figures (3.6 to 4.2 ms at about 5 posed) twelve plain poses would be 8 to 10 ms on the Mac. That is a
sum, not a measurement; the next recording will tell.

## Pictures

St. Jasper's, the open lawn in the west, 40 fighters set down 7 to 55 m ahead, drawn from (-150, -30); the crowd behind
the wall from (-184, 71) and 3 m beside it. Both places lie inside the map's bounds.

- **A leap into the crowd** (sheet-leap.jpg): one fighter at about 17 m, never posed before, appears one picture later than the rest.
- **A leap with 16 first grips, and two fighters killed in the same moment** (sheet-dying.jpg): 28 posed in the first
  picture before, 7 to 11 in each of the first five now.
- **Out from behind a wall** (sheet-wall.jpg): 46 posed in one picture before, 14 now. The crowd is 60 to 100 m off
  and shows only heads: nothing to see in the pictures, the numbers are the point.

Looked at by eye: no bind pose, no empty hands near, no gun out of the hands. In these crowds, far denser than a match, a
fighter under 25 m waited 4 pictures at most in the seven pictures taken, one farther off 6.

## Out from behind a wall (cba91d0e84, the lead's yes)

Whoever comes out is posed at once, before in full detail however far off (2,600 to 3,600 times in the second fight, up to 17
in one picture). Now the fingers close afresh only on those near or aimed at; the others keep the fingers' last close.
**Not at the detail of their own size, as I had proposed:** from about 25 m that is `coarse`, which keeps the arms of the last
full grip. After a second behind a wall the gun then pointed up to 30 cm wrong at 40 m, up to 20 cm at 25 m, and hands left it
(sheet-out-40-coarse.jpg). With the fingers alone kept, the gun is in the same place to the millimetre at 17, 25 and 40 m in
all 31 cases, and hands and fingers look the same (sheet-out-17, -25, -40.jpg; on the sheets eight each). By the table above a
pose out of cover would cost about 0.32 ms instead of 0.58. Played since: the saving is smaller, next section.

How the sheets are made: St. Jasper's, four fighters at the distance from (-150, -30); the game is told that they are hidden
for 48 pictures while they go on aiming, then no longer. The same moment is then posed in both details; above from 3 m, below
from the player's own place.

## Tests

`packages/client/test/poseCap.test.ts`, 12 tests: ten written before the code (all ten failed), two added with what the
pictures showed. 970 unit tests that name the changed or neighbouring files pass, types clean. In the browser, on 33c62039d:
`firstperson`, `characters` to `characters5`, 49 checks, all pass. `view.ts` asks for nearly every flow; the others are left to
the round's check. Two views have been played since (next section); three and four have not.

## What cba91d0e84 saves in a fight, and two views (23:23 UTC 12-29)

The page of round g (2519f32d8c). St. Jasper's, 64 fighters, High, one page load a run; each picture at random takes the new
line (`outStep`) or the old one (full detail) for whoever has just come out from behind a wall. 10,800 pictures a run after
the first 240, one run with one view, one with two (the second player walked 1,502 m). This machine's milliseconds.

| | one view, old | one view, new | two views, old | two views, new |
|---|---|---|---|---|
| hands placed on somebody just out | 342 | 357 | 476 | 461 |
| mean, without first grips | 0.29 ms | 0.14 ms | 0.38 ms | 0.14 ms |
| over 2.5 ms, all | 7 | 2 | 31 | 3 |
| posing in pictures with one or more of them, mean | 2.91 ms | 2.78 ms | 6.92 ms | 6.80 ms |
| posing in all pictures, mean | 2.60 ms | 2.60 ms | 6.14 ms | 6.17 ms |

Saved for each one who comes out: **0.15 ms with one view (0.10 to 0.22), 0.24 ms with two (0.17 to 0.32)**. Such a one comes
in one picture of 16 (two views: of 12), so over a whole fight nothing can be measured: about 0.01 and 0.02 ms a picture. What
it takes away is single hands of 3 to 6 ms. With three or more in one picture (7 to 26 pictures a column) it is too few to say.

**The cap with two views is full most of the time.** It is one cap of twelve for the whole picture:

| | one view | two views |
|---|---|---|
| all twelve turns used | 9 % of pictures | 66 % |
| longest stretch of such pictures | 52 | 604 (10 s) |
| posed in a picture, middle / most | 6 / 14 | 12 / 32 |
| longest wait | 7 pictures | 9 pictures |

So with two views it does not only spread peaks: fighters farther off are animated less often all the time, by up to 9
pictures. That was my reason above against a cap of eight with one view. Near, aimed at and dying still go at once, and
nobody waits over 10. Nobody has looked at two views for it yet. A cap that grows with the views (say eighteen for two) would be one
line; it gives back part of the time saved. Nothing built.

How: `outtwo.mjs.txt`, `tworead.py.txt`.

How: `fight.mjs.txt`, `posecmp.py.txt` (output: `fights.txt`), `posepic.mjs.txt`.

## Two views: twelve or eighteen? (POSE-CAP-COUCH, 30 December 2026)

**Keep twelve. The eye sees no difference, so no code changes.**

St. Jasper's, 64 fighters, two players, High, one seed. The cap was set to 12 or 18 at random every three seconds of one fight (7,200 pictures).

| | 12 | 18 |
|---|---|---|
| Pictures where the cap is full | 63 % | 22 % |
| Poses that came late | 29 % | 8 % |
| Latest pose | 8 pictures | 7 pictures |
| Late poses within 20 m | none | 3 in 10,000, by one picture |
| Time spent posing a picture, mean (this machine) | 5.5 ms | 6.3 ms |

Then a second fight at 1920 × 1080 was held at 24 moments, twelve under each cap by the same rule. Every fighter was drawn as the game had it and again
posed that very moment. How far the furthest hand, foot or head was from its place, in pixels, on the mean:

| Distance | Height on screen | 12 | 18 |
|---|---|---|---|
| 20 to 40 m | about 30 px | 2.1 | 2.4 |
| 40 to 80 m | about 15 px | 1.8 | 1.6 |
| over 80 m | 6 px | 1.0 | 0.8 |

Far fighters are posed only every few pictures under either cap, and that step is most of what is off; the wait adds a fraction of a pixel. `couch.jpg`:
fighters who had to wait under twelve beside fighters who did not under eighteen. In both rows a leg is part of a stride out and nothing else.

What this does not say: these are held pictures, not a film watched at full speed, and one map. The two caps saw different moments of the fight, so the
0.8 ms is a rough size. The scripts: `couchcaps.mjs.txt`, `couchpics.mjs.txt`.
