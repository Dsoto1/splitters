# SCOPE-FAR-MODELS: props through a scope

A finding, then built on the lead's word ("Built", at the end). `wip/first-minute` 7fde4d211 with the props' reach set by hand (`setPropLodReach`), Runway Nine and Market Town, Low and
High, two views each, chosen by data: from the starts, the direction with most props 35 m or farther in clear sight. Software; draws
and triangles are counts and true everywhere (middle of seven frames), milliseconds are this machine's.

## Yes, one sees it, on every quality, from 2.2x on

`close.jpg`: left today, right with the reach times the magnification, so a prop changes model at the size on screen it does unzoomed.
- **Market Town, 70 to 100 m:** the stalls' striped roofs are one flat pink and one flat green, the goods on the tables are gone. At 2.2x already.
- **Runway Nine, 55 to 160 m:** the containers are smooth boxes without ribs, door bars or writing; at 8.9x the bookcase is a few brown blocks, crates lose
  their boards, a striped barrier is plain.
- Low and High alike: the levels are the same on both.
- Unzoomed nothing is wrong: at that size the lighter model looks the same.

The scopes: 2 and 2.2 (marksman, crossbow, the 2x optic), 2.4 to 3.5 (nova, lever action, railgun, SSG, the battle rifle's), 4.0 (sniper), 4.5
(anti-materiel); the wheel's second step on long scopes 8.9 and 10. Looked at: 2.2, 4.0, 8.9.

**Characters don't have the fault.** `view.ts` (`lodZoom`, `setCharacterLodZoom`) already tells them, and the pickups, how much the view magnifies. The
props were never told.

## What a wider reach costs

| | draws, today → wider | triangles |
|---|---|---|
| Runway Nine Low, 2.2x | 280 → 280, 290 → 292 | +1 % |
| Runway Nine Low, 4.0x | 231 → 230, 266 → 264 | +2 to 3 % |
| Runway Nine Low, 8.9x | 169 → 169, 229 → 229 | +5 to 6 % |
| Runway Nine High, 4.0x | 345 → 345, 315 → 310 | +1 % |
| Runway Nine High, 8.9x | 244 → 243, 269 → 258 | under 2 % |
| Market Town Low, 4.0x | 100 → 99, 98 → 102 | +1 to 6 % |
| Market Town Low, 8.9x | 84 → 86, 85 → 83 | +5 to 7 % |
| Market Town High, 4.0x | 195 → 195, 201 → 208 | +3 to 4 % |
| Market Town High, 8.9x | 166 → 166, 191 → 182 | +1 to 2 % |

No more draws (a square's levels share its draw), and every scoped view, wider reach included, is cheaper than the same view unzoomed. The two maps have
235 and 46 such props; a map with many more wasn't measured. Choosing the levels again took 0.4 to 8.4 ms, once as the scope comes up; the longest were
the first time.

## Is the change seen as the scope comes up?

From the code, not from a recording (software draws too few frames a second to show it):
- **Sniper scopes snap** (`session.ts`: the field of view changes in one frame, under the scope's black). Told in that same frame, and the
  models changed at once instead of over their 300 ms, nothing is there to see: no frame shows the old size with the new model.
- **Optics ease in** over about a fifth of a second. The usual 300 ms fade runs while the picture grows: at worst a stall's stripes come in during the first moment.
- Two traps. `PropBatches.update` does nothing until the eye has moved a metre, so a scope raised standing still would change nothing until you walk;
  it has to look again when the reach changes. And with the shared screen there is one reach for everybody: the view budget's share
  times the largest magnification, as characters do it, would give the others back what the budget took.

## Proposal: build it, small

`view.ts` where characters are told (`setCamera`), the magnification to `setPropLodReach`; `propBatches.ts` looks again when it changes, and at
once where the view snaps. From 1.5x on, so plain iron sights change nothing. On a shared screen left as it is, at first. Tests: a copy at 80 m draws its near model at 4x and its lighter one
again after, also standing still; nothing changes under 1.5x; two seats as today. Trees, ground plants and the backdrop have distances of their own and weren't looked at.

## Built (`wip/scope-far-models` cf16a1e8e and 67ce642d5, from `wip/draw-round-7` 70faa94bd)

- **From 1.6 times on**, not 1.5: plain iron sights are 1.51, and would have changed the models at every aim. The weakest scope is 2.
- **A scope that snaps:** what the scoped view shows changes in that frame. The rest of the map follows from the view's edge outwards, about a
  millisecond a frame, one square or model at the least. **Down again,** and **for an optic that eases in** (3.5 times, the battle rifle), nothing changes in
  the frame itself; everything follows so, for the optic from the middle of the view outwards.
- **No 300 ms fade for the eased optic,** other than ordered: hundreds of copies dissolving at once cost 3 to 5 ms a frame for the whole fade and about 10 as it
  began (St. Jasper's, High). They swap while the picture grows two and a half times. Not looked at in motion; software can't show it.
- **Quick scoping:** each change drops what is left of the last one. Test: six changes, three frames each; never more waits than there are squares, and it ends right.
- **A merged square keeps its piece** when its triangle list changes (`propBatches.ts` `setShown`). Before, Babylon made a new piece and worked every shader
  line of it out again: 3 of the 8 ms. As you walk about, too.
- A shared screen is as it was.

The frame the scope comes up in, in ms, drawing left out (this machine; five times each, the first one of a match apart):

| | without | built | usual frame |
|---|---|---|---|
| St. Jasper's (1,439 props), High, 4.0x | 10 to 12 | 14 to 16 (first 21) | 11 to 12 |
| St. Jasper's, High, on to 8.9x | 11 to 14 | 14 to 18 | 12 to 13 |
| St. Jasper's, Low, 4.0x | 6 to 8 | 9 to 10 | 6 |
| St. Jasper's, Low, on to 8.9x | 6 to 7 | 9 to 11 | 6 to 7 |
| St. Jasper's, High, 3.5x eased, longest of the next 24 frames | 12 to 16 | 13 to 15 | 10 to 11 |
| Capitol Mall (547 props, 166 with lighter models), High, 4.0x | 13 to 15 | 12 to 16 | 13 to 15 |
| Capitol Mall, Low, 4.0x | 7 to 10 | 7 to 9 | 7 to 8 |

Down again: no more than without. **No shader is built** in any of these frames. Buffers: the triangle lists of the squares in view are new ones (up to 3.6 MB on
St. Jasper's, 0.4 on Capitol Mall), as they are when you walk; no vertices are filled. Draws are the same.

**Triangles cost more here than on the first two maps** (there up to 7 %): St. Jasper's High +11 to 15 % at 4.0x and +17 to 20 % at 8.9x; Low +21 to 23 % and +24 to
30 %. Capitol Mall within 8 %. Against the view without a scope that is less on every one but St. Jasper's Low at 4.0x, which draws 3 % more than unscoped (1.50 against 1.45 million).

- **Panning at once** (St. Jasper's, 6 rad/s; pictures 4, 8 and 12 frames after the scope is up): by the fourth frame nothing waits any more, and the models are those of
  the settled view. (Frames in software are longer than a sixtieth of a second, so this counts frames, not time.)
- **Flicker check:** the moment `scope` (`flashing4`) passes with this build, 0 flashes. It goes up and down three times, not five, and stands before plain tiles, not
  props. For the props: in the first six pairs of pictures at most 0.4 % of the picture changes by more than a tenth, so no large area changes its brightness.
- **Tests:** 80 m at 4 times and back, standing still; five times up and down without a buffer or a mesh more; sights stay under the line; eased; the order; quick scoping; a jump meanwhile.
- `built.jpg`: the finding's five views, before and through the real scopes.
