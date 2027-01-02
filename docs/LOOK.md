# Look: the world's grade and surfaces

The owner's note (2026-11-04): "everything looks too much like a toy". Two easy wins, approved first:
a filmic, calmer grade for the world (this page), and real surfaces on man-made Kenney props
(docs/CONTENT_PIPELINE.md, "Prop surfaces").

## The grade (`applyWorldGrade`, game/graphicsSettings.ts)

Matches and MapMaker draw through it; the main menu's lineup, Character Select's portraits
keep the brighter menu grade (`applyToneMapping`), and HTML (HUD, menus) never goes
through either.

- **Tone mapping**: ACES (filmic) at exposure 1.05 (was 1.15) and contrast 1.15 (was 1.12): whites roll
  off instead of glowing, shade keeps its depth. Vignette 1.0 (was 1.2).
- **Colour curves** (`WORLD_GRADE`): saturation -12 overall and -20 in the highlights. Kenney's candy
  colours calm down; no tint, so the hue of every part is kept and props stay recognisable. (A cool tint in
  the shadows was tried and dropped: it turned beige walls grey.)
- **Light balance** (`LIGHT_BALANCE`, backdrop.ts): each sky's own `light` (content/skies.json) times
  0.8 for the sky fill (was 0.9) and 1.6 for the sun (was 1.5), and a darker ground bounce (0.5, was
  0.62): sunlit faces stand out from shade, corners and the ground under things read darker (contact).
  Per-sky retunes are data: change `light` in content/skies.json, never code for one map.
- **Shadows** (medium and high): bias 0.001 and normal bias 0.014 (were 0.0015 / 0.02), so a shadow
  meets what casts it.
- **No lines of sun through walls** (medium and high; `game/sunSkirts.ts`): the normal bias pulls each sunlit face
  inwards, so where a ledge, sill or frieze meets a wall the two faces parted in the shadow map and a thin line of sun
  came into the room behind. 2 cm strips, in the shadow map only, carry both faces on inside each other. Known limits: a
  few faint dots of sun remain on St. Jasper's stairs, and breakable walls (`breakWallVisuals.ts`, built apart) get no
  strips. `?perfoff=sunskirts` turns them off. They are found anew at every match's start, so the search is written for
  speed (docs/perf/2026-12-24-sun-strips.md).
- **Ambient occlusion** (high, WebGL2): radius 1.3 m (was 1.6), strength 1.15 (was 0.9).
  It is worked out from the solid scene and laid over the finished picture as the last step, so it needs telling what
  hides things: a smoke's material is marked `hidesShading` (`game/shadingVeil.ts`, SMOKE-SEE-THROUGH), which takes the
  smoke's cover out of the picture's alpha, and the last step shades by that alpha. Marked today: the smoke grenade's
  cloud, the toxic cloud, vehicles', wrecks' and flares' smoke, and window glass (below, "No frosted leaves"). A new smoke or gas that hides a fighter has to be marked
  too. Fires and blasts are not: unshaded they get brighter (BLAST-DARK). Checked by the `highshading`
  flow (e2e/smokeHides.mjs) and client/test/shadingVeil.test.ts.

Cost: none on low and medium. The grade is Babylon's image-processing step, which every material (or,
on high, the post-process) already runs; colour curves add a few instructions to it. Shadow bias and
light levels are numbers. The same code runs on WebGPU and WebGL2.

## The grade per sky (`SKY_GRADES`, shared map/skyGrade.ts; Look pass 1)

Each sky tints the world grade a little (owner's Look pass 1, TECH_ROADMAP Lighting 2): warm dusk, cold night, grey
storm. Through the same colour curves as the grade (`skyGradeView.ts applySkyGrade`, called with the sky's light in
backdrop.ts), so no extra pass and the same on WebGL2 and WebGPU, every tier:

| Sky | Saturation | Shadows | Midtones | Highlights | Brightness back |
|---|---|---|---|---|---|
| Clear, Partly cloudy, Plain colour | - | - | - | - | - |
| Overcast | -8 | blue 35 | blue 20 | - | 6 |
| Misty | -4 | - | warm 20 | warm 35 | - |
| Snowy | -8 | blue 35 | blue 25 | blue 25 | 6 |
| Sunrise | +4 | blue 30 | warm 40 | warm 50 | 10 |
| Sunset | +6 | violet 35 | orange 55 | orange 60 | 20 |
| Dusk | -4 | blue 60 | rose 42 | warm 50 | 30 |
| Night | -25 | blue 70 | blue 60 | blue 45 | 50 |
| Storm | -35 | teal 45 | teal 40 | cyan 30 | 25 |
| Starfield | -6 | blue 35 | - | - | 6 |

Densities are the curves' own (Babylon squares and halves them: 70 tints about 25 %, 55 about 15 %, 30 about 5 %); a
tint darkens a little, so "brightness back" (the curves' global exposure, 50 about +12 %) returns it. Day skies stay
neutral (the world grade was tuned under them; a cool tint by day turned beige walls grey). With a time of day or the day
cycle the grade blends between the keys' skies as the light does (`gradeAt`: tints as vectors, so a blend never sweeps
through other hues; a grey day's sunrise and sunset half the preset's, half its own). Night sight keeps the curves'
global hue and density, the sky grade never touches them. The saturation has two parts on the world
grade's, the sky's and the player's own (the low-health grey, `GameView.setGradeSaturation`): each writes its part and
`skyGradeView.ts` shows the sum; nothing else may write `globalSaturation` in a match. The sky's part (the table's
Saturation) shows in a match only under a day that runs, on Medium and High, and in MapMaker; under a standing sky and
on Low a match is drawn without it, as it always was. Low health takes the picture no lower than the world grade less
`LOW_HEALTH.desaturate` (-57), so a night greys to the same as noon; with two or more seats on the screen nobody's health
greys the picture they share. MapMaker shows it live in the view and says it under the Sky
choice (Map properties → Backdrop, `ed-bd-grade`). Retunes are data: a sky's row in `SKY_GRADES`.

Pictures: `docs/pictures/look-eye-skies.jpg` (Bunker Cross out of a doorway, clear, sunset, dusk, night and storm; left
before, right after).

## Eye adaptation (`game/eyeAdaptation.ts`; Look pass 1)

The world's exposure eases toward how bright the view is: a dark room opens up after a second, stepping out into
daylight is bright for a moment and settles.

- **The view's brightness**: two rays a frame (one on Low) from the eye across the view, eight directions in turn,
  the last eight kept: a ray that reaches the open, or lands on something with open sky over it, sees daylight
  (1); one that lands under a roof (a look straight up from where it struck) sees a room (`EYE.indoor` 0.3 by day, as
  bright as outside at night, when the lamps light rooms and the dark is outside: `darkAt`). Smoothed over 0.25 s. A
  camera that jumps more than 4 m in a frame (a respawn, a vehicle's seat) casts all eight at once.
- **The eye** (log2 of brightness) eases toward it: time constant 0.9 s to more light, 1.1 s to less, at most 2 stops a
  second; **Reduce flashing on: 1.8 s and 2.4 s, at most 1 stop a second**.
- **The lift**: exposure × brightness^-0.3 of the eye's level, at most **×1.45** (a room: about ×1.43); **Reduce flashing
  on: at most ×1.25, and never above the lift of what the rays see now** (unsmoothed), so a view of daylight is never shown brighter
  than normal (stepping out, the room's lift goes as the daylight comes into view, never a dazzle).
- Only a uniform changes: the exposure is written quietly (`setWorldExposure`, dayCycleView.ts: night sight's lift and
  the eye's multiply; the EXPOSURE define never flips, so no material is made dirty: the 2026-12-04 St. Jasper's lag
  fix holds). The same on every tier, WebGL2 and WebGPU.
- Measured on Bunker Cross (out of the barracks' door into the sun, SwiftShader 640x360): the room's picture 97 → 118
  (mean of 255) adapted, ×1.43; out in the sun, off: 105, 95, 90, 85 at 0, 0.5, 1, 2 s (settled 83); on: 83 from the
  first frame. Pictures: `docs/pictures/look-eye-out-off.jpg`, `look-eye-out-on.jpg` (top: the room before, adapted;
  then out at 0, 0.5, 1 and 2 s). The flicker check's moment: `eyeout` (flashing4).
- Cost: two ray casts a frame (one on Low) and one more for each that lands, on the effects world, and the exposure
  uniform. Measured (2026-12-04, SwiftShader 480x270, the eye's own update timed in the page over 8 s): Frost Basin
  0.05 ms a frame on Low, 0.04 on Medium; St. Jasper's (st_johns) 0.07 on Low, 0.11 on Medium, 0.08 on High; at most
  0.5 ms in a frame. No draw, no material change, no GPU work. WebGPU (`?renderer=webgpu`, SwiftShader's Vulkan) runs
  the same lifts frame for frame (headless WebGPU frames can't be read back for pictures).

## Tuning

Change the grade in `WORLD_GRADE`, the light balance in `LIGHT_BALANCE`, a sky's light in
content/skies.json. Then review a city, an industrial, an interior and a snow map at eye level and from
above (the screenshots in the HANDOFF entry of 2026-11-04 were made that way) and regenerate the visual
baselines (`pnpm e2e:baselines`).

## What a colour shows as (St. Jasper's looks, 2026-12-27)

A surface of the level is drawn as `min(1, light × tint + lift × tint) × its picture`, channel by channel, and the grade
comes after. What a value ends up as on the screen (worked out from the shader and the grade, then checked against
pictures: the same on Low, Medium and High):

| Light × colour | .1 | .2 | .3 | .4 | .5 | .6 | .7 | .8 | .9 | 1 |
|---|---|---|---|---|---|---|---|---|---|---|
| On the screen, of 255 | 7 | 23 | 45 | 74 | 106 | 136 | 162 | 183 | 199 | 211 |

Four rules come of it, for whoever chooses a finish or its tint:

- **Dark goes black.** Half the light on a picture of a middle tone lands near 45. A north wall in dark stone, a dark floor
  under a roof or a dark board is nearly black however good its picture is. Look at the finish where it will stand.
- **A tint only darkens.** A picture that is too dark needs a lighter one, or `gain` (content/textures.json, `adjust`).
- **In strong light a mild tint does nothing.** Light × tint is cut off at 1 before the picture comes in, so where the light
  is 1.5 (a floor in the sun or under lamps) a tint of .74 looks exactly like none. And the light isn't the same on every
  setting: the chapel's floor gets 2.2 on Low, which draws no shadow of the roof, 1.5 on Medium and 1.6 on High, so a tint
  dark enough for the first was dark brown on the others. Give such a surface a picture no brighter than it should look at full light, and
  it is right on all of them (Worn Flagstones, `core.worn_flagstones`: Tiles143 with `gain` .74, .815, .9). Judge it in a
  picture, never by its swatch.
- **`shadeLift`** (content/materials.json, 0 to 0.5) adds that share of the tint to the light, so a finish still reads in
  shade; in the sun it is cut off with the rest and changes little. Two finishes that belong together take the same lift, or
  the one without it sinks into the other in shade: a wall and the stones round its openings (`dressing`,
  docs/CONTENT_PIPELINE.md, "Materials and themes").

### The lawn

`core.mown_lawn` (Mown Lawn; ambientCG's Grass005) is a cut lawn at noon: in the sun it shows as 68, 91, 33, where
`core.pbr_grass` (Grass004), a dark wild meadow, shows as 37, 57, 21. Its picture is taken with `gain` .96, .917, 1.18, which
takes some yellow out. The Ground theme **Lawn** has it as its base and offers it first; Structure themes with gardens and
campuses suit it.
Plants stand on it as on any grass (behaviour kind `grass`), and the land past the border goes on in it when it is the
ground most of the map's edge shows, also under a backdrop of the map's own (`groundPastBorder`, shared map/backdrop.ts).

## No flicker: coplanar faces (`visibleFaces`, packages/shared/src/map/faces.ts)

Texture flicker on map geometry was z-fighting: two faces in the same plane (a floor slab's edge and the wall
over it, wall-run ends at corners, trim flush with walls, floors over floors, a block's top level with a tile's).
The renderer used to grow every box by a random 2-14 mm so one face would win; at range the depth buffer can't
tell a few millimetres apart (about 6 mm at 100 m on WebGL2), so they fought again, and boxes that drew the same
random amount fought at any range. Now a build-time pass works out the faces to draw:

- Boxes sharing a rotation (axis-aligned, the same yaw give or take quarter turns, the same tilt) are compared in
  that frame. Parts of a face inside another box, or back to back with another box's face, are dropped. Where two
  faces share a plane and facing, one draws, by a fixed priority: on tops, floors (and blocks) over solids over
  walls over trim; on every other face, trim over solids over walls over floors; then a box with its own material
  (style pack pieces, painted blocks) over a themed one; then the later box. A box wholly inside another draws nothing.
- Faces of differently turned boxes that still share a plane (the tops of two blocks at different yaws, curved-wall
  joints) are cut as convex polygons by the same priority.
- A curve made of straight pieces (a bent road's deck, a round wall, an arch, a roof's ridge) has the end of each piece
  hidden just under the next one's surface. The level's depth bias (below) sets a surface seen flat back by up to a
  pixel's depth, further than such an end that looks at the viewer, which then came through as a line one pixel wide
  (`clipInOthers`, December 2026). So a face with an edge that runs for 10 cm or more at most 2 cm under the surface of a
  box turned another way, and goes down from there, is cut where it enters that box; a face hidden whole, by several
  boxes together as well, isn't drawn. What else of a face is hidden stays: it shows nowhere, and to cut it all away would
  cost a big map a fifth more triangles. In twelve pictures of each of 90 maps 48,300 such pixels were left before and
  10,400 now, with 3.9 % fewer triangles. What is left, where it was looked at, is really there: gaps and grooves of a few
  millimetres between blocks, and the ends of a vault's strips over its joints.
- A cut face still reaches 0.5 mm under the face that won (the seam), so no pixel cracks open along the joins; the
  sliver is far below a pixel past arm's length.
- Where a surface goes on past an edge, in another piece of the same face or in the wall piece beside it, the shorter of
  the two edges reaches 0.4 mm past the join (`lapJoins`). A window's pier is drawn whole and the door's beside it in
  four pieces, so their corners don't meet along the join and the screen's rounding opened a pixel there now and then: a
  dark line flashing as you walk past (December 2026). A graphics card rounds to 1/256 of a pixel, which the lap covers
  (simulated at 1080p from 3 to 120 m: a gap in up to 17 % of frames before, in none after); software rendering rounds 16
  times more coarsely, so a picture taken with it can still show a few dark pixels past 8 m.
- Two boxes at most 1.5 mm apart touch (`overHairs`). A block stands on whole millimetres, so two blocks of a turned wall
  that are meant to stand side by side miss each other by up to 1.4 mm. Both ends were drawn, and the level's depth bias
  brought them through the wall's face: a dark line at every joint of St. Jasper's hall (December 2026). Such ends are
  hidden like any two back to back, and a strip of the surface beside them, as wide as the hair and 0.4 mm more on either
  side, goes on over it, so nobody sees through. A joint somebody meant (2 mm and more) stays open.

Rendering only: physics, navigation and the server never see it (the collider list of every map is unchanged).
`packages/shared/test/zfight.test.ts` audits every map in maps/ (coplanar overlaps left: none) and samples that
every open face point draws exactly once. MapMaker warns (`geometry.coplanar`) when a free block's face lies in
the same plane as another piece's in a different look (only one shows), and **Overlaps** in its top bar highlights
those places.

## No flicker: props (`propFaces.ts`, the level's depth bias)

The owner's report on Flatpack Depot (2026-11-05, "significant flickering", on an Android phone) was mostly props:
many models have flat faces lying in the planes of their own bounding box, so placed on a floor, against a wall or on
another prop they share a plane with what they touch. Where both faces can be seen from the same side they fight:
- a rug whose cloth is its base (the Quaternius Rug lies at y = 0 facing up: exactly in the floor's plane);
- double-sided bases and backs (most Kenney factory, shop and sci-fi props: open shelving's bottom board, crates, the
  freezers' backs): seen from above, a double-sided base is in the floor's plane;
- props stacked flush on props (a box on a crate, shelves back to back, rail lengths laid end over end).
The faces are measured from the built models (`tools/content/prop-contacts.mjs` → `propContacts.generated.ts`, part
of `pnpm content:check` and `content:rebuild`): for each of the six planes of a prop's bounding box, its triangles in
that plane, by which way they face (or both, for a double-sided material).

- **Props against the level**: every level material (the per-style ones, the merged level and terrain) carries a small
  depth bias (`LEVEL_DEPTH_BIAS`: polygon offset factor 1, units 2): the level draws a hair behind anything lying in
  its planes, so the prop always wins. The bias is in depth-buffer steps, so it holds at any range and on any depth
  buffer (a phone's too); a slope factor of 1 is about one pixel's depth, nothing shows through a wall. Level faces
  never share a plane with each other (visibleFaces above), so it changes nothing else; decals (bullet holes, blood)
  keep their own negative offsets and only gain margin. Walks and roads: below.
- **Props against props**: `propFlushLifts` draws the later prop of each flush pair FLUSH_LIFT (4 mm) away from the
  other along the shared plane's normal (onto, or into itself), alternating along chains so lifts never pile up (the
  most on any map: 11 mm). Drawn only, in the game and in MapMaker (worked out again when props change): collision, the
  map file and the server never see it.
- The audit (`packages/shared/test/zfight.test.ts`) runs both over every map: props in a level plane (4,915 over the 89
  maps, 298 on Flatpack Depot) are drawn by the bias (a client test checks every level material has it); prop pairs
  flush (754, 58 on Flatpack Depot) all clear after the lifts: none left, no allow-list.

Not seen in the container: SwiftShader's float depth buffer draws an exact tie the same way every frame, so these
spots looked steady here; a phone's or a desktop GPU's 24-bit buffer breaks the tie differently pixel by pixel and
frame by frame (the flicker).

## No flicker: walks and roads (`pathDepthBias`, roadMeshes.ts)

A walk or road is a ribbon a few centimetres over the ground (`pathDrawLevels`: 4 cm, a boardwalk 12, each rank 3 cm
more), cut where the ground folds (ribbonTriangles.ts). Along the view that height alone keeps it over the ground; its
depth bias is chosen for what else lies near:
- **No slope share.** Such a share grows the more edge-on a surface is seen, without a limit. Until December 2026 it was
  -2 (lines and kerbs -4), towards the eye, and a walk running on under a floor came through it from 2 m off where the
  floor lies 1 cm over it, from 9 m at 5 cm (a porch on St. Jasper's; on Iron Maw a trail over a tunnel's asphalt), and a
  road's lines through the road crossing over it. Now from 5 m and 27 m, and from 55 m at 10 cm (1280 x 720; half as far
  again at 1080p). A share away from the eye (0.5, that of the soft borders of painted ground) hides it twice as far, but
  over the brow of a slope what lies under the walk then comes through in the last row it is seen in: a line one pixel
  high that comes and goes as you walk, in a quarter of the views along St. Jasper's walks.
- **Units -2, 8 less a rank, 3 less for each thing painted on it** (lines and kerbs, then the start line): from high above
  (MapMaker) a step of the depth buffer is thicker than the ribbon's height, and only they keep the order.
- **Its sides go down to the grass** (pathSkirt.ts, December 2026): from every edge of the paving a side runs straight down
  into the ground, in the same mesh, lit as the paving is and with its picture turned over at the edge. Before, somebody lying in the grass looked in
  under the paving, at grass in its shadow: on High a dark gap along it. A boardwalk has none: it stands over the ground.
- **How large a paving is drawn:** as the material is on walls and floors, but bricks and setts are half as large on a path
  (`size` in `PATH_LOOKS`, `pavingRepeat`), about as small as real ones: bricks 27 to 34 cm by 7.5, setts about 17 by 13.5.
- **Where two run into one another** (map/pathJoins.ts; docs/design/2026-12-24-path-junctions) both are drawn at one
  height. The one that ends comes to the other's edge 1.5 cm under it (1.2 cm more for each path that comes in over it at
  the same place) and runs on for 20 cm, 3 cm under it: no two of them ever lie at the same height at the same place.
  Only paths that lie over one another anywhere else still have a rank each.

- **In a match nothing of it lies under a floor** (underFloors.ts, `FloorsOverWalks`). Where the top of a solid lies at
  most 20 cm over a walk or road, the ribbon is cut along that solid's sides, and where it comes out through its top; the
  paint goes with its road, a kerb by its own height. What lies inside a solid can't be seen, only show through it from
  further off than the distances above (St. Jasper's main gate, Iron Maw's tunnel). Whole stay: a walk under a wall that
  stands on it, under a bridge, a ramp or a grating, or under what may break or move. New corners are rounded to
  1/65536 m and put into every triangle whose edge they lie on, so no gap opens. MapMaker draws walks whole: a floor
  there can be hidden or moved at any moment.
- **Nothing of it is drawn in a buried tunnel** (map/pathTunnels.ts), in a match and in MapMaker. Where its line runs
  through what the tunnel cuts out of the ground, more than 2 m under the hill (the same rule by which laying it leaves
  that hill alone, paths.ts), it ends in the plane of the tunnel's mouth, each edge, line and kerb where it meets that
  plane; inside, the tunnel's own floor is the road. Drawn all the way, a road wider than the mouth climbed from the
  tunnel's floor to the banks beside it, a wall of earth across the mouth (Iron Maw's south rim, until December 2026).
  In MapMaker it ends anew when the tunnel's pieces move or go.

`pathDepth.test.ts` works out from the built meshes what hides what: 1 to 400 m off, over the brow of a slope, and from 3
to 400 m above; `underFloors.test.ts` checks that the cut takes what lies under a floor, nothing else, and leaves no seam;
`pathTunnels.test.ts`, `pathsRedraw.test.ts` and `editorRedraw.test.ts` that a road ends at a tunnel's mouths and follows them.

## No pop: props between their far and near looks (game/propLod.ts, game/propFade.ts)

The owner's indoor shop shelf (2026-11-16): shelves of goods turned into flat blocks a step away and flickered at the
line. Now:
- **Where the far look comes** (propLod.ts, 2026-11-17): by the copy's size on screen (5 % / 1.5 % of the screen's
  height), never nearer than 20 / 45 m, with a 15 % hysteresis band either way. Nothing changes within a room.
- **Far looks baked from the real model** (2026-11-17, tools/content).
- **A short dithered cross-fade** (propFade.ts, propBatches.ts; 2026-12-03): a copy changing level, batched or merged,
  draws in both levels for 0.3 s through its model's fade meshes; the new look takes the pixels under the fade's
  progress in a 4×4 ordered (Bayer) pattern on the screen, the old one keeps the rest. Every pixel shows one of the two
  and changes once: a dissolve, never a blink, and no brightness step (the two looks are the same model). Turned back
  mid-fade, the dissolve runs backwards from where it got to. A jump of the camera (a respawn) swaps at once. Only the
  fade meshes carry the dither (a define per mesh): batches and merged squares keep their shaders, so a still frame
  costs nothing; the fade meshes cast no shadow (the static shadow batches at full detail do). Props drawn as GPU
  instances (a model with fewer than 8 copies that can't be merged: see-through or heavy) still swap, with the
  hysteresis.
- **Models in before the view reaches them** (point 5): the map's props are made nearest a spawn first, so their files
  are asked for, and arrive, in that order; a copy whose model comes in after the loading gate's wait (`live`) dithers in
  where it popped, and a merged square is made again as soon as a late model's copies join it (it used to wait for the
  last model on the map, those props missing meanwhile).
- `?perfoff=propfade` puts the swap and the map's load order back.

The check: the flicker check's `shelffade` moment (flashing13) walks from 22 m of a row of shelves out to 50 m and back:
fades both ways past the line, none within 20 m, no flicker; then walks in to 19, 12 and 6 m and out again, and the
picture at each spot on the way in and on the way out must be the same within the shelves (under 0.2 % of their pixels,
each shelf by itself and never what shows between two of them; saved as `prop-fade-stills-on.png`). `E2E_PROP_FADE_STRIP=1` also saves a zoomed frame strip of the shelves coming back
to full detail at a sprint (`prop-fade-walk-fade.png`; with `E2E_FLASH_QUERY=&perfoff=propfade`, the swap as it was:
`prop-fade-walk-swap.png`).

## No flicker: glass and texture shimmer

- **Glass** writes no depth (glassVisuals.ts `glassMaterial`). Panes are drawn in 32 m chunks sorted by distance; with
  depth writes, a nearer chunk drawn first hid the panes behind it until the order flipped as you moved (windows seen
  through windows popping). Now every pane blends in any order (one tint: the same colour either way).
- **Clear in the middle** (owner, 2026-12-28; docs/verify/2026-12-28-clear-glass). A pane covers about 5 % of what is
  behind it in its middle (10 % before) and about 30 % at its rim, as before, so its edge still shows there is glass. It
  mirrors less sky, straight on (3 % instead of 6) and at a slant (half instead of nearly three quarters). What must be
  seen stays: the rim, cracks, wired and bulletproof glass, which turns as white as before the more it is cracked.
  The numbers are in `glassVisuals.ts` (`GLASS_LOOK`, `GLASS_RIM`, `CRACKED`); no drawing more, no texture more. (These are
  Low's and Medium's; High's are smaller, for the same look: next item.)
- **No frosted leaves** (FROSTED-LEAVES, 2026-12-30; docs/verify/2026-12-30-frosted-leaves). On High, trees behind a pane
  looked snowed on. The ambient occlusion, worked out from the leaves behind the pane, was laid over the sky mirrored in it
  too, so every gap between leaves was cut into that light; a pane now takes its cover out of the occlusion (`hidesShading`).
  And High mixes the pane in before the picture is toned, where a little sunlit glass or bright sky hides far more of
  something dark than the same share does on Low and Medium; there it adds less (`GLASS_LOOK`, `linear`: 1.6 % in its middle,
  a fifth of a mirror at a slant). The rim, cracks in the glass and fully cracked bulletproof glass are as before; a
  half-cracked bulletproof pane has a more solid rim on High.
- **Texture shimmer on phones** (`levelMipBias`, levelMerge.ts). A phone draws at 0.75 px per CSS pixel on a 2.5-3x
  screen, so each drawn pixel is shown 3-4 screen pixels wide; a speckled floor (terrazzo, gravel, carpet) whose
  specks are about a drawn pixel twinkles as you turn, mipmaps or not. The merged level's colour and normal lookups
  take a mip bias of a level per doubling of that magnification past 1.5x (a whole level on a phone at Performance,
  about 0.1 on a desktop at its usual scale, at most 1): a touch softer, steady. Set when the level is built (a render scale
  changed mid-match applies from the next map). The normal-map lookup is taken on every pixel and then chosen (it sat
  in a branch: undefined mip level on some phone GPUs). WebGL2 (the merged level); WebGPU draws the level unmerged.

### The sky's join

The sky is one picture wrapped round, its two ends meeting due west. In a 2 x 2 pixel block across the join the picture
coordinate jumps by the whole width, and Babylon's default anisotropic filter (4) then averages four places all round the
sky: a bright upright line two pixels wide (dark among the stars of space), strongest at dusk, that came and went as the view turned. The sky's pictures
(and the stars of space) have that filter at 1 (`backdrop.ts`), which also covers the water, as it reads the same picture.
Any new sky picture needs the same. Test: `packages/client/test/skySeam.test.ts`.

### The sky's shape

The sky's picture and the clouds' layer stand round the camera itself (`infiniteDistance`), so a corner of theirs can lie
exactly beside the picture, where its distance in the picture is nought. A software renderer (SwiftShader: our browser
tests, our pictures, a computer without a graphics card) draws a triangle wrongly that runs from such a corner into the
picture. On the 1,800 m box the sky was on, that happened at every look exactly along a diagonal: flat pieces of sky lay
over the ground, the houses and the hills, on 34 to 44 % of the picture (St. Jasper's, 24 December 2026). The clouds were
a fan of 64 triangles whose middle lies straight overhead, which is exactly beside the picture at every level look: the
clouds were gone, or a streaky ring was left of them. A turn of 0.004 radians and both were right again.

So nothing that goes with the camera may have wide triangles: the sky is round, a corner every 10 degrees (`SKY_RADIUS`,
as far out as the box's corners were, so it hides nothing the box showed), and the clouds' disc has rings (`DISC_RINGS`,
about 10 degrees apart too). A corner exactly beside the picture lies 90 degrees from its middle and the widest picture (a
32:9 screen, at full speed in a vehicle) reaches 74, so a triangle under 15 degrees never has a part in both. The pictures
are the same otherwise: the sky's is looked up by direction, the clouds' runs on evenly across the rings. Seen on software
renderers only; nobody has looked at an exact diagonal on a real graphics card. Test:
`packages/client/test/skyShapes.test.ts` (every sky, two blended ones, the clouds, and nothing else goes with the camera).

What stands still has the same fault when a corner of it lies exactly beside the picture. Eyes stand on whole
millimetres, starts on whole metres looking exactly along an axis, and the far ground's and the walls' corners lie on
the same lines: in the middle of Maple Court, looking due east, the far ground lay over the whole lower half of the
picture, and 4 of its 28 starts showed some of it over the map until the player moved (31 December 2026). So the picture
is drawn from 0.4 mm along x and 0.2 mm along z beside the eye (`EYE_ASIDE`, `GameView.setCamera`), where no such corner
lies, along an axis or a diagonal; the aim keeps the eye's own place. Test: `packages/client/test/eyeAside.test.ts`. A
flat piece in a picture of your own camera: move it half a millimetre.

### Where the map's ground ends

The land outside (`backdrop.ts`, `buildGround`) starts on the points of the map's own terrain edge, at their heights, so
both bend in the same places. It used to take a height every 4 m from the nearest point, with straight lines between: over
a dip it stood above the map's edge, and the sky showed under it as a thin bright line in the grass (over 10 cm on 24 of
49 maps). Where walls or bounds reach up to 12 m past the terrain (`EDGE_STRIP`), a level strip fills what lies between;
farther than that (the coverage map, 364 m) the land starts at the area's edge as before. The far plain and scenery keep
their old heights. Only the edge
itself has every point; the land past it goes on from one about every 4 m, as before. It is one mesh with about 3 % more
triangles (all 49 maps together). Water outside lies flat under every floor, so it needs none of this and is as it was.
A coast side (Iron Coast's east and west) draws its own shore (`borderCoast.ts`), which starts on the same points in the
same way (it stood up to 2.7 m over the map's edge before; about 2 % more triangles). Test:
`packages/client/test/coastEdge.test.ts`.

What stands out there (trees, rocks, props, city blocks: `buildBelt`) stands on the ground as it is drawn (`drawnAt`: on the
triangle of its mesh under the place), its foot in it all round (`seat`): for a prop and a block its four corners (a block's
walls reach down, its roof stays as high), for a rock the places below which its outline turns in by more than 45 degrees
(`rockFoot`). Until 2026-12-24 it stood by its middle on the curve the ground's points lie on, up to 3 m off between two of
them: on slopes two rocks in three showed their round undersides, and half of Cinder Foundry's blocks had more than a metre
of daylight under a corner (7 m the worst). Same things, places and sizes, no more to draw, about 2 ms more as a map
loads. Nothing leans with the slope: a flat slab on a steep one is a ledge sticking out of it. So on a hillside (8 degrees
and more) a prop's long side goes along the hill, within 14 degrees either way (`turnOn`); lying up and down it, its upper
end would be deep in the ground. Of 5,843 props on the 26 shipped maps that have any, 1,366 are turned so; none stands more
than half its height in the ground (30 would, a tank wagon up to its frame), 20 more than a third (136). Test:
`packages/client/test/beltGround.test.ts`.

There are at most 900 of these things times the look's own thickness (`BELTS`, `density`). Round a border too long for that
(from about 240 m a side) every stretch keeps the same share of its groups of one to three. Until 2026-12-25 they were set
going round from one corner until the number ran out, and the last side stayed bare, on eight shipped maps: St. Jasper's had
8 things in the west and 456 in the south (252 to 336 a side now), Flavius Rule 1 and 143. Where the number suffices,
nothing moved, and the far scenery stands as it did on every map. Test: `beltGround.test.ts`, "past a long border".

A forest border stands on that land as it is drawn too (`BackdropVisuals.landAt`); over the map's own ground, and where
no land is drawn, it keeps to the ground at the line, and a coast side's forest to the coast's own land. Until
2026-12-25 it stood at the height of the map's edge however the land went on: up to 5 m in the air (Apex Ring,
Backwoods, Norman Shores), and on all seven maps with a forest on land 27 to 70 of 100 things were more than 2 m deep in
a hillside. The same trees in the same places; the back rows now show whole, up the hills. A dark band 9 to 15 m high
stood among the rows until then, against daylight. The trees close the view without it, and on a slope it showed between
their crowns as black patches: it is gone. Only on sand, where palms stand on bare trunks and pale land would show
between them, a low one stays under the crowns (3 to 7 m, `SHADE` in `borderVisuals.ts`; no shipped map has such a
wood). Beside a shore nothing stands in the water (27 things fewer at Norman Shores). Test:
`packages/client/test/borderForest.test.ts`.

Where all else outside is water (`ground: water`: Iron Coast's north, Shingle Point's) the land outside is one flat sheet at
sea level, and until 2026-12-27 such a forest stood over it in the air, 20 m up and more. It has land of its own there now
(`woodland` in `borderVisuals.ts`, one mesh): from the edge at its height to behind the last row, then down under the
water. The far `forest` scenery, a ring of trees all round the map, leaves out those that would stand in the sea past a
`water` side (`seaPast` in `backdrop.ts`; Norman Shores' south); the others stand where they stood. Test: the same file.

In MapMaker the land outside is drawn again when a stroke, an undo or a road has changed the edge (its heights or the
ground it carries on with), once, as the stroke ends: 7 to 22 ms; any other edit leaves it alone. The sky and the far
scenery stay. Test: `packages/client/test/backdropEdge.test.ts`.
The border (cliffs, forest, skyline, fence, shore) is drawn again too, only when the ground on or past a line that has one
changed (`edgeKey` in `borderVisuals.ts`), or the map's own water at a shore (`seaKey`), and a forest when the land outside
takes another shape (`landShape`: a stroke on another side can do that). Test: `packages/client/test/borderSculpt.test.ts`.

### The sea outside

Past a `water` or `coast` side the sea runs on to the horizon (`border_sea`, `border_coast_sea`). On Medium and High it is
made to look like the map's own water that carries on into it (`SeaSkyPlugin` in `borderCoast.ts`; `?perfoff=seasky` for
before): it reflects the backdrop's sky as that water does, in waves that lean 0.1 towards the eye, takes that water's
tint, light and finish near the eye (to 200 m, passing into the engine's own by 900 m) and its haze (150 to 500 m), and
has no light shallows where that water is deep already. On High it is also cut round that water (`seaAroundWater`): the two
lay 2 cm apart, so the map's water took the other for a shore and foamed all over. On Medium it lies where it lay: cut there,
a picture took 3 to 14 % longer along Iron Coast's line. So on Medium a line can show, in some directions, where the waves
stop (a rounding error over triangles kilometres long puts the sea on top of that water). On Low its sea is unchanged.

Known limits: it reflects the sky only, not hills or trees that stand behind it, so before a dark far shore it is a lighter
sheet (Norman Shores); and a faint straight edge can stay where the two waters meet (Iron Coast, Shingle Point, Norman
Shores). Tests: `packages/client/test/seaAroundWater.test.ts`, `borderSculpt.test.ts`. Measured, with pictures:
docs/coordination/2026-12-26-sea-meets-sea.

### Lamps' tiles: no dark band at the view's edge

Map lamps light a pixel only if the lamp mask says the lamp reaches that pixel's screen tile (Babylon's clustered
lights; game/clusteredLights.ts). Two faults left the edge of the view unlit, fixed 2026-12-14 (docs/SPLIT_SCREEN.md,
"The dark band along the bottom of a view"): the view's corner fell back to the mask's layer count when the engine
held no viewport, moving every tile 8 rows down (the bottom ninth of the screen got no lamp, in full screen and split:
`lampViewRect`); and a lamp behind and beside the camera got the wrong strip of tiles (`lampSpan`). Pictures:
docs/pictures/dark-band-*.jpg (`node tools/perf/band-shots.mjs`).

### Depth buffer

WebGL2 keeps reverse depth on, though it buys little there: the canvas's depth buffer is 24-bit fixed point and
WebGL's depth range is [-1, 1] (Babylon has no clip-control path), so precision stays about d² × 6e-7 m (1.5 mm at
50 m, 6 mm at 100 m, 24 mm at 200 m) either way. A float depth target plus EXT_clip_control would make it
sub-millimetre at any range but needs a full-screen copy every frame and patching Babylon; with no coplanar faces
left it isn't needed. WebGPU (opt-in, `?renderer=webgpu`) now runs without a stencil buffer (nothing uses one), so
Babylon gives it a 32-bit float depth buffer, and with reverse depth on WebGPU's [0, 1] range that is the precise
setup at no cost. Not measurable in the container (SwiftShader's depth is float either way); not judged on a GPU.

## Day cycle (the time of day moves during a match)

Owner, 2026-11-29 ("play a long match at St. Jasper's and it go through entire day cycle in 24 mins"; picks 1a 2a 3a).
`shared/src/map/dayCycle.ts` (the clock, pure) and `client/src/game/dayCycleView.ts` (the view).

- **The setting.** `MapDocument.dayCycle`: minutes a whole day (12, 24, 48, 96 offered; 2-240 kept), MapMaker's Map
  properties beside Time of day (`#ed-daycycle`, one undo step). **Every map cycles by default** (owner, 2026-12-01:
  "Maps can cycle by default to start... set any time/weather, etc or let it cycle over 24 min"): absent is 24 min,
  the chip "24 min (default)" on; "Off (fixed time)" is stored as `dayCycle: 0`, so a maker who wants the time frozen
  keeps it whatever the default; weather is set as before. The map's Time of day is where the cycle starts. No format
  bump: an older build drops the key and plays the time fixed (a build from the first day cycle, never released, would
  refuse `0`). The host's
  `MatchRules.dayCycle` (0 off, a length; absent the map's) from Match setup's Day cycle row and the Host tab (it plays
  from the next match). `matchDayCycle(rules, map, sky, pinDefault)`; none under a starfield. A restart or the next
  round on the same map brings no new welcome: the session reads the new rules and the view changes its cycle in place
  (`GameView.changeDayCycle`: another length goes on, Off holds the start time, a cycle over a map loaded without one
  makes the sky's two boxes then and moves the sun, moon, sky, light and haze, while lit windows and outdoor lamps keep
  their loaded look until the next map). The clock stays the match's tick, so everyone sees the same time.
- **Pinned for tests.** Browser tests (`?test=1`), perf runs, screenshot tools and anything else automated
  (`navigator.webdriver`) pin the default: a map with no `dayCycle` keeps its time fixed there, so pictures, baselines
  and timings don't drift. A length the map names (MapMaker, `editorenv`, the flicker check's `dusk`) or the host names
  (`&daycycle=N`, the Host tab, `PERF_QUERY=daycycle=24` for perf96) still cycles.
- **The clock.** It starts at the map's time of day, or the hour its sky looks like (a day sky noon, sunrise 06:30,
  sunset 17:45, dusk 19:00, night midnight), and runs on the match's tick (the snapshots' `tick`): every player works
  out the same time from what they already get, with no extra traffic. A new map is a new match: the clock starts again.
- **The light moves every frame; the shadows follow each second** (owner, 2026-12-02: the 5 s steps "stutter in chunks
  when moving, doesn't look natural"; picks (a)). On Medium and High the sun or moon, the light's direction, strength
  and colours, the sky's picture blend (two kept sky boxes, their pictures loaded once and re-pointed:
  `BackdropVisuals.cycling`), the haze, the mist (`SkyEffects.retime`) and the weather's share of the haze
  (`WeatherVisuals.relight`) are the clock's every frame, so shading turns smoothly. The static shadow cache keeps its
  own light: held between shadow steps (`Atmosphere.holdShadowLight`, the sun's `getShadowDirection`), taken from the
  light every `DAY_SHADOW_STEP_SECONDS` (1 s: a quarter of a degree of sun at 24 min, so shadows and shading never
  visibly disagree, and nothing swims: the cached static depth and the moving casters drawn over it always use the
  light the map is read with). A step's redraw is spread: High redraws its cascades one a frame, nearest first
  (`shadowCache.ts spreadRedraws`; a cascade that redraws anyway takes the new light with it; a turn over 3°, a clock
  that jumped, redraws all at once), Medium draws its box once along the new light, the box on the light's own texel
  grid (`snapAcrossLight`) so its edges don't crawl as it follows you. Moving things cast live shadows as before. A clock
  that jumps more than 2 s (a tab that slept, a test's offset) glides there over 1.5 s. **Low** (no shadows) keeps the
  5 s steps (`DAY_CYCLE_STEP_SECONDS`), each step's look glided to over 1.5 s (at most about 5 % of the light at 24 min).
- **Dusk and dawn.** What was built once at load switches when the sky turns to dusk (18:22) and back at dawn (06:00),
  as a fixed time chose them (`lightsOnAt`): the backdrop city's and the border skyline's lit windows (built by day,
  their night windows an emissive layer eased in) and outdoor lamps (map lights with no roof or floor over them,
  `underCover`; indoor ones stay on), eased over 6 s. The ambience bed turns to the night's crickets after 20:30 and back
  before 05:30 (`cricketsAt`, as map/ambience.ts reads a fixed time): the session makes the hour's bed, the old one
  fading out as the new fades in.
- **Lamps' glass** (CAMPUS-LAMPS, 2026-12-27; `content/lampPanes.ts`). The glass of our own street lamps (`kit.lamp.post`,
  `post_double`, `lantern_post`), of the banner lamp (`kit.lamp.post_banner`) and of the globe on the gate pier
  (`kit.wall.pier_lamp`) shines from dusk to dawn by the same switch, eased over the same 6 s and steady between;
  by day it is plain pale glass. Where the time stands still it is lit under a night, dusk or space sky, as the
  backdrop's windows are, in MapMaker too. It is a glow of the material alone: it lights nothing round it (that is the
  light entity a map maker stands in the lantern), it adds no lamp, and it stays on a phone on Low, where the map's lamps
  are dropped. How a piece gets such glass: docs/CONTENT_PIPELINE.md, "Glass that shines at night". It comes on with the
  outdoor lamps, so it is no new kind of bright moment (the flicker check's `dusk`). Unit test: client/test/lampPanes.test.ts.
- **Night sight.** A character that sees in the dark (`seesInDark` in its manifest, the Character Manager's "Sees in the
  dark": By its type, Yes, No; by type robots, aliens and cats; Vex Scrapjaw is set Yes) sees the night lifted as it
  comes: the world grade's exposure up to x1.8 (x2.1 with Reduce flashing off) and a cool green-blue cast, following the
  dark (`darkAt`, 0 by day to 1 by night over two game hours) and eased in and out over 3 s (1.5 s off). Only your own
  view; bots see the same by night as by day for now (QUEUE: the bots' sight in the dark is its own step).
- **Night sight you notice** (owner, 2026-12-04; `game/nightSightCue.ts`). When night sight switches on with the dark
  (its level past 0.15; off again under 0.05, so it never chatters) and off at dawn, an "eyes adjusting" cue: a soft
  green-blue edge (`NIGHT_CUE_LOOKS`: at most 0.42 alpha at the corners, from half way out; 0.3 and further out with
  Reduce flashing on) that breathes in over 1 s, holds 0.35 s and fades over 1.4 s (1.6 / 2.2 s with Reduce flashing
  on; smoothstep all the way, so never a step; dawn's at 0.6 strength), with a quiet eye sound by the character's type
  from the synthesiser: `ui.sight.robot` (a servo whirring up, `servo`), `ui.sight.cat` (a purr ending in a chirp,
  `purr`), `ui.sight.alien` (two close tones gliding up, `eyehum`); not captioned (your own). Joining at night or
  respawning as another character switches quietly. While it's on, a small eye by the health readout (`#night-sight`)
  fills from below with its strength; steady, no blinking. Only your own view. The flicker check's `dusk` moment plays
  the cue (hud.ts `nightCueOverlay` drawn over its frames).
- **Cost.** The light's CPU each frame is in `dayCycle.stats.frameMs` (the look, the light, the haze, the weather),
  a shadow step's frame in `stepMs`, the steps in `steps` and `shadowRedraws`, High's spread redraws in
  `atmosphere.cache.stats.turns`. Measured on St. Jasper's (2026-12-02, SwiftShader at 480x270, the shadow pass timed
  between `gl.finish()` calls): the light 0.14 ms a frame on Medium, 0.41 on High. Medium's shadow pass 0.9 ms cached,
  1.6 ms on a step's frame (45 shadow draws, against 5); High's 0.9 ms cached (21 draws), 3.1 ms on a frame that redraws
  one cascade (57 draws), against 5.8 ms (212 draws) for all three at once as the 5 s steps did. The flicker check's
  `dusk` moment (flashing11) glides four hours of sunset in 1.5 s.

## Moving clouds and cloud shadows (Look pass 1; map format v64)

A cloud layer drifts with the wind over the photo skies, and the same noise darkens the ground, walls and props as
soft shadows sliding by (`shared/map/clouds.ts`: the noise, drift, cover and shade, tested headless in
`packages/shared/test/clouds.test.ts`; client `game/cloudLayer.ts`, `game/cloudShadows.ts`, started by
`weatherVisuals.ts` with the weather, in play and in MapMaker's view).

- **How much**: the map's `weather.clouds`, 0 (clear) to 1 (overcast), MapMaker → Map properties → Time of day and
  weather → **Clouds** (`ed-weather-clouds`; "By the weather" clears it). A map without it follows its weather
  (`cloudAmount`): a few clouds (0.3) on a clear day, more with fog, 0.65-1 in rain or snow. A host's weather choice
  (Match setup, the Host tab) brings its own clouds that way. The amount is the share of the sky covered:
  `cloudThreshold` is the noise's quantile.
- **The layer**: one 256² tiling noise picture (four octaves of value noise from a fixed seed: the same sky on every
  machine), read twice (a broad sample and a finer one drifting 1.4 times as fast, 25° off the wind, so shapes change
  as they go), on a disc 250 m over the camera standing in for a layer at 1,000 m (it slides past slowly as you move),
  faded out towards the horizon, so the photo sky's horizon shows under it. Lit from the sun and sky lights as they are
  each frame: white-grey by day, warm at dusk, dark at night (the day cycle carries it). One draw on every setting.
- **The shadows** (Medium and High; Low skips them): a 256² shade picture of one repeat of the layer, as the sun sees
  it, redrawn on the GPU from the noise (every frame on High, every other on Medium). Every lit Standard and PBR
  material takes a small plugin that multiplies the sun's light by that picture (its red) at its own point slid along
  the sun to the ground (so a wall and the ground at its foot agree, and long shadows lean with a low sun), and the
  sky's (hemispheric) light by its green; lamps and reflections stay. A full cloud takes 95 % of the sun's light and
  35 % of the sky's (owner, 2026-12-07: "make cloud shadows darker"; it was 80 % of the sun's and none of the sky's,
  which left the shade faint): a clear sun-and-shade pattern, the sunlit ground as before, the shade keeping 65 % of
  the sky's light so it never goes near black (overcast: an even, softer light, near what a shadow gets).
  Materials need no per-frame values, so frozen materials keep working. The picture is read without sharpening
  (`anisotropicFilteringLevel` 1): the materials look it up at `fract(…)`, and where it repeats (x = 0 and z = 0, then
  every 700 m) sharpened reading averaged the whole sky into a dark dotted line across every floor
  (`packages/client/test/cloudShadeSeam.test.ts`).
- **Speed and size**: 1 m/s still, up to 5 m/s in a gale (`cloudSpeed`); one repeat of the noise is 700 m (clouds and gaps of some 20-175 m, so a 200 m map sees both); a shadow's edge is tens of metres wide.
- **The sun moving** (fix of 2026-12-10; owner, on a Mac: "the sun shining through clouds is causing it to look like it
  flickers", worst on St. Jasper's walls, "still kinda showing when moon was out"): the shade picture is the layer as
  the sun sees it, offset by the sun's slant times the layer's 1,000 m. Under the day cycle (a day in 24 minutes: the
  sun and moon 60 times as fast as the real ones) following that exactly slid the shadows over everything at 2 m/s at
  noon, 30-60 m/s morning and evening and over 200 m/s as the sun or moon neared the horizon (and with the moon at
  moonrise): every point flicking between sun and shade several times a second, on every machine (the flicker
  check's moments ran at a fixed time of day). Now the offset follows the sun at most 1 m/s over the ground (0.5 with
  Reduce flashing; `CLOUD_SUN_SLIDE`, `followSunOffset`, the short way round the repeat); which cloud shades which
  patch is the clouds' own business, and a wall and the ground at its foot still agree. The materials' own slide
  along the light (a point h metres up reads the picture h × slant away) is clamped at the sun's height 0.3 (17°;
  0.12 before), so a 40 m wall or hilltop slides at most some 2 m/s as the sun moves (10 before). And the shadows
  fade with the light they shade (`cloudShadowFade`, 25 % at least): full on a clear day, a quarter under the moon
  (sun light 0.48 against the day's 1.2) and with the sun under some 6°, partly in mist and dusk. `?perfoff=cloudslide`
  draws them as before, for measuring. Measured 2026-12-10 (SwiftShader 480x270, High, the page's clock stepped at
  30 fps with the day moving as a 24-minute day; `tools/perf/cloud-flicker-probe.mjs`, the flicker check's `cloudsun`):
  St. Jasper's at 17:24 from the grounds towards the hall, the walls 60-150 m off, without uniform buffers: before,
  5.9 % of the walls' pixels changed by 0.02 or more between frames 4 apart (mean change 0.0022); with the cloud
  shadows taken out 0.2 % (0.0002); with the height fog or the light shafts taken out still 4.9 % and 5.0 % (they
  were not it); with uniform buffers the same 5.0 % (not a Mac-only fault: a Mac is where the owner plays). After:
  0.2 % (0.0003), with and without uniform buffers. The check's white tiles at 17:00: 5.0-5.4 % of the picture
  changing between two frames before, 0.1-0.3 % after, the shade picture's slide at most 1 m/s (0.5) against
  thousands of m/s as the clock jumped. Pictures: `docs/pictures/cloud-flicker-stjaspers-mac.jpg`,
  `cloud-flicker-tiles-mac.jpg` (every 4th frame, before above after). WCAG's flash count passed before as well (the
  changes are a few hundredths of luminance on darkish ground: shimmer, not flashes), so the moment checks the slide
  itself.
- **Reduce flashing**: clouds can't strobe sunlight. A point's light changes by at most about a fifth of the sun's a
  second in a gale (measured in the tests), a tenth with the setting on (edges nearly twice as wide, shadows lighter: 80 % of the sun's light and 25 % of the sky's). Its moment in the
  flicker check: `clouds` (flow `flashing4`, by day, the clock four times as fast) and `cloudsun` (the same with the
  sun low at 17:00 and the day cycle running: the picture must slide no faster than the cap), both played again
  without uniform buffers in flow `flashing6` (a Mac Chrome user agent: Babylon turns them off for Chrome on macOS, so
  the shadows read the sun from a plain uniform there; CI's Linux Chromium keeps them).
- **Tests and pictures**: in test mode (`?test=1`) the clouds stand still so screenshots compare; `View.weather.clouds`
  has `stats`, `clock` (seconds to show, for pictures) and `fastForward`; `?perfoff=clouds` draws none (measuring against). Pictures: `docs/pictures/look-clouds-*.jpg`, drawn by `tools/content/look-clouds-pictures.mjs` (canyon: above, top-down, the building from the ground and from inside its doorway, day and dusk, High/Medium/Low; 0 s against 30-40 s shows the shadows moving).
- **WebGPU**: the shadow plugin carries both GLSL and WGSL. Run once on WebGPU (`?renderer=webgpu`, SwiftShader's Vulkan,
  as the `webgpu` flow launches it; 2026-12-06) on canyon, High and Medium, half cloud in a gale: the layer draws, 42
  materials take the shadows, no WebGPU or shader errors.
- **Setting the weather again** (MapMaker redraws the sky, the Structure Designer opens and closes) keeps shadows that
  stay on as they are: the same shade picture, the plugin's define unchanged, so no lit material rebuilds its shader.
  Turning them off and on there cost the designer's opening about 300 ms on St. Jasper's (`pnpm perf:mapmaker`: 435 ms
  with the churn, 169 ms without, 132 ms with `?perfoff=clouds`).

## Your shadow in first person (game/shadowSelf.ts)

Full body first person draws your own character from its eyes, and a ball drawn into the shadow map only casts the
head's shadow (game/firstPersonBody.ts). The other first-person views hide your body: Arms only, a shield worn on the
arm, a character whose hat or cape would fill the view (its look's `whole.body: false`), seated in a vehicle (cockpit
and seat views), and the third-person camera squeezed against a wall. Until 2026-12-05 the hidden body was taken out of
the scene (`root.setEnabled(false)`) and cast no shadow at all (owner, 2026-12-04: "yes" to always having one).

Now, wherever the world has shadows (Medium and High), the hidden body stays in the scene, placed where prediction has
you and animated as anyone's is (walking, crouching, jumping, sitting in its seat, the gun or blade in its hands and the
shield on its arm: `GameView.showShadowSelf`), with every mesh under it on layer mask 0 (`shadowOnly`). No camera draws
a mesh on mask 0 (the scene and every render target without a list of its own test the mask: the fog's depth, the
pre-pass), while the shadow map draws its own list of casters without testing it, so the body casts its shadow and is
seen nowhere. A gun or shield that comes into its hands later is masked the frame it appears (`shadowOnly` runs every
frame). Full body, third person and Low (no shadows: the body leaves the scene and its animation sleeps, as before) put
every mesh back on its own mask (`shadowOnlyEnd`). Full body keeps its look and its head ball.

Cost (2026-12-05, Medium, canyon, Arms only, SwiftShader on the shared box, three matches each, `?perfoff=selfshadow`
for without): two more shadow-map draws (27 to 29: the body and its gun), the scene's render on the CPU 17.4 ms without
and 17.8 ms with (within its ±2 ms from run to run), the avatars' update unchanged (0.4 to 0.5 ms a frame, median).

Tests: `packages/client/test/shadowSelf.test.ts` (the camera draws none of it, the shadow map all of it; a gun added
later; the masks given back), e2e `firstperson` (Low: out of the scene; Medium: Arms only casts, every mesh shadow-only;
Full body: none). Pictures: the shadow on the ground with Arms only, a shield worn (Decimus Stonejaw's crest and the
round shield) and at the wheel of the Troop Buggy, before and after, from your eyes and from above.

## Sky reflections (metal and glossy surfaces reflect the sky; game/skyEnvironment.ts)

Look pass 1, item 1 (owner, 2026-12-03: "queue the metal reflections too"; docs/TECH_ROADMAP.md, Lighting 1). Before,
`scene.environmentTexture` was never set: metal and glossy PBR surfaces (guns, vehicles, containers, drums, car paint,
props) reflected nothing, and the guns' metal parts a painted gradient in the light's colours (`weaponFinish.ts`).

- **The cube.** The sky as its boxes draw it (backdrop.ts `skyBoxes`: the map's picture, or at a time of day the two
  pictures the day cycle blends, at the sky's own brightness, greyed by smoke as the sky is) is drawn into a small cube
  (a Babylon reflection probe, the probe's own two boxes and a ground square never seen by the game's cameras), with the
  ground's bounced light (the sky light's ground colour) below the horizon. Its mip levels are the pre-filter: a rough
  surface reads a smaller, blurrier level. It is the scene's environment texture, so every PBR material reflects it;
  glass and water keep the full-size sky picture (`reflections.ts`). Reflections only: its diffuse part (spherical
  harmonics) is zero, so the sky light lights the world exactly as before and nothing is read back from the GPU.
- **When it is drawn.** Once at the start, then only when the sky changes, checked four times a second: a new picture,
  the day cycle's blend in steps of 1/48 (the dusk moves it about 48 times over its two game hours), the sky dimmed, the
  light changing. A draw is 6 faces of three meshes.
- **Strength** (`SKY_ENVIRONMENT`): 1.6 in the open (the sky pictures are plain photos; a real sky is several times
  brighter than the ground it lights, and at 1 a steel gun read duller than its old gradient), 1.4 with Reduce flashing
  on. **Indoors calmed**: under a roof (the indoor fill's ray up from the camera, `indoorFill.ts`) it eases to 0.35 of
  that, at 0.9 a second each way, so a room doesn't glow with sky and metal doesn't go black.
- **Per graphics setting:** Low none (the guns keep their gradient); Medium a 32 px cube, High 64 px; under a device
  texture cap (iPads, iPhones, small-memory browsers: docs/LOADING.md, "Small-memory devices") 32 px. A 64 px cube with
  its mips is about 130 kB. The same code on WebGL2 and WebGPU (Babylon's probe keeps a scene buffer per face on WebGPU).
  `?perfoff=skyenv` turns it off (before/after measures, game/perfSwitches.ts).
- **No flicker.** Nothing in it blinks: the cube changes in small steps, the strength eases (from nothing when the cube
  is first drawn, and in and out of rooms), and the sun's spot in the picture is a few blurred texels, under the bloom.
  The flicker check's `tunnel` (sprinting out of a lit tunnel into daylight and back, Medium, with the gun in view) and
  `dusk` (four hours of sunset in 1.5 s) moments play it; no new moment.
- **What shows most:** the guns in your hands (a cold blue-grey sheen from the sky on the receiver by day, the night
  sky's at night, calmer under a roof), corrugated containers, steel drums. Rough paint (the buggies, the armoured truck,
  the parked cars) and the level's own tiles (not PBR) change little. Pictures, before (top) and after (bottom):
  `docs/pictures/look-reflections-*.jpg` (day, sunset and night guns, the gun indoors: before, after in the open, after
  under a roof; containers, drums, the armoured truck, a jeep and parked cars at night).
- **Cost:** docs/perf/2026-12-04-sky-reflections.md: 18 small draws on a frame that redraws the cube (the first, then
  only when the sky changes), none otherwise; one more cube sample per PBR pixel.

## Heat haze (over fires, fresh blasts and vehicle exhausts; game/heatHaze.ts)

Look pass 1, item 6 (docs/TECH_ROADMAP.md, FX 2). The air over a fire, a blast that just went off and a driven
vehicle's exhaust ripples: what is behind it bends a few pixels, the ripples rising.

- **One screen pass, only while heat is in view.** The frame already drawn is read once more with each pixel moved a
  little inside small columns standing over the heat (`heatHaze` fragment shader): up to 8 columns at once, the heaviest
  (strength times size on the screen), each its foot and top on the screen, half its width, how far it bends and how
  many ripples it has. No second draw of the scene, no depth read. With no heat in view the pass is taken off the camera
  (0.6 s after the last column goes) and the frame goes straight to the screen as before. The pass is made (its shader
  compiling) on the match's first frame and attached only once it is ready: a pass attached before it can draw would
  leave the screen blank for a frame. Alone on the camera (Medium,
  which has no other pass) it draws with the canvas's 4x multisampling, so edges stay smooth while it shows.
- **Where the heat comes from** (all things the game already draws; the fire and blast modules unchanged): burning
  patches (`PatchFires`' start / set / end / clear, read from heatHaze.ts; a column 0.4-4 m wide, 1.5-6 m tall by the
  patch, easing in over 1.5 s as it catches and out over 3 s); the lasting fire and flame effects asked for
  (`LastingFx.forEachWanted`: fire props' flames (torches, braziers, campfires; candles none), burning and smouldering
  wrecks, flares, flame traps, a burning player); blasts as they go off (`View.blastFx`: hot at once, held 0.5 s, cooling
  away by 2.6 s, the column rising 0.8 m a second); driven vehicles' exhausts (`View.updateMounts`: low at the back,
  a strength of 1 idling up to 1.4 at 9 m/s (a small column); parked vehicles none).
- **Size on the screen.** A column bends 0.018 of its height in pixels, at least 1 px, times its strength, never over 3.2 px; its ripples are 2.2 a
  metre but never finer than 16 px each, so far heat doesn't shimmer as grain. Past 60 m none (faded from 48 m). Within
  its hot air (the camera inside the column) none, full a few metres off: the whole view would swim.
- **Behind walls none.** A ray from the camera to each column's middle (the effects physics, every 160 ms, staggered),
  its verdict eased over 0.25 s, so a fire round a corner doesn't ripple the wall in front of it.
- **Per graphics setting:** Low none (nothing gathered, no pass). Medium and High the same pass. The same code on WebGL2
  and WebGPU (a GLSL post-process Babylon translates). `?perfoff=heathaze` turns it off (before/after measures).
- **Reduce flashing.** A distortion only: no pixel is made brighter than something already on the screen. Off, a pixel
  in a column swings at about 3 beats a second at most (`rippleBeats`); on, 0.28 of that speed (under one beat a second)
  and 0.6 of the bend (at most 1.9 px). The flicker check's `blast`, `cookoff`, `barrels`, `oilfire`, `status` and
  `inside` moments play it (the check's page is Medium); a bend of two pixels is no new bright moment, so no new one.
- **Limits.** Not depth-tested: something in front of a column (your gun in first person, a player crossing in front of
  a fire) bends with it where they overlap. An airplane's jet exhaust rises like a car's. Not seen on a real GPU here
  (SwiftShader only).
- **Pictures:** `docs/pictures/look-heat-haze-*.jpg`, made by `tools/perf/heat-haze-pictures.mjs` in a room made in
  MapMaker (a striped wall 9 m off, so a bend shows as wavy stripe edges): a 1.2 m burning patch, a blast 0.4 s on and a
  buggy's idling exhaust. Each row is one frame drawn twice: first and third pictures the haze held off (before), second
  and fourth on (after), the last two zoomed on the column (the yellow box). `-medium-day` (Reduce flashing on and off),
  `-medium-night-inside` (night outside, night and day under a roof), `-high` (day, Reduce flashing on and off; night
  under a roof), `-low` (no haze: both pictures the same). What shows: the fire's and the blast's columns bend the
  stripes plainly; the exhaust's small column bends the stripe edges just behind the buggy by a pixel or two.
- **Cost:** docs/perf/2026-12-06-heat-haze.md.

## Splats (oil, goo, blood and scorch wrapped over what they land on; game/splatDecals.ts)

Owner, 2026-12-05 (picture: an oil slick and a purple splat on a road at St. Jasper's, only their edges showing on the
grass beside it): "ground splats become wrapped splats, with a better look". Before, a splat was a flat disc (blood's
thin instances in bloodVisuals.ts, the hazards' discs in arsenalVisuals.ts) laid at the physics ground's height: roads
and paths are drawn a few centimetres over the terrain (their ribbons, `pathDrawLevels`), so a splat on a road lay under
it, and on a slope or over a kerb a disc floated or cut in.

- **One API** (`Splats.land(look, at, normal, size, options)`; `release(id)` for a hazard's patch): blood (a hit's
  splat on what is behind, the drops' specks, a kill's pool; a robot's oil blood takes oil's look), oil and goo patches,
  and a burn's scorch under its glow. The discs are gone.
- **Wrapped.** Each is a mesh decal (Babylon's `CreateDecal`) clipped from the drawn triangles near it: terrain, road
  and path ribbons (their visible top), floors, kerbs, props and trees (thin instances and instances, each placed), not
  characters, effects, glass and water, shadow-only copies, the backdrop, the gun in your hands, or things that break or
  fade away (`receives`, splatPlace.ts), or **what moves or is carried** (fix batch 2026-12-08: a splat stays where it
  landed, so one on a held gun, the first-person head's shadow ball or a spinning pickup hung in the air once it moved
  on): a node marked `keepSplatsOff` (`NO_SPLAT` in its metadata: every player's body root, the first-person view and
  arms, pickups and drops, rounds in flight, vehicles and turrets, ammo boxes, zipline trolleys, creatures) keeps splats off all under it, as do the
  pickups' thin-instance batch and any mesh drawn into no colour (a shadow-only stand-in). A decal takes only triangles facing within ~73° of its surface, so a pool
  doesn't smear down a wall it touches; a splash beside a wall leaves a **second decal on the wall**: rays out level from
  just above the pool (the splash's own way first) find the nearest wall within reach, and a drip (the stretched
  variant, its runs going down to the floor) goes there (`wallSplash`, at most 1 m across). A shot's splat on a wall is
  a drip too. On a road, the decal lies on the ribbon and on the ground under it; the ribbon's is what shows. Its depth
  offset is one step past its receiver's own (`BIAS`), so it draws over a road as a road draws over the ground.
- **Built once.** On landing: the triangles near it are gathered (a big mesh, a terrain or a merged level, keeps a grid
  of its triangles by 4 m cell in its own space, made once, ahead in idle moments after loading), and the decal is
  clipped from those few hundred triangles, not the whole mesh. Of a merged batch near it only the copies under the
  splat are placed (`copiesNear`), and of their triangles only those that face its way. While the match loads one scorch
  is laid on the ground under you and taken away (`rehearse`), so the first blast of a fight finds all of this ready.
  After that a splat changes only its material's numbers (and its texture coordinates while it spreads in). Cost:
  docs/perf/2026-12-05-wrapped-splats.md.
- **Cap.** 48 lying at once (content/vfx.json `map.splats.cap`); past that the oldest fades out (a hazard's patch last).
  A spray's small specks are skipped when a frame already built three, or one of its kind lies right there.
- **The look** (shared data, content/vfx.json `map.splats`; shapes drawn in code, splatShapes.ts): four irregular
  variants per form (a main blob whose edge wobbles by a few seeded harmonics, droplets thrown round it; on walls the
  blob high with runs and beads below), each turned at random and a little bigger or smaller; it **spreads in over
  0.25 s** from the hit. A **thicker, darker rim** (the colour darkens in a band in from the edge) and a **normal map**
  from the thickness (the rim's slope catches the light). **Oil** near-black and glossy with a faint thin-film rainbow
  wandering over its middle, showing the sky (the map's sky picture, `skyReflection`, more at a grazing look). **Goo**
  wet and a little see-through in its pink (a 0.2 glow, under the old disc's 0.35). **Blood** in the bleeder's colour,
  wet at first, then **darker and matte as it dries**. **Scorch** matte. They **receive shadows** (cast none). Over their
  life (8 s; a hazard's patch while it lasts) they lose their **gloss first** (the last 5 s), **then their colour**
  (2 s); a patch whose hazard ends does the same, quicker.
- **Reduce flashing.** Nothing bright or flickering: no emissive above the old discs', the spread is a quick grow (no
  flash), the highlight is a modest one (a flat wet patch's normals all alike would otherwise catch the sun all at once,
  as a white sheet), and the fades are slow. No new kind of bright moment, so no new flicker-check moment.
- **Pictures**, before (the discs) and after, close and from 10 m: oil, goo and blood on a grass slope and a paved floor
  (St. Jasper's), on a road beside a kerb and against a wall corner (Crossroads). Unit tests: client/test/splats.test.ts
  (surface picking, the wall's second decal, the cap, the life, the shapes and the shared data) and splatsSearch.test.ts
  (what a mark looks at, and that it costs nothing for what isn't under it).

## Burning patches (lit oil, a molotov's fire; game/patchFire.ts, game/fireSpread.ts)

Owner, 2026-12-05, after the wrapped splats: "oil drops look good, but the fire/ignite part doesnt, can we update that to
look better too?" Before, a burning patch was an orange disc glowing over the ground, a ring of plain cones, and three or
four of Binbun's fire effects round its middle (`fire.zone`), whatever the patch's shape; oil catching fire was dropped
and a new scorch laid under the disc.

- **The glow on the ground follows the patch.** The fire burns over the patch's own wrapped decal: lit oil keeps its
  slick (no new splat), a molotov's or a flare's fire burns over the scorch laid under it. The glow is an additive
  copy of the decal's pieces (`Splats.burn`; the same triangles, the shape's own alpha), its texture an ember pattern
  drawn for the shape (`emberHeat`: glowing cracks in a dark crust, hot where the patch is thick, none outside it), two
  patterns blended slowly so it wanders. Under it the patch **chars**: darker, its gloss and sky reflection gone over
  `glow.char` s. When the fire goes out the patch becomes a **scorch** of its own shape (`Splats.toScorch`: the scorch
  look of map.splats, lying its life, then fading).
- **Flames stand where the patch is.** Flame sites are picked in the patch's shape (`shapeSites`: a texel by its
  thickness, more in the thick middle, none on bare ground) and put on the decal's own triangles by their texture
  coordinates (`surfacePoint`: the road's top over the ground under it, a slope's height). **The flames are licking
  tongues in Fire VFX's noise** (owner, 2026-12-06: the first tongue cards "look like a simple candle flame"; 2026-12-07:
  the pack's own round noise cards read as "round soft blobs or bubbles, not flames"). Each of up to 30 slots a fire puts
  out stands a tongue on a lit site (thick sites more often): an upright card on its foot, turned to the camera (leaning
  back a little when looked down on, never edge-on from above), wide at the foot and narrowing to a point, swaying more
  the higher it is. Fire VFX `fire_05`'s flame noise (its texture and texture scale, `map.fire.look`) climbs up through
  it in two scales, eating its edge into licks and splitting its tip, so its shape changes all the time without popping;
  its colour runs with how deep inside the flame a point is: a yellow core low down, a saturated orange body, deep red
  higher up and the pack's smoke colour at the thin tips. A tongue grows, licks and dies down over its 0.6-1 s life and
  lifts off its foot at the end; then another. **A low glowing bed** sits at the flames' feet over up to four of the
  thickest spots (`map.fire.bed`; owner, 2026-12-10: the four wide hot tongues that stood there before, ~1 m across and
  0.8 m tall licking at the flames' speed, read as "the pulsating and glowing mound... moving really fast"; "if anything
  it should be really small/subtle low to the ground surface and have opacity so the other texture shows"): a soft band
  about 45 cm wide and 11 cm tall on an ordinary patch, at most 30 % opaque so the oil or scorch shows through, its
  ragged top edge still (the pack's noise drifting a few hundredths a second), swelling by 5 % at the calm swell's pace
  (under 0.6 Hz) whether Reduce flashing is on or off (`bedCard`). Seen from above it is a thin line at the flames' feet. Slots start out of step and a slot past a fire's distance share finishes its flame and rests,
  so a fire thins out with distance and never pops. A **dark smoke column** rises off the flames'
  tops, puffs growing and thinning as they drift with the wind (warm low down over the fire, its own dark grey above);
  **embers** rise and wobble.
- **It catches** from where the flame or blast reached it (`ignitionPoint`: the latest blast or shot's end near it, else
  a burning neighbour, brought inside the patch; else its middle) and runs across in `spread` (0.42) s: each site lights
  after a delay by its distance (`ignitionDelays`), the glow's front the same. **It dies down unevenly** over its last
  `die` (1.4) s: each spot goes out at its own moment, thin edges first, with noise (`outAt`, `dyingLevel`).
- **A warm light.** A pool of point lights (Low none, Medium 1, High 2) goes to the nearest burning patches, eased up over
  half a second, its intensity swelling slowly (`swell`: sines under 2.1 Hz, ±12 %). They live in the map's clustered
  light container with its lamps (made at the first fire and kept, the lamps' tile mask sized with room for them): a
  scene light added would rebuild every lit material's shader at the first fire (a stall of several frames) and the
  frozen static materials would never see it. A map with no lamps (so no container), phones on Low and old GPUs get no
  fire light; the glow and the warm-lit smoke carry it.
- **Reduce flashing.** No full-screen brightening: cards fade out within 2.2 m of the camera (never a sheet of fire across
  the view), the flames are 0.75 as bright and move at 0.6 of their speed, the glow is capped (0.9 of 1.3) and eased in
  over the spread, the light swells under 0.53 Hz by ±4 %, half the embers. Its moment in the flicker check: `oilfire`.
- **Cost.** All fires' cards in four draws (cores, flames, smoke, embers: thin instances, one buffer each), one glow draw per
  decal piece; flames on the nearest few fires only (`cap`: Low 2, Medium 4, High 6; the rest glow), thinning from 15 m
  to 0.35 of them at 50 m, none past 70 m, embers within 25 m. A fire leaving the drawn few (or coming in) fades over
  half a second, and one drawn keeps its place until another is a fifth nearer (`firesDrawn`'s hold), so the cap never
  makes fires blink as the camera moves. docs/perf/2026-12-05-burning-patches.md, docs/perf/2026-12-06-fire-smoke.md.
- **The look is shared data** (content/vfx.json `map.fire`): spread, dying, sites, glow, flames, smoke, embers, light,
  cap and distances. Unit tests: client/test/patchFire.test.ts (sites in the shape, flames on the decal, the spread from
  where it caught, the uneven dying, the glow following the shape and the front, the slow swell, the cap and distances).

## Fire VFX and smooth smoke (owner, 2026-12-06)

The owner played CTF on St. Jasper's: "smoke effects stutter and don't look smooth" and "the fire looks like a simple
candle flame". Binbun's Fire VFX (Vol. 1, bought by the owner; content/vfx.json pack `binbun-fire-vfx`, file `fire_vfx`)
came in for the fire, and the stutter had three causes, each fixed (measured in docs/perf/2026-12-06-fire-smoke.md):

- **Smoke puffs changed shape every time one was born or died.** The burning patches' and blasts' smoke cards took their
  noise offset from their place in the frame's list (`i * 0.37`), so whenever a puff came or went every puff after it
  in the list was redrawn with another puff's shape: 20-32 puffs re-shaped a second in a fire's or a blast's column,
  read as the smoke stuttering. Each puff now keeps its own seed for its life.
- **Lasting smoke and fire traded places and started again from nothing.** The lasting effects (a wreck's smoke column,
  a burning vehicle's fire) are handed out nearest first up to the graphics quality's cap; two about as far off, or one
  at the edge of the view, traded the last place back and forth as the camera moved, the one stopping (its column gone in
  a quarter second) and the other starting from the ground up. A drawn effect now keeps its place until another is a
  fifth nearer, counts as in view for 1.5 s after it leaves it, and one coming back starts prefilled, already burning
  and smoking (lastingFx.ts `HOLD`, `VIEW_HOLD`). The burning patches' cap holds the same way and fades instead of popping.
- **A dark oval rose over a burning vehicle's smoke** (owner, 2026-12-07). Not a card, a sort or the sky: on the frame a
  vehicle caught fire its smoke column had been asked for but not yet handed a place (that happens in the next
  `LastingFx.update`), so the vehicle drew its plain look once, one black smoke puff (a half-opaque sphere, 2.6 s, rising
  2.4 m/s and growing), whose hard rim read as a dark disc in the sky above the column. A newly asked-for effect now
  counts as `pending` until that update, and the vehicle's fire and smoke wait it out; one that finds no place still
  shows its plain look from the next frame.
- **The smoke grenade's cloud grew and thinned in steps.** Its radius came from the match 30 times a second, its seconds
  left in tenths, and were set straight onto the cloud. It is now eased every frame toward the match's radius and its
  seconds counted down by the frame (`smoothSmoke`, arsenalVisuals.ts).

Everything that moves smoke already moved by the frame's own time, at any frame rate (no sim-rate steps). The pack's
fires play through the Godot effect player (godotVfx.ts ports Fire VFX's `flame_01`, `flame_core` and `smoke_01`
shaders; particles take their material from their draw pass's mesh, and the pack's "at start" sub-emitters put out a
smoke puff with each flame). The pack leans on Godot's glow for its heat, so the ports grade it: a yellow base only while
a flame is very young, a saturated orange body, deep red tips, then the pack's smoke colour (`FIRE_FLAME_GLSL`
`fireHeat`, the colour shown: the ports undo the effect player's tone map for it, `fireShown`, which had rolled a yellow
body off to a pale tan), and a burning flame is denser than the pack's life² (Godot's glow filled it in). The burning
patches don't use the pack's round cards (they rely on Godot's glow to merge into a fire; without it they read as soft
blobs): they keep its flame noise and colours on tongue-shaped cards ("Flames stand where the patch is" above). Pictures, before and after: docs/pictures/fire-smoke-*.jpg (St. Jasper's).

Which pack effect goes where (content/vfx.json): burning patches draw fire_05's flame noise on their own tongue cards
(`map.fire.look`); fire zones, flame traps and braziers burn **fire_05** (the wide fire, its own smoke left out:
`skip`), burning vehicles, wrecks and torches **fire_09** (the tall one). Candles, campfires and flares keep Flame FX's.
Only those two of the pack's 32 effects are exported. fire_05 is 60 particles a fire against Flame FX's basic fire's
32 (fire_09 is 30); the lasting places per graphics quality are unchanged, so at most that many play.
Reduce flashing: nothing here flashes or flickers; flames rise and fade over most of a second each, as before. Binbun's Impact VFX
(Vol. 1, also bought) was looked at and is not used: its explosions and hits are bright flash cards and textures (most
of them need the Reduce flashing calm), more pieces than the Explosion FX full edition the blasts use now (explosion start is near its
40 ms gate), and not clearly better than what bullets and blasts use.

### Fire VFX's mesh shaders: burning rings, domes and fireball cores (2026-12-09)

Fire VFX draws three kinds of its effects with mesh shaders of their own, which the effect player had no port for:
`fire_area_01-08` (a flat 16 x 16 grid whose rings ripple out and rise and fall: the scorch and burning rings),
`fire_forcefield_01-04` (a sphere glowing at its rim) and the fireballs' cores (`fire_ball_01/06`: a sphere whose lower
half is a white-hot tip and whose upper half burns away in scrolling noise; `fire_ball_02/03`: a solid ball of banded or
mottled fire, 03 with a pale rim). Before, the rings and domes drew nothing and the fireballs only their flame
particles, which read as flat orange blobs. godotVfx.ts now ports `fire_area_01`, `fire_forcefield_01` and
`fire_ball_01/02/03/06` (every area, dome and ball of the pack uses one of them), vertex motion included. The pack shows
their heat through Godot's emission and glow; here the albedo is shown as it is (`fireShown` undoes the player's tone
map), so they keep the pack's saturated orange under the world grade. Each fades with its effect's level (lasting effects
ease in and out), and a steady play (Reduce flashing) holds their clock at zero: nothing ripples, scrolls or wobbles. The
cores are drawn blended, not opaque as in the pack, so they can fade. Their particle sparks (an instanced `sparks` scene)
are still left out, as for fire_05. Pictures, before and after (each tile one effect, 2.5 s in, 3-5 m off):
docs/pictures/binbun-fx-b-1-ports-before.jpg, docs/pictures/binbun-fx-b-1-ports-after.jpg.

### Fire in flight and burning rings (game/fireFx.ts, 2026-12-09)

BinBun audit proposal 5 (docs/BINBUN_AUDIT.md): Fire VFX on what burns as it flies or lies burning. Each is one lasting
effect (content/vfx.json `map.lasting`, lastingFx.ts), started once and moved, the nearest few by graphics quality:

- **A flare or a molotov in flight** (`fire.ball`, `fire_ball_06` at 0.8: the white-hot tip leading, its flames
  streaming behind). While the ball is drawn, the flare's own glow discs are hidden. A flare that has stuck (still for
  160 ms) goes back to its own flame (`fire.flare`). A molotov keeps its bottle under the ball.
- **A fire zone** (`fire.ring`, `fire_area_03` at 0.8): a burning ring the zone's size under its tongue-card flames,
  fading with the zone. **Low, faint and slow since 2026-12-10** (owner: "the pulsating and glowing mound under it is
  moving really fast and doesnt look right... if anything it should be really small/subtle low to the ground surface
  and have opacity so the other texture shows"): the pack's grid raised its rings 0.2 m at the middle (about 0.2 m on an
  oil slick) and rippled them out at 10 rad/s (1.6 Hz), a glowing mound pulsing over the patch. Now its rise is 0.15 of
  that (`FIRE_FX.ring.flat`, the grid stretched along its Y: about 3 cm), its clock 0.08 of the pack's (`slow`: the
  rings ripple out at about 0.13 Hz) and its strength 0.3 (Reduce flashing 0.25, held still as before), so the slick or
  scorch shows through it. The low glowing bed at the flames' feet (above) was cut down with it.
- **A flame trap** (`fire.trap`, `fire_05` at 1.12, along the nozzle; `fire.trapring`, `fire_area_01`): the jet is the
  pack's fire, and the old pale-yellow cylinder is hidden while it's drawn (the fallback otherwise). A ring burns where
  the jet licks the floor, 3.2 m out along the nozzle.

Reduce flashing: the fireball is held still (`steady`: its core alone, no particles) and dimmer; the rings are held
still and dimmer; a stream's trail is dimmer. The flicker check has a moment for the fireball (`fireball`, flashing11)
and one for fire falling from a burst high in the air, drawn as the same ball (`firefall`, flashing3).

Performance: one trail per shooter (not per puff), a fireball only on rounds in flight (flares and molotovs, a few at
a time), one ring per zone or trap and one jet per trap; all lasting places, so Low draws 4 loops, Medium 10, High 16, nearest first, and
the pool reuses them. Nothing new per hit; hiding the fallback shapes is one `setEnabled` per round per frame. The trail's world-space particles cost one matrix multiply each, as before.
Pictures, before and after (in play): docs/pictures/binbun-fx-b-2-fire-before.jpg,
docs/pictures/binbun-fx-b-2-fire-after.jpg.

### Portals: shapes, looks and their own blink (game/fixtureFx.ts, 2026-12-09)

BinBun audit proposal 3: a portal (MapMaker, Swirl off) takes an optional **Shape** (`shape`: gate, oval or round)
and **Look** (`look`: 01 to 11, the Portal pack's colour sets; none: today's swirl in the portal's colour), with no
map format change. The pack's 33 effects (gate, oval and portal 01-11) ship in `portal_fx` (about 7 KB gzipped), each
fitted to the portal's opening (fixtureFx.ts `portalQuad`). Someone stepping through makes the portal shut and open
again (`portalBlink`: 0.7 s, shut to 35%), the pack's own open animation driven by the player (`VfxHandle.setOpen`),
in place of the teleport flash it borrowed; switched off by logic it closes the same way.

Reduce flashing: the portal is held still, shuts only to 70% over 1.2 s, and the white Look 09 is drawn at 75%. The
flicker check has a moment for it (`portal09`, flashing2). Performance: one lasting effect a portal, as before (a
fixture: the nearest few by graphics quality); the blink is a uniform, nothing new is started. Pictures:
docs/pictures/binbun-fx-b-3-portals-before.jpg, docs/pictures/binbun-fx-b-3-portals-after.jpg,
docs/pictures/binbun-fx-b-3-portals-blink.jpg (the blink, Reduce flashing off), docs/pictures/binbun-fx-b-3-portals-inspector.jpg.

### Areas of light (game/areaFx.ts, 2026-12-09)

BinBun audit proposal 8: the Magic Area pack on the ground, one lasting effect each (content/vfx.json `map.lasting`
`area.*`):

- **King of the Hill:** the active hill's rim (`area.hill`, `rim_area_vfx_02`) in its holder's colour (white:
  nobody, amber: contested), round the hill's own disc.
- **Bomb sites:** ripples (`area.bombsite`, `ripple_area_vfx_04`) inside the painted ring.
- **Rescue zones:** a dimmed pillar of light (`area.rescue`, `pillar_area_vfx_05` at 0.55 strength).
- **Gravity zones:** a lift (`area.gravity`, `lift_area_vfx_02`) rising off the floor where gravity is light, sinking
  from the top in warm orange where it is heavy, stronger the further from normal.
- **Spawn protection:** the hill's rim, small, at the player's feet (`shield.spawn`), in place of the crackling
  lightning ball round the body.
- **MapMaker's Area of Light** (palette: Area of Light; a light's `area` and `areaSize`): glow, rim, pillar of light,
  ripples or lift, in the light's colour, lit and dimmed with it (logic can switch it). MapMaker shows a faint
  disc of its size. Not used: `pillar_area_06` (too bright).

Reduce flashing: every area is held still (`steady`: no rippling, rising or pulsing) and dimmer, a pillar dimmer again
(`PILLAR_CALM`); the spawn rim stays, held still. The flicker check has a moment for them (`areas`, flashing4: a white
pillar, ripples and a lift at night). Performance: one lasting effect per area (objectives as fixtures, areas of light
as decoration, so Low draws the nearest 4 loops, Medium 10, High 16), one per protected player in sight (as the ball
was); nothing per frame beyond moving it. Pictures: docs/pictures/binbun-fx-b-4-areas-before.jpg,
docs/pictures/binbun-fx-b-4-areas-after.jpg, docs/pictures/binbun-fx-b-4-areas-mapmaker.jpg.

## Bullet marks (game/bulletMarks.ts, game/impactVisuals.ts; content/impact-marks.json)

GPT's artwork (the owner, 2 January 2027): eight rows of marks, each with three straight hits, two grazes and three blast
marks (a burst, a rocket, a fire). `content/impact-marks.json` says which surface type takes which row; glazed tiles are
told by their library material, since to a round they are stone. Dressed stone borrows concrete's marks until it has its own.

- **Known surfaces only.** A level face takes marks by its library material, a prop by the surface its model names. A surface
  guessed from a name, and every type with no row (grass, rock, bark, snow ...), keeps the plain hole with its tint.
  Surfaces that keep no hole take no mark; panes that crack keep their cracks.
- **Which mark.** A round within 25 degrees of the face leaves a graze whose tail points the way it went on. Oak's marks lie along the
  boards as the material draws them (`upright` in the manifest: up a wall, along z on a floor); a graze only where the
  round goes their way. Any other straight hit is turned at random. No ray is cast for any of it.
- **One picture, no more draws.** All marks and the plain hole are cells of `public/marks/bullets.webp` (half the size on Low);
  each mark carries its cell's number beside its place and tint, so a wall's, a block's or a prop's marks stay one draw and
  the level's are sent once a picture, as before. `tone` in the manifest dims a row that reads louder than a fighter in front of it.
- **Blasts** use the scorch splat (below) with a picture of the surface's own, `public/marks/blast_<row>_<kind>.webp`, on the
  program the drawn scorch has. They stay a picture each because a splat spreads in by being sampled past its edge.
- `?perfoff=surfacemarks` and `?perfoff=blastart` bring back the old hole and scorch.
- Making them again: `node tools/content/impact-marks.mjs <the folder with GPT's sheet>`.

## Blasts leave their mark (game/blastMarks.ts)

Owner, 2026-12-05, "Blast pass": explosions reuse the burning patches' effects. Everything here is cosmetic and on
this machine only (nothing in the sim, no snapshot change); the sim already throws barrels and lights oil a blast
reaches (sim/barrels.ts, `match.ignite`). Shared look data: content/vfx.json `map.blast`.

- **A wrapped scorch** (Splats, the scorch look) sized to the blast (`scorchSize`: 0.9 of its width, 1.2-7 m) on
  whatever it went off over: the ground, a road, the top of a prop. Rays sent level all round it (`walls`, 6) put a
  smaller one on each wall or prop face within 1.1 of its radius. It is larger the nearer the face is. An air burst
  leaves none.
- **Small burning patches.** An incendiary leaves 3 (a weapon whose projectile `ignites`: the oil slicker's igniter,
  the flare, an incendiary). A blast within reach of oil or a fire leaves 2. Each is a scorch with a burning patch
  over it (PatchFires, `timed`: it counts its own 4-7 s down and goes out unevenly). They spread from the blast's side,
  placed apart and seeded by where it went off.
- **A smoke plume** rises off the blast for 5 s and drifts with the wind. Its puffs live 4.5-7 s. It is warm from
  below for its first 1.1 s, and the burning patches' warm light comes to it, eased in and out. Under a roof (one within 8 m above) it spreads along the ceiling instead of rising
  through it. A big puff thins out as the camera comes into it, so from inside the blast the view stays clear (the
  blast haze darkens it a little instead). It draws with the
  burning patches' smoke cards, so all their smoke is still three draws.
- **Debris** in the struck surface's chip colour (impact data: dirt, concrete, wood, glass) on the effects physics,
  with puffs of its dust colour.
- **A low ring of dust** rolls out at 6 m/s and slows, in the surface's dust colour.
- **Plants bend away.** Grass, shrubs and trees within 2.4 of the blast's radius bend away as the ring's front passes
  (7 m/s), up to 0.45 m at their tips, then spring back. Since 2026-12-09 this goes through the grass's bend field
  (below, "Grass that bends"), which players and wheels press too; nothing on the CPU per plant.
- **Reduce flashing.** Nothing new is bright. The scorch, smoke, debris and dust are dark or dull. The patches and the
  light are the burning patches' own (capped, eased in, slow), and the plume's warmth eases in over a third of a
  second. The fireball keeps its own capped, eased-in calm (view.ts `blastFx`, `vehicleExplosion`). The flicker
  check's `blast` and `barrels` moments record it.
- **Cost:** docs/perf/2026-12-05-blast-pass.md.

## Small splashes (streams and pops; game/fxMap.ts smallSplash, game/splashMerge.ts)

Owner, 2026-12-08: "the goo gun (pink) and flamethrower ... impacts are explosions as if they are grenades or rockets
... we need to improve these weapons to improve overall performance." A flamethrower lands a splash 20 times a second
and a goo gun 5; each was drawn and heard as a grenade's blast (the default explosion, its blast marks above with 3
burning patches for the flame, a light, camera shake, rumble, thrown bodies and the layered boom).

- **Which.** A projectile's splash that throws no one in the match: shared impact.ts `blastKnockback` 0, under 35 splash
  damage with no `knockback` of its own. Today the Goo Gun, Acid Blaster, Singularity Cannon's orb
  landing, the Plasma Rifle's bolt (not its charged orb), the speeder's guns, the Flare Gun and the Oil Slicker's
  igniter. Engine-wide by the weapon's numbers, on every map; the `explode` event carries the weapon, and its radius
  tells a weapon's two fires apart (`splashSpecOf`). A singularity's collapse, swarm rockets and everything that throws
  stay blasts.
- **How it looks.** Its own small impact, a minor effect (dropped first when many play): content/vfx.json `map.splashes`
  by weapon, then projectile visual (goo: a pink splat; bubble: a green pop;
  vortex: a violet swirl), then that visual's explosion (the plasma bolt's and the flare's own), then `default`. Scale
  per metre of radius, at least 0.22. No fireball, blast marks, light, haze, camera shake, rumble or thrown bodies.
  Past the effects' cap nothing stands in (the round's own look, its zone and the status aura carry it).
- **How it sounds.** Its weapon's `explosionSound` (goo, acid bubble, vortex), else an energy tick (plasma), else nothing.
  Never the explosion layers.
- **Merged.** One look and one sound per shooter stands for the splashes of the same weapon within 120 ms and 1.2 m of
  it: a stream held on a spot shows about 7 a second, a stream swept along a wall shows each new spot. Nothing in the
  match changes: every splash still burns, slows, poisons and hurts, and zones and ignition are as before.
- **Merged in the match too (fix batch 2026-12-09).** The match sends only the splashes the clients draw (shared
  sim/smallSplash.ts: the same rule, `SplashThin` in Match.explode): one `explode` event per shooter for those within
  120 ms and 1.2 m of the last sent, so a stream held on a spot is at most ~8 events a second on the wire (a goo
  gun ~5: its blobs come 200 ms apart). (Written for the flamethrower's 20 flames a second; the flamethrower was removed,
  owner 2026-12-09.) The event is as it was (no new field, protocol 5 unchanged): a client on an older build
  draws what it gets, fewer hits from a newer host. The bots hear the stream by the events sent (a noise lasts a
  second). The client still merges what it gets (a host on an older build sends them all), timed by the snapshot's tick,
  not arrival, so the network's jitter never drops one the match sent. `?perfoff=splashnet`: a match this page hosts
  sends every splash, for measuring.
- **The rounds.** Flame puffs, goo blobs and acid bubbles are GPU instances of one sphere per look (arsenalVisuals.ts
  `sharedShape`); the rockets', mines', frost and plasma rounds share one material per look (view.ts `projMat`): a fresh
  material per round was never freed and piled up.
- **Reduce flashing.** Dimmed (at most half bright) and faded in, and at most one every 0.4 s per shooter.
- `?perfoff=streamfx` draws them as before. **Cost:** docs/perf/2026-12-08-stream-impacts.md.

## Goo and acid zones (BinBun's Poison VFX; game/arsenalVisuals.ts ZoneVisuals; owner, 2026-12-09)

The owner approved the unused BinBun effects (docs/BINBUN_AUDIT.md, proposals 1 and 2).

- **Goo Gun.** Each goo zone plays Poison VFX's magenta-purple puddle (`puddle.goo`: `poison_puddle_vfx_04`) over its
  splat while the zone lasts; the splat stays as the shape under it. (The pack's purple `_03` puddle points its
  bubbles' mesh at a material and draws them as tall pink boxes, so `_04` it is.) Its splash is the purple area
  (`poison_area_vfx_03`) played as its two-second `oneshot` (it swells in 0.5 s and fades out; content/vfx.json
  `anim`, godotVfx.ts VfxOptions `anim`, the one-shot's `alpha_multiplier` track read), in place of the pink-tinted
  melee hit. Pictures: docs/pictures/binbun-fx-a-goo.jpg.
- **Fewer, lower bubbles** (owner, 2026-12-11: "goo bubbles fewer and fading lower"): the puddle's bubbles are tuned
  in content/vfx.json (`tune`: a lasting effect's particle parts by node name, shares of the pack's amount, lifetime
  and starting speed; godotVfx.ts `ParticleTune`): 10 out at once instead of 24, each living 0.6 of the pack's 4 s and
  setting off at 0.7 of its speed, so they rise and fade out under half as high (about 1.4 m at most at the Goo Gun's
  1.6 m zone, from 3.5 m). Nothing brighter or faster: Reduce flashing's calm (0.7 bright, 0.6 speed) is as before.
  Pictures: docs/pictures/fix-goo-bubbles-before.jpg, -after.jpg.
- **Acid Blaster and gas grenade.** A toxic zone keeps Poison VFX's cloud where it burst and lays its green area
  (`area.toxic`: `poison_area_vfx_01`) on the floor under it (found once by a ray down: a bubble can burst in the air),
  showing how far it reaches. Its edge is soft and fades into the ground at 5 m, so the reach is marked twice: a thin
  steady green rim on the floor at the radius (one in-house torus), and the in-house dome kept very faint over it (0.25
  of its own look, `TOXIC_DOME_UNDER`; whole again while neither the cloud nor the area has a place). The acid splash is the green area's `oneshot` (`poison_area_vfx_01`, about 2.5 s like the goo's; the green puddle's ran 8 s and under sustained fire would fill the cap on small splashes) in place of the green-tinted hit.
  Pictures: docs/pictures/binbun-fx-a-acid.jpg.
- **One lasting effect per zone, never per hit.** The small-splash rule stands (the splash stays one merged minor
  effect per shooter every 120 ms). Puddles and areas are `ground` effects: together they hold at most half of the
  lasting places (lastingFx.ts GROUND_SHARE: Low 2, Medium 5, High 8, nearest first), so ten guns' puddles never take a
  fire's, a cloud's or an aura's place; the zones left without one are their splat alone, as before.
- **Reduce flashing.** Ground effects come up dimmer (0.7) and run at 0.6 of their speed (arsenalVisuals.ts
  `GROUND_CALM`); the splash is dimmed and faded in like every small splash.
- **Cost.** A puddle is two flat 4 m planes and 10 bubbles (24 before the 2026-12-12 tune); ten Goo Guns firing on High is at most 8 puddles drawn
  (80 bubbles) plus at most 10 minor splashes (16 bubbles each), where it was 8 x 0 and 10 hit flashes. A toxic zone
  is two places (cloud and area: on Low only the nearest zone gets both) and an area's 16 bubbles, plus the faint dome
  and the rim (two in-house meshes).

## Goo and acid bursts (game/chemBurst.ts; owner, 2026-12-02: "give acid and goo their own burst")

The Goo Gun and the Acid Blaster burst in their own way instead of a lobber's orange explosion: the last piece of the
Blast pass (owner, 2026-12-05). Their splashes are small splashes (above), so no fireball, shake or blast marks; with
the stream splashes switched off (`?perfoff=streamfx`) their explosions go the same way (`View.explosion`), and their
explosion fallback in content/vfx.json `map.explosions` is the poison pack, never the orange blast. All cosmetic on each
machine; the numbers are content/vfx.json `map.chem`.

- **Goo splats pink and sticks.** Over the goo splash (Poison VFX's area one-shot, untinted: the pack's tint washes its
  core toward white, so a pink tint read pale), each burst lays a wrapped goo splat (Splats, map.splats `goo`, about
  1.3 m) on the nearest surface it struck within 1.6 m (the ground, a wall, a prop: rays down, level round it and up),
  smaller ones (about 0.6 m) on up to four more surfaces round it, and flings 12 pink drops (BloodVisuals `fling`,
  drawn whether or not blood is on) that land as specks. Goo's splats stay 14 s before drying (map.splats `stay`; other
  fluids 8 s). A stream held on one spot sticks once: a main splat is left out where an earlier burst's still lies
  within half its size (`alreadyStuck`, 8 s). The side splats and specks are optional: the splats' budget skips them in
  a busy frame (Splats.land), so most bursts leave the main splat and a few specks.
- **Acid bursts green into its gas cloud.** The toxic cloud and its green area swell in from the pop over 0.7 s
  (`cloudSwell`: a quarter of its reach at once, eased out to full; arsenalVisuals.ts ZoneVisuals) instead of standing
  there whole, a low ring of green gas rolls out from the pop to about the cloud's reach (PatchFires `drift`, the blast
  pass's dust ring in green), and 8 drops of acid etch small dark green specks (map.splats `acid`, a matte look that
  darkens as it dries; one under the pop, optional).
- **Reduce flashing.** Nothing here is bright: the splats, drops and gas are dull and eased in; the splash is calmed as
  every small splash is (at most half bright, faded in, one every 0.4 s per shooter). Flicker check: the `chemburst`
  moment in `flashing3` (goo blobs bursting on a dark wall at night and an acid bubble below them).
- **Cost.** JS laying a burst (`View.chemBurst.stats`): 9-11 ms on average over four bursts, the first 18-25 ms (its
  decal's first triangles gathered and materials built), on a software-drawn page beside two others (the blast pass
  measured 22.5 ms a blast the same way); most of it is the main splat's decal, so a stream held on one spot lays it
  once. The rest is a ring of 7 gas cards in the blast smoke's one draw, a dozen drops in blood's instanced draw, and
  the optional splats the splats' budget lets through. No new draw or material per burst beyond the splats'.
- Pictures: docs/pictures/chem-burst-*.jpg (`node tools/perf/chemburst-shots.mjs`: day and night, Reduce flashing on and
  off, before and after, the page's clock stepped at 30 frames a second).

## The Singularity's well (BinBun's Portal VFX; game/arsenalVisuals.ts ZoneVisuals; owner, 2026-12-09)

docs/BINBUN_AUDIT.md proposal 4. Pictures: docs/pictures/binbun-fx-a-singularity.jpg (a low well and one 4.5 m up).

- **Look.** The danger is the well, and it can be up in the air, so it reads there: Portal VFX's round portal 11
  tinted a deep violet (`singularity.portal`, tint `#6a1fd0`) stands at the well, turned to face the camera, round
  the in-house black core at the well's real middle (where the pull comes from). The faint violet 8 m sphere stays,
  showing the reach. Under a well within 3 m of the floor, a soft dark shadow (one in-house disc). The violet ring
  stands in only while the portal has no lasting place. (A first pass laid a cyan portal flat on the floor with a
  void fire: it read as a heal or teleport pad.)
- **Reduce flashing.** The portal is held still (no swirl, no sparks: `steady`) at 0.75 (`SINGULARITY_CALM`); the core
  no longer throbs.
- **Cost.** One lasting place a well (one Singularity's well at a time per shooter, 2.4 s): the portal's three quads
  and 32 sparks; the in-house core, reach sphere and shadow are three plain meshes.

## Pickup glows for gear, powerups and falling drops (BinBun's Loot VFX; game/lootGlow.ts, game/view.ts; owner, 2026-12-09)

docs/BINBUN_AUDIT.md proposals 6 and 7. Pictures: docs/pictures/binbun-fx-a-pickups.jpg.

- **Look.** Powerups get the mythic ground glow tinted rose (`loot.powerup`), throwables, jetpacks, gliders and UAVs the
  epic one tinted violet (`loot.gear`); both drop the pack's pillars, flare and shape particles so only the swirl and
  ring stay (the pickups' own discs keep their colour). A drop still in the air (a supply drop, a thrown-out weapon)
  wears the legendary floating glow (`loot.air`), which lingers 0.8 s after it lands and fades into the ground glow.
- **Reduce flashing.** The new glows are decor places like the other loot glows: calm runs them slower and dimmer, and
  the air glow is held at the calm loot level and fades out over 0.8 s once landed (`airGlowLevel`) instead of
  switching off.
- **Cost.** All three are decor lasting places under the loot share (at most 2 / 5 / 8 on Low / Medium / High, within
  the loot glow range); nothing is drawn per pickup beyond that cap.

## Status and powerup auras (BinBun's Stylized Status FX; game/statusFx.ts, game/powerupAura.ts; owner, 2026-12-09)

docs/BINBUN_AUDIT.md proposal 2's status half. Pictures: docs/pictures/binbun-fx-a-status.jpg,
docs/pictures/binbun-fx-a-powerups.jpg.

- **Frozen.** A frozen character wears the pack's crystal shard shell (`status.frozen`, vfx_status_shard) in place of
  the ice crystals and the block of ice; the block comes back whenever the shell has no place.
- **Being healed.** Yellow-green crosses rise round a character whose health rose in the last 1.5 s (`status.heal`,
  vfx_status_heal): a medic's beam, a medkit, a dispenser, a supply, a health pickup. Read off the snapshot's health,
  so the dispenser (which sends no event) shows too. It is the least of the status auras (any other status wins),
  and not shown while Regen's own aura shows the same crosses. The pack's heal_particle shader drew nothing here, so
  it is ported (godotVfx.ts `StatusFX/heal_particle`: a hard-edged plus sign).
- **Powerups.** Each of the eight has its own aura round the body, no longer a flame at the feet: Overdrive glow,
  Damage dark, Speed water, Vampire magic tinted red, Rapid divine tinted orange, Regen heal, Moon purple tinted pale
  blue, Bottomless green. Holding several, the first in that order shows. Not on a Phantom.
- **Reduce flashing.** Status auras as before (half speed, 0.65, eased in); powerup auras 0.6 instead of 0.75 and
  half speed.
- **Cost.** Status auras: the nearest 3 within 40 m, as before. A powerup aura is one lasting place a character
  (effects of the moment), within 40 m; the lasting caps (4 / 10 / 16 by quality) bound them with everything else.
  An aura is 32 to 128 particles (two emitters of 16 to 64) and up to two meshes (a shell, streaks).

## Light from shots and blasts (game/flashLights.ts, game/flashLightPlan.ts; Look pass 1)

Look pass 1 item 4 (TECH_ROADMAP Lighting 3, FX 1): muzzle flashes and explosions light what's round them, warm, on
walls, floors and faces, most of all at night and indoors (by day outdoors the sun outshines them).

- **A few short-lived lamps.** Every shot near the camera (your gun's muzzle in first person; another player's, or
  yours in third person, at their gun's muzzle) and every blast (a little over where it went off; a vehicle's 1.3 times
  as far) is a source. Each frame the **nearest** sources within 45 m get a lamp, up to the tier's cap: **Low 2,
  Medium 4, High 8**; the rest light nothing. A shot is a warm orange-white (`#ffb36b`, 2.4, 6 m reach) gone in a few
  hundredths of a second (falling with a 0.045 s time constant); a blast is deeper orange (`#ff9442`, 7, 5 m + 1.6 m a
  metre of radius), flaring in 0.03 s and dying away over 0.42 s + 0.03 s a metre of radius. A suppressor's smaller
  flash lights less; a flash hider's none lights nothing.
- **In the map's clustered lights.** The lamps are point lights in the map's clustered light container, put in with
  its own `addLight` as the burning patches' light is (a scene light would rebuild every lit material's shader at the
  first shot, and frozen static materials would never see it). They are made once, when the container is there, and
  parked dark out of sight when idle (in no screen tile, so they cost the GPU nothing). The container is not changed:
  the lamps take only the room its tile mask already has beyond the map's lamps and the fire's reserve
  (`maskRoom`; more than fit and every lamp goes out on a phone), so on a phone whose mask is full there are fewer or
  none. No container (a map without lamps, phones on Low, Room lights off): no light; the flashes still glow.
- **Reduce flashing.** Nothing blinks: a source eases up over a quarter of a second and down over half a second, held
  up while shots keep coming, so a gun firing is one steady warm glow rather than a strobe at its rate of fire; shots
  light at 0.4 and blasts at 0.45 of their brightness (a blast also dimmed by `blastStrength` near the camera, as its
  fireball is); a lamp that loses its source to a nearer one fades where it is before it lights another (no light
  jumping across the room). Its moment in the flicker check: `shotlight` (a firefight in the dark room lit only by its
  shots: your machine gun, a bot 2 m in front firing back ten rounds a second, a grenade in the corner); `muzzle` and
  `blast` record the light too.
- **Cost.** CPU: a few sources a frame, sorted by distance (none when nothing fires). GPU: each lit lamp adds its
  pixels' share of a clustered light while it lasts. docs/perf/2026-12-06-flash-lights.md; `?perfoff=flashlights`
  turns it off to compare. Unit tests: client/test/flashLights.test.ts (cap and room, nearest first, the sharp and
  calm levels, no jump between frames with the setting on).

## Light from glowing surfaces (game/glowLights.ts, game/glowLightPlan.ts; Look pass 1)

Look pass 1 item 5 (owner, 2026-12-04: "queue the emissive lighting"): glowing pieces (light panels, neon tubes, glow
trim, beacons, lamp glass, lava rock, pools of lava and acid) light the walls and floors round them in their own
colour, not only glow with bloom.

- **Found from the map's data, once at load** (`glowPieces`; no per-map code, no meshes read): every still block of a
  glowing material (a material with `emissive`: Light Panel, Glow Trim, Neon Tube, Red Beacon, Lamp Glow, Lava) and
  every liquid that glows (lava, acid; not water or swamp). A block's colour is its emissive colour (its tint times the
  material's colour) at full brightness; its strength comes from how bright that is and how big its glowing face is,
  its reach 2.5-9 m with its size. A strip longer than about 4 m is cut into a piece every 4 m along its length; a pool
  into a grid of pieces at least 6 m apart (at most 48), half a metre over its surface. Pieces within 2.2 m of each
  other and alike in colour merge into one (a row of neon tubes is a lamp or two, not one a tube). Left out: blocks
  that come and go or move (breakable, crumbling, trapdoor, starting hidden, carried by a mover), force fields and
  glass. All the official maps' pieces are found in a few milliseconds (Sushi Belt Sumo, the most, 312 pieces in about
  1 ms).
- **MapMaker:** automatic. A glowing block or liquid has a **Glow light** switch (on by default) and a **Glow
  strength** (0.25-3, 1 by default) in the inspector, saved as `glowLight` (0: no lamp; absent: 1; an optional field,
  no map format number).
- **Nearest first, within the tier's cap.** Twice a second (and when the camera has moved 2 m) the pieces nearest the
  camera (by distance less reach, within 40 m) get a lamp each, up to **Low 4, Medium 8, High 16** and the room the
  light mask has. The lamps are point lights in the map's clustered light container, put in with its own `addLight` as
  the fire's and the flash lamps' are (no material recompiles, the container unchanged); they take only the mask's room
  beyond the map's lamps, the fire's reserve and the flash lamps' largest pool (`maskRoom`), so they never put a map
  lamp out on a phone. No container (a map without lamps, phones on Low, Room lights off): no light; the pieces still
  glow. (Maps with glowing pieces but no lamps, Grid Rings and Void Yard, have no container and so no glow light yet:
  docs/perf/2026-12-06-glow-lights.md.)
- **Maps with no lamps** (fix batch 2026-12-08): only a lamp used to make the map's container, so Grid Rings, Void
  Yard and Sky Islands' lava pool (glowing pieces, no lamps) lit nothing. A map with glowing pieces now makes it too,
  sized as a lamp's would be (its lamps plus the fire's room; `ScenarioVisuals.lightContainerForGlow`); not in the editor,
  and not on a phone on Low, where a map's lamps are dropped.
- **Steady.** A lamp holds its level frame after frame: no flicker, no pulse. When the nearest pieces change, a lamp
  that loses its piece eases out where it is (0.4 s) and only a dark lamp takes a new piece, easing in (0.6 s), so no
  light slides across a room. Reduce flashing: the same, eased a little slower still (0.6 s out, 0.9 s in). It is not a
  new kind of bright moment, so it has no flicker-check moment of its own; the flicker flows run with it on.
- **Day cycle.** On a map with a day cycle an outdoor piece's lamp (no roof over it: shared `underCover`, as for the
  outdoor lamps) follows dusk and dawn with the lamps, down to 0.3 of its strength by day; indoor pieces stay as they
  are. Without a cycle the lamps are always at their night strength, as the map's own lamps are.
- **Cost.** docs/perf/2026-12-06-glow-lights.md; `?perfoff=glowlights` turns it off to compare. Unit tests:
  client/test/glowLights.test.ts (which pieces, colour and strength, strips and pools, merging, roofs, every official
  map's pieces, the cap and room, nearest first, eased in and out, steady, day and night).

## The land outside (backdrop.ts, outsideGround.ts)

The land past the border is one ground picture laid every 3 to 5 m. Snow, dirt, moss and rock have light and dark patches in
their pictures, so open land showed them in rows. For those the picture is mixed once while the map loads: laid 4 by 4 into a
1024 picture (2048 on High, where the smaller one is softer than the ground at your feet by the border), 80 shifted copies strewn over it (a fixed seed and whole numbers: the same everywhere), the bumps with the
same shifts. It then repeats four times as far apart, for one read a pixel and the shader it had.

- **Which grounds:** told by the picture, not by a list. Its 8 by 8 copy on the graphics card is read back; brightness swinging by
  4.5 of 255 or more there (`UNEVEN`) is uneven. Grass, gravel and sand have 0.4 to 1.5, dirt 5, moss 6, mossy rock 7, snow 20.
  Only ground that lies as it fell (`looseGround`): strewing pieces over paving, tiles or planks would break their pattern.
- **When:** the scene counts as loading until it is done, so the loading screen waits. A picture that hasn't come after 15 s
  leaves the land as it was. MapMaker keeps the one mix through every stroke at the map's edge, until the ground changes.
- **Not the map's own ground:** it keeps its picture and its material; the land outside has a material of its own (`backdrop_land`).
  It is drawn right behind the shared one: solid things are drawn in the order their materials were made, and drawn last the land
  came over hills and sky already painted behind it (12 % of a frame on Low).
- **Crisp from close by:** a copy's edge is ragged and narrow. With a wide soft one two copies lay half see-through over each other
  and a seventh of the contrast was gone.
- **After a lost graphics context** the land shows the ground's own picture and is mixed again: the page keeps no copy of the
  mixed ones (8 MB, 34 on High).
- `?perfoff=outsidemix`: the ground's own picture, as before.

## Foliage: light through leaves, grass that fades and bends (environment/envMaterials.ts, environment/grassBend.ts; Look pass 1)

Owner, 2026-12-09: the last two Look pass 1 items (docs/TECH_ROADMAP.md, Foliage 1-3). All three are in the environment's
own materials (the map's placed plants and the ground's grass share them), GLSL and WebGPU's WGSL, and on every
machine only (nothing in the sim). Each has a `?perfoff=` switch for measuring: `plantlight`, `leaflight`, `grassfade`, `grassbend`.

### The light on trees
Trees, bushes and grass are physical materials (Babylon's PBR), and the engine divides the light on those by pi: the
sun's, the sky's, every lamp's. Walls and ground are plain ones and take it whole, up to their own colour. So plants had
about a third of the light of the lawn they stood on, and stood near black in the shade. `PLANT_LIGHT` (2) gives bark,
leaves, grass and the far stand-ins twice as much (`directIntensity`) with their sheen as it was (`specularIntensity`
halved). It is one number for every sky and setting because it is a share of the map's own light: at night a bush stays
as dark as the ground beside it. At 2.4 crowns outshine the lawn. Not `environmentIntensity`: that is the sky's
reflection alone, and Low has none. No draw, light or pass more. `?perfoff=plantlight` turns it off. Rocks keep their own
gain (`ROCK_GAIN`); people are physical too and are not part of this.

### Grass at dusk
At dusk and night tufts of grass stood pale on a nearly black lawn, on every map: 2.2 to 4 times as bright as the lawn on Low,
where noon has 1.3 to 2.1. With `PLANT_LIGHT` they take about twice the sky's light the lawn shows, and as the light fades the
lawn darkens faster than they do. So grass (`env.grass` alone) takes less as it gets dark (`grassLight`, envMaterials.ts): its
share goes by the light on the lawn, the sky's plus the sun's times the sun's height. 2 by day, as every plant; 0.8 at dusk;
about 1.3 under a high moon. It is one number on the material, set as the light changes in steps of half a percent: no draw,
texture or pass more. Trees and bushes keep theirs. `?perfoff=plantlight` turns this off as well.
docs/verify/2026-12-31-grass-dusk.

### Light through leaves
Leaves, grass and the far stand-ins of trees glow softly when the sun is behind them (`EnvBackLightPlugin`). The glow is
the leaf's own colour, warmed toward yellow green, times the sun's colour and intensity (so dusk maps glow most and
night maps barely), added to its lighting:
- a broad part when the sun is on the far side of the leaf as seen from above, weaker the higher the sun and faded out
  within 2.5 m of the eye (so nothing jumps right under you), and a tight part looking straight toward the sun;
- only where the sun reaches: the sun's own shadow (the darkest of the lights' shadows; lamps cast none), so a leaf in
  shade doesn't glow.
- **No flicker.** It reads the leaf's resting place (before the wind moves it), the eye and the sun, never the leaf's
  normal, so fluttering leaves don't change it: a steady glow, capped (`BACK_LIGHT`: at most 0.5 of the sun's colour
  added to a pixel). With Reduce flashing on it is weaker and capped lower (0.7 gain, 0.32 cap), and switching the
  setting ramps between the two over a second. No new bright moment for the flicker check: nothing in it changes in time.

### Far trees in their hill's haze
The engine mixes the haze two ways: into land, walls and floors (its plain material) as display values, and into every
model (its physical material) in linear light, with the share first put to the power 2.2. On something dark that is seven
times as much at 300 m, so far trees stood pale blue-grey on a green hill. Trees, bushes, rocks and grass now take the
haze as the land does (`EnvLandHazePlugin`: mixed as square roots, within 5 of 255 of the land on every shipped map).
- **What takes part:** everything drawn with the environment's materials: the trees, bushes, rocks and logs placed on a map
  (`env.*`), the ground's plants, the wood and rocks round a map, near and far looks and the flat far stand-ins alike, so
  a tree changing its level of detail keeps its colour.
- **What doesn't:** people, vehicles, houses, crates and every other model, plants from the prop packs among them (hedges,
  potted plants, the giant fern, the cactus); they keep the engine's mixing.
- **Smoke, water:** the land's mixing holds up to a haze of 0.022 (a map's own, mist and weather together stay under it), eases
  out, and is gone from 0.06 (`LAND_HAZE`). Inside smoke (0.42) and under water (0.09) trees are drawn as before, so
  nobody is seen further there.
- **Cost:** no draw, picture or shader program more. `?perfoff=landhaze` turns it off for measuring. `test/landHaze.test.ts`
  runs the engine's own haze lines in both shader languages and fails if an update of the engine moves them.
- Pictures and numbers: docs/coordination/2026-12-25-far-trees-pale (the cause and the choice; the owner's yes, 2026-12-25).

### Grass that fades
The ground's plants (`foliage.ts`: grass, flowers, ferns, bushes, pebbles, eelgrass) fade out one by one toward the edge
of their range instead of whole 32 m chunks thinning in eighths, so the edge line and the patchy steps go
(`EnvFadePlugin`, `fadeKeep`). Each copy carries its rank in its chunk's shuffled order (`envFade`: rank, the kind's
range at this tier, the share kept near and at the range). The share kept at a distance is the tier's density up to
35 % of the range, then less, to the tier's far share at the range (Low 0.5, Medium 0.3, High 0.35), smoothly to none
over the last 15 %. A plant ranked past the tier's density is never drawn (the setting's thinning, as before); below
it, once the share kept falls past a plant's rank it shrinks toward its base and dissolves in a fixed screen-space
dither (interleaved gradient noise on the pixel: no noise that changes from frame to frame, so a still view doesn't
sparkle) over a band of 0.08, then is collapsed (no pixels). Near you every drawn plant is whole. The CPU still draws only the plants a chunk's nearest edge
could show (the kept share plus the band, in eighths), a superset of what the shader keeps, so a recount never pops a
plant. Ranges are the kinds' own (grass 60 m, flowers 70, ferns 90, bushes 130 at High; thinned kinds times Low 0.5,
Medium 0.8). Placed trees and rocks (the environment renderer's levels of detail) don't fade: only the ground's plants.
The env lab's `fade` view (`?envlab&view=fade`) looks along a 100 m strip of grass with a 50 m range.

### Grass that bends
One small texture of bends per scene, round the camera (`GrassBend`): High 160 texels of 0.4 m (64 m across), Medium 120
(48 m), Low 64 of 1 m. Each texel holds two bends along the ground:
- **Trample** (players and bots, yours too, standing or moving on the ground; each wheel of a vehicle): a spot 0.7 m
  across standing, 0.8 crouched, 1.1 prone, the wheel's radius (at least 0.5 m) presses the grass, fully at its middle.
  Low plants lean over about their base away from it, by up to 66 degrees (only what sways and is under about 2 m: grass,
  flowers, ferns, a bush's lower leaves; not a trunk or a canopy). A spot only deepens a bend, so standing still holds
  the grass down. It springs back as the press goes (1/e in 0.9 s: mostly up in 3 s, all of it in about 5).
- **Blast** (the blast pass's push, `EnvMaterials.blast` from game/blastMarks.ts): a ring rolling out at 7 m/s to
  2.4 times the blast's radius, pushing everything that sways away by up to 0.45 m at its tips, easing back at 2.5 a
  second, as before. Through this field it now reaches the ground's grass as well as the map's plants (it reached only
  the placed plants before: the scene had two sets of environment materials), and several blasts add up instead of the
  latest replacing the one before; beyond the field's edge (32 m on High) a blast bends nothing.
- **Per tier:** Low has the field for blasts only (players and wheels don't press the grass). The field is stepped and
  uploaded only while something is bent; flat, it costs one uniform and no texture read in the shader.
- WebGL2 and WebGPU (a vertex texture read: `textureSampleLevel` in WGSL). The env lab and the showcase map check it
  (e2e `environment`, `webgpu`); the unit tests drive the field (packages/client/test/grassBend.test.ts).

Cost: docs/perf/2026-12-09-foliage.md. Pictures: docs/pictures/foliage-*.jpg.

## Lava and acid on High (game/waterVisuals.ts, game/mistClear.ts; fix batch 2026-12-08)

On High the lava pools drew cream-white where Medium draws a dark crust over hot orange seams (lane B's lead,
2026-12-06; pictures `docs/pictures/fix-lava-*.jpg`, before and after on High, after on Medium, Cinder Foundry). Taken
apart in the browser (each part of High's post-process turned off in turn), three things stacked up, all on High only:

- **The mist took the lava for the horizon.** High's height fog (skyEffects.ts) reads the depth High's pre-pass
  writes, and a liquid's own shader writes none, so every lava pixel read as nothing drawn and was fogged as the far
  horizon: up to 70 % of the mist colour over every pool (Cinder Foundry's mist lies in its pits). The fog pass is now
  told where the glowing pools' surfaces are (lava and acid, the biggest eight, `mistClearPools`), finds a pool along
  the view ray (inside its outline, nothing drawn nearer) and leaves it 85 % clear: heat burns the mist off. The mist
  over a walkway or in the air above a pool stays.
- **The colour clipped.** The glowing shader sends hot seams at about 2.7 red, 0.9 green; on High the frame's
  post-process does the tone mapping, and the colour arrived clipped at 1 a channel, so red and green came out nearly
  equal: pale yellow. Now it tone maps itself as on Medium (`aces`) and hands High what Medium shows, in linear light and
  a little under it (× 0.7: the world grade and eye adaptation lift it again). Nothing in it reaches the bloom's
  threshold as a white sheet; no flash or flicker is added (the pulse is the same slow 1.7 rad/s swell as before).
- **The bank glow covered everything.** Lava is opaque, so High's scene depth held its own surface: no depth anywhere,
  and the bright seam glow meant for where the crust meets the bank lit the whole pool. Lava and acid now read the
  depth baked under them, as on Medium (and High makes no depth map for them).

Water is unchanged (its own path). Tests: client/test/lavaHigh.test.ts.

## Effects on High (game/godotVfx.ts, game/frameFit.ts; owner, 2026-12-24)

The effects' shader writes finished display colours: right on Low and Medium, where nothing follows. High tone maps the
whole frame afterwards, which paled them: fire turned cream, glows whitish.

- **The way back.** On High the shader writes the colour that comes out of that step as the one it wants shown. The exact
  way back (`writtenFor`) cost 60 % of a frame with fire all over the view on a machine without a graphics card, a table
  read instead nearly as much. The shader works out a sum of 18 terms fitted to it (`wayBack`), and only where
  something is to be seen, for most of a flame's rectangle is empty: about 4 % of that same moment. The fit runs while
  the map loads, and again only when the level or the sky's grade has changed.
- **Nothing gets brighter.** What is written is never brighter than it was. A colour High can't show that bright is made
  darker as a whole, so its hue stays. A fire's pale core is aimed at paler, in its own hue: High shows that brighter.
- **What warns doesn't get fainter.** Added light and layers one sees through are as bright as they were.
- **Smoke is dark grey, not black,** on every level (`SMOKE_LIFT`): a floor, so what is brighter already stays.

Pictures, costs and who can be seen: docs/coordination/2026-12-23-effects-by-level/. New effects need nothing of their
own; a shader that writes display colours itself and doesn't go through this player does (see "Lava and acid on High").

## Water on High in split screen (game/waterVisuals.ts `setCameras`; WS01, 2026-12-20)

On High with one view, still water reflects the scene (a mirror) and reads its depth from a depth map of the scene. Both were drawn once a frame from Player 1's eye, so with two or more views the other players' water reflected Player 1's view and read Player 1's depth (turning white where Player 1 looked away). With two or more views the water now uses the depth baked under it and reflects only the sky, as on Medium, and the mirror and the water's depth map are not drawn; one view is as before. Tests: client/test/splitWater.test.ts, the e2e flow `splitwater` (pictures: docs/perf/2026-12-20-split-water-fix/).

**Behind walls (`game/waterSight.ts`; 2026-12-25).** The mirror draws a good part of the scene a second time. It was
drawn whenever still water within reach stood in the camera's frame, walls or not: on St. Jasper's from most of the
campus, for a pool inside a closed building. Now a few lines of sight a frame, from the eye and from where it may be in
a moment, are asked against the collision world, to points all over the water, closer together towards its far and near
rim, where it shows first (of a sea, one sheet under the whole map, mostly to where no ground stands over it); while
none gets through, the mirror isn't drawn. Only what is drawn whole and stays stops them: the level's walls, floors and
blocks, and its ground (`drawnWorld`). The map's unseen edge, bars, fences, railings, glass, doors, breakable walls,
props, trees and rocks never do, open or shut, so nothing that opens or breaks can show water without its mirror. The
mirror goes out half a second after the last line of sight did, is there again before the water comes into view, and
where that is too sudden (a slit no line had met) the reflection eases in over a fifth of a second. While hidden the
water reflects the dark, not the sky: a hairline gap between two floor pieces over a pool would show it as a bright dot. Its programs are
still built as the map loads. MapMaker and two or more views are as they were. Test: `client/test/waterSight.test.ts`.
Whether the mirror keeps up with people walking, over any map's water: `tools/perf/waterWalks.ts` (after a change to the
rule, hold its counts against the ones it was built with).

## Reduce flashing (seizure safety)

The owner dropped a planned flashbang ("I don't want to give people seizures", 2026-11-06) and asked for this setting.
**Options → Accessibility → Reduce flashing**, also in the pause menu (Settings → Accessibility): **on by default**,
saved as `tiletrigger.reduceFlashing` (`game/reduceFlashing.ts`), applied at once in a running match. Off, everything
looks as it always did.

What flickered, and what the setting does to each:

| What | Off (as before) | On |
|---|---|---|
| Lightning: the Arc Caster, arc turrets, electric fences (`view.addArc`, Binbun's Electric FX bolts and crackles) | a new crackling bolt and a crackle for every arc, 7 a second from an Arc Caster, 10 from a turret | one steady beam per source (`steadyArcs.ts`: a thin core in a soft glow and a glow where it lands); its ends glide after the targets, it comes up over 0.1 s, holds while arcs keep coming and fades over 0.35 s after the last |
| Fast beam weapons (Arc Caster, lasers) | a beam flash per shot | the same steady beam |
| An arc turret's charge | its glow and ball flicker 7 times a second; the pack's crackling ball of lightning | steady glow, the plain ball |
| Electric fence wires (border and placed) | hum at 2 and 7.5 Hz plus random crackles | a steady glow breathing slowly |
| Blasts (`blastFx`, the plain fireball, vehicle explosions) | full brightness at once; a white-hot flash ball on vehicles | dimmed the nearer they are to the camera (`blastStrength`: 30 % within 0.6 radii, full beyond 3.6 radii) and drawn smaller there (`blastSize`: half size within 0.6 radii, full beyond 3.6 radii, so the camera is never inside a fireball whose sheets sweep across the whole view: four grenades 3-5 m off read up to 7 transitions a second at full size, none at half), brought up over 0.12 s (`GodotVfx` gain and fade-in: each brightness step a copy of the effect's materials; additive pieces are scaled down, pieces drawn over the scene (smoke, debris, cut-out fireballs) only have their bright parts capped, at 0.3 + 0.7 × gain, so smoke keeps its grey), no white flash ball. Either way (since 2026-11-27) a blast's pieces fade out as they near the camera (`godotVfx.ts` `NEAR_FADE`: gone within 0.6 m, whole from 2.8 m) and are drawn over the scene without writing depth, and its bright parts keep their hue under the cap (scaled down, not clipped per channel, which turned a dimmed fireball olive); from inside one the view hazes a little in a dark grey (`blastHaze.ts`: at most 0.3 of a smoke grenade's haze, eased in, slower with the setting on: 0.8 a second against 1.5) instead of its cards filling the view as solid slabs (owner, 2026-11-27: walls and floor seemed to vanish). Its moment: `inside`; the e2e flow `blastview` checks the room still draws behind it |
| Muzzle flashes (yours and others') | as the pack draws them | 75 % size, 45 % opacity (`SAFE_MUZZLE`) |
| A pair's muzzle flashes (dual wielding, your own two guns in first person; `pairView.ts` `PairFlashGate`) | every round of both guns flashes | the two guns share one flash, each at `SAFE_MUZZLE`: never two at once, never more often than one gun's rounds come (a round's flash is left out when either gun flashed within the gun's firing interval; both triggers on one tick take turns). Its moment: `pair` |
| Someone else's pair's muzzle flashes (dual wielding in third person: another player's two guns, or yours in third person; `view.ts` `remoteFlash`) | every round of both guns flashes at its own gun's muzzle | the same shared flash per character (`PairFlashGate`, one per character): both guns' rounds arriving in one snapshot take turns, never two at once, never more often than one gun's rounds. Its moment: `pairtp` |
| A projectile with no blast landing (protocol `land`, `projectileLand.ts`: the Blaster X-42's bolt, a nail, an arrow, the freeze blast, a slime) | the bolt's small lit orange splash (0.4 m, 0.26 s) and sparks | an unlit, dimmer orange puff (0.32 m) fading over 0.55 s, a third of the sparks: no flash. Its moment: `bolts` |
| Bullet hits on metal, stone and brick (`impactVisuals.ts wallImpact`, impact effects by material) | the surface's sparks (8 off metal, 1-2 off masonry, 10 off armour) and, on metal, a small strike flash | a third of the sparks (at least one), smaller and shorter-lived, and no strike flash; glass and ice never spark (pale shards) |
| Map lights logic drives (`blink`, `light_blink`, `light_flash`, colour changes) | hard on/off up to 10 times a second; "Flash" flares to 2.5 × | a smooth pulse at most once a second between 55 % and full (`blinkLevel`); "Flash" flares to 1.35 ×; level and colour ease (off to full in about 0.4 s) |
| Candles that gutter | random drops near dark | a slow, slight sway |
| Small blinking indicators (a mine's light, a thrown mine, a sticky grenade, the bomb, a laser trap's warning) | blink 1-12 times a second | a gentle pulse at most once a second; the laser warning shows its beams faint and steady |
| The hurt vignette (HUD) | saturated red edge, snapping on with each hit | a duller red (not a saturated red by WCAG's test), reaching less far in, eased in over 0.15 s, held steady under fire, gone over 0.8 s (`hurtVignette.ts`) |
| Diving into water or another liquid | the haze snaps on and off at the surface | eased over a third of a second |
| Pickups' floor glows (`lootGlow.ts`, Binbun's Loot VFX) | streaks turning slowly, a slow bob, sparkles drifting up; eased in over a second | held still, no sparkles, 0.5 of its strength instead of 0.8, eased in over two seconds; its dark outline as dark as with the setting off (it adds no light) |
| Burning patches (`patchFire.ts`: lit oil, a molotov's or a flare's fire) | flames at full brightness and speed; ember glow at 1.3; the light swelling ±12 % under 2.1 Hz | flames 0.75 as bright, 0.6 the speed; glow 0.9, eased in; the light ±4 % under 0.53 Hz; half the embers. Either way cards fade out near the camera. Its moment: `oilfire` |
| Light from shots and blasts (`flashLights.ts`) | a shot's lamp flares and falls in a few hundredths of a second (flickering with an automatic's rate of fire); a blast's flares in 0.03 s | 0.4 (shots) and 0.45 (blasts) as bright, eased up over 0.25 s and down over 0.5 s, held while firing: one steady glow; a lamp fades before moving. Its moment: `shotlight` |
| Light from glowing surfaces (`glowLights.ts`) | steady lamps; a lamp changing pieces eases out over 0.4 s and in over 0.6 s | the same steady lamps, eased out over 0.6 s and in over 0.9 s: never a jump or a flicker |
| Status auras on other characters (`statusFx.ts`, Binbun's Stylized Status FX: burning, poisoned, slowed by goo, chilled, frozen, being healed) and powerup auras (`powerupAura.ts`) and the plain shell | flames, bubbles and ice crystals drifting at the pack's speed, eased in over a quarter second; the plain shell pulses about twice a second | half speed, 0.65 of its strength instead of 0.8, eased in over about 0.8 s; the plain shell holds still |
| The low-health warning (`lowHealth.ts`, below 35 % health) | the screen's edges darken toward near-black and the world loses colour (never below -57; not with two or more seats on the screen), eased in over 0.6 s and out over 1 s; a heartbeat every 1.35 s at 35 % to every 1 s near death; the health bar brightens 25 % with each beat (a soft sin² bump over 0.4 s) | the same darkening and grey, eased in over 1.2 s; the bar's bump at 0.6 of that. Never a red, never brighter than the scene, never more than once a second. Its moment in the flicker check: `lowhealth` |
| A portal's swirl and a jump pad's lift (`fixtureFx.ts`, Binbun's Portal VFX and Magic Area VFX) | the swirl turns slowly and draws inward, the lift's streaks rise slowly; eased in over about a second | held still, dimmer (portal 0.7 of its strength, pad 0.6), eased in over about two seconds |
| Blood by character's sparks and wisps (`bloodVisuals.ts`; Binbun's Electric FX off a robot, Hit FX tinted white-grey off a ghost) | at the pack's size and strength (the wisp 0.45 of it, eased in), at most one of each every 60 ms | 0.8 of the size, 0.55 of the strength, eased in over 0.12 s, at most one of each a second (a machine gun on a robot no longer crackles ten times a second); the `flashing` flow's `blood` moment |
| Small splashes (goo blobs, acid bubbles, plasma bolts: `View.splash`, `splashMerge.ts`) | their own small impact (map.splashes), minor, one per shooter every 120 ms within 1.2 m | at most half bright, faded in, at most one every 0.4 s per shooter; the `flashing4` flow's `goostream` moment |
| Goo and acid bursts (`chemBurst.ts`) | pink goo splats, drops and specks; green gas rolling out as the toxic cloud swells in | nothing bright to calm (dull splats and gas, the splash calmed as above); the `flashing3` flow's `chemburst` moment |
| A rank-up's badge (`rankGlow.ts`; Options → Ranks & badges, the kill feed and over the head) | swells to 1.45 × and a soft halo in its colour rises and fades over a second | swells to 1.2 ×, the halo at most 0.3, eased in and out over the second |
| A level-up on the post-match screen (`progressScreen.ts`, after the match only) | the panel's edge warms to gold, a 22 px glow at 0.28, eased in once over 0.9 s | over 1.6 s, the glow 14 px at 0.16 |
| An unlock's card on the post-match screen (`progressScreen.ts`, after the match only) | each eases in (opacity and a 6 px rise) over 0.6 s, one after another; a steady gold edge | over 1.2 s each, 0.6 s apart |
| A scope's surround and shadow (`scopeFeel.ts`; the Sniper Rifle, Railgun, Marksman and Battle Rifle) | the black round the glass comes in at once with the zoom and fades out over 0.1 s; the shadow at the glass's edge slides up to half the glass's radius with a turn or a kick, at 0.94 darkness | it fades out over 0.22 s; the shadow moves at most 0.3 of the radius, at 0.6 darkness, through a quarter-second filter (hard turns left and right barely move it). Its moment: `scope` |
| Power-ups on a body (`powerupGlow.ts`: Overdrive's gold, Phantom's shimmer) | On a person and on a fighter in a creature's skin alike: a creature's glow is laid over its own shine, its eyes, by `content/creatureGlow.ts`, on materials of its own (creatures without a gun share theirs and take none). Overdrive's glow swells and settles at 0.8 Hz between 0.5 and 0.8 of its colour (in twentieths, never a jump); Phantom drifts ±4 % round 12 % seen at 0.6 Hz; no colour cycling. As the body falls a power-up's colour and the spawn shield's blue go out, and a see-through one (Phantom, a cloaked Shade) turns solid (`GameView.asMade`) | Overdrive held at 0.65, Phantom held at 12 %. Its moment: `powerups` |
| Cloud shadows (`cloudLayer.ts`, `cloudShadows.ts`; map format v64) | soft-edged shadows (95 % of the sun's light, 35 % of the sky's) sliding at 1-5 m/s: a point changes by under a fifth of the sun's light a second | edges nearly twice as wide, 65 %: under a tenth a second. Its moment: `clouds` |
| The sniper glint (`scopeGlint.ts`: a sniper scope aimed your way, seen from 18 m) | a small soft point at 0.85, up over 0.15 s; steady, under the bloom threshold | 0.5, up over half a second. Its moment: `glint` |
| Eye adaptation (`eyeAdaptation.ts`: stepping out of a dark room, a dark room opening up) | the exposure eases toward the view's brightness over about a second (0.9 s to light, 1.1 s to dark, at most 2 stops a second), a room lifted up to ×1.45, so the daylight is bright for a moment after a dark room | slower (1.8 s / 2.4 s, at most 1 stop a second), lifted at most ×1.25, and never above the lift of what is in view: daylight is never shown brighter than normal, from the first frame out. Its moment: `eyeout` |
| Heat haze (`heatHaze.ts`: the air over fires, fresh blasts and exhausts) | the frame bent up to 3.2 px in small columns, rippling at up to about 3 beats a second | 0.28 of the speed (under one beat a second) and 0.6 of the bend (at most 1.9 px); a distortion only, nothing brightened. No new moment: `blast`, `oilfire` and the other fire moments play it |

Not changed (nothing flashes there): smoke grenades' haze (already eased), status tints (CSS transitions), the sky (no
storm lightning exists; a storm flash would have to be capped and eased the same way).

Sound captions (docs/AUDIO.md, "Sound captions") are steady text on a dark backing that fades out eased (slower with Reduce flashing on): not a bright moment, so the flicker check has no moment for them.

### The flicker check (e2e flows `flashing` to `flashing5`, `e2e/flicker.mjs`)

`E2E_ONLY=flashing,flashing2,flashing3,flashing4,flashing5 node e2e/run.mjs` (`E2E_FLASH_MOMENTS=arc,blast` records just
those moments, in their flows; a flow with none of them, or a name the check doesn't have, fails instead of passing with
nothing measured). The check is five flows, each some 5 min on CI (a moment is 35-100 s drawn in software),
so a retry fits in a shard; `FLASHING_PARTS` in `e2e/run.mjs` lists each flow's moments by scene, and each flow makes
the scenes its moments need:

| Flow | Night scene | Day scene |
|---|---|---|
| `flashing` | arc, fence, blast | |
| `flashing2` | muzzle, pair, jackpot, fight, rankup, glint | |
| `flashing3` | rain, snow, loot, fixtures, stormown (your own Stormvolt, all three bolts of each burst), swarm (the Swarm Launcher's volleys: the tubes' flames, the rockets, their blasts) | |
| `flashing4` | blood, alarm, goostream, areas | scope, clouds, cloudsun |
| `flashing5` | | shelves, tunnel, lootlight, hitkick, powerups, inside |
| `flashing6` | | clouds, cloudsun, noticed, repulsion, inverter, without uniform buffers (a Mac Chrome user agent) |
| `flashing7` | | water (the sun's glint on moving water: every liquid, lake and river is drawn by the one shader), on High graphics (`dayHigh`: on Low, the flows' default, water is a plain surface; until 2026-12-15 the moment was played on Low and measured only that; on High it measures 0 transitions a second too) |
| `flashing8` | | waterfall, in a scene of its own on High (`fall`, FLASHING_FALL: a map with a terrain has no other ground; standing in the river 8 m below a fall 6 m high and 10 m wide, looking up its white face: the streaks running down it, the churn at its foot) |
| `flashing9` | farblast, stormvolt, lumen | |
| `flashing10` | status, bolts, barrels, oilfire | |
| `flashing11` | shotlight, nailseen (two bots 3 m off with Nailguns, then Stormvolt bursts), fireball, binbunfx, foam (three Barrier Foam walls set and shot to pieces 2.3 m off), mountseen (a bot at a Heavy MG Turret, its barrel ending 2.5 m in front of you) | dusk; and hitmarks (`marks`: hit markers of every kind, 15 a second with kills between them, the whole page as seen) |
| `flashing12` | chemburst, cookoff, pairtp | |
| `flashing13` | | lowhealth, frozen, shelffade, eyeout |
| `flashing14` | emp (an EMP charged at your own muzzle and fired in a dark room, three bursts in two seconds round and before you, halos over a turret and two mines, your own display out for a second) | rewind (Rewind Mines: a bot 3 m ahead sent back, then you 5 m back with the violet edge, one that finds no place, one shot). Measured 2026-12-25: 0 transitions a second, on and off; with the edge made a strong red over the whole view it fails (a red flash). One made white over the whole view does not fail here (one trip is one flash): the unit test `rewindLook.test.ts` keeps the tint weak; and `loadfade` (`cover`, loadingFadeScene): the loading screen's fade into the view of a white wall in the sun, the whole page as seen, held to the limits and to lines A and B with the setting on; and `pausefade` (`cover`, pauseFade): the pause menu opened and closed over the same wall, held to the same and to no frame with a third of the change beside the menu (a cut has all of it) |
| `flashingSplit` | blast, muzzle, swarm, in two views | |
| `flashingSplit2` | arc, fight, in two views | |
| `flashingSplit3` | | lowhealth, turns, in two views |
| `flashingSplit5` | nailsplit, in two views (the first player's Nailgun, seen by the second from 3 m), mountsplit (the first player at a Heavy MG Turret, the second in front of its barrel), rewindsplit (both players sent back twice each by Rewind Mines, in turn, out of the dark into a lit room) | |
| `flashingSplit6` | | a second player sits down in a running match, leaves, and sits down again, on High on Iron Compound (`couch`, couchFlickerScene): every frame from the press on, over the whole screen and in each half, held to the limits and to lines A and B whatever the setting; and no frame may be blank |
| `flashingSplit7` | empsplit, in two views (both players charge an EMP and fire it, two bursts between them, their displays out in turn); hitsplit (`marks`: the hit markers in rapid fire on both players' crosshairs) | |

With the setting on, no single brightening or darkening within 0.25 s may take half of a player's own view by 0.4 of
relative luminance or more with its bright end at 0.7 or brighter (A, a white-out), or 80 % of it by 0.25 or more (B, a
wide fade), however rarely it comes (`WHITE_LIMITS`, `e2e/flicker.mjs`). With it off the same is only logged
(`FLICKER-WHITE` lines).

**The loading screen into the first view.** With the setting on it fades out in 0.8 s (0.35 s off), on a curve no quarter
second of which holds half the change (`ease-out`; style.css `html.calm #loading-screen.ls-out`, `LOADING_FADE_MS`): in
0.35 s, out of near black into Mercy Ward's white corridor on Low, it took 80 % of the view 0.32 brighter, over line B.
**The pause menu.** With the setting on its dimming comes over 0.4 s and goes over 0.5 s, on a layer of its own (style.css
`#pause-dim`; no script: it follows `#pause`). The menu is there from the first frame and the player is back in play from
the first frame after it, HUD at full strength. Cut, as with the setting off, it changed 80 % of Mercy Ward's white
corridor (Low) by 0.26 to 0.30 opening and 0.32 closing, over line B; now by 0.14 and 0.18.
**Respawns and rounds that start** cut straight to the new view and need no easing: every start of the 67 public maps was
counted against that map's dark views (2,096 starts, High and Low, 2026-12-26) and none crosses line A or B in play; Mercy
Ward on Low comes closest, 0.24 of B's 0.25 (docs/coordination/2026-12-26-flicker-starts).

A moment must show it happened: some of the picture (0.3 %) changes between two frames with the setting off. A moment
slow by design (`slow: true`: cloud shadows, which change a point by under a fifth of the sun's light a second) counts
what moved from its first frame to its last instead.
A moment's subject must clear that line by itself, with the camera still: `farblast` (2026-12-19, CI03) pinned you
0.13 m above the ground, so your own prediction fell a tick or two between pins and its correction jolted the camera
mid-recording; the jolt carried the check (0.27-0.45 % off, failing below 0.3 %), and stood on the ground its blasts
49.5 m off read 0.26 % every run. They now go off 35-39 m away, left of the gun, still in the far-blast ramp (25-60 m):
about 1 % off, 0.7 % on. A moment that draws scattered pieces seeds them (`GodotVfx.seedDraws`, which also counts the
effects' shader time and phases from that point), so every run draws the same picture.

**Split screen (`flashingSplit`, `flashingSplit2`, `flashingSplit3`: three flows since 2026-12-12, as one it ran 11 to 15
minutes on CI; docs/SPLIT_SCREEN.md, "Reduce flashing").** The same scenes with two players on the
page (`&seats=2`): the second stands 0.9 m beside you, looks where you look, holds what you hold and fires when you do,
and the limits are measured over the whole screen, both views and each player's own HUD layers in their own box
(`FLASHING_PARTS`' `splitNight` and `splitDay` lists). `turns` is its own moment: the two players hit in turn, five
hits a second between them, each view its own red edge and camera kick (calm in each view, taking turns over the
screen). A new kind of bright moment that a player's own view makes (an overlay, a kick, a flash in the hands) gets
a place there too. Measured 2026-12-11 (SwiftShader, 480x270, setting on): 0 to 1 transitions a second on every
moment, against the limit of 6.

**A new moment goes in the shortest flow** (`e2e/timings.json`): add it to the scene, then its name to that flow's
list in `FLASHING_PARTS` (a moment in no flow fails the check), and to its scene's list in the pinned list of
`tools/ci/test/select.test.mjs` ("the flicker check plays every moment once"): that unit test fails if a moment is in no
flow or in two, so moving moments between flows (to keep each under 400 s, CI03) can't drop or repeat one. Every flow
is mapped wherever the check is (`e2e/flowMap.mjs`, `FLASHING_FLOWS`).

MapMaker makes a night scene with its own edits (two dark rooms, one lit by a red alarm light blinking four times a
second, an Arc Turret, an electric fence); in play the brightest moments are
recorded frame by frame at 30 frames a second of the page's own time (`e2e/frameClock.mjs` freezes the page's clock
and steps it a frame at a time, so a recorded second is a second of play however slowly CI draws), each canvas frame
with the HUD's hurt tint (and a scope's surround and shadow) drawn over it, at 160 × 90:
- an arc fight up close (an Arc Turret locked on you 4.5 m off, your Arc Caster on three bots between you);
- the electric fence (three bots against it 2-4 m in front of you, zapped twice a second each);
- four grenade blasts 3-5 m in front of the camera in 0.8 s;
- a machine gun firing at a wall 3.5 m off in the dark room;
- six pickups' floor glows coming up 2-4 m in front of you at night, as High graphics draws them;
- an oil patch 3.5 m in front of you at night catching fire at its edge, burning and dying down over its last 1.4 s (`oilfire`);
- a rank-up twice, a second apart: a bot's badge 3 m in front swelling and glowing over its head and in the kill feed (`rankup`);
- by day, the low-health warning coming up over white tiles as your health drops to 10 % (`lowhealth`);
- a sniper's glint coming up twice 32 m off at night, the second time through your own scope coming up (`glint`);
- the alarm light in its dark room;
- by day, a sniper scope coming up and going away three times in two seconds over white tiles, then hard turns through it (`scope`);
- by day (its second scene): sprinting out of a lit tunnel and back, and four pickups' glows coming up on white tiles
  (`lootlight`), where the rings must read too: WCAG contrast at least 1.3 on average over each ring with the setting
  on (`lootRingContrast`: the pickups' models hidden, the frame with the glows against the frame without).
- by day, two launcher blasts at your feet a second apart, the camera inside their fireballs and smoke (`inside`).
- by day, three seconds deep in the tunnel (the eye opens up to it), then a turn and a sprint out past the portal's
  headwall into the sun, standing in the daylight at the end (`eyeout`; eye adaptation: off, bright for a moment; on,
  never above normal). "Out" is where the camera is, read with the lift that frame drew (not where the walk puts you:
  the camera trails that by some 0.75 m, a frame more or less with the match's timing).
- by day, walking away from a row of ten stocked Shop Shelves, 22 m to 50 m, and back, their far looks dithering in
  and out (`shelffade`, below: "No pop: props between their far and near looks").

The measure is WCAG 2.3.1 ("Three Flashes or Below Threshold"), the way photosensitivity analysers apply it:
- relative luminance per pixel; a frame's change is the largest change at least **a quarter of the screen** made
  (brightening or darkening), counting only pixels whose darker state is **below 0.8**;
- same-way changes add up over frames; reaching **0.1** is a transition (a fade over several frames counts once);
- a flash is a pair of opposing transitions: **more than 3 flashes in any second (more than 6 transitions) fails**;
- the same on red saturation ((R − G − B) × 320 in linear light where R / (R + G + B) ≥ 0.8; a change of 20 is a
  red transition), and **a quarter of the screen turning saturated red within 0.25 s fails at once**.

With the setting on every moment must pass; the same moments with it off are measured and reported as numbers only.
The flow writes frame strips (every 4th frame) and the numbers to `e2e-artifacts/` (`flashing-<moment>-<on|off>.png`,
`flashing-<night|day>-<the flow's first moment>.json`). A new effect that can fill a large part of the screen gets a moment here (CLAUDE.md, "Accessibility").

## Camera shake, toggle aim and controller vibration (next to Reduce flashing)

Three more settings sit beside Reduce flashing, in **Options → Accessibility** and the pause menu's **Settings →
Accessibility**; saved in this browser (`tiletrigger.combat`, `game/combatPrefs.ts`) and applied at once in a running
match (GUNPLAY_SPEC §42).

| Setting | Default | What it covers |
|---|---|---|
| **Camera shake** Off / Reduced / Full | Full | Every movement of the view that isn't your own aim, all in `game/cameraShake.ts`: blasts and vehicle crashes near you, the jolt of a heavy round leaving the barrel (revolver, slamming rifles, shotguns; automatics never shake), the hit kick when you're struck (`hitKick.ts`), and the gentle roll as you lean or ride a zipline (that roll is also off with the system's reduce-motion setting). Reduced keeps 35 %, Off none. The weapon's mechanical recoil and a scope's sway move your real aim, so they stay (fairness). There is no landing jolt. A unit test fails if a new `view.shake` call doesn't take its amount from `cameraShake.ts`. |
| **Aim** Hold / Toggle | Hold (Toggle on a phone or tablet) | Mouse, X, a controller's LT, touch's Aim. Toggle: one press aims, the next stops. It lets go when you sprint (Shift, L3, touch's Sprint; not with a scope or optic in hand, where Shift holds your breath), change weapons, get in a vehicle, die or leave play. A reload keeps it: the sights come back up when it ends (as in most shooters). A melee heavy swing and a pair's second trigger are always held. |
| **Controller vibration** on / off, strength 10-100 % | On, 70 % | Light rumble on firing (a buzz a round for automatics, a thump for heavy shots), hits taken, and blasts and crashes near you; only a controller in use rumbles (`game/rumble.ts`). The Gamepad API's dual-rumble `vibrationActuator`, else the older `hapticActuators` pulse; where neither exists the row is hidden and nothing happens. |

None of them adds light or flicker, so the flicker check is unchanged.


## Colour vision (team colours that stay apart, and team symbols)

Teams used to be told apart by colour alone (owner, 2026-11-19). Two things fix that:

**Options → Accessibility → Colour vision** (`game/colourVision.ts`, the setting; `game/teamColours.ts`, the colours):
Default, **Red-green** (deuteranopia, protanopia) or **Tritanopia** (blue-yellow). Default keeps each team's own colour
(the map's factions, the host's Team colours, else the palette's: Embers orange, Tide blue). The safe settings give the
teams, in team order, colours chosen for that colour vision, in place of the map's or host's (Grand Marquee's red and
yellow, an outpost's red and green). The match reads it as it starts (`visionTeams` where session.ts makes the
match's teams, and the vehicles' team paint in mountState.ts), so the HUD, minimap, kill feed, scoreboard, flags,
hills, forts and vehicles all take the same colours. Saved in this browser (`tiletrigger.colourVision`; Options saves
it through `game/colourVision.ts`, so the next match has it); signed in, also on the account (the profile's `prefs`, as Sound captions: Options saves it there, and `game/prefSync.ts` brings this browser in step as a match
starts). Changes apply from the next match.

| Setting | Team 1 | Team 2 | Teams 3-8 |
|---|---|---|---|
| Red-green | orange `#f0901e` | blue `#2f7fe8` | pale cyan, brown, grey, slate, peach, sky |
| Tritanopia | raspberry `#e8306a` | teal `#20b0c8` | yellow, slate, pale cyan, grey, orchid, purple |

The gaps are checked by simulation (`game/colourSim.ts`: Viénot 1999 for protanopia and deuteranopia, Brettel 1997
for tritanopia, the DaltonLens sRGB matrices; CIEDE2000), in `packages/client/test/colourVision.test.ts`:

| Pair | Normal | Protanopia | Deuteranopia | Tritanopia |
|---|---|---|---|---|
| Red-green: orange / blue | 54.9 | 66.0 | 72.4 | 56.9 |
| Tritanopia: raspberry / teal | 70.7 | 27.9 | 38.1 | 67.4 |
| Default palette: Embers / Tide | 47.5 | 54.8 | 62.7 | 59.9 |
| For comparison, a red / green pair (`#d04a3a` / `#5cc77a`) | 66.3 | 30.5 | 16.0 | 56.0 |

About 2 is just noticeable; past 20 two colours read apart at a glance. With four teams the closest pair is still past
20 under the setting's own simulation; with eight, past 12, and the symbols carry the rest.

**Team colours on the HUD** (SCORE-INK, 2026-12-27; `game/teamInk.ts`): a host may type any team colour, and a dark one
left the score's digits near-black on it and the team's mark dark on dark. Two rules, by WCAG contrast. On a team's
colour (the score's plate, a minimap square) the ink is the HUD's dark one where it stands at 4.5 : 1, else white, else
(the few middling colours neither reaches) black. In a team's colour (names, symbols, the flag, hill and round lines,
markers, the strip for three and four, the scoreboard, the kill cam, the result) the HUD writes in that colour where it
stands at 3 : 1 on the HUD's dark ground, else in a lighter shade of it, mixed with white to 4.5 : 1 (some marks stand over the world with no panel behind; the one under the score's plate then has its name's shadow too). `Hud.setTeams`
and `ModeHud` make the shades once, so a new line takes `team.color` and is right; `team.plate` is the colour picked, for
plates and for what stands in the world (flags, outlines, bodies). A colour that could be read already is not touched:
of the palette only Crimson's digits change (dark ink stood at 4.1 on it, white at 4.6). Held over every colour Match
Setup offers, the shipped maps' teams and a grid through all others by `packages/client/test/teamInk.test.ts`.

**Team emblems** (owner, 2026-12-14; Custom match teams part 2): a team playing as one of the 22 team
identities (shared `content/teamIdentities.ts`: the owner's 20, then Grove `#00a569` GRV and Coral `#ffa5b4` CRL, added
2026-12-21 for colour vision; Match setup's Random, or the name typed in full) wears that identity's
emblem as its symbol, wherever the symbol shows (kill feed, scoreboard, score bar, the name of whoever you hit, kill
cam, minimap, objective lines): `teamSymbols.ts` reads the match's `MatchRules.teamEmblems` (`setTeamEmblems`, as the
welcome arrives). The emblems are our own drawings (client `game/teamEmblems.ts`): one flat silhouette each in a
100 × 100 box, filled paths (even-odd holes) and a few thick round-capped strokes, in the team's colour, no thin lines
or detail that a letter-sized symbol would lose; the same paths draw on the minimap's canvas (Path2D). They keep the
symbols' rules: drawn in the team's colour as the setting shows it, shape alone telling the teams apart; Match setup
shows them on a dark plate so the white Wraith reads on either theme. Its three-letter tag stands in for the name where
space is tight: the kill feed (beside each name), the scoreboard with five teams or more or under 640 px (the name on
hover), a phone's score bar. A team without an identity keeps its plain symbol and its name. Picture:
`docs/pictures/team-names-emblems-vs-reference.jpg` (at 84, 24 and 14 px, on dark and light, beside the owner's
reference); Grove's and Coral's: `docs/design/team-colours/2026-12-21-b/emblems-*.png`.

**Grove and Coral** (RECUR-TEAMS-a, owner chose option B, 2026-12-21; the study is
`docs/design/team-colours/2026-12-21-recur-teams-a.md` on branch `proto/team-colours`): with the 20 alone, Random
teams could not give seven teams colours that read apart under the red-green views (no such set exists), nor seven
under tritanopia without leaving a card nothing clean to roll to. The two were picked by a search for the colours that
add the most clean matches, each at least ΔE 15 from all 20 in normal vision (no near-twins), contrast at least 3.70 on
the emblem plate, and not grey; they are in no close group. With them, Random teams at six and seven teams is clean in
every Colour vision setting (no close draw, every card a clean Random of its own; 400 draws a size, client
`teamIdentities.test.ts`). Eight teams with a setting on still leaves many cards only the furthest-one fallback (in the
study about 64% of cards red-green, 62% tritan; 0.5% of tritan draws close). Grove's leaf, Coral's branching coral and
the setup screen at 7 and 8 teams in each setting: `docs/design/team-colours/2026-12-21-b/` (README there).

**Team symbols, always on, whatever the setting** (`game/teamSymbols.ts`): ▲ ● ■ ✚ ⬢ ✖ ○ ▼ in team order (no ★ or
◆, which the scoreboard's leaders wear). Drawn as a small inline SVG in the text's colour beside the team colour: on
kill feed names, the scoreboard's team headers and rows (the row's dot becomes the team's symbol), the score bar's
team boxes, the name of whoever you hit, the kill cam's "Killed by", and the objective lines (a flag's team, the hill's
holder, Elimination's counts); on the minimap and the whole-map view teammates (and a UAV's enemies) are their team's
symbol, kept upright as the map turns. Over heads the markers already differ by shape (an ally's diamond, an enemy's
downward triangle). Free-for-all names have none.

Neither part adds light or movement, so the flicker check is unchanged. The e2e flows `colourvision`, `colourvision2` and
`colourvision3` (a setting each: Default with the option's own check, Red-green, Tritan; e2e/run.mjs
`COLOURVISION_PARTS`) set the option, play Grand Marquee's Team Deathmatch and check the colours and symbols; `E2E_DSF=2` makes its
pictures (`colourvision-<setting>.png`) sharp.
