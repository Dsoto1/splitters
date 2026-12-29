# What it costs to find the surfaces under a mark

Marks are blood, scorch, oil and goo on the ground (`splatDecals.ts`). St. Jasper's, 32v32 CTF, Chaos, High, the eye put into the thick of the fight every four seconds; software browser with the draw calls left out. My machine, so read shares. No game code changed.

**In short:** marks cost about 0.3 ms a picture in such a fight, half of it finding the surfaces. The search looks at far more than it needs: **485 things for each mark, of which 10 are under it**. It isn't slow sums, it is reading hundreds of objects scattered over memory: the same search done again at once takes a thirtieth for a small drop. Two small changes should take away over half of the search, about 0.1 ms a picture, and 0.4 ms of each mark in a burst. Worth doing, but behind the far chunks' cheap flight.

(In EFFECTS-SPIKE I wrote that a blood drop of 20 cm asks some 30 meshes. Over 400 marks it is 10 meshes looked into, out of the 485.)

## The numbers

A search, mean ms (count of marks):

| | in the fight | the same place again, a picture apart | again at once |
| --- | --- | --- | --- |
| blood under 1 m (181) | 0.83 | 0.13 | 0.02 |
| blood 1 to 4 m (46) | 0.88 | 0.23 | 0.06 |
| scorch over 4 m (65) | 1.43 | 1.03 | 0.71 |
| oil over 4 m (33) | 1.48 | 1.44 | 1.07 |

Where the time goes in the fight (a profile of 50 s, 400 marks, 354 ms in all):

| | share |
| --- | --- |
| asking each of the 485 for its box and whether it is on | 35 % |
| finding which copies of a batch are near (5 or 6 batches a mark, hundreds of copies each) | 22 % |
| the triangles themselves: 340 looked at, 80 kept | 12 % |
| the list of the 485 | 10 % |
| the rest | 21 % |

## What I would change (`splatSurfaces.ts`, `splatDecals.ts`, both ours; one switch each)

1. **The boxes of what stands still kept side by side** in one array with the index that already holds them: only what truly meets the mark's box is then asked itself. A third of the search or more.
2. **A batch's copies found by cell**, as a big mesh's triangles are: most of the 22 %. The trees' farthest level, cards of four triangles over the whole map, is asked for every third mark or so and could be left out altogether, if we agree that a card in the distance takes no mark.

The same marks before and after would be compared triangle by triangle.
