# A match's first explosion (perf session, 25 Dec 2026; the lead's word of 17:43 UTC 24 Dec, point 4)

Asked: why did Frost Basin's first explosion on Medium take 42.4 ms against the gate's 40 on 20 Dec? The limit stays.

All times are the page's script in software drawing. The gate starts three explosions and keeps the middle one.

## Frost Basin: a very slow machine, not the explosion

- The explosion itself takes 4 ms there (the first; the next ones about 1): it goes off in the air, so it leaves no mark.
- **The run of 20 Dec drew one frame in two seconds** (0.2 frames a second), and its warm-up had run out of time: **11 effect
  shaders were built after the loading gate, inside the timed explosions** (69.7 ms the first, 42.4 the middle one). Its
  second try passed. The warm-up waits at most three frames or two seconds for what it draws; at that speed that is one frame.
- Since then, 80 starts on GitHub (22 to 24 Dec, Medium and Low): the first 4.2 and 3.5 ms at the median; the middle one never
  over 30.4. The four slowest middle ones (17.6 to 30.4) all came with shaders built late.
- So: nothing to mend in the explosion, and no reason to touch the limit. A machine that slow can fail the gate again; its
  second try is for that.
- **Seen, not begun:** in 56 of those 80 starts between 1 and 16 effect shaders were still built after the gate; on Pantry Raid,
  with nobody else in the match, in none of 78. So the warm-up's two seconds are short for a full match on a machine as slow as
  GitHub's, and may be on a slow phone too. Worth a look of its own: which effects, and whether the warm-up can go on for them
  behind the first seconds of play.

## Pantry Raid: a real cost, every time: the scorch mark

First blast 28 ms at the median over 78 starts on GitHub, 12 kept. In a probe 18 of 26 ms went into laying the scorch: it
searched every copy in the merged batches near it, and the first one of a match ran all of that code cold and built the big
meshes' triangle grids.

**`wip/fix-splat-search` 801cd722f** (from main 2f6940158): copies that aren't under the mark cost a few sums instead of five new
objects each; a triangle that lies across the mark is passed over before it is placed; one scorch is laid on the ground under
you and taken away while the match loads. Medium, the middle of three loads each, before and after in turns:

| ms | Market Town before | after | Pantry Raid before | after |
|---|---|---|---|---|
| **the first blast of a match** | 33.0 | **23.3** | 19.7 | **14.8** |
| ... its mark alone | 25.3 | 13.2 | 10.4 | 5.4 |
| a blast after a pause | 16.5 | 16.0 | 9.4 | 9.9 |
| a blast right after another | 13.8 | 12.6 | 8.7 | 8.8 |

**The gate's own script on Pantry Raid** (`perf96.mjs`, before and after in turns, the middle of four starts each): its very
first explosion 29.5 → 23.4 ms on Medium and 29.0 → 26.0 on Low, single starts between 20 and 39. What it keeps and judges, the
middle one of three explosions, shows no difference larger than its own scatter: 11.8 → 9.2 on Medium, 9.6 → 14.3 on Low (single
starts between 7 and 23). The limit is 40.

The later ones barely change: their time is spread over many small things. Marks look the same (a test lays one on 1,600 slabs
and on the few under it alone: the same triangles). 75 client tests that name what it touches; types clean. No browser flow, no
prepush, no check.
