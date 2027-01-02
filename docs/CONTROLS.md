# Controls: the keys and Options → Controls

The owner (2026-11-23): "Q and E need to be the peeks. we need a way to remap controls, right now they are all over the
place." Every keyboard and mouse action is one row of one table, `packages/client/src/game/keyBindings.ts`
(`BIND_ACTIONS`); input (`game/input.ts`), the menus and pause, the tips, the tutorial and the HUD prompts read the keys
from it, and **Options → Controls** rebinds them.

## Default keys

| Group | Action | Keys |
|---|---|---|
| Move | Forward / left / back / right | W / A / S / D |
| | Jump | Space |
| | Sprint (through a scope: hold breath) | Shift |
| | Crouch (toggle, or hold: Options → Accessibility → Crouch) / prone (toggle) | C / Z |
| | Lean left / right (held) | **Q / E** (were ` and Left Alt) |
| | **Dodge** (a dodge-step; crouched or sprinting, a combat roll; both on stamina) | **V** (2026-11-25; was the second trigger's alternative) |
| | In the water: nothing held, you float; dive; a hop out of it, one a press; deep down, swim up | C held; Space; Space held |
| | Third person | H |
| | Swap shoulder (the third-person camera; in a match you watch, J joins) | J |
| | Look (touchpad, keyboard) | arrow keys |
| Combat | Fire | Left mouse · **Left Alt** (was F) |
| | Aim down sights / scope | Right mouse · **`** (was X) |
| | Second trigger (a melee weapon's is right mouse; the ammo panel names the key: `game/altHint.ts`) | Middle mouse (its V went to Dodge, 2026-11-25) |
| | Quick melee | Side mouse button · Y |
| | Reload (with the Riot Shield in hand: plant it as cover; the ammo panel shows the key) | R |
| | Throw grenade or mine (hold to aim) | G (also the class ability; on a phone or tablet the Throw button then says Sentry, Overcharge or Cloak and how far it is) |
| | Fire mode | U |
| | Use, doors, get in or out (hold: resupply) | **F** (was E) |
| | Respawn / class screen | K / L · , |
| Weapons | Weapon wheel (hold) | **Tab** (was Q held) |
| | Last weapon | **X** (was a tap of Q) |
| | Next / previous weapon | wheel down / up |
| | Categories (Pistols … Melee & gadgets) | 1-8 |
| Comms | Quick messages (fireteam lead: hold for orders; then 1-9, 0, - and =) / ping / dance / chat / team chat | B / T / N / Enter / I |
| Vehicles | Brake, climb, jump out of a plane / descend, duck / cockpit or chase camera | Space / C (held) / H |
| Spectate | Follow or free camera / next / previous player | Space / → / ← (or clicks) |
| | Free camera up / down / faster | E / Q · Left Ctrl / Shift (free camera only) |
| | Join the game | J |
| Menus | Scoreboard | **a tap of Tab** (another hides it; was Tab held) |
| | Big map / switch team | M / O |
| | Previous / next tab, Filter maps | Q / E, F (menus only) |
| Fixed | Pause, menu numbers, performance overlay, fullscreen | Esc, 1-9 in an open menu, F3, F11 · Alt+Enter |

## Controller (fixed, `game/input.ts pollPad`; Options → Controls → Controller lists it)

| Action | Button |
|---|---|
| Move / look | Left stick / right stick |
| Fire / aim | RT / LT |
| Jump (stands you up) | A |
| Crouch (toggle) | Tap B |
| Prone (toggle) | **Hold B** (0.4 s) |
| In the water: dive / hop out of it, one a press / deep down, swim up | Hold B (no prone there) / A / hold A |
| Reload (Riot Shield in hand: plant it) | X |
| Next weapon / weapon wheel (right stick points) | Tap Y / hold Y |
| Previous / next weapon | D-pad left / right (not aiming) |
| **Lean left / right (held)** | **D-pad left / right while LT aims** (held or toggled) |
| **Dodge-step; crouched, a combat roll** | **B while LT aims** (held or toggled; at once, never a crouch) |
| Use, get in or out (hold: resupply) | RB |
| Throw (hold to aim) | LB |
| Sprint (through a scope: hold breath, while it is held down) | L3 |
| Ping (a tap); held: the ping wheel, whose last slice opens the quick messages (A sends, D-pad up closes); leading a fireteam, held is the order wheel | D-pad up |
| Respawn / class screen (not while aiming) | D-pad down |
| **Second trigger (held)**: grenade, both barrels… | **LT + D-pad down** (the aim held or toggled); while aiming that press never asks for a respawn |
| Third person / vehicle camera | R3 (on foot a tap, made when let go) |
| **Swap shoulder** (third person, on foot) | **L3 while LT aims** (held or toggled); that press starts no sprint |
| **Fire mode** | **Hold R3** (0.4 s), on foot |
| **Pause menu** (Menu again, or B, resumes) | **Menu (Start)** |
| **Scoreboard** (while held) | **View (Back)** |
| **Whole map** (a quick tap; again to put it away) | **View (Back)** |
| **Next-map vote** (end of a match): move the highlight / vote (vote again to change it) | **D-pad or left stick left / right** / **A** |
| **Roulette's cards** (dead): along them / take one (not in their first half second) / reroll | **D-pad left / right** / **A** / **X** |
| Spectating | RB / LB next / previous player, Y camera (the d-pad is as before) |

Lean and weapon switch share the d-pad, told apart by where the press began: pressed while aiming it leans for as long as
it is held and the aim lasts (letting go of LT stops the lean and never switches a weapon); pressed without the aim it is a
weapon switch, made when the d-pad is let go, unless the aim began meanwhile (d-pad first, then LT: nothing happens). Keys
and pad combine (both sides: upright). B is told apart the same way: a tap crouches when let go, a hold of 0.4 s goes prone
at once (swimming, B held is the dive instead); pressed while aiming it is Dodge at once (a dodge-step, or crouched a combat roll; sprinting can't aim, so a
sprint's roll is the keyboard's and touch's). In a vehicle B ducks at once.

**Touch** has a **Dodge** button in the action cluster (`game/touchControls.ts`): a dodge-step the way the pad points;
crouched or sprinting, a combat roll. The movement pad's middle, held while you swim, dives until the finger lifts.

A connected pad whose browser mapping isn't `standard` (some third-party, wired Xbox 360 or Switch Pro pads) is ignored; with no
standard pad connected, a message says so once per pad (`InputState.checkPadMapping`, also on `gamepadconnected`).

**Stick settings** (Options → Controls and the pause menu's Controls, kept with the mouse's in `tiletrigger.mouse`, this
browser only like them): **Stick look** 0.2-3× (default 1), **Stick aim** 0.2-3× (default 1; the stick's version of Zoom
sensitivity, through the same zoom scaling) and **Stick dead zone** 0.05-0.3 (default 0.15). They are apart from Mouse
sensitivity, which no longer moves the stick. Invert look applies to the stick too.

**Stick feel** (beside them; `game/stickFeel.ts`), Classic by default. **Classic:** the dead zone and a squared curve on each
axis alone, 195 degrees a second at full tilt (up and down 136); a half turn takes 0.92 s, and pushed fully into a corner it
turns 84 sideways and 59 up. **Quick:** the dead zone is round and the curve goes by the whole tilt, so the view goes the way
the stick is pushed: 230 at full tilt (up and down 173), 163 and 122 in a corner; held right over to a side for 0.15 s it
rises to 360 within 0.25 s, not while aiming and not pushed up or down. A half turn takes 0.60 s, aiming 0.78 s. The left
stick is the same in both. In split screen each player's own, changed in their pause menu.

**Hints follow the last input**: after a controller press, the HUD's use prompt ("RB Drive the Troop Buggy"), vehicle hints, tips and
tutorial read the pad's button (`hintKey`, `PAD_HINTS` in `keyBindings.ts`; actions without a button show their key). The names are the controller's own, by what the
browser calls it (`seatPad.ts padWords`): "L2 + Circle" on a PlayStation controller, "ZL + A" on Nintendo's, Xbox's on any other. A line that stands
there (the tutorial's step, a tip, the key card, Roulette's cards) is written again when the device changes (`hintDevice`). On a touch screen, while a finger was used last, they name
the on-screen button (`TOUCH_HINTS`, `touchHints`); a key, a mouse or a controller takes them over as it is used. The weapon
panel's own hints (fire mode, planting a shield) show no key where the controller has no button, and in split screen each
view's go by that player's controller (`Hud.keyOf`).

The second trigger and the fire mode came to the controller on 24 December 2026 (the owner's yes; the reasons are in
docs/design/2026-12-24-missing-buttons.md). Pressed while aiming, D-pad down does nothing but the second trigger until it is
let go, also with a gun that has none, no rounds or a cooldown: it used to ask for a respawn, which kills a living player.
A pair, a raised shield and a melee weapon have theirs on LT. The pad still lacks quick melee; no button is free for it.

**A phone** has the same two only with a gun that has them: **Alt**, beside Melee (what it does in a word, over its own rounds
or its cooldown; held and dragged it aims, as Fire), and **the ammo panel**, tapped, for the fire mode.

## How it works

- **Two keys an action** (`Bindings`: action → `[key, alt]`). A slot holds a key code (`KeyQ`, `Space`), a mouse code
  (`Mouse0` left, `Mouse1` middle, `Mouse2` right, `MouseSide` either side button, `WheelUp` / `WheelDown`) or nothing.
- **Places.** Each action works on foot, in a vehicle, spectating or in the menus (`places`). Two actions clash only when
  they share a key and a place: E leans on foot and lifts the free camera; F uses in play and filters maps in the menus;
  Space jumps, brakes a vehicle and switches the spectator camera. In a vehicle the on-foot moves (jump, crouch, sprint,
  lean) give way to the vehicle's keys, and its down key is held, not a toggle.
- **The wheel's key** may share its key with one **tap** job (`tap: true`): held past 180 ms the wheel opens; a shorter
  press does the tap job. By default that is the scoreboard (a tap shows it, another hides it; while the wheel can't open,
  dead or in a vehicle, Tab held shows it too). On a key of its own the scoreboard shows while held. How long the key was
  down is read from the key events' own timestamps: a press under 180 ms is a tap even when a slow frame drawn between
  its key-down and key-up opened the wheel (it shuts with no pick, and the tap job runs).
- **Options → Controls** (`frontend/controlsPage.ts`): the groups in order; click a key (or Enter / Space on it), then
  press the new key or mouse button or roll the wheel. Esc keeps the old key, Delete clears it. A key another action
  uses in the same place warns and offers **Swap** (the other action takes the old key), **Take it** (the other loses
  it) or Cancel. **Reset to defaults** puts every key back. Keyboard alone works; at phone width each row stacks.
  Controllers and touch keep their own fixed layouts (the controller's is above).
- **Kept** in this browser (`tiletrigger.keys`: only the actions changed from the defaults, so later defaults reach
  everyone who kept them) and, signed in, on the account (profile field `keys`, shared `net/profile.ts keysShape`; the
  hub's `PUT /api/v1/profile` checks the shape; `careerStats.ts syncKeys`, as optic picks are synced). An older hub keeps
  them in the browser only.
- **Players who rebound keep their choices.** The first read moves the old stores in once (`migrateOldKeys`): a lean
  key, the wheel key or a category key the player had changed is kept (a stored old default, ` / Left Alt / Q, is not a
  choice, so those players get Q / E lean). A kept key that is now another action's default takes it from that action.
- **Hints read the bindings**: the HUD's use prompt and vehicle hints, the spectator line ("Free camera: WASD fly · E/Q
  up and down…", "Space: follow players · J: join the game"), the quick-message menu, tips and the tutorial
  (`[@action]` in their text), Roulette's reroll, the menus' footer and the pause menu's tab hint.

## Tests

`packages/client/test/keyBindings.test.ts` (defaults, clashes, swap, the stored diff, the migration),
`hintKey.test.ts`, `padInput.test.ts` (the d-pad lean and its edges, B crouch and prone, B while aiming dodges), `inputWheel.test.ts` (Tab hold and tap, Q/E lean, F use, V dodge once a press, vehicle keys, a live rebind); e2e `offline`
(`weaponKeysChecks`: X, Tab, Q/E lean; `controlsPageChecks`: the page, keyboard-only rebind, clash and swap, Reset, a
mouse button, phone width; `CONTROLS_PICS=<dir>` takes its pictures).
