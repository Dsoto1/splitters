# DOOR-PROMPTS: hints that name the button you see, and "Keep open"

Base: main `573d828936`. Two patches, to be applied in order with `git am`. Nothing in `maps/`, no change to what the host sends.

| Patch | What it does |
|---|---|
| `0001-Hints-name-…patch` | Touch: the hints name the on-screen button |
| `0002-A-door-told-…patch` | A door told to shut that waits for somebody says **Keep open** |

**Checked:** type check clean. All 150 test files the change touches pass (1,791 tests, `pnpm test:changed`). Three tests are new or changed; all three fail without the mends. On the built page: a phone-sized screen (844 × 390), Low, tapped with a finger. No CI check, no browser flows run.

## 1. Touch

The hints name the on-screen button while a finger was used last. A key, a mouse, a trackpad or a controller takes them over at once, and the next tap takes them back. Typing in a text field doesn't count as playing with keys. A laptop with a touch screen has no on-screen buttons, so it keeps its keys.

Before, a tap after using a controller left the controller's names standing, because the on-screen buttons hold back the event the page listened for. That is mended too.

### Every hint that changes on a phone

| Hint | Before | Now | Picture |
|---|---|---|---|
| Use prompt: doors, buttons, vehicles, ziplines, supplies | F | USE | 1, 2 |
| "Jump out (… or …), then … to open your parachute" | F, Space | Use, Jump | 4 |
| Vehicle on its side, "Flip back" | Space | Jump | not seen: I could not get one to lie on its side |
| "Open your parachute (…)" | Space | Jump | 2 |
| "Parachute: steer with …" | WASD | the pad | 2 |
| "Gliding: … faster, … slower" | W, S | Pad up, Pad down | 4 |
| "Zipline: … or … to let go" | Space or F | Jump or Use | read on the page, no picture |
| Class ability, "SENTRY READY (…)" | G | Throw | 2 |
| "You lead a fireteam of 4 · …" | hold B for orders | tap Orders to command them | 3 |
| "Spectating · …", and the line when nobody is left to watch | J | tap Join / Join | 3 (the first) |
| Roulette, next character | R: reroll | Reroll | 3 |
| Roulette, streak pick | Press 1, 2 or 3 (or click) · R: reroll the three | Tap a card | 3 |
| Bomb line that names Use | F | Use | 4 |
| Hostage and charge lines that name Use | F | Use | not seen: same function as the bomb's |

On a tablet with a keyboard, the weapon panel (Reload, Aim, Throw) and the line under whom you watch now follow the same rule. They named the touch buttons whatever was used.

**Still a key on a phone, as before, because no button does it:** the vehicle camera (H, seen in picture 2), the numbers on the weapon wheel, and the tooltips for switching team.

The tutorial, the tips and the controls card have touch words of their own and don't change.

## 2. "Keep open"

The page already knew: the host says when a door is told to shut, and the page notes whether it has begun to. So nothing new is sent.

- Somebody in the doorway, door told to shut: **Keep open**. The next press does that, and the prompt goes back to **Close**.
- Once they step out it shuts and says **Open**.
- A door that shuts at once never shows Keep open, not even for one tick (tested tick by tick).
- A door stopped halfway by somebody stepping in says **Open**, as before: the press opens it again.

The test runs a real match of two, feeds what the host sends to two pages, and reads both prompts. Each player of a split screen uses the same function. I did not open a split screen or a second browser for it.

**One case the page can't know:** somebody who joins while a door is already waiting sees Close until that door next moves or is pressed. The host sends only how far the door is open. Mending that needs a change to what is sent, so I left it.

## 7. The minimap at the red chapel (reading only)

It is the same on main and on `f0cd4163d2`.

The minimap draws no roofs. It draws floors whose top is below **1 m** and walls and solid things that start below **1 m**, measured from the map's zero and not from the ground there (`minimap.ts`, `setMap`). The chapel stands on raised ground, and its lowest piece is at 2.4 m. So all 197 pieces I counted in and around it are too high: none is drawn.

Any building whose floor is 1 m or more above zero is missing in the same way, on any map. A cure would measure from the ground under each piece; I have not tried one.

## Found on the way, nothing changed

1. **A class ability can't be used by touch without a grenade.** The hint says Throw, but the Throw button shows only while you hold a grenade (`touchContext` in `session.ts`). Picture 2, bottom right.
2. **Roulette's Reroll button can't be tapped on a phone.** The layer that turns the view lies over it, and the tap did nothing. The cards of the streak pick do work.
3. **Roulette's death screen overlaps itself on a phone:** the damage line lies over the next character's name, and the watch buttons over their own box (picture 3).
4. **The parachute lines show USE in front, but that button isn't there** and Use does nothing then. With a keyboard the F there is just as wrong.

## Pictures

1. `1-door.png`: Open, Close, Keep open (standing in the doorway), and F after a key was pressed.
2. `2-ride-fall-zip-class.png`: vehicle, driving, falling, parachute, zipline, class ability.
3. `3-other-hints.png`: Roulette's reroll and streak pick, leading a fireteam, spectating.
4. `4-glide-plane-bomb.png`: gliding, in a plane, carrying the bomb.
