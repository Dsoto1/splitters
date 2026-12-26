# St. Jasper's: every waiting list on one copy, seen by a person (CAMPUS-WHOLE-LOOK)

26 December 2026. A copy only: nothing is placed, `maps/st_johns.json` is as it was.

**Nothing found stops a landing.** One fault comes with the lists: two grass tufts stand on the gym's roof. It is my own list, and the patch lies beside this page.
The other things a player would notice stand on today's map already, or are matters of taste.

## How it was looked at

- The copy: main b0fe33e58, then `land-parts.sh` of `wip/notes-lead` (e5d77e15b), `rehearsal`, `halls rest`: seven minutes, every part "changes exactly what it was
  checked to change". 2,922 of 3,000 solid blocks, 1,494 of 1,500 props, 118 of 120 kinds, 224 of 256 lights, 131 of 136 draws; 0 traps, 0 errors.
- 101 standpoints at noon on High and on Low, most at eye height, and ten close ones more on High. All looked at on contact sheets, about thirty of them large.
  Software pictures from this container.
- Counted beside it: things hanging over the ground by more than 5 cm, surfaces in one plane, bare floor edges, trees and lamps in walks; new map against today's.

## The table

| | Place (x, z) | What | Which list | How bad | Smallest cure |
|---|---|---|---|---|---|
| 1 | (109.5, 28.25) and (150.5, 28.25), 9.33 m up | two grass tufts on the gym's parapet | beds, `steps-beds-mulch-2.json` | clear once seen, from the roof or an upper window; not from the ground nearby | both 0.6 to 1.4 m north: [tufts.patch](tufts.patch) |
| 2 | (7.9, −93.4) and (8, −80) | a lamp post in the middle of the gatehouse's arch as seen from the street; and grass on both sides of its paved passage, no walk to it | today's map | the weakest view on the front street | the lamp (`prop_2778`) 4 m west; later one short walk on each side, a step of its own |
| 3 | (24, −64) | a spruce whose branches hang over the cobbled walk and hide the clock tower's court door from the north | today's map (`prop_xksviyerzx`) | in the way of the eye, not of the feet | 3 to 4 m off the walk |
| 4 | (68.5, −10) | a pickup stands on the brick drive between the gate piers east of the cairn | today's map (`pickup_2891`); the brick makes it plainer | small | 2 to 3 m aside, onto the grass, once somebody has looked at the drivers' ways |
| 5 | (98.6, −60) church, (−45.5, −72) Brennock's west door, (77.6, −88) Wexcombe's south-east door | door stones of pale trim: very bright in the sun; the church's lies half across its cobbled walk, a step of up to 16 cm | places | taste | a duller stone; the church's could go, its walk reaches the door |
| 6 | (−64, −98…−136) | the gravel drive looks streaked at a flat angle from the crossing; near by it is good gravel | roads | small | none now |
| 7 | (160, −58.6) | the churchyard's iron fence ends at a post on the east side, with open grass beyond | today's map; yard only set two of its panels to the ground | small | none, or panels when there is room for them (six props are left) |
| 8 | (−130, −85) to (0, −85) and others | mulch strips very orange in the noon sun, on Low more than on High | beds | taste; the owner has said they like the strip | none |

[The places of rows 1 to 5](sheet-faults.jpg) · [four places on High and on Low](sheet-high-low.jpg)

## What was looked for and not found

- **Hanging or sunk outdoors:** none over 5 cm; the churchyard's obelisk looks lifted in one picture, it is its shadow. The one hit is a bookcase indoors at (35.9, −64.3),
  one corner 11 cm over a lower floor.
- **Surfaces in one plane:** 247 spots today, 314 with everything, 69 of them new. Nearly all lie at the gym's street door (165 to 171, z = 4.00; the largest 0.42 m²).
  From two eyes 10 cm apart the joint looks the same; I saw no flicker, but a still picture can't rule it out. The rest are hidden from below or a few centimetres.
- **A tree or lamp in a walk:** one lamp with a banner at (−105, −54.4), half a metre inside Harlan Pryce's walk, on today's map; the walk is wide enough beside it.
- **Seams:** bed against wall, hedge against drive, cobbles into brick, new roof beside old: no bare strip seen. Bare floor edges over 45 cm are three: Wexcombe's south-east
  door (its stone stands before it), the flagpole's base and (91.8, −57.8); none looked wrong.
- **Missing on Low:** nothing but shadows, moss on the stones and part of the grass, as meant.

## The patch

`git apply --unidiff-zero docs/verify/2026-12-26-campus-whole-look/tufts.patch` moves the two tufts and gives the list its new number (f61c9c35fb81 → 9717b39837f9, 23 changes as
before). Tried through `landing-outdoors.sh <checkout> beds` on the copy as it stands after "walks": it goes on, and all six tufts at the gym's two corners stand on the ground.
I have not run the whole rehearsal again with it. It isn't applied on this branch, because the landing reads the lists from here: the lead says when.

## Not proven

- No movement, no game played, no other hour than noon, no real graphics card.
- Indoors only the first look past the doors of the five halls, the gym and the pool. My standpoints in the clock tower and in an Aldergrove dormitory were bad ones (a wall, a cupboard);
  those rooms are not judged here.
