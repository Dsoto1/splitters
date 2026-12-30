# RELOAD-JOIN: both halves of the reload work on our round

`wip/reload-join` 855d0c999: our round 4ec12cfac, lane B's `wip/reload-feel` bd018ea27, lane A's `wip/reload-feel-20261229` 4ee10f30c2. Merged without a conflict, no line added.
On no round until the owner has heard the sounds. No check run, no prepush.

## Tests and flows
- Types and content check clean; no doubled line under Unreleased; 192 test files that name a changed file: 2,169 pass, 1 skipped.
- Flows, all green: `mobile` (it holds the touch Reload button; there is no flow called `touch`), `arsenal`, `splitscreen6`, `splitscreen7`; flicker: `flashing2`, `flashing11`, `flashing12`,
  `flashingSplit`, `flashingSplit2`. The flow map says "everything" for these files; the flicker flows without a gun or panel moment were **not** run.

## Tick by tick (Mercy Ward, one player, then two with the second starting 20 ticks later)
`one-player.jpg`, `two-players.jpg`. The first-person hand, the bar, the count and the sound, by tick (60 a second). The second player's ran the same, 20 later; each sound came on its own player's tick.

| | sounds | count changes | gun ready |
|---|---|---|---|
| Assault Rifle, empty | 0 start, 76 magazine in, 85 bolt, 108 cocked | 76 | 108 |
| Pistol pair, first gun | 0 start, 44 magazine in, 68 hands settle and the second gun's start | 20 magazine out, 44 in | 68 |
| Shotgun, three shells | 0 start, 32, 50 and 68 a shell each, 80 finish | 32, 50, 68 | 80 |
| Spin Gun (the heavy) | 0 start, 210 finish | 74 magazine out, 210 full | 210 |

- **Broken off** (`broken-off.jpg`): rifle by sprinting and by swapping, shotgun by firing, pair by swapping. No finish sound in any, the bar goes at once, shells already in stay in.
- **For lane A's eye:** while a shell goes in (ticks 31 and 70) the short sleeve of your own character comes into view at the lower left, for this character as a yellow and red patch. It is their
  first-person body (`meshy_dale_fpBody`), not the shell.
- In one picture after the shotgun's shot a red ball hangs in the corridor, with a pale shell beside it. It looks like the game's hit effect close to the lens, a drop of blood and its mist
  (`bloodVisuals.ts`, both coarse spheres). Not named for certain: the same run played again went another way and it didn't come back.

## First use, one player and two (four rifles taken up one after the other, three loads each, High, draw calls left out; ms)

| worst picture after taking a gun up | round | join |
|---|---|---|
| one player, the first of the four | 42, 44, 48 | 59, 66, 77 |
| two players, all four | 144 to 174, middle 159 | 143 to 198, middle 150 |

One player's other guns can't be read: single stalls of 4 to 29 s on both builds, cause not known (seen before on main).

**A shader is built in the middle of play, once a load, with the join only** (6 of 6 loads, 0 of 6 without). *Corrected 2026-12-29, evening: this page first blamed a rounding in the cut-out magazine's
scale. That was wrong.* The shader is the **gun's own**, for its sharper copy; the magazine only shares it. That copy now waits in the scene while its magazine is cut over several pictures, and it
got its mark as a thing in your hands (`renderingGroupId = 1`) only afterwards. So the atmosphere's `sortNew` took it for a thing of the world: from then on the gun caught the world's shadows, which is
another shader and another look, and by the code it was listed among what casts them. Everything under the gun's lens is stretched, on purpose, on both builds.

**Mended on `wip/reload-shader` 7a59c56de** (`view.ts`, `sharpenViewmodel`: the mark is set before the wait; a test that is red without it). One load each with Burst Rifle, Battle Rifle, SMG and Pistol, taken
up and reloaded: no shader built in play, the gun catches no shadows. The first gun's worst picture, one player, the same three loads: 47, 49, 36 ms. `shader.mjs` names whose shader it is.

## Cost in the fight (St. Jasper's, 32v32 Chaos CTF, High, four loads each; script time a picture, draw calls left out, middle in ms)

| | rifle reloading | at rest | difference |
|---|---|---|---|
| round | 23.1, 20.9, 16.3, 19.7 | 22.2, 20.9, 16.7, 19.7 | +0.1 |
| join | 23.9, 19.1, 15.0, 19.1 | 22.9, 18.4, 15.2, 19.9 | +0.2 |

No difference to be seen; one load differs from the next by up to 9 ms, so less than about 1 ms wouldn't show. The match ran at about half speed here and the rifle was reloading in only a part of
its stretches (a third by the script's own polls, all of it in one load). Measured before the mend above, so with the gun catching shadows. `fight.jsonl`; loads that ran beside another series were thrown away.

## Only the sounds out
In `reloadSounds.ts` let `reloadVoice` always return `'one'`: every gun has its old start and finish sound again. Tried: bar, count and motion tests all pass, only the nine sound cases in
`reloadFeel.test.ts` need their old expectations.
