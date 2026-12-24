# SHOULDER-SWAP: the third-person camera over either shoulder

Plan, 24 December 2026, split-screen session (lane B). Approved by the owner (GPT's list, MASTER 103823c499). Branch `wip/shoulder-swap`
from `wip/fix-mode-screen-small`. Core-feel reads the aim and the camera, lane A `sim/thirdPerson.ts` and `sim/match.ts`.

## What a player gets

- Options, Controls: **Third-person camera** Right (as today) or Left; **Swapping it in a match** is remembered, or counts for that
  match only; **The swap** slides (167 ms) or happens at once. Each player on one screen has their own three.
- In third person on foot: **J** swaps, changeable. J stays Join for a watcher (another place in the key list), H stays as it is.
- Controller: **L3 while LT aims, in third person.** The tap and the hold of R3 stay. L3 while aiming does nothing in third person
  today (it holds the breath through a scope, which is first person only). That press doesn't start a sprint.
- Phone: no button. A phone has no way into third person today, so a button would have nothing to swap. If it gets one, the swap goes
  beside it. On a phone or tablet with a controller, that controller swaps.
- The 0.6 m is mirrored, nothing else: the gun stays in the same hand.

## The four answers

1. **How the host knows the side while it slides.** Two input bits, sent with every input as BUTTON_THIRD_PERSON is: `BUTTON_SHOULDER_LEFT`
   (the side wanted) and `BUTTON_SHOULDER_CUT` (at once). Host and page each keep one number from +1 (right) to -1 (left) and step it once
   per input toward the wanted side, a tenth of the way (0.2) a tick; one shared function eases it into metres. Nothing about the aim point
   comes from the page. Both ends step on the same inputs, so they agree at every shot; if inputs are lost they agree again within ten
   ticks, because the bit is the side itself and not a press. No field in the snapshot. In first person, in a seat and while down the
   number stands on the wanted side, so third person never opens in the middle of a slide.
2. **An older host** masks unknown bits off and would aim from the right. So a host that knows them says so in its welcome (`sh: 1`, as
   `ts` and `ch` do); without it the page keeps the right shoulder, and the key says why. PROTOCOL_VERSION stays 5. An older page sends no
   bit and stays right. The dedicated server writes its own welcome (`packages/server/src/server.ts`): that one line would put a "deploys
   hub" hold on the branch, so it is left out and filed for the next hub round. Until then a dedicated server keeps the right shoulder.
3. **Walls and shots during the slide.** The pull-in is the same ray from the eye to the camera, cast each tick to where the camera is on
   its way, so a new side behind a corner is pulled in exactly as walking past the corner does it today, on both ends. Shots are allowed
   throughout and go to what the crosshair is on at that tick. The page draws between two ticks, as it does the position.
4. **Unchanged:** bots (`thirdPerson` is for people only), vehicles and turrets, first person, the kill cam and watchers' cameras.
   Another player on the screen sees no difference.

## Files

`packages/shared/src/sim/`: `thirdPerson.ts` (the side as an argument, right when left out; the step), `inputs.ts` (two bits),
`match.ts` (the number on the combatant, `aimOf`). `packages/shared/src/protocol.ts` (`sh`). `packages/client/src/game/`: `prediction.ts`,
`session.ts`, `seatPlayer.ts`, `ownBody.ts`, `matchHost.ts` (its two welcomes), `input.ts`, `keyBindings.ts`, a small file for the
three settings. `frontend/frontEnd.ts`: the three rows in Options, Controls (lane A's file: asked in the claim). docs/CONTROLS.md.

## Tests, each failing without it

- Host and page aim at the same point on every tick of a whole swap, sliding and at once, in the open and beside a left and a right corner.
- With inputs lost in the middle, both ends agree again within ten ticks.
- Left mirrors right; with nothing chosen every number is today's.
- Each seat keeps its own side; one player's swap moves nobody else's.
- J swaps on foot and joins while watching; L3 swaps while aiming in third person and sprints otherwise; R3 as before.
- Without `sh` in the welcome the camera stays right.

Pictures: right, left, both at a corner; two and four players.
