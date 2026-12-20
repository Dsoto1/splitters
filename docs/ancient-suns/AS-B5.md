# AS-B5 · material rendering and memory as lane A's collection grows (lane B perf session, 2026-12-20)
Study only (GPT ANCIENT-SUNS.md "Next work" 1 and "Lane B"; lane B lead's claim in notes-b HANDOFF). **Desk part now; the matched run waits for lane A's neutral fixture** (revision, dimensions, host settings, camera stops: their handoff item 2). Builds on ART-B1 (docs/perf/2026-12-18-art-budget.md) and the ART baseline tool (tools/perf/art-baseline.mjs, docs/perf/2026-12-18-art-baseline.md).

## The collection on main 9b987c761 (content/materials.json, unchanged since 0f9400f92, 8 Dec)
| Kind (patterns.ts `patternSize`, materials.json `texture`) | Count | GPU memory each, per map that uses it (RGBA8 + mips) | Download |
|---|---|---|---|
| Pattern 128 px | 67 | 85 KiB | 0 (painted at load) |
| Pattern 256 px (`FINE_PATTERNS`) | 27 | 341 KiB | 0 |
| Scan 512 px, colour + normal | 61 | 2.67 MiB | ≤ 2 × 160 kB JPEG |
| Total | 155 | (a map that used all: 177 MiB, 163 of it scans: a bound, not a map) | |
A ground with soft borders costs its surface twice (its 2D copy beside the array layer, ART-B1 §1).

**The collection's size costs nothing by itself**: memory and draws are per map, for the surfaces a map uses. What grows with the collection is what a map may choose, so the budget is per map (ART-B1 B2: a map that adopts new surfaces stays within its baseline + 2 MiB, new maps ≤ 24 MiB of level arrays).

## The two Ancient Suns reference maps, as measured for ART-B1 (High, at the gate; software, counts carry over)
| | Jade Empire (`step_temple`) | Sunken Dynasty (`sunken_kingdom`) |
|---|---|---|
| Level array memory | 22.9 MiB (scans 93 %) | 51.7 MiB (scans 98 %) |
| Arrays | 128 px × 3, 256 px × 4, 512 px × 8 (+ normals) | 128 px × 4, 256 px × 2, 512 px × 19 (+ normals) |
| Blend borders (unmerged draws) | 4 | 5 |
| Texture units: level / busiest | 3–6 / 10 | 3–6 / 10 |
| Low | same memory (arrays kept), no blend borders | same |

## What each kind of addition costs (per map that uses it)
- **A pattern (128 or 256 px):** 85 or 341 KiB; no draw, no program, no sampler (a layer in the existing array). Paint at load: ≤ 5 / ≤ 30 ms (ART-B1 B6).
- **A scan:** 2.67 MiB and a download; at Sunken Dynasty's 19 scans the level is already 51.7 MiB: a phone pays it on Low too.
- **A new texture side or material feature** (another size, a glow, an extra map): a new merged group (one more draw per 128 m chunk in view), new programs (warm-up and a warmvariants case), possibly a sampler (level programs at 6 of 16): the expensive kind; ART-B1 B3–B5 rule it out unless agreed.
- **A ground with soft borders added beside others:** +1 blend-border draw on Medium and High (and in a reflecting water's pass).

## The matched run (when lane A's fixture arrives)
On the fixture's revision and camera stops: `node tools/perf/art-baseline.mjs --map <fixture> --quality {low,medium,high} --views {1,2} --repeats 3`, before and after each finish batch (`--diff`): level array memory by side, 2D textures left after the merge (named), programs at the gate and built on the path (must be 0), draws per view (merged / blend / other, reflection apart), frame p50/p95/p99 with spread. Software here: bytes, counts and programs carry over; frame times compare runs on this machine only. **Hardware untested**: the owner's Mac recording is the hardware evidence.

## Untested / open
- No ART01 surface has landed (the collection is as on 8 Dec), so no "growth" has been measured yet; lane A's ART01-a (3 × 256 px patterns, about 1 MiB a map, 2 with soft borders) is the first expected batch.
- High with two views can't finish in software here (ART-B1 §3): a GPU-only measurement.
