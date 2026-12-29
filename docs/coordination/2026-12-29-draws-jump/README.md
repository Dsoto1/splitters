# DRAWS-JUMP: single pictures with several hundred shadow casters

29 December 2026, core-feel session, for lane B's lead. Main 22f2cb4446, St. Jasper's, High, 32 against 32, CTF with Chaos weapons, 1200 x 600.
Measured only; nothing in the game changed. The page's clock went 1/60 s a picture. Draws are counted, not made, so times are the page's own work
on this machine, without the graphics chip.

## In short

1. **The jump is the camera's leap to a new life.** All three kept shadow squares are then in the wrong place and are drawn again in one picture.
2. **Many characters fall into one picture** because everybody who comes into view, or out from behind a wall, is due at once. A new life does that too.
3. **The Post Office's 2,000 draws were my own test's doing.** No fault of the game's; no shadows in it.

Not proven: that the owner's five pictures were new lives. The recording keeps the player's place (`pos`) for each long picture: a leap of more than
about 30 m between that picture and the second before says yes.

## 1. All three squares at once

Two fights of three minutes: 11,049 and 10,948 pictures. The player walks towards the others; in the second they die at the first hit (five deaths) and turn
at a person's speed.

| | Casters | Draws |
|---|---|---|
| Ordinary picture (middle one), first / second fight | 18 / 28 | 263 / 453 |
| New life 44 m away | 318 | 849 (531 the picture before) |
| New life 191 m away | 306 | 803 (451) |
| New life 131 m away | 355 | 695 (553) |
| New life 196 m away | 315 | 845 (460) |
| New life 134 m away | 263 | 750 (557) |
| New life 29 m away: two squares only | 214 | 759 (681) |

The first five are the only pictures of the 21,997 in which all three squares were drawn. The four of the second fight took 33 to 54 ms of page time; its ordinary
picture 22. Nothing else asked for it: the cache was never told to start afresh, no caster was missed.

**What is drawn** (the first one, 318): the trees', bushes' and rocks' own shadow sets 164, the level's merged pieces 80, single things and people 74.

## 2. One square at a time, and what asks for it

Second fight, 182 s:

| Square | Player walked | 240 pictures over | Something in it moved off | Draws each |
|---|---|---|---|---|
| near (18 m) | 138 | 7 | 17 | 60 to 65 |
| middle (51 m) | 60 | 13 | 28 | 127 to 134 |
| far (276 m) | 4 | 14 | **75** | 133 to 158 |

(Pictures with several squares are counted in each row.) So the far square is drawn again every 2.4 s because something moved off. **A broken window asked for 43 of the 75**
(`glass_bars_shadow`, one mesh whose copies change), a door for 27, nearly all one double door people keep using.

With two squares in one picture, or many people near, such a picture reaches 200 to 270 casters: 19 of the second fight's 24 pictures over 200 were not
a new life.

## 3. The characters

| | First fight (view snaps round) | Second (turns as a person does) |
|---|---|---|
| Characters posed, ordinary picture | 3 | 6 |
| Most in one picture | 35 | 21 |
| Pictures with 15 or more | 34 | 49 |

Three things put them together:

- **Come into view.** `StepClock.due` (`game/animLod.ts`) spreads a crowd over its band's pictures only while its clock was never set. A fighter who was in view once
  keeps old times that have long passed, so on coming back they are due at once. 25 far ones in one picture, 47 in view against 6 the picture before.
- **Out from behind a wall.** `view.ts` gives them `EVERY_FRAME` in that picture, all of them: up to 15, or 30 when the view snaps.
- **Their turns meet.** Without anything new in sight, 15 to 19 of about 43 stepped in the same picture every 0.2 s for two to three seconds.

At the new lives 8 to 19 were posed (the second fight's five), and 7 to 15 in the picture after.

## 4. The Post Office

In a live match the same view had 290 to 700 draws in 7,104 pictures, and at most 117 casters. In my doors' test the match went on in its own thread while the
page stood still for a minute at each place. Done again on purpose: 2,416 draws, of them 611 scorch marks, 573 explosions, 270 blood marks. All that was missed was laid down
at once. A player can't get this by leaving the tab: hidden, the page skips these effects (`session.ts`, `VISUAL_EVENTS`).

## 5. Proposed, not built

Cheapest first. The first two leave every shadow as it is.

| | What | Worth | Risk |
|---|---|---|---|
| A | **At most 12 characters posed a picture**; who is left over comes first in the next. The nearest and the dead always go. | Worked out on both fights' lists: most in one picture 35 and 21 become 12. In the second fight nobody waits longer than 9 pictures; in the first there was one queue of 44 pictures | A fighter just come into view holds an old pose for a picture or more: nearest first, and pictures to look at |
| B | **The far square takes trees and bushes in pieces of 256 m,** as it takes the big trees' light level already. 80 sets that serve all squares are cut in 64 m pieces and drawn so there too | By place and size, 104 sets become about 34, with the same triangles. It really draws about 65, so perhaps 40 draws less at every far redraw, a new life or a window | None seen: same triangles, more memory for a second copy of those sets |
| C | **Window bars stay out of the far square.** One texel there is 27 cm | 43 of 75 far redraws gone, 158 draws each | The far shadow of a window's bars; compare pictures |
| D | **The far square a picture later than the other two** at a new life | About 135 draws moved to the next picture | One picture without shadows beyond 51 m. Not "the same", so only if A to C aren't enough |

Not worth it: larger pieces for the near and middle squares (middle 59 sets to 50, for twice the triangles). Nor is a longer wait for doors: 28 December's page (docs/perf/2026-12-28-shadow-redraws)
worked that out and found little.

Files: A `game/animLod.ts` and the place in `view.ts` that asks it; B `environment/environmentVisuals.ts` with `shadowCasters.ts` (lane A's); C the glass's caster and `shadowCache.ts` (lane A's).
What any of it gives on the Mac only the owner's next recording can say.

Scripts and lists lie beside this page.
