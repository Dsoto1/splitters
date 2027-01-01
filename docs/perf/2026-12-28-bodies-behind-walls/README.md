# Fighters one wall hides aren't drawn (28 December 2026)

Part of the owner's 45 frames a second at St. Jasper's on High (STJ-FRAMES). Switch: `?perfoff=bodywalls` (as before). Code:
`packages/client/src/game/oneWall.ts`, `meshSelection.ts` (BodyCull), one place in `view.ts`.

## What changed

A fighter in the picture's direction was posed and drawn even with a whole hall between them and the player. Now each camera leaves out a
fighter whose room (a box with space for its poses and 0.4 m of air all round) falls whole onto one flat wall, floor or roof without a hole at
that place. Only the body itself is left out: a gun or a flag it carries is judged by its own bounds, as before. It is worked out from the level's own faces, not guessed from points or from what showed a moment ago:

- Two walls that hide somebody only together don't count.
- Doors, glass, lifts and walls that can break never hide anybody.
- Whoever is hidden is asked about in every picture, so they are there in the first picture in which no wall hides them any more. Whoever no wall
  hides is asked about again only six pictures later: that costs a draw at most.
- A hidden body's clips go on ten times a second; as it comes out it is posed at once.

## What it saves

In one Chaos fight of 64 on High, switched on and off in turns: where ten and more were hidden, 34.7 bodies and 34.2 draws fewer a picture, and
3.11 ± 1.08 ms less on this machine, which draws in software. On a graphics card only the draws and the poses carry over.

## Is the picture the same?

Compared inside one fight at St. Jasper's with the clock held, the step off and on, on the same picture: from a player's own eyes, through a narrow
scope, and from behind and above as in third person. The cameras stand behind one fighter and look at another.

| Views | Comparisons | Bodies left out | Comparisons with a changed point |
|---|---:|---:|---|
| One | 51 | 551 | none |
| Two (split screen) | 24 | 278 | 2: one point; 27 points |
| Four | 15 | 379 | none |

The 27 points are the fingers of a fighter who is drawn both times, in a slightly different pose; why wasn't looked into. Nobody was missing or
late in any of the 90.
