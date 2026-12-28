# What the effects files add to the memory that lasts

St. Jasper's, 64 fighters, Chaos CTF, High, `wip/marks-spread` 2facd8b08, software browser, one seed, eight stretches of 50 s in one page load
(`last.mjs.txt`). Counted: what is still there after the quick clean-ups, the kind that fills memory up to a big one.

- **All of it: 3.3 to 3.8 MB a second here.** The owner's 8 MB a second is a real machine's, with more pictures a second; only shares carry over.
- **`godotVfx.ts`: `pieceOf` 6 %,** its `advance` and `step` about 1 % each. `patchFire.ts` 0.1 %. **`heatHaze.ts`, `frameFit.ts`, `splatClip.ts`: nothing found.**
  What they throw away goes with the next quick clean-up and doesn't bring a big one nearer.
- **Marks spreading into the buffer alone: no difference in the whole** (3.62 to 3.77 MB a second with it, 3.32 to 3.70 without). It saves
  work for each spreading mark, not memory one can measure.

**So nothing more is built.** `pieceOf`'s share could go by letting effects share vertex buffers; after a lost graphics context those are
made again once for each user, and an effect that ends could then free the one the next needs. Too much risk for 6 %.
