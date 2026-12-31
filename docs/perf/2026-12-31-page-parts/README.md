# PAGE-PARTS: what costs 0.5 ms or more of the page's own work (31 December 2026)

The owner's recording of 29 December, 16:27 UTC (build ca3576203, 354 s, 25.8 ms a picture); its numbers come from the lead
(`read3.py`), the recording stays private. A recording names parts, not functions; what is inside a part comes from our earlier pages.

**In short:** nothing on the list has a cure left that gives 0.5 ms and keeps the picture. The best I found gives about 0.2 ms and is
built: `wip/lights-once`, `?perfoff=lightsonce`.

| Part | ms a picture (slowest quarter) | Since that build, and what is known |
|---|---|---|
| 1. drawing the main picture | 11.15 (14.32) | follows the number of draws, about 0.025 ms each. Tried: order, freezing, marks joined (docs/perf/2026-12-29-draw-calls). One buffer for each effect part landed since. **Lights once a pass: built now, 0.2** |
| 2. the walk over the meshes | 3.35 (4.20) | lane A's; three tries without a gain (TRIED.md, 2026-12-28-stj-fight). Nothing new since |
| 3. shadow maps | 2.27 (2.40) | still casters are kept already; what is left are people and things that move |
| 4. characters' clips and aim | 1.88 (2.51) | POSE-CAP landed since: takes the peaks, not the mean |
| 5. game | 1.52 (1.66) | many small ones; sounds used again was the largest, tried, 0.1 (2026-12-29-game-part) |
| 6. effects | 1.50 (1.85) | materials in play and the embers' glow were in that build already; one buffer landed since. Only living particles: at most 0.2 |
| 7. hands on their guns | 0.62 (0.96) | POSE-CAP landed since: four new grips a picture at most |
| 8. the rest of the characters' part | about 0.7 to 1.3 | the update of each body; lane A's |
| under 0.5 | | ragdolls 0.44, net 0.40, skinning 0.26, last steps 0.25, HUD 0.16 |

Not on the list, though it could be large: uniform buffers. Babylon keeps them off on a Mac's Chrome; `?ubo=1` turns them on. Here three
pairs of runs gave a tenth, a tenth and nothing. Only the owner's Mac can say.

**A correction:** in docs/perf/2026-12-31-stj-draws I put a draw at 0.012 ms, from an older recording's trace. By this one it is about 0.025.
So the 14.5 draws St. Jasper's gained are nearer 0.4 ms than 0.2, and the door cure would give about 0.3. Still under 0.5.

## Lights once a pass (`packages/client/src/lightsOnce.ts`)

**What was wasted.** Without uniform buffers every mesh drawn hands its shader the sun, the shadow map's squares and the lamps' tables
again: names put together, numbers looked up, and then our own filter drops nearly all of them as known.

**Now** the second time the same program asks for the same light in the same pass, nothing is done, as long as the light's textures still lie
in their places. If another shader put its own texture there, everything is handed over as before.

**Proof that nothing changes:** the same frozen picture, drawn with Babylon's way and with ours in one page (`lights.mjs.txt`). Every call the
browser gets was recorded with its numbers and objects, in order.

| | hand-overs, Babylon / ours | calls to the browser | pixels that differ |
|---|---|---|---|
| St. Jasper's High, three places | 1,221 / 397 | the same, in the same order | 0 |
| St. Jasper's, four moments of a fight of 64 | 1,452 / 498 | the same | 0 |
| Riot Junction High, three moments with 24 | 1,188 / 319 (asked a little less often in one) | the same | 0 |
| Medium, three places | 1,434 / 361 | the same | 0 |
| Low, three places | 1,398 / 329 | the same | 0 |
| two players, two places | 2,037 / 519 | the same | 0 |
| after a lost graphics context | 447 / 117 | the same | 0 |

The control: a careless version that doesn't look at the textures was told apart every time, by other calls, and nearly always by wrong pixels.
At Medium's first place Babylon's own first picture differed from its second; ours equals the second.

**Time,** draws themselves left out, 150 rounds in turns, High; "today again" is the noise:

| | today | today again | ours |
|---|---|---|---|
| corridor, court, lawn | 4.85, 5.23, 4.75 ms | +0.03, 0.00, +0.03 | -0.18, -0.18, -0.15 |
| four moments of a fight | 3.88, 6.30, 5.00, 5.88 | 0.00 each | -0.05, -0.28, -0.18, -0.10 |

(Middle difference.) So 0.05 to 0.3 ms, about 3 % of the drawing. The profile had said 14 %: it makes many tiny functions look dearer than they are.
On the owner's Mac I expect 0.2 to 0.4, by its dearer draws; not measured. With uniform buffers on it does nothing: Babylon spares this itself.

6,397 client unit tests ran green before the last small change (known by the compiled program); after it the types, its own five tests and the
run with a lost context. Browser flows were not run.
