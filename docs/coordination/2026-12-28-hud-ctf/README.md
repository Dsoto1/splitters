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

(Home with F3 up: 0.37 → 0.24, but only one clean turn without the cure: two were jammed, one recorded no pictures.)

**What stays:** a new line in the kill feed, and a power-up's or jammer's seconds, still put nodes in; those are the 5 to
8 %. **The owner's steady 1.6 to 2.0:** see the last paragraph of this part.

**The same HUD:** 40 points on the same pixel with one view, two views, the window and the canvas alone made narrower
mid-match; the marker's picture is the same byte for byte. 827 neighbouring tests pass; `hudAsks.test.ts` fails twice
without the cure.

**Was it F3 (the lead's question)? No, not here.** One page load, CTF, flag home, none of the three savings (`f3pace`, `hudtext`,
`hudwidth`): F3 up 0.70, 0.89, 0.92, 0.68 ms with 12 to 15 % of the pictures over 1 ms; F3 down 0.55, 0.34, 0.43, 0.38 with
8 to 19 %. F3 costs 0.3 to 0.4 in every picture, and the dear pictures do not become more: its text is written after the
minimap is drawn, so the page restyles it at the picture's end, outside the HUD's piece. No other element of the HUD is written
in every picture here either (counted), so the owner's nearly-every-picture is still open. What is left is the sign's own text on
a Mac (setting the font, or finding ⌂ in another font); a trace with style events inside that piece decides it.

**The owner's steady 1.7 ms: most likely this same cause (the lead's arithmetic, counted 23:10 UTC).** The dear pictures go by how often a
distance changes, not by the picture. The page held at 34 pictures a second, both savings off, distances counted as for somebody who runs
straight at 7 m/s: a new distance in 40 % of the pictures (15 a second), 45 % dear, HUD 1.19 ms. With the cure: a new distance in 51 %, 6 %
dear, 0.47 ms. In all fourteen turns without the cure that had two markers, the dear share lay from 1 point under to 9 points over the share with a new distance.
The owner's block (196 of 326 pictures, 60 %, some 20 a second at 34) needs about 20 changes a second. The most I saw was 19.5, two markers
together. So it fits, but it is not shown on their Mac: the next recording, with the cure in, should have few dear pictures left. If
not, look further. (The running was put into the distance's own sum; the player on the page kept meeting walls.)

## The count of "game" (21:50 UTC)

`game` is no part of its own: it is the page's own work less characters, effects, ragdolls, flames and the HUD
(`perfOverlay.ts` `frameSplit`). St. Jasper's, 64 in Chaos, TDM, a player who runs, turns and shoots, 2162 pictures on
our machine (Low, drawing calls off, main before STJ-HUD's landing plus its steps): **1.18 ms a picture**, a long tail:

| part | ms |
|---|---|
| shots and blasts drawn from the queue (`drain`: marks 0.05, blast 0.02, landings 0.04) | 0.165 |
| "what can I use here" (`usePrompt`, nearly all `pickUsable`, over the map's things every picture) | 0.12 |
| pickups 0.11, props' states 0.08, shots in flight 0.08, vehicles and turrets 0.08 | 0.35 |
| your own tick 0.06, others' steps 0.05, zones 0.04, `reconcile` 0.03, inputs 0.03 | 0.21 |
| some forty more, each under 0.025 | the rest |

Nothing reaches 0.2 ms, so by the rule nothing is built. The owner's 2.3 was not reproduced: their recording can't say
more than the sum, so this is the same list on another machine. The one easy piece is `pickUsable` (about 0.1).
