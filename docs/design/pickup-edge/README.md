# Pickup shadows at their edge, in the sun

Pictures only; this branch is never merged. Main's own ready build d9a44c17c (release `main-latest`, checksum matched), software rendering,
22 December 2026. Market Town, the crossbow on the open sunny town wall, four other pickups 10 to 35 m off. The pickup stays in its place, the
player walks away and back at 5 m a second; with two players the other one is 119 m off.

**Reach, popping, programs**
1. **Reach:** right in every case. The shadow goes at 24.0-24.2 m and is back at 19.8-20.0 m; the same on High and Medium, alone and for
   both players. Low has no ground shadows.
2. **Popping:** none I can see at the picture's own size, in six frames in a row. At 23 m the shadows make up 2 to 52 of 921,600 pixels. Nothing
   doubles (the pickups' own batch is never drawn beside its shadow mesh), nothing blinks.
3. **Programs:** none built, crossing the edge or staying inside.

| | Draw calls a frame, staying inside (12-18 m) | crossing (19-25 m) | of these in the shadow maps |
|---|---|---|---|
| Medium, one player | 177 | 184 | 54 / 55 |
| Medium, two players: first / second | 270 / 253 | 272 / 261 | 82 / 82 and 78 / 78 |
| High, one player | 375 | 383 | 165 / 167 |
| High, two players: first / second | 1,016 / 1,023 | 1,023 / 1,040 | 801 / 806 and 832 / 832 |
| Low, one player | 107 | 119 | 0 |

**Taken at the edge (23 m):** its shadow goes with it. On High 5 and 11 pixels still differed in the first runs; the check puts every pickup's
shadow away at once, and another pickup lay 2 m from the player. In a repeat made to place them there were none.
**Back at the edge:** a pickup that comes back while the player stands 20 to 24 m off has no shadow until they are within 20 m (the band's rule).

Sheets: `walk-<setting>-<players>.jpg`; each has the whole view, the same at its own size, the crossbow enlarged, and the six frames.
Not covered: a real graphics card, three or four players, other maps.
