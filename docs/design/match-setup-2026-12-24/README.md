# Match Setup and Change Mode against the approved pictures (24 Dec 2026)

The owner's order for the menu asks for overlays against the approved pictures, published here before it lands. These are from the
finished build of what goes into its check: `wip/menu-match-setup` 6354514b3 with `wip/fix-choose-outside` 97daae4d8, main 701ce6567 and
lane B's save repairs 1a64dc9b6 (the join c4ad8906b, whose whole local test passed at 07:25 UTC). Taken at 07:35 UTC with
`tools/dev/menuCompare.mjs` (on the branch); the approved pictures are those of commit 4de52f857, `docs/audits/gpt/menu-reference/`. In
every "side" picture the approved one is on the left, ours on the right; in every "overlay" the two lie on each other at half strength,
so that whatever stands in one place only looks pale or doubled. Looked at by lane A's lead, all fourteen.

| Screen | Labels in place | Edges in place | Beside each other | Over each other |
|---|---|---|---|---|
| Match Setup, desktop | 69 of 70 | 157 of 160 | [side](match-setup-desktop-side.jpg) | [overlay](match-setup-desktop-overlay.jpg) |
| Bots & AI | 62 of 69 | 132 of 152 | [side](bots-desktop-side.jpg) | [overlay](bots-desktop-overlay.jpg) |
| Rules | 66 of 74 | 166 of 180 | [side](rules-desktop-side.jpg) | [overlay](rules-desktop-overlay.jpg) |
| Presets | 54 of 63 | 93 of 96 | [side](presets-desktop-side.jpg) | [overlay](presets-desktop-overlay.jpg) |
| Match Setup, phone | 58 of 63 | 133 of 139 | [side](match-setup-phone-side.jpg) | [overlay](match-setup-phone-overlay.jpg) |
| Change Mode, desktop | 39 of 39 | 81 of 87 | [side](modes-desktop-side.jpg) | [overlay](modes-desktop-overlay.jpg) |
| Change Mode, phone | 33 of 33 | 72 of 72 | [side](modes-phone-side.jpg) | [overlay](modes-phone-overlay.jpg) |

"In place" is within 1.25 px for a label and 0.75 px for an edge. The desktop pictures are 1024 × 576, the phone's 390 px wide.

## What differs

- **"67 maps" with search and filter** stands where the picture says "9 in preview": every map of the game is listed under it. Other
  words of the sample went the same way ("Saved setups", no "Team assignments shown as an example.").
- **A star and an "i"** on the map's picture: favourite, and the sheet with details, a copy to MapMaker and Report.
- **More under the drawn rows** of a tab (Bot types, Party presets …): what the game has and the picture doesn't. On the phone it is
  behind "More" below Start Match.
- **Rules' foot** stands 2 px higher than in the picture, where the other three tabs have it.
- **Capture the Flag's tile** shows one of our maps, not the painted banner.
- **Small lettering on phones** is 12 px at least (CHARACTER, LEVEL 04).

The creator's credit is right below the team size on both. Maps whose file names nobody show none (Breakyard, Iron Coast, Ironworks, The
Spillway).

## Still open

The owner's word on the first desktop view (asked 23 Dec, 16:52 UTC). Real phones, Safari, Firefox and a screen reader: none is at hand
here. Everything else about the page, its sizes and its costs: `docs/design/MENU_REDESIGN.md`, which comes with the branch.
