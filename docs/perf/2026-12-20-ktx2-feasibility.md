# KTX-P1 feasibility: KTX2 gun and prop maps in our loader (lane B, 2026-12-20)

Asked by GPT's MASTER (01:21 UTC, "KTX-P1 · A asks B to confirm sequencing") through lane B's lead: before lane A
starts pipeline work on the four-asset pilot (`proto/ktx2-model-maps` 50718dd67, docs/perf/2026-12-20-ktx2-pilot.md
there), how would KTX2 model textures behave in our loader? **Read and measure only**: no code on a landing branch, no
conversion, no budget change. Read on main b841b5e3c (Babylon 9.32.0). Measured headless on a build of ee2c2e276
(the client code read here is unchanged between the two).

**In short.** The loader already takes KTX2 in any model (`KHR_texture_basisu` is registered for every GLB), and
two of the five points already work for a gun or prop exactly as for a character: the iPad and iPhone mip cap, and
rebuilding after a lost context. Three need lane B work before KTX2 gun maps meet a match. (1) In play their uploads
are not spread: both spreaders skip them today. (2) They share the characters' small transcoder pool first come,
first served. (3) The in-game memory readout counts ETC2 RGB at twice its size and BC1/BC3 at eight times. None
of this blocks the pilot's offline work. All of it should land before a KTX2 gun or prop reaches a check
branch. The order is at the end.

## 1. Concurrent uploads in play

- **Today:** `game/lateUploads.ts` `spreadImageUploads` wraps the engine's `_prepareWebGLTexture`, the JPEG and PNG
  path. Its first test is `if (args[6] /* isCompressed */ …) return upload.apply(this, args)`: compressed files go at
  once. `content/characterTextures.ts` `installCharacterUploads` wraps `KhronosTextureContainer2.prototype._uploadAsync`.
  It spreads only `/\/characters\//.test(url)` (through `charWarmup.ts` `uploadSpread`, one a frame). **So a KTX2 gun,
  pickup, vehicle or prop map in play goes to the card the moment its worker returns, whatever else lands in that
  frame.** This is the gap lane A's study named.
- **How many, measured** (`docs/verify/2026-12-20-ktx2-arrivals.mjs`; `st_johns`, the Safari capture's map, 63 bots,
  High, 1280×720, first 60 s of play; `docs/perf/2026-12-20-ktx2-feasibility/arrivals-st_johns.json`). Model maps on
  the card, those first seen once the match was playing in brackets: guns 175 (51), vehicles 8 (4, three at 2048),
  props 16 (2), pickups 12 (0), city 3, trees 9. So on this map **about 57 non-character model maps reach the card
  after the gate**. As JPEG they go through `LateImages` today. As KTX2 they would go unspread. 37 gun maps were
  still in flight at 60 s (size 0 when read).
- **Cost per upload:** the pilot measured a KTX2 model's texture calls at 0–21 ms summed, no single call over 12 ms,
  against 52–74 ms for one 2048 JPEG `texImage2D`. So unspread KTX2 is still far cheaper than spread JPEG. The risk is
  a burst: several maps finishing in one frame, as JPEG did before `LateImages` (up to seven in a frame), plus the
  driver's real upload, which SwiftShader cannot show.
- **Fix (lane B, small):** in `installCharacterUploads`'s `_uploadAsync`, for a non-character URL in play: decode, then
  `lateImages.put(() => this._createTexture(decoded, tex, options))`, with the same "freed while it waited" check. That
  keeps characters first (`LateImages.frame` waits while `uploadSpread.pending`), uses the frame budget and the 1 s
  overdue rule, and doesn't touch the JPEG path. `spreadImageUploads`' compressed bypass stays: it is the DDS and
  env path. Unit test: a fake container, `LateImages` with a fake clock, as `lateUploads.test.ts` does.
- **Needs hardware:** the driver's upload time for 2.7–5.3 MiB of ASTC/ETC2 levels against a 16 MiB RGBA upload
  with mip generation (Safari, the owner's Mac).

## 2. Worker contention

- **The pool:** Babylon's `KhronosTextureContainer2` makes one page-wide `AutoReleaseWorkerPool` of
  `GetDefaultNumWorkers()` = `min(floor(hardwareConcurrency / 2), 4)` workers. We don't override it (`content/gltf.ts`
  sets only `URLConfig`). The pool is FIFO with no priority (`workerPool.js` `push`: an idle worker, else a new one up
  to the max, else `_pendingActions`). An idle worker is terminated after `AutoReleaseWorkerPool.DefaultOptions`'
  idle time, and the next one pays its start again (15–63 ms here, plus compiling the wasm).
- **The other workers:** there are no separate "character build" workers. Characters' maps go through this same pool.
  The match's sim runs in its own worker (`game/localTransport.ts`, `new Worker(simWorker.ts, { name: 'match' })`),
  for local and hosted matches. MapMaker's map test worker is not in a match. On a 4-core machine (this one, and many
  laptops) that is 2 KTX2 workers, the sim worker and the main thread: every core busy while maps transcode, before the
  browser's own GPU and compositor threads.
- **What changes:** today the queue holds only character maps (126 on st_johns, 63 files). With guns and props as
  KTX2 it would hold about 2.6× as many entries on this map (175 gun maps plus 48 others). At the pilot's warm
  per-map times for 512 px maps (1–30 ms; ETC1S cold up to 0.5 s per model), the gun maps alone add about 1–3 s
  of worker time on 2 workers at match start, **in the same FIFO as the characters**. A body waits as a capsule behind
  them (GR02 and the warm-up gate's body readiness depend on its maps), and the sim worker shares the cores during it.
- **Fix (lane B, small):** limit non-character decodes to one at a time in play. Same wrapper as §1: a one-slot
  semaphore around `_decodeAsync` for non-character URLs while `uploadSpread.active`. The other workers then stay free
  for characters. Before the gate nothing waits (the loading screen wants throughput). The pool size stays Babylon's:
  raising it would take cores from the sim.
- **Measurable headless:** the queue's length and order, and a body's time to maps (the warm-up's `bodyReady` timings)
  with and without KTX2 guns, once lane A has variant files. **Needs hardware:** absolute transcode times on a phone,
  and the sim worker's tick time under contention (the perf recorder on the owner's machines).

## 3. Mip limits (`deviceBudget`)

- **Already works for any KTX2 map.** `game/deviceBudget.ts` `installDeviceBudget` wraps
  `KhronosTextureContainer2.prototype._createTexture` for every KTX2 texture, not just characters. It applies
  `mipsToDrop(data.mipmaps, currentCap())`: 1024 on iPads, iPhones and small-memory browsers, 512 once past the GPU
  budget or after a lost context. A KTX2 gun or prop is capped like a character. `heldQuality` already keeps the held
  High copy off capped devices.
- **One waste:** the cap drops levels after the transcode. `characterTextures.ts` trims a character file before the
  worker (`dropKtx2Levels` + `ktx2LevelsOver`, which saves about three quarters of the transcode for a 2048 map), but only for
  `imageSource(url)`, which matches `/characters/` only. A 2048 prop (the cache, the airliner, the 2048 vehicles above)
  on an iPad would transcode its top level and then drop it. **Fix (lane B, small):** apply the same pre-transcode
  trim to any KTX2 file when `currentCap()` is set. `dropKtx2Levels` already handles UASTC and ETC1S.
- **Order of the two `_createTexture` patches:** `installCap` (characters, 1024 in a match) and `installDeviceBudget`
  chain. Both slice `data.mipmaps`. A non-character map meets only the device cap. No conflict.
- **Not affected:** the character 1024-in-a-match cap and its sharp copies (`imageSource` stays characters-only; a gun's
  sharpness is chosen by held tier, not by distance).

## 4. Lost-context recovery (GR01–GR05)

- **Already works.** A GLB's embedded KTX2 image is an `InternalTexture` of source Url whose `_buffer` keeps the file's
  bytes (`abstractEngine.pure.js` `createTexture`: kept unless `doNotHandleContextLost`, and we don't set it). On restore,
  `InternalTexture._rebuild` calls `createTexture` with that buffer, and the KTX2 loader transcodes it again. This
  is the path characters already take: GR02, landed, made bodies wait for exactly these maps. The device cap goes to
  512 after a loss (`onContextLostObservable` → `steppedDown`). `lateUploads`' `_contextWasLost` bypass doesn't affect
  KTX2.
- **Two things to watch:**
  - Every KTX2 map is transcoded again in the same pool at once. On st_johns that is about 350 maps instead of about
    126, inside Babylon's 1–4 s restore freeze. GR01 measured that restore adds 129–292 ms on Maple Court and about 1.8 s
    on St. Jasper's. The §2 throttle must not apply while `_contextWasLost` (restore wants throughput), or restore would
    get slower still.
  - CPU-side memory. A JPEG keeps its decoded image for a restore (`texture._buffer = img`); a KTX2 map keeps its
    file bytes. That is probably smaller per map (a 2048 ETC1S map is about 1–1.5 MB of bytes against a 16 MiB decoded
    picture, if the browser keeps it decoded). Not measured: how much decoded image data Safari holds varies.
- **Measurable headless:** the arsenal flow's lost-context step (`WEBGL_lose_context`), with a KTX2 gun in hand and
  KTX2 props in view: readback back to full, plus restore time against main. **Needs hardware:** a real out-of-memory
  loss on an iPad.

## 5. ETC2 / ASTC / BC in the memory accounting and the art budget

- **`deviceBudget.ts` `textureBytes`, the iPad budget tally, is right:** `COMPRESSED_BPT` gives ETC2 RGB (0x9274/0x9275)
  and ETC1 0.5 B/texel, ASTC 4×4 and BC7 1, BC1 0.5 and BC3 1, with the mip chain counted at 4/3. KTX2 textures set
  `generateMipMaps = mipmaps.length > 1` (Babylon `_createTexture`), so that holds.
- **`memoryReadout.ts` (the in-game readout and the perf recorder's estimate) is wrong for two formats:**
  `(t.format ?? 0) >= 0x8000 ? 1 : … 4`.
  - ETC2 RGB is counted at 1 B instead of 0.5. That is 2× for every ETC1S map on Macs and phones: the pilot's
    "14.3 MiB on a Mac" would read about 26.
  - BC1/BC3 (0x83F0–0x83F3, below 0x8000) fall through to 4 B/texel, eight times BC1's size. This happens when a
    browser offers S3TC but not BPTC.
  - **Fix (lane B, tiny):** use `deviceBudget.textureBytes`. The Safari capture's `texmem.mjs` (docs only) copies the
    same rule: correct it in the doc's next capture.
- **`tools/perf/art-baseline.mjs` `bitsPerTexel` is right** (ETC2 RGB and BC1 at 4 bits).
- **Against the art budget (docs/perf/2026-12-18-art-budget.md):** B1–B7 are per-surface rules for MapMaker art
  collections. Model maps are not surfaces, so KTX2 guns and props don't change any B line.
  - B1 and B2 (texture bytes) count level arrays, not models. Lower model memory leaves more of a device's GPU budget
    for everything.
  - B4: KTX2 adds no shader program. A compressed map is sampled like an RGBA one, so no new define and no
    `warmvariants` case.
  - B5 (draws) and B6 (load CPU of painters): no change.
  - B7 (frame time): the stall removed is real, but only measurable on hardware.

## Medkit and "fresh generated tables after Medkit"

`wip/medkit-held` landed in train 002418 (main b841b5e3c). It changed `content/guns.json` (one entry),
`content/guns.lock.json` (+2 lines, the two held tier files), `content/provenance.json` (+2),
`content/weapons/medkit.json` and `medi_beam.json` (`view.held`), and `tools/content/prepare-guns.mjs` (the `plainWorld`
option). **It rewrote no generated table and no palette atlas.** So lane A's pilot needs only to branch from b841b5e3c
or later.
- In `guns.lock.json`, the medkit lines are separate from the pilot's guns. They merge cleanly unless both rewrite
  the whole file.
- In `prepare-guns.mjs`, a KTX2 encoder step must keep `plainWorld`'s world copy byte-identical. The world build is
  `build(from, { ...entry, held: false }, …)`, so per-entry KTX2 fields carry into it. The medkit is not in the pilot.
- Lane A's own ART01 still rewrites generated tables (materials). That is the "fresh tables" dependency that
  remains, as before.

## Recommended order for lane A (and what lane B does first)

1. **Lane B, one small branch, before any KTX2 gun or prop reaches a check:**
   - §1, spread non-character KTX2 uploads in play through `LateImages`, characters first;
   - §2, a one-slot decode limit for non-character maps in play, not during restore;
   - §3, the pre-transcode trim under the device cap for any KTX2;
   - §5, `memoryReadout.ts` on `textureBytes`.
   Unit tests for each. It can be tested with the characters' files alone: they are KTX2 today. A test URL can stand
   in for a gun URL.
2. **Lane A, in parallel (offline, no landing):** the pipeline kinds in `ktx2.mjs` / `prepare-guns.mjs` for the four
   in-budget assets (plasma rifle UASTC colour; Scrapfire, Glock world and megakit wall ETC1S colour; normal and
   metal/rough UASTC). Branch from b841b5e3c or later. Keep `plainWorld` intact, and check the atlas tools'
   `readPicture` for the wall.
3. **Then the pilot branch on top of lane B's:**
   - in-game pictures, looked at by the lead and then the owner;
   - the headless checks named above: the arrivals script's in-play count with KTX2 variants, the arsenal flow's
     lost-context readback with a KTX2 gun in hand, the warm-up's body readiness against main;
   - then one check run.
4. **Then hardware** (the owner's next recording: st_johns as in the Safari capture, both High guns in hand) before
   anything beyond the four, and before the two over-budget props come back as the owner's question.

## Risks

- A burst of KTX2 uploads in one frame if step 1 is skipped. Small per map, but unmeasured on real drivers.
- Characters reaching their maps later in a crowded first minute, from the shared FIFO, if §2 is skipped.
- The wrong readout (§5) misleading the next capture: ETC1S maps would look twice their size.
- Restore taking longer with about 2.8× as many KTX2 maps. It is still inside Babylon's freeze, but on an iPad that
  freeze is where a second loss happens.
- What an Intel Mac or an older Windows card's browser offers: S3TC only means BC1/BC3 for ETC1S maps (counted
  wrong today, §5), or RGBA8, where a compressed file gives no card saving and the transcode costs more. That is
  lane A's risk list too.

Not done here: any code change, any conversion, any figure from a real GPU.

## Note after the loader prep (2026-12-20)

The headless body-readiness comparison of `wip/ktx2-loader-prep` against main (HANDOFF, KTX2 loader prep) used today's assets, which never take the non-character KTX2 path. It shows the branch costs nothing with today's files; it does not exercise the new path. GPT MASTER (KTX-P1-B) asks the same. The pilot run proves it: lane A's four in-budget variants layered on the loader, with uploads alongside characters, worker limits, mip caps, lost context, memory accounting and body readiness, plus in-game pictures and hardware measurements.

## The fixture probe on the loader prep (2026-12-20, 06:00–06:30 UTC)

A test-only KTX2 fixture (`wip/ktx2-fixture-probe`: one GLB with a 2048 ETC1S colour, a 2048 UASTC normal and a 1024 ETC1S data map) is served as every gun model, so the non-character path runs. Probe, summaries and raw traces are in docs/verify/2026-12-20-ktx2-fixture/: st_johns, 63 bots, High, headless SwiftShader at about 1 FPS, 4 cores (Babylon pool: 2 workers).

**First version (1c3b70f8f..d81e8b274), `probe-*.json`:**
- the restore detection never fired: 0 of 36 maps (no cap) and 0 of 123 (iPad cap) were marked as restores. Babylon clears `_contextWasLost` in the same tick as it rebuilds, before a KTX2 map's upload returns, so the flag always read false;
- on the iPad tier, 54 gun maps never decoded in play in 130 s, the 15 held ones among them.

**Fixed version (63f75f387: RestoreList, aging N = 2 s), `probe2-*.json`:**
- **restore: works.** All rebuilt maps are marked as restores (120 of 120 on the iPad tier, 123 on no cap) and go at once;
- **in play: the aging rule does not help on this page.** 14 of the 15 held maps never decoded; the other waited 70.6 s (iPad) / 78.3 s (no cap).
- **Cause, from the trace:** on the loading screen the gate lets every non-character map go together as soon as no character decode is in flight. About 120 gun decodes went into Babylon's FIFO pool before play (`othersRunning` 117 at the first in-play decode). At about 1.1 s a decode on 2 workers, they drain until +95 s (iPad) / +103 s (no cap). In play the gate's "one at a time" sees `running > 0` the whole time, so nothing more is let through, aged or not. Every **character** decode started in play also sits behind them in the pool: the first one finishes only at +95.6 s / +104 s.
- **Body readiness (`tvb-plain-vs-fixture.jsonl`, the perf session's probe, 2 runs × cold/warm):** plain assets: 14–22 of 63 bodies had their files within the 90 s; with the fixture as every gun model: **0 of 62** in all four runs. The flooded pool is why.

**What it shows about the design:** the gate can only order what it hasn't yet handed to Babylon. Characters are handed over at once (up to 54–117 queued in the pool), so neither "characters first" before the gate nor the aging rule in play bounds a wait: whatever is in the pool's queue goes first. A bound of "N plus one decode" needs the gate to own the queue: at most the pool's worker count of decodes handed to Babylon at a time, characters included, and the gate picks the next one (a rebuild, then a map aged past N with your own held gun first, then characters, then other maps). Proposed as KTX-P1-C's follow-up; not built yet.

## The gate owns the queue: measured (2026-12-20, 07:20 UTC)

`wip/ktx2-loader-prep` 153aaa0af + fb7dcb5b7 (rebuilds through the gate), against main 280252986. Same page as before: st_johns, 63 bots, High, headless SwiftShader at about 1 FPS, 4 cores (pool: 2 workers). Files: docs/verify/2026-12-20-ktx2-fixture/tvb-gate-owns-queue.jsonl and probe3-ipad.json and its summary. Every row is a single run on one machine, so the noise is large.

**Body readiness, the perf session's tvb (bodies with their files within 90 s of play, of about 63; cold / warm × 2 runs):**

| build | run 0 cold | run 0 warm | run 1 cold | run 1 warm | loading screen (playS) |
|---|---|---|---|---|---|
| main, today's assets | 10 | 0 | 17 | 18 | 8.2–14.6 s |
| branch, today's assets | 12 | 12 | 16 | 20 | 8.1–13.4 s |
| branch, fixture as every gun | 23 | 25 | 16 | 15 | 9.0–12.8 s |
| first loader prep, fixture (earlier) | 0 | 0 | 0 | 0 | 8.1–12.5 s |

- **Today's assets:** the branch is in main's range: 10–18 bodies against 12–20, with the loading screen about the same. Main's run 0 warm, with 0 bodies, is an outlier.
- **Fixture:** bodies are back to the plain range (15–25, up from 0). The time from a body's files to the body itself drops from about 1 s to about 0.1 s with the fixture. That isn't explained yet; it may be because the fixture's light 167 KB gun models replace the real ones.
- **Warm-up:** the warm-up never finished within the 90 s on any build (`warmMs` null), so it doesn't separate main from the branch here.

**The probe (iPad cap, 8 guns given in play; probe3):**
- **Restore:** 62 of 62 gun maps rebuilt after the loss were marked as restores (100 %).
- **Held guns:** all 15 held maps reached the card; none were left undecoded, against 14 of 15 before. The first map of each batch decoded 3.6–3.7 s after it arrived: 2 s plus one decode (about 1.8 s at 1 FPS).
  - The guns arrive three at a time (3 maps each) and aged maps go one at a time, so a batch's last map waited 18.1 s. The median wait was 9.3 s, and 11.2 s to the card.
- **The pool and the device cap:**
  - at most 2 blob workers alive, none queued inside Babylon;
  - every map arrived at the 1024 cap;
  - the readout matches the exact byte count to 0.99998.
- **World gun maps in play:** they wait behind held maps and characters. The 51 that arrived in play were still waiting when the probe ended, 65 s after the last of them arrived, while the loading screen's backlog drained one map about every 1.8 s.
- **After the restore:** the context line read "41 characters still undrawn after 72.1 s", against 17 on the previous build. That run had 59 character maps to rebuild against 32, so the two aren't comparable. Body readiness after a restore needs its own measurement, which is GR02's.

**Open (for the lead):** the 2 s bound holds for a gun's first map. A gun has 3 maps, and with aged maps one at a time, a held gun's last map waits about 3 decodes longer, and up to 9 when three guns arrive together. Options:
- (a) leave it;
- (b) let held aged maps take up to all the workers, which takes workers from characters while they decode;
- (c) count the bound per gun, not per map.

**Decided (the lead, 07:16): (a) until hardware.** At hardware decode times (tens of ms) the batch is about 0.2 s. Hardware must answer whether a held gun's last map still waits noticeably (here 18.1 s, median 9.3 s); if so, count the bound per gun (c). Body readiness after a restore is filed under GR02 for the perf session to measure.
