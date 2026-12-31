# LAMP-SOFT-LIMIT: walls near lamps keep the lamp's colour (31 December 2026, trial, not joined)

From lane A's CORRIDOR-BAY-LIGHT (docs/verify/2026-12-29-corridor-light on `wip/fixes-20261226-editor2`): close to a lamp the
summed light is cut at 1, each colour by itself, so a wall turns flat white with a hard edge to the next bay.
`wip/lamp-soft-limit`; code: `softLight` in `packages/client/src/levelMerge.ts`; how it works: docs/LOOK.md, "Lamps near a wall";
off with `?perfoff=softlamps`. Pictures: `sheet.jpg`. It changes walls near lamps on every map: the owner looks first.

Software browser, 1200 x 675, today and trial in one page. Two dark fighters stand 5 m ahead. "Colour" is the mean gap between
a pixel's strongest and weakest colour; "contrast" the gap in brightness between the fighters and what is behind them.

| Map and place | | brightness | colour | contrast (ratio) |
|---|---|---|---|---|
| St. Jasper's, third floor | High | 163.4 to 150.5 | 9.4 to 27.1 | 69.0 to 67.4 (1.63 to 1.64) |
| | Low | 164.6 to 153.9 | 7.9 to 24.5 | 129.2 to 124.0 (3.61 to 3.52) |
| St. Jasper's, common room | High | 149.7 to 141.4 | 16.2 to 25.2 | 80.5 to 80.2 (1.75 to 1.78) |
| | Low | 152.2 to 144.0 | 12.0 to 23.2 | 132.1 to 127.1 (3.93 to 3.83) |
| St. Jasper's, court by day | High | 58.9 to 58.8 | 23.5 to 23.6 | 20.0 to 20.1 (1.28, same) |
| Riot Junction, upper flat | High | 42.6 to 42.4 | 16.8 to 16.7 | 19.2 to 18.8 (1.74 to 1.73) |
| | Low | 53.1 to 52.2 | 19.1 to 18.9 | 23.4 to 21.0 (1.80 to 1.72) |
| Riot Junction, shop | High | 42.4 to 40.4 | 19.9 to 20.6 | **11.6 to 7.3 (1.17 to 1.11)** |
| | Low | 68.3 to 62.3 | 27.2 to 31.2 | 19.9 to 15.9 (1.28 to 1.22) |
| Norman Shores, office | High | 107.8 to 103.5 | 33.4 to 34.8 | 23.3 to 19.3 (1.65 to 1.54) |
| | Low | 116.5 to 110.3 | 34.1 to 40.9 | 21.5 to 18.0 (1.52 to 1.43) |
| Norman Shores, room | High | 96.8 to 92.2 | 38.3 to 41.7 | 13.6, same (1.36) |
| | Low | 98.3 to 92.2 | 36.9 to 42.6 | 17.6, same (1.41 to 1.40) |
| Hollowmere Manor, cellar and hall | High | 16.0, 58.5 to 57.9 | same within 0.3 | same within 0.1 |
| | Low | 22.1 to 22.0, 59.2 to 58.3 | same within 0.3 | same |
| Bunker Cross, bunks | High | 104.6 to 102.1 | 27.2 to 28.0 | 54.6 to 53.3 (1.71 to 1.72) |
| | Low | 123.7 to 114.7 | 15.7 to 30.0 | 83.8 to 74.1 (2.60 to 2.44) |
| Bunker Cross, upper | High | 122.7 to 113.4 | 27.3 to 37.8 | 46.1 to 45.0 (1.56 to 1.55) |
| | Low | 131.3 to 120.1 | 19.3 to 35.4 | 56.7 to 50.9 (1.61 to 1.55) |

- **What one sees:** the bays look alike, walls take the lamp's warm colour, the green rim round Riot Junction's lamps is gone.
- **Rooms get up to 9 % darker,** near lamps only. By day in the court nothing changes to the eye.
- **Fighters stand out a little less** where a lit wall is behind a dark one: 1 to 17 % less in most rooms. The worst is a small, distant
  pair in Riot Junction's shop, 37 % of a contrast that was low already. **For the owner to weigh.** Only these two characters were tried.
- **What is not cured:** the grain. Right beside a strong lamp the wall is still smoother than farther off. A version that keeps the
  grain there was tried too; it makes the plaster look coarse at arm's length, and near lamps it gets darker still.

## First try, left

Only the lamps' share was limited, with the room daylight leaves. On High that looked right; on Low, where the sun comes
through walls, St. Jasper's corridor got a hard-edged beige patch on its ceiling and blotches on a wall. Hence day and lamps together. A faint edge
still shows on that ceiling on Low (the sheet, second and third row), where today it is hidden in the white.

## Cost

Shaders: 219 programs at the start either way, 7 lines more of about 1,100. Draws: the code adds none (227 and 227; 298 and 297).
A picture's time, 12 rounds in turns: corridor 1,819 and 1,840 ms today, 1,830 with it; outdoors 1,599 and 1,471 today (a noisy run),
1,456 with it. No difference to be told from today against today. Software: nothing sure about a real card.

## Not done

- Medium was not drawn (the same shader as High and Low). A phone on Low draws no lamps, so nothing changes there; no phone was tried.
- Props have materials of their own and are still cut at 1; so is the level in MapMaker, which draws it unmerged.
- It touches the same lines of `LevelArrayPlugin` as `wip/seam-relief`: whoever joins both keeps both.
