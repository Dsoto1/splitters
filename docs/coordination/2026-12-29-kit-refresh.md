# The early kit pieces drawn again (KIT-REFRESH)

The owner, 29 December 2026: "any kenny assets that were just recreated 1-1 in house should be refreshed to actually look good and as if it belongs here."
Only what is drawn changes: ids, looks and their numbers, size box, solid and breaking stay. `tools/content/kit/roomseats.mjs` draws the near level;
the far levels are still the first versions' (`kit/sofa.mjs`, `kit/furniture.mjs`), so they cost what they did.

## The first three

| Piece | Triangles near (before → now) | Farther (same) | File size (before → now) | Budget now |
|---|---|---|---|---|
| `kit.sofa.armchair` | 82–98 → 394–484 | 46 / 18 | 14–16 → 26–29 kB | 530 / 60 / 42 |
| `kit.seat.chair` | 104–112 → 270–318 | 62–80 / 18–26 | 15–17 → 25–28 kB | 330 / 80 / 30 |
| `kit.table.desk` | 126–146 → 274–366 | 34 / 10 | 15–18 → 23–30 kB | 390 / 50 / 40 |

The yardstick, `kit.house.club_chair`, has 758 near by.

- Armchair: round edges, a back and a back cushion that lean, a crowned seat cushion, a cord along its front and round the arms' fronts, turned feet.
  Quieter cloth: rose, green, blue, leather, grey, each the same kind of colour as before.
- Chair: tapered legs, hind legs that bend into a leaning back, a bowed crest rail, slats or rails that follow it, an eased or stuffed seat on an
  apron, round stretchers. The stuffed seats no longer show wood grain.
- Desk: an eased top, a pedestal on a plinth, drawers in dark joints with bar pulls, a drawer over the knees, a framed end, a modesty panel.

Pictures, before on the left: [High](2026-12-29-kit-refresh/first-high.jpg) and [Low](2026-12-29-kit-refresh/first-low.jpg), 4 m and 1.5 m (the armchair's
rose was made a shade lighter after these); [a real room](2026-12-29-kit-refresh/first-room.jpg), High and Low, with the final rose.
