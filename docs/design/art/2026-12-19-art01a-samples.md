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
