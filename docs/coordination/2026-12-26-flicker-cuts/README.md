# FLICKER-WHITE: cuts on three more maps, and the map screen open (weapons session, 26 December 2026, 07:30 UTC)

Build of `wip/spawn-on-mine` 63d7d2582's branch from 04:12 UTC, High graphics, one player, noon, Reduce flashing on, page clock stopped, 30 pictures a second,
judged by `WHITE_LIMITS` of `wip/flicker-lines` 9812d9e12: **A** half the view by 0.4 to 0.7 or brighter; **B** 80 % of the view by 0.25.

**Made on purpose as bad as it gets:** out of the darkest view found on the map into the brightest one (164 to 280 views a map, four directions at each start and pickup, so also with your
nose at a wall). A start's own facing was not looked at: how often this happens in play is not measured.

## At 640 × 360: nothing crosses a line
| Map | Respawn A / B | Killer's view, watching | Map screen, in the dark / before the brightest view | Round's start A / B |
|---|---|---|---|---|
| Halcyon Station | 18 % / 0.10 | under | 0 % / 0.00; 15 % / 0.00 | 16 % / 0.07 |
| Pump Tower | 0 % / 0.02 | under | 0 % / 0.00; 0 % / 0.00 | 2 % / 0.02 |
| Serene City | 9 % / 0.02 | under | 0 % / 0.00; 10 % / 0.00 | 21 % / 0.03 |

(A: share of the view that changes so, the line is 50 %. B: change of 80 % of the view, the line is 0.25.) The map screen was open this time, read from the page: 346 × 259 of 640 × 360.

## At 1920 × 1080: line B is crossed three times
The HUD's panels keep nearly their size, so on a small picture they cover much of the view, and 80 % of it can't change. On a real screen it can.

| Map | Respawn A / B | Map screen before the brightest view | Round's start A / B |
|---|---|---|---|
| Halcyon Station | 20 % / **0.28** | 16 % / 0.00 | 20 % / **0.25** (just over) |
| Serene City | 25 % / 0.20 | 20 % / 0.00 | 43 % / **0.27** |

Line A isn't reached anywhere; Serene City's round comes nearest (43 of 50 %). The rule of flashes a second passes in every one: it is one change. Pump Tower wasn't repeated at this size.
Left the frame before, right the frame of the change: ![Respawns at full size](respawns.jpg)

**The flicker check itself doesn't have this weakness:** it takes the game's picture with the darkening layers over it, without the HUD's panels. But none of its moments is a respawn or a round's start, so it can't see this.

## What it means
Both are cuts from one place to another, and white walls, not an effect. The rule in LOOK.md is written for every brightening, though, so as it stands it is broken there. Two ways:
1. **Ease the picture in** at a respawn and a round's start, with Reduce flashing on only, when the new view is much brighter: from the dark up over about half a second. The player is protected then.
   By sums, not built: 0 to 0.5 over 0.6 s is 0.21 in 250 ms, under B. Then a moment of its own in the check.
2. **Say in LOOK.md that B is for effects**, and cuts between places are only logged.

Recommendation: 1, since the setting is there for safety; first count how bright the starts' own facings are, as it may only happen at a few of them.
