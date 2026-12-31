# Aldergrove Hall: the turret's seam and the pale trim (31 December 2026)

**The seam is mended** (the lead's word, 31 December); the trim and the buttresses stay as they are.

## The seam
![Each view cut out and whole, High and Low, at 15:00 and 19:00, as it is (before) and with the trial](seam.jpg)

**What one sees:** hairlines down the turret, where its sides meet and where it meets the porch. They are lit where the stone beside them is dark: palest at dusk on Low, fainter at 15:00 on Low and High. From about 5 m to 16 m (the places tried nearest and at middle distance); from 30 m none was seen.

**The cause** is the piece's shape, not paint or placement: the turret is a ring of sixteen flat stones, each made 4 mm wider than its place (`packTiles2.ts`, Hall Tower Front, `ring`: `+ 0.004`). Some 2 mm of each stone's end stand out past its neighbour and catch the sun. Paint can't hide that and moving the piece doesn't either. The turret is part of the building, so it has no levels of detail: near and far it is the same shape.

**The mend:** 0.004 is 0. The stones meet at their outer corners and overlap behind them.

![The turret from 16 m at 19:00, High, cut out and enlarged: before, now](close.jpg)

![Near (5 m), from 16 m, inside looking west, east and down, and the ground at its foot; each before and now](after.jpg)

- **From outside,** 5 and 16 m, 15:00 and 19:00, High and Low: the lit hairlines are gone, and so are dark dashes on the sunlit side.
- **No pinhole:** from inside the turret, looking east and down, at most 34 of 345,600 points are clearly brighter than before (High, 15:00), single ones along the joints' edges, none of them sky or sun. No line of sun on the ground on the side looked at.
- **No more shimmer:** stepping aside 1.3 cm at a time, eleven pictures, the picture flickers no more than before in any of eight cases (near and from 16 m, both hours, High and Low): 0.1 to 8 % less.
- **Test:** `packages/shared/test/turretSides.test.ts`: no stone stands out past the next (fails on the old shape), and lines through every joint, straight and aslant, meet at least 10 cm of stone.
- **Left:** the line where the lowest storey meets the porch, seen from 5 m. It is not a stone's end but a narrow strip of the turret's next side, really there.

The piece stands on St. Jasper's and on the coverage map only. ("seam.jpg" is the trial's sheet, made before the change was kept.)

## The trim on Low
![High and Low, in sun and at dusk](trim.jpg)

How much lighter than the stone around them the bands are (0 to 255, the clearest band in the same strip of the same picture):

| | High, 15:00 | Low, 15:00 | High, 19:00 | Low, 19:00 |
|---|---|---|---|---|
| Front | 29 | 26 | 24 | 23 |
| Long wing | 16 | 16 | 16 | 16 |

(The front is in the sun at 15:00 and in shade at 19:00, the long wing in the sun at both.) The bands read on Low nearly as on High, so nothing is mended. What does look different on Low is the buttresses: without High's shading they melt into the wall, and their pale caps stand there as short white dashes (east side and long wing).

Software renderer. Not tried: a real graphics card, Medium, night, the ground on the turret's shaded side.
