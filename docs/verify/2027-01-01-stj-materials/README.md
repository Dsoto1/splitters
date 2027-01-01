# St. Jasper's dark joints (STJ-LOOKS a)

On by itself in matches on St. Jasper's, on Medium and High, on this branch (`wip/stj-looks-on`); `?perfoff=stjlooks` takes it off, with the baked
shade. Low and MapMaker are as they were. (The trial's switch was `?looks=materials`; it does nothing any more.)

![Before on the left, after on the right, High: Pryce at noon, stone steps at 17:00, a tiled room, a brick and timber room](joints.jpg)

The joints between stones and the seams between boards are darker, softly, in any light. They are found in the pictures the surfaces
already have, as the level loads: no new picture file, no extra draw, no extra texture lookup. Each surface is as bright on the whole as before.
Brick hardly changes; plain paint and plaster not at all.

## Tried and dropped

- **Steeper relief and more gloss.** Twice to seven times as much could hardly be told from today: most walls are lit evenly and reflect nothing.
  What did show was shimmer: on High the steeper relief alone changed 11 % more pixels on Pryce's stone as one walks, the gloss 21 % more on a tiled floor.
- **Relief borrowed for plain paint.** It looked like rough plaster.
- **Hard dark joints.** They looked strongest, and changed 42 % more pixels on Pryce.

## Shimmer

Pixels that change by more than 10 of 255 from one picture to the next (software drawing, one run each; two runs of today's version differ by up to about 3 %).

| Place | High, walking | High, turning | Medium, walking | Medium, turning |
|---|---|---|---|---|
| Pryce's stone | 6,824 to 6,604 | 4,846 to 4,972 | 9,481 to 9,155 | 7,410 to 7,444 |
| Limestone tower | 2,718 to 2,727 | 6,842 to 7,226 | 3,719 to 3,692 | 8,646 to 8,853 |
| Tiled floor | 28,091 to 28,171 | 771 to 723 | 26,771 to 26,488 | 840 to 809 |
| Chapel boards | 50,241 to 50,461 | 1,086 to 1,049 | 49,495 to 48,368 | 1,434 to 1,363 |

Faint changes (over 3 of 255) do rise, since the joints are there to be seen: Pryce 8 % walking and 12 % turning on High.

## Cost

- Load: about 0.2 s of work on this machine, in a plain script with as many pictures as the campus has.
- Picture memory: about 0.5 MB more on Medium and High.
- Frame time (software drawing, noon, two runs each, middle frame in ms, off against on): no slower on either preset.
  Medium: wall 827 and 859 against 838 and 840, green 978 and 1,020 against 990 and 1,013, entrance 810 and 853 against 813 and 823.
  High: 972 and 977 against 965 and 990, 1,074 and 1,080 against 1,061 and 1,089, 912 and 913 against 924 and 931. The same draws and shadow casters.

Not checked: a real graphics card, a phone, pictures on Medium.
