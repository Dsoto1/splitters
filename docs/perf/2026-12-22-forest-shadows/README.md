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

## Second form: every border tree casts from its lightest shape (`wip/fix-forest-light` a179b5c2b): stopped too
One static set, the lightest level that casts, in every cascade. The lead's rule was to stop if the second player came out
above today; it does, by 6 %.

| Market Town, thousand shadow triangles a frame | Before: average | After: average | Before: heaviest | After: heaviest |
|---|---|---|---|---|
| High, two players: first | 1,418 | 504 | 1,599 | 959 |
| High, two players: **second** | 1,911 | **2,029** | 1,953 | 2,088 |
| High, one player | 1,379 | 468 | 1,531 | 867 |
| Medium, two players (one shared map) | 397 | 208 | 505 | **661** |
| Medium, one player | 361 | 172 | 465 | **570** |

High, two players, both maps: typical frame 3,321 → 2,525, heaviest 3,534 → 3,047. The second player's forest alone, walking:
1,047 → 1,177 thousand triangles and 275 → 762 draws (these count the map's own few static trees too). The sets: 228 meshes,
2.8 MB. Medium's heaviest frame rises because its one map redraws the whole forest at once.

Not measured: swapped seats, a map with a thin border, build time; no pictures, so nothing is known yet about how a shadow on
playable ground would change.

What it would take: fewer, wider squares for the draws, and for the second player either today's batches or a cache.

## Which border trees can shade the map at all (headless; `forest-reach.txt`)
Seven maps with a forest border (four more, Iron Coast, Norman Shores, Primeval Park and Shingle Point, could not be worked out
without a renderer). With the map's own sun, 56-88 % of the trees and bushes throw no shadow into the map's bounds (Market Town 83 %, the
furthest that does stands 20 m out); over the day cycle's hours, 24-59 % never do, and trees up to about 80 m out can.
Heights are taken from flat ground. Leaving them out would still show: their shadows on the forest floor are seen from inside.

## Third form, mixed: light sets for the first view alone, the front row in full (`wip/fix-forest-mixed` 6e1a79ca0, on main a704714fa): it pays

On High the first view's shadow map takes the border's trees from batches that never change, so the still-shadow cache keeps
them: the front row (2.6 to 4.8 m out, its crowns hang over the edge) in its full shape near by, everything behind it in its
lightest casting shape. Further views and Medium take the drawn batches as today. Switch: `?perfoff=forestshadows`. Counted on
25 Dec on that main (Market Town, High, 10 s standing and 30 s walking, day cycle on, the same build with the switch off and on;
shadow triangles a frame, software, no times):

| | before | after |
|---|---|---|
| one player, typical frame | 1,024,775 | **45,234** |
| one player, heaviest frame | 1,184,805 | 548,551 |
| two players, typical frame, both maps | 3,032,283 | 1,810,027 |
| two players, heaviest frame | 3,369,503 | 2,401,436 |
| ... the first player's map, average | 1,372,555 | 114,066 |
| ... the second player's map, average | 1,702,257 | 1,702,311 |

330 meshes and 11.5 MB more on the graphics card for 1,898 trees (228 and 2.8 MB without the front row's full shape). The
heaviest frame is the one in which the cache draws its still casters anew. The second player's map is as it was: that view has
no cache of its own, and drawn anew each frame the light sets came out 6 % above today's batches (second form). With a cache
for the further views it could take the same sets and save as much. 118 client tests that name a shadow, a cascade or the
border pass; types clean.

**Pictures (16 places along Market Town's border, before and after, one and two players, looked at; `mixed-before-after.jpg`).**
With light shapes for every tree the shadow of a branch that hangs over the wall was gone, and a tree's shadow on the paving
had another pattern: hence the front row in full. With it both are as today; one player: 1.2 % of the points differ at most, half
a point in a hundred or less at eleven places of sixteen; two players: 0.6 % at most. Medium, where nothing changes: 0.4 % at most.

## Next
Pickups: only the near copies cast (lead).
