# Fighters going out of view: one walk of the list of running clips a picture

`?perfoff=parkonce`: a walk for each fighter, as before.

A fighter nobody sees has their clips put to sleep and taken off the scene's list of running animations (`characterAnimator.ts` `park`), a few thousand
entries in a fight of 64. Each did that by a walk of the whole list, so a quick turn that loses forty walked it forty times.
Now they wait in one queue a scene (`parkQueue.ts`), and one walk takes them all off just before the scene animates. A body that needs its own state sooner (it
wakes, stops a clip or is thrown away in the same picture) has the walk done there and then.

## The same afterwards

`parkOnce.test.ts`: five bodies over 900 pictures, walking, shooting, dying, standing again, put to sleep and woken, often in the same picture, one thrown away
while it waits. The scene's list after every picture holds the same animations in the same order with either way, and every joint stands the same.

It found one thing on the way: a death clip stopped while asleep left empty entries that came back on the list. `revive` stops it properly now.
**In the game this was not seen**: none in 29 looks over five minutes of the old code.

## Measured

St. Jasper's, 32 v 32, High, the view riding with fighters and turned half round in a tenth of a second every second and a half. Page time on this machine, draw calls left out.
Both ways in one page, in turns of 400 pictures. Putting to sleep, waking and the walk together (ms a picture):

| | a walk each | one walk |
|---|---|---|
| Mean | 0.50 | 0.35 |
| 1 picture in 100 | 3.9 | 2.2 |
| 1 in 1,000 | 7.9 | 3.3 |
| Longest | 15.6 | 7.7 |
| Pictures in which five or more go (428 and 422): middle, 1 in 10 | 1.8, 3.8 | 1.0, 2.2 |

The code before the change, in a run of its own: 0.74, 5.9, 9.5 and 14.5. What is left is pausing and waking the clips themselves. The whole picture's time doesn't
move outside its spread (middle 33.8 and 33.0 ms). Not measured on a Mac.

## Checked

On 741e0d7abb (main f2d90d2b93 merged in): types, 444 unit tests in the 49 files that name these parts, and nine browser flows: characters to characters5, splitpose, warmvariants, horde, offline.
