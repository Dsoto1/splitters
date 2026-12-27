# Story (the Rift Atlas) against the approved pictures (26 Dec 2026)

The owner's order for the menu asks for overlays against the approved pictures, published here before it lands. This is its fourth landing, Story, from the source of `wip/menu-story`,
taken with `tools/dev/menuCompare.mjs` (screen `story`). The approved pictures are `story` and `story-mobile` in `docs/audits/gpt/menu-reference/` at commit 4de52f857. In every "side" picture the approved one is on
the left, ours on the right; in every "overlay" the two lie on each other at half strength, so that whatever stands in one place only looks pale or doubled.

| Shown | Labels in place | Edges in place | Labels that are not | Beside each other | Over each other |
|---|---|---|---|---|---|
| Desktop, 1024 × 576 | 35 of 42 | 44 of 58 | none too far; the words that differ, below | [side](desktop-side.jpg) | [overlay](desktop-overlay.jpg) |
| Phone, 390 wide | 22 of 34 | 27 of 39 | none too far; the words that differ, and the stations' small lettering | [side](phone-side.jpg) | [overlay](phone-overlay.jpg) |

"In place" is within 1.25 px for a label and 0.75 px for an edge.

No tablet was drawn. Ours beside the desktop's picture: [a tablet on its side](tablet-side.jpg), [upright](tablet-upright-side.jpg).

## What differs, and why

- **The picture behind.** The drawing has a painting there that is in no file. Ours shows the open mission's own map, a picture of 1280 × 720 taken from the map itself, and another one when another mission is chosen: [the first mission of each sector](desktop-maps.jpg), [on a phone](phone-maps.jpg).
- **The game's own names**: MESOAMERICA for ANCIENT SUNS, THE JADE EMPIRE for JADE EMPIRE; both change with the sector.
- **DAY** for DAWN: the hour that map begins at.
- **WIN ON ANY DIFFICULTY and whom one unlocks**, with their face, for "Win on Normal: MapMaker trim", which the game doesn't have.
- **Q E SECTOR** in the footer: there are several sectors, the drawing shows one.
- **Small lettering on phones** is 12 px at least: the plates of the stations, the line under the name, the headings in the panel.
- The first mission of the drawing's plate is ours too: a sealed one is its number and SEALED, nothing more.

## What no picture shows

- [A sector begun, LIST VIEW and the Recovery log](desktop-states.jpg); the same [on a phone](phone-states.jpg) and [on an upright tablet](tablet-states.jpg).
- [A phone on its side](phone-on-its-side.jpg): the panel is a column that scrolls by itself, START MISSION always at its foot.
- [A sector's end](sector-end.jpg): where a win unlocks four characters they are all named, in smaller letters, and START MISSION is whole under them.

Every measure and choice: `docs/design/MENU_REDESIGN.md`, "Story" (it comes with the landing).

## Still open

Real phones, Safari, Firefox and a screen reader: none is at hand here.
