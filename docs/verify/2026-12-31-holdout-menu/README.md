# Zombies' two choices in Match Setup, behind `?holdout=1` (31 December 2026)

Built on lane B's `wip/lane-b-next-7-20261231` 0d394a7660 with `wip/fixes-20261226-campaign` 056f66c0ea merged in; not on any branch to land. The three commits are in `holdout-menu.patch.txt`.

`match-setup.jpg`, from the left: without the switch; Soldiers; Turned; Soldiers on a phone, "More" opened.

- **Without `?holdout=1`** Match Setup, its counts and Change Mode are as they were, also with a saved setup that names Soldiers and Turned: it opens and starts as Zombies (unit test, and started once).
- **With it:** Enemies (Zombies, Soldiers, Mixed) and When you fall (Come back next wave, Turn and join them). Turned hides Enemies and says how it ends. Against soldiers a squad is 8 at most: the count, the sizes to pick and the match.
- **Started from the menu on Sandgate:** Soldiers, Mixed and Turned, each with its rule in the match, Turned with 240 s.
- A host who starts the match over from the pause menu keeps the choice (`hostSetup.ts`; unit test only).
- **Not built, as nothing uses it while only the owner tries it:** goals in the Atlas (no mission has these rules), signs of their own, MapMaker's texts and its Play Test, the wave line's and the mode's new name.
- **Not tried:** a match to its end, online, two players on one screen.
