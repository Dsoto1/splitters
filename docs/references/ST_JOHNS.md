# St. Jasper's: reference notes

The map `maps/st_johns.json` is **St. Jasper's Military Academy**, a small military school of grey stone halls round a
drill field, laid out on real ground from public map data. It is an ordinary MapMaker map: edit it there
(Open → St. Jasper's), not with a script (the first pass was built by a script that no longer exists).

The halls, streets and gates carry their names from `docs/map-briefs/st_johns/NAMES.md`, here as in the game. No photos
are stored in the repository.

## Layout and ground (2026-10-30)

The halls, streets and ground come from two public sources (credited in the map's description and in
docs/ASSET_SOURCES.md):

- **OpenStreetMap** (map data © OpenStreetMap contributors, ODbL): the API's `map` call for small boxes round the
  region (Overpass was not reachable). The halls are mapped as a few merged outlines (Brennock, the Coldbrook Gate,
  Wexcombe and DeVarne in one), not by name. Also used: the drill field's two L-shaped outlines (tagged as flagpole
  rows), the old parish church, the sports hall and pool, the cemetery, the post office, Millbrook Hall's L, the tennis
  courts and every street and walk in the box.
- **USGS 3DEP** (public domain): a 1 m lidar elevation grid from the National Map's elevation service
  (`3DEPElevation/ImageServer/exportImage`, checked against point queries to the centimetre). The halls sit on a
  terrace; the old parish church stands on a knoll at its south-east corner, and a bluff falls about 8 m to the river
  flats south of Tamarack Street and east of the church.

**Region.** The mapped grounds are far bigger than a match wants (800 m across, a lake 450 m east of the drill field),
so the map is the 400 × 300 m round the drill field and the halls, at true scale: from the road past the drill field on
the west to the churchyard and the Marchbank gym on the east (Lakeside Street and the lake are just past the east
edge), from the houses on St. Jasper's Road on the north to the tennis courts and Millbrook Hall south of Tamarack
Street. Map frame: x east, z north, in metres; the terrain is 161 × 121 heights at 2.5 m (MAP_BUDGETS: fine for open
ground); y 0 is the terrace's level.

**How it was made, in MapMaker.** No map script: MapMaker's owner tools, Environment → Terrain → Real places
(BUILDING_KIT.md, Terrain), and its own edit commands.
1. A 1 m height grid of the region in map metres (ESRI ASCII, 401 × 301 heights) went in through **Heights from a
   height grid file** with the terrace's height as ground level; a render of the same box from the map data went over it
   as the **Trace image**.
2. Each hall's pieces moved as a whole onto its mapped footprint: centred on it, turned to its angle (0-2.4°),
   stretched along each side to its length with the end 6 m (towers, end walls) kept as they were, and never squeezed
   below 0.9 (narrower than the footprint the halls stay a little wider: doorways and stairwells close up otherwise and
   bots can't climb). Walls stretched past 64 m became two blocks. Each hall stands at the median ground height of its
   footprint, on ground levelled under it (1.5 m round, blended over 6 m).
3. The rest of the old map's pieces (trees, benches, lamps, spawns, pickups, vehicles) followed the halls they stood
   near; the churchyard's headstones and railings went to the mapped cemetery; the old streets, lakefront boathouse and
   pier and eleven of the sixteen houses went; five houses stand on mapped houses on St. Jasper's Road.
4. The streets and walks are MapMaker paths from the map data's lines (asphalt streets with lines, concrete campus
   drives, flagstone walks; laid into the ground), with trees along the streets.
5. "Settle all props on ground", then the map was saved as MapMaker saves it. MapMaker, the navigation check and the
   validator report nothing.
6. (2026-10-31) The ground was a little jagged: step 1 point-sampled the 1 m grid to 2.5 m, which aliases lidar's small
   bumps. Terrain → **Smooth all**, Medium (2.5 m), with "Keep the ground under blocks" on (the halls' levelled pads
   stay exactly as they were), then "Settle all props on ground". The import itself now averages when it thins and has a
   Smoothing amount, so a fresh import is smooth too (BUILDING_KIT.md, Terrain).

The throwaway scripts that fetched, converted and computed this lived outside the repository; the map is edited from
here on in MapMaker like any other.

**What's where now** (map metres, x east, z north): drill field (-156, -2) and its flagpole (-128, -2) (west team:
spawns, flag); Ravelstone and Harlan Pryce (-108, -78) along Tamarack Street (z ≈ -97); the Brennock block (-24, -80);
the Coldbrook Gate (9, -78); Wexcombe (47, -81) and its clock tower; DeVarne (47, -45); Lantern Hall (-47, -52); the
Sentinel Chapel (-9, 56) on St. Jasper's Road (z ≈ 87); Aldergrove (45, 22); the Marchbank gym and the Tolland pool
(154, 32) (east team); the old parish church (113, -59) and its churchyard (148, -48); rectory (184, -80) and post
office (148, -130) down on the flats; Millbrook Hall (-83, -130); the East Gateway over Church Street at the east edge
(196, -16).

## Campus layout

- The drill (parade) field lies west of the halls with the flagpole on its east side; the halls make a U round the
  lawns east of it: Ravelstone / Harlan Pryce, the Brennock block, the Coldbrook Gate and Wexcombe along Tamarack
  Street on the south, DeVarne's long wing north from Wexcombe on the east, Lantern Hall in the middle, the chapel and
  Aldergrove on the north.
- Lakeside Street runs north-south just past the east edge; the lake is beyond it. Church Street runs east past the
  Marchbank gym; Tamarack Street is the south edge of the halls; St. Jasper's Road the north, with private houses past
  it; Aldergrove Lane runs north-south between the drill field and the halls, Marchbank Street past Aldergrove.
- Ground (3DEP): the drill field and halls sit on a level terrace; the church stands on a knoll and the ground falls
  about 8 m to the river flats in the south-east. Trees line the streets.

## Buildings

Footprints in this table are the first pass's (at about 0.6 of true size); the halls now stand on their mapped
footprints (above).

| Building | Footprint (first pass, m) | Storeys | Roof, towers | Materials, colour | Windows, entrances | Where |
|---|---|---|---|---|---|---|
| DeVarne Hall | 17 x 39 | 4 (2 used as barracks) | flat behind crenellated parapet; octagonal towers at the four corners | grey dolomite, dressed limestone trim | paired rectangular sash windows; wide pointed-arch doorways | east side of the U, joined to Wexcombe at its south end |
| Wexcombe Hall | 24 x 17 | 2-3 | battlements; large square clock tower | grey dolomite | tall refectory windows; doors to the drill field and the Coldbrook Gate | south end of DeVarne, on Tamarack Street |
| Brennock Hall | 31 x 17 | 3 | flat, battlements; rectangular entrance tower at a corner | fieldstone | plain replacement windows | Tamarack Street, west of the Coldbrook Gate |
| Coldbrook Gate | 5 m passage | - | castellated gatehouse | grey dolomite | Tudor arch | between Brennock and Wexcombe on Tamarack Street |
| Ravelstone Hall | 24 x 17 | 2 | battlements | grey dolomite | regular sash windows | south side of the drill field |
| Harlan Pryce Hall | 19 x 17 | 3 | battlements; corner turret | grey dolomite | - | east end of Ravelstone |
| Lantern Hall | 16 x 20 | 1 tall + roof | shingled, two capped (conical) towers | wood shingle on a stone base | - | between the chapel and Brennock Hall |
| Sentinel Chapel | 30 x 18 | nave about 9 m | steep roof; west tower and twin turrets; vaulted inside | grey dolomite | stained glass on every wall; balcony; 350 seats | north of the flagpole, on St. Jasper's Road |
| Aldergrove Hall | L, 23 x 11 + 16 x 30 | 2 | battlements; corner turret | grey dolomite | - | west side of Marchbank Street, between St. Jasper's Road and Church Street |
| Marchbank gym and Tolland pool | 53 x 24 | 1 tall | flat, parapet | brick and stone | high windows | south of Church Street, east of Marchbank Street |
| Millbrook Hall | L, 20 x 10 + 7 x 13 | 1 | battlements | stone | - | south of Tamarack Street |
| The old parish church | 37 x 16 | 1 | steep gable, pierced bargeboards; detached bell tower with a small gable over the open belfry | red-painted board and batten | lancet windows | east of DeVarne, north of Tamarack Street, west of Lakeside Street |
| Old cemetery | - | - | - | headstones, iron railings | - | round the church |
| East Gateway | - | - | two rectangular stone towers, metal arch | grey dolomite, black iron | - | main entrance off Lakeside Street |
| Flagpole and field gun | - | - | flagpole on the drill field; bronze 6-pounder M1841 | - | - | heart of the U |

## What the map can't show

- The halls' insides are the first pass's rooms, stretched to the mapped footprints (wider rooms and windows than
  drawn); where a mapped outline is narrower than a hall, the hall is a little wider than it.
- The map data has the halls as merged outlines, so where one hall ends and the next begins inside them is the first
  pass's guess.
- The lake and Lakeside Street are past the map's east edge; only one of the tennis courts is built.
- Pointed-arch heads and tracery: doorways are square cuts with dressed surrounds; gothic arches use the ruins kit's
  arch prop as a frame.
- Stained glass: coloured glow panels set into the stone, not see-through glass.
- Conical caps and gables are stepped blocks, not smooth slopes.
- The ground is 3DEP's at 2.5 m, smoothed over about 2.5 m: kerbs, steps and anything smaller are gone.
