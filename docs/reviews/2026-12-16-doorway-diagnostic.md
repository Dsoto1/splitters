# Doorway diagnostic: where a path meets a building's sill

Feasibility review item 4 (`docs/reviews/2026-12-15-gpt-design-feasibility.md`, section 2; GPT's WORLD-COHESION
"A section through the doorway"). Measured 2026-12-16 by the "Splitters FABLE 5.2" session. No code shipped by this
item; it feeds item 5 (the sill check, `map/doorSills.ts`) and item 6 (path shoulders and doorway clipping).

## Method

- The ribbons are the game's own: `buildPathMeshes` (client `pathMeshes.ts`) under Babylon's NullEngine, on the ground
  as played, built in the game's order: the structure pad first (`withStructureGround`), then the paths laid
  (`withPathsLaid`). The pad followed `structurePad`'s rule: flat at the datum less 5 cm (no plinth), banked back
  into the ground over at least 6 m.
- A building 16 × 16 m with a 2 m doorway on its south face; the sill (floor datum) at 0. Path points take the
  ground's height where they are clicked, as MapMaker sets them.
- Read: the ribbon's top within the door's width, from the face to 1 m out. Also the laid ground at 0.5 m out.
- Variants: flat ground at the pad's height; ground as made above or below the pad; a 5% rise or fall away from the
  door; a 2% cross-slope; the 2 m terrain grid against a 1 m one; a lone walk, a crossing 3 m and 25 m out in both
  list orders, planks, an asphalt road 6 m wide, a tight bend at the door, a T-junction.

## Numbers (cm, relative to the sill)

| Case | Laid ground at the door | Ribbon top at the sill |
|---|---|---|
| Flat −5, 2 m grid, lone walk | −5 | −1 |
| Flat −5, walk listed after a crossing 3 m out | −5 | −1 |
| Flat −5, crossing listed after the walk, 3 m out | −5 | +2 |
| Flat −5, walk listed after a crossing 25 m out | −5 | −1 |
| Flat −5, crossing 25 m out listed after the walk | −5 | +2 |
| Flat −5, plank walk | −5 | +7 |
| Flat −5, asphalt road 6 m wide to the door | −5 | −1 |
| Flat −5, tight bend at the door | −5 | −1 |
| Flat −5, T-junction (walk ends on a gravel road 3 m out) | −5 | +2 |
| Ground as made at 0 (pad −5), lone walk | −2.7 | +1 |
| Ground at +30 (pad −5), lone walk | +13 | +16 |
| Ground at −30 (pad −5), lone walk | −17.8 | −10.5 |
| 5% rise away from the door, 2 m grid | +10.5 | +13 |
| 5% rise, a crossing 25 m out (1 m out from the face: +16) | +10.5 | +13 |
| 5% fall away from the door, 2 m grid | −15.3 | −8.5 |
| 2% cross-slope, 2 m grid | −2.7 | +1 |
| 5% rise, 1 m grid | +10.5 | +13 |
| 5% fall, 1 m grid | −15 | −10 |
| 2% cross-slope, 1 m grid | −2 | +2 |

## What the numbers say

1. **GPT's section is exact on flat ground at the pad's height:** a lone walk −1 cm, an overlap +2, planks +7. The
   terrain grid makes no difference that matters (1 m against 2 m: within 1.5 cm). A tight bend stays at −1, though
   its outer edge reaches about 0.5 m inside the face. Asphalt's paint lines lie outside a 2 m door's width.
2. **The overlap lift follows the list order, not the distance.** Only the path listed later (within a tier) rises:
   with a crossing listed after the walk, the walk stays at −1; with the crossing listed first, the whole walk is +3 cm
   higher, at the door too, even when the crossing is 25 m away (`pathDrawLevels`). GPT's "move the distant crossing"
   effect is real, and 3 cm.
3. **The larger cause is the ground, not the lift.** Laying a path sets the ground under it to the path's own height,
   an average of the ground along 24 m of it (`pathTargets`: ±6 samples, 2 m apart), and the paths are laid after the
   pad. At a door the path's average wins over the pad: up a 5% slope the ribbon meets the sill at +13 cm, with ground
   30 cm over the pad +16 cm; down a slope or with ground below the pad, −8 to −18 cm. The 4 cm and 12 cm lifts and
   the 3 cm overlap step are small beside it.
4. **Setting a path's end point's height does nothing here:** `pathTargets` reads the ground along the path; a point's
   own height is only the fallback off the terrain.

## For item 5 (the sill check)

- Measure the laid ground (the pads, then the paths) outside each ground-storey door against the way in (the sill, or
  the foot of a plinth's porch steps). The path's lift is left out of the test and shown for information: planks
  (+7 cm) and overlaps (+2 cm) on flat ground are fine.
- Thresholds (agreed with lane B's lead, 2026-12-16): flagged when the ground stands more than 0.05 m over the way
  in, or lies more than a step (`PLAYER.maxStepHeight`, 0.3 m) under it. The two sides differ on purpose: a Fit pad
  itself sits 5 cm under the sill, so 0.05 m under would sit on the normal case, and a lip down onto the ground up to
  a step reads as a building's base (Whiteout Station's 15 cm lips, in pictures).
- The fixes: Fit ground (one undo step), or steps. No automatic terrain edits.
- Shipped maps (2026-12-16), checked in pictures:
  - Iron Coast: a casemate's doors over a bank (1.46 m and 0.61 m drops); the Cliff Casemate's and a cliff stair's doors under 1 m of earth.
  - The Spillway: the Power Core Hall's door 75 cm over the road.
  - Whiteout Station's five doors 15 cm over the snow read as meant: the buildings' concrete base shows as a lip.

## For item 6 (shoulders and doorway clipping)

- **Easing a path into the pad at a doorway** (a path ending at a door takes the pad's height over its last metres,
  in `layPathsIntoTerrain`) fixes the cause in point 3. It changes how existing maps look (not their data), so it
  belongs with item 6, with before and after pictures.
- **Clipping breaks today's partial redraw.** Now any change to the path list redraws every path, and a path's lift
  depends only on the paths (`pathDrawLevels`), never on the ground. MapMaker's partial redraw (only the paths the
  ground changed under) therefore can't miss a neighbour whose lift changed. Clipping ribbons at doorways makes a
  ribbon depend on buildings: moving or turning a building must then redraw the paths its footprint touches, and that
  redraw must equal a full rebuild (`client/test/pathsRedraw.test.ts`).
- List-order lift (point 2) is a candidate for item 6 too: lifting by overlap where the paths overlap, not along the
  whole path, would keep a walk's far end at its own height.
