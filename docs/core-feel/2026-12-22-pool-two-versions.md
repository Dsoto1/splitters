# The pool fixes with two versions meeting, at 60 frames a second (core-feel, 09:46 UTC, 2026-12-22)

GPT's question (09:27): what the player sees when an older page meets a newer host, and the other way round, at a normal
frame rate. **Older** is main ec1602666, the last main without the fixes; **newer** has them (main 0a3a04951).

**How.** The page's own prediction, correction and smoothing (`LocalPlayer`, its `renderPos`) against a real `Match`, each
on its own version's shared code. 60 ticks and 60 drawn frames a second on a fixed clock, 100 ms each way, a snapshot every
second tick. The numbers are where the camera is drawn, frame by frame. This container can't draw 60 real frames a second,
so no real page was used; two real pages over a network are **not run**.

| Page → host | On the bottom (Iron Tide), jump held 2 s | At a ladder (Saltmarsh's dock), forward held 4 s |
|---|---|---|
| same version, either | no corrections | no corrections |
| older → newer | 1 correction (30 cm), eased over 0.1 s; swims up | 8 corrections (largest 51 cm), 2 of them drawn as a jump of over 20 cm, up to 53; climbs out |
| **newer → older** | 61 corrections; 1.1 cm down, 1.1 up, every frame; stays down | **110 corrections; 6.7 cm down, 5.3 up, every frame; stays in the water** |

- Newer → older is quiet 0.2 s after the key is let go. The player can't get out there, as before the fixes.
- **The smoothing can't help at a ladder:** corrections on a ladder are never eased (`smoothable`), and a new one comes with
  every snapshot. At the bottom they are eased, and 1 cm is left.
- A quick tap of jump on the bottom: newer → older 6 corrections, older → newer 1.
- A second ladder, a ship's on Iron Tide, was started too low to be reached: no corrections in any order, and it says
  nothing about ladders.

It takes a friend's match where one of the two has kept a page open from before the update, or a player's own Dedicated host
that hasn't been updated. The earlier look at a real host and page (docs/GUNPLAY_SPEC.md) ran at about 10 frames a second.
The run, its set-up and the reading: `2026-12-22-pool-two-versions/` (as text; they name this container's folders).
