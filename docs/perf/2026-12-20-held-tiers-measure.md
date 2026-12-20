# Held tiers: what your own gun's sharper copy costs (SG-MEASURE, 2026-12-20)

Lane B, the weapons session. The last step of QUEUE "Sharper guns in your hands": "a fresh GPU/frame-time measure at
High". Measurement only. No game code or content changed.

## Setup

- Build: `wip/weapons-batch-20261220` 4639e6e37. Its client is main 08d9ad317, plus the frame probe's first-frame fix
  and the muzzle flash's draw-once rule; neither touches models or textures.
- Page: local Chromium, software GL, 960×540. `/?offline=canyon&weapons=standard&test=1&god=1&bots=0&gamemode=core.tdm`,
  with `tiletrigger.graphics` set to low, medium or high.
- Guns: the five with the heaviest held copies in content/guns.json (56k–64k triangles). They are the Singularity
  Cannon, Swarm Launcher, Rotary LMG, Frost Bore and Flechette Launcher.
- Method: each gun is given in turn (`__give`), and you keep carrying the earlier ones. The probe waits for the held copy
  to swap in, then waits 3 s and reads:
  - the copy in your hands: path, triangles, texture bytes;
  - the page's texture bytes, counted like `textureBytes.ts`, with mips at 4/3;
  - geometry vertices, triangles drawn on a frame, and 40 frame intervals.
- Probe: [heldprobe.mjs](../verify/2026-12-20-held-tiers/heldprobe.mjs). Raw rows: [results.jsonl](../verify/2026-12-20-held-tiers/results.jsonl).

## Results

| Tier | Copy in hand | Triangles | Its textures | Page textures, 1st → 5th gun | Swap after the give (software GL) |
|---|---|---|---|---|---|
| Low | plain model (no held copy: `heldPaths` 0 throughout) | 14,000–17,676 | 3.0–4.4 MB | 276.5 → 289.9 MB | shown in 6–8 s |
| Medium | `.medium.glb` | 56,000–63,676 | 7.3–12.6 MB | 366.8 → 415.6 MB | 14–18 s |
| High | `.high.glb` | 56,000–63,676 | 28.3–33.6 MB | 464.4 → 595.1 MB | 28–31 s |

- **Low stays clean.** No held copy loaded at any point, and every gun is drawn from its plain model.
- **Each carried gun keeps its copy.** That is by design: `trimViewmodels` keeps the first-person guns you carry and
  drops the rest; view.ts says "about 30 MB of video memory each" at High. Measured:
  - High: page textures rise about 33 MB per extra heavy gun carried (464 → 595 MB over four more);
  - Medium: about 12 MB per gun;
  - Low: about 3 MB per gun.

  Carrying five of the heaviest guns at High holds about 150 MB of gun textures. With a device texture cap under 2048,
  High's held tier drops to Medium (`heldQuality`, deviceBudget.ts), about 7–13 MB a gun.
- **Triangles drawn.** The held copy adds about 42–46k triangles to a frame of 1.45–1.67 M at High, about 3 %.
  At Low the whole frame is 0.68–0.78 M.
- **Frame time.** Software GL here takes 0.5–1.7 s a frame. Within one tier, the five guns' medians move without a trend
  (High 1.42–1.73 s, against 1.67 s at the start). One gun's cost is under the noise of a software renderer. This needs
  a real GPU (below).
- **Not used:** the `drawCalls` column in results.jsonl is the engine's running total, not a per-frame count.

## Verdict and what's left

- The QUEUE item can close as measured. Every handheld gun has held tiers, Low loads none, and the cost per gun is the
  documented ~30 MB at High (12 MB at Medium) for each gun you carry.
- No change proposed.
- **For the hardware checklist** (docs/perf/2026-12-20-ktx2-hardware-checklist.md, on the owner's next capture):
  - frame time at High, with one heavy gun in hand against the starting sidearm;
  - the swap delay of a held copy on a real GPU. Here it is 28–31 s from the give, most of it the software decode of
    2048 maps.

  The only open question is whether 5 × ~30 MB is acceptable on 4 GB devices. The device budget's step-down covers
  new textures past its budget; this measurement didn't hit it on desktop.
