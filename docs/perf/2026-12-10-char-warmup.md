# Characters' maps and shaders at the load, not mid-fight (2026-12-10)

Branch `wip/char-warmup` (QUEUE Bugs "Character textures and shaders built mid-fight"; owner 2026-12-09: "pass it to
lane b", 2026-12-10: start it). Engine-wide; nothing per map, no map file changed. `?perfoff=charwarm` turns it off.

## What the recording shows

The owner's recording r1208 (St. Jasper's, CTF, 65 players, M1 Pro, High, 161 s; lane A's lead found about 752 ms of
`texImage2D` in 30 s of its trace). The recording has no upload counts, but its texture memory moves in steps of
5.3 MB, the size of one character's 2048 colour map with its levels: at least 82 such steps up (64 down) in 161 s,
about one every two seconds and up to 7 in one second (36 s in). Those are the near bodies' sharp copies
(docs/perf/2026-12-03-perf-round5.md: your own body and bodies within 12 m get the 2048 map back; a copy no body uses is
freed 15 s later), made again each time a body comes near: decoded in a worker, then uploaded in whatever frame the
decode finished, two or three in one frame when bodies arrive together. `compare.mjs` on r1208: 19 shader programs built
in play.

## Measured here

`tools/perf/match-profile.mjs` has an `uploads` step (`tools/perf/glUploads.mjs`): WebGL's upload and shader calls
wrapped in the page, each upload put down to its texture (a character's file, its sharp copy, guns, …), a body's
programs told by their skinning. Counts don't depend on the machine; this one renders with SwiftShader on 4 shared
cores, so its loads are slow (about 60 s to Go on St. Jasper's) and the warm-up still runs after Go (below).
`PROF_ROAM=3` moves your player next to another player every 3 s, as a player running through a crowd, so bodies keep
coming near.

What came out of the first runs (St. Jasper's, CTF, 24-32 bots, standing at the spawn):

- **The looks' own maps (1024)**: every look's two maps reached the card after Go, one look about every second for 20-60
  s, because the character *files* came in after the start gate's 25 s cap (this machine's main thread, busy drawing
  the loading screen, finishes a file's load about every 10 s). On a fast machine they are in before Go.
- **The 2048 colour maps were transcoded whole and cut after**: three quarters of each colour map's transcode was a level
  the card never got (`_createTexture` dropped it).
- **Body programs built in play**: 3 (16 bots) to 23 (32 bots) in the first seconds after Go, while the warm-up's own
  bodies were still being built; none once it had run. A body's programs also differ from the warm-up's by the lights
  round it (see "Left for lane A").

## What changed

- **A character map over 1024 is cut to 1024 before the transcoder** (`characterTextures.ts dropKtx2Levels`): the KTX2
  file's header, level index and Basis-LZ image descriptions are rewritten so the transcoder sees the file from its 1024
  level down (the level data stays where it is). The sharp copy (`#sharp`) keeps all its levels. Tested on a real file
  (`characterTextures.test.ts`).
- **In play, a character's map goes to the card one a frame** (`game/charWarmup.ts UploadSpread`, installed on Babylon's
  KTX2 upload): its decode finishes when it does, and its upload waits for a frame of its own. On from the start gate
  to the match's end; the load and the menu are untouched.
- **The warm-up builds one body of each kind of surface first** (`warmupList`, `CharacterLibrary.surfaceKind`): a body's
  programs depend on its materials, not its look. All 233 Meshy files have the same layout (two meshes, a colour and a
  normal map, opaque, one-sided), so every Meshy look is one kind; mannequin bodies by their gear, NPCs apart.
- **Every other warm-up body stands 40 m further off** (`WARM_FAR_ROW`), past the low-detail distance, so the
  low-detail meshes' programs are built too (in play, a body's first trip past 18 m built them).
- **Your own body's sharp maps are made with the warm-up** (`CharacterTextures.prepare`), as your body wears them from
  its first frame; kept 90 s for it. Only your own: the near bodies' copies still come as they come near, a map a frame.

Not changed: the 1024/2048 tiers, the 12 m and 20 m distances, MAX_SHARP, the 15 s linger, the device cap (tablets and
phones stay at 1024), the start gate's caps.

## Numbers (before → after, the same runs)

St. Jasper's, CTF, roaming every 3 s; character maps uploaded in play (a map: its top level), the frames with two or more
in one frame, and the calls' time in the page:

| Run | Maps in play | Frames with 2+ maps | Upload calls, ms | Body programs in play |
|---|---|---|---|---|
| Desktop, 16 bots, 78 s | 43 → 50 | **19 → 0** | 22.7 → 20.1 | 3 → 3 (Go+2-6 s) |
| Desktop, 32 bots, 78 s | 81 → 70 | **35 → 0** | 31.1 → 20.5 | in the first seconds both |
| Tablet (`PROF_DEVICE=tablet PROF_CPU=2`), 16 bots, 99 s | 32 → 32 | **16 → 0** | 14.7 → 15.2 | 15 → 15 (calls) |

(Maps in play move with who comes near: the 16-bot runs made 13 and 18 sharp copies. Per second: 0.55 → 0.64, 1.0 →
0.9 and 0.32 → 0.32 maps a second.) Once the files were in (the last 40 s), the worst frame with a character's upload
or body program in it: 131.6 → 18.6 ms (32 bots), 1.2 → 3.7 ms (16 bots), 0 → 0.6 ms (tablet).

**The start gate** (`tools/perf/spawn-gate.mjs`: a fresh profile, the iPad's user agent, St. Jasper's, 16 bots): the
countdown at 49.5 → 50.3 s on 8 Mbit and 57.6 → 51.3 s on 12 Mbit. Nothing new waits at the gate (the own sharp copy
waits inside the warm-up's existing 8 s); the difference is the runs' spread.

**GPU textures** (at the end of each run): desktop 16 bots 543 → 558 MB (character maps 64 → 86 MB: 4 and 8 bodies near
at that moment), 32 bots 614 → 609 MB (128 → 123 MB); tablet 469 → 464 MB, characters 45.3 MB both, every map at 1024.
No tier moves: the sharp copies are the same ones, made at the same distances.

## Left for lane A

- **A body's main-pass programs carry the lights round it.** Of the 5 skinned programs built in play in a 32-bot run,
  two pairs differed from the warm-up's by the clustered lights' batch (`CLUSTLIGHT2`), the point lights (`POINTLIGHT3/4`)
  and the sky's reflection (`REFLECTIONMAP_CUBIC`): a body walking into differently lit space can need a new program,
  and the warm-up's stage only sees the lights round your spawn. That is the clustered light container's (lane A's
  file): warming each lit variant, or a fixed light layout for skinned bodies, would close it.
- **Guns' maps in play when the warm-up runs late**: on this machine the warm-up's guns (JPEG/PNG maps, 3 each,
  uploaded uncompressed: 10-35 ms a gun here) also land after Go. Not characters'; noted for the guns' owner.
