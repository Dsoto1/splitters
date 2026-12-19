# Model maps on the card: inventory, how characters do it, options and a batch (2026-12-20)

Lane A's answer to lane B's request (HANDOFF, "For lane A (content pipeline), from the Safari capture analysis";
`docs/perf/2026-12-19-safari-capture.md` (3) on `wip/notes-b`): gun and prop models carry their maps as JPEG and PNG,
which go to the card uncompressed. Research, measurement and a plan. **Nothing here lands**: branch
`proto/ktx2-model-maps` (from main 65c773985), never merged.

**In one paragraph.** Outside the characters, 2,596 embedded maps in 3,201 shipped files are JPEG or PNG; all of them
loaded at once would take 5.2 GiB on the card, 1.2 GiB as KTX2. The cost that matters in a match is the held guns'
High copies (a 2048 colour map each, 28 MiB a gun) and a handful of 2048 props and vehicles. The characters' encoder
(`ktx` 4.4.2) is on this machine and their recipe works on built guns and props as it is: a High gun goes from
28.0 MiB to 4.2 MiB on a Mac or a phone (7.0 MiB on a Windows desktop), its file grows by about 0.6 MB, and in
close-up pictures the difference is hard to find. Recommended: **KTX2 by the characters' recipe for every Meshy gun,
pickup, vehicle and hero prop map of 512 px and up, sizes unchanged** (option (a), scoped), built in place from the
shipped maps first; no 1024 cap on High (it costs sharpness the owner asked for and saves a third of what KTX2
saves). The client needs three small changes first, listed under "The batch".

Tools (all under `tools/proto/`): `model-texture-inventory.mjs` (the inventory), `ktx2-model-proto.mjs` (the
variants), `ktx2-estimate.mjs` (download estimate from a sample), `ktx2-pictures.mjs` (pictures and transcode times).
Data: `docs/perf/2026-12-20-model-texture-memory/`.

@@BODY@@
