# SKYLINE-FRONTS: our own fronts for the skyline (proposal, 25 Dec 2026)

Two looks to choose from. Nothing is switched on and nothing lands before the owner's word on final art.

**Sheets:**
- [110-skyline-fronts.jpg](110-skyline-fronts.jpg): today beside A and B, by day and night, High and Low (first version, before the mending below).
- [111-fronts-mended.jpg](111-fronts-mended.jpg): both looks before and after the mending.
- [112-fronts-dim-panes.jpg](112-fronts-dim-panes.jpg): a trial with some panes dimly lit.

**Code:** [skyline-fronts.patch](skyline-fronts.patch), against main 75f2e3057. The model is made by
`node tools/content/prepare-fronts.mjs <a|b> packages/client/public/city/fronts.glb`; it is not in the patch, and the patch's test needs it. A third word, `glow`, adds the dim panes.

## What stands there today
`city/facades.glb` is Quaternius' "Downtown City MegaKit" (CC0, content/provenance.json). All six maps with a skyline draw it.

## The two looks
Both are modelled and painted in code: 15 pieces, three kinds of building, each with two ground bays, two upper bays and
a cornice. The bay is today's, 2.67 m wide and 4 m high.
- **A, close to today:** red brick with doors, metal shopfronts, pale plaster with green shops. The brick over the metal shops is pale, not red.
- **B, an older town:** dark brick with striped awnings, pale stone with narrow windows, ochre plaster with blue shutters and dark shops.

**Recommended: B.** It has a window in every upper bay, so it reads as a street from 40 m too. A keeps today's blank bays.

## Numbers
Whole front row, counted with the engine's test renderer.

| Map | Draws today / ours | Triangles today | of them never dropped at distance | A | B |
|---|---|---|---|---|---|
| Apex Ring | 36 / 15 | 128,098 | 107,146 | 23,550 | 40,762 |
| Capitol Mall | 37 / 15 | 167,226 | 138,902 | 30,794 | 53,516 |
| Diamond Park | 33 / 15 | 136,014 | 116,614 | 25,000 | 45,262 |
| Express Lobby | 33 / 15 | 59,110 | 44,754 | 10,880 | 16,868 |
| Mercy Ward | 33 / 15 | 60,052 | 53,068 | 11,048 | 20,252 |
| Serene City | 32 / 15 | 85,720 | 77,572 | 15,766 | 29,210 |

- Materials: 8 today, 1 of ours. Texture memory, calculated: 16.8 MB today, 11.2 MB of ours.
- File: 296,012 bytes today, 369,640 for A, 332,996 for B. Rooms still use today's file, so until they change too a map with both loads both.
- On Low and Medium today's most detailed part drops out far away. Ours are too light for that split and are always drawn whole, still fewer than today's undropped part.

## How it was looked at
- On Diamond Park, where the fronts show most plainly. That map is a night map; for the day pictures only its sky was changed, in a scratch copy, and the hour set to 12:30.
- From places with floor and headroom at eye height. That one can walk to each of them wasn't tested.
- On Serene City the map's own outer wall hides nearly all of the ground storey (0.1 % of sight lines reach it).
- Pictures come from a software renderer.

## Mended since the first version (sheet 111)
- **Dark pixels.** The wall is now cut into triangles between the bay's corners and the openings' corners, and laps 1 cm over its neighbours.
  Measured with only the fronts drawn, magenta behind them, and the camera moving from 3 to 11 m in 16 frames on High: lone pixels
  went from 627 to 225 on B and from 795 to 202 on A. In four enlarged frames of B, the rest sit at the edges of buildings, mostly on the slits between
  two buildings, which are real. A's rest was only counted, not enlarged.
- **Tone step.** The paint's soft tones now meet at all four edges of every bay, so storeys and cornice run on.
- **Repeating patch.** Bays that take turns have their own tones in the middle; a patch comes back at every second bay instead of every bay. No extra draw.
- **B:** the ochre is a step calmer and the stone's joints are about half as wide and lighter.

## Trial: dim panes (sheet 112, not a new default)
Some shop windows and a few upper windows get a steady, dim, warm glow in the same material. No lamp, nothing that changes over time.
It costs a second picture of half the size (2.8 MB of texture memory, calculated), no draw and no triangle.
- It makes the street look lived in at night, on High and Low.
- It is on by day too. If it is wanted, it has to follow the same night value as the towers' windows: a small change in `skyline`, not made yet.
- The lit panes are plain, without goods in them, and sit in the same bay each time, so the row looks regular.

**Recommended:** take it for B, with the night switch, and keep the dark version until then.

## Flaws that stay
- The glass is painted, so its shine doesn't move as one walks by.
- A: the framed blank panels look empty close by.
- Both: the soft tones are still faintly mottled on A's plaster and B's ochre.

## Tests
- `facadeSides.test.ts` has a test piece of its own with 320 triangles, made in the test. It keeps every claim: 18 of 18 pass in the three files run
  (`facadeSides`, `skylineSides`, `city`). Without the distance split it fails, and also when the split loses a copy.
- The first version of this page said one of the 18 failed. A second one passed emptily: it asked the new file for the old pieces' names and so
  looked at no skyline front at all. It now loads the new file and must find 15.

## Not proven yet
- The look after a lost graphics context, and with Reduce flashing on. Both follow on the look that is chosen.
- Frame times on a real graphics card.
- Provenance and lock entries are not written yet; they come with the finish.

## The rooms' fronts (lane A's half)
`game/cityVisuals.ts` places pieces of today's file by name on the same bay. Ours keep width, height and origin, so the same file can serve
there. It would need the piece names in `buildFacades` changed, and lane A's look at pieces seen from inside: ours have no back.
