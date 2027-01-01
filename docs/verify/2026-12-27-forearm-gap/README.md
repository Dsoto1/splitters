# The left forearm stays whole while walking and sprinting (FOREARM-GAP)

Lane A's lead, 27 December 2026. Found by lane B; the change and its test are in the same branch (`wip/forearm-gap-20261227`).

**In the running game** (own body on, Low, software-drawn, Sandgate, the Burst Rifle): the player walks and then sprints the same stretch again and again, ten pictures each, first with the look's own forearm share taken away (as on main), then with it. Laps were counted, so it did walk: 10 and 20 more a run.

![Five of the ten pictures each: Cai walking before and after, sprinting before and after, then Scary Larry the same](walk-sprint.jpg)

![Close up: the same moment of the step before, with the change, and sprinting with the change](close.jpg)

- **Before:** walking as Cai, a black slit opens along the forearm in four of ten pictures (482 to 656 pixels of gun between two strips of skin). It comes and goes with the step. No slit in the ten sprinting ones.
- **With the change:** none in any of the twenty, walking or sprinting. The forearm stands a little steeper, the hand stays on the grip.
- Scary Larry's slit didn't show in these pictures before the change either; the unit test finds it at another moment of the step.

**The unit test** (`packages/client/test/forearmWhole.test.ts`) draws the forearm at many moments of the step for all four looks: red without the values (350 to 486 pixels of gun through the arm, 89 for the Pharaoh), green with them.

**Not tried:** a real graphics card; other rifles, the Teddy and the Pharaoh in the running game.
