# "Only this copy", tried by hand (map format 80, 27 December 2026)

`wip/fixes-20261226-campaign` 10ce8eb88, its own build, served on this machine; Chromium with its software renderer. Pointer and
keys were moved by a script; every picture here was opened and looked at. The house is a test house of three bays by two.
What it does: docs/MAPMAKER_BLOCKS.md, 1.2 and 1.6.

## In MapMaker

- **The first change asks,** at the list it was picked in or beside the pointer: All 4 copies, Only this copy, Make unique. Nothing
  is changed until then; Esc calls it off and the list shows again what is.
- **Only this copy:** its window is a wall, the three others stay. The card says "This copy differs: 1 wall" with a Reset, a
  steady dot stands on its tag and in the outliner. The next wall and the floor's material don't ask again.
- **Its roof** greys Only this copy: "This changes its shape: change all 4 copies, or Make unique".
- **The Build tool and Change style** ask at the click. A style for all copies leaves the one with its own look and offers "Clear
  overrides too".
- No page errors.

![A window made a wall: the question, then the card with what differs; the Build tool's question and what it built](panel.jpg)

**On a narrow window** the question doesn't cover the wall one is about to change: 12 places tried (1440 x 860, 844 x 390 and 390 x 844;
from near and further off; at a click and at the card's list), no pixel of it over the wall in any, all of it in the window. While
it asks, the Build tool's own card at the pointer is hidden: on a phone that one stood over the window. (MapMaker's side panels
cover most of a phone held upright; they were folded first.)

![The question at 1440, 844 and 390 pixels](question.jpg)

## Two versions of the game

Main's build of today (85e55854a, format 79) and this one (format 80), one hosting, the other joining by code, over a hub on this
machine.

| Host | Joins | What happened |
|---|---|---|
| older | newer | Back in the menu before play: "This game's host runs an older version. Ask them to reload their page, or pick another game." Not in the host's match any more. |
| newer | older | Back in the menu before play, as before this change: "This game runs a newer map format (v80; yours reads up to v79). Reload the page to update, or pick another game." |
| newer | newer | Plays. Six walks, three of them with jumps: guest and host agree on where the guest stands to the millimetre each time. |

The older host in the newer page's games list: "Host on an older version", its button greyed and says "Older".

![The refusal both ways, and the games list](versions.jpg)

## What an edit costs

St. Jasper's in MapMaker, main 85e55854a against this branch (b54a1a0a3), the page's script slowed 2.5 times (about GitHub's
machines), `tools/perf/mapmaker-compare.mjs`, 4 passes of 6, in turn, nothing heavy beside it. The time to redraw after the step
was undone or done again, in ms, the middle one of 24 (of the 10th to the 90th in a hundred):

| Step | Main | This branch |
|---|---|---|
| An opening put on a one-bay house | 194 (165 to 247) | 197 (153 to 276) |
| The designer's Save, one copy | 242 (205 to 351) | 248 (202 to 346) |
| The designer's Save, ten copies | 424 (359 to 631) | 449 (364 to 605) |
| **A wall of one of the ten copies alone** | (not there) | **153** (141 to 229) |
| **The Save with five of the ten different** | (not there) | **432** (368 to 532) |

**The limit is 600 ms for the Save with ten copies; both are under it.** One copy's change costs less than a Save with one copy.

**The gate in CI will show a higher Save from here on, and that is the gate:** since St. Jasper's got seated buildings of its own
(26 December) `mapmaker-times.mjs` took the first of those for its test house, which has one copy. It saves its own ten again. On
this machine, slowed as above, main's own number with ten copies is 424 ms, against 242 with one.

A map of 100 linked copies (a hall bay of 12 by 8 m, two storeys), all alike and all different (three walls or openings of its
own each, no two the same); slowed the same way, two runs each:

| | All alike | All different |
|---|---|---|
| Opened | 10.0 s | 11.0 s |
| One copy's wall changed | 171 ms | 156 ms |
| The Save, all 100 redrawn | 824 ms | 1,058 ms |

There is no limit set for 100 copies; the Save of so many takes about a second on a slow machine. The file is 126 KB, 18 more
than with all alike.

## Not tried by hand

A host that loads its next map, or a guest whose line drops, between two versions: unit tests only (rejoinPolicy.test.ts). A real
touch screen: this machine has none; the phone's size only.
