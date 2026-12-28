# HUD-IN-CTF: why the HUD costs ten times as much in Capture the Flag (core-feel, 21:45 UTC 12-28)

Branch `wip/hud-ctf` 40c61ff8a, one commit off main 1758f7774. St. Jasper's, 64 in Chaos, on our machine (Low, drawing
calls off).

**The line:** `minimap.ts`, `g.font = 'bold 9px sans-serif'`, for its labelled squares. Not `project` (its reads of
`clientWidth` were 0.02 to 0.35 ms, and are gone too).

- A canvas that sets a font first has the page bring its styles up to date, there and then.
- What it then found to do was large: a marker's new distance ("Escort · 189 m") replaced its text node. A node put in
  or taken out anywhere in the HUD has the page work out its `:has()` rules again and restyle all of it (213 to 219
  elements, 2.4 to 2.8 ms, against 0.1 ms for a marker that only moved).
- **What switches it:** whether the minimap draws a sign, not the flag's state. Team Deathmatch has no signs. CTF
  always has the two bases' (⌂). While the minimap is jammed it draws none: the HUD's piece is cheap (0.29 against
  0.52 ms) though the browser spends the same later. A flag taken makes the distances change more often, so it is dearer.

**The cure:** a changed text goes into the text node that is there (`domWrites.ts` `setText`; the markers, and the
objective's arrow, which wrote its distance every picture, changed or not). The canvas's width is kept until the
engine, the window or the canvas is resized (`view.ts`). `?perfoff=hudtext`, `?perfoff=hudwidth`.

Milliseconds a picture, both off → both on, turns of 5 s in one page load, running and turning, jammed turns left out:

| | HUD | pictures with HUD over 1 ms | the browser's styles, all of them |
|---|---|---|---|
| flag home | 0.43 → 0.30 | 12 % → 5 % | 0.36 → 0.17 |
| taken | 0.66 → 0.51 | 22 % → 8 % | 0.52 → 0.28 |
| dropped | 0.53 → 0.39 | 16 % → 7 % | 0.44 → 0.19 |
| taken, F3 up | 0.61 → 0.43 | 20 % → 8 % | 0.58 → 0.32 |

(Home with F3 up: 0.24 with the cure; no figure without it, one of its turns recorded no pictures and the others were jammed.)

**What stays:** a new line in the kill feed, and a power-up's or jammer's seconds, still put nodes in; those are the 5 to
8 %. **Not shown:** the owner's steady 1.6 to 2.0. Here it is every fourth or fifth picture that is slow, not nearly
every one; their next recording has to say how much of it is gone.

**The same HUD:** 40 points on the same pixel with one view, two views, the window and the canvas alone made narrower
mid-match; the marker's picture is the same byte for byte. 827 neighbouring tests pass; `hudAsks.test.ts` fails twice
without the cure.
