# St. Jasper's baked shade (STJ-LOOKS b)

On by itself in matches on St. Jasper's, **on Medium only**, on this branch (`wip/stj-looks-on`); `?perfoff=stjlooks` takes it off, with the
dark joints. (The trial's switch was `?looks=shade`; it does nothing any more.) High is left as it is: its own corner shading already
does this, and the two together darken twice. Low is left out because walking at Pryce's entrance got 2.5 % slower. MapMaker is left
out, so nothing there can be out of date after an edit.

![Pryce's hallway on Medium, as today on the left, with the dark joints and the baked shade on the right](hallway.jpg)

Noon, the same exposure. Walls, floors and ceilings are softly darker where they meet. The shade is worked out from the map's boxes as
the level loads and kept in the level's corners: no picture, no extra draw, no texture lookup. Only things that stay put cast it.

**Where it shows:** pale walls indoors (the hallway, a brick room). Outdoors and on the chapel's dark boards it is slight.

Two older sheets, from before the last round (fd93adf2f1), Low above and Medium below; the hard edges over the arch in the second are gone since:
[the chapel](chapel.jpg), [the doorway and hallway](doorway.jpg).

## Cost (software drawing, this machine)

| Medium | Before | With shade |
|---|---|---|
| Level triangles, whole campus | 449,859 | 535,437 (+19.0 %) |
| The same as the game merges it, ground and all | 486,681 | 573,941 (+17.9 %) |
| Building the level, middle of 4 | 11.9 s (11.4 to 13.2) | 12.8 s (12.5 to 13.3) |
| Until the map can be played, middle of 4 | 117.8 s (110.7 to 121.0) | 112.3 s (110.8 to 117.5) |

The level's building takes about half a second longer, perhaps a little more; the runs spread too widely to say it closer. The round before, with the
shade worked out in one worker instead of two, was 12.5 s (12.2 to 12.8) against 13.1 s (12.8 to 13.1): 0.6 s. Against all eight runs without
it (middle 12.4 s) today's is 0.4 s. Whole loads aren't longer.

Walking at the entrance, the shade switched off, on and off again in turn within one page, four runs of 40 frames each; the middle frame of each run in ms.
Measured one round earlier, with 2018e3c759's cuts (+20.4 % triangles):

| | Off | On | Off again | On against off |
|---|---|---|---|---|
| Low | 666, 659, 665, 643 | 662, 662, 677, 682 | 657, 645, 659, 642 | +2.5 %; the two offs differ by 1.2 % |
| Medium | 877, 838, 856, 849 | 877, 851, 854, 865 | 858, 861, 879, 846 | +0.4 %, none that can be told |

So Low keeps today's look. Fewer cuts out of doors were tried for it first: they save under 1 % of the triangles, the rest are indoors.

## What changed in this round

- The wall over Pryce's arch is several flush blocks of different heights, each cut for itself, so the light between their corners
  differed along the edges they share. Where a wall goes on in another face, both are now held to a tighter measure there, short blocks
  get a cut near the ceiling too, and of two lines close together the one that matters stays.
- Coarser elsewhere to pay for it: walls 0.36 of the full shade (was 0.27), floors 0.08 (0.07), the open air 0.5.

## Flaw left

- The service building: thin upright streaks on one white wall, above the notice board.

## Shimmer

Measured before the last round, on Low and Medium. Pixels that change by more than 10 of 255 from one picture to the next, off to on (software drawing, one run each; two runs of the
same version differ by up to about 3 %). Nowhere more but for the tiled floor while turning, by 31 to 52 pixels; part of the drop is simply that the picture is a little darker.

| Place | Low, walking | Low, turning | Medium, walking | Medium, turning |
|---|---|---|---|---|
| Pryce's stone | 11,302 to 10,307 | 8,792 to 8,024 | 9,468 to 8,927 | 7,400 to 6,958 |
| Limestone tower | 4,649 to 4,037 | 10,495 to 9,414 | 3,708 to 3,401 | 8,657 to 7,880 |
| Tiled floor | 29,261 to 29,004 | 995 to 1,047 | 26,396 to 25,717 | 836 to 867 |
| Chapel boards | 51,936 to 50,272 | 1,714 to 1,563 | 49,015 to 46,309 | 1,396 to 1,296 |
| Pryce's hallway | 106,348 to 98,372 | 12,359 to 12,363 | 127,936 to 116,411 | 16,670 to 15,354 |

Brightness now, with the dark joints: Pryce's hallway 14 % darker, its doorway from outside 8 %, the chapel 5 to 6 %.

The flicker flows weren't run: they play their own maps, and this is on the campus alone. The shade stands still; nothing blinks.
Not checked: a real graphics card, a phone.

## The small room reflection on High: tried, dropped

One picture of the room round it (128 pixels a side, taken once), mirrored softly by walls and floors as strongly as their own shine says,
more at a flat angle. A throwaway build, switched off and on in one page; software drawing, three pairs each.

| Room | Frame, off against on | Pixels changed by more than 6 of 255 |
|---|---|---|
| Chapel | 740, 727, 741 against 752, 750, 750 ms | 0.3 % |
| Pryce's hallway | 1,391, 1,413, 1,421 against 1,400, 1,420, 1,444 ms | none to speak of |
| Service building | 609, 599, 607 against 630, 629, 629 ms | 0.1 % |

1 to 4 % slower, 6 to 10 s once in software to take the picture, and nobody would see it: the campus' boards, plaster and stone hardly shine.
Shinier surfaces would show it, but more gloss shimmered when it was tried (STJ-LOOKS a). The room's box was found by six rays and was too long in
the chapel, so a tidy one could mirror a little better placed; no stronger.
