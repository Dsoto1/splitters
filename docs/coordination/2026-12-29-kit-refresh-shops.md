# The shops and appliances drawn again (KIT-REFRESH)

The method and the rules are [the rooms' page](2026-12-29-kit-refresh.md). Ids, looks and their numbers, size box and collision boxes stay.
`tools/content/kit/shopfit.mjs` draws the shelves, the stall and the freezers; `tools/content/kit/goods.mjs` the goods: cartons, tins, jars, jugs, bottles
and bags with plain labels, no words and no brands.

## The first three

The two other shelves came along, as one generator draws all three.

| Piece | Triangles near (before → now) | Level 1 (before → now) | Level 2 (before → now) |
|---|---|---|---|
| `kit.stall.market` | 114–194 → 160–437 | 74–82 → 74–78 | 18–26 → 18–18 |
| `kit.shelf.gondola` | 346–932 → 550–834 | 184–470 → 292–338 | 82–120 → 102–118 |
| `kit.shelf.gondola_snack` | 246–688 → 654–840 | 166–412 → 260–308 | 62–116 → 94–120 |
| `kit.shelf.end` | 198–366 → 164–390 | 108–202 → 104–176 | 36–90 → 48–72 |
| `kit.appliance.freezer_upright` | 526–674 → 670–796 | 74–110 → 74–110 | 40–90 → 66–100 |

Each still draws as one piece with one material.

- Stall: a boarded table on tapered legs, four crates of fruit, canvas that hangs a little and ends in scallops, points or a straight edge by look. No wood
  grain on canvas or fruit.
- Shelves: painted steel, a strip for prices along each shelf, a sign on top (arched on some looks), a base set back at the floor.
- Freezers: a sign that leans out with one plain word (DRINKS, DAIRY, FROZEN, FROZEN FOOD), eased door frames, bars on posts, light shelves.

Against the old ones (`tools/content/compare-pieces.mts`, eleven looks of the five pieces): the same boxes and the same ground for people. The area shots strike
is within 3 %. The area that stops a rifle's round changes by 9 % at most on the stall, the shop shelves and the freezers.
The crates on the stall stop no round, as the old trays didn't; they are bigger, so more of what one sees there lets shots through (17 % of what is drawn lies
outside the boxes; the outside-boxes test names the piece with 17.5 %).

Pictures, before on the left, 4 m from the middle of the piece and about 1.6 m from its front (the stall 1.2 m): High,
[stall in Market Town, freezer in Flatpack Depot](2026-12-29-kit-refresh/shop-first-high-stall-freezer.jpg) and
[shelves in Flatpack Depot](2026-12-29-kit-refresh/shop-first-high-shelves.jpg); [Low](2026-12-29-kit-refresh/shop-first-low.jpg).
