# The lead's look at the study, and a formula that keeps the hue

Lane B's lead, 23 December 2026, on the three sheets one folder up. **Not ready for the owner yet:** on High the barrel's glow is olive yellow at
noon and plainly so at night (Medium: orange), and the camp fire's foot is greenish. Everything else in the proposal is right to look at: grenade,
launcher blast, wreck fire, portal, the grey smoke on all three levels, the fighter behind the smoke.

**Why it turns olive:** `min(was, …)` cuts each channel by itself. High's frame (exposure 1.05, ACES with its two matrices, power 2.2, contrast 1.15,
colour curves -12 and -20) turns orange towards yellow, and putting it back needs more red than 1. Red is cut, green isn't.

**What keeps it** (`frame.py` is that frame in numbers; its fire comes out at 198 164 99, the study measured 191 154 92 over a whole fire):

1. The frame's own formula turned round in place of a fitted curve: colour curves, contrast (two Newton steps), power 2.2, the output matrix's
   inverse, one square root a channel for the curve, the input matrix's inverse, divided by the exposure. About a dozen lines, no texture.
2. Aim at 0.82 of the colour: that is what High shows when 1 is written (white comes out at 211).
3. Too much for one channel: make the whole colour smaller, not that channel.
4. See-through light: its alpha is known, what lies behind isn't. Assume a grey of 0.2 as shown (G) and write
   `(back(0.82 * (a * t + (1 - a) * G)) - (1 - a) * back(0.82 * G)) / a`; for added light the same with `G + t` and the whole of G.

Tried in numbers on five lights, three alphas and four floors (`python3 mix.py .`), how far High is from Medium:

| | hue, mean (most) | colour, mean (of 255) |
|---|---|---|
| today | 5.0 (10.9) degrees | 30 |
| the study's formula | 5.1 (10.9) | 10 |
| 1 to 4 | **1.5** (14.1, a thin toxic cloud over a light floor) | 17, nearly all of it brightness (the 0.82) |

Computed, not drawn: no picture was made with it. The factor 0.82 can go up towards 1 where a colour has room, the cut keeps the hue.
