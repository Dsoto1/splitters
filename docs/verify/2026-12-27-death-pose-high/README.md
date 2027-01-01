# DEATH-POSE on High: the gun left in the air (16:53 UTC, 27 Dec, the perf session)

**Result.** The gun in the air shows on High on main (85e55854a) over a creature-skinned fighter's body, and is gone with 90f5f255d (measured on ec3be4ba5, which holds it). Normal characters left none, on either. A gun or a body whose file arrives after the death shows no gun either, and nobody held two. No new cause found, so no code: `wip/death-pose-high` stays empty.

St. Jasper's, Team Deathmatch, 24 fighters, bodies Stay, High, 320x180, drawn in software: about 0.8 to 1.3 pictures a second, a kill every 4 s (3 s in the late run). Milliseconds here compare the runs with each other only.

| Run | Build | Kills | Pictures | Strays | Heap MB after the first minutes, late, at home | Draws a picture, from 50 kills on | Picture ms, median / 95th, last stretch |
|---|---|---|---|---|---|---|---|
| Rifle | main | 164 | 767 | 0 | 478, 516, 398 | 542 to 581 | 792 / 878 |
| Rifle | with the mend | 164 | 711 | 0 | 477, 521, 403 | 526 to 569 | 791 / 881 |
| Submachine gun | with the mend | 162 | 736 | 0 | 475, 521, 400 | 516 to 557 | 824 / 1,128 |
| Rifle, six fighters in creature skins | main | 64 | 264 | on five fighters' bodies, those that went lay 32 to 130 s with the gun up | 475, 513, 403 | 571 to 591 | 851 / 1,409 |
| Rifle, six in creature skins | with the mend | 64 | 248 | 0 | 470, 518, 409 | 574 to 586 | 864 / 1,322 |
| Rifle, every model file up to 60 s late | with the mend | 83 | 266 | 0 | 511, 516, 405 | 507 to 547 | 730 / 805 |

- **Guns by owner** (each gun is three nodes in the script's lines): 32 bodies at most, their guns all switched off, except in the creature run on main (8 of 32 on). 34 map pickups throughout. Drops 12 with the rifle, 24 with the submachine gun, level from the second census. Now and then one gun belongs to nobody on the list: a body fading into the pool, its gun off. At home 0 guns left. **The old scene still held at home was this script's doing, not the game's** (the lead, 18:18 UTC 12-27): its wait ended on `window.__match`, so the browser's test side kept a handle to the match, and with it the view and its scene (the memory picture's one path: DevTools handle → match → … → view → scene). With `!!window.__match` the same run finds the scene collected, 145 MB at home instead of 367; 93 kills without any script hooks, creature skins and 32 bodies lying: collected too, after 4 s, and twice in a row after a minute's match. The memory numbers during the match are not touched by it.
- **Pictures** of the strays on main: `main-creatures.jpg` (a rifle above a fallen creature, twice). Two further near pictures show the body with no gun to be made out.
- **Files late on purpose** (`staged.cjs`, one page each): a gun's files held back until its carriers were dead, then let in (APC9, Amarillo, Anti-Materiel; 82 guns put on or changed after the death), and every character's files held back until all 23 had died (41 bodies in after their death over both pages). Shown over the dead: 0. Two guns on one fighter: 0, also in the next life. The Arc Caster's round tested nothing (its file was never asked for).
- **Seen, not the fault:** for the first pictures of a match a living fighter whose body is still loading is a capsule with a gun. It goes with the capsule when the fighter dies.

**Not covered.** In the matches a stray counts after 1.5 s and 10 pictures: a gun up for less would be missed (`staged.cjs` counts every picture). Real graphics cards and real frame rates; Fade on High; other modes and maps; a friend's machine over the network; what the owner's own fighters wore when they saw it isn't known.

Scripts: `KILLS=160 CREATURES=6 node long.cjs <dist> <out> st_johns 23 <max s> high 4000 0 "" stay core.rifle`; `node staged.cjs <dist> <out> st_johns high 23`.
