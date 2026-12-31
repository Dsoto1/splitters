# BREAK-FRONTS on St. Jasper's: a trial on a copy

31 December 2026, lane A, helper 3. The owner's two marked views. **Nothing here is on the map:** `maps/st_johns.json` is untouched, the copies lay in a scratch folder. The map is main 528e78de8e's, the game is e62d2ee083.

**Short answer.** Brennock Hall works: three classroom fronts blow open, in the right three places and nowhere else, and are whole again next round. The chapel bay can't: nothing MapMaker has today matches it. One thing to mend before any wall like this goes live: the first one broken in a match costs an extra 0.2 to 0.3 s on High (measured here, in software); the mend is two lines and tried.

## Brennock Hall

North classroom wall of bay 1 on the ground floor, bay 2 on the top floor, bay 4 on the middle floor. `steps-trial-brennock.json` makes the copy with `tools/maps/apply-steps.ts`; MapMaker's "Choose walls…" gives the same marks for a click on each. Pictures: `brennock-low.jpg`, `brennock-high.jpg` (whole and broken, outside and inside, and the whole front; the camera was put by hand, so an arm shows).

| Asked | Found |
|---|---|
| Whole at the start | Every solid and drawn box is the same as on the original (18,318 and 21,996), and 67,200 rays at the three walls, from both sides, hit the same |
| Blasts only | 5,000 damage of gunfire: it stands. Rockets 3 hits, launcher grenades 4, tank shells 3, disc launcher 5; the same from the lawn and from the room |
| Each alone, then all three | Each breaks while the other two stand; each copy with one mark has one breakable wall |
| The rest stays whole | Not one ray changed beside the bay that broke, 10 m each way. Entrance, tower, stair ends, buttresses, floors and the opposite front aren't marked |
| Both faces, glass, trim | One ragged hole through plaster and fieldstone, about half of the wall's face, 2.6 to 3 m high from the floor. Windows, frames and sills go with it; buttresses, the wall over the hole and the pennants on it stay |
| Player | Walks out through all three and drops to the ground. On the top floor, at one end, one can climb the radiator and knock one's head on a ragged stone; a step aside the way is clear |
| Sight and shots | At eye height as before (the windows let sight through already). At knee height the wall no longer covers you |
| Host and guest | 9,680 rays at each wall, whole, broken and next round: no difference, a guest who joins late too. Two physics worlds fed by the match's own state, not two real pages |
| Next round | Wall and all four panes back |
| Bots | Ten bots, 40 s, same start: the same steps to the millimetre as on the original. They don't use a hole (QUEUE's own point) |
| Limit | 3 of 64 |
| Loading | A Test from MapMaker, three runs each in turn: Low 42.7 to 44.7 s original, 42.7 to 43.3 s copy; High 49.9 to 59.3 and 48.1 to 53.1 s. No difference (software drawing, so only the comparison counts) |

**The breaking frame.** The code that swaps the wall takes 2 to 11 ms. On Low the worst frame after a break was 5 to 58 ms longer than usual; the same blasts on the original gave up to 22 ms. On High the **first** break of a match took 190 to 290 ms more in all six runs, later ones mostly under 60 ms. Five frames of 0.5 to 1.5 s came up as well, two of them before any blast, so I don't count them as the wall's.

**Why the first one.** Standing breakable walls are merged into the shadow shape of the whole map. When the first goes, all of that is made again, and the still shadows are drawn again (about 400 more draws for a frame or two, at every break). Props that can break are kept out of it by a mark; these walls don't have it. `first-break-shadow.patch` gives it to them: the first break then took at most 78 ms more in three runs, without the extra draws, for about 25 draws more in every frame. It holds for every breakable wall on any map. Not landed; the shadows weren't compared side by side.

## Sentinel Chapel

The low arched bay left of the triple arch: **no, not with what there is.** Pictures: `chapel.jpg`.

- **Marked as it is, nothing breaks.** Only the walls of room tiles can break. This wall is one stone block with a window cut in it, and "Choose walls…" finds no wall there.
- **A breakable block** can't have a window or an arch cut in it, breaks under gunfire too, and goes whole: 8 m of wall at once, no hole and no stumps.
- **The ready-made breakable wall** is a plain panel 3 m square.
- **The nearest is the bay's own option "side window"** (`steps-trial-chapel-side-window.json`), which is a room tile. It breaks as it should, but it isn't the same bay: the wall stands 1.5 m further out, swallows the pier beside it and carries its roof higher, the aisle inside gets walls across it, and the window's iron bars hang on in the hole.

To have it, the bay would need a wall made for it: the same arch and stone, as a tile side set back 1.5 m. That is new work in the chapel's set piece, not a mark, and would be the owner's to ask for.

## Not tried

A real graphics card or phone, a match of many players, two real pages against each other, sounds, Medium, other times of day, and what the holes do to the balance of a round.
