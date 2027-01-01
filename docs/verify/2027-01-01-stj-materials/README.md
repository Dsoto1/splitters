# St. Jasper's dark joints (STJ-LOOKS a)

On by itself in matches on St. Jasper's, on Medium and High, approved by the owner on 1 January 2027; `?perfoff=stjlooks` takes it off. Low and MapMaker are as they were. (The trial's switch was `?looks=materials`; it does nothing any more.)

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

Pixels that change by more than 10 of 255 from one picture to the next, joints on against off, switched in one page (software drawing). Off twice gives
the same number to the pixel, so every difference here is the joints'.

| Place | High, walking | High, turning | Medium, walking | Medium, turning |
|---|---|---|---|---|
| Limestone tower, four places | -1.1 to +0.3 % | -0.2 to +0.9 % | -1.2 to -0.2 % | -0.9 to -0.3 % |
| Pryce's stone, three places | -3.4 to +1.3 % | +0.4, +1.1, +2.5 % | -3.8 to -2.0 % | -1.0 to 0 % |
| Tiled floor | -0.4 % | -1.5 % | -0.4 % | -0.9 % |
| Chapel boards | -0.3 % | -1.6 % | -0.2 % | -1.5 % |

The first form of the joints (9a4fae2e9c, the picture above) changed 2 to 5 % more on the tower and 3 to 9 % more on Pryce's stone while turning on High. So
the dark of the two stones' joints is twice as wide now and a little deeper (`wide` in surfaceLook.ts); side by side they can hardly be told apart. Wood, tiles
and brick are as they were.

## Cost

- Load: about 0.2 s of work on this machine, in a plain script with as many pictures as the campus has.
- Picture memory: about 0.5 MB more on Medium and High.
- Frame time (software drawing, noon, two runs each, middle frame in ms, off against on): no slower on either preset.
  Medium: wall 827 and 859 against 838 and 840, green 978 and 1,020 against 990 and 1,013, entrance 810 and 853 against 813 and 823.
  High: 972 and 977 against 965 and 990, 1,074 and 1,080 against 1,061 and 1,089, 912 and 913 against 924 and 931. The same draws and shadow casters.

  Walking at Pryce's entrance with the final joints, off, on and off again in turn within one page, four runs of 40 frames each, mean of the middle frames in ms:

| | Off | On | Off again |
|---|---|---|---|
| Medium, one player | 1,029 | 972 | 990 |
| Medium, two players | 1,677 | 1,763 | 1,598 |
| The same, measured again | 1,548 | 1,593 | 1,644 |
| High, one player | 1,101 | 1,101 | 1,054 |
| High, two players | 1,485 | 1,489 | 1,508 |

  The machine was uneasy that hour: off against off differs by up to 5 %. Medium with two players read slower at first and, measured again, lies
  between the two offs. So: no slower anywhere that can be told.

![Medium, without the joints on the left, with them on the right](medium.jpg)

Not checked: a real graphics card, a phone.
