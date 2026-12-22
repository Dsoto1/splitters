# FOREST-SHADOWS, first form: a negative result (perf session, 2026-12-22)

**Closed in this form (lead, 11:34 UTC): split screen gets much heavier.** `wip/fix-forest-shadows` 78fcc6c99 and its test stay
as evidence; nothing of it goes into a check. **Software rendering: triangle counts, no times.** Tool: `shadow-names2.mjs.txt`
(10 s standing, 30 s walking and turning, day cycle on, one bot).

## What was tried
The forest border cast through the static shadow sets the map's own trees use (`environmentVisuals.ts` `shadowSets`), so the
still-shadow cache could keep it. The unit test failed on main and passes on the branch: the sets don't change as the camera
walks, and the cache takes them.

## Market Town, High, two players (million shadow triangles a frame; the switch off and on in one build)
| | Before | After |
|---|---|---|
| First player, average | 1.42 | 0.55 |
| First player, heaviest frame | 1.60 | **3.97** |
| Second player, average | 1.91 | **13.97** |
| Both, typical frame | 3.32 | 14.47 |
| Both, heaviest frame | 3.53 | 18.00 |
| Second player's forest alone, walking | 0.98 (197 draws) | 13.12 (858 draws) |

The sets add 260 meshes and 17.4 MB of buffers for 1,898 trees and bushes. Not measured: one player after the change, Medium,
build time, other maps, pictures.

## Why
- **The second seat has no cache.** It draws every still caster in full every frame. Today's batches carry each tree at the
  detail its distance calls for; the static sets hold every tree at full detail in the near cascades.
- **The first seat's worst frame is a redraw**: when its cascades draw their still casters again, the whole forest comes at
  full detail.

A cache for the second seat would take the first cost away, not the second.

## Next (lead, one at a time, numbers first)
1. Border trees past some distance from the bounds cast from their lightest detail; those whose shadow can't reach ground a
   player can stand on needn't cast. Nothing is kept between frames.
2. Pickups: only the near copies cast.
