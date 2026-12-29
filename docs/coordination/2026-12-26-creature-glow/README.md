# CREATURE-GLOW: a fighter in a creature's skin shows its power-up and its spawn shield (core-feel, 26 Dec)

**Short:** a player or bot in a creature's skin now takes Overdrive's gold, the other power-ups' colours and the spawn shield's blue on the body, as people do. Built on `wip/creature-glow` 436337581, which holds the WebGPU fade fix and the finished ground. No prepush, no check.

![On Low, 9 m off: one imp among five people, and eight imps, before and after](low.jpg)

Top row: the imp stands in the middle, partly behind the player's own figure. On Low the game draws four rims or auras at once, the nearest four; the imp got none and nothing else marked it. Bottom row: eight imps.

![Imp and puglin, High: before, and after with nothing on, with Overdrive and under the shield](kin.jpg)
![A person beside the imp, High](person.jpg)

- **How strong:** the same colour at the same strength as on a person. With nothing on, they look as before. The eyes keep their own white shine: the glow is laid over it (`content/creatureGlow.ts`), since a creature's glow colour lights only its eyes.
- **Who gets it:** only bodies that carry a gun (`armed`): they get materials of their own. Every other creature shares its kind's material as before.
- **Cost, eight imps on Low:** 74 draws a frame with nothing on, 70 with Overdrive, 89 under the shield, the same before and after; the eight bodies are 32 of them. 12 more materials and 24 more texture entries, which share the pictures already in memory. Frame time not measured.
- **Tests:** eight new ones on the six real creature files; seven fail with the old `glowBody`. 729 in the 66 test files round it pass, types clean.
- **Flicker check:** the `powerups` moment (`flashing5`) now has an imp in Overdrive beside the person: no flashes with Reduce flashing on or off. Only this moment was played here.
- **WebGPU:** the imp glows there too; no shader or graphics errors.
