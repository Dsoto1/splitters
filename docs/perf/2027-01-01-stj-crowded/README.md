# STJ-CROWDED: St. Jasper's in a crowded fight

Owner's recording, 2027-01-01 17:21 UTC (Military TDM, 32 v 32, High, M1 Pro): 41.1 FPS. Seconds under 400 draws ran at 47.5 FPS, seconds at 500
and more at 34.7. One draw costs about 0.025 ms there. Everything measured below is the software renderer: counts and pixels, no
frame rates.

## 1. What a crowded view draws and nobody sees

32 v 32, High, 1200 × 675, 47 views turned to where most fighters stand. Each thing drawn was asked again against the finished
depth, in a frozen moment; then all unseen ones were left out together and the picture compared: the same to the pixel.

- In the first 18 views 145 of 230 draws of the main picture show nothing (shadow maps, depth passes and the mirror are apart).
- From the third of the views with the fewest draws to the third with the most (186 to 312): level 57 to 102, fighters 18 to 53,
  foliage 56 to 65, effects 26 to 34, glass 8 to 15, vehicles 4 to 12.

## 2. Leaving out what stands behind walls: built, measured, not kept

Prototype: commit 767971904a on this branch (reverted after it), `?perfoff=behindwalls`. The level's largest walls are drawn into a
depth picture of 128 × 64 points on the page's side, and everything but fighters and what is always drawn is asked by its box.

| | |
|---|---|
| Six crowded views, whole picture | 310 to 283 draws (9 %) |
| Finding it, in the game on this machine | 2.9 ms a picture |
| Finding it, alone in Node | 0.8 ms |
| Pixels changed | none in three views; 9, 58 and 154 in three (below) |

At 500 draws that is about 44 draws, 1.1 ms of the owner's picture, less the finding: well under 1 ms gained. Offline the
same check found 95 draws of 230; 14 of those were fighters, which have a rule of their own, and a batch in the game stays as long as
any copy, or any of the last eight pictures, shows. What is left unseen (mean of four views, 90 draws):

- 45 are asked and do reach past the walls by their boxes: merged pieces of level, paths, fixtures and plants 50 to 200 m wide.
- 23 are effects that say they must always be drawn.
- 9 fighters, 6 windows, 6 doors' fittings and dropped guns, 3 held for a few pictures.

A finer depth picture doesn't help the first group; only smaller pieces would, and those are more draws wherever they do show.

These are doors and their fittings. Leaving out either of two straps 1.8 m apart changes the same pixels, so there two
surfaces most likely lie on one another there and the order of drawing decides. Not followed up.

A fault to remember: in our render path Babylon places a mesh only while it walks the meshes picked for a camera. Whatever a
pick leaves out keeps the place it was last drawn at, so its box must be worked out by whoever leaves it out (the prototype's
first build lost a walker for good).

## 3. The spikes: what puts 10 ms and more into one picture's shadows or effects

The owner's recording has shadows at 24.5 and 25.9 ms and effects at 26.1 ms in three single pictures. Matched as far as we can: 32 v 32 on
High, the view carried by real fighters, page time only (the draw calls are counted but not carried out), 4 to 5 minutes a run, one run with the
browser's own record of its garbage collections. Times are this machine's, not a Mac's.

| | usual picture | 1 in 100 | 1 in 1,000 |
|---|---|---|---|
| Render targets (shadows, depth, mirror) | 3.2 ms | 7.9 | 13.6 |
| Same, garbage collection taken out | 3.2 | 7.3 | 11.6 |
| Effects | 1.4 | 5.6 | 10.0 |
| Same, garbage collection taken out | 1.4 | 4.8 | 7.7 |

- **Effects: garbage collection.** Of 8 pictures over 10 ms in 5 minutes, 7 were, and the largest (34.5 ms) was 30.7 ms of it. The other
  was an explosion laying its marks (10.5 ms). Small collections came twice a second (4.3 ms each), full ones three times in 5 minutes
  (up to 111 ms in all). A collection falls into whatever runs just then. In another run blood landing took 21 ms once with no collection
  in it; not seen again.
- **Shadows: all three squares drawn anew in one picture.** In a second run of 4 minutes, 267 of 7,527 pictures redrew kept
  shadows. Walking, a door or vehicle moving off and the safety refresh redraw one square nearly every time (usually 45, 105 or 160 draws for the
  near, middle and far one; two at once in 3 pictures). All three at once (353 to 425 draws in the shadow map, 9 to 14 ms here) came
  only when the view jumped. In this run that was the probe changing fighters; in a match it is a respawn. At 0.025 ms a draw that is
  some 10 ms on the owner's Mac.
- Not proven for the owner's own three pictures: their report would show it (a jump of position, the count of draws and casters, and
  whether shaders were built).

Draws in this fight: half the pictures under 301, one in twenty over 467, 1.4 % at 500 and more. The owner's had more; the
window's size and where they stood are the likely reasons, neither checked.

## 4. Effects drawn with nothing to show

Asked because most effect draws in section 1 are unseen. 8 more crowded views, 197 draws of the main picture on average, 127 of them unseen; each effect's copies were
held against the view by where they stand and how large they are. Draws a view:

| | |
|---|---|
| Seen | 2.0 |
| All copies beside the view | 5.0 |
| All copies shrunk to nothing | 1.6 |
| In the view, unseen (behind something, or faded out: not told apart) | 8.0 |

The second and third rows can be left out exactly, without walls: 6.6 draws, about 0.17 ms of the owner's picture. None of the
effects that were seen fell into them. An effect says "always draw me" because its box doesn't follow its copies
(`godotVfx.ts` `pieceOf`); the box could be worked out as the copies are written. Small, so proposed, not built.

## 5. A respawn's shadows over two pictures (`?perfoff=cutspread`)

A real respawn recorded: on today's drawing all 22 redrew the three squares in one picture. Now, when the camera is more than 25 m from where it
was a picture ago, the near and the middle square are drawn in the first picture and the far one in the next (`shadowCache.ts`
`spreadCut`). The far square stands in its new place meanwhile and starts empty: fighters cast into it, nothing of the old place does.
Walking, falling and riding change nothing, nor does anything that redraws all squares for another reason.

One square a picture was the first try. It took more off the worst picture (571 to 430 draws in the quad), but without the middle
square's shadows the sun lit the chapel's far red wall for one picture: a flash. So the middle one doesn't wait.

![First four pictures after the cut, High, 17:00: the quad and the chapel, each today above and with the change below](respawn-high.jpg)

Outdoors the shade on far buildings comes a picture late; 3 % of the picture differs from the fourth, against 1 % today.
In the chapel 0.06 %. Mean brightness, first picture against fourth: 1.2 % brighter in the quad, 0.3 % darker in the chapel.

| In the picture of the cut | Today | Now |
|---|---|---|
| Quad, 17:00, draws | 787 | 622, then 437 |
| Chapel | 673 | 536, then 417 |
| Hall | 613 | 470, then 331 |
| Two players, both at once | 1,100 | 749, then 612 and 637 |
| 32 v 32, real respawns (22 and 33): draws, middle one | 695 | 495 |
| Same: page time of the render targets, middle and longest | 11.1 and 18.1 ms | 8.9 and 13.6 ms |
| Same: whole picture, middle one | 70 ms | 59 ms |

Times are this machine's and without the draw calls themselves; by 0.025 ms a draw the owner's Mac would save some 4 to 5 ms in that
picture. With two players each view's far square comes in a picture of its own. Medium has one square, drawn in one picture as before
(337 draws, 338 with the change), so nothing differs there:

![Medium, the quad at noon](respawn-medium.jpg)

Tests: `shadowCache.test.ts`, "after a cut of the view".

## 6. Distant fighters: the ceiling

Four minutes of the same fight, 6,771 pictures, 25 fighters in view on average, 18 of them beyond 25 m. Page time a picture on this machine, where
fighters take 5.7 ms in all:

| Beyond 25 m | ms |
|---|---|
| Aim, grip, hands | 0.22 |
| Skin worked out | 0.29 |
| Skin between two poses | 0.20 |
| State machine, in view | 0.47 |
| State machine, out of view | 0.33 |
| Their own clips (half of all clips, estimated) | 0.7 |
| Drawing their bodies, without the draw calls (21 draws) | 0.65 |

- **Nothing is done twice:** no skin is worked out a second time in a picture with one player (0 of 6,771), and nobody is posed without a turn.
- Posing, skin and state machine beyond 25 m are 2.2 of the 5.7 ms, by the same share 1.9 of the owner's 4.9 ms in crowded seconds. They are already
  posed at 20, 15, 10 and 5 times a second and slower in a crowd. Halving every one of those rates would bring just under
  1 ms, and it would show. **Not built.**

## 7. Found on the way: fighters going out of view

A profile of two minutes of the same fight (4,077 pictures, names kept): when a fighter goes out of view their clips are put to sleep and taken off the scene's list
of running animations (`characterAnimator.ts` `park`). Each fighter walks the whole list for that, so a turn that loses twenty of them
walks it twenty times.

| `setDormant`, page time in one picture on this machine | ms |
|---|---|
| Mean | 0.5 |
| 1 in 20 pictures | 2.6 |
| 1 in 100 | 6.2 |
| 1 in 1,000 | 10.8 |
| Longest (may hold a garbage collection) | 16.1 |

One walk a picture for all of them would do the same: a sleeping clip on the list does nothing until then. Proposed, not built: the file is lane A's.
