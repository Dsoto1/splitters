# St. Jasper's baked shade on trial (STJ-LOOKS b)

Off. `?looks=shade` turns it on, in matches on St. Jasper's, on Low and Medium. High is left as it is: its own corner shading already
does this, and the two together darken twice. MapMaker is left out, so nothing there can be out of date after an edit.

![The chapel, before on the left, with baked shade on the right; Low above, Medium below](chapel.jpg)
![Pryce's doorway and hallway, the same way](doorway.jpg)

Noon, the same exposure. Walls, floors and ceilings are softly darker where they meet. The shade is worked out from the map's boxes as
the level loads and kept in the level's corners: no picture, no extra draw, no texture lookup. Only things that stay put cast it.

**Where it shows:** pale walls indoors (the hallway, a brick room). Outdoors and on the chapel's dark boards it is slight.

## Cost (software drawing, this machine)

| | Before | With shade |
|---|---|---|
| Level triangles, whole campus | 449,859 | 542,791 (+20.7 %) |
| The same with the ground merged in | 486,681 | 579,613 (+19.1 %) |
| Geometry memory, Low / Medium | 437.6 / 560.3 MB | 448.1 / 573.9 MB |
| Building the level, Low, middle of 4 | 11.5 s | 11.9 s |
| Building the level, Medium, middle of 4 | 12.3 s | 12.8 s |
| Until the map can be played, Low, middle of 4 | 99.5 s (98.1 to 101.9) | 100.8 s (99.4 to 103.7) |
| Until the map can be played, Medium, middle of 4 | 114.7 s (113.2 to 118.1) | 114.2 s (109.8 to 118.7) |

About 1.1 s of work, in a worker beside the loading of pictures. Whole loads of the same version differ by 4 to 9 s, so half a second
cannot be told from them; the level's own building step says 0.4 to 0.5 s.

Frame time, middle frame in ms, two runs each, off against on:

| | Low | Medium |
|---|---|---|
| Wall | 632, 661 / 640, 669 | 895, 880 / 896, 885 |
| Green | 768, 804 / 779, 788 | 1,075, 1,048 / 1,087, 1,057 |
| Entrance | 630, 667 / 634, 659 | 928, 876 / 884, 857 |
| Entrance, walking | 653, 684 / 682, 704 | 931, 879 / 915, 888 |

Level within the runs' own spread, but for walking at the entrance on Low: 29 and 20 ms more, about 4 %. The same draws and shadow casters.

## Flaws left

- Pryce's hallway: a straight soft edge at both ends of the wall over the arch.
- The service building: thin upright streaks on one white wall, above the notice board.

## Shimmer

Pixels that change by more than 10 of 255 from one picture to the next, off to on (software drawing, one run each; two runs of the
same version differ by up to about 3 %). Nowhere more but for the tiled floor while turning, by 31 to 52 pixels; part of the drop is simply that the picture is a little darker.

| Place | Low, walking | Low, turning | Medium, walking | Medium, turning |
|---|---|---|---|---|
| Pryce's stone | 11,302 to 10,307 | 8,792 to 8,024 | 9,468 to 8,927 | 7,400 to 6,958 |
| Limestone tower | 4,649 to 4,037 | 10,495 to 9,414 | 3,708 to 3,401 | 8,657 to 7,880 |
| Tiled floor | 29,261 to 29,004 | 995 to 1,047 | 26,396 to 25,717 | 836 to 867 |
| Chapel boards | 51,936 to 50,272 | 1,714 to 1,563 | 49,015 to 46,309 | 1,396 to 1,296 |
| Pryce's hallway | 106,348 to 98,372 | 12,359 to 12,363 | 127,936 to 116,411 | 16,670 to 15,354 |

Brightness, on the whole: Pryce's hallway 13 to 15 % darker, the stone outside 5 to 8 %, the chapel's boards 2 to 5 %.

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
