# The picture's darkened edge in split screen (SPLIT-EDGE-SHADE)

Branch `wip/fix-split-edge-shade` 681034a89. St. Jasper's, software drawing. Left: today; right: each view its own edge; at the
foot one player on a page of a view's size. Every seat stands at the same spot looking the same way, HUD and bodies out.

Largest difference of a further seat against seat 1, over the four corners and three edges measured (`sheet.py`):

| | today | now |
|---|---|---|
| Low, 4 views, bright | -26 to +22 % | 0 to 2 % |
| Medium, 4 views, bright | -25 to +29 % | -5 to +7 % |
| Medium, 4 views, dark | -25 to +36 % | 0 to 4 % |
| Medium, 2 views, bright | -12 to +11 % | -2 to +2 % |
| Medium, 2 views, dark | -11 to +29 % | -4 to +16 % |

- What is left goes with content: seat 1's camera stood 2 to 13 cm lower than the others' in these pictures (its step-down was
  still easing). Not proven for each corner; Low, 2 views, dark keeps one of +40 %.
- High is not touched by the change: it darkens each view's own picture already.
- One player: old and new are the same pixel for pixel on Low, Medium and High, both places, at 640x360 with the page's
  clock stopped (`shoot2.mjs`; without that grass and clouds move between two redraws). At 1280x360 shown on Low only.
- Programs: the same number before and after on every setting and view count.
- With two views the outer corners are darker than today, as on one player's page that wide.
- Seen in the pictures, not from this change: on High with four views only seat 1 has clouds; one player has none here.

## The repeat for GPT: is the dark corner the shade, or a camera still settling? (10:25 UTC 12-23)

**The camera.** Same build, place and direction, Low, in the dark, the page's clock stopped. Each frozen frame was drawn three times:
as it stood; with every camera put at one pose (1.62 m, level, each layout's own field of view); and that again with the shade off.

As it stood, seat 1's eye was 2.6 cm (two seats) and 7.6 cm (four) under the others'. Brightness (0 to 255) of the corners, 40 px patches:

| | top left | top right | bottom left | bottom right | furthest from seat 1 |
|---|---|---|---|---|---|
| 2 seats, as it stood: seat 1 / 2 | 60.5 / 69.5 | 64.8 / 61.5 | 70.6 / 69.7 | 44.3 / 45.2 | +14.9 % |
| 2 seats, one eye: both seats, and one player | 69.4 | 61.5 | 69.7 | 45.2 | 0.0 % |
| 4 seats, as it stood: seat 1 / 2 | 105.1 / 109.9 | 99.7 / 100.1 | 91.8 / 98.0 | 67.5 / 68.6 | +6.8 % |
| 4 seats, one eye: seats 1, 4 / 2, 3 and one player | 109.6 / 109.9 | 99.8 / 100.1 | 97.8 / 98.0 | 68.4 / 68.6 | +0.3 % |

With the shade off the seats differ by as little (0.0 and 0.2 %), so nothing is left that the shade could have caused.

- Picture: [low-dark-one-eye.jpg](low-dark-one-eye.jpg). Scripts: `shoot3.mjs`, `sheet3.py` (all numbers).
- The +40 % itself did not come again (the largest here is +14.9 %): how far seat 1's eye hangs differs from run to run.
- Why seat 1's eye hangs low after 12 s of the script holding the bodies in place was not looked into; it may be the holding.
- One player's page is no match pixel for pixel: the door stands a little differently and the hands show in split screen only. Neither reaches a corner.
- One player at 1280 x 360 normally sees wider (1.35 against 0.97 rad for a half screen); its control was drawn with the half screen's.
