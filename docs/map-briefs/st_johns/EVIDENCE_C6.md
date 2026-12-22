# St. Jasper's: the proofs for steps 18 and 19 (walks and floors, C6)

2026-12-22, the campus session. The owner approved these two lists alone: 33 walk steps, 5 floor steps, noon stays. Everything
here was measured on the applied map (`197f8902f`, map file `bff8777e5963`; on main since 13:30 UTC, `104c7b02d`), against main
`9b636f39a` before it (map file `78ca6b16dd54`), with the game's own movement, physics and way-finding.

| Asked | Result |
|---|---|
| All 208 ways | **all arrive** (section 1) |
| Collision | six walks end to end, doorstep, both halls, 13 moved things, bullets: **nothing new stops a body** (section 2) |
| Pictures | three sheets, before and after, on High, with one view each on Low (section 3) |
| The solid-block warning | the same single warning: **3,093 solid blocks, 3,092 before**; 3,000 is recommended (section 4) |

## 1. The 208 ways

41 spawns times 2 flags and 3 hills is 205. **The three that make it 208** are ways through doors that no flag or hill leads
through:

| Way | Now |
|---|---:|
| the east lawn to the chapel's stair, by the door in the stone end | 15.1 m (15.1 m before) |
| Tamarack Street to Wexcombe's east stair | 98.7 m (98.8 m before) |
| the drill field to Lantern Hall | 45.6 m (45.6 m before) |

Flag to flag is counted apart: 257.7 m (257.7 m before), the same both ways.

The 205, in metres, on the applied map. A number in brackets is the change against main where it is 5 cm or more; all others
are the same.

| From | West flag | East flag | Hill (47, -13) | Hill (-128, 10) | Hill (-3, -49) |
|---|---:|---:|---:|---:|---:|
| `spawn_2895` (-175, 21) | 59 | 311 | 223 | 49 | 187 |
| `spawn_2896` (-176, -23) | 58 | 311 | 221 | 64 | 178 |
| `spawn_2897` (-132, 47) | 50 | 274 | 189 | 38 | 160 |
| `spawn_2898` (-138, -62) | 62 | 283 | 191 | 75 | 137 |
| `spawn_2899` (-156, -3) | 34 | 292 | 204 | 30 | 161 |
| `spawn_2900` (-141, -39) | 45 | 290 | 199 | 52 | 145 |
| `spawn_2901` (-140, 33) | 39 | 280 | 191 | 26 | 160 |
| `spawn_2902` (-118, -76) | 78 | 270 | 182 | 91 | 123 |
| `spawn_2903` (-95, -76) | 85 | 247 | 159 | 97 | 99 |
| `spawn_2904` (-143, 71) | 76 | 299 | 211 | 63 | 184 |
| `spawn_2905` (-109, -122) | 146 | 277 | 189 | 152 | 130 |
| `spawn_2906` (-54, 60) | 94 | 212 | 125 | 90 | 122 (-6.7) |
| `spawn_2907` (96, -20) | 221 | 40 | 57 | 227 | 106 |
| `spawn_2908` (121, -24) | 246 | 21 | 83 | 252 | 131 |
| `spawn_2909` (148, -25) | 274 | 23 | 111 | 279 | 158 |
| `spawn_2910` (182, -16) | 306 | 49 | 142 | 312 | 193 |
| `spawn_2911` (190, 1) | 315 | 57 | 150 | 320 | 202 |
| `spawn_2912` (193, 61) | 329 | 107 | 176 | 328 | 232 |
| `spawn_2913` (110, 52) | 247 | 80 | 99 | 246 | 155 |
| `spawn_2914` (172, 1) | 296 | 39 | 132 | 302 | 184 |
| `spawn_2915` (189, -71) | 325 | 84 | 165 | 330 | 218 |
| `spawn_2916` (130, -114) | 293 | 114 | 140 | 307 | 168 |
| `spawn_2917` (112, -22) | 238 | 26 | 73 | 243 | 122 |
| `spawn_2918` (192, -20) | 318 (+2.1) | 59 | 155 (+3.4) | 323 (+1.6) | 203 |
| `spawn_2919` (-8, 60) | 142 | 191 | 98 | 138 | 112 |
| `spawn_2920` (42, 51) | 176 | 116 | 72 | 176 | 113 |
| `spawn_2921` (53, 105) | 212 | 146 | 134 | 207 | 166 |
| `spawn_2922` (144, 102) | 297 | 138 | 163 | 292 | 219 |
| `spawn_2923` (141, 71) | 282 | 110 | 134 | 281 | 191 |
| `spawn_2924` (-43, 109) | 138 | 219 | 160 | 131 | 169 (+0.4) |
| `spawn_2925` (-38, -33) | 95 | 174 | 85 | 101 | 39 |
| `spawn_2926` (5, -79) | 159 | 164 | 77 | 170 | 33 |
| `spawn_2927` (-88, -134) | 151 | 276 | 188 | 163 | 129 |
| `spawn_2928` (74, -119) | 243 | 130 | 127 | 255 | 117 |
| `spawn_2929` (157, -144) | 329 | 154 | 191 | 341 | 203 |
| `spawn_2930` (-149, -141) | 148 | 320 | 232 | 155 | 173 |
| `spawn_2931` (-62, -140) | 155 | 256 | 169 | 167 | 125 |
| `spawn_2932` (20, -144) | 209 | 187 | 142 | 221 | 99 |
| `spawn_2933` (8, 40) | 141 | 148 | 65 | 140 | 89 |
| `spawn_2934` (194, -47) | 322 | 72 | 159 | 327 | 206 |
| `spawn_2935` (189, -0) | 313 | 55 | 148 | 319 | 200 |

## 2. Collision

Three bodies, as in the game: small (0.78), standard, large (1.18), each with its own size and speed.

### The six changed walks

Each body went along each walk on three lines (the middle, and 0.9 m to either side), both ways, walking and running: 36
runs a walk.

| Walk | Length | Arrive on main | Arrive now | Biggest step | In the air |
|---|---:|---:|---:|---:|---:|
| In front of Brennock and Harlan Pryce | 137 m | 0 of 36 | **36 of 36** | 2 cm | 0 s |
| The loop off it, by Harlan Pryce | 18 m | 36 of 36 | **36 of 36** | 1 cm | 0 s |
| The brick walk at Brennock | 100 m | 12 of 36 | **36 of 36** | 2 cm | 0 s |
| To the chapel porch, and round its pier into the chapel | 89 m | 24 of 36 | **36 of 36** | 9 cm | 0 s |
| Along Aldergrove's long side | 57 m | 36 of 36 | **36 of 36** | 2 cm | 0 s |
| The drill field's south walk | 37 m | 36 of 36 | **36 of 36** | 1 cm | 0 s |

- A walking body never drops below 93 % of its usual speed on five of them. On the chapel's it slows to 79 % for a moment, in
  the turns round the pier. A run ends when the sprint does, as everywhere.
- **The chapel walk's drawn line goes on under the porch,** through the pier at (-32.3, 57), into the nave. It did before; that part
  didn't change. A body goes round the pier, as bots do, and that way was walked here.

### The two halls and the doorstep

Every line was walked both ways by the three bodies, walking, running and crouched: 18 runs a line.

| Where | Lines | Arrive on main | Arrive now |
|---|---:|---:|---:|
| DeVarne's north stair, along the wall inside | 3 | 54 of 54 | 54 of 54 |
| Outside the same wall, and round the turret | 3 | 54 of 54 | 54 of 54 |
| The gym's front hall, along the wall inside, all three rooms | 3 | 51 of 54 | 51 of 54 |
| Outside the same wall | 4 | 72 of 72 | 72 of 72 |
| Through the gym's front door, straight and slantwise | 5 | 90 of 90 | 90 of 90 |
| Over the pool stair's doorstep, straight | 5 | 87 of 90 | 87 of 90 |
| The same, slantwise and up from the side | 2 | 36 of 36 | 36 of 36 |
| Along the wall, across the doorstep | 2 | 36 of 36 | 36 of 36 |
| **All** | 27 | 480 of 486 | **480 of 486** |

Six didn't arrive on main either: the same three at the washbasins, and three small crouched bodies at the doorstep's old edge. The six now:

- Three are the large body at the gym's washbasins, 14 cm before the line's end. The same on main.
- Two are the small body, crouched, at the south end of the doorstep, where the lawn lies 28 to 31 cm below it. Upright it gets up there;
  20 cm further north it gets up crouched too. The old edge was up to 52 cm high.
- One is the large body walking out, stopped dead on the step's edge. That is a rare spot in the game's movement, 1 mm wide,
  and the old edge had more of them: of 660 straight walks out at random starts it stopped the large body 11 times and the
  standard one 3 times on main, and now 2 times and none. Turning by one degree or a jump frees it at once.

**The ground, every 25 cm:**

| Place | Points | Lower now | At most | New steps over 30 cm |
|---|---:|---:|---:|---|
| DeVarne's north stair and the lawn outside | 3,465 | 424 | 24 cm | none |
| The gym's front hall and the lawn outside | 4,557 | 599 | 29 cm | none |
| The pool stair's door | 3,021 | 346 (or higher, on the doorstep) | 28 cm | the doorstep's south end, 31 to 39 cm; the edge it covers was 31 to 52 cm |

Before, grass stood above the gym's floor along the west wall and in the door, up to 14 cm at these points; now the floor is clear.
There is no gap: bodies stay on the ground on every line inside.

### The 13 moved things

Measured with the game's physics: the foot against the ground under it, and the solid shape against the edge of the nearest walk
or road. For things without a solid shape it is their middle.

| Thing | | Now at (x, z) | Foot in the ground | Solid | On main | Now |
|---|---|---|---:|---|---:|---:|
| `prop_2761` | maple | 190.4, -21.8 | 6 cm | trunk | **1.27 m in** | 1.53 m clear |
| `prop_2770` | oak | 194.4, -21.4 | 7 cm | trunk | **1.71 m in** | 0.90 m clear |
| `prop_2782` | light post | 183.0, -136.3 | 4 cm | box | **1.42 m in** | 0.17 m clear |
| `prop_2786` | light post | 186.3, -20.6 | 8 cm | box | **2.93 m in** | 0.65 m clear |
| `prop_3292` | laurel | -39.3, 9.4 | 5 cm | none | 0.07 m clear | 0.53 m clear |
| `prop_3294` | laurel | -46.6, 4.0 | 4 cm | none | **0.29 m in** | 0.26 m clear |
| `prop_3301` | shrub | -0.7, -62.8 | 12 cm | none | 0.95 m clear | 0.90 m clear |
| `prop_3302` | laurel | -4.7, -62.6 | 8 cm | none | 1.30 m clear | 1.10 m clear |
| `prop_3303` | laurel | 3.5, -62.8 | 11 cm | none | 0.94 m clear | 0.89 m clear |
| `prop_3310` | laurel | 188.6, -22.4 | 11 cm | none | **0.18 m in** | 2.61 m clear |
| `prop_3311` | laurel | 188.2, -20.6 | 16 cm | none | **1.11 m in** | 0.82 m clear |
| `prop_3333` | birch | 193.6, -107.8 | 4 cm | trunk | **3.35 m in** | 1.77 m clear |
| `prop_o2hccs92ju` | chain posts | 42.6, -4.4 | 6 cm | none | **0.44 m in** | 0.35 m clear |

Shrubs and chain posts have no solid shape anywhere in the game. None of them hangs in the air.

### Bullets at the doorstep

- **Drawn and solid are the same box,** to the millimetre: x 154.500 to 156.000, z 28.125 to 30.875, top at 0.000. Read from the drawn
  triangles in the running game and from the match's own geometry.
- **6,264 bullet lines** at its top, every 5 cm, from the lawn (standing and crouched), from beside it and from inside: 6,024 end on it
  exactly where it is drawn; the other 240, all from inside, end on the door's wall in front of it.
- **399 real rounds** from eight guns: 279 met the step first, on its drawn faces; the others spread past it to the wall, the floor and
  the lawn. Strong rounds then go through it into the ground, as the game has it for plaster.

### Vehicles at a round's start

In the first 30 seconds of nine rounds, 12 bots a side, 6 west and 9 east riders got further than 30 m on main, 5 and 9 now.
On main an oak, a maple, a light post and two laurels stood on the drive's east end; it is clear now.

## 3. The pictures

`pictures/step18-walks.jpg`, `pictures/step18-walks-fronts.jpg`, `pictures/step19-floors.jpg`: taken again on this build, before from main and
after from this map, both on main `9b636f39a`'s code, the same cameras, noon, High graphics with all its effects (the game's own camera).
The last row of each is on Low.

**One thing about these High pictures:** they were taken before the near and far versions of things followed the picture's own camera, so
some distant things show their far version. It changes nothing on the map and none of the measurements. The two or three pictures where it
shows are taken again once both lanes' next rounds are on main.

## 4. The solid-block warning

`pnpm validate-map` says the same as for main, one warning: 3,093 solid blocks where 3,000 are recommended (3,092 on main). The one more is the
doorstep. `draft-single-walls.json` brings it to 2,997; it goes with the rebuild.

## 5. Seen on the way, on main as well

None of these comes from the two lists, and none is mended here.

- **The paving at the chapel's porch** ends in a step of 35 cm down to the lawn at its south edge. All three bodies get up it. It can be levelled
  with a brush one day.
- **On High the gym's brick fronts are black,** the wall by the pool stair's door and the whole long walls to the north and south. **Cause found:**
  the drawing code turns these pieces' light side inwards (`cityVisuals.ts`, on every map that has them, since 2026-10-25). On High the
  ambient shading then makes them black, and on every level a front that faces the sun gets none. A cure tried at run time brings the
  brick back; it is with lane B's lead for the file's owner.
- **On High thin lines of sunlight crossed the shadows of Brennock, Harlan Pryce and Aldergrove. They are gone:** looked at from the same
  ten places on main `e6dba73ca`, whose fix (wip/fix-trim-sun-slit) takes them away at all three halls.
  `pictures/sun-lines.jpg`, one row a hall.
