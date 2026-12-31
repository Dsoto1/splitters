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
- **Tests:** 54 files, 1,603 tests, on d0e0db08f4, none failed: those a search found that name this map or read the maps' folder. On 28db6d6aa9 again the 14 closest, 317 tests, none failed. `pnpm content:check` is fine on d0e0db08f4. The slot check finds nothing that would break.
- **Not tried:** a real graphics card, a phone, favourites and saved setups by hand.

## Beside today's Pump Tower

Drawn in software, so only the two columns compare. The rooms differ, so the views do too: each map from three of its own start places, towards its middle; twelve frames a value.

| | Pump Tower | The Annex |
|---|---|---|
| Low, frame | 904 / 888 / 738 ms | 904 / 977 / 1,067 ms |
| Low, draws | 69 / 69 / 71 | 78 / 68 / 70 |
| Low, triangles | 166k / 166k / 154k | 211k / 181k / 193k |
| High, frame | 1,112 / 1,090 / 916 ms | 1,058 / 1,181 / 1,290 ms |
| High, draws | 157 / 157 / 150 | 119 / 110 / 108 |
| High, triangles | 446k / 446k / 406k | 281k / 264k / 249k |
| In play on Low, one player: frame, load (one run) | 881 ms, 25 s | 931 ms, 29 s |
| In play on Low, two players: frame, load (one run) | 1,031 ms, 31 s | 1,311 ms, 27 s |

**So The Annex is the heavier map to fill the screen with,** by up to 45 % in the third view and 27 % with two players, though it needs fewer draws and triangles on High. Why is not measured. Software drawing makes every pixel dear, a graphics card may not. Load times differ no more than single runs do.
