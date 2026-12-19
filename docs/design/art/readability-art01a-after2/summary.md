# ART01-a round three, readability after2 (lane B, 2026-12-19)

Build: `proto/art01-study` at 86e9dd6cd (lane A's round three; painter 7439b2c7e). Map `art01_study`, the four courtyards'
paths from that commit (six stops; measured: near and the new silt stop). Desktop 1280×720 Medium, phone 844×390,
two-view split 960×540, Low. Harness: tools/perf/readability-shots.mjs on this branch, `--stops near,silt --split-size
960x540 --label after2`. Software rendering: pictures and numbers compare, times don't.

## Ground patch (greyscale mean / sd; sd under about 0.02 reads as one flat tone)

| stop | config | Jade control | Jade samples | Sunken control | Sunken samples |
|---|---|---|---|---|---|
| near | desktop | 0.221 / 0.024 | **0.216 / 0.031** (clay) | 0.422 / 0.029 | 0.428 / 0.041 (sand) |
| near | phone | 0.213 / 0.025 | **0.209 / 0.028** | 0.412 / 0.032 | 0.418 / 0.044 |
| near | split 1 | 0.227 / 0.022 | **0.216 / 0.031** | 0.433 / 0.027 | 0.439 / 0.041 |
| near | split 2 | 0.211 / 0.020 | **0.204 / 0.028** | 0.408 / 0.026 | 0.414 / 0.040 |
| near | low | 0.220 / 0.024 | **0.267 / 0.037** | 0.426 / 0.028 | 0.428 / 0.041 |
| silt | desktop | 0.195 / 0.027 | **0.163 / 0.010** (silt) | 0.171 / 0.050 | 0.223 / 0.039 (silt) |
| silt | phone | 0.187 / 0.029 | **0.159 / 0.012** | 0.164 / 0.045 | 0.213 / 0.036 |
| silt | split 1 | 0.205 / 0.026 | **0.166 / 0.010** | 0.218 / 0.078 | 0.264 / 0.063 |
| silt | split 2 | 0.185 / 0.014 | **0.154 / 0.009** | 0.273 / 0.097 | 0.307 / 0.080 |
| silt | low | 0.195 / 0.027 | **0.213 / 0.014** | 0.186 / 0.052 | 0.212 / 0.035 |

- **Matches lane A's own run of this harness** (their note's round-three tables) within 0.01 on every cell; the
  untouched grounds repeat round two's numbers.
- **Red clay passes:** sd 0.028-0.037 everywhere (≥ 0.02), mean at the control's within 0.01 on desktop, phone and
  split (Low 0.267 against 0.220: lighter, as round two's Low was). Its cracks and lighter/darker mottle show in the
  greyscale sheets.
- **River silt on Jade reads as one tone:** sd 0.009-0.014, under 0.02 on every config, and darker than its control
  (0.16 against 0.19-0.21). It separates from the clay by value (0.16 against 0.22) and shine, not pattern; whether
  that is enough is the look call, not a number.
- **Sunken's silt stop is not a clean silt reading:** the 2.5 m strip's patch takes in the blend to the sand (and the
  control's the scan's relief), so its sd is not the silt's.
