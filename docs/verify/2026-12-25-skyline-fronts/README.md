# SKYLINE-FRONTS: our own fronts for the skyline (proposal, 25 Dec 2026)

Two looks to choose from. Nothing is switched on and nothing lands before the owner's word on final art.

**Sheets:**
- [110-skyline-fronts.jpg](110-skyline-fronts.jpg): today beside A and B, by day and night, High and Low (first version, before the mending below).
- [111-fronts-mended.jpg](111-fronts-mended.jpg): both looks before and after the mending.
- [112-fronts-dim-panes.jpg](112-fronts-dim-panes.jpg): a trial with some panes dimly lit.
- [113-fronts-night-switch.jpg](113-fronts-night-switch.jpg): the same panes with the night switch, B by day and night.

**Code:** [skyline-fronts.patch](skyline-fronts.patch), against main 75f2e3057. The model is made by
`node tools/content/prepare-fronts.mjs <a|b> packages/client/public/city/fronts.glb`; it is not in the patch, and the patch's test needs it. The dim panes are always in the model; the game turns them on.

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
| Apex Ring | 36 / 15 | 128,098 | 107,146 | 22,876 | 40,718 |
| Capitol Mall | 37 / 15 | 167,226 | 138,902 | 30,442 | 53,480 |
| Diamond Park | 33 / 15 | 136,014 | 116,614 | 23,852 | 45,238 |
| Express Lobby | 33 / 15 | 59,110 | 44,754 | 10,538 | 16,864 |
| Mercy Ward | 33 / 15 | 60,052 | 53,068 | 11,040 | 20,240 |
| Serene City | 32 / 15 | 85,720 | 77,572 | 15,594 | 29,202 |

- Materials: 8 today, 1 of ours. Texture memory, calculated: 16.8 MB today, 14.0 MB of ours with the dim panes.
- File: 296,012 bytes today, 377,672 for A, 343,556 for B. Rooms still use today's file, so until they change too a map with both loads both.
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
- **The night switch is in the patch now** (sheet 113): off by day, on by night, and under a day cycle it follows the same value as the towers' windows.
  The border uses its own copy of the material, so a room that shows the same model stays dark.
- Which bay stands where is now thrown by dice of its own, per building for shops and doors, per bay upstairs. The blocks behind stay where they were.
  On A this leaves uneven gaps between upstairs windows, because one of its two bays is blank; if A is chosen, its windows take turns again.
- The lit panes are plain, without goods in them.

**Recommended:** take it for B, with the switch.

## Flaws that stay
- The glass is painted, so its shine doesn't move as one walks by.
- A: the framed blank panels look empty close by.
- Both: the soft tones are still faintly mottled on A's plaster and B's ochre.

## Tests
- `facadeSides.test.ts` has a test piece of its own with 320 triangles, made in the test. It keeps every claim: and one new test follows the panes through day, night and the day cycle: 102 of 102 pass in the nine test files
  that use the border, its fronts or the cloud shade.
- Until e37d5f789 the patch broke one test I had not run: `borderSculpt` ("keep the skyline's models standing") builds a stand-in with the old pieces' names.
  It has the new names now, in this patch. Without the distance split it fails, and also when the split loses a copy.
- The first version of this page said one of the 18 failed. A second one passed emptily: it asked the new file for the old pieces' names and so
  looked at no skyline front at all. It now loads the new file and must find 15.

## Not proven yet
- The look after a lost graphics context, and with Reduce flashing on. Both follow on the look that is chosen.
- Frame times on a real graphics card.
- Provenance and lock entries are not written yet; they come with the finish.

## The rooms' fronts (lane A's half)
`game/cityVisuals.ts` places pieces of today's file by name on the same bay. Ours keep width, height and origin, so the same file can serve
there. It would need the piece names in `buildFacades` changed, and lane A's look at pieces seen from inside: ours have no back.
