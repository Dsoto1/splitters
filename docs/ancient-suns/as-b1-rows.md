# AS-B1 raw rows (study run 2026-12-20T21:40:23.209Z, main 9b987c761; docs/ancient-suns/as-b1-study.test.ts)

### open doorway (control)

| state | barricade | sight 1.6 m (eye) | 1.0 m (crouched eye) | 0.4 m (legs) | bot route A→B | play area |
|---|---|---|---|---|---|---|
| present | no barricade | clear | clear | clear | route 12.0 m | play area: room A in, room B in |

- bot walk, present (seeds 1-3): **1**: walked through at 3.18 s; shots that hit the enemy 0; ticks with a target 3 · **2**: walked through at 14.93 s; shots that hit the enemy 9; ticks with a target 388 · **3**: walked through at 14.22 s; shots that hit the enemy 17; ticks with a target 433

### Board barricade (destructible, model boards) in the doorway

| state | barricade | sight 1.6 m (eye) | 1.0 m (crouched eye) | 0.4 m (legs) | bot route A→B | play area |
|---|---|---|---|---|---|---|
| present | standing (70/70) | the barricade | the barricade | the barricade | no route | play area: room A in, room B in |
| broken | broken | clear | clear | clear | route 12.0 m | play area: room A in, room B in |
| next round (scenario.reset) | standing (70/70) | the barricade | the barricade | the barricade | no route | play area: room A in, room B in |

- bot walk, present (seeds 1-3): **1**: not through in 20 s (got to x 2.3); shots that hit the enemy 0; ticks with a target 0; barricade standing 70→70 · **2**: not through in 20 s (got to x 2.3); shots that hit the enemy 0; ticks with a target 0; barricade standing 70→70 · **3**: not through in 20 s (got to x 2.3); shots that hit the enemy 0; ticks with a target 0; barricade standing 70→70
- bot walk, broken at the start (seeds 1-3): **1**: walked through at 1.83 s; shots that hit the enemy 0; ticks with a target 19; barricade broken · **2**: walked through at 14.95 s; shots that hit the enemy 9; ticks with a target 390; barricade broken · **3**: not through in 20 s (got to x 4.6); shots that hit the enemy 16; ticks with a target 580; barricade broken

### Breakable Planks (block, behaviour breakable, 0.3 x 3 x 3 m, 120 health, back after 8 s) in the doorway

| state | barricade | sight 1.6 m (eye) | 1.0 m (crouched eye) | 0.4 m (legs) | bot route A→B | play area |
|---|---|---|---|---|---|---|
| present | standing (120/120) | the barricade | the barricade | the barricade | no route | play area: room A OUTSIDE, room B in |
| broken | broken | clear | clear | clear | no route | play area: room A OUTSIDE, room B in |
| broken + 8.5 s (its own respawn) | standing (120/120) | the barricade | the barricade | the barricade | no route | play area: room A OUTSIDE, room B in |
| next round (scenario.reset) | standing (120/120) | the barricade | the barricade | the barricade | no route | play area: room A OUTSIDE, room B in |

- bot walk, present (seeds 1-3): **1**: MOVED to room B by the play area's return at 5.97 s (walked no further than x 2.6); shots that hit the enemy 0; ticks with a target 0; barricade standing 120→120 · **2**: MOVED to room B by the play area's return at 5.97 s (walked no further than x 2.6); shots that hit the enemy 0; ticks with a target 0; barricade standing 120→120 · **3**: MOVED to room B by the play area's return at 5.97 s (walked no further than x 2.6); shots that hit the enemy 0; ticks with a target 0; barricade standing 120→120
- bot walk, broken at the start (seeds 1-3): **1**: walked through at 1.23 s; shots that hit the enemy 0; ticks with a target 7; barricade broken · **2**: walked through at 1.13 s; shots that hit the enemy 0; ticks with a target 1; barricade broken · **3**: walked through at 1.03 s; shots that hit the enemy 0; ticks with a target 0; barricade broken

### no doorway: the shared wall solid and breakable (tile breakWalls, 200 health, shots too)

| state | barricade | sight 1.6 m (eye) | 1.0 m (crouched eye) | 0.4 m (legs) | bot route A→B | play area |
|---|---|---|---|---|---|---|
| present | standing (200/200) | the wall section | the wall section | the wall section | no route | play area: room A in, room B in |
| broken | broken | clear | clear | clear | no route | play area: room A in, room B in |
| next round (scenario.reset) | standing (200/200) | the wall section | the wall section | the wall section | no route | play area: room A in, room B in |

- bot walk, present (seeds 1-3): **1**: not through in 20 s (got to x 2.2); shots that hit the enemy 0; ticks with a target 0; barricade standing 200→200 · **2**: not through in 20 s (got to x 2.2); shots that hit the enemy 0; ticks with a target 0; barricade standing 200→200 · **3**: not through in 20 s (got to x 2.3); shots that hit the enemy 0; ticks with a target 0; barricade standing 200→200
- bot walk, broken at the start (seeds 1-3): **1**: not through in 20 s (got to x 2.5); shots that hit the enemy 25; ticks with a target 1180; barricade broken · **2**: not through in 20 s (got to x 2.5); shots that hit the enemy 18; ticks with a target 1172; barricade broken · **3**: not through in 20 s (got to x 2.4); shots that hit the enemy 23; ticks with a target 1172; barricade broken

### A body in the doorway when the barricade comes back (one player, no bot)

- Planks (back after 8 s), a player standing at x 4 (overlapping it by 0.55 m): stayed down for the 12 s they stood there; back 0.00 s after they stepped away
- Planks (back after 8 s), a player standing at x 4.3 (overlapping it by 0.25 m): stayed down for the 12 s they stood there; back 0.00 s after they stepped away
- Planks (back after 8 s), a player standing at x 4.5 (overlapping it by 0.05 m): stayed down for the 12 s they stood there; back 0.00 s after they stepped away
- Planks (back after 8 s), a player standing at x 4.6 (clear of it): stayed down for the 12 s they stood there; back 0.00 s after they stepped away
- Planks (back after 8 s), a player standing at x 4.8 (clear of it): back at 7.97 s with the player at x 4.80 (clear of it); the player ends at x 4.8
- Board barricade, broken, a player standing at x 4, then the barricade back (scenario.reset, as at a new round but without the round's respawn): standing true; the player at x 4.0; walking 1 s one way ends at x 9.2, the other way at x 4.0
- Board barricade, broken, a player standing at x 4.3, then the barricade back (scenario.reset, as at a new round but without the round's respawn): standing true; the player at x 4.3; walking 1 s one way ends at x 9.5, the other way at x 4.3
- Board barricade, broken, a player standing at x 4.6, then the barricade back (scenario.reset, as at a new round but without the round's respawn): standing true; the player at x 4.6; walking 1 s one way ends at x 9.7, the other way at x 4.5
