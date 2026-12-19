# St. Jasper's, 63 bots: time to visible body, and the owner's Safari capture (2026-12-19)

Lane B's perf session; measurement only, asked by lane B's lead. GPT's MASTER.md, "Safari on Mac":
- the owner's Safari 26.6.2 recording on 38bd4bf: St. Jasper's local TDM, one human, 63 bots, High, one view, 15.9 FPS;
- the owner saw a coloured capsule before the model appeared, and the exports don't record which avatar, when, or for
  how long.

## (a) Time to visible body, headless

Probe: `2026-12-19-time-to-body/tvb.mjs.txt`. It loads St. Jasper's TDM with 63 bots on High in a fresh browser
context (cold), then reloads in the same context (warm: files cached). For every avatar instance it records:
- when it stands, a capsule;
- when its files are in: the same cached preload promise the build awaits, which resolves only after the textures
  are uploaded;
- when its body arrives (`bodyAt`), and whether the body came from the pool;
- frames with its capsule enabled, and frames with it inside the view.

Builds: main d6d5677b5 and `wip/fix-warm-rows` cbaecf872. 480 × 270, 90 s of play. Raw lines:
`2026-12-19-time-to-body/runs-main-vs-rows.txt`.

**Headless can't give Safari's milliseconds here.** 63 bots on High run at 1.1 FPS in SwiftShader at 480 × 270
(1280 × 720: under 1 FPS, and no body arrived in 60 s). The counts and the mechanism carry over; the times don't.

| | main cold | main warm | rows cold | rows warm |
|---|---|---|---|---|
| Warm-up finished before play | no | no | no | no |
| Avatars standing (all after play started) | 66 | 65 | 63 | 63 |
| Bodies arrived in 90 s (~99 frames) | 20 | 20 | 17 | 15 |
| Capsule frames until the body, p50 / max (those that arrived) | 76 / 94 | 77 / 96 | 79 / 95 | 81 / 95 |
| Files in, after standing, p50 | 74 s | 71 s | 72 s | 77 s |
| Body after its files (queue + build), p50 / max | 0.8 / 1.9 s | 0.8 / 1.5 s | 1.1 / 1.3 s | 1.0 / 1.5 s |
| Avatars with a capsule on screen | 61 | 29 | 49 | 58 |

**What holds the bodies back is the files, and the files wait for frames.**
- Once an avatar's files are in, its body follows within one or two frames (queue + build 0.8–1.9 s at 1.1 FPS).
- The files wait because, in play, every character texture upload waits for a frame of its own: `characterTextures.ts`
  calls `uploadSpread.turn()`, and `charWarmup.ts` UPLOADS_PER_FRAME is 1. A look's preload resolves only after its
  textures are on the card.
- So time to body ≈ (uploads queued ahead of it) ÷ frame rate. At 15.9 FPS (the owner's Safari) the same queue drains
  about 14 times faster than here, but it is the same queue.
- The warm-up, which puts every look's maps on the card before play (CharacterLibrary.texturesIn), didn't finish
  before the gate let play start in any run here: the gate caps its wait (8 s after the files, 25 s overall). What it
  hadn't uploaded joined the one-a-frame queue in play.

**Cold against warm** makes no difference here: the files are local, so the download isn't what waits.

**Main against `wip/fix-warm-rows`:** no difference, as expected. Warm rows changes which shaders are built, not the
upload queue.

**Not separable here:**
- **Respawns:** no body came from the pool in 90 s, since few bodies existed to pool.
- **Context restoration:** not exercised.
- **The upload queue's length at play start:** nothing records it.

On the owner's Mac, that length and whether the warm-up finished before play are what decide how long the capsule
stands.

## (b) What the owner captures on the Mac

Updates the steps in 2026-12-18-r03-r04-safari-pacing.md ("What the owner needs to capture"). Per GPT, 63 bots
first, then 23 as a separate run.
1. **Same match in both browsers:** fresh tabs, one build, St. Jasper's TDM with **63 bots**, High, Auto, the same
   window size, the cap at 60. The overlay (F3) → copy report after 60 s, in each browser. Then the same with 23 bots.
2. **The first 30 s of play, by eye, in Safari:** whether coloured capsules stand when play starts or appear later,
   and roughly how long the last one stays. The overlay and the recorder don't capture this (below).
3. **A trace that spans a hitch:** Safari → Develop → Show Web Inspector → Timelines, as in the earlier steps.
4. **The two switches:** 60 s each, a report after each: Medium, then High with render scale Performance.

**What the capture can't yet say:** the report has no capsule or upload-queue fields. A small addition to the
recorder (per second: capsules standing and on screen, the oldest capsule's age, uploads waiting, and whether the
warm-up finished before play) would make step 2 a measurement instead of an impression. That is game code (perf
tooling in the client): proposed to the lead, not built.
