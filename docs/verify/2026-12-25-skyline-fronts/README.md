# SKYLINE-FRONTS: our own fronts for the skyline (proposal, 25 Dec 2026)

Two looks to choose from. Nothing is switched on and nothing lands before the owner's word on final art.

**Sheet:** [110-skyline-fronts.jpg](110-skyline-fronts.jpg), today beside A and B, by day and night, High and Low.
**Code:** [skyline-fronts.patch](skyline-fronts.patch), against main 75f2e3057. The model is made by
`node tools/content/prepare-fronts.mjs <a|b> packages/client/public/city/fronts.glb`; it is not in the patch.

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
| Apex Ring | 36 / 15 | 128,098 | 107,146 | 23,550 | 40,322 |
| Capitol Mall | 37 / 15 | 167,226 | 138,902 | 30,794 | 52,924 |
| Diamond Park | 33 / 15 | 136,014 | 116,614 | 25,000 | 44,738 |
| Express Lobby | 33 / 15 | 59,110 | 44,754 | 10,880 | 16,700 |
| Mercy Ward | 33 / 15 | 60,052 | 53,068 | 11,048 | 20,028 |
| Serene City | 32 / 15 | 85,720 | 77,572 | 15,766 | 28,906 |

- Materials: 8 today, 1 of ours. Texture memory, calculated: 16.8 MB today, 11.2 MB of ours.
- File: 296,012 bytes today, 366,624 for A, 336,968 for B. Rooms still use today's file, so until they change too a map with both loads both.
- On Low and Medium today's most detailed part drops out far away. Ours are too light for that split and are always drawn whole, still fewer than today's undropped part.

## How it was looked at
- On Diamond Park, where the fronts show most plainly. That map is a night map; for the day pictures only its sky was changed, in a scratch copy, and the hour set to 12:30.
- From places with floor and headroom at eye height. That one can walk to each of them wasn't tested.
- On Serene City the map's own outer wall hides nearly all of the ground storey (0.1 % of sight lines reach it).
- Pictures come from a software renderer.

## Flaws seen
- Both, on High: single dark pixels on the walls, seen from 3 m to about 11 m, on the joints between bays and between wall rectangles. The likely cause is rectangles that meet without sharing a corner. To be mended when finishing.
- Both: a faint step in tone where one storey's plaster meets the next, and at the cornice (seen on A's plaster).
- Both: the glass is painted, so its shine doesn't move as one walks by. Shop windows are dark at night, as nothing glows.
- Both: soft patches in the plaster and brick repeat with every bay; it shows on A's plaster and B's ochre.
- A: the framed blank panels look empty close by.
- B: the ochre is the strongest colour in the row, and the stone's joints look coarse from 3 m.

## Not proven yet
- The look after a lost graphics context, and with Reduce flashing on (the fronts have no light of their own).
- Frame times on a real graphics card.
- One of 18 existing tests run fails with the new file: `facadeSides.test.ts` wants a front piece of 300 triangles or more to test the distance split. It needs a test piece of its own.
- Provenance and lock entries are not written yet.

## The rooms' fronts (lane A's half)
`game/cityVisuals.ts` places pieces of today's file by name on the same bay. Ours keep width, height and origin, so the same file can serve
there. It would need the piece names in `buildFacades` changed, and lane A's look at pieces seen from inside: ours have no back.
