# The campus on a phone, in counts

27 December 2026, 00:26 UTC, St. Jasper's helper session (lane A). **These are counts from this machine's software browser, not frame times and not a phone.** They say how much a phone has to draw, fetch and keep, not how fast it does it.

**In short: the whole expansion costs a phone next to nothing.** With rooms and gate, draws, triangles, textures and the download are within 1 % of the campus before it, and in between never more than 4 % over. What weighs on a phone is the same in all three states, and it isn't the map: the other players' characters and guns.

A phone's page: 844 × 390 at 3 pixels a point, touch layout, Low with the render scale "Performance" (what a phone's first launch picks), so 633 × 292 pixels drawn. 64 players: 63 others stand alive on the same 63 places in every state (all 41 starts, the flags, the hills, the first pickups). One client (rooms and gate) with each map in it, so only the map differs.

| | Before the expansion (f7a446bc8) | With the halls, gym, grounds, chapel, move (164d998c4) | With rooms and gate (3f24ee36b) |
|---|---|---|---|
| Draws, mean of the 41 starts | 230 | 238 | 231 |
| Draws, the start with the most | 315 (`spawn_2935`) | 322 (`spawn_2911`) | 312 (`spawn_2911`) |
| Triangles, mean of the 41 starts | 1.20 M | 1.24 M | 1.21 M |
| Triangles, the start with the most | 1.65 M | 1.69 M | 1.66 M |
| Materials in the scene | 876 | 884 | 884 |
| Textures on the card | 464 MB | 467 MB | 465 MB |
| Fetched until the match stands | 661 files, 202.9 MB | 680 files, 204.2 MB | 683 files, 204.4 MB |

| Draws / triangles / materials in view | Before | Before the rooms | With rooms and gate |
|---|---|---|---|
| `spawn_2911` | 312 / 1.60 M / 156 | 320 / 1.64 M / 155 | 310 / 1.60 M / 144 |
| `spawn_2899`, toward the gate | 303 / 1.48 M / 162 | 306 / 1.51 M / 160 | 293 / 1.46 M / 146 |
| The field's middle | 290 / 1.47 M / 159 | 299 / 1.50 M / 157 | 289 / 1.46 M / 146 |
| The court before DeVarne | 165 / 1.19 M / 82 | 174 / 1.24 M / 89 | 173 / 1.24 M / 87 |
| Harlan Pryce, the entrance hall | 112 / 0.86 M / 56 | 122 / 0.89 M / 60 | 122 / 0.89 M / 60 |
| The gym's hall | 131 / 0.52 M / 74 | 130 / 0.54 M / 72 | 127 / 0.52 M / 69 |

The start that changed most against before: `spawn_2926`, 209 to 220 draws; `spawn_2899` fell most, 305 to 295.

## What the megabytes are

| Fetched | Before | With rooms and gate |
|---|---|---|
| Characters (64 different ones) | 141.7 MB | 141.7 MB |
| Guns | 26.6 MB | 26.6 MB |
| Vehicles and pickups | 9.6 MB | 9.6 MB |
| **The map's own:** kit pieces, props, plants, surfaces | 19.3 MB | 20.8 MB |
| Code and the rest | 5.7 MB | 5.7 MB |

| On the card | With rooms and gate |
|---|---|
| Guns | 145 MB |
| Characters | 102 MB (102 to 119 from run to run) |
| Made in code: mostly the pictures of walls and ground, in one stack | 98.5 MB |
| Vehicles and pickups | 49 MB |
| Everything else | 70 MB |

- **The one thing that grew:** the stack of wall and ground pictures, from 24 to 26 surfaces, 5.5 MB. The drill course and the tower brought steel grating, cedar and crate wood.
- **On all three states the game goes past its own budget for an iPhone** (450 MB) and loads later textures at 512 pixels, as it is made to. It did so before the expansion, too.
- **No piece of the campus stands out,** so there is none to simplify. If a phone needs relief, it lies in the guns' textures and in 64 different characters at once, on every map.

## How it was counted

`docs/map-briefs/st_johns/scripts/phone-probe.mjs`, after lane B's `tools/perf/ipad-probe.mjs` (same way of counting textures, at their own bytes a texel). The page is served as the hub serves it, nothing cached, and every answer's bytes are counted where they are sent. Then the others are put on their places without a mind of their own, and each view is read over six frames; the middle one counts. The first-person gun and the menus over the picture are left out. The six views were looked at on the last state: right.

**Read from one run a state.** Draws and triangles are the same in every frame; the characters' textures vary, because the cut to 512 pixels comes sooner or later.

## Not tried

A real phone, Safari, frame times, heat, the render scales other than Performance (they change the pixels, not these counts), Low on a tablet, a crowd in one place, a slow line.
