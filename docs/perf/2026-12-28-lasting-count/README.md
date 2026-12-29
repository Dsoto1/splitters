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

## The whole of it: the first fifteen names, any file (asked for by the lead)

From the same run. Share of everything that lasts, each with all it calls, so **the rows lie inside each other and don't add up**; the frame
loop itself is left out. The run kept function names, not files: names that several files use (`start`, `build`, `clone`, `animate`) are left out.

| # | name | share | what it is | whose file |
|---|---|---|---|---|
| 1 | `updateAvatars` | 33 % | characters' part of the picture; holds most of 2, all of 3, 7 | `view.ts`, lane A's place |
| 2 | Babylon's `Animatable` | 26 % | a clip started on a body: a playback made for every joint | the engine, called by 3, 7, 14 |
| 3 | `driveClipGait` | 12 % | walking and running clips started | `characterAnimator.ts`, lane A |
| 4 | `runJob` | 12 % | an event's effects built in turn; holds most of 5, 6 | `eventFx.ts`, weapons session |
| 5 | `explosion` | 11 % | a blast: effect, marks, chunks; holds 6 and part of 12 | `view.ts` |
| 6 | `begin` | 8 % | an effect's parts made anew; holds 8 | `godotVfx.ts`, **perf** |
| 7 | `revive` | 7 % | a body back on its feet, clips again | `characterAnimator.ts`, lane A |
| 8 | `pieceOf` | 6 % | an effect's mesh made | `godotVfx.ts`, **perf** |
| 9 | Babylon's `isReadyForSubMesh` | 5 % | shader settings worked out for new meshes | the engine |
| 10 | Babylon's `_setValue` | 3 % | clips running on | the engine |
| 11 | `updateProjectiles` | 4 % | shots in flight | `view.ts`, weapons session |
| 12 | `land` | 3 % | marks laid | `splatDecals.ts`, **perf** |
| 13 | `onMessage` | 3 % | the match's messages read | `session.ts` |
| 14 | `holdDeathPose`, `startRagdoll` | 2 % each | bodies falling and lying | `characterAnimator.ts`, `view.ts` |
| 15 | `wholeCopy` | 2 % | models copied | `content/models.ts`, weapons session |

**Characters' clips are the one large piece** (about a quarter), and lane A has them in work; how much their newest round already takes off
isn't in this run (main 1df666afe).

**One name of ours is above 10 %: `explosion`.** What it would take: when an effect ends, keep its parts and start them again for the next of
its kind, as the weapons session did for shots (`spentShots.ts`). Every effect that ends stays whole, so nothing is shared and a lost graphics
context is no danger (the danger with sharing buffers, above). It reaches at most `begin`'s 8 %, about 0.3 MB a second here. Files: `godotVfx.ts`,
a pool beside it, one place in `view.ts`. The work is in the proof: each effect started again must look like a new one, all kinds, with Reduce
flashing on and off. Not built.
