# Full Body view: no ground through your own body (2027-01-01)

The owner saw the ground through the left arm and, looking down, beside the chest.

**Cause.** The body you look down at had its head and its thick shoulders cut off. An ordinary thick sleeve counted as a
shoulder pad, and both cuts left the skin open.

**Now.** The shoulder is drawn in to 0.33 of the upper arm's length from the bone (`shoulderPads`), and the skin that ran
up to the head runs in to the base of the neck in the collar's own colours (`headlessShape`). The draw calls are the same.
Arms Only is untouched.

![Before and after, pistol, straight down: Greyfang, Dale, the knight, the terrier, Windup Bot, Ameliaearhart](before-after.jpg)

## Measured (software, 240 x 135, no graphics card)

Looks with a hole of 0.1 % of the picture or more, of 246:

| View | Before | After |
|---|---|---|
| Pistol, straight down | 213 | 2 |
| Rifle, straight down | 171 | 2 |
| Rifle, 63° down | 122 | 2 |
| Rifle, level | 83 | 5 |

The worst hole was 4.9 % before. Then all 246 looks with every weapon that has a hold, at three pitches, and with rifle and
pistol walking, sprinting, crouched, lying down and looking up: 452 views have a hole of 0.1 % or more, on 17 looks (mostly
frida, owlsniper, baboon and magmajuggernaut). The largest is 1.1 % (undeadsoldier, pistol, looking up). Those were left.

The body covers a little more of the view than before (rifle, level: 5.9 to 6.2 % on average). Straight down with one-handed
weapons it covers 35 to 45 % on shiba, pruitt, crewdemolitions and sumopig.

## Lying down as a glider

Baseball Robot and Chilly Flakes glide: they stay upright when they go prone, and your eye sank into their chest. Their body
now goes down with the eye (`PIN_DOWN_ROLL`). Before and after, rifle:

![Baseball Robot lying down, before and after](lying-down.jpg)

(Floaters can't crouch or go prone, `stanceFor`, so they don't have this.)

## Not checked

A graphics card, a real match, aiming, reloading, weapon swaps, attachments, split screen and frame times. The collar's fill
is streaky on some characters seen straight down, and ameliaearhart's flying scarf fills more of that view than before.
