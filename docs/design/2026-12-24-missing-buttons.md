# Buttons the controller and the phone lack: the second trigger and the fire mode (split-screen session, 24 December 2026)

A proposal for the owner. Nothing is built. Read in `game/input.ts pollPad` and `game/touchControls.ts`.

**Who needs them.** The second trigger: six guns (Assault Rifle, Shotgun, Plasma Rifle, Oil Slicker, Freeze Ray,
Deck-Sweeper). Melee weapons, a raised shield and a pair of guns use the aim button already, on every device. The fire
mode: two guns (Battle Rifle, Compact Carbine), and putting the second gun of a pair away.

## What is free on a controller

Every button has a job, so nothing is free as a plain press. What is left are holds and presses while aiming:

| | Today | Free |
|---|---|---|
| D-pad down | press: respawn; **alive and not under fire it kills you**, also while aiming | while LT aims |
| D-pad up | tap ping, hold the ping or order wheel | nothing |
| D-pad left / right | weapon; while LT aims, lean | nothing |
| R3 | press: third person, or the vehicle's camera | a hold |
| X | press: reload, or plant the shield | a hold, but the reload has begun by then |
| L3, RB, LB, A, B, Y, View, Menu | press, hold or both are taken | nothing useful |

The "free buttons" line in docs/CONTROLS.md (View; LB + RB) is out of date: View became the scoreboard and the map, and
LB + RB would begin a throw and use what you stand at.

## Proposal

1. **Second trigger: D-pad down while LT aims**, for as long as it is held, as the middle mouse button. The lean and the
   dodge already work this way (a button means something else while aiming), and the right thumb stays on the aim. It also
   takes away a trap: leaning is one d-pad side over, and a slip onto "down" kills you today. The price: only while
   aiming, and the left thumb leaves the stick for the shot.
2. **Fire mode: hold R3** (0.4 s, as B's prone). A tap stays third person, made when let go. Rarely used, so a hold is fine.
3. The ammo panel then names them ("LT + D-pad down Underbarrel grenade"), in split screen by each player's controller.

**A third one is missing: quick melee** (Y or the side button on a PC, its own button on a phone). Many shooters have it on
R3. If the owner wants that: R3 melee, hold R3 third person, and the fire mode goes to a hold of X, where the first press
would still reload. Recommendation: decide it in the same question, as it moves R3.

## On a phone

One more round button, **Alt**, only while one of the six guns is in hand: named by what it does in a word ("Grenade",
"Both"), with the rounds left, grey at none or while it cools down. Held and dragged like Fire, so it aims too. Its place:
between Dodge and Melee, above them, mirrored left-handed; to be measured at every button size before it is built. The
fire mode: a tap on the mode's name in the ammo panel would be under the finger size we keep (44 px), so it needs the
panel's whole width as its button, only with those two guns. No other button.

## What GPT adds (with the lead, 13:41 UTC)

GPT recommends the proposal as it stands (R3's tap stays the camera). And: **while aiming, D-pad down must never ask for a
respawn, also when the gun in hand has no second trigger.** To be tested with it: both orders of letting go (LT first, the
d-pad first) and the toggled aim.

## Cost

Small each: `input.ts` with `padInput.test.ts`; `touchControls.ts` with the `mobile` flow; the hints. One menu or HUD round.
