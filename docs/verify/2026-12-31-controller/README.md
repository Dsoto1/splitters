# The controller today (QUEUE, "Controller pass"): audit, 31 December 2026

Read in the code of main 0d8d3895aa (`game/input.ts` pollPad, `inputMode.ts`, `keyBindings.ts`, the hints' callers). Nothing was pressed on a real controller, and nothing is built yet.

## The owner's points of 30 November

| Point | Today |
|---|---|
| Aim slowdown's strength | on main (Aim assist: Auto, Off, Low, Standard, High) |
| Own look speed, aim speed, dead zone for the stick | on main |
| Second trigger | on main: LT + D-pad down |
| Parachute | works: hold A opens, B cuts away. The line says "crouch to cut away" without naming the button |
| Fire mode, dodge, lean, prone, swap shoulder, map, scoreboard, pause | on main |
| Prompts show the controller's button | mostly; the gaps are below |
| Button names for PlayStation (and Nintendo) | missing: every hint says A, B, X, Y, LB, RB |
| Stick feel: round dead zone, curve, quicker full turn, separate speeds | missing. The curve is squared, not straight as the note says; the dead zone and the curve work on each axis alone |

## The stick now (worked out from the code's own formula, look speed 1.00, dead zone 0.15, not aiming)

| Tilt | 0.2 | 0.3 | 0.5 | 0.7 | 0.9 | 1.0 |
|---|---|---|---|---|---|---|
| Degrees a second, sideways | 0.7 | 6.1 | 33 | 82 | 152 | 195 |
| Up and down | 0.5 | 4.2 | 23 | 57 | 106 | 136 |

- A half turn takes 0.92 s.
- Pushed fully into a corner (45°) it turns 84 a second sideways and 59 up: less than half the straight speed.
- Pushed fully, but 15° off level, the view goes 1° off level; at 30°, 13°. The stick cannot follow a slanting line.

The last two are the likeliest reason for "slow and clunky".

## Every keyboard action and its button

| Action | Controller |
|---|---|
| Move, look | left stick, right stick |
| Jump, sprint and hold breath, crouch, prone | A, L3, B, hold B |
| Lean, dodge | LT + D-pad left / right, LT + B |
| Third person, swap shoulder | R3, LT + L3 |
| Fire, aim, second trigger, fire mode | RT, LT, LT + D-pad down, hold R3 |
| Reload (plant a shield), throw (class ability), use (hold: resupply) | X, LB, RB |
| Respawn | D-pad down |
| **Quick melee** | **none** |
| Class screen | opens by itself on death, or from the pause menu; D-pad and A choose, B closes |
| Weapon wheel, next, previous | hold Y, Y or D-pad right, D-pad left |
| **Last weapon**, categories 1 to 8 | **none**, the wheel does it |
| Ping, ping wheel, quick messages, orders | D-pad up, held; quick messages are its last slice |
| **Dance** | **none** |
| **Chat, team chat** | none (they need a keyboard) |
| Vehicle: brake, climb or jump out; descend or duck; camera; fire, aim, use | A; B; R3; RT, LT, RB |
| Parachute: open, cut away, steer | A, B, left stick |
| Watching: next, previous, camera; free camera up, down, faster | RB, LB, Y; RT, LT, L3 |
| **Join the game, switch team** | **no button**; both are buttons in the pause menu |
| Scoreboard, whole map, pause | View held, View, Menu |
| Fort Wars: place, pick up, turn, next piece | RT, LT, X, Y or D-pad |
| **Roulette: pick one of three cards, reroll** | **none** (keys 1 to 3 and R, or a click) |
| Range picker, next-map vote | LB / RB, D-pad and A |
| Menus: move, press, back, tabs, scroll | D-pad or left stick, A, B, LB / RB, right stick |
| MapMaker | none, but for its dialogs |

## Hints that name a key while a controller is in use

- No controller name known (`PAD_HINTS`): weapon wheel, previous weapon, leans, prone, whole map, scoreboard, quick messages, the four move keys, join, switch team, categories. So the parachute says "steer with WASD", and a fireteam's leader is told "hold B for orders", which on a controller is crouch.
- Written out by hand: Fort Wars "LMB place · RMB pick up · R turn", Roulette "Press 1, 2 or 3", the range picker's foot, the tutorial's "Mouse wheel" and "Esc".
- Drawn once and not again when the player changes device: the tutorial's step, the tip, the key card, Roulette's cards.
