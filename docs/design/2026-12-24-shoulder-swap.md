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

## Beside a wall (THIRD-PERSON-WALL, `wip/shoulder-swap` e7b61e24a, 2e48da564, 8c8692a55)

Before and after at 0.4, 0.5 and 0.7 m from a wall and turned towards it, 1280 x 720: [right shoulder](shoulder-swap/wall-right.jpg),
[left](shoulder-swap/wall-left.jpg). Before, trees show through the wall in all eight; after, in none.

- **The camera** comes in along its own line until a flat box as wide and high as the picture's near edge has room where it stands. In
  the open, and beside a post it only passes, every number is today's. At 0.4 m, the closest a player can stand, it is 1.5 m back (1.8
  before), at 0.7 m 3.0 to 3.1 as before. Your own body is drawn down to 1.0 m from the camera (was 1.6; at 0.7 m it filled the view).
- **The near edge** is today's 10 cm where a box twice as big has room, 5 cm (nearer on screens wider than 21:9) only close beside
  something. That is the page's own; camera and aim don't change with it.
- **Why not 5 cm everywhere:** the same frame drawn with both edges, camera moved 3 cm a step, dots of 1280 x 720 that differ by more
  than 5 %. St. Jasper's from the west field, Low: 60 to 262 at eye height, 353 to 532 from 30 m up, among them the church's big window.
  Down its north street, 370 m of painted road: 24 to 349 on High, 30 to 137 on Low, windows, corners and leaves, no road paint in the frames
  looked at. Crossroads: 2 to 57 on Low; High wasn't still enough to judge (up to 51,735 dots between two frames of the same edge),
  and no road paint is in that view. From step to step both edges change alike. So beside a wall some far windows can still differ.
- **Not covered:** a strong blast's shake moves the picture up to 6 cm for a moment, which can still pass a wall or ceiling. Software
  renderer only.
- **Checks:** 57 unit tests, `splitscreen9` (199 s) and `handoff` (106 s) whole.

## Past a wall's end (THIRD-PERSON-CORNER, a28460751)

Turning past the end of a wall the camera went from right behind the head to three metres back in one input, 2.19 m in the test's
scene (0.6 m beside a wall that begins 1 m behind), and the crosshair with it.

- **In at once, out over some inputs:** a fifteenth of its whole way an input, so 250 ms for all of it and some 180 ms past that wall.
  Kept as a share of the way, not in metres: the whole way is a little longer or shorter as you look up or down, and in the open
  nothing holds it, however fast you look about.
- **One place for page and host:** `stepReach` (`sim/thirdPerson.ts`), stepped after each input's move by `Match.applyInputs` and
  `LocalPlayer.tick`, never by a replay; the drawn camera, the drawn gun and the rounds all take it. Under the same bit and `sh` as the
  wall rule. No setting, and Reduce flashing doesn't change it.
- **Never in or behind the wall on its way:** each place is looked at for room as the last one is. Passing the very end of a wall, where
  the picture would graze it, a step can be 10 cm longer.
- **It starts as far out as there is room** when third person is taken up, after a seat or a death, on a new host, and on the input that
  first carries a new life's number, so also when a round starts anew in one tick.
- **Tests** (`packages/client/test/cameraReach.test.ts`, 13): both shoulders at 0.6 and 1 m, six inputs late over the net, an older host or
  page, each start. With the way out in one input, as before, six of them fail.
- **In the page,** Arena, a wall's end like the test's, one turn: held back by walls alone 0.92 to 3.08 m in one frame; as built 0.87, 1.94,
  3.08 m over 0.18 s, and in at once at the turn back. (Software renderer, some 12 frames a second: a normal screen has about ten steps.)
- **Flows:** `splitscreen9` (141 s) and `handoff` (100 s) whole.

## A change of host (HOST-CHANGE-VIEW, 1e88cca57)

Third person and the shoulder go along to the new session; `handoff` fails without it and passes with it, for the new host and the
friend. A reconnect goes the same way in the code; no browser check covers it.

### Found on the way

Numbers 1 and 4 are repaired above.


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
