# The glow on a fighter's body: four small faults put right (GLOW-STAYS, OWN-GLOW, SEE-THROUGH-STAYS)

Core-feel session, 25 Dec 2026. `wip/fix-glow-stays` 11d2c2f2d, four commits; joined in drawing round 4 (`wip/draw-round-4` 5bcc5b037), on main since 13:06 UTC 12-25 (692049b8a). **Before** is main c986655dc, **now** is the joined round, two pages built from the same files.

| | before | now |
|---|---|---|
| **Killed with Overdrive on, or just after coming in** | the body on the ground went on glowing until the round ended | it lies there unlit |
| **Overdrive's gold** | stood still at one strength | swells gently, as it was meant to (0.8 times a second; with Reduce flashing it holds still) |
| **A power-up picked up under the spawn shield** | the shield's blue went out at once | both show |
| **A cloaked Shade or a Phantom killed** | fell almost invisible (6 or 12 % drawn), and the next fighter in that body could start out see-through | falls solid, and the next one is solid |

## On the body, alive

One enemy bot, 2.8 m in front of a still camera, the glow's clock held at three moments of its swell; High, then Low.

![Overdrive at three moments of its swell, before and now, High](overdrive-high.jpg)

Before, one gold at all three moments (`#594614`). Now `#524013`, `#6A5318`, `#83661E`: a little under the old gold at its low, half as strong again at its high.

![Shield and power-ups together, before and now, High](shield-high.jpg)

Shield and Speed: before Speed's blue alone (`#134B59`), now both (`#1A5A6E`). Shield and Overdrive: before Overdrive's gold alone, now both, and swelling (`#594E27` to `#8A7532`). A shield alone and a bare body are the same as before.

![Overdrive, Low](overdrive-low.jpg)

![Shield and power-ups, Low](shield-low.jpg)

![Overdrive with Reduce flashing on, at the same three moments, High](calm-high.jpg)

With Reduce flashing on, Overdrive holds one steady gold (`#6A5318`) at all three moments; so does shield and Overdrive together (`#71612D`).

## Killed while nearly invisible

The bot killed while cloaked or Phantom, then the next life in the same body. "Falling" is the first picture after the kill, "lying" is 6 s later.

![A cloaked Shade and a Phantom killed, before and now, High](ghost-high.jpg)

Before, only the rocket launcher lay on the grass, the body beside it 6 % (Phantom 8 %) drawn. Now the body lies there whole. The next life: before, the Shade's still see-through as it came in; now solid from the start.

![The same on Low](ghost-low.jpg)

## Creatures

![The imp and the puglin before and after, with nothing on, with Overdrive and under the spawn shield, High](creatures.jpg)

The imp and the puglin are the same before and after: their eyes shine in their own white whatever they carry, and a creature's body takes no power-up colour, before or now (CREATURE-GLOW on the bug list). Only the shield's ring on the ground, which turns, stands differently from picture to picture. The two small pink bits in the air are on both pages, in every picture from this place; they belong to the glow of loot on the ground (`ground_loot_vfx`). (Since 26 Dec a creature's body does take the colours: [CREATURE-GLOW](../2026-12-26-creature-glow/README.md).)

## The flicker check

The flow that holds Overdrive (`flashing5`, moment `powerups`: Overdrive's gold and Phantom's shimmer coming on, 2.6 m in front, by day) passes on the joined round, Reduce flashing on and off: every frame of two seconds recorded each time, no flash, general or red; at most 3.5 % of the picture changed from one frame to the next.

## Tests

`bodyGlow.test.ts`: 18 tests on the game's own update, hand-over and pool; before the changes 2, 4, 10 and 1 of them fail.
