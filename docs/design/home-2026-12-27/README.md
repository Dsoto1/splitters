# Home against the approved pictures (27 Dec 2026)

The owner's order for the menu asks for overlays against the approved pictures, published here before it lands. This is its fifth landing, Home, from the source of `wip/menu-home`,
taken with `tools/dev/menuCompare.mjs` (screen `home`). The approved pictures are `home` and `home-mobile` in `docs/audits/gpt/menu-reference/` at commit 4de52f857. In every "side" picture the approved one is on
the left, ours on the right; in every "overlay" the two lie on each other at half strength, so that whatever stands in one place only looks pale or doubled.

| Shown | Labels in place | Edges in place | Labels that are not | Beside each other | Over each other |
|---|---|---|---|---|---|
| Desktop, 1024 × 576 | 26 of 29 | 30 of 41 | the version, News and Privacy, which the drawing leaves out | [side](desktop-side.jpg) | [overlay](desktop-overlay.jpg) |
| Phone, 390 wide | 8 of 22 | 19 of 26 | a phone has no Split Screen, so everything from Online down stands one row (44 px) higher; measured with that row left out of the picture it is all within 1.1 px; the version, News and Privacy | [side](phone-side.jpg) | [overlay](phone-overlay.jpg) |

"In place" is within 1.25 px for a label and 0.75 px for an edge.

No tablet was drawn. Ours beside the desktop's picture: [a tablet on its side](tablet-side.jpg), [upright](tablet-upright-side.jpg).

## What differs, and why

- **The painting is the one of the character you play as**, where they have one (Balam, Juno, Rio, T-350, Quartzanox; Ziggy's eleven looks as they land), else Balam's: [on a desktop](other-paintings.jpg), [on a phone](other-paintings-phone.jpg).
- **Options** left of the player, and in the footer the version, News and Privacy: the old page had them, the drawing leaves them out. Signed out, where one can sign in, Sign in stands there too.
- **Split Screen only where two can play**: on a phone or a tablet without a controller the list is one entry shorter.
- **The match one press away** is a FEATURED MAP until there is one to play again, and says how good the bots are where that isn't the usual ("8v8 · vs easy bots").
- **Quick Match's choices** open in the list's place; the drawing shows it closed.

## What no picture shows

- [Quick Match's choices and a first visit](desktop-states.jpg); the same [on a phone](phone-states.jpg), with the news; [a phone on its side](phone-on-its-side.jpg).

Every measure and choice: `docs/design/MENU_REDESIGN.md`, "Home".

## Still open

Real phones, Safari, Firefox and a screen reader: none is at hand here.
