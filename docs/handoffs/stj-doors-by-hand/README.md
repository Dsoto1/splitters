# St. Jasper's: doors by hand and the new grounds, tried in a real page

Save: `wip/stj-grounds-20261230` 9649b2ae94. Beside it: the approved campus, f0cd4163d2. Read and measured only, nothing mended.
Software drawing in a headless browser, Team Deathmatch, Low unless it says otherwise. No page errors in any load.

**No door shuts anybody in, and one can leave every place on the new grounds.** Nothing here speaks against the save. Seven findings, worst first; none comes from the save's own map steps, but 1 and 2 are met more often now that doors are shut by hand.

## Findings

### 1. On a touch screen the prompt names a key

![Phone view: "F Open" beside a button called USE](3-touch.jpg)

The prompt says "F Open"; the button to tap is called USE. The button works: open, close and open again, from both sides.
Cause: `hintKey` (`packages/client/src/game/keyBindings.ts:380`) knows only controller and keyboard. `ownKey` just below it does ask for a touch screen, but its list (`TOUCH_HINTS`) has no Use. On every map; older than the save.

### 2. A door that is held open says "Open"

![Lower right: somebody in the doorway](2-body.jpg)

Close a door while somebody stands in or near the doorway and it stays open, as it should. But the prompt changes to "Open" at once, and the next press takes the order to close back, so it looks as if the key did nothing. The door shuts by itself once the way is free.
"Near" is wide: at the dormitory door it still waits with the closer 0.85 m from the door's middle line and shuts at 1.05 m; the same at all 31 doors, to about 10 cm. The door code is the same at both commits.

### 3. Four open leaves end in something

![Four leaves](1-leaves.jpg)

| | Door (x, y, z) | What the open leaf meets |
|---|---|---|
| a | Lantern Hall, side door (9.84, 0, 44.25) | goes into the side wall; plank and handle fill the window opening there |
| b | Hall with the piano (-91.75, -0.65, -126.09) | most of the leaf is sunk in the wall |
| c | Red chapel, rear door (112, 2.4, -67.75) | cuts the end of a pew |
| d | Basement, double door (6.16, -4, 56) | one leaf stands in a bookcase |

To the eye only: one walks through all four. The same doors, walls and furniture stand on the approved campus, piece for piece.

### 4. A tight corner behind the sink in the gym's washroom

![The sink, and the gap between it, the wall and the tower](6-sink-corner.jpg)

At (112.85, 0, 4.8), between sink, wall and round tower, there is just room for one player. One cannot walk in or out. In by the sink's top only (four tries from the floor stopped short); out by a jump over the sink: 2 of 9 tries worked, both turning towards the room in the jump. A bot or a new player could stay there a while. Every piece within 3 m is the same on the approved campus. The sink moved some 40 cm towards the tower should close it (not tried).

### 5. A leaf shuts through a body on the floor

![A body on the sill, before and after](2-body.jpg)

Only the living hold a door open. The body shows on both sides of the shut leaf until it goes. The door code is the same at both commits.

### 6. A leaf half-way passes through somebody beside the doorway

Stand 1.15 m from the door's middle line, on the side it swings to: the closing leaf goes through the player without pushing. Nobody is caught or moved. That is how doors are built (a moving leaf stops shots, never a body).

### 7. The minimap shows no building at the red chapel

Plain green, also when standing inside (picture 3c). Not looked into: I do not know since when.

## What was tried

**1. By hand, from both sides** (F, ten doors: officer's door, dormitory door, red chapel front and rear, Aldergrove's round tower, gym, freezer, Lantern Hall's side door and basement, the hall with the piano). The prompt was right each time but for finding 2; open in 0.4 to 0.8 s; through; shut from the other side; open again. The officer's door swings into the flat, against its wall. The double doors of the chapel's front and the gym open away from whoever presses, from both sides.
All 31 doors the same way in a match without a page: each found at 1.6 m, opened, walked, shut, held a body when shut, opened again.

| | Prompt | Works |
|---|---|---|
| Keyboard | F | yes |
| Rebound to G (stored setting, page loaded anew) | G | G yes, F no longer |
| Controller (as the second player) | RB | yes |
| Touch | F (finding 1) | USE, yes |

Not tried: the controller as the only player, and rebinding through the options page.

**2. In the way.** Player and bot in the doorway: it stays open, and shuts when they leave. Body: finding 5. Without a page about 200 places at each single door and 400 at each double one, opening and closing: nobody caught.

**3. Shots.** Seven doors, shut, half-way and open, 247 to 1,868 straight lines each, what stops a round against what is drawn. They agree to 6 cm shut and open, 13 cm half-way at the edges; the few lines that disagree lie along an edge of a leaf (at the round tower's arch, up to 10 of 786 stop just outside the curve). A rifle round goes through a wooden leaf and on, in every position, and is slowed there; so a shut door hides but does not protect.

**4. Two players on one machine.**

![Two players](4-two-players.jpg)

Each has a prompt with their own key. One opens while the other shuts another door: both right. At the same door the second press wins; both pressing in the same instant leaves it as it was.

**5. The grounds.**

![Eight places](5-grounds.jpg)

Round seating, both start seats, the eagle's pad, the Lantern Hall's landing, Harlan Pryce's piers and the gym's tower end. A player was set down on every place on a 0.3 to 0.5 m grid (5,942 places, each floor) and walked off each. Then the same areas as a walk from place to place, 45 cm apart: from every place on the ground the open is reached, but for the corner in finding 4, which takes a jump (the gym indoors only near the tower, z 3 to 15). Otherwise a jump is needed only for seat edges, walls, rails and the like. The gym's mezzanine and roof: no head through it, the tower stops a player from every side, there and on the ground. The tower's own top was not judged; nobody gets there on foot.

**6. Cost.** 1600 x 900, one load for each cell, level read back, two rounds in the same load (A/A). Draws are the least of six frames, first round; in brackets thousands of triangles.

| View | High, save | High, approved | Medium, save | Medium, approved | Low, save | Low, approved |
|---|---|---|---|---|---|---|
| Central green | 217 (1,696) | 208 (1,774) | 183 (1,272) | 177 (1,315) | 177 (1,023) | 172 (1,052) |
| Parade field | 185 (1,123) | 175 (1,176) | 194 (940) | 179 (978) | 157 (745) | 154 (765) |
| Fountain | 177 (1,155) | 168 (1,204) | 161 (990) | 150 (1,026) | 159 (789) | 154 (807) |
| Gym from the lawn | 235 (2,045) | 227 (2,103) | 166 (998) | 158 (1,023) | 161 (720) | 155 (741) |

2 to 8 % more draws, fewer triangles in every view. Highest single frame on High: 241 of 650.

Frame time in software, ms, both rounds:

| View | High, save | High, approved | Medium, save | Medium, approved | Low, save | Low, approved |
|---|---|---|---|---|---|---|
| Central green | 2,996 / 2,954 | 3,218 / 3,544 | 2,865 / 2,908 | 2,923 / 3,001 | 2,250 / 2,613 | 2,237 / 2,289 |
| Parade field | 1,937 / 2,042 | 2,011 / 2,160 | 1,668 / 1,702 | 1,954 / 1,949 | 1,204 / 1,224 | 1,227 / 1,215 |
| Fountain | 2,354 / 2,381 | 2,445 / 2,657 | 2,063 / 2,067 | 2,171 / 2,210 | 1,513 / 1,550 | 1,544 / 1,604 |
| Gym from the lawn | 2,549 / 2,567 | 2,676 / 3,455 | 1,954 / 1,939 | 1,947 / 1,978 | 1,430 / 1,398 | 1,542 / 1,350 |

Two rounds of the same page differ by up to 29 %, so these say only: no sign that the save is slower. They are no measure of a real graphics card.
