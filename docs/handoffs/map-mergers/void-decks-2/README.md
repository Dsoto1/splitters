# Void Decks 2

[Void Decks](https://github.com/Dsoto1/splitters/tree/wip/map-void-decks/docs/handoffs/map-mergers/void-decks) with the planet its board shows. Nothing else changed: the same decks, walls, pads, starts and discs. The first file stays as it is. The draft is on no list.

**Wait with this file until the game you play has the Far Planet piece** (branch `wip/pieces-20261230`, not on main yet). A build without it doesn't know the planet.

## How to play it

You need [Void_Decks_2.cmap.json](Void_Decks_2.cmap.json) on your computer.

1. On the main menu, **MAPMAKER**.
2. **FILE**, then **Import file…**, and pick the file. The top bar now says Void Decks 2.
3. **FILE**, then **Save**, then **SAVE** in the window. It has its own id, so it stands beside Void Decks in the list and replaces nothing.
4. The small **▾** beside **PLAY TEST**: set Bots to **7 bots**.
5. **▶ PLAY TEST** (or F5). It opens in Disc Arena.
6. To leave: **Esc**, then **BACK TO MAPMAKER**.

![In front, from the high deck and the middle deck, High and Low](pictures.jpg)

## Checked (30 December, on 664682df56)

- The clicks above, once, in a built page on Low: imported, saved, played with 7 bots, landed from two pads, a disc thrown with the mouse hit off one wall, left, page loaded again, opened again. The script set the player at the pad and held a bot at the target. No page errors.
- In simulation, all 26 pads, the starts' sight lines and MapMaker's remarks come out word for word as in the first file. Two bot matches of 4 minutes: 68 and 68 knock-offs, 1 own fall each.
- The planet collides with nothing. It is seen from the high decks and at the edge of the view from the middle deck, not in every direction.
- File: format 80, 192 KB.

Not tried: the public site, a controller, split screen, a full match in the page. Frame time was not measured: this machine has no graphics chip.
