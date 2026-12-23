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
