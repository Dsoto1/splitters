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

**Seen, not built:** whoever comes out from behind a wall is posed once in full detail (`EVERY_FRAME`), fingers and arms
worked out whole, however far off; the detail of their own size would do. 2,600 to 3,600 times in the second fight, up to 17
in one picture before, 38 times in the first. One line at the same place in `view.ts`; it needs its own look at the pictures.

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

## Tests

`packages/client/test/poseCap.test.ts`, 12 tests: ten written before the code (all ten failed), two added with what the
pictures showed. 970 unit tests that name the changed or neighbouring files pass, types clean. In the browser, on 33c62039d:
`firstperson`, `characters` to `characters5`, 49 checks, all pass. `view.ts` asks for nearly every flow; the others are left to
the round's check. Not tried in a fight: two to four views (one cap by how it is built, nearest and aimed at taken over all
views).

How: `fight.mjs.txt`, `posecmp.py.txt` (output: `fights.txt`), `posepic.mjs.txt`.
