# LAMP-FADE, option A in pictures (23 Dec 2026, prototype, never lands)

Today a lamp's light falls off with the square of the distance on people, guns, props and plants, but evenly to the lamp's reach on walls and ground. Option A gives everything the even fade.

- `lamp-night-dusk.jpg`: Diamond Park (night) and Runway Nine (dusk), Low, Medium and High.
- `lamp-roofed.jpg`: under a roof on Diamond Park, Runway Nine and Ironhold Prison, and Ironhold's yard, Medium.
- `lamp-brighter-than-wanted.jpg`: what gets brighter that shouldn't.

Each row: Today, Option A, Lamps off (their glass still glows, they throw no light). Pairs, one dark and one light character, stand 1, 3 and 6 m from the lamp's foot and 1 m past its reach; where a wall or another body hides one, it is missing. "Past reach" is still lit by the next lamp.

Mean lightness (L*, 0 to 100) of the people, all distances and qualities taken together:

| Place | | Lamps off | Today | Option A |
|---|---|---|---|---|
| Diamond Park, open | dark | 4.6 | 5.8 | 8.5 |
| | light | 29.4 | 30.9 | 38.8 |
| Diamond Park, roofed | dark | 2.8 | 5.4 | 6.3 |
| | light | 26.3 | 28.9 | 33.0 |
| Runway Nine, open | dark | 3.3 | 4.3 | 5.0 |
| | light | 32.9 | 33.9 | 35.2 |
| Runway Nine, roofed | dark | 4.9 | 8.0 | 10.2 |
| | light | 31.2 | 33.5 | 37.9 |
| Ironhold Prison, yard | dark | 3.2 | 5.2 | 6.1 |
| | light | 30.7 | 31.9 | 35.1 |
| Ironhold Prison, roofed | dark | 5.1 | 6.5 | 7.9 |
| | light | 24.5 | 26.0 | 29.8 |

Frame time, software renderer, one median each: from 8.8 ms less to 3.3 ms more, with no pattern: noise, so no cost shown and none ruled out. A graphics card was not measured.

Not done yet: two players on one screen, a daylight interior, plants, the flicker check with muzzle and blast light by people (Reduce flashing), warm-up counts.

Made with `tools/proto/lamp-fade-shots.mjs`.
