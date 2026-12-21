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
- **The added steady cost (honest net):** while you stand still, the parts that used to sit in the cache now draw as moving casters, about +6 casters a frame (moving-only 1036 → 1042; mostly the 6-segment head ball in each cascade). **Net (corrected, see "Variants" below): over the whole route V1 draws +0.11 % casters (1,149,180 against main's 1,147,866) with steady casters per frame unchanged (1049.6 against 1050.8).** An earlier rough "~2,200 more draws" counted only the still phases; don't quote it as the net. Before, it came in single frames of whole-cascade static draws (buildings, trees). After, it is a few tiny meshes spread over every frame. Frame time on a GPU is **not measured** (software here).
- **Pictures:** before and after at the same three moments (`before-after.jpg`: standing, bots held, two seats) match by eye. A pixel diff differs by 9–18 %, all grass sway and HUD text: a live match isn't pixel-repeatable. By construction, a part joined the cache only after its matrix stood unchanged for 60 frames, so its cached depth equalled its moving draw. Drawing it as moving every frame draws the same shadow, with no pop on stopping or starting. Flows: **firstperson** (your body's shadow, pooled bodies' shadow-only parts), **splitscreen** and **environment** pass on the fix.
- **Unit:** shadowStillChars fails on main (2 of 3: a gun under a character's root and the head ball were stillable) and passes on the fix; shadowCache and drawsCuts (doors' and instance sources' stillable cases) pass.

Hardware: **missing** (whether a whole-cascade static redraw is a visible hitch on the owner's Mac needs their recording).

## Variants with the corpse pool full (the lead's 06:24 / 07:07; `stillroute2.mjs.txt`, `variants/`)
The same route plus D: bots killed in rounds until 24 corpses lay (the pool reached 24 of 32 in 10 rounds), then 80 frames settling and 84 steady among them; then two seats. Each 995–997 frames, St. Jasper's High, 1+7 bots, software.
- **main**: main 92a41eda5's shadow code (built from the HUD worktree, whose only change is the HUD).
- **V1**: `wip/fix-r03-still-chars` eb8be186f (living characters' parts never join; a corpse's may once settled).
- **V2**: `proto/r03-still-targeted` 4ef401187, on main, no marks: a join or leave dirties only the cascades whose light-space square (the square's centre, the light's component removed) the caster's bounds reach.

| Variant | All-cascade redraw frames | Layer redraws | Total caster draws over the route | Steady casters/frame (standing) | Worst frame (casters) |
|---|---|---|---|---|---|
| main | 8 | 30 | 1,147,866 | 1050.8 | 2,607 |
| V1 | **2** | 15 | 1,149,180 (+0.11 %) | 1049.6 | 2,583 |
| V2 | 7 | 28 | 1,147,978 (+0.01 %) | 1050.7 | 2,589 (two seats: 1,876) |

- **Corpses:** on main their parts never joined the cache on this route (no triggers in D), so the carve-out changes nothing here. Steady casters with corpses lying: main 1289, V1 1309, V2 1290.
- **V1** removes the head stand-in's churn (6 of main's 8). Its 2 left are a bookcase batch and the parked vehicles in two seats. The worst frame barely moves (2,607 → 2,583): it is one of those.
- **V2** can't help the head: it sits at the camera, inside every cascade's square, so its join or leave still touches all three (7 left). It does help the vehicles (two seats: 0 all-cascade frames, worst 1,876).
- **Together** (not measured): V1 for characters plus V2 for everything else would leave none of main's all-cascade frames on this route but the bookcase's, with V2's frame cut as measured.
- **The net in totals** is +0.1 % for V1, which corrects my earlier rough "+2,200 draws" (that counted only the still phases). The spike frames are what changes.
- Frame time on a GPU: not measured.
