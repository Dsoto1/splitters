# The Annex in the game: Pump Tower's place

**One patch against main 28db6d6aa9: [the-annex-in-the-game.patch](the-annex-in-the-game.patch).** The Annex 4 takes the place of Pump Tower, under the same id (`pump_tower`), so saved setups, favourites and the rotation find it. Nothing here is landed or published.

![The card's picture](card.jpg)

## What the patch changes

| File | What |
|---|---|
| `maps/pump_tower.json` | The Annex, the same content as [the private copy](../play-4/the-annex-4.json); name, description, 2 to 12 players, the same three modes. Made by [built-in.mts](built-in.mts) |
| card picture, small card, `cards.lock.json` | the picture above, from the map's own card camera |
| `paintLooks.json` | rewritten by `tools/maps/paint-looks.ts --write` |
| `map/inspirations.ts` | "Stack and Complex (GoldenEye 007)" |

`soundPass2.test.ts` passes unchanged. **If main changes `paintLooks.json` first, that part of the patch won't apply:** leave the file out and run `paint-looks.ts --write` again.

**Which copy wins.** The map keeps its release identity (`m_5gsbxvlfl5i2txmj`) and goes from revision 2 to 3, made by the same function as MapMaker's Publish. A published copy with this id replaces the built-in one only if it is newer. The last Published maps run (52973124116) listed none.

**The way back:** today's Pump Tower is `maps/pump_tower.json` at d0e0db08f4 (`git show d0e0db08f4:maps/pump_tower.json`). To bring it back later, give it a higher revision than 3.

**Line for the changelog** (not in the patch): *Pump Tower is now The Annex: the same idea, built anew at full size, with a red pump floor, a blue control gallery, two stair climbs and two hangars. Your favourites and saved setups lead there.*

## Tried, 31 December

- **Match Setup, offline:** picked from the map list; Deathmatch, Team Deathmatch and King of the Hill all start and play. The list has "Concrete Annex" and "The Annex" side by side.
- **Hosted:** started from Match Setup as an online match on a hub on this machine; a second player joined by the code. Not tried on the live hub.
- **MapMaker:** opened from the built-in maps (it becomes "The Annex Remix"), saved, reopened with all 1,840 objects, play test runs, no page error.
- **Two players on one screen** ([picture](two-players.jpg)): both views draw, no error.
- These tries were made with the first form of the file; the lamps changed after them.
- **Tests:** 54 files, 1,603 tests, on d0e0db08f4, none failed: those a search found that name this map or read the maps' folder. The file as it is now, on 28db6d6aa9: the 14 closest, 317 tests, none failed. `pnpm content:check` was fine with the first form. The slot check finds nothing that would break.
- **Not tried:** a real graphics card, a phone, favourites and saved setups by hand.

## Beside today's Pump Tower

Drawn in software, so only the columns compare. The rooms differ, so the views do too: each map from three of its own start places, towards its middle. Both versions and Pump Tower stood open in one browser and took turns, eight rounds; the same file opened twice differed by at most 1 %.

| Low, one frame | First view | Second view | Third view |
|---|---|---|---|
| Pump Tower | 916 ms | 954 ms | 762 ms |
| The Annex, first form | 950 ms | 1,040 ms | 1,125 ms |
| **The Annex now** | **842 ms** | **854 ms** | **1,004 ms** |

In play on Low, two loads of each: one player 866 and 877 ms (Pump Tower), 810 and 1,055 ms (The Annex; too uneven to call); **two players 1,006 and 1,051 ms against 1,164 and 1,146 ms, so 12 % more** (27 % in the first form, one run). Loading took 26 to 31 s and 27 to 34 s.

**What made it dear: the lamps.** In the third view, with one thing switched off at a time, five rounds:

| Switched off | Pump Tower, 780 ms | The Annex, 1,134 ms |
|---|---|---|
| The map's lamps | 388 ms less | 645 ms less |
| All the level's surfaces | 405 ms less | 834 ms less |
| Plain finish instead of the materials | 82 ms less | 152 ms less |
| Shadows, fighters, props | nothing clear | nothing clear |

A lamp costs every pixel whose patch of screen it reaches, also through walls. The third view looks down the whole building. Thirteen wide lamps without a fixture (reach 16 to 28 m), which only fill the rooms with soft light, cost 21 to 32 % of a frame.

**The cure:** one such lamp over the shaft instead of four, one at half height instead of two, and a shorter reach for the fills in the hangars and the tunnel. 75 lamps instead of 79; nothing but lamps changed. That saves 11, 18 and 10 %. In thirteen views the picture's mean brightness stays close; the places round the shaft are a shade brighter. The third view is still 32 % dearer than Pump Tower's: it sees further.

On High, measured in the first form only: 1,058 / 1,181 / 1,290 ms against 1,112 / 1,090 / 916 ms, with 119 / 110 / 108 draws against 157 / 157 / 150.
