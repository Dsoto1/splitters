# COVER-DARK, played as it is (weapons session, 26 Dec, 15:55 to 16:15 UTC)

Page of `check/draw-round-9` d65d93084, Reduce flashing on, Mercy Ward start 20 at noon, 1280 × 720, every picture the
page showed (Chrome's screencast), judged by the flicker check's two lines: A half the view by 0.4 or more to 0.7 or
more, B 80 % of the view by 0.25 within 250 ms.

**Finding: on every way I played, the loading screen or the menu never comes over the bright view itself.** The pause
menu or the end board is there first, and what follows is under both lines. What does cross line B is the pause menu
opening and closing, each time a player pauses in a bright room.

| Way (Low) | Mean light | Line B's figure (limit 0.25) | |
|---|---|---|---|
| Pause menu opens | 0.45 → 0.03 | 0.26 to 0.30 darkening | over |
| **Pause menu closes** | 0.03 → 0.52 | **0.32 brightening** | **over** |
| Leave, from the pause menu | 0.035 → 0.040 | | under |
| Change map, from the pause menu's map list | 0.04 → 0.01 | | under |
| Restart, from the pause menu | 0.035 → 0.034 | | under |
| Match's end, the board comes up | 0.50 → 0.41 | | under |
| End board → loading (next match or mission) | 0.41 → 0.01 | | under (A just over 0.5 of the view darkening, not to 0.7) |
| End board → menu | 0.41 → 0.04 | | under |
| MapMaker opens the map first | 0.02 → 0.19 over 0.3 s | | under |
| Bright view → loading, nothing between | 0.45 → 0.01 | 0.28 darkening | over |

- On High the pause menu is under both, only just: 49 % of the view on closing, line A's limit is half.
- The last row and the two "End board →" rows are worked out from the pictures of both sides, not played through: the
  pictures stand for a cut in one step. The other rows are played.
- The last row's cut can only happen where a match is swapped with neither menu nor board up: online, when the host
  leaves or the connection drops. I haven't played those.
- An ease of 0.8 s puts the pause menu under both lines (opens: under; closes: 0.25 on the 40 % figure, under B);
  0.35 s does not (0.25 and 0.28).

`routes.jpg`: bright view, paused, resumed; end board twice; the map list; the menu; MapMaker; the loading screen.
