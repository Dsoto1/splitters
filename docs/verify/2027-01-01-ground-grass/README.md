# St. Jasper's lawns (GROUND-GRASS)

On by default in matches on St. Jasper's only (owner, 2026-12-31). `?perfoff=groundgrass` brings the old lawn back.
MapMaker shows the plain lawn. Other maps' ground, plants and shaders are as they were (Backwoods, Norman Shores and Maple Court compared byte for byte).

![Before on the left, after on the right, at noon. Low: a dirt trail, the sand court. High: Pryce's lawn, the green from above](lawns-noon.jpg)

- A finer mown texture with quiet changes of colour; shorter, narrower grass. Plants stand where they stood, as many and as far.
- Worn, uneven edges along paths and painted ground. Low has them too where at most 8 % of the ground is painted:
  the campus has 5.5 %, and 6.1 % with the 44 earth patches that are prepared but not on the map. Over 8 %, Low goes back to straight edges.

## Timings (software drawing, no graphics card: for comparing only)

Middle frame in ms on Low, the middle run of 3 to 4 each; "earth" is a private copy of the map with the 44 patches.

| Hour | Place | Before | After | After, earth |
|---|---|---|---|---|
| Noon | wall | 652 | 645 | 648 |
| Noon | green | 792 | 795 | 803 |
| Noon | entrance | 630 | 636 | 643 |
| Dusk | wall | 650 | 649 | 661 |
| Dusk | green | 773 | 782 | 815 |
| Dusk | entrance | 634 | 626 | 640 |

- The weakest figure is the green at dusk with earth, 5 % over before; its runs (774 to 816) overlap the ones before (760 to 784).
- **Medium and High:** no slower than two runs of the old lawn differ (two runs before, one after, per hour).
- **Draws on Low:** wall 139 to 142, green 215 to 220, entrance 151 to 156 (158 with earth). Medium and High: the same, give or take one.
- **Shadow casters:** the same. **Picture memory:** Low 641 to 652 MB; Medium 718 and High 891 MB, unchanged.

## Checks

Types; 125 test files near the change (1,912 tests) after merging main 8e4126d0c0. Pictures looked at on Low and High at noon and dusk, and with earth on Low at noon.
The browser flow `flashing` passes; its scene is not on St. Jasper's, so on the lawn itself the crawl was measured instead: pixels that change
by more than 10 of 255 in a picture while walking 1.2 cm a frame, in the lower part of the view (software, one run each):

| Place | Low before | Low after | High before | High after |
|---|---|---|---|---|
| The green | 65,657 | 65,688 | 54,122 | 51,100 |
| The dirt trail | 63,881 | 47,482 | 74,611 | 56,742 |
| The sand court's edge | 34,999 | 31,677 | 38,142 | 34,729 |

Turning on the spot it is calmer too, but for faint changes (over 3 of 255) at the green: Low 53,915 to 61,577, High 47,073 to 49,610.

Not run: the whole suite, the prepush, Medium's pictures, a real graphics card, a phone.
