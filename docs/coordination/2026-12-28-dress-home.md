# Dress room gets the home pieces back

28 December 2026, lane A, St. Jasper's helper session, on `wip/dress-home-20261228`: Helper 3's *Dress room in any room* (5cb4ce3e6) with the home kit (`wip/kit-home-20261228`) merged in. It lands after both.

When the old packs' models left Dress on 23 December, fifteen kinds of rooms went without something ([that page](2026-12-23-old-packs-out-of-building.md), section 4). Our own pieces for it are in the home kit now ([page](2026-12-28-home-interiors.md)), so the recipes name them. **Only recipe lines changed** (`packages/shared/src/map/dressing.ts`), and every piece added is ours (`kit.*`). Rooms already dressed on maps stay as they are.

![One room of each kind](2026-12-28-dress-home/sheet.jpg)

## What each kind of room gets

Averages of 50 rolls in a small (8 × 8 m) and a large room (16 × 16 m), two doorways and a window. The shares say in how many of the rooms the piece stood.

| Room | New | Pieces, small | Pieces, large | In small rooms | In large rooms | The same roll as before gives |
|---|---|---|---|---|---|---|
| Dining | long table and small fireplace among the choices | 9.1 → 10.1 | 19.9 → 21.3 | small fireplace 26 %, long table 14 % | small fireplace 54 %, long table 24 % | another room |
| Living | small fireplace among the choices; a palm in a corner | 10.4 → 10.2 | 16.0 → 15.9 | small fireplace 14 % | large palm 78 %, small fireplace 22 % | another room |
| Bedroom | coat stand by the door | 6.3 → 7.0 | 15.3 → 16.3 | coat stand 72 % | coat stand 100 % | everything but a wall shelf, which may hang elsewhere, and gains |
| Office | coat stand by the door | 8.9 → 9.4 | 32.1 → 33.1 | coat stand 62 % | coat stand 100 % | everything but a wall shelf, which may hang elsewhere, and gains |
| Classroom | coat stand by the door | 14.5 → 15.2 | 46.8 → 47.7 | coat stand 66 % | coat stand 100 % | everything but a wall shelf, which may hang elsewhere, and gains |
| Library | the long table in one piece in place of two tables end to end; the reading corner on the round rug | 9.3 → 8.5 | 32.2 → 32.7 | round rug 12 % | round rug 100 %, long table 60 % | another room |
| Storage | an open carton or two at the walls | 6.8 → 7.5 | 19.9 → 21.9 | open carton 74 % | open carton 100 % | everything it had, and gains |
| Bar | crates of bottles near the counter, speakers | 13.8 → 14.8 | 35.7 → 39.7 | speaker 68 %, crate of bottles 32 % | crate of bottles 100 %, speaker 100 % | everything it had, and gains |
| Chapel | candles at both ends of the altar | 7.1 → 9.1 | 24.1 → 26.1 | candles 100 % | candles 100 % | everything it had, and gains |
| Armoury | the long table among the choices; a first aid case on the wall | 4.7 → 5.4 | 12.7 → 13.5 | first aid case 68 % | first aid case 100 %, long table 36 % | everything it had, and gains |
| Lobby | a palm, the round rug, a coat stand by the door | 7.1 → 7.2 | 12.8 → 13.8 | coat stand 62 %, round rug 6 % | round rug 100 %, coat stand 100 %, large palm 48 % | another room |
| Conference | the long table among the choices; speakers in free corners | 12.0 → 12.5 | 16.3 → 16.6 | speaker 76 %, long table 24 % | long table 24 %, speaker 18 % | everything it had, and gains |
| Crypt | candles in two sizes at the walls | 4.3 → 5.5 | 12.0 → 15.0 | candles 56 %, larger candles 48 % | larger candles 74 %, candles 68 % | everything it had, and gains |
| Conservatory | a palm in a corner first; the round rug | 6.3 → 6.3 | 12.2 → 13.9 | round rug 28 % | large palm 100 %, round rug 28 % | another room |
| Parlour | small fireplace among the choices; the round rug | 8.3 → 8.3 | 14.8 → 15.1 | round rug 50 %, small fireplace 24 % | round rug 50 %, small fireplace 48 % | another room |

**The other ten kinds stay as they were, prop for prop:** kitchen, bathroom, warehouse, barracks, lab, shop, workshop, prison cell, server room, shrine (test `dressingKept`; its record is written anew for the fifteen).

## Checked

- **2,500 rooms** (25 kinds, 50 rolls, small and large): nothing within 1.5 m of a doorway or 0.9 m of a window, nothing in a wall, and bots still walk from one doorway's room to the other's through every room. Dress keeps a lane 2 m wide free of whatever one can't walk through, as before.
- **The coat stand, the palm, the candles, the rug and the first aid case are walked through,** like Dress's lamps and plants: they cost nobody a way and give no cover.
- **Time:** 5.0 ms a room on average (5.0 before), 37 ms at most, measured on this machine. Far under the 600 ms.
- The Dress tests, the test that nothing names a retired piece, typecheck, content check.
- Every picture opened. Two lines changed because of them: the coat stand is placed before the shelves on the wall (it poked into one), and a conference room's speaker goes into a corner (one stood squeezed behind the chairs).

**Worth knowing:** the palm is 2 m wide, so a small room with two doorways and a window has no corner for it; with one doorway it has. A small library had no table in 32 % of the rolls before and has none in 36 % now.

**Not tried:** MapMaker's own card by hand, the browser flows, the whole unit suite, a phone.
