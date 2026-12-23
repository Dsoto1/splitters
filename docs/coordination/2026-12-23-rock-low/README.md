# ROCK-LOW: the pictures (core-feel, 11:55 UTC 12-23)

`wip/fix-rock-low` 1a00cbf94 against main (same client code as 04b5b43ac). Software renderer, 960 × 540, shown at 640 × 360. Each row:
Low before, Low after, Medium (of main) as the yardstick.

- `places.jpg`: Coldwater Gulch, Canyon, Backwoods by day, Coldwater Gulch at night.
- `fighter-canyon.jpg`: a dark fighter 4 m away in front of a boulder.

Of the points the change made clearly brighter, the mean of 255 (before → after, Medium):

| Place | Low before → after | Medium |
|---|---|---|
| Coldwater Gulch, day | 14 → 30, 18 → 37 | 31, 37 |
| Canyon, day | 25 → 52, 22 → 47 | 43, 43 |
| Backwoods, day | 24 → 52, 15 → 34 | 40, 32 |
| Coldwater Gulch, night | 14 → 29, 13 → 28 | 28, 27 |

- **Nothing burns out:** the brightest channel of any such point is 211 of 255. In the sun, rocks are somewhat brighter
  than on Medium (Canyon, Backwoods); some of it is Medium's shadows, which Low hasn't got.
- **The dark fighter:** torso 14, rock beside it 12 before and 27 after (Medium 17 and 33). Before, the fighter was lost in the rock.
- In Coldwater Gulch and Backwoods the fighter the script placed stood inside or behind the rock, so only Canyon's close-up counts.
