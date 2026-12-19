# ART-B readability, "before" set (main 3930f828b, 2026-12-19)

Throwaway study on `proto/art-b-readability` (no game code, no map edits). Harness: `tools/perf/readability-shots.mjs`.
Sheets: `sheet-step_temple.jpg`, `sheet-sunken_kingdom.jpg` (rows: stops; columns: desktop 1280×720 Medium, phone 844×390 Medium, two-view split Medium, desktop Low; each beside its greyscale). Numbers: `readout.md` / `readout.json`.

Fixed: seed 1, `?test=1` (the default day cycle pinned, so the light is the same in every picture), CTF so the flags stand, arms-only first person, other players hidden, nobody fighting. Stops: the ART baseline's saved paths (approach, covered = inside, overhead, near, far) plus a flag view (6–12 m with a clear line of sight) and, on Sunken, a breakables view.

## Checklist

| Check | step_temple | sunken_kingdom |
|---|---|---|
| **Step edges** | The big stair (far stop) reads at every size: lit treads over darker risers, moss joints help in colour. In greyscale the treads still separate by value on Medium and on Low; split (each view 1280×360) and phone still let you count treads. | Few steps on the path; the plinths at the flag stop read by a lit top and a dark shadow line, in every config. On Low the stair in the overhead reads better than on Medium (no shadow over it). |
| **Openings** | Doorways are framed in orange trim. In greyscale the frame turns mid-grey and the opening reads from the darker room behind it. **On Low the interiors are lit flat** (no shadows), so the flag corridor reads pale and openings lean on the frame alone. | Dark doorways in sunlit walls (inside stop) read clearly at every size, including the split at 960×540. On Low the doorway interiors are still darker than the walls. |
| **Breakable cues** | None on this map (shared `isBreakableProp`: 0 props). | Amphorae at 10 m: 19/31 px desktop, 10/17 phone, 11/18 split. Greyscale contrast against their surroundings −0.15 to −0.17 (darker than what's round them) on Medium, **−0.03 to −0.13 on Low**. One drum is hidden behind the market stall. There's no breakable cue beyond the prop itself. |
| **Team markings** (CTF flag at 10 m) | 52 px desktop, 28 phone, 40 split. Greyscale contrast 0.26 Medium, **0.07 Low**. The flags in the other stops are inside rooms, so they're blocked from approach, inside and overhead. | 54 px desktop, 29 phone, 31 split. Greyscale contrast 0.22 desktop, 0.36 phone, **0.01 Low**: on Low the pale wall behind the flag is lit, not shaded, and the red-and-white cloth vanishes in greyscale. |

**Whole pictures (greyscale RMS contrast / edge density):**
- step_temple: 0.09–0.17 / 0.04–0.13 on Medium, 0.15–0.22 / 0.08–0.15 on Low.
- sunken_kingdom: 0.12–0.18 / 0.01–0.06 on Medium (dark sand, few edges), 0.13–0.19 / 0.07–0.21 on Low (unshadowed sand shows its ripples).

## Sand in shade (sunken_kingdom, lead's observation, 2026-12-19)
On Medium the sand in shade reads near-black and flat: the ground patch (the lower left of each view, clear of the gun; `readout.md`'s "ground" column) has a greyscale mean of 0.14–0.15 and a spread of 0.008–0.029 in approach, inside and far, on desktop, phone and split. Under about 0.02 it reads as one tone, the ripples gone. On Low the same patch is 0.18–0.23 with a spread of 0.03–0.08, and the pattern shows. For comparison, step_temple's ground is 0.17–0.42 / 0.07–0.14 on Medium. This is a note for lane A's ART01-a sand and silt samples, judged on this patch: does the pattern survive in shade on Medium? No lighting change from lane B.

## What the "after" set should watch
1. **Low loses shadow-based separation**: the flag on a pale wall and interior doorways. A new pale surface (limestone strip, rippled sand) behind a marking makes this worse. Re-measure the flag and breakable contrast on Low first.
2. **The phone and split views halve the pixel size of markings.** Sunken's flag at 10 m is 29–31 px, its amphorae 10–18 px. A busier ground pattern behind them would cut contrast further.
3. **Sunken's ground is dark and low in edges on Medium.** A lighter rippled sand raises edge density. Check that it doesn't drown the step edges and the amphorae.

## Caveats
- Software rendering (SwiftShader): the pictures and counts compare between runs; the frame times don't apply.
- **Sunken's split runs at 960×540**: at 1280×720 its two-view screenshot hung for 5+ min here. step_temple's split is 1280×720. Compare each map only against itself.
- **The overhead hold is fixed** (2026-12-19): the hold now lasts through the screenshot. Before, Sunken's Medium overhead had dropped to about 10 m while its slower screenshot was drawn. Every overhead is now taken 26–29 m up; the camera trails the re-place by about 3 m, recorded as `camY` per shot. Overheads were redone for every config.
- The marking contrast is a coarse proxy: one patch at the pole's or prop's middle against the ring around it (Weber, greyscale).
- Re-run on a build with lane A's ART01-a samples: `node tools/perf/readability-shots.mjs step_temple sunken_kingdom --out <dir> --label after` (sunken's split: `--only split --split-size 960x540`).
