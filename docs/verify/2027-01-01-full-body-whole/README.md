# Full Body view: no ground through your own body (2027-01-01)

The owner saw the ground through the left arm and, looking down, beside the chest.

**Cause.** The body you look down at had its head and its thick shoulders cut off. An ordinary thick sleeve counted as a
shoulder pad, and both cuts left the skin open. Where a sleeve folds or a trouser leg is open you also looked at the
inner side of the cloth, which the game doesn't draw.

**Now** (`firstPersonBody.ts`).
- The shoulder is drawn in to 0.33 of the upper arm's length from the bone (`shoulderPads`).
- The skin that ran up to the head runs in to the base of the neck, each triangle in the cloth of the corner that stays
  (`headlessShape`).
- The body is lined: each triangle is there from behind as well (`lined`), in the same mesh. The forearms drawn over the
  world are not lined: their open end at the elbow was a dark ring on the sleeve.

The draw calls are the same. Your own body (nobody else's) has about twice the triangles: 21,000 on a middling character,
29,000 at most, 10,000 before. Arms Only is untouched.

![Before and now: Greyfang with the Assault Rifle, with a foregrip and straight down, the knight, Hazmat, the owl sniper, Santa](before-after.jpg)

## Measured (software, no graphics card)

Share of the picture where you look into the body and out of it again; a hole is 0.1 % or more.

| All 246 characters, rifle and pistol, standing, walking, sprinting, crouched, lying, looking up and down | Views with a hole (of 3,912) | Characters | Largest |
|---|---|---|---|
| Before (main) | 1,669 | 242 | 31 % (Baseball Robot lying down), else 9 % |
| Shoulders and collar closed | 73 | 36 | 6.2 % |
| Lined as well | 0 | 0 | |

Then every weapon that has a hold (101) on all 246 characters: no hole.

An earlier count on this page (452 views on 17 characters) was wrong: on several characters the scan took the inner side
of the skin for the outer one. It now takes the side that is nearest to you.

The body covers a little more of the view than before: 5.7 to 6.0 % on average with the rifle held level.

## Lying down as a glider

Baseball Robot and Chilly Flakes glide: they stay upright when they go prone, and your eye sank into their chest. Their body
now goes down with the eye (`PIN_DOWN_ROLL`). Before and after, rifle:

![Baseball Robot lying down, before and after](lying-down.jpg)

(Floaters can't crouch or go prone, `stanceFor`, so they don't have this.)

## Not checked

A graphics card, a real match, aiming, reloading, weapon swaps, split screen and frame times. With the foregrip and the
Titan Grip, Greyfang was looked at level and 63 degrees down; optics hang on the gun and don't move the arm. The cloth that
closes the collar and shoulder is flat and plain seen close up (the knight, Santa, Hazmat).
