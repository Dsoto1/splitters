# St. Jasper's in Safari: the owner's capture, and what each answer would point to (2026-12-19)

Lane B's perf session, asked by lane B's lead. One page: what the owner does on the Mac, what to send, and then, for
each loading stage the capture could blame, the candidate fixes and how each would be proved first. Nothing below is
built. It replaces the capture steps in 2026-12-19-time-to-body.md (b), which predate the recorder fields.

**When:** once `wip/perf-body-readiness` is on main (the lead says which version). Before that a recording has no
capsule fields.

## What to do (about 20 minutes)

Safari, plugged in, other programs closed. Same window size for every run. The page as you normally open it.

1. **Before the match: open the Network panel.** Develop → Show Web Inspector → **Network**. For run A (a first
   visit) choose Develop → **Empty Caches** first; for run B don't. Keep the Inspector open for the whole run.
2. **Start a local match:** St. Jasper's, Team Deathmatch, **63 bots**, graphics **High**, render scale Auto, the
   frame cap at 60.
3. **Start recording at once:** as soon as you can move, Esc → Settings → Advanced: performance → **Start
   recording**, close the menu. (A few seconds late is fine: each capsule's age counts from when it stood, not from
   the recording.)
4. **Play 90 seconds.** Note by eye roughly when the last coloured capsule turned into a body.
5. **Stop and save:** Esc → Settings → Advanced: performance → **Stop and save**. Rename the download
   `safari-63-cold.json` (run A) or `safari-63-warm.json` (run B).
6. **Export the network log:** in the Network panel, the **Export** button (it saves a `.har`). Same name, `.har`.
7. Leave the match, reload the page, and do run B (step 1 without emptying the caches).

Optional, if there's time: the same two runs in **Chrome** on the same Mac (its DevTools Network panel exports a HAR
the same way), and one Safari run with **23 bots**.

## What to send

The two (or more) `.json` recordings and `.har` files, and one line per run: when the last capsule became a body (by
eye), and whether anything froze.

## What we read from them

- **The recording, per second** (`node tools/perf/compare.mjs safari-63-cold.json safari-63-warm.json`): capsules
  standing and in view, the oldest capsule's age, uploads waiting; and in the header `warmUp`: how long the warm-up
  took, whether it finished before play, and if not, how long after.
- **The HAR:** when each character file (`/characters/*.glb`; their KTX2 maps are inside the files) started and finished downloading,
  and how many were in flight at once.

Together they split the wait into stages:

| What the capture shows | Stage it blames |
|---|---|
| Capsules stand long, and the HAR shows the character files still downloading then | **downloads** |
| Files all in (HAR), capsules still standing, uploads waiting 0, frames fine | **decode or parse** (the trace below separates them) |
| Files in, capsules stand, uploads waiting stays high | **the one-a-frame upload queue** |
| Files in, uploads 0, capsules leave one a frame or slower, steady | **build turns** |
| `warmUp.beforePlay` false and capsules mostly gone by `afterPlayMs` | **the warm-up not finishing before play** |
| Run B (warm) much better than run A (cold) | downloads (or the browser's decode cache) |

## Candidate fixes, by stage (not built)

Each one is proved first on a failing case, before any change is kept: a recording or a probe that shows the stage
is what waits, then the same with the change.

### Downloads

- **More character files in flight while the match loads.** `content/loadOrder.ts` holds other downloads behind the
  characters' until play; if the HAR shows the characters' own files queued behind each other (Safari's per-host
  limit), fetching fewer, larger files would help more than ordering.
  - *Proof first:* the HAR's waterfall: character files waiting with the connection idle vs. the line full.
- **Fewer distinct looks for 63 bots** (bots reuse a set of looks; every bot still a different colour). Cuts the
  files outright. This is a gameplay/look call: **the owner's**, offered only if downloads are the stage.
  - *Proof first:* the count of distinct look files in the HAR against the bodies on screen.
- **Start the bots' files earlier** (at the lobby or map vote, as Character Select already prefetches a hovered
  look).
  - *Proof first:* run B against run A: if the warm run is much better, an earlier fetch buys the same.

### Decode (KTX2 transcoding)

- **More transcoder workers, or the transcoder fetched and compiled before the match** (`content/gltf.ts` serves
  the transcoders from `public/ktx2/`; the first decode waits for the wasm).
  - *Proof first:* the Timelines trace (Develop → Show Web Inspector → Timelines, JavaScript & Events) over the
    first 20 s: worker time per file, and the wait for the wasm's first compile.
- **Cut the maps further before the transcoder** (`characterTextures.ts dropKtx2Levels` cuts to 1024 for every
  body; the far ones could start smaller and sharpen later, as `latemaps` does for other models).
  - *Proof first:* decode time per file in the trace (the maps are inside the GLBs, so the HAR gives bytes per file,
    not per map); only if decode dominates.

### GLB parse

- **Parse fewer times:** a look's parts that share a rig are parsed once each now; checking whether the same file is
  ever parsed twice (a retry, a gear file per look).
  - *Proof first:* a headless probe counting `LoadAssetContainerAsync` calls per file over a 63-bot load; any count
    over 1 is a failing case.
- **Spread the parses** so one frame doesn't take several (the parse runs on the main thread).
  - *Proof first:* the Timelines trace: long tasks at file arrival, matched to the files in the HAR.

### Build turns

- **More than one build a frame while the frame has room** (`game/buildTurns.ts`: one a frame, catch-up only on
  frames over 250 ms). At 15.9 FPS one a frame is at most 16 bodies a second, so 63 bodies take about 4 s of turns
  alone.
  - *Proof first:* the recording: capsules leaving at one a frame with files in and uploads 0. Then a headless probe
    on a fast frame (a smaller map) to check a second build doesn't make a hitch.
- **Build bodies during the loading screen** (the gate already waits; turns there cost no play frames).
  - *Proof first:* the recording's capsules at play start, against `warmUp.beforePlay`.

### The warm-up not finishing before play

- **Let the gate wait longer for characters only** (today: 8 s after the files, 25 s overall, in `session.ts`), on
  the evidence of how long after play it finished (`afterPlayMs`).
  - *Proof first:* `warmUp.afterPlayMs` across runs; if it is a few seconds, a longer cap trades a longer load for
    no capsules. The cap is a feel call with a number on it: **proposed to the lead with the data**, not changed.
- **Warm up fewer things for 63 bots:** the warm-up uploads every look's maps; the near ones first, the rest in play.
  - *Proof first:* the warm-up's own time (`warmUp.ms`) against the look count.

## What the capture can't tell, and what would

- The recorder doesn't time downloads, decodes or parses per file. The HAR and the Timelines trace cover that for
  one capture. If the owner's runs point at decode or parse, a probe with per-file `tt:` spans for those stages is
  the next measurement (perf tooling, proposed first).
- Headless can't stand in for the Mac's times: 63 bots on High run at 1.1 FPS there
  (2026-12-19-time-to-body.md). The stage split above is what carries over.
