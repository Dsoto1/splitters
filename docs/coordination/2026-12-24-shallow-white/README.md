# SHALLOW-WHITE: foam by the distance to the shore, before and after

Branch `wip/fix-shallow-white` 7d5fa1ea2. Both pictures of a pair come from the same page, camera, light and moment of the waves: "before" is the branch with every distance set to 0, which is the old sum (foam wherever the water is shallow). People and fires move between the two.

- **`boat.jpg`, Shingle Point's landing craft, inside and beside it.** Medium and High: the white sheet is gone and the sand shows; foam is left along the water's edge, and on High a thin line along the boat's sides. Low draws its water without foam and is unchanged. On Medium the boat's sides have no foam of their own: its depth is baked and doesn't know props.
- **`banks.jpg`.** The gentlest terrain bank `banks.ts` found with a clear view (Iron Coast, 13 cm a metre) and the steepest one it found below a waterfall's (Primeval Park, 64 cm a metre; a low wall stands in that view). I see no difference beyond the fire's: on the gentle one the water is already too deep for foam before 2 m. The flattest in any map is The Spillway's (12 cm a metre), not pictured.
- **`pillar-two-players.jpg`.** The Underdrain's pillars keep their foam on Medium and High. Two players on one screen both see the shallow clear.

An earlier cut (7c1671888) drew hard white bars at the hull on High; 7d5fa1ea2 tells what stands in the water by the water behind the point itself, with no extra texture reads.

Seen, not from this change (in both pictures): on High a dotted light line along the top of Primeval Park's wall, where water lies behind it.

## Cost

Shingle Point, 960×540, software drawing, 21 renders each, `COST=1 pairs.mjs`; before is main's `waterVisuals.ts` in the same tree.

| View | Draws | Median ms before | after | Range before | after |
| --- | --- | --- | --- | --- | --- |
| Medium, inside | 99 → 100 | 283 | 292 | 264-345 | 283-312 |
| Medium, beside | 50 → 51 | 297 | 258 | 267-325 | 248-317 |
| High, inside | 168 → 167 | 681 | 657 | 626-840 | 609-777 |
| High, beside | 105 → 105 | 548 | 678 | 524-798 | 626-743 |
| High, two players, inside | 371 → 371 | 681 | 725 | 613-817 | 668-869 |
| High, two players, beside | 291 → 291 | 611 | 686 | 581-761 | 563-818 |

Four of six medians are higher, High beside by 24 %. An earlier pair of runs of that same view went the other way (651 before, 502 after), so this machine can't settle a difference of that size. The code adds one number per corner of the water, a few sums per pixel, no texture read and no new program. The page's count of programs made so far (245-295) follows what the bots fire and says nothing here. A real graphics card has not measured it.
