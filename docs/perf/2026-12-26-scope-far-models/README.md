# SCOPE-FAR-MODELS: props through a scope

A finding; nothing is built. `wip/first-minute` 7fde4d211 with the props' reach set by hand (`setPropLodReach`), Runway Nine and Market Town, Low and
High, two views each, chosen by data: from the starts, the direction with most props 35 m or farther in clear sight. Software; draws
and triangles are counts and true everywhere (middle of seven frames), milliseconds are this machine's.

## Yes, one sees it, on every quality, from 2.2x on

`close.jpg`: left today, right with the reach times the magnification, so a prop changes model at the size on screen it does unzoomed.
- **Market Town, 70 to 100 m:** the stalls' striped roofs are one flat pink and one flat green, the goods on the tables are gone. At 2.2x already.
- **Runway Nine, 55 to 160 m:** the containers are smooth boxes without ribs, door bars or writing; at 8.9x the bookcase is a few brown blocks, crates lose
  their boards, a striped barrier is plain.
- Low and High alike: the levels are the same on both.
- Unzoomed nothing is wrong: at that size the lighter model looks the same.

The scopes: 2 and 2.2 (marksman, crossbow, the 2x optic), 2.4 to 3.5 (nova, lever action, railgun, SSG, the carbine's), 4.0 (sniper), 4.5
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
