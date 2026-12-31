# Wexcombe Hall: the porch's oak door and the paving in front of it (step 186)

The owner's two marked screenshots of 31 December (STJ-EXTERIOR and PATH-JUNCTIONS in GPT's list), made in MapMaker's
own steps. For lane A to lay on the shared save once.

- **Steps:** `steps-186-wexcombe-porch-and-paving.json`, `SEED=1186`. Made on 36424fc90f; also applies on 63aeb2e9c5
  (steps 181 to 185) without a refusal. No new set piece, path or map format.
- **The porch:** Small door beside set to None on this porch alone: door, hood, frame and step gone. The narrow slot
  beside it is closed from the paving to 5 m with the same stone, a coping and a small slate roof; the pale base and the
  band go round the corner. The glazed entrance and the brick-framed window are as they were.
- **The paving:** the whole wedge from the refectory's north arch to the cobbled walk and DeVarne's wall, in the porch's
  own setts, level with the porch and the clock tower's stair. The ground under the turned slab is lowered and bare, so
  no grass comes through; two points of the walk moved down 5 and 7 cm to stay below the slab's edge.

## Checked

| What | Result |
|---|---|
| Walking as a player, seven joins, both ways | 14 of 14 arrive, never off the ground; no step over 4 cm but the gate court's old 9 cm edge |
| Bot routes between arch, porch, hall, tower stair, walk, tail and corner | as before, both ways; half a metre longer from the hall to the corner where the door was |
| Dropped five times on the new small roof | stands, and can walk off: nobody is caught |
| On 63aeb2e9c5 | same ground heights, same 14 walks (before the last end piece was made 30 cm wider; the six walks over it were done again on 36424fc90f) |

Draws and middle frame times, this machine's software drawing, 960 × 540, each a page load of its own, one run each with
no control run, so a few per cent mean nothing:

| View | High draws | High ms | Low draws | Low ms |
|---|---|---|---|---|
| Porch | 501 → 497 | 1286 → 1340 | 127 → 125 | 373 → 387 |
| Corner | 486 → 485 | 1305 → 1332 | 108 → 102 | 390 → 401 |
| Wedge | 516 → 517 | 1409 → 1278 | 128 → 130 | 457 → 470 |
| Arch | 493 → 485 | 1333 → 1330 | 96 → 102 | 391 → 403 |
| From above | 479 → 470 | 1397 → 1362 | 110 → 110 | 405 → 413 |
| Tail | 542 → 539 | 1328 → 1372 | 152 → 158 | 449 → 477 |
| Walk | 525 → 556 | 1366 → 1353 | 150 → 160 | 435 → 452 |

The walk's extra draws (31 on High, 10 on Low) are not explained; eight blocks were added in all. Low came out 3 % slower over the
seven views, High 1 % faster. FPS on hardware is not measured.

The High pictures were taken before the end piece was widened: a thin triangle of grass still shows at the tail there. The Low
ones show the final steps.

## Still visible

- The refectory window behind the closed slot now looks into a shut, dark shaft.
- A thin dark joint where the turned slab meets the porch's floor (5 mm lower, so the two don't flicker), and the setts
  change direction there.
- A thin light line on the porch's side wall: the porch piece's own, there before too.
