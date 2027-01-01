# Match Setup with four things one press away (27 Dec 2026)

The owner's choice of 27 December from the mock-up in [`2026-12-24-match-setup-hybrid`](../2026-12-24-match-setup-hybrid/README.md), built: the player's lists and the search over the maps, the
modes the map plays under the mode's name, Even teams beside Your team, and what Start Match starts. Taken from the source of `wip/menu-setup-hybrid`. In every "side" picture the mock-up is on the
left, ours on the right; in every "overlay" the two lie on each other at half strength, so that whatever stands in one place only looks pale or doubled.

| Shown | Beside each other | Over each other |
|---|---|---|
| Desktop, 1600 × 900 | [side](desktop-side.jpg) | [overlay](desktop-overlay.jpg) |
| Its favourites | [side](favourites-side.jpg) | |
| Phone, 390 wide, the whole page | [side](phone-side.jpg) | [overlay](phone-overlay.jpg) |

Sizes and maps the mock-up doesn't show: [a tablet on its side and upright](tablets.jpg), [a phone on its side](phone-on-its-side.jpg), [a map with ten modes](ten-modes.jpg).

## What differs from the mock-up, and why

- **The order of the modes** is the same on every map, Change Mode's; the mock-up has the map's own. So the row, that page and Q / E agree.
- **A mode still to unlock** has a padlock for its sign, says how it opens when it is pressed, and changes nothing. The mock-up draws none.
- **To a finger** the lists and the search are 44 px high wherever the screen is a touch screen, on a tablet too.
- **A finger's tap on a mode** picks it and shows no card: what each mode is about stands under All modes. The mouse, the keyboard and a controller get the card.
- **The numbers on the lists** are what each would show now, after the filter and the search.
- **The filter's sign** stays unlit for Favourites and Recent, which stand in plain sight: it counts what only its window holds. The mock-up lights it.
- **Two pictures on the tiles are newer** than the mock-up's (St. Jasper's Military Academy, the training maps): the maps' own.
- The numbered dots are the mock-up's marks, not part of the page.

## Against the approved pictures of 23 December

The same measure as on [24 December](../match-setup-2026-12-24/README.md) (`tools/dev/menuCompare.mjs`; within 1.25 px for a label, 0.75 px for an edge). Those pictures are from before the
owner's choice, so what the four changes moved or added is counted as not in place: most of the first tab's right side, and on the phone everything below the maps. The three other tabs share the new
foot; Change Mode's page is untouched.

| Screen | Labels in place: 24 December | now | Edges in place: 24 December | now |
|---|---|---|---|---|
| Match Setup, desktop | 69 of 70 | 43 of 80 | 157 of 160 | 98 of 192 |
| Match Setup, phone | 58 of 63 | 16 of 75 | 133 of 139 | 48 of 180 |
| Bots & AI | 62 of 69 | 60 of 75 | 132 of 152 | 132 of 168 |
| Rules | 66 of 74 | 67 of 80 | 166 of 180 | 166 of 196 |
| Presets | 54 of 63 | 52 of 69 | 93 of 96 | 93 of 112 |
| Change Mode, desktop | 39 of 39 | 39 of 39 | 81 of 87 | 81 of 87 |
| Change Mode, phone | 33 of 33 | 33 of 33 | 72 of 72 | 72 of 72 |

## Presses to a running match

Start is counted. Each way begins on the page with Runway Nine and Team Deathmatch chosen. The two last columns were counted by a script that pressed the real buttons of both pages and looked at the end
whether the right match had started; the first is the mock-up's count of 24 December.

| | | Before the redesign | Until 27 December | Now |
|---|---|---|---|---|
| **Mouse** | another mode (Capture the Flag) | 2 | 4 | **2** |
|  | a favourite map | 3 | 5 | **3** |
|  | a map played lately | 3 | 5 | **3** |
|  | a saved setup | 3 | 3 | **3** |
| **Phone** | another mode (Capture the Flag) | 3 | 4 and a swipe | **2** |
|  | a favourite map | 3 | 5 | **3** |
|  | a map played lately | 3 | 5 | **3** |
|  | a saved setup | 4 | 3 and a swipe | **3 and a swipe** |
| **Controller** | another mode (Capture the Flag) | 6 | 7 | **7** |
|  | a favourite map | 9 | 13 | **3** |
|  | a map played lately | 12 | 16 | **5** |
|  | a saved setup | 6 | 6 | **6** |

## Still open

Real phones, a real controller, Safari, Firefox and a screen reader: none is at hand here.
