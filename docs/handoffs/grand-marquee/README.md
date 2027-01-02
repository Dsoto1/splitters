# Grand Marquee: first pass

The owner's words: a 1930s Art Deco picture palace, still standing and working in the 1950s. A polish, not a rebuild. Layout, starts, flags, hills, pickups, modes, doors and the 20-second screening stay.

- `today-marked.jpg`: today's map (revision 15) with what would change, by number. Brightened; High, software.
- `glow-colour.jpg`, `glow-colour.patch`: a fault in the renderer, below.

## Before (revision 15 on main 3c23b4c12)

Draws / milliseconds a frame, one and two players. The times are software and only good for comparing.

| Place | Low, 1 | Low, 2 | Medium, 1 | Medium, 2 | High, 1 | High, 2 |
| --- | --- | --- | --- | --- | --- | --- |
| street | 138 / 600 | 276 / 883 | 178 / 700 | 334 / 1033 | 179 / 800 | 351 / 1050 |
| booth | 133 / 700 | 266 / 1067 | 178 / 817 | 332 / 1266 | 190 / 966 | 383 / 1283 |
| lobby | 118 / 767 | 238 / 1050 | 169 / 867 | 305 / 1200 | 187 / 983 | 375 / 1233 |
| stairs | 82 / 600 | 166 / 817 | 127 / 683 | 228 / 917 | 137 / 833 | 271 / 1033 |
| concessions | 114 / 717 | 224 / 983 | 160 / 817 | 290 / 1116 | 177 / 933 | 345 / 1167 |
| stalls | 102 / 817 | 194 / 1167 | 146 / 917 | 258 / 1317 | 163 / 1017 | 309 / 1283 |
| balcony | 103 / 833 | 206 / 1167 | 145 / 917 | 264 / 1333 | 163 / 1050 | 319 / 1333 |
| under | 97 / 733 | 206 / 900 | 143 / 850 | 267 / 1100 | 158 / 983 | 319 / 1117 |
| pit | 114 / 716 | 238 / 1000 | 157 / 800 | 302 / 1133 | 163 / 917 | 331 / 1133 |
| stage | 125 / 733 | 252 / 1050 | 179 / 833 | 329 / 1217 | 186 / 933 | 375 / 1233 |

**Ways out** (`ways-out.ts` with my fix for crouched starts; normal body, jump 1.15, size 0.78): nobody gets outside. In all three the yard walls can be jumped from cars, bins and low things along the street, and some roofs lead there too. Behind them is a strip about 4 m wide all round the map, from which the match sends a player back.

## Glowing paints lose their colour

Every light strip, the canopy and the screen show as blue and white stripes, whatever colour the map gives them; the sign's tower should run from red to violet. In `mapMeshes.ts` a glowing paint's colour and its picture are added together, reach full brightness and so leave only the picture. Without the one line in the patch the colour shows (right half of `glow-colour.jpg`). "Light Panel" has stripes drawn in, so they stay. Eight other maps use it, Neon Galleria most (74 blocks); I have not looked at those, and the patch would change how they look. Grand Marquee doesn't need it: the plain glowing paints already have the right colours.

## Pieces

- **Blocks** in brass, black marble, plaster, gloss paint, carpet and the plain glowing paints (Lamp Glow, Red Beacon, Neon Tube, Glow Trim): most of it. Blocks of one paint are drawn together.
- **MapMaker's neon sign** for the lettering: GRAND MARQUEE, TICKETS, a title board, SWEETS, DRINKS.
- **From our kit:** Club Chair, Club Sofa, Round Side Table, High Bar Stool, Split-Leaf Plant, Drink Station, Bakery Stand, Long Curtains.
- **New kit pieces:** none planned.
