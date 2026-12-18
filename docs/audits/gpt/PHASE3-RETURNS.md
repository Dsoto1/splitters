# M01b · Setup screens and scrolling textures

[Phase 3](PHASE3.md) · [Status](STATUS.md) · [Original controls](PHASE2-RETURNS.md) · [Texture results](#scrolling-textures)

**Check 4 complete · 18 December 2026.** Each application cleanup passed on its own tested main revision.

## Setup screens

**M01b.1 passed on [main 973484586](https://github.com/Dsoto1/splitters/commit/973484586bd27a6189b493e1f2cdb82a7c10ed5e) · 18 Dec 2026, 11:26:33–11:33:16 UTC.** After ten Custom match → Back visits and ten separate warmed match returns, the delayed Home checks found **zero old screens, zero panels and a null setup pointer**. The [Phase 2 control](PHASE2-RETURNS.md) retained screens 1 and 10. This time the probe never removed a listener or cleared a pointer.

[Train 092149](https://github.com/Dsoto1/splitters/blob/973484586bd27a6189b493e1f2cdb82a7c10ed5e/docs/QUEUE.md#L486) included [Lane A’s cleanup](https://github.com/Dsoto1/splitters/commit/27b53b1a977ec58db306ce1d2c13dd3006683da0). The [preference callback](https://github.com/Dsoto1/splitters/blob/973484586bd27a6189b493e1f2cdb82a7c10ed5e/packages/client/src/frontend/frontEnd.ts#L563-L576) lives outside the setup builder. [Leaving the screen](https://github.com/Dsoto1/splitters/blob/973484586bd27a6189b493e1f2cdb82a7c10ed5e/packages/client/src/frontend/frontEnd.ts#L830-L854) clears the panel reference and aborts page listeners for that screen.

| Path | Evidence at Home | Old screens / panels |
|---|---|---:|
| Back × 10 | At the ninth early sample, visits 3–9 were still reachable. They cleared by the tenth sample. A further 3.1 s wait plus collection confirmed release. | 0 / 0 |
| Accessibility and re-entry | Options switched Reduce flashing off. Custom match reopened with it off. The Options change handler restored it while setup was open. Back and delayed collection followed. | 0 / 0 |
| Maple Court × 10 | All ten returns were clear at both early and settled checks. The final check at 30.815 s was also clear. | 0 / 0 |

### Controls and evidence

- Two fresh Chromium processes ran serially. The probe marked each `.screen.play` and `#match-setup` with the visit number and kept only weak references. It clicked inside the page to avoid automation retaining the last target. Two CDP collections with the first screen open still found root 1 and panel 1. Each of the 21 entries showed 67 map cards, a setup body, Back and controller Select hints, and a live panel identical to `FrontEnd.setupPanel`. Each Home sample found a null pointer.
- Back samples targeted 600 ms, then two collections per checkpoint. The ninth had 3,559 CDP listeners and 23,083 nodes. The delayed tenth had 103 and 2,618, matching the first return. The window had 35 listeners at both the first and tenth returns, including one Reduce flashing listener. `html.calm` followed on → off → off on re-entry → on, with stored values 0 then 1. The second toggle used the real Options control built separately as in the [fixture](https://github.com/Dsoto1/splitters/blob/973484586bd27a6189b493e1f2cdb82a7c10ed5e/e2e/run.mjs#L27020-L27100).
- A fresh page started ten Low Maple Court TDM matches from Custom match. The fixture requested one local player and 15 normal bots with voting off. Each worker confirmed the map, mode, 16 combatants and teams of eight. The probe waited for inventory, active play, prewarm and zero pending resources, then held for another 850 ms. Inspection ticks in order were 1441, 1484, 1459, 1626, 1480, 1483, 1394, 1482, 1450, 1458. In match 10 the probe opened the host controls programmatically, found four tabs in the separate pause setup panel, verified the weapon control under Rules and clicked Match without editing any setting.
- After each exit to Home, the probe targeted 0.65 and 4.5 s, then 30 s on the last return. With two forced collections per checkpoint, actual early reads took 1.250–1.504 s and settled reads 4.991–5.128 s from Home. Weak references to prior scenes also cleared. Both pages had zero script errors.
- Clean detached main, frozen pnpm 10.28.0 install, Node 24.22.3, Vite 7.3.7 production build. Checked all 4,753 public files against Git blobs. Both pages requested build version `9734845` after separating the two menu art indexes. Confirmed [enabled body culling](https://github.com/Dsoto1/splitters/blob/973484586bd27a6189b493e1f2cdb82a7c10ed5e/packages/client/src/game/view.ts#L1482-L1483), [T01 timing](https://github.com/Dsoto1/splitters/blob/973484586bd27a6189b493e1f2cdb82a7c10ed5e/packages/client/src/game/perfProbe.ts#L169-L194) and [per-camera recorder fields](https://github.com/Dsoto1/splitters/blob/973484586bd27a6189b493e1f2cdb82a7c10ed5e/packages/client/src/game/perfRecorder.ts#L96-L99).
- Localhost `/?test=1`, Playwright 1.56.1, Chromium 156.0.8078.79, SwiftShader, 960 × 540. As in Phase 2, the probe suppressed five WebGL draw entry points. These results cover reachability after collection. They leave natural collection timing, device performance, broader heap growth and deployment unmeasured.

## Scrolling textures

**M01b.2 · 16 December 2026**

**Pass on [integrated main 0f7188a57](https://github.com/Dsoto1/splitters/tree/0f7188a570135d7888a740eeb909cf1526487ecb).** Ten warmed Maple Court matches on one page created ten distinct ripple textures. All ten IDs were released. The exact starting cache returned after every match and remained intact at the final delayed check. A separate six-surface run and a dry-map control also left **zero extra effect IDs**.

### What changed

The [fix](https://github.com/Dsoto1/splitters/commit/e61d15df8fe7d9da9f6da30dff004eb8a2b0adf2) reuses the pattern pixels, gives each scrolling surface its [own texture](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/game/scenarioVisuals.ts#L1737-L1745) and [disposes the wrappers](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/game/scenarioVisuals.ts#L580-L588). Keep this approach while the dependency still reproduces the leak. A [standalone control](#dependency-control) caught it in this environment.

[Maple Court’s water_277](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/maps/maple_court.json#L6916-L6929) used the [Low fallback](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/game/scenarioVisuals.ts#L1684-L1687). The factory stack ran through `water → liquidMat → surfaceTexture → CreateRGBATexture`. Each enabled surface had its own ready 128 × 128 mipmapped RGBA texture, nonuniform 65,536-byte input, a live WebGL handle, one internal reference and a scene wrapper. Its material used the texture. Both offsets advanced over three scene frames at [UV scales](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/game/scenarioVisuals.ts#L1711-L1726) 1.60833 × 0.94167. These observations rule out a false pass from skipping the water effect.

### Repeated returns

The worker reported Maple Court, 8 + 8 combatants and Team Deathmatch for every row. Home started with IDs 0–11. Each listed ID was present during play, observed by the release hook and absent from the entire loaded cache at every subsequent checkpoint. Checks matched sets of internal IDs even when counts agreed.

| Visit | Worker tick at inspection | Ripple ID released | In play | Early | Settled | Delayed | Extra target IDs |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1478 | 52 | 353 | 12 | 12 | — | 0 |
| 2 | 1610 | 441 | 353 | 12 | 12 | — | 0 |
| 3 | 1613 | 830 | 353 | 12 | 12 | — | 0 |
| 4 | 1536 | 1219 | 353 | 12 | 12 | — | 0 |
| 5 | 1572 | 1608 | 353 | 12 | 12 | — | 0 |
| 6 | 1776 | 1997 | 353 | 12 | 12 | — | 0 |
| 7 | 1610 | 2386 | 353 | 12 | 12 | — | 0 |
| 8 | 1602 | 2775 | 353 | 12 | 12 | — | 0 |
| 9 | 1513 | 3164 | 353 | 12 | 12 | — | 0 |
| 10 | 1485 | 3553 | 353 | 12 | 12 | 12 | 0 |

The ordinary early reads completed at 1.258–1.617 s, settled reads at 5.011–5.250 s and the final read at 30.600 s after Home. The six-effect and dry controls used their own engines.

The [Phase 2](PHASE2-RETURNS.md) provenance run had an active ID 52 and an abandoned clone ID 53. In this run the first water surface used ID 52 without a second allocation in that path. IDs are local to each browser engine. The comparison rests on creation stacks, ownership, release and membership within each run.

### Separate controls

**Six active surfaces.** In a fresh warmed Maple Court match, the probe created five temporary client visuals below the map via the game’s visual factory. No map or simulation data changed. At worker tick 1635, the six surfaces used six distinct wrappers and internal IDs from three sets of pattern pixels. All six had nonuniform input, active materials and moving offsets over three frames. The engine released all six. Cache totals went from 12 to 358 in play and back to 12 at all three checks, including 30.464 seconds.

| Surface | Internal IDs | Pixel dimensions | Observed UV behavior |
|---|---|---|---|
| Original water and extra lava | 52, 401 | 128 × 128 | Both moved along U and V. Lava scaled 1 × 2. |
| Two [field sheets](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/game/scenarioVisuals.ts#L1774-L1790) | 402, 404 | 64 × 64 | Scaled 2 × 2 and 4 × 2. V advanced by 0.0392 on each. |
| Two [gravity columns](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/game/scenarioVisuals.ts#L1814-L1836) | 403, 405 | 64 × 64 | Scaled 2 × 2 and 4 × 2. V changed by −0.00672 and +0.01344. |

**Dry control.** [Whiteout Station](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/maps/whiteout_station.json#L1-L6), same settings, worker tick 1762. The warm scene had no flowing textures, no pattern entries and no surface-factory allocations. Its cache went from 12 to 414 in play and returned to the same 12 IDs at each check, including 30.585 seconds. This establishes the zero-target comparison. Only the positive cases support the disposal verdict.

### Dependency control

A fresh WebGL2 engine imported Babylon.js 9.32.0 alone, with drawing enabled. Each row used a new scene and a 128 × 128 mipmapped RGBA base. Dispose the copies and base, read the cache, then dispose the scene and read again. The same engine carried earlier leaked IDs into the next row.

| Copies in addition to base | Before | After wrappers | After scene | New IDs left |
|---|---:|---:|---:|---|
| None | 0 | 0 | 0 | None |
| 1 clone | 0 | 1 | 1 | 2 |
| 4 clones | 1 | 5 | 5 | 4–7 |
| 10 clones | 5 | 15 | 15 | 9–18 |
| 4 independently allocated | 15 | 15 | 15 | None |

In the [locked package](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/pnpm-lock.yaml#L141-L142), `Materials/Textures/rawTexture.js` (lines 69–76) constructs a null-data texture and then redirects the wrapper to the base. Each abandoned ID had a handle and one reference. The independent copies added no survivors. Recheck the clone rows before adopting that path again.

### Reproduction and limits

- Detached, clean [main](https://github.com/Dsoto1/splitters/commit/0f7188a570135d7888a740eeb909cf1526487ecb), frozen pnpm 10.28.0 install, production Vite 7.3.7 build with hidden source maps. All 4,748 public assets were checked against the pinned Git blobs. [Body culling](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/game/view.ts#L1427-L1429), [start-to-start attribution](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/game/perfProbe.ts#L169-L201) and [camera columns](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/game/perfRecorder.ts#L96-L99) remain integrated.
- The first version check stopped before entering a match because menu art uses its own content hashes. The corrected check separates only exact filename/hash pairs from the pinned portrait and icon indexes. Every measured page requested [build-versioned assets](https://github.com/Dsoto1/splitters/blob/0f7188a570135d7888a740eeb909cf1526487ecb/packages/client/src/assetUrl.ts#L7-L10) with the single revision `0f7188a`. No game was started on the public site.
- Localhost, Playwright 1.56.1, Chromium 156.0.8078.79, SwiftShader WebGL2, 960 × 540 at Low. Seed Custom match before loading `/?test=1`. Use one local player and 15 normal bots, teams of eight, voting off. On one page, enter and leave ten matches through the menu. Use fresh pages for the two additional controls. Keep all runs serial.
- Wait for inventory, playing, prewarm and zero pending scene resources, then hold at least 850 ms. Match the live material and scrolling list to the raw factory’s ID, stack, input variation, dimensions and cache membership. Record releases without holding textures. Compare all engine IDs against the pre-entry and initial sets. A missing surface, mismatched worker roster or changed engine invalidates the comparison.
- After Home, target 0.65 and 4.5 seconds on every visit and 30 seconds on each final visit. Request two CDP collections at each checkpoint. Actual read times include collection and scheduling. No page errors were recorded.
- As in Phase 2, the game probes suppressed five WebGL draw entry points. Uploads and resource lifetimes ran. Pixel appearance, higher graphics tiers, physical GPU residency, frame rate, the broader heap delta and old setup-screen reachability remain outside this verdict.
