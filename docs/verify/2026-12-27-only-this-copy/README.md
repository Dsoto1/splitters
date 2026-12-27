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

## Not tried by hand

A host that loads its next map, or a guest whose line drops, between two versions: unit tests only (rejoinPolicy.test.ts). A real
touch screen: this machine has none; the phone's size only.
