# Model maps on the card: inventory, how characters do it, options and a batch (2026-12-20)

Lane A's answer to lane B's request (HANDOFF, "For lane A (content pipeline), from the Safari capture analysis";
`docs/perf/2026-12-19-safari-capture.md` (3) on `wip/notes-b`): gun and prop models carry their maps as JPEG and PNG,
which go to the card uncompressed. Research, measurement and a plan. **Nothing here lands**: branch
`proto/ktx2-model-maps` (from main 65c773985), never merged.

**In one paragraph.** Outside the characters, 2,126 embedded maps in 1,038 of the shipped model files are JPEG or
PNG; all of them loaded at once would take 5.2 GiB on the card, 0.8 to 1.3 GiB as KTX2. The cost that matters in a match is the held guns'
High copies (a 2048 colour map each, 28 MiB a gun) and a handful of 2048 props and vehicles. The characters' encoder
(`ktx` 4.4.2) is on this machine and their recipe works on built guns and props as it is: a High gun goes from
28.0 MiB to 4.2 MiB on a Mac or a phone (7.0 MiB on a Windows desktop), its file grows by about 0.6 MB, and in
close-up pictures the difference is hard to find. Recommended: **KTX2 by the characters' recipe for every Meshy gun,
pickup, vehicle and hero prop map of 512 px and up, sizes unchanged** (option (a), scoped), built in place from the
shipped maps first; no 1024 cap on High (it costs sharpness the owner asked for and saves a third of what KTX2
saves). The client needs one change first (KTX2 uploads in play are spread over frames only for
characters), under "The batch".

Tools (all under `tools/proto/`): `model-texture-inventory.mjs` (the inventory), `ktx2-model-proto.mjs` (the
variants), `ktx2-estimate.mjs` (download estimate from a sample), `ktx2-pictures.mjs` (pictures and transcode times).
Data: `docs/perf/2026-12-20-model-texture-memory/`.

## 1. Inventory

`node tools/proto/model-texture-inventory.mjs` reads every `.glb` under `packages/client/public` (3,201 files; none is
`.gltf`, no map is external, none uses meshopt), each embedded picture's format, size, channels, role (the material
slots it sits in), whether its alpha is drawn, and the lock entry of its file (pack, budget tier, held tier). Full
tables: `2026-12-20-model-texture-memory/summary.md` (by category, by size, props by pack, guns by pack, top 30);
every picture: `pictures.csv`.

Bytes on the card, with mip chains (MiB), **if every file of the category were loaded at once** (a match loads a
small part: its map's props, its own guns, your own held copies):

| Category | Files | Pictures | Formats | Largest | Now | KTX2, our recipe: Mac and phones / Windows | KTX2 all UASTC | 1024 cap, no KTX2 | 1024 cap + KTX2 (Mac) |
|---|---:|---:|---|---:|---:|---:|---:|---:|---:|
| Guns, held High | 92 | 290 | JPEG | 2048 | 2,654.7 | 393.2 / 663.7 | 663.7 | 1,182.7 | 209.2 |
| Guns, held Medium | 92 | 290 | JPEG | 1024 | 723.7 | 105.8 / 180.9 | 180.9 | 723.7 | 105.8 |
| Guns, world copies | 155 | 433 | JPEG 432, PNG 1 | 1024 | 417.3 | 71.0 / 104.3 | 104.3 | 417.3 | 71.0 |
| Props | 1,340 (596 with pictures) | 955 | JPEG 704, PNG 251 | 2048 | 1,002.1 | 139.4 / 250.6 | 250.6 | 970.1 | 135.4 |
| Vehicles | 22 | 32 | JPEG 30, PNG 2 | 2048 | 285.3 | 42.8 / 71.3 | 71.3 | 132.3 | 23.7 |
| Pickups | 12 | 23 | JPEG | 512 | 17.7 | 2.7 / 4.4 | 4.4 | 17.7 | 2.7 |
| City, creatures, gear, packs | 25 | 51 | JPEG, PNG | 1024 | 76.7 | 10.2 / 19.2 | 19.2 | 76.7 | 10.2 |
| Environment (trees, rocks) | 99 | 52 | PNG | 512 | 18.4 | 4.6 / 4.6 | 4.6 | 18.4 | 4.6 |
| Kit, kit weapons, turrets, projectiles | 857 | 0 | - | - | 0 | | | | |
| **All of the above** | 2,694 | 2,126 | | | **5,195.8** | **769.7 / 1,298.9** | 1,298.9 | 3,538.8 | 562.6 |
| Characters: bodies (KTX2 already) | 272 | 470 | KTX2 468, PNG 2 | 2048 | 921.7 / 1,539.2 | | | | |
| Characters: first-person arms (not loaded by the game) | 234 | 468 | JPEG | 1024 | (2,460.0) | | | | |

How the columns are counted:

- **Now**: a JPEG, PNG or WebP goes to the card as RGBA8, 4 bytes a texel, plus its mip chain (a third more).
- **KTX2** stays compressed on the card. Which format is the decoder's choice
  (`public/ktx2/babylon.ktx2Decoder.js`, read from its rule table): an **ETC1S** map goes to ETC2 where the card has
  it (RGB: half a byte a texel; with alpha: 1), else to BC7 (1 byte); a **UASTC** map goes to ASTC 4×4, else BC7
  (1 byte either way). So "Mac and phones" (ETC2 and ASTC: Apple silicon, iOS, Android) and "Windows" (BC7 only)
  differ for ETC1S maps. Lane B's probe counts every compressed texel as 1 byte, so it reads the Windows column
  whatever the machine.
- **Our recipe** is the characters' (`tools/content/ktx2.mjs` `KTX2_KINDS`): colour and data maps ETC1S, normal maps
  UASTC.
- The measured files agree: in the asset viewer the three prototypes' textures came out at exactly the estimated
  bytes (formats 37492 ETC2 RGB8 and 37808 ASTC 4×4; `card-and-transcode.json`).

By longest side, pictures not yet KTX2 (count, MiB now): guns High 2048: 92 (1,963) · 1024: 107 (571) · 512: 91
(121); guns Medium 1024: 107 (571) · 512: 92 (123) · 256: 91 (30); guns world 1024: 4 (21) · 512: 253 (337) · 256:
176 (59); props 2048: 2 (43) · 1024: 30 (160) · 512: 507 (676) · 256 and under: 416 (123); vehicles 2048: 9 (192) ·
1536: 1 (12) · 1024: 13 (69) · 512: 9 (12).

**Top 30 by bytes on the card** (`summary.md` has the table): all thirty are guns' held High copies. Fifteen carry
four maps (colour 2048, emissive 1024, normal 1024, metal/roughness 512: 33.3 MiB each; 4.8 / 8.3 as KTX2): the
biohazard goo gun, bubble blaster, cryo slick sprayer, disc crossbow, fort builder, heart seeker, hornet needler,
laser blaster pistol, plasma rifle, plasma sniper, pulse pistol, riot shield, singularity cannon, swarm launcher,
viking freeze ray. 76 of the other 77 High copies carry three (28.0 MiB each; 4.2 / 7.0): the combat knife and the
Glock are two of them. After the High guns come nine vehicles and two props with a 2048 colour map (26.7 MiB each: the
weapons cache, the airliner shell).

Props by pack, the largest (MiB now → KTX2 Mac / Windows): Quaternius modular sci-fi megakit 342.0 → 49.8 / 85.5
(110 files, 384 pictures at 512); Meshy community landmarks 86.7 → 13.0 / 21.7; Meshy community cargo 51.7 → 7.8 /
12.9; Kenney graveyard and survival kits 37.3 each → 4.7 / 9.3; Loafbrr mines and caves 36.0; Sigils Vault dungeon
32.2; Meshy community street 30.0; drive-1031 28.3; Kenney train 28.0; the airliner 26.7; drive-1128 (the weapons
cache) 26.7. 744 prop files have no picture at all.

What an encoder has to mind (from the inventory):

- **60 pictures carry alpha that is drawn** (BLEND or MASK materials, or a data map's fourth channel); 172 have an
  alpha channel, 104 of them all opaque. `encodeKtx2` today calls `removeAlpha()` on everything (characters have
  none): on these it would erase cut-outs.
- 72 pictures are not a power of two and 11 not a multiple of four on a side (the environment's bark and leaf
  atlases, 208 to 496 px): block formats pad them; left alone in the plan below.
- 251 prop PNGs are mostly the Kenney kits' 512 px colour swatches, sampled at single points of flat colour.

## 2. How characters do it today

**The step.** `tools/content/prepare-meshy-characters.mjs` builds a body from its download and, as its last step
before writing (`if (!firstPerson) await texturesToKtx2(doc)`, line 1375), turns every picture of the document to
KTX2. For characters whose download isn't on the machine, `tools/content/ktx2-built.mjs` does the same to the built
file in place (reads the GLB, `texturesToKtx2`, writes it, updates `content/meshy.lock.json`). Both go through
`tools/content/ktx2.mjs`:

- **Encoder:** KTX-Software's `ktx` 4.4.2 (Khronos, Apache-2.0): `KTX_BIN`, else `ktx` on the PATH, else the pinned
  Linux release fetched once into `~/.cache/tiletrigger/ktx-4.4.2` and checked against its SHA-256.
- **Call:** `ktx create --testrun --generate-mipmap <kind's flags> in.png out.ktx2`. The picture is first written as
  a PNG with its alpha removed (`sharp(...).removeAlpha()`); `--testrun` leaves the tool's version and the date out,
  so the same picture gives the same bytes; the full mip chain is made by the tool and stored in the file.
- **Kinds (`KTX2_KINDS`), by material slot** (`texturesToKtx2`: base colour → colour, normal map → normal, anything
  else → data):
  - colour: `--encode basis-lz --clevel 4 --qlevel 255 --assign-tf srgb --format R8G8B8_SRGB` (ETC1S at its best
    quality);
  - normal: `--encode uastc --uastc-quality 2 --uastc-rdo --uastc-rdo-l 4 --zstd 22 --assign-tf linear --format
    R8G8B8_UNORM` (UASTC, rate-distortion optimised, Zstandard; three channels kept, no two-channel packing);
  - data (metal/roughness): ETC1S, linear.
- **Why those** (docs/CONTENT_PIPELINE.md, "GPU-compressed textures", measured on Talon Skycrest): colour as UASTC
  took 3.3–4.0 MB a map against 0.84 MB; normal maps as ETC1S bent normals 6° on average against 0.5°.
- **In the file:** `KHR_texture_basisu`, marked required (no JPEG fallback inside the file).
- **Ledgers:** the lock line's `sha256` and `bytes`; provenance's "modifications" text for characters says "base
  colour and normal maps, GPU-compressed (KTX2, Basis Universal)" (`tools/content/build.mjs` `CHAR_MODS`); the byte
  budget was raised for it (`content/models.json` `characterBudgets.maxBytes` 1.8 → 3.2 MB).
- **`pnpm content:rebuild` does not encode.** It rewrites locks, tables, atlases and provenance from the built
  files; encoding happens when a `prepare-*` or `*-built` tool is run by hand on a workstation. CI and the game only
  read. Tools that read a built character's pictures go through `readPicture` (decodes KTX2 with `ktx extract`).

**In the client.**

- `packages/client/src/content/gltf.ts` registers `KHR_texture_basisu` eagerly and points
  `KhronosTextureContainer2.URLConfig` at our own copies in `packages/client/public/ktx2/` (the decoder
  `babylon.ktx2Decoder.js`, `msc_basis_transcoder.js/.wasm` for ETC1S, the `uastc_*.wasm` transcoders, `zstddec.wasm`;
  Babylon.js 9.32.0's, Apache-2.0, 0.7 MB in all). Nothing is fetched from another host. This applies to **every**
  glTF the game loads, not only characters: a KTX2 gun or prop loads today with no loader change (the prototypes did).
- **Workers:** Babylon's default, `min(floor(hardwareConcurrency / 2), 4)`; the game doesn't set it. The first decode
  also fetches and compiles the wasm.
- **Target format:** chosen per texture from the card's capabilities (the table in section 1). **Fallback:** with no
  compressed format at all, the transcoder writes RGBA8: the texture shows, and its memory is what a JPEG's was. If
  WebAssembly or workers are missing there is no second path: `KHR_texture_basisu` is required in the file, so the
  model would fail to load. Characters already depend on this on every device we support.
- **Safari, WebKit, iOS:** the characters ship this way and are played there (the iPad work, docs/LOADING.md "Small-
  memory devices"); lane B's headless capture shows characters' maps as ETC2 and ASTC. Not measured here: which
  formats the owner's Mac reports (an Apple-silicon Mac should give ETC2 and ASTC; an Intel Mac BC only).
- **Around the upload, character-only today** (`content/characterTextures.ts`): in a match a character map over
  1024 px loses its sharpest levels before the transcoder and near bodies get the 2048 copy back
  (`imageSource` matches `/characters/` only); and a character's upload waits for a frame of its own
  (`installCharacterUploads`, `/characters/` only).
- **Applies to any KTX2 map already:** the small-memory cap (`game/deviceBudget.ts`: iPads, iPhones, 4 GB browsers
  take every KTX2 map at 1024, then 512 past the budget, by skipping mip levels) and Babylon's rebuild after a lost
  context (the file's bytes are transcoded again).
- **JPEG and PNG uploads in play** are spread over frames by `game/lateUploads.ts` (`LateImages`, a few ms a frame,
  behind characters). Its header says compressed files "take other paths and are left alone".

**Is the encoder here?** Yes, offline: `/root/.cache/tiletrigger/ktx-4.4.2/KTX-Software-4.4.2-Linux-x86_64/bin/ktx`
(`ktx version: v4.4.2`), with `toktx`, `ktxsc`, `ktxinfo`, `ktx2check` beside it. Nothing was downloaded for this
work. Every number below comes from it.

**What would have to change to run the same step for guns and props** (detail in section 4):

1. `ktx2.mjs`: keep alpha where it is drawn; a kind for metal/roughness that isn't ETC1S (measured below); a size
   floor.
2. A tool like `ktx2-built.mjs` for built models (`content/guns.lock.json`, `content/props.lock.json`), and the same
   call at the end of `prepare-guns.mjs` and `prepare-props.mjs` so a model rebuilt from its download is encoded from
   the lossless picture, not from a JPEG.
3. Byte budgets (`content/guns.json`, `content/props.json`), provenance text, palette pictures.
4. In the client: spread KTX2 uploads that aren't characters'.

## 3. Options, with numbers

### The three prototypes

`node tools/proto/ktx2-model-proto.mjs` on the shipped files (JPEG in, so every quality figure is against the shipped
JPEG, which is itself lossy). File sizes in MiB, bytes on the card in MiB (Mac and phones / Windows), encode time on this
machine (4 cores, busy):

| Model | Variant | File MB | On the card | Encode | Colour 2048 | Normal 1024 | Metal/roughness 512 |
|---|---|---:|---:|---:|---|---|---|
| Combat knife, High | shipped | 1.30 | 28.00 | | JPEG 459 KB | JPEG 190 KB | JPEG 33 KB |
| | (a) ours | 1.86 | 4.17 / 7.00 | 25 s | ETC1S 627 KB, 38.3 dB | UASTC 595 KB, 1.4° mean, 4.6° at the 95th | ETC1S 39 KB, 31.9 dB (R 41.6, G 31.1, B 29.6) |
| | (a) ours, metal/roughness UASTC | 1.94 | 4.33 / 7.00 | 25 s | same | same | UASTC 120 KB, 38.1 dB (G 43.3, B 33.9) |
| | (a) all UASTC | 4.07 | 7.00 / 7.00 | 59 s | UASTC 2,808 KB, 47.4 dB | same | UASTC 120 KB |
| | (b) 1024 cap, JPEG | 0.94 | 12.00 | | 1024 JPEG 90 KB, 33.1 dB | unchanged | unchanged |
| | (c) cap + ours | 1.44 | 2.17 / 3.00 | 12 s | 1024 ETC1S 190 KB, 33.1 dB | UASTC 595 KB | ETC1S 39 KB |
| Glock 19, High | shipped | 2.13 | 28.00 | | JPEG 423 KB | JPEG 293 KB | JPEG 43 KB |
| | (a) ours | 2.74 | 4.17 / 7.00 | 28 s | ETC1S 615 KB, 38.2 dB | UASTC 719 KB, 2.2° / 8.1° | ETC1S 53 KB, 34.9 dB |
| | (a) ours, metal/roughness UASTC | 2.84 | 4.33 / 7.00 | 32 s | same | same | UASTC 154 KB, 38.3 dB |
| | (a) all UASTC | 4.73 | 7.00 / 7.00 | 50 s | UASTC 2,545 KB, 45.1 dB | same | UASTC 154 KB |
| | (b) 1024 cap, JPEG | 1.80 | 12.00 | | 1024 JPEG 89 KB, 33.6 dB | unchanged | unchanged |
| | (c) cap + ours | 2.33 | 2.17 / 3.00 | 15 s | 1024 ETC1S 188 KB, 33.4 dB | UASTC 719 KB | ETC1S 53 KB |
| Weapons cache | shipped | 1.52 | 26.67 | | JPEG 400 KB | JPEG 441 KB | none |
| | (a) ours | 2.24 | 4.00 / 6.67 | 32 s | ETC1S 681 KB, 37.5 dB | UASTC 895 KB, 3.4° / 11.2° | |
| | (a) all UASTC | 4.37 | 6.67 / 6.67 | 60 s | UASTC 2,860 KB, 42.7 dB | same | |
| | (b) 1024 cap, JPEG | 1.26 | 10.67 | | 1024 JPEG 137 KB, 31.9 dB | unchanged | |
| | (c) cap + ours | 1.79 | 2.00 / 2.67 | 18 s | 1024 ETC1S 219 KB, 31.4 dB | UASTC 895 KB | |

(dB: PSNR against the shipped map at its own size, a cut map scaled back up; normal maps: the angle between the
shipped and the new normal. Raw lines: `prototypes.jsonl`.)

The three samples of "ours, metal/roughness UASTC" are in `2026-12-20-model-texture-memory/samples/`
(`combat_knife.high.ktx2.glb`, `glock19.high.ktx2.glb`, `weapons_cache.ktx2.glb`; not under `public/`, never shipped).

**Transcode time** (the game's own decoder in workers, headless Chromium on this machine's 4 busy cores, software
GL; three runs each, `card-and-transcode.json`): a 2048 ETC1S colour map 57–127 ms once the worker is warm (the first
call 62–194 ms, once 661 ms); a 2048 UASTC one 40–122 ms; a 1024 UASTC normal map 15–110 ms; a 512 map 10–34 ms. Off the main thread. The upload is 2.7 MiB of ready-
made levels in place of 16 MiB and a mip generation on the card (not timed apart). Not measured: the same on the
owner's Mac, and against the browser's JPEG decode of the shipped file.

**Pictures** (`2026-12-20-model-texture-memory/pictures/`, the asset viewer's plain lighting, 1280 × 800; each sheet
is the six variants side by side, the middle of the picture pixel for pixel). Three distances: `hand` (the model
across the picture, about a gun in your hands on a 1440p screen), `near` (2.5× closer), `texel` (8× closer than
`hand`, nearer than the game shows anything, to see the codec itself). Looked at, all nine sheets:

- **`hand`:** shipped, ours and all-UASTC read the same on all three models: the Glock's grip stipple, the knife's
  grain and serrations, the cache's stencilled "AMMO SUPPLY" and the small lot numbers. I can't tell ours from
  shipped at this distance. **The 1024 cap is visibly softer**: the cache's small lettering smears, the Glock's
  magazine-release ridges and stipple flatten.
- **`near`:** all-UASTC still matches shipped. Ours shows the first differences: the finest grain on the knife's
  blade is a little smoother, the yellow band on the cache's shells has faint flat steps, small letters have
  slightly rougher edges. The capped ones are plainly blurred; cap + ours is blurred and stepped.
- **`texel`:** ours shows ETC1S's 4 × 4 blocks: flat patches in the cache's yellow band with slight hue shifts, and
  on the Glock's neutral dark grey a faint bluish patch that the shipped map doesn't have. All-UASTC is close to
  shipped. The capped ones are smooth blur.
- **Metal/roughness ETC1S against UASTC:** no difference to be seen in these pictures (flat lighting, no
  reflections); the numbers above and in the sample are what speak against ETC1S there.
- Not pictured: the game's own first-person view with its lighting and post-processing (no build was made; see "Not
  verified").

### A wider sample (52 models, variant "ours")

`sample.jsonl`, files in `sample-files.txt`: 10 world guns, 6 Medium, 5 High, 20 props across the Quaternius,
Kenney, Meshy, Loafbrr and Sigils Vault packs, 4 vehicles, 2 pickups, a city block, a gear piece, a creature.

| Kind / size | Maps | Shipped bytes a texel | KTX2 bytes a texel | KTX2 / shipped | Per map, least to most |
|---|---:|---:|---:|---:|---|
| colour 2048 | 10 | 0.127 | 0.177 | 1.39 | 1.17 to 1.80 |
| colour 1024 | 15 | 0.142 | 0.206 | 1.45 | 1.10 to 2.45 |
| colour 512 | 41 | 0.103 | 0.184 | 1.78 | 0.96 to 3.29 |
| colour 256 | 4 | 0.164 | 0.362 | 2.21 | 2.01 to 3.93 |
| normal 1024 | 11 | 0.347 | 0.780 | 2.25 | 1.71 to 3.34 |
| normal 512 | 19 | 0.367 | 0.837 | 2.28 | 1.84 to 2.84 |
| normal 256 | 14 | 0.215 | 0.601 | 2.80 | 1.88 to 4.26 |
| metal/roughness 512 | 6 | 0.164 | 0.187 | 1.14 | 1.01 to 1.33 |
| metal/roughness 256 | 15 | 0.271 | 0.295 | 1.09 | 0.92 to 1.47 |

Findings from it:

- **Metal/roughness as ETC1S is poor at 256 px**: 24–26 dB on the green and blue channels (roughness and metalness)
  on five of fifteen maps (frost bore Medium, scrapfire, baseball bat, katana Medium; 29–30 on three more). ETC1S
  codes one colour line per block, and roughness and metalness don't follow each other. As UASTC the same slot kept
  38 dB on the prototypes for 80–110 KB more.
- **Normal maps:** 1.4°–5.0° mean against the shipped JPEG (95th percentile to 15°), worse than the characters'
  0.5° because the input is a JPEG whose own noise the encoder then has to spend on. From the download's lossless
  bake it would be the characters' figure.
- **Downloads grow**: a normal map doubles and more (UASTC), a colour map grows by 40–80%.

### Download (estimate: the sample's bytes a texel applied to every picture; `download-estimate.md`)

| Category | Pictures now, MB | As KTX2, our recipe | Change | The category's files now, MB |
|---|---:|---:|---:|---:|
| Guns, held High | 79.2 | 144.1 | +64.9 | 191.1 |
| Guns, held Medium | 22.3 | 42.9 | +20.7 | 134.1 |
| Guns, world | 19.2 | 33.0 | +13.8 | 73.7 |
| Props | 19.7 | 47.8 | +28.1 | 78.1 |
| Vehicles | 11.4 | 16.1 | +4.8 | 23.5 |
| Everything else | 4.6 | 5.0 | +0.4 | |
| **All** | 156.4 | 289.0 | **+132.6** | |

A player downloads what a match uses, not the set. A High gun grows by 0.55–0.70 MB (three measured: 1.30 → 1.94,
2.13 → 2.84), a world gun by about 0.09 MB.

Files that pass their byte budget now and wouldn't (estimate): hero props `weapons_cache.glb` (1.60 → 2.3 MB,
measured 2.24–2.35) and `airliner_shell.glb` (1.38 → 2.4) against 1.6 MB; the vehicle `tank_wwii.glb` (1.51 → 1.67)
against 1.6 MB; four megakit props around the 0.4 MB default. Held and heldHero budgets (4.5 and 9 MB) hold.

### On lane B's St. Jasper's case

Their headless split (63 bots, High, 451 MB): gun maps 119.3 MB in 70 textures (two High copies at 28 MB each, the
medkit, the rest world copies at 512 and 256), prop maps 56.0 MB in 33 (the weapons cache 26.7, the rest megakit
pieces at 512). Estimated from the inventory's ratios for those kinds (their JSON lists only each group's six
largest, so the rest is by ratio):

| Option | Guns 119 MB → | Props 56 MB → | Saved of 451 MB | Read by lane B's probe (1 byte a compressed texel) |
|---|---:|---:|---:|---:|
| (a) KTX2, our recipe, sizes kept | 19 (Mac) / 30 (Windows) | 8 / 14 | 148 / 131 | 175 → about 44 |
| (a′) KTX2, all UASTC | 30 | 14 | 131 | 175 → 44 |
| (b) 1024 cap alone (the two High copies and the cache) | 87 | 40 | 48 | 175 → 127 |
| (c) cap + KTX2 | 15 / 26 | 6 / 10 | 154 / 139 | 175 → about 36 |

The owner's Safari held about twice the headless total with "more looks and guns met"; how much of its 1,117–1,298
MB was gun and prop maps the recording can't say, so the saving there is at least the headless one and probably
more. Lane B's before and after settles it.

### Each option

**(a) KTX2 for all embedded model maps, sizes kept.**
- Memory: a sixth to a quarter of today's for every map it touches (table above).
- Download: +133 MB over the whole set; +0.6 MB a High gun.
- First use: transcoding in workers, tens of ms a map on this machine; less to upload. KTX2 uploads in play are
  **not spread over frames** today unless they are characters' (section 2): needs the client change first.
- Visual risk: none seen at playing distance; ETC1S blocks at texel distance on colour maps; metal/roughness needs
  UASTC; normal maps from JPEGs lose 1.4°–5° (not seen in the pictures; not looked at under the game's lighting).
- Files: every gun, pickup, vehicle and textured prop GLB (1,038 files with such maps), `content/guns.lock.json`,
  `content/props.lock.json` and the smaller locks, `content/provenance.json`, the palette atlases of every changed
  prop and vehicle (their source hash changes: `pnpm content:rebuild` re-renders them, which needs a build and a
  browser), the byte budgets. Alpha must be kept for 60 pictures.
- Variant **(a′), colour as UASTC on the held High copies only**: on a Windows card it costs the same memory as
  ETC1S (BC7 either way), on a Mac twice the colour map (5.3 against 2.7 MiB); it is the one that matched the shipped
  picture at every distance; +2.2 MB a High gun on top (4.1–4.7 MB a file, inside the heldHero budget).

**(b) A 1024 cap without KTX2.**
- Only maps over 1024 change: the 92 High colour maps, 9 vehicles, 2 props. For guns it makes High's colour map
  Medium's (Medium is already 1024/512/256): it is the same as dropping the High tier's colour.
- Memory: 28 → 12 MiB a High gun; 48 of the 175 MB on St. Jasper's. Download shrinks (1.30 → 0.94 MB).
- Visual: the only option that is visibly softer at playing distance, and it undoes "Sharper guns in your hands"
  (2048 on High was the owner's call, as was 2048 for characters).
- Small-memory devices already get exactly this at run time (`deviceBudget.ts`).

**(c) Both.** 2.2 MiB a High gun on a Mac; the smallest of all, with (b)'s softness plus ETC1S's steps. Worth it only
if memory still binds after (a), and then as a run-time rule (levels dropped by distance or by device, as
characters do), not baked into the files.

**Recommendation: (a), scoped and in two steps.** Our recipe with metal/roughness as UASTC, sizes kept, for the
Meshy models first (all gun tiers, pickups, vehicles: 370 files, 4,099 MiB of the 5,196; the Meshy props: 64 files,
288 MiB), built in place
from the shipped maps; then the 512 px prop packs (the megakit first: it is most of St. Jasper's prop maps). Leave
maps under 256 px, the environment's odd-sized atlases and the Kenney swatch PNGs until measured (small, and the
swatches are a different risk). Whether High's colour map should be UASTC (a′) is a look-against-download call:
review request R2.

## 4. The proposed batch

Two branches, because they are tested and rolled back differently (CLAUDE.md, fix-batch grouping): the client's
upload handling first, then the content.

### Batch 1: `wip/ktx2-model-uploads` (client; lane B's files, so lane B's to build or to hand over)

Claims that overlap (read 2026-12-19 on `origin/wip/notes-b` 's HANDOFF and QUEUE, `origin/wip/notes-lead`, and
`origin/wip/gpt-engine-audit` MASTER.md): none on the content pipeline's KTX2 step or on `content/gltf.ts`. Near
it: lane B owns texture memory and rendering performance (the split in both HANDOFFs), so `characterTextures.ts`,
`lateUploads.ts` and `deviceBudget.ts` are theirs; `wip/perf-shader-names` (stacked on `wip/perf-body-readiness`)
touches `session.ts`; the weapons session has `wip/medkit-held` (content/guns.json's medkit entry, two new tier
files, a `plainWorld` option in `prepare-guns.mjs`) and the split-view held-copy fix in `game/view.ts`. Batch 1
touches none of `session.ts` or `view.ts`.

- Files: `packages/client/src/content/characterTextures.ts` (`installCharacterUploads`: today
  `!/\/characters\//.test(url)` returns before the spread) or a small new `content/ktx2Uploads.ts`;
  `packages/client/src/game/lateUploads.ts` (its queue also takes a decoded KTX2 map's upload, behind characters',
  within the same frame budget); tests `packages/client/test/lateUploads.test.ts`, `characterTextures.test.ts`.
- What fails first: a unit test that feeds a decoded non-character KTX2 map during play and expects it to wait its
  turn in `LateImages` (today it uploads at once); a second that a `/models/guns/….glb#image0` URL is never cut by
  the characters' in-match 1024 rule (passes today; pins it).
- Also check, no change expected: `deviceBudget.ts` cuts a gun's KTX2 map to 1024 on an iPad (`?texcap=1024` with
  one of the samples); after a lost context a KTX2 gun and prop come back (the `contextloss` part of the e2e flow
  that already loses the context twice).
- Checks: `pnpm typecheck`, `pnpm test:changed`, `pnpm e2e:changed` (flowMap maps `deviceBudget` to `ipad`,
  `mobile`, `iphone`, `offline`; the others by their rules). The flicker check is not involved.
- Lands with no content change: nothing is KTX2 outside characters yet, so it is inert until batch 2.

### Batch 2: `wip/ktx2-model-maps` (content pipeline; lane A)

Claim to write before starting: `tools/content/ktx2.mjs`, new `tools/content/ktx2-models.mjs`,
`tools/content/prepare-guns.mjs` and `prepare-props.mjs` (the final write only), `tools/content/build.mjs`
(modifications text, a KTX2 check), `content/guns.json` and `content/props.json` (budgets only), the built GLBs under
`public/models/` and `public/props/`, `content/guns.lock.json`, `content/props.lock.json`,
`content/provenance.json`, `public/thumbs/*`, docs/CONTENT_PIPELINE.md, CHANGELOG. No map format number, no
protocol, no `maps/*.json`, no server. **Overlap to state:** `prepare-guns.mjs` and `content/guns.json` with
`wip/medkit-held`, and every gun GLB with any gun rebuilt meanwhile: land after `wip/medkit-held`, in a train of its
own (generated tables and locks conflict with any other content branch).

Steps, one commit each:

1. **`ktx2.mjs`** (tests first, `tools/content/test/ktx2.test.mjs`, new):
   - alpha kept when the picture's alpha isn't all opaque (`R8G8B8A8` formats; fails today: `removeAlpha()`);
   - a `kindOf` that tells metal/roughness and occlusion from other data, and a kind for it (UASTC as the normal
     maps', or ETC1S: R1);
   - emissive maps as colour (sRGB; today `texturesToKtx2` would encode them as linear data);
   - a floor: pictures under 256 px and pictures not a multiple of four stay as they are;
   - same picture in, same bytes out (pins `--testrun`).
2. **`ktx2-models.mjs`**: the built-file tool for a lock (`--lock guns|props`, `ONLY=`, `PACK=`): reads each GLB,
   encodes, writes, updates `sha256` and `bytes`; skips files already KTX2; prints before and after per file.
   Test: on a small built gun, the triangles, nodes, extras (`lod`, `distance`), materials and UVs are unchanged and
   only the images and `extensionsRequired` differ.
3. **`prepare-guns.mjs`, `prepare-props.mjs`**: the same call before the final write, so a rebuild from a download
   encodes from the lossless picture (and skips the JPEG step for those maps). Guarded by the pack kind (Meshy
   packs first).
4. **`build.mjs`**: provenance "modifications" gains the KTX2 line for files that carry `KHR_texture_basisu`;
   `content:check` fails on a Meshy gun or hero prop map of 512 px or more that isn't KTX2 (fails first, passes
   after step 6), and on a model whose KTX2 map lost an alpha a material draws.
5. **Budgets**: `props.json` hero 1.6 → 2.6 MB, `guns.json` hero 1.6 → 2.0 MB (measured needs: weapons cache 2.35,
   airliner about 2.4, tank 1.67); as `characterBudgets` was raised.
6. **Run it**: `node tools/content/ktx2-models.mjs --lock guns` (339 guns, 12 pickups, 13 vehicles: about 1,500
   maps; by the sample's rate roughly 2 to 3 hours on this machine, less on a quiet one), then the hero props; then
   `pnpm content:rebuild` (locks, provenance, palette pictures: a build and a browser, one at a time), commit at each
   pack.
7. **Pictures** before any check: each family's gun in first person at the hip and aimed, Medium and High, before
   and after (`?mode=sights`, `tools/content/attach-pictures.mjs` already draws them), and the hero props from
   inside a map; the lead looks, then the owner (CLAUDE.md, "Pictures").
8. Docs and one CHANGELOG line ("Guns, vehicles and large props take a fraction of the graphics memory").

Checks: `pnpm content:rebuild` (idempotent: a second run changes nothing), `pnpm typecheck`, `pnpm test:changed`,
`pnpm prepush`; the e2e flows are everything (flowMap: `tools/content/` and built files under `public/models` and
`public/props` are FULL), so the check branch runs the full suite once. Screenshot baselines that show a gun or a
hero prop may move by a few levels: look before re-baselining. The flicker check is not involved (no new effect,
no brightness change).

What lane B measures, before and after, same commit pair: (1) `texmem.mjs` on St. Jasper's, 63 bots, High, at 640 ×
368 and at the owner's size: the groups "embedded (GLB) models" and "embedded (GLB) props" (expect 175 → about 44 on
that probe), the total, and the count marked compressed; (2) the probe's bytes-a-texel should take 0.5 for ETC2 RGB
(37492) to match the card (`deviceBudget.ts` already has that table); (3) time to play and the late-upload stats
(`LateImages.stats`) on a cold load, since transcoding replaces JPEG decoding; (4) the owner's Safari reading on the
same match.

Risks:

- **A KTX2 upload landing in play in one frame** (batch 1 answers it; batch 2 must not land first).
- **Alpha**: 60 pictures; a wrong encode erases cut-outs. Step 1's test and step 4's check.
- **Generation loss**: built-in-place maps are JPEG → KTX2. Fine at playing distance in the pictures; a rebuild from
  the download is better and can follow model by model (downloads are on the owner's Drive, not on this machine).
- **Intel Macs and old GPUs without ASTC and BC7**: UASTC falls to ETC2/ETC1 or BC1/BC3 by the decoder's table,
  which is poor for normal maps. Characters already live with it; not measured.
- **Download size** grows where memory shrinks (+133 MB over the set).
- **Merge conflicts** in locks and provenance with every content branch in flight: its own train.
- **Lost context**: Babylon transcodes again and skips the mesh meanwhile (as it does for bodies, which show a
  capsule); guns and props would be missing for that moment. Covered by the existing flow once a prop in it is KTX2.

Owner decisions: none needed to start. No spending, no new asset, no licence change (the same pictures, processed;
provenance entries keep their pack, licence and creator and gain a modification line; only processed output ships;
the encoder is Apache-2.0 and stays off the repository). One call is the owner's if the leads want it: whether High's
colour maps may show ETC1S's steps at very close range or should cost the download for UASTC (R2), from the
pictures.

### GPT review requests

- **KTX-R1 · metal/roughness codec.** Question: encode metal/roughness (and occlusion) maps as UASTC instead of the
  characters' ETC1S? Recommendation: yes, UASTC with the normal maps' settings. Evidence: `sample.jsonl`: ETC1S at
  256 px gives 22–25 dB on roughness and metalness for 5 of 15 maps; `prototypes.jsonl`: UASTC 38 dB for +80–110 KB
  a gun and +0.17 MiB on the card. It also means the characters' 512 px metal/roughness maps (ETC1S today) deserve
  the same look.
- **KTX-R2 · High's colour map: ETC1S or UASTC.** Question: for the held High copies only, ETC1S (0.6 MB, visible
  blocks only at texel distance, half the memory on Macs) or UASTC (2.5–2.9 MB, matches the shipped map at every
  distance, same memory as ETC1S on Windows)? Recommendation: ETC1S for the first landing (the characters' rule, and
  the download budget); revisit per gun if the owner sees it. Evidence: `pictures/sheet-*-near.jpg` and
  `-texel.jpg`; table in section 3.
- **KTX-R3 · scope and order.** Question: Meshy guns, pickups, vehicles and props first (434 files, 84% of the
  bytes), the 512 px prop packs second, nothing under 256 px? Recommendation: yes. Evidence: `summary.md` by
  category and by size; St. Jasper's split (two High guns and one prop are 82 of 175 MB).
- **KTX-R4 · who builds batch 1.** Question: the KTX2 upload spread is in lane B's files (`characterTextures.ts`,
  `lateUploads.ts`); lane B builds it, or lane A does under a claim lane B acknowledges? Recommendation: lane B (it
  owns `LateImages` and the measurements that prove it); lane A starts batch 2's tool and tests meanwhile and lands
  after. Evidence: section 2, "Around the upload".
- **KTX-R5 · no baked 1024 cap.** Question: confirm that High keeps 2048 (the owner's "Sharper guns in your hands")
  and that any further cut is a run-time rule by device or distance? Recommendation: yes. Evidence: `hand` sheets
  (the cap is the only variant softer at playing distance); (b) saves 48 MB where (a) saves 131–148.

## Not verified

- **No game build and no in-game picture**: the pictures are the asset viewer's (the game's loader and materials, a
  vite dev server, plain lighting), not first person in a match with its lighting, tone mapping and lens. Metal/
  roughness differences in particular would show only under reflections.
- **No Safari, no Mac, no real GPU**: formats and memory are from headless Chromium on software GL (which reports
  every compressed format) and from the decoder's rule table; transcode times are this machine's.
- **St. Jasper's after-numbers are estimates** by ratio from lane B's JSON; nothing was run on that map here.
- **The download estimate** rests on 52 models; small maps vary most (colour at 512: 0.96× to 3.3×).
- **Upload time** (KTX2 levels against JPEG plus mip generation) was not timed apart from the transcode.
- **Alpha, emissive-as-sRGB and the size floor** are designed, not built: the prototype drops alpha as `ktx2.mjs`
  does and was run only on opaque models.
- **The lost-context path and the iPad cap for a KTX2 gun** were read in code, not run.
- **Encode time for the whole set** is extrapolated (527 s for the sample's 52 models on a busy machine).
- Tools reading built guns' or props' pictures after the change (`prop-atlas.mjs`, `surfaces.mjs`,
  `prepare-*`'s own re-reads) were listed by grep, not run against a KTX2 file; they would need `readPicture`.

## Pilot proposal

Six assets, three forms each, measured (transfer, card memory, first use, pictures in the hand and at distance), with a
per-asset recommendation and what does not fit today's budgets: `docs/perf/2026-12-20-ktx2-pilot.md`.
