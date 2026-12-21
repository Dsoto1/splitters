# KTX-P1-C: held gun maps vs characters under matched loads (main 6a977924c)

Lane B, the weapons session, 2026-12-21 00:15 UTC. GPT's feature row: "compare character recovery under matched loads".
Raw traces, the probe and the summariser: docs/verify/2026-12-21-ktx-p1c-matched/.

**Software only.** Headless Chromium with software rendering on a 4-core container, about 1 FPS in play, so
`KhronosTextureContainer2.DefaultNumWorkers` = 2. **Hardware: missing** (the checklist in
docs/perf/2026-12-20-ktx2-feasibility.md still applies; an iPad or a mid laptop is needed before N = 2 s is called right).

## Setup (the same for every run)

- main 6a977924c built (`pnpm build`), served by `vite preview`; one run at a time, nothing else on the machine.
- st_johns, 63 bots, TDM, High, `?texcap=1024` (the iPad tier), one view, 960×540.
- 8 guns given in play (`__give`, one every 2 s: battle rifle, crossbow, freeze ray, harpoon bolter, heart taser,
  goo gun, blunderbuss, flare gun), then 60 s more (about 95 s of play in all).
- **fixture**: every `/models/guns/*.glb` served as the test fixture (KTX2 maps), so gun maps go through the gate
  beside characters. **plain**: today's gun files (no KTX2 gun maps; their pictures go through the late uploads only).
- Each model texture's creation and readiness are polled from the engine's texture cache every 250 ms.
  "Held gun maps": the `.medium`/`.high` copies (your own and others' held guns); "other gun maps": the base copies
  (pickups, the loading screen's set). Wait = ready − created.

## Results (textures created in play; 3 runs each)

| run | characters ready / created | char median wait | char ready per 20 s of play | held gun maps ready | held median / max | other gun maps ready |
|---|---|---|---|---|---|---|
| fixture 1 | 21 / 100 | 81.0 s | 0/10/11/12/12 | 15 / 15 | 16.6 / 23.1 s | 0 / 51 |
| fixture 2 | 39 / 114 | 66.8 s | 1/13/13/12/12 | 15 / 15 | 12.7 / 20.6 s | 0 / 48 |
| fixture 3 | 27 / 100 | 73.7 s | 1/13/13/14/12 | 15 / 15 | 11.5 / 18.0 s | 0 / 42 |
| plain 1 | 36 / 112 | 66.9 s | 0/12/12/14/10 | 34 / 39 | 18.2 / 31.4 s | 52 / 52 |
| plain 2 | 35 / 112 | 64.5 s | 0/11/12/14/12 | 35 / 39 | 18.0 / 36.8 s | 51 / 51 |
| plain 3 | 35 / 108 | 65.9 s | 2/11/15/13/12 | 37 / 39 | 16.6 / 34.8 s | 56 / 56 |

Character decodes finished in play, all of them (counting the loading screen's late ones): fixture 45 / 51 / 53,
plain 48 / 49 / 53. Characters unready at the end: fixture 79 / 75 / 73, plain 76 / 77 / 73.

## Reading

1. **No ordering fault between held gun maps and characters.** With KTX2 gun maps in the gate, every held gun map
   reached the card (15 of 15, all three runs, median 11.5–16.6 s, at most 23 s), sooner than plain's non-KTX2 held
   guns (median 16.6–18.2 s, 2–5 of 39 never). The 130 s starvation measured on the first loader prep is gone.
2. **Character recovery is unchanged.** Characters finish at the same rate with and without KTX2 gun maps (10–15 per
   20 s of play; 45–53 in play in both conditions); the per-run spread inside a condition is larger than the gap
   between them. The character backlog (73–79 unready after 95 s) is the same in both: the software transcoder's
   speed, not the gate's order.
3. **Base gun maps wait for the whole backlog.** In the fixture runs the loading screen leaves about 120 base gun maps
   (pickups, the set every bot may carry) undecoded; in play they drain one aged map at a time beside the characters
   (9–12 per 20 s), so the 42–51 base maps created in play are behind that backlog and none is ready in 95 s. This is
   the pick order as designed (held first, then first come first served); N = 2 s bounds when a map *may* go, not when
   it goes behind a long queue. Today it costs nothing: no shipped gun has KTX2 maps (plain: every base map ready,
   median about 20 s). It matters only when gun packs move to KTX2, and only on a slow page.

## Proposal

No failing test and no loader change from this comparison. For the record in KTX-P1-C: when gun maps first ship as
KTX2, re-run this probe on hardware with the real files; if base maps in play still sit behind the loading screen's
backlog there, the smallest change is to pick, among aged maps, the ones made in play before the loading screen's
(the backlog drains after), with a FIFO pool model test like ktx2Pool.test.ts. Not proposed now: the fixture is a
worst case (every gun file the same 4-map KTX2 model), and software decode is about 0.6 maps a second.
