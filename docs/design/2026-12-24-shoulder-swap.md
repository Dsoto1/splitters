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

## Built (19:25 UTC, `wip/shoulder-swap` f955334ae)

18 unit tests and `splitscreen9` pass (193 s: player 2 swaps with L3 while LT aims, player 1 with J, each view and the host's aim on
its own side). Core-feel read the camera and aim: no change asked. A phone has no way into third person, so no button for the swap.
A welcome alone (a reconnect in the same session) leaves the side; the next match starts on each player's own.
Pictures: [one player](shoulder-swap/one.jpg), [two and four](shoulder-swap/two-four.jpg).

### Found on the way, nothing changed for them

1. **THIRD-PERSON-WALL (on main today, right side; the swap makes it possible on the left too): beside a wall the camera sees through
   it.** [Picture, right half](shoulder-swap/wall.jpg). The pull-in stops 0.25 m short of the wall along its own slanting line; looking
   along a wall that leaves 5 cm across, and the picture starts 10 cm in front of the camera. Worked out with `thirdPersonCamera`
   against a flat wall, at 60 and 75 degrees of view and 16:9: every distance tried from 0.35 to 0.7 m from the eye to the wall sees
   through, 0.8 m doesn't.
   Advice: keep the gap across the wall, not along the line (`thirdPerson.ts`, so host and page together; it moves the aim point's
   camera by a few centimetres beside walls). The other way, a nearer near edge in third person only (page only, aim untouched), costs
   depth precision far away and still leaves 5 cm.
2. **The slide past a thin post jumps** ([picture](shoulder-swap/post.jpg), the middle one is the moment the post is behind). Camera
   distance: post 0.3 m wide, 1 m behind: 3.07, then 0.62 m for seven ticks (117 ms), then 3.07; 0.15 m wide, 1 m behind: 0.68 m for
   three ticks; 0.3 m wide, 2 m behind: 1.62 m for three ticks. Host and page agree throughout. Not tuned.
3. **Bodies don't pull the camera in**, on main as here: one standing where the camera goes fills the view.
4. **HOST-CHANGE-VIEW (on main too):** a change of host in the middle of a match opens a new session on the page, which puts the player
   back in first person and on their saved shoulder.
5. **SKY-OVER-GROUND (not from the swap): on Iron Compound large triangles of sky cover the ground, a building and a car**, also in
   first person on a build without the swap ([picture](shoulder-swap/sky.jpg)). Near (37.5, 13) looking along yaw 45 degrees. Hiding
   meshes one half at a time leads to `backdrop_sky`; the near edge makes no difference. Seen only on this container's software
   renderer: a look on a real graphics card comes first. It is also in the post's pictures.
