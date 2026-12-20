# KTX2 gate on hardware: what to capture (the per-map 2 s bound)

Lane B, the weapons session, 2026-12-20 (the lead's ask, 10:50 UTC). Docs only. The gate is on main since 0336accaa (`content/ktx2Uploads.ts` Ktx2Gate; docs/perf/2026-12-20-ktx2-feasibility.md, the last two sections; QUEUE KTX-P1-C).

## The question hardware has to answer

In play, a gun or prop KTX2 map waits at most `OTHER_WAIT_MS` (2 s of real time) behind character decodes, then goes. Aged maps go **one at a time**, and the bound counts **per map**. A gun has 3 maps (colour, normal, data). So when one gun is given, its last map reaches the card about two decodes after its first; when three guns are given together, about eight decodes after it.

On the headless test page (SwiftShader, about 1 FPS, about 1.8 s a decode) a batch's first held map took 3.6–3.7 s, its last 18.1 s (median 9.3 s). That is far slower than any real device. **What hardware decides:**
1. Does a held gun ever show without its paint, or with a part still unpainted, for long enough that a player notices? If not, keep the per-map bound (a).
2. If it does: count the bound per gun (c), so all of a held gun's maps go once its first has aged. (b), letting held maps take every worker, takes workers from characters and stays the fallback.
3. Is 2 s itself right? `OTHER_WAIT_MS = 2000` was a guess, not a measurement.

Nothing changes until there are non-character KTX2 assets: today only characters ship KTX2, so the gate only orders character decodes. The hardware run therefore needs **either** lane A's pilot variants (the four in-budget assets, KTX-R0–R5 / KTX-P1) layered on main, **or** a test build that serves the KTX2 fixture (`packages/client/test/fixtures/ktx2-probe/ktx2-probe.glb` on `wip/ktx2-fixture-probe`) as the guns, as the probe did. The pilot is the better evidence (real maps, real sizes); the fixture is enough for the timings.

## Devices (each one a separate row)

| device | why | pool (`KhronosTextureContainer2.DefaultNumWorkers`) |
|---|---|---|
| iPad (the owner's), Safari | the 1024 cap (`deviceBudget` currentCap); the iPad tier the probe imitated with `?texcap=1024` | min(floor(cores/2), 4) |
| Mac, Safari (St. Jasper's capture's machine) | the owner's main Safari; GPU result for the pilot | as above |
| Windows, Chrome | BC formats; the other half of the owner's players | as above |
| A 2-core phone or Chromebook if one is at hand | a one-worker pool: there an aged map and a character alternate, and the bound is two decodes, not one | 1 |

Write down each device's model, browser version, core count (`navigator.hardwareConcurrency`) and the pool size it gives.

## Scenario (the same on every device)

- St. Jasper's (`st_johns`), local TDM, 63 bots, High, one view (the fixture probe's and tvb's setup).
- Wait until play starts, then **give three guns together**, then two more later (the probe gave 8: core.battle_rifle, core.crossbow, core.freeze_ray first; any three with held tiers do). Your own held tiers (`*.medium.glb`, `*.high.glb`) are the "held" maps.
- Once, mid-match: lose the WebGL context and restore it (the probe's `WEBGL_lose_context` step; the pause menu's performance report shows the context line).
- Three runs per device, the first cold (fresh tab, cache emptied), the others warm.

## What to capture

From the opt-in trace (`window.__ktx2Trace = []` before load; on `wip/ktx2-fixture-probe` only, not on main; events `in`, `d0`, `d1`, `up`, `c0`, `c1`, docs/verify/2026-12-20-ktx2-fixture/fixture-probe.mjs and summarise.mjs read them):
1. **Decode time per map** (`d0` → `d1`), characters and non-characters apart: median and max. This is the "one decode" in the bound.
2. **Held map, arrival to card** (`in` → `up`), per map **and per gun** (the gun's last map): median and max, for the first gun of a batch and the last. This is the number that decides (a) or (c).
3. **World maps in play, arrival to card**, median, max and how many never arrived by the end: the cost of "one aged at a time" for everything else.
4. **Characters during the same time**: decode starts while a gun map was aged (`decodeStartsWithCharactersInFlight`), and bodies with their files within 90 s (the perf session's tvb: `tvb-fixture.mjs`, `noBodyAtEnd`, `filesMs`), against the same device on main without the fixture or pilot.
5. **Frame hitches** around each upload (the perf recorder, pause menu → copy performance report: `hitches`, slowest 5 %), so a fix for (2) doesn't buy a hitch.
6. **Restore**: maps marked as restores out of those rebuilt (the probe's `oInMarkedRestore` / `oIn`; 100 % on the test page), time from restore to the last gun map back, and characters still undrawn (the context line). The last one is GR02's (QUEUE, under GR01–GR05) for the perf session; capture it here too.
7. The device's pool size and how many blob workers were alive at most (the probe wraps `Worker`).

What the owner can do without the trace, if a test build isn't practical: play the scenario and say, per device, whether any gun they picked up or were given was seen unpainted, for how long (a phone video at 60 fps is enough), and whether characters looked slower to appear than on main.

## Reading it

- **Keep (a)** if, on every device, a held gun's last map reaches the card within about 0.5 s of its first (an estimate: at hardware decode times of tens of ms, a batch of nine is about 0.2–0.5 s), and no one sees an unpainted gun.
- **Count per gun (c)** if a held gun's last map takes noticeably longer than its first on any device the owner plays on. One small change in `Ktx2Gate.pick` (an aged held map brings its siblings along), with a failing test first in ktx2Pool.test.ts.
- **Revisit 2 s** if characters on a phone still hold a gun's first map near the bound (it waits the full 2 s every time), or if a lower value doesn't hurt `noBodyAtEnd`.

Results go into docs/perf/2026-12-20-ktx2-feasibility.md and QUEUE KTX-P1-C.

## Also on that capture: held tiers (SG-MEASURE, 2026-12-20)

From docs/perf/2026-12-20-held-tiers-measure.md. On the device, at High:

- the frame time (F3) with the Singularity Cannon in hand against the starting sidearm;
- how long after picking a gun up its sharper copy swaps in (28–31 s in software GL here);
- the page's texture memory with five heavy guns carried (about 150 MB of it gun copies on desktop) against the device budget's step-down.
