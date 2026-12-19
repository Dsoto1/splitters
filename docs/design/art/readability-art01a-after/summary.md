# ART01-a round two, readability after-set (lane B, 2026-12-19)

Build: `proto/art01-study` at 16e4e0ddd (lane A's round two). Map `art01_study`, lane A's four courtyards and stops
(docs/design/art/art01a-paths on that branch): Jade control (jt) / Jade samples (jp, red clay), Sunken control (st) /
Sunken samples (sp, rippled sand). Each at desktop 1280×720 Medium, phone 844×390, two-view split 960×540 and Low, each
beside its greyscale (sheets here). Harness: tools/perf/readability-shots.mjs on `proto/art-b-readability`
(`<map>@<path file>`). Software rendering: pictures and numbers compare, times don't.

## Ground patch (greyscale mean / sd; sd under about 0.02 reads as one flat tone)

| stop | config | Jade control | Jade clay | Sunken control | Sunken sand |
|---|---|---|---|---|---|
| near | desktop | 0.221 / 0.024 | 0.190 / 0.015 | 0.422 / 0.030 | 0.428 / 0.041 |
| near | phone | 0.213 / 0.025 | 0.191 / 0.015 | 0.411 / 0.033 | 0.418 / 0.044 |
| near | split | 0.227 / 0.022 | 0.208 / 0.015 | 0.430 / 0.030 | 0.439 / 0.041 |
| near | low | 0.220 / 0.024 | 0.236 / 0.019 | 0.426 / 0.028 | 0.428 / 0.041 |
| overhead | desktop | 0.297 / 0.105 | 0.221 / 0.066 | 0.282 / 0.125 | 0.309 / 0.087 |

- **Rippled sand** keeps its pattern at every size and on Low (near sd 0.041-0.044 against the control's 0.028-0.033;
  the before set's Sunken sand in shade was 0.008-0.029 on Medium). The limestone path still reads lighter than the
  sand in greyscale at every stop.
- **Red clay** reads darker than its control (near mean 0.19 against 0.22) and flatter up close (sd 0.015, under the
  0.02 line, on desktop, phone and split; 0.019 on Low). By eye its crack pattern shows on the sheets; at 0.015 the patch
  reads close to one tone in greyscale. Worth a look before engineering: a little more value range in the pattern.

## Paint time (budget B6, 5 ms at 128 px), this container quiet (load about 1)

| Pattern | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| `core.red_clay` | 4.7 | 6.1 | 4.7 |
| `core.river_silt` | 2.4 | 3.5 | 2.5 |
| `core.rippled_sand` | 1.9 | 1.8 | 1.8 |
| `core.hex_tiles` (existing) | 7.2 | 4.4 | 4.4 |
| `core.marble` (existing) | 4.1 | 4.1 | 4.0 |
| 128 px median | 1.42 | 1.55 | 1.51 |

Red clay sits at the budget (two runs of three under 5 ms), level with the slowest existing 128 px patterns.
