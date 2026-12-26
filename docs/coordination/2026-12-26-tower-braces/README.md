# TOWER-BRACES: watchtowers one can see through

Core-feel session, 26 December 2026. Built: `wip/tower-braces` 1ec466888, one commit on main 763c8949c. No check yet. **The owner sees the pictures before it lands: it takes away cover for the eye.**

The jungle watchtower had two dark boards, 7 m wide and 5 m tall, tilted between its posts. One could walk and shoot through them, but not see through them. Now there is an X of slim beams on the same two sides, above head height, as the medieval watchtower always had. The snow watchtower had the same boards in steel and gets the same cure.

![High, before and after](high.jpg)

[The same on Low](low.jpg) · [Four more views on High: from behind, from under it, down from the deck, another of the towers](more-high.jpg)

Pictures: `vinefall_sanctum` as it is on main, the same eyes before and after. "Near" and "under" stand right up against a board: the picture was black.

## Where it shows

`vinefall_sanctum` has four of these towers, `verdant_ziggurat` one. No public map uses the snow tower; both stand in MapMaker's palette, so maps people made with them change too. I took no pictures of the snow tower; its test is the same.

## What stays the same

- What is solid is identical on both maps, and in both towers alone at two rotations. Feet and bullets meet what they met before; the beams have no collision, like the boards.
- Bots are not affected by the boards or the beams if they look by what is solid; I did not play matches for this.

## Tests

`packages/shared/test/towerBraces.test.ts`: for all three watchtowers, what only looks solid covers under 12 % of a side and nothing up to 2.5 m over the ground. Four of six failed before (the jungle and the snow tower), all six pass now. With the pack tests that name the tiles, 90 pass; the shared type check is clean.
