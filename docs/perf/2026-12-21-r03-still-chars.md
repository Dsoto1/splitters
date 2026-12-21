# R03-DRAW second change: characters' parts out of the static shadow cache (perf session, 2026-12-21)

**Branch** `wip/fix-r03-still-chars` c8bc28cc9 (from main e29992f50; lead's go 04:28): failing unit fd92deeae (`packages/client/test/shadowStillChars.test.ts`), fix eb05f4879, CHANGELOG c8bc28cc9. Prepush passed. Core-feel reviews the diff. Software only (SwiftShader, headless Chromium); no Mac claim.

## Cause (measured before any change; `r03-still-chars/redraw.mjs.txt`)
Core-feel's "every caster after a snap turn" (234–237 casters, docs/perf/2026-12-21-r03-sustain.md) is not the turn. On St. Jasper's (High, 1+7 bots), cascades never moved for a turn: the squares are camera-centred (`centredSlice`), and the eye stayed put through 16 snap turns. Every frame that drew every cascade's static casters came from `shadowCache.watchStill`: a movable caster joined the cache after STILL_FRAMES (60) still frames, or left it when it moved, and either sets `dirtyAll`. The triggers seen were your own head's shadow stand-in (`char_#_fpHead`: joined while you stood, **left at the next turn**), a parked vehicle's wheels and body, and a bookcase batch. `stillable()` left out skinned meshes only, so a character's rigid parts (the head ball, and any held gun or gear standing still with its body) churned in and out. At 60 fps "still" is one second.

## The change
- `shadowCache.ts`: `markNeverStill(node)` and `neverStill(node)` (the node or any parent marked); `stillable()` honours it; a per-cache WeakSet memo so a character's part walks its parents only once.
- `view.ts` marks every avatar root (`avatar_${slot}`): a body, its gear and its held gun. `firstPersonBody.ts` marks the head's stand-in ball.
- Doors, parked vehicles and props keep the rule (one join per stop is what the cache is for).

## Proof: the lead's route, before (main e29992f50 + M01f's HUD-only change) and after (`r03-still-chars/stillroute.mjs.txt`)
St. Jasper's, High, 1+7 bots, the simulation on the page (bots held through it). Counted in frames, not seconds, because the cache counts frames: "stand one second at 60 fps" is 70 still frames here, so software doesn't undercount. Casters are summed over the layers each frame; "moving-only" is the casters a layer draws when it takes its static ones from the cache.

| Phase (frames) | All-cascade redraws before → after | Triggers before | Casters/frame before → after | Moving-only casters/frame before → after |
|---|---|---|---|---|
| Stand 70 frames, ×3 (220) | **2 → 0** | fpHead joined ×2 | 1050.8 → 1049.7 | 1036.0 → 1042.2 |
| 45° turn after standing, ×3 (23) | **3 → 0** | fpHead left ×3 | 1122.9 → 1047.0 | 910.0 → 1047.0 |
| Bots held 70 frames, ×2 (150) | **1 → 0** | fpHead joined | 1049.1 → 1049.6 | 1038.2 → 1042.3 |
| Bots released 30 frames, ×2 (69) | 1 → 1 | a bookcase batch (unchanged by design) | 1074.2 → 1079.8 | 1041.7 → 1039.4 |
| Two seats, stand 70 (77) | 1 → 1 | vehicles, props, a set piece joining (unchanged by design) | 1217.3 → 1218.0 | 1188.2 → 1188.9 |
| Two seats, turn (7) | 0 → 0 | — | 1155.0 → 1164.0 | — |

- **The spikes are gone**: every all-cascade redraw a character caused (6 on this route) is gone. Each was a frame drawing ~210 more casters than its neighbours (the turn rows: 1122.9 against 910 moving-only before).
- **The added steady cost (honest net):** while you stand still, the parts that used to sit in the cache now draw as moving casters, about +6 casters a frame (moving-only 1036 → 1042; mostly the 6-segment head ball in each cascade). In raw caster counts the fix draws **more** on this route: about 6 × 370 ≈ 2,200 extra small-mesh draws spread over the still frames, against about 6 × 210 ≈ 1,260 static-caster draws saved from the spike frames. What changes is the kind of work and where it falls. Before, it came in single frames of whole-cascade static draws (buildings, trees). After, it is a few tiny meshes spread over every frame. Frame time on a GPU is **not measured** (software here).
- **Pictures:** before and after at the same three moments (`before-after.jpg`: standing, bots held, two seats) match by eye. A pixel diff differs by 9–18 %, all grass sway and HUD text: a live match isn't pixel-repeatable. By construction, a part joined the cache only after its matrix stood unchanged for 60 frames, so its cached depth equalled its moving draw. Drawing it as moving every frame draws the same shadow, with no pop on stopping or starting. Flows: **firstperson** (your body's shadow, pooled bodies' shadow-only parts), **splitscreen** and **environment** pass on the fix.
- **Unit:** shadowStillChars fails on main (2 of 3: a gun under a character's root and the head ball were stillable) and passes on the fix; shadowCache and drawsCuts (doors' and instance sources' stillable cases) pass.

Hardware: **missing** (whether a whole-cascade static redraw is a visible hitch on the owner's Mac needs their recording).
