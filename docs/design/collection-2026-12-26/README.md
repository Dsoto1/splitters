# Characters (Collection) against the approved pictures (26 Dec 2026)

The owner's order for the menu asks for overlays against the approved pictures, published here before it lands. This is its second landing,
the character page, with the five painted characters on the desktop and on a phone. From the finished build of 7bb89f25597 (main, with this landing and the Armory in it).
Taken at 22:44 UTC with `tools/dev/menuCompare.mjs` (on the branch). The approved pictures are in `docs/audits/gpt/menu-reference/`: `characters`
and `inspect` at commit 4de52f857, the five paintings and their own pictures (`portraits/selector-…`) at 266e85418. In every "side" picture
the approved one is on the left, ours on the right; in every "overlay" the two lie on each other at half strength, so that whatever stands
in one place only looks pale or doubled.

| Shown | Labels in place | Edges in place | Labels that are not | Beside each other | Over each other |
|---|---|---|---|---|---|
| Balam, desktop | 37 of 39 | 140 of 142 | HOME, SET FAVOURITE | [side](balam-desktop-side.jpg) | [overlay](balam-desktop-overlay.jpg) |
| Balam, the first picture | 37 of 39 | 138 of 142 | HOME, SET FAVOURITE | [side](balam-first-desktop-side.jpg) | [overlay](balam-first-desktop-overlay.jpg) |
| Balam, turned a quarter | 37 of 39 | 138 of 142 | HOME, SET FAVOURITE | [side](balam-turned-desktop-side.jpg) | [overlay](balam-turned-desktop-overlay.jpg) |
| Juno, desktop | 34 of 37 | 139 of 140 | HOME, FAVOURITE, CHRONO CREW | [side](juno-desktop-side.jpg) | [overlay](juno-desktop-overlay.jpg) |
| T-350, desktop | 28 of 43 | 133 of 165 | his words and buttons, for his variants | [side](t-350-desktop-side.jpg) | [overlay](t-350-desktop-overlay.jpg) |
| Rio, desktop | 34 of 36 | 136 of 141 | HOME, SET FAVOURITE | [side](rio-desktop-side.jpg) | [overlay](rio-desktop-overlay.jpg) |
| Quartzanox, desktop | 34 of 37 | 137 of 140 | HOME, SET FAVOURITE, OTHERWORLDLY | [side](quartzanox-desktop-side.jpg) | [overlay](quartzanox-desktop-overlay.jpg) |
| Balam, phone | 27 of 33 | 119 of 120 | HOME, 195 SHOWN, SET FAVOURITE, /, SIGNATURE WEAPON, ARMORY | [side](balam-phone-side.jpg) | [overlay](balam-phone-overlay.jpg) |
| Balam, turned a quarter, phone | 27 of 33 | 119 of 120 | HOME, 195 SHOWN, SET FAVOURITE, /, SIGNATURE WEAPON, ARMORY | [side](balam-turned-phone-side.jpg) | [overlay](balam-turned-phone-overlay.jpg) |
| Rio, phone | 26 of 30 | 118 of 119 | HOME, 195 SHOWN, SET FAVOURITE, ANIMALIA | [side](rio-phone-side.jpg) | [overlay](rio-phone-overlay.jpg) |

"In place" is within 1.25 px for a label and 0.75 px for an edge. The desktop pictures are 1024 × 576, the phone's 390 px wide. To lie on the
picture, our list has the twelve portraits it shows first here; in the game it keeps its own order.

There is no approved phone picture of Juno, T-350 and Quartzanox. [All five as a phone shows them, each picked in the list](phones.jpg); the
sixth is Shiba, the smallest body in the game, whom nobody painted.

## What differs, and why

- **How tall they stand.** The pictures draw all five equally tall. Ours have the size they have in a match (the owner's choice, 26 Dec):
  Balam and Quartzanox as tall as drawn, Juno, Rio and T-350 82 to 83 % of that. Everyone's feet stand on the same spot of the ring.
- **"Favourite"** is the one spelling that is ours. The game writes British English on every screen, so SET FAVOURITE is a letter longer
  than drawn.
- **T-350's variants** (Disco, Lifeguard, Tourist …) stand between his text and EQUIP; the picture leaves them out. His words begin 14 px
  higher for them and EQUIP stands lower: nearly all that is out of place in his row.
- **HOME** where the picture says MATCH SETUP: the way back names the page one came from.
- **195 SHOWN** for the picture's 12: everyone is in the list. Search and Favourites only stand before the count, and it is lighter than drawn,
  to be read over every painting.
- **The game's own names** for what the picture calls otherwise: CHRONO CREW and OTHERWORLDLY for SPACE, ANIMALIA for ANIMALS, SPEAR for
  OBSIDIAN SPEAR.
- **An "i" after the name** opens what the old page showed beside the figure: stats, loadout, how they play as a bot.
- **Behind Balam** `characters` and `inspect` show an earlier painting, with a smaller head, clouds and palms. Ours is the one delivered with
  the other four, cut as in his later picture.
- **Under the list the star is filled** while the one shown is a favourite (Juno); the picture has its outline.
- **Small lettering on phones** is 12 px at least: the tabs, the portraits' names, the count, SIGNATURE WEAPON and ARMORY on the weapon's card.
- **No dark line round the figures:** the drawn ones have a cut-out's edge, ours are the live models.

## What no picture shows

Behind the 190 characters without a painting stands a dim close-up of their own model (plain navy on an iPhone). From 1800 px on, the list has ten a
row, the owner's own wish. These, tablets, phones on their side and everything else about the page, its costs and what was tried:
`docs/design/MENU_REDESIGN.md`, "Characters (the second landing)".

## Still open

Real phones, Safari, Firefox, a real graphics card and a screen reader: none is at hand here.
