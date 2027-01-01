# Ravenmere: the estate round the Gothic Manor, form only

1 January 2027. A private preview for the lead to look at. Nothing in `maps/`, no code, no new piece, format 83.

| | |
|---|---|
| Map | `ravenmere.json`, "Ravenmere (private preview)", id `map_7hgl8pvz44` |
| Starts from | step 9 (`../steps.json`, `map_6sugvwe3e9`), on main 3dba521a9a; the gallery's sconce and two corner posts are in |
| Made by | `PLAY=setup.json node --experimental-transform-types make.ts steps.json out.json` in this folder: 2,184 of 2,184 MapMaker steps, it opens with no error; built twice, the same but for the export stamps |
| Name | "Ravenmere" is my proposal; no map or page used it |

## Look at
- `plan.png`: the plan at scale, with the three ways in.
- `before-after.jpg`: step 6, step 9 and the estate from the same four spots (High).
- `front-big.jpg`: the two front views, larger.
- `walk-high.jpg`, `walk-low.jpg`: the rest of the grounds.

Step 6's spots lie on open lawn: it had no gate. All pictures and times are from a software renderer.

## What is there
- **Front.** The centre gable stands 5.8 m before the wings, with the three tall windows and a deep porch behind a round stone arch. Oak leaves stand open at either side, a lantern on each pier, and six steps that widen from 9 m to 15.6 m. The turret stands out before the left wing. Wings, dormers and chimneys are step 9's.
- **Gate.** 37 m south of the top step: two stone piers, two open iron leaves, railings. The front door is seen between them. Before it lies a walled court with two sheds.
- **Middle.** The drive bends round a low fountain that stands left of the line from gate to door.
- **Left.** Family graveyard: broken wall, rows of stones, eight leaning ones, a high cross, bare trees. No names on any stone.
- **Right.** A marsh 0.55 m deep with reeds, crossed by a dry footbridge in two lengths. The water does no harm; it only slows whoever wades.
- **Round it.** Hedges part the three strips, with one gap each; a park wall closes the whole.
- The house inside is step 9's, unchanged.

## Ways on foot (the game's own route finder, every place reached)
| From the court | Length |
|---|---|
| Up the drive to the hall | 65 m |
| West wicket, graveyard side, west door | 16 + 66 = 82 m |
| East wicket, marsh side, garden room | 18 + 60 = 78 m |

On the right the shortest way runs on dry grass **beside** the marsh, not over the bridge. To the two side doors, the drive and then through the hall is about as short as the side way.

## Cost, step 9 against the estate, same eye and same direction
Draws (middle of 15 frames, lowest of three readings):

| View | High | Medium | Low |
|---|---|---|---|
| Before the new gate | 104 → 119 (**+14 %**) | 101 → 109 (+8 %) | 74 → 77 (+4 %) |
| At the old gate | 120 → 128 (+7 %) | 100 → 101 (+1 %) | 74 → 73 (−1 %) |
| Drive | 121 → 131 (+8 %) | 102 → 107 (+5 %) | 74 → 74 (0 %) |
| Left flank | 116 → 133 (**+15 %**) | 110 → 115 (+5 %) | 74 → 77 (+4 %) |
| Right flank | 101 → 117 (**+16 %**) | 105 → 119 (**+13 %**) | 73 → 77 (+5 %) |
| Shadow casters | 292–300 → 318–326 (+9 %) | 220 → 246 (**+12 %**) | none |

**Not yet inside the 10 % everywhere.** In step 9 the three views over the limit look across an empty field. High counts more draws than the added meshes explain (5 to 8 a view); I take the rest to be the pass High draws for the water's depth, and have not proved it.

Already cut on the way: a mirror on the water (about 30 draws on High; the river tool's water has none), leafy hedge models (now plain blocks in the moss surface, about 95,000 triangles less), the angel, the tall stone, the gate model, the hedge arch, the grave mounds and the lake's own eelgrass. The first draft stood at +14 to +41 % draws on High.

## Missing pieces
1. **A willow.** Nothing in the palette hangs like one; olive trees stand in. As a piece of our own kit it would join the merged meshes: about 2 draws and 4 casters less than the olives.
2. Reeds work (`env.grass.tall`, dry). A kit clump would save one draw; I would not build it for that alone.

Gravestones, fountain, iron gate, bridge and oak door: all made from what exists. The gate leaves are the iron fence at 1.75 times its size.

## Faults I see
- The steps' cheek walls and the porch floor are plain, orange slabs under the lamp.
- The hedges are plain boxes near by.
- From before the gate the piers hide the turret and part of the wings.
- The marsh is near black-green on Low and grey-blue on High.
- The strips behind and beside the house are bare lawn.
- The west side keeps step 9's red timber band and its two bright white windows.
- The leaning stones are smooth slabs beside the finer carved ones.

## Not done
Starts are only placed so that the map runs: no check of lines of sight, no bots, no frame times with a control, no two-player run, no flicker check, no export from MapMaker's own window. That is the next step, after the lead has looked.
