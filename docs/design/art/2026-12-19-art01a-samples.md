# ART01-a sample grounds: red clay, river silt, rippled sand (study, 2026-12-19)

Lane A, for the owner's MapMaker art collections (GPT's MASTER.md "MapMaker art collections", PLAN.md "MapMaker art
direction"; lane A's inventory docs/design/art/2026-12-18-art-inventory.md, section 9; lane B's budget
docs/perf/2026-12-18-art-budget.md and baseline docs/perf/2026-12-18-art-baseline.md).

**A study: pictures and throwaway code on `proto/art01-study` only.** Nothing here lands. No shipped map, no map format
number, no new shader, sampler or tint code in the samples themselves. All three patterns are painted in-house by code:
no bought, scanned or generated asset, no Meshy, nothing spent.

## The samples (for lane B)

| Sample id | Pattern id | Surface (footsteps, impacts) | Base / accent | Repeat | Tile | Texture bytes (RGBA8 with mips) |
|---|---|---|---|---|---|---|
| `core.red_clay` | `clay` | `dirt` (dirt's) | `#ad5738` / `#7d3a24` | 4 m | **128 px** | 87,381 (85.3 KiB) |
| `core.river_silt` | `silt` | `dirt` (dirt's), shine 0.12 | `#7d5a50` / `#5e4138` | 4 m | **128 px** | 87,381 (85.3 KiB) |
| `core.rippled_sand` | `ripples` | `sand` (sand's) | `#c99e62` / `#a07a48` | 3 m | **128 px** | 87,381 (85.3 KiB) |

- Bytes are 128 × 128 × 4 × 4/3, lane B's own formula; all three together 262,144 bytes (256 KiB) in the 128 px level
  array. A ground with soft borders on Medium and High keeps its own 2D copy too (budget, section 1): then 174,763
  bytes each. At 256 px each would be 349,525 bytes (341 KiB). Download: 0 (painted at load).
- They sit in the existing 128 px pattern array: no new program, sampler, texture side or material feature. No red-dust
  surface: clay plays as dirt.
- Paint time (lane B's `paint-times.test.ts`, on this container while other sessions were running; the 128 px median
  that run was 2.2 ms against lane B's 1.5): rippled sand 2.5 ms, red clay 5.8 ms, river silt 7.9 ms; the slowest
  existing 128 px pattern in the same run was 7.2 ms (`core.marble`). **Clay and silt are at the edge of budget B6
  (5 ms on lane B's machine); lane B should measure them on a quiet machine.** The cost is the cell-distance search for
  the cracks and pebbles, already limited to the patches that have them.
- Prototype revision: `proto/art01-study` (this commit). Build: `pnpm build`; the map is `art01_study`.

### How each is painted (packages/client/src/materials/patterns.ts, `clayPaint`, `siltPaint`, `ripplesPaint`)

Every feature is sized in 128ths of the repeat, so 128 px carries the whole design.

- **Red clay.** Smooth worked clay: low mottling from two mid-frequency noise layers (nothing at the repeat's own
  wavelength, so no 4 m blotches), soft shallow drying cracks from a wrapped cell pattern (plates about 0.8 m), allowed
  only in about a third of the surface by a mask so they never close into paving, and sparse pale grit. Against the
  first round: half the crack density, softer and shallower cracks.
- **River silt.** Ten fine flow laminae across the repeat, gently warped, darker damp patches, and a few soft-edged
  3 to 8 cm pebbles in loose clusters on the drier patches only. Against the first round: base lifted from the
  reference `#604139` to `#7d5a50` (painted grounds draw darker than their colour, see "Colour" below), fewer,
  smaller, less regular pebbles.
- **Rippled sand.** Eight asymmetric wind ripples per 3 m (a gentle windward face, a short lee shadow), crests that
  wander and pinch, fine grain. Against the first round: about a third less relief and a darker base (`#c99e62`, was
  `#d9ae70`) so the limestone path stays the lightest thing.

## The controls (throwaway ids, never to land)

Each sample is set against the best tint of an existing ground I could reach:

| For | Control | How |
|---|---|---|
| clay | `core.study_clay_dirt` | Packed Dirt's `noise` pattern recoloured to `#ad5738` (data only) |
| silt (Jade) | `core.study_silt_dirt` | Packed Dirt recoloured to the silt's colours (data only) |
| silt (Sunken) | `core.study_silt_sand` | Desert Sand's scan × `#785f6f`, the tint fitted so its drawn colour matches the sample's |
| sand | `core.study_sand_sand` | Desert Sand's scan × `#ffde99`: the warmest it gets; a tint only darkens, so it can't reach the sand's lightness |
| swatches only | `core.study_clay_roots`, `core.study_silt_roots`, `core.study_silt_moss`, `core.study_sand_dirt`, Packed Dirt, Root Cover, Desert Sand, Dressed Limestone | Root Cover recoloured keeps its roots and leaves, Moss × a tint stays green: neither reads as clay or silt |

Moss and Root Cover also sit in the Jade courtyards as themselves (in the gallery's shade and along its posts). The
scan tints need a `GROUND_TINTS` line each: that is the "new tint code" the samples avoid.

## The views (so lane B can match them)

Map `art01_study` (throwaway, `testOnly`, written by `tools/proto/art01-study-map.mjs`): four identical courtyards
under one light, a watercourse on the left, a 3 m Dressed Limestone path to three steps and a square gateway, a
shaded gallery on the right. Centres: Jade control (−30, −30), **Jade samples (30, −30)**, Sunken control (−30, 30),
**Sunken samples (30, 30)**.

The stops are in lane B's own path format, one file per courtyard:
`docs/design/art/art01a-paths/path-art01_study-{jt,jp,st,sp}.json` (jt/st the controls, jp/sp the samples). With (x, z)
the courtyard's centre; `pos` is the seat's feet, yaw 0 looks along +z:

| Stop | pos | yaw | pitch | What it shows |
|---|---|---|---|---|
| approach | (x, 0.1, z − 9) | 0 | −0.05 | on the path, 22 m from the gateway, looking at it (lane B's approach: 22 m from the covered spot) |
| covered | (x, 0.9, z + 13.4) | −2.926 | −0.12 | inside the gateway, under its lintel, eye height, looking back over the path to the bank |
| overhead | (x − 4, 30, z − 6), held | 0 | −1.35 | 30 m over the bank-to-path strip, looking down (lane B's overhead) |
| near | (x − 1.2, 0.1, z − 14) | −0.915 | −0.3 | at the path's edge, the ground 2 to 8 m away, the bank and water beyond (lane B's near uses −0.1; −0.3 puts the ground in the frame) |
| far | (x + 6, 0, z − 28) | −0.353 | −0.03 | eye height from the far corner, a 40 m sightline across the ground (lane B's far) |

Taken by `tools/proto/art01-study-pictures.mjs`, which loads the page and places the seat exactly as
`tools/perf/art-baseline.mjs` does: `?test=1&seed=1&god=1&offline=art01_study&gamemode=core.tdm&bots=1&seats=1`,
960 × 540, render scale sharp, no frame cap, the bot taken out, the same `__sim` placement. The camera's eye came out
at 1.62 m over the feet, vertical field of view 1.35 rad. So

    node tools/perf/art-baseline.mjs --map art01_study --quality high --views 1 \
      --path docs/design/art/art01a-paths/path-art01_study-jp.json --out <file>.json --shots <dir>

walks the same stops (give `--out`: the default would write into the baseline's folder). **Three differences in my
pictures, each one call in the tool:** clouds off (`view.setWeather({ fall: 'none', amount: 0, wind: 0, fog: 0,
clouds: 0 })`: cloud shadows would light a control and a sample courtyard differently); characters and the held
weapon not drawn (they cover the ground; the small dark oval in the near views is the seat's own shadow); and
`--fine`, which paints the three samples at 256 px (`globalThis.__art01Fine`). The light is otherwise the map's own:
clear sky, no day cycle, nothing forced.

Sizes: 960 × 540 is one seat of a two-view screen in lane B's checklist; phone is 844 × 390 landscape and 390 × 844
portrait on Low; the split sheets are a real two-seat run (`seats=2`, Medium) on one 960 × 540 screen, two 960 × 270
views, both seats at the same stop (lane B turns seat 2 round; here both look the same way, and the pistol shows).

## The pictures (docs/pictures/, control left, samples right; I looked at every one)

| Picture | Shows |
|---|---|
| art01a-swatches-close.jpg | flat, a repeat drawn 256 px wide: each sample at 128 and 256 px, then its controls |
| art01a-swatches-repeat.jpg, -repeat-grey.jpg | flat, 6 × 6 repeats, colour and greyscale: where a repeat shows as a grid |
| art01a-jade-approach / -covered / -overhead / -near / -far .jpg | Jade Empire, each stop, High, 960 × 540 |
| art01a-sunken-approach / -covered / -overhead / -near / -far .jpg | Sunken Dynasty, the same |
| art01a-jade-grey.jpg, art01a-sunken-grey.jpg | approach, overhead and near in greyscale, High |
| art01a-jade-low.jpg, art01a-sunken-low.jpg | approach, overhead and near on Low |
| art01a-jade-128-vs-256.jpg, art01a-sunken-128-vs-256.jpg | the sample courtyard at 128 px against 256 px: near, covered, far, overhead, and the near foreground at 2× |
| art01a-jade-phone.jpg, art01a-sunken-phone.jpg, -phone-grey.jpg | phone landscape 844 × 390, Low: approach and near, colour and greyscale |
| art01a-jade-phone-portrait.jpg, art01a-sunken-phone-portrait.jpg | phone portrait 390 × 844, Low: approach |
| art01a-jade-split.jpg, art01a-sunken-split.jpg | two seats on one 960 × 540 screen, Medium: approach and near |

(The first round's `art01-study-*.jpg` stay as they were: the untuned patterns, a free camera.)

## My read

- **128 px is enough for all three; 256 px buys nothing here.** In the 128-vs-256 sheets the two are the same picture
  at every stop; at 2× in the near foreground the 256 px grit and crack edges are a little crisper and nothing else.
  What repetition there is comes from the repeat's length (3 and 4 m), which 256 px doesn't change. I did not try a
  256 px tile over a longer repeat (an 8 m clay): that is the one case where 256 px could reduce repetition, and it
  needs the painters to take a repeat count.
- **Red clay: the pattern, clearly.** The recoloured Packed Dirt is the right colour but a soft velvet with nothing to
  give it scale (near, far), and from 30 m its blotches line up as a 3 m grid (overhead; plainer still in
  swatches-repeat). The sample reads as dry clay from the first step to the far stop, and the cracks stay open, so it
  no longer looks like paving beside the path. Where repetition shows: from overhead the crack figure can be picked
  out every 4 m as a faint regular texture (less than the control's grid); at eye height I can't see it. On a phone
  the cracks still read in the near half of the view and fade to plain red beyond about 15 m.
- **River silt: the pattern, by a smaller margin.** Both controls give a believable dark bank from a distance. Close
  up the sample has grain and a flow direction; recoloured Packed Dirt is blotches, and tinted Desert Sand is a flat
  maroon that reads as paint (sunken-near, sunken-overhead). Where repetition shows: at a grazing angle 8 to 15 m away
  the laminae and damp patches line up into a regular scale-like stipple (jade-near, the bank); from overhead a fine
  even stripe. It is the weakest of the three up close; a calmer warp or fewer laminae would be the next thing to try.
  In value it sits well under the clay and the sand, and over the water's edge, in greyscale too.
- **Rippled sand: the pattern, by the widest margin.** No tint gets there: Desert Sand can't be lightened, and warmed
  to `#ffde99` it turns mustard with the scan's rust specks brought out (sunken-near, sunken-far). The ripples read at
  every stop, on Low and at phone size, and give the ground a direction. Repetition: the ripples are regular by nature;
  from overhead they are an even fine stripe with no visible 3 m seam or grid. No shimmer or moiré in these stills at
  the far stop; I did not check a moving camera.
- **The walking strip.** Jade: Dressed Limestone is far lighter than clay and silt in every view and in greyscale.
  Sunken: still close. In greyscale the path is only slightly lighter than the rippled sand on the approach and
  nearly equal from overhead (sunken-grey); it reads by its joints and by the ripples stopping, not by value. Against
  the darker control sand it reads by value. To make the strip the lightest thing by value the sand's base wants one
  more step down (about `#b98f56`), or the path a paler stone; not rendered here.
- **Steps and gateway** read in every sheet, phone portrait and greyscale included; no ground touches them.
- **Low:** the patterns draw as on High. The borders between grounds are hard cell edges (Low draws no soft borders)
  and the water is flat cyan: both are Low's, the same for controls and samples.

### Colour: what a real batch should know

Painted grounds draw darker and more saturated than their base colour, scanned grounds lighter. Measured from overhead
on the first pass: the silt sample painted at a mean of (100, 68, 60) drew as (60, 35, 29), while Desert Sand tinted to
a mean of (105, 72, 64) drew as (133, 84, 69), more than twice as light. With the lifted base (`#7d5a50`) the silt
draws as about (91, 59, 51), close to GPT's reference `#604139`. So a base is chosen from the drawn picture,
not from the reference hex: clay keeps `#ad5738` (it draws a deeper brick red), silt needs the lift, sand needs to be
darker than `#d9ae70`.

## What a real implementation would touch

- `packages/shared/src/map/materials.ts`: `PATTERN_IDS` gains `clay`, `silt`, `ripples` (appended).
- `packages/client/src/materials/patterns.ts`: the three painters and their `PAINTERS` lines; **not** in
  `FINE_PATTERNS` (128 px).
- `content/materials.json`: three Ground materials appended (`core.red_clay` dirt, `core.river_silt` dirt,
  `core.rippled_sand` sand), then `pnpm content:materials` / `pnpm content:rebuild` (the generated table, palette
  atlases, provenance: in-house, painted). The library is **155 materials today**; this makes 158.
- Ground themes: the three ids appended to the `grounds` lists of Moorland, Desert and Woodland (clay). **A Ground
  theme's `base` and the order of the themes must never change** (old maps resolve through them), and existing entries
  keep their place in each list.
- **`MAX_GROUNDS = 16` is per terrain** (a map's own `grounds` list), not a limit on the library: three more library
  grounds need no format change and no map format number.
- Not touched: `packages/shared/src/map/terrain.ts`, ground classes, ballistics tables, footsteps and impacts (the
  existing `dirt` and `sand` surfaces), shaders, samplers, `GROUND_TINTS`.
- Checks: the resolved-materials fixture, the coverage map (`maps/test_coverage.json`, through MapMaker, if its test
  asks for the new grounds), typecheck, `test:changed`, the `editor` and `visual` flows, MapMaker Ground paint with
  Undo and save/reopen, a shipped Moorland map and a Desert map before and after (must be identical), lane B's
  baseline diff and paint times, then these pictures again.

## Not done, not verified

- No GPU: everything is software rendering (SwiftShader). Colours and shapes carry over; shimmer in motion and real
  phone screens were not checked.
- 256 px over a longer repeat was not tried (above). The sand's darker base and a calmer silt were not rendered.
- Lane B's own tool was not run on the study map; the paths are in its format and the placement code is copied from
  it, but `--path` with these files is untested.
- Split-screen sheets show the held pistol and both seats facing the same way.
- Throwaway code on the proto branch touches `packages/shared/src/map/terrain.ts` (two `GROUND_TINTS` control lines
  and a picture-tool override), which is in the paused terrain session's area: study only, never to merge.
- `maps/art01_study.json` is written by the study's script, not MapMaker: a throwaway fixture on the proto branch only.

## Round two (2026-12-19): a calmer silt, a darker sand, clay over 8 m

Three small things from the lead's read of round one. Same branch, same fixture, same stops, same picture tool and
layout; still a study, nothing lands. Round one's text above is left as it was written: where it says the silt has ten
laminae or the sand's base is `#c99e62`, this section is the newer word.

### What changed

| Sample | Round one | Round two |
|---|---|---|
| `core.river_silt` (`silt`) | ten laminae, strong fine noise, damp patches, pebbles by a cell-distance search | smooth wet mud: two sets of thin, faint flow lines (5 and 8 across the 4 m repeat), each on its own gentle meander, the second at a slant, so they cross and never stack into rows; a low mid-frequency mottle and a fine grain; a few small pebbles from one cell each (no search). Same colours, 128 px, 4 m, shine 0.12 |
| `core.rippled_sand` (`ripples`) | base `#c99e62`, accent `#a07a48` | base **`#b98f56`**, accent `#93703f` (the same ratio). The painter is untouched |
| `core.red_clay` (`clay`) | 128 px over 4 m | unchanged. Tried beside it: `core.study_clay_8m` (`clay8`), the same painter told to lay two designs a side, 256 px over 8 m (the same 32 px a metre) |

How the variants are drawn side by side: throwaway materials `core.study_silt_r1` (round one's painter, kept),
`core.study_silt_b` (a fainter candidate), `core.study_sand_r1` (`#c99e62`), `core.study_sand_ae` (the neighbour
`#ae8650` / `#8a6a3c`), `core.study_clay_8m`, and a picture-tool hook `globalThis.__art01Swap` in `groundStyle`
(`--swap {"core.river_silt":"core.study_silt_r1"}`) that draws one ground as another on the one fixture. All of it
study-only. `tools/proto/art01-study-r2.sh` takes every capture, `tools/proto/art01-study-sheets-r2.mjs` makes the
sheets; `packages/shared/test/proto/r2-preview.test.ts` is a crude no-build look (flat repeats and a grazing view) I
used to tune the silt before building.

### Paint time (budget B6)

Lane B's `paint-times.test.ts`, run as its header says, three runs after the captures had finished (load average about
1.5; the 128 px median was 2.0 to 2.2 ms against lane B's 1.5):

| Pattern | Size | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| `core.river_silt`, round two | 128 | **3.4 ms** | **3.5 ms** | **3.5 ms** |
| round one's silt (`core.study_silt_r1`), same runs | 128 | 7.9 | 7.2 | 8.0 |
| `core.red_clay` (unchanged painter) | 128 | 7.3 | 6.8 | 6.7 |
| `core.rippled_sand` | 128 | 2.5 | 2.6 | 2.5 |
| `core.marble`, round one's "slowest existing" | 128 | 8.4 | 6.4 | 5.8 |
| `core.hex_tiles`, the steadiest slow existing one | 128 | 6.3 | 6.2 | 6.6 |
| `core.study_clay_8m` | 256 | 20.8 | 20.8 | 21.5 (256 px median 13.6 to 13.9) |

- **Silt is now less than half of round one's time and about half of the slowest existing 128 px patterns**: the
  cell-distance search and one noise layer are gone (four noise lookups, two sines, a few hashes a pixel).
- **Red clay is now the slow one of the three**: 6.7 to 7.3 ms here against round one's 5.8 ms. Its painter gained only
  a repeat-count parameter this round, and an earlier set of three runs the same hour gave 6.3 to 6.6, so I read the
  difference as this container's noise (marble moved between 5.8 and 8.4 in the same runs), not a real slowdown; but it
  sits level with the slowest existing patterns and over B6's 5 ms. Not asked for this round, not changed. Lane B's
  quiet machine should settle it; the cure, if wanted, is the one used on the silt (cracks without the nine-cell search).

### Pictures (docs/pictures/, round one always the left column; I opened every one)

| Picture | Shows |
|---|---|
| art01a-r2-silt-jade.jpg | silt on Jade Empire, round one against round two: near, the bank 8 to 15 m away at 2×, far, overhead |
| art01a-r2-silt-sunken.jpg | the same on Sunken Dynasty: near, far, overhead, covered (the sand changes too) |
| art01a-r2-silt-candidates.jpg | round one, round two as kept (A), and the fainter candidate B: near, the bank at 2×, overhead |
| art01a-r2-sand.jpg | sand base `#c99e62`, `#b98f56`, `#ae8650`: approach, near, far, overhead, High |
| art01a-r2-sand-grey.jpg | the same in greyscale: approach, overhead, near, covered |
| art01a-r2-sand-low.jpg, -low-grey.jpg | the three bases on Low: approach, overhead, near, colour and greyscale |
| art01a-r2-sand-phone.jpg, -phone-grey.jpg | phone landscape 844 × 390, Low, 1:1: approach and near, round one against `#b98f56` (and the neighbour, near) |
| art01a-r2-sand-phone-portrait.jpg | phone portrait 390 × 844, Low: approach, the three bases |
| art01a-r2-clay-8m.jpg | red clay 128 px over 4 m against 256 px over 8 m: overhead, the clay from overhead at 2.25×, far, near, approach |

### My read

- **Silt: the stipple is gone.** On the Jade bank at 8 to 15 m (silt-jade, second row) round one is a regular
  scale-like weave; round two is a smooth dark mud with a few long faint streaks running along the bank, and nothing
  lines up. From overhead round one is an even fine weave; round two is nearly plain, with a soft streak here and
  there and no figure I can pick out every 4 m. (My first try this round had strongly curved lines that drew one arc
  per repeat from overhead; straightening the meander and keeping every line faintly present along its whole length
  removed it. That version was never committed to the pictures.) The cost: it is quiet. Close up it reads as wet mud
  mostly by its colour, its darker value and its slight shine, not by detail; the pebbles are too few and small to see
  in any of these views. Candidate B (lines at 60%, no pebbles) is all but a flat colour from every stop: I kept A. If
  the owner wants more life in it, the safe direction is a little more line strength, not more lines.
- **Sand: `#b98f56` does it.** Mean brightness (luma, 0 to 255) of the path and of the sand beside it, measured in
  the captures:

  | Base | High, overhead: path / sand | High, approach: path / sand | Low, overhead | Low, approach |
  |---|---|---|---|---|
  | `#c99e62` (round one) | 171 / 153 | 159 / 133 | 156 / 141 | 145 / 122 |
  | **`#b98f56`** | 171 / 136 | 159 / 118 | 156 / 125 | 145 / 107 |
  | `#ae8650` | 171 / 125 | 159 / 108 | 156 / 115 | 145 / 98 |

  From overhead the path's lead over the sand goes from 18 to 35 (and 46 with the neighbour). In greyscale the strip
  is now plainly the lightest ground from overhead and on the approach, on High and Low, and on the phone sheets; in
  round one it was only just separable from overhead. The ripples read as before at every stop, on Low and at phone
  size, landscape and portrait: the relief is a ratio of the base, so it kept its contrast. `#ae8650` separates a
  little more but the sand starts to read as ochre earth, further from Sunken Dynasty's pale-sand reference, and it
  moves toward the gateway's sandstone in value. My pick is `#b98f56`, as the lead proposed.
- **Clay over 8 m: yes, it removes the 4 m figure, and I don't think it is worth it.** From overhead at 4 m the
  cracks are an even net and the same knot of cracks can be found every 4 m; at 8 m the cracks gather in uneven
  patches with open clay between and I can't find a repeat in the view (clay-8m, second row). At eye height (far,
  near, approach) the two are the same ground; only the particular cracks differ. The cost: 349,525 bytes against
  87,381 (RGBA8 with mips; +262,144 bytes, four times), a layer in the 256 px array instead of the 128 px one, and
  about 21 ms to paint against about 7 (inside B6's 30 ms for 256 px). With a soft-border copy on Medium and High the
  figures double (699,051 against 174,763). The figure it removes is faint, seen only from far overhead, and weaker
  than the grid of any tinted control, so for a match played at eye height I would keep 128 px over 4 m. If overhead
  views come to matter (a map plan, a spectator camera), this is the fix and it needs only the painter's repeat count
  and a scale of 8: no shader or sampler change.

### Round two: not done, not verified

- Still software rendering; no moving camera, no real phone.
- Clay's paint time was not brought down (not asked); see the table.
- The sunken silt sheet changes the sand with the silt (one "round one" capture serves both), as its title says.
- The variants are drawn through the `__art01Swap` hook, not painted into the fixture; round two's own state (the
  right-hand or middle column) is the fixture as it stands, with no swap.
- Round one's sheets (`art01a-*.jpg` without `r2`) were not re-made: they show round one's silt and sand.
- Lane B's tool was still not run on the study map.

## Round three (2026-12-19): red clay's value range and paint time, a silt stop, silt on the sand surface

For lane B's verdict on round two (wip/notes-b HANDOFF, "For lane A: ART01-a round two, lane B's verdict", 10:50 UTC;
evidence `proto/art-b-readability` 7e5f3eb0d). What it asked, in its words:

- "**Rippled sand: passes, no objection to engineering it.**" Untouched this round (engineering: `wip/art01-terrain`).
- "**Red clay: not yet.** Before engineering: more value range in the pattern. Now near-patch mean 0.190 against the
  control's 0.221, sd 0.015 on desktop, phone and split (0.019 on Low): near one tone in greyscale. Target: near-patch
  sd ≥ 0.02 on desktop, phone and split, the mean no further below the control's 0.22 than now; paint under B6's 5 ms
  in 3 of 3 quiet runs (now 4.7 / 6.1 / 4.7 ms at load about 1 …)."
- "**River silt: not measured yet.** No ground patch in the study paths falls on it. Please add a silt stop (a near
  stop on the silt, the patch in the lower left of the view, 5–40 % across, 62–90 % down) to the study paths; lane B
  measures it with round three. Its paint is fine: 2.4–3.5 ms."

And GPT (MASTER.md, "Lane coordination" and "MapMaker art collections"): silt takes sand's impacts and footsteps
(option 1a); the prototype had it on dirt. Same branch, fixture and light as before; a study, nothing lands. Rounds
one and two above are left as written.

### For lane B: what to measure

- **Revision:** `proto/art01-study`, this commit (the note's own; the painter is 7439b2c7e). `pnpm build`, map
  `art01_study`. Ids unchanged: `core.red_clay` (`clay`, dirt), `core.river_silt` (`silt`, **sand** now),
  `core.rippled_sand` (`ripples`, sand; untouched). Round two's clay is kept as `core.study_clay_r2` (`clay_r2`).
- **Paths:** the same four files, `docs/design/art/art01a-paths/path-art01_study-{jt,jp,st,sp}.json`, now six stops:
  approach, covered, overhead, near, far (all unchanged) and **`silt`** (new, fifth in the file):

  | Courtyard | `silt` stop: pos (feet) | yaw | pitch | Where |
  |---|---|---|---|---|
  | Jade control `jt` (−30, −30), Jade samples `jp` (30, −30) | (x − 10.5, 0.1, z − 14) | 1.2 | −0.3 | at the water's edge on the silt, looking across it to the clay and the path |
  | Sunken control `st` (−30, 30), Sunken samples `sp` (30, 30) | (x − 10.8, 0.1, z − 27) | 1.3 | −0.3 | on the silt strip where it is widest (2.5 m), looking across it to the sand and the path |

  On both, lane B's ground patch (5–40 % across, 62–90 % down) lies on dry silt at 1280 × 720, 844 × 390 and in each
  960 × 270 half of a split (worked out from the fixture's ground rule, then checked on the pictures: the patch is
  outlined in `art01a-r3-silt.jpg` and `-silt-phone.jpg`). On Sunken the strip is narrow: at the split's second seat
  (half a metre to the side) the patch's far corner takes in a little sand, which shows in its numbers below.
- **Command (lane B's own harness, as I ran it):**
  `node tools/perf/readability-shots.mjs art01_study@docs/design/art/art01a-paths/path-art01_study-jp.json …-jt.json …-sp.json …-st.json --stops near,silt --split-size 960x540 --label after2`

### What changed

| Sample | Round two | Round three |
|---|---|---|
| `core.red_clay` (`clay`) | low mottle that only darkened (toward the accent), soft shallow cracks, sparse pale grit; nine-cell search with `Math.hypot` and two hashes a cell | **more value range:** the mottle swings lighter than the base as well as darker (bleached dusty patches against damper ones), the cracks are darker at the core with a pale curled lip beside them, cracked ground a touch paler, pale and dark grit. Same colours (`#ad5738` / `#7d3a24`), same crack layout (same cell points), 128 px over 4 m, cracks still only in about a third of the surface (never a closed net). **Faster:** the cell points come from a table worked out once, distances stay squared until the end (no hashing, no `hypot` in the loop) |
| `core.river_silt` (`silt`) | surface `dirt` | surface **`sand`** (data only: `content/materials.json`). The painter and the look are round two's, untouched |
| `core.rippled_sand` | | untouched |

### Lane B's ground patch, measured with lane B's harness (greyscale mean / sd)

`tools/perf/readability-shots.mjs` from `proto/art-b-readability` 7e5f3eb0d, run on this branch's build (the file is
not committed here). It reproduces lane B's round-two numbers for the untouched grounds exactly (Jade control near
0.221 / 0.024, Sunken sand near 0.428 / 0.041). Full readout and sheets: `docs/design/art/art01a-r3-readout/`.

**Red clay, near stop** (Jade samples; round two's figures are lane B's own):

| Config | Control (Packed Dirt recoloured) | Round two | **Round three** |
|---|---|---|---|
| desktop 1280 × 720, Medium | 0.221 / 0.024 | 0.190 / 0.015 | **0.226 / 0.032** |
| phone 844 × 390 | 0.213 / 0.025 | 0.191 / 0.015 | **0.216 / 0.029** |
| split 960 × 540, view 1 | 0.227 / 0.022 | 0.208 / 0.015 | **0.221 / 0.033** |
| split, view 2 | 0.211 / 0.020 | 0.193 / 0.014 | **0.208 / 0.029** |
| desktop, Low | 0.220 / 0.024 | 0.236 / 0.019 | **0.267 / 0.037** |

Target met on every config: sd 0.029 to 0.037 (≥ 0.02), and the mean is now at the control's (within 0.005 on
desktop, phone and split) instead of 0.02 to 0.03 under it. (Two earlier tries this round, for the record: the first
had sd 0.031 but a mean of 0.19 to 0.20, under round two's on the split; the second sd 0.038, busier than needed. The
kept one is between them.)

**River silt, the new stop** (first numbers; lane B has none yet):

| Config | Jade control (Packed Dirt recoloured) | Jade `core.river_silt` | Sunken control (Desert Sand tinted) | Sunken `core.river_silt` |
|---|---|---|---|---|
| desktop | 0.195 / 0.027 | 0.165 / 0.010 | 0.174 / 0.050 | 0.223 / 0.039 |
| phone | 0.188 / 0.029 | 0.158 / 0.012 | 0.164 / 0.045 | 0.213 / 0.036 |
| split, view 1 | 0.205 / 0.026 | 0.166 / 0.009 | 0.205 / 0.080 | 0.264 / 0.063 |
| split, view 2 | 0.185 / 0.014 | 0.154 / 0.009 | 0.264 / 0.100 | 0.307 / 0.080 |
| Low | 0.195 / 0.027 | 0.213 / 0.014 | 0.186 / 0.052 | 0.212 / 0.035 |

- **On Jade (a clean patch, all silt) the silt reads as one tone: sd 0.009 to 0.014, under lane B's 0.02 line.** That
  is round two's calm mud as asked for then (the stipple removed), now with a number on it. It is darker than its
  control and than the clay beside it (0.165 against the clay's 0.226), so it separates by value and by its shine,
  not by pattern.
- **The Sunken figures are not a clean silt reading**: with lane B's harness (Medium, soft borders) the patch on that
  2.5 m strip takes in the blend toward the sand, which is where the 0.04 to 0.08 comes from; the control's includes
  the scan's relief. Jade is the number to judge the silt by. A wider Sunken silt strip would need the fixture
  changed (not done: the fixture is the same one lane B measured).
- If lane B wants silt over the 0.02 line, the safe direction is the one named in round two: a little more flow-line
  strength (the lines are at 0.15 now), not more lines; that is a constant, and paint time would not move.

### Paint time (budget B6), lane B's `paint-times.test.ts`

The container was not quiet this round (two other sessions building and testing: load average 5 to 5.8 throughout),
so six runs, in order; existing patterns and round two's clay measured in the same runs:

| Pattern (128 px) | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| **`core.red_clay`, round three** | 3.8 | 5.9 | 2.1 | 2.2 | 2.3 | 2.7 |
| round two's clay (`core.study_clay_r2`), same runs | 7.6 | 5.0 | 5.3 | 5.1 | 5.1 | 7.5 |
| `core.river_silt` | 4.0 | 4.0 | 2.4 | 2.5 | 5.3 | 2.8 |
| `core.rippled_sand` | 3.4 | 2.9 | 1.8 | 2.0 | 2.6 | 1.9 |
| `core.marble` (existing) | 5.9 | 3.9 | 3.9 | 4.3 | 5.0 | 5.2 |
| `core.hex_tiles` (existing) | 7.5 | 4.7 | 7.7 | 5.2 | 4.8 | 4.7 |
| 128 px median | 2.23 | 1.79 | 2.02 | 1.77 | 2.09 | 1.52 |

Earlier the same afternoon, with the load at 0.7 to 2.8 (the painter with slightly different constants, the same
operations): red clay 2.2 / 2.1 / 2.2, round two's clay 5.1 / 5.0 / 5.0, silt 2.5 / 2.5 / 2.4, sand 1.7 / 2.0 / 1.9,
marble 4.9 / 4.1 / 4.3, hex tiles 5.0 / 4.9 / 5.3.

**Red clay now paints in about 2.2 ms, less than half of round two's 5.0 on the same machine and under silt's.** Run 2's
5.9 came while the machine was at its busiest (every pattern moved that run or the next; silt read 5.3 in run 5), so
I read it as load, not the painter; but it is one run of six over 5 ms on a loaded machine, and lane B's quiet
three runs are the ones that count for "3 of 3".

### Pictures (docs/pictures/; I opened every one)

| Picture | Shows |
|---|---|
| art01a-r3-clay.jpg | red clay, round two (left) against round three: near, lane B's patch at 2.5×, far, overhead, approach; High, 960 × 540 |
| art01a-r3-clay-grey.jpg | the same in greyscale: near, the patch, far, overhead |
| art01a-r3-clay-low.jpg | on Low: near, overhead, approach |
| art01a-r3-clay-phone.jpg, -phone-grey.jpg | phone landscape 844 × 390, Low, 1:1: near and approach, colour and greyscale |
| art01a-r3-silt.jpg | the new silt stop, control (left) against `core.river_silt`, Jade then Sunken, lane B's patch outlined; then the old near stop for the bank beyond the clay |
| art01a-r3-silt-grey.jpg | the same in greyscale |
| art01a-r3-silt-low.jpg | the silt stop on Low, both themes |
| art01a-r3-silt-phone.jpg, -phone-grey.jpg | the silt stop at phone size (patch outlined), colour and greyscale |
| docs/design/art/art01a-r3-readout/sheet-art01_study-{jp,jt,sp,st}.jpg | lane B's harness's own sheets (near and silt; desktop, phone, split, Low, each beside its greyscale; the weapon shows, as in lane B's) |

Taken as before (`tools/proto/art01-study-r3.sh`, sheets by `art01-study-sheets-r3.mjs`): clouds off, characters and
weapon hidden, 960 × 540. Round two's clay is drawn through the `__art01Swap` hook; round three is the fixture as it
stands.

### My read

- **Clay: it now has a near and a far.** In round two the near ground was a flat brick red with hairline cracks; in
  greyscale (clay-grey, first two rows) the patch was close to one tone. Now there are paler and darker patches a
  step or two across, the cracks read as cuts with a lit lip, and the grit has both signs. It still reads as dry
  cracked clay, not paving: the cracks are the same open figure in the same third of the surface, and the mottle is
  soft-edged. The limestone path stays far lighter in every view and in greyscale. The cost: from overhead the ground
  is busier (clay-low and clay, overhead rows): a fine even dapple, no grid and no 4 m blotch I can pick out, but
  round two's overhead was smoother. On the phone the dapple and the cracks both read in the near half of the view.
- **Clay, what I would still watch:** the dapple is the pattern's own value noise, so on a large flat clay field at a
  grazing angle it reads a little like cloud shadow (far, right column). I kept it under the second try's strength
  for that reason. A real batch could trade a little mottle for more crack contrast and stay over the line.
- **Silt:** the stop does its job: the foreground is silt, with the clay (or the rippled sand) and the limestone path
  behind it for comparison. Against its controls the sample is the calm one: Packed Dirt recoloured is cloudy
  blotches, tinted Desert Sand a pebbly maroon scan; the sample is smooth wet mud with faint streaks and a rare
  pebble. Whether "calm" is under lane B's bar is lane B's call with the number above.
- **Sunken at the silt stop** also shows the sand against the path at a new angle: the ripples carry to the path's
  edge and the path is the lightest ground, in greyscale too.

### Round three: not done, not verified

- Software rendering again; no moving camera, no real phone. Paint times on a loaded container (above).
- Lane B's harness was run by me, not by lane B; its file is not on this branch.
- The Sunken silt strip is too narrow for a clean patch (above). The far courtyards' red ground at the edge of the
  Sunken silt pictures is the neighbouring Jade courtyard, a fixture artefact.
- Silt's surface change is data only; nothing in the study plays footsteps or impacts, so it was not heard.
- Round one's and round two's sheets were not re-made.
