# Aldergrove Hall: the turret's seam and the pale trim (31 December 2026)

Looked at only: **nothing is changed on this branch.**

## The seam
![Each view cut out and whole, High and Low, at 15:00 and 19:00, as it is (before) and with the trial](seam.jpg)

**What one sees:** hairlines down the turret, where its sides meet and where it meets the porch. They are lit where the stone beside them is dark: palest at dusk on Low, fainter at 15:00 on Low and High. From about 5 m to 16 m (the places tried nearest and at middle distance); from 30 m none was seen.

**The cause** is the piece's shape, not paint or placement: the turret is a ring of sixteen flat stones, each made 4 mm wider than its place (`packTiles2.ts`, Hall Tower Front, `ring`: `+ 0.004`). Some 2 mm of each stone's end stand out past its neighbour and catch the sun. Paint can't hide that and moving the piece doesn't either. The turret is part of the building, so it has no levels of detail: near and far it is the same shape.

**Trial** (one number, 0.004 to 0; not kept): the hairlines are gone in the views from 8 m and 16 m, and those between the sides from 5 m too. One line stays where the lowest storey meets the porch, seen from 5 m: a narrow strip of the turret's next side.

## The trim on Low
![High and Low, in sun and at dusk](trim.jpg)

How much lighter than the stone around them the bands are (0 to 255, the clearest band in the same strip of the same picture):

| | High, 15:00 | Low, 15:00 | High, 19:00 | Low, 19:00 |
|---|---|---|---|---|
| Front | 29 | 26 | 24 | 23 |
| Long wing | 16 | 16 | 16 | 16 |

(The front is in the sun at 15:00 and in shade at 19:00, the long wing in the sun at both.) The bands read on Low nearly as on High, so nothing is mended. What does look different on Low is the buttresses: without High's shading they melt into the wall, and their pale caps stand there as short white dashes (east side and long wing).

Software renderer. Not tried: a real graphics card, Medium, night.
