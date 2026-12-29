# RELOAD-FEEL, both halves together (trial join, never a candidate)

`proto/reload-both`: main ec954bde3, lane B's `wip/reload-feel` bd018ea27, lane A's `wip/reload-feel-20261229` 8e0a7dc26.
Stepped tick by tick, neutral house. One view was stepped on the join before (lane B 77c4de5e3, lane A 8b5b2b899; lane A's
reload files are the same in both), two views, cost and tests on this one. `one-view.png`, `two-views.png` (the second
player's reload starts 20 ticks after the first's).

- **Together:** bar, count and sound change on the prediction's own tick, for a rifle, a pistol, a shotgun, a revolver, a
  pair and guns without stages, in one view and in two. The rifle's magazine is seen home 3-10 ticks after the count, its
  bolt is pulled with the bolt sound; shells and rounds reach the port as each counts.
- **Broken off** (fire, sprint, swap, melee, use): count, bar and sound stop at once, the hand comes back over 7-10 ticks.
  After a swap nothing is left over.
- **Cost, 64 players, Chaos, St. Jasper's, High** (draw calls left out, arms taking turns in one match, 32 spans of 6 s), per frame while reloading:
  motion +0.016 ms, panel +0.018 ms, sounds +0.006 ms, the browser's own layout and style work +0.09 ms. The whole frame's
  time doesn't tell the arms apart. No new shader at a first reload.
- **Not good: cutting the magazine loose** (`freeMagazine`), each time one of four guns is built for the first-person view
  (a copy, then its sharper copy; kept afterwards; each seat its own), three quiet runs on this machine: rifle 33-59 ms,
  burst rifle 16-70, battle rifle 11-63, desert carbine 12-25, all in one go.
