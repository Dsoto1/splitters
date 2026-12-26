# In third person, aim assist pulled the crosshair off the enemy (ASSIST-THIRD-PERSON)

Core-feel session, 26 Dec 2026. Before: main 6a523e4c2. After: dfdff4234, on main since 09:27 UTC 12-25 (7d4212bc6).

**In two sentences:** with the third-person camera, aim assist measured from the fighter's eyes, but the crosshair belongs to the camera 60 cm beside them. So with the crosshair exactly on an enemy's chest and nobody touching the stick, it dragged the crosshair off them; now it measures along the crosshair's own line and leaves it where it is.

![Crosshair on the chest, then 2 s later with hands off the stick: before and after](assist.jpg)

Each case: an enemy stands still, the crosshair is put on the middle of their chest, assist on Standard, nobody touches the stick. How far off the chest the crosshair is, on a real page (Low). It is off within the first half second to second and stays there.

| view | camera | enemy at | before: how far off after 2 s | after |
|---|---|---|---|---|
| one player | right shoulder | 8 m | 69 cm | 0 cm |
| one player | right shoulder | 15 m | 70 cm | 0 cm |
| one player | right shoulder | 30 m | 70 cm | 0 cm |
| one player | left shoulder | 8 m | (no swap of shoulders there yet) | 0 cm |
| one player | left shoulder | 15 m | (no swap of shoulders there yet) | 0 cm |
| one player | left shoulder | 30 m | (no swap of shoulders there yet) | 0 cm |
| one player | first person | 8 m | 0 cm | 0 cm |
| one player | first person | 15 m | 0 cm | 0 cm |
| one player | first person | 30 m | 0 cm | 0 cm |
| two players, player 1 | right shoulder | 8 m | 69 cm | 0 cm |
| two players, player 1 | right shoulder | 15 m | 70 cm | 0 cm |
| two players, player 1 | right shoulder | 30 m | 70 cm | 0 cm |
| two players, player 1 | left shoulder | 8 m | (no swap of shoulders there yet) | 0 cm |
| two players, player 1 | left shoulder | 15 m | (no swap of shoulders there yet) | 0 cm |
| two players, player 1 | left shoulder | 30 m | (no swap of shoulders there yet) | 0 cm |
| two players, player 2 | right shoulder | 8 m | 69 cm | 0 cm |
| two players, player 2 | right shoulder | 15 m | 70 cm | 0 cm |
| two players, player 2 | right shoulder | 30 m | 70 cm | 0 cm |
| two players, player 2 | left shoulder | 8 m | (no swap of shoulders there yet) | 0 cm |
| two players, player 2 | left shoulder | 15 m | (no swap of shoulders there yet) | 0 cm |
| two players, player 2 | left shoulder | 30 m | (no swap of shoulders there yet) | 0 cm |
| two players, player 2 | first person | 8 m | 0 cm | 0 cm |
| two players, player 2 | first person | 15 m | 0 cm | 0 cm |
| two players, player 2 | first person | 30 m | 0 cm | 0 cm |

## What stayed as it was

- First person: the same to the last digit (a test), and in the rows above.
- How strong each setting pulls, how far it reaches, and that it needs a clear view of the enemy.
- Nobody whom a corner hides from the camera is pulled at.

## Where a wall stands beside the fighter

The camera moves in there, and the assist asks for the same nearer camera as the picture. Tried beside 147 made-up walls, wall ends and posts (12,708 looks, enemies 5 to 40 m away): it held the chest or came to it in 12,672. At a wall's end the view used to be able to swing to and fro by itself; a pull that brings the crosshair no closer isn't made any more, and none of them swings.

## Tests

`aimAssistThirdPerson.test.ts` and its neighbours: 134 tests in 9 files pass on dfdff4234; without the change 9 of the assist's 10 first tests fail.
