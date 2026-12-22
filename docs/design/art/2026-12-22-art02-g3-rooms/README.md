# ART02-G3: the neutral study houses, outdoors and indoors (lane A, 22 Dec 2026)

The owner picked look D (jade band `core.jade_band`, damp foot, cornice) for the Jade Empire look only. GPT's master
list asks: "A and B should compare the same ivory wall at 6 and 18 m and the interior on the corrected build. This
selects the look only. Style activation, a new editor capability, publication and deployment remain separate."

This folder is lane A's part: one player, pictures, and what can be read in them. Lane B's own comparison (two
players, seat orders, costs, memory) is separate and is not repeated here. Nothing here switches a style on. Nothing
was committed. The houses are neutral boxes: one room, a window, a door, an arch.

## In short

1. **Look D reads at 6 m and at 18 m, on ochre and on ivory, on all three presets.** Band against the wall under it
   (WCAG contrast): 1.86 on ochre and 2.28 on ivory on High; 1.56 to 1.74 and 1.90 to 2.12 on Medium and Low.
2. **The damp foot is 27 % darker than the same wall's plain foot on ochre and 25 % on ivory**, at both distances, on
   every preset.
3. **The pale stripe over a wall without a cornice belongs to the ochre house only**: its roof slab's edge is 41 grey
   levels lighter than the wall (its roof role has no tint). On the ivory houses the edge is the wall's tone (+0.3).
   A cornice covers the edge in every house.
4. **Sun slit: no line is left on High or Medium. Dots are left.** With the fix's strips off (the control, on the
   same build) look D and a cornice alone both let a line of sun onto the floor 1.65 m in from the south wall, on
   High and on Medium. With the strips on (as shipped) the line is gone at every stop. What stays where the line was:
   on High dots up to 6 cm long, 14 to 22 grey levels over the floor (20 dots in 9 of 12 pictures); on Medium dashes
   12 to 31 cm long, 36 to 42 over the floor (7 in 5 of 9 pictures). The fix's own write-up names no dots in these
   houses and checked them on High only. On Low there are no sun shadows and no line.
5. **Indoors the band runs round the room under the ceiling and nothing is broken.** It is dim there: contrast 1.20
   to 1.60 on High, 1.08 to 1.40 on Medium, 1.08 and 1.24 on Low.
6. **Faults seen** (all small, listed below): the doorway's frame hides the band's lower third over the door; the arch
   cuts the band in the middle of a repeat and carries none over its head; the pattern slips 3 cm at one joint; the
   damp foot's top ledge shows as a dotted bright line on a wall in shade; a dark dash at one wall joint at 18 m; two
   single pale pixels on the seam under the cornice's cap.
7. **Trim boxes per house**: plain 0, cornice alone 20, look D 90 (band 22, damp foot 48, cornice 20).
8. **The hour matters.** This map and lane B's play at hour 12.25. A map that sets no hour plays in a lower sun from
   the south-east, and looks different (sheet 13). The fixture's map had no hour before today's change, so the first
   sheets of 04:36 UTC were in that light.

## Looked at by this session's lead (18:55 to 19:10 UTC)

All 13 sheets in their final form, and the text against them. Nothing in a sheet contradicts the text. Three things a
reader may trip over, checked:

- **The dark slab at the right edge of the four "inside, looking north" pictures** (sheets 04 and 05) is the door's
  own leaf, standing open. A building's door opens by itself when someone is near (`auto`), and the eye stands 1.6 m
  from it at that stop. At the other indoor stops, 4.5 m and more from the door, it is shut. It is in the plain houses
  and the look D houses alike.
- **On Low at 18 m the window shows a pale panel** (sheets 06 and 07, right column). That is the room behind it, lit
  because Low draws no sun shadows. The plain houses show the same panel (the raw pictures `low-far-q0` and
  `low-far-j0` beside `low-far-q3` and `low-far-j3`); on Medium and High no house does. It is Low's, not the trim's.
- **"Ivory" is not white here.** Tint `#f1dab2` under this sun reads as a pale sand colour: wall grey 179 against the
  ochre wall's 159 at 6 m on High. The two walls are nearer each other than their names suggest, which is why the
  band's own pale ground nearly vanishes into the ivory wall (3.2 grey levels) and stands off the ochre one (22.4).

**One number recounted.** The band against the wall under it, from four raw pictures with a cruder cut of my own
(the picture script's own outlines, edge rows and the stretch over the door included): 1.93 on ochre and 2.36 on
ivory at 6 m, 2.09 and 2.56 at 18 m, against this write-up's 1.86 and 2.28. The same order and the same direction;
the difference is the cut, not the picture. The other tables were read against the sheets, not recounted.

What the owner's indoor review can take from this folder: sheets 01 to 03 (the three walls, outdoors and indoors),
04 and 05 (the rooms, plain beside look D), 06 and 07 (the three presets) and 13 (the two lights). Sheets 08 to 12
are enlargements that carry the faults list.

**The study styles are gone again.** The throwaway styles and the map were taken out of their worktree at 19:26 UTC
(`node tools/proto/art02-g3-fixture.mjs off`); they were never committed. "To repeat" below turns them on again.

## Commit, build, settings

- Commit: main `104c7b02db27f254dccbd98895258420a570ce60` (TRIM-SUN-SLIT, `e6dba73ca`, is in it) plus the picture
  fixture, in the worktree `/home/user/wt/g3`. Nothing committed. **The fixture is left ON there and the build is in
  place** (`/home/user/wt/g3/BUILD_READY` names the houses it holds).
- Build: `/home/user/bin/heavy pnpm build`, finished 22 Dec 2026 16:06 UTC ("built in 4m 2s", exit 0). Map chunk
  `packages/client/dist/assets/art02_g3-C6OMc-Y3.js`. The page says the map holds 602 trim boxes; the count from the
  shared code says 602.
- **Software rendering** (SwiftShader: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`,
  Chromium from `/opt/pw-browsers/chromium`). Hardware is not measured.
- 960×540, one player, `?test=1&seed=1&god=1&offline=art02_g3&gamemode=core.tdm&bots=1&seats=1`. Weather and clouds
  off, the HUD, the weapon and the characters hidden. Render scale "sharp", frame cap off.
- The eye's exposure is settled before each picture (`view.eye.settle`) and written beside it. It is the same at the
  same stop in every house and in both lights: 1.1124 at 6 m, 1.0792 at 18 m and at `corner`, 1.1949 at `inside`,
  1.2478 at `out` and `heads`, 1.3125 at the other indoor stops.
- Presets, as the scene reports them:
  - **High**: cascaded sun shadows (`CascadedShadowGenerator`, 2048, 3 cascades, normal bias 0.014, bias 0.001),
    ambient occlusion, bloom.
  - **Medium**: one sun shadow map in a box that follows the player (`ShadowGenerator`, 2048, the same biases).
  - **Low**: no sun shadows.
- The sun-slit fix (`packages/client/src/game/sunSkirts.ts`): strips that exist in the shadow map only. The scene
  holds 1 strip mesh of 2,462 triangles on High and on Medium, none on Low. With `?perfoff=sunskirts` it holds none:
  that is the control, on the same build.

## The hour, and where the sun stands

The map sets `timeOfDay: 12.25`, `dayCycle: 0`, as lane B's map does. Every picture here is at that hour unless it
says "no hour set" (sheet 13 only).

| | hour 12.25 (this map, lane B's map) | no `timeOfDay` in the map |
|---|---|---|
| what the game does | the sun of that hour (`sunAt`) | `mapTimeOfDay()` gives nothing: the sky's own fixed light (`presetDirection`) |
| sun's height | 61.87° | 43° |
| sun stands | 3.75° west of south (bearing 183.75°) | south-east (bearing 126.87°) |
| light travels (east, up, north) | (0.031, −0.882, 0.471) | (−0.585, −0.682, 0.439) |
| walls lit from outside | south (light meets it at 28.07°); west at a grazing 1.77° | south (26.03°) and east (35.81°) |
| walls not lit | east, north | west, north |
| strengths (sky's table) | sun 0.75, sky light 0.85, sun colour #fff4e0 | the same |

The scene reads back at hour 12.25: sun direction (0.0308, −0.8819, 0.4705), intensity 1.2, sky light 0.68. With the
hour taken out of the served map: (−0.5851, −0.682, 0.4388), the same strengths. The numbers above are also in
`counts.json` (`sun`) and `sun.txt`.

**A map that sets no hour looks different** (sheet 13: ochre, High, plain and look D at 6 m and inside). The sun is
lower and in the south-east. The house's shadow falls to the north-west and shows left of the house at 6 m. The east
wall is sunlit too. Indoors the sun through window, door and arch falls in long slanted patches, one of them on the
west wall. In numbers (no hour set, with hour 12.25 in brackets):

- south wall at 6 m: 150.1 (158.6);
- band against the wall under it: 54.0 grey levels, contrast 1.70 (61.3, 1.86);
- damp foot against the plain house's foot: 27.8 % darker (27.3 %);
- roof slab's pale edge over the plain ochre wall: +47.3 (+41.2);
- the band's top 12 cm, in the cornice's shadow: 86.1 (78.5);
- indoors, the west wall's middle: 66.8 (54.4); the east wall's: 42.9 (43.5).

So look D reads in both lights; the band stands out a little less with no hour set. Only j0 and j3 were pictured in
that light, on High, at `near`, `inside`, `floorS`, `inE`. The fixture's map set no hour before this helper added
one, so the first sheets of 04:36 UTC were in that light.

## Houses and styles

One row of 15 identical houses, 40 m apart, west to east. A house: floor slab 12 × 8 m; walls 3.5 m high and 0.5 m
thick; the room is 11 × 7 m inside; the south wall is three 4 m pieces: a window (2.6 m wide, 0.9 to 2.5 m up), a
door (3 × 3 m, style `oak`: a plank door with 2 cm between the planks; it swings open when the player stands close)
and an arch (2.5 m wide, 3.4 m high); roof slab from 3.5 to 4.0 m; parapet to 5.0 m with a coping. 21 parts.

Roles of each wall colour (`content/styles/proto_g3_*.json`, written by the fixture, never committed):

| key | name used here | stone (wall) | roof | trim (cornice, coping) | floor, paving |
|---|---|---|---|---|---|
| j | **ochre** (the Jade Empire study's wall) | `core.plaster` #e8c078 | `core.plaster`, no tint | `core.pbr_limestone` | `core.pbr_limestone` |
| q | **ivory house as lane B has it** | `core.plaster` #f1dab2 | `core.plaster` #f1dab2 | `core.temple_sandstone` | `core.sandstone_tiles` |
| p | **ivory wall, Jade Empire trim and floor** | `core.plaster` #f1dab2 | `core.plaster` #f1dab2 | `core.pbr_limestone` | `core.pbr_limestone` |
| t | ivory tile wall (in the build, not pictured) | `core.white_tiles` #ffeec7 | `core.white_tiles` #ffeec7 | `core.pbr_limestone` | `core.pbr_limestone` |

All: wood `core.cedar`, metal `core.brass`, facade `temple`, door `oak`, glass `none`.

**The two ivories.** `q` is exactly lane A's first `ivoryPlaster` roles, which is lane B's `ivory` (their
`proto_jd_i0`, `ic`, `id` on `origin/proto/as-b5-jade-d` at `30d71b2ef`, read with `git show`, not checked out): the
lanes' ivory pictures can lie side by side. `p` changes one thing against the ochre house: the wall's colour (and the
roof's with it). Which ivory a sheet shows is in the table of sheets below and in every cell's label.

Versions of each wall: `0` plain; `c` cornice alone (`cornice: { role: 'trim' }`); `3` look D
(`frieze: { material: 'core.jade_band' }`, `damp: { role: 'stone' }`, `cornice: { role: 'trim' }`). Also in the
build, not pictured: `j1` (band alone), `j2` and `p2` (band and damp foot, no cornice), `t0`, `tc`, `t3`.

Style ids in the build: `proto_g3_` + `j0 j1 j2 j3 jc p0 pc p2 p3 t0 tc t3 q0 qc q3`, in this order from the west
(a house's door stands 2 + 40 × its place m east, the first house's place being 0). `proto_g3_j0` and `proto_g3_j3`
mean what they meant this morning and stand where they stood (first and fourth house). Four more style files of
this morning's fixture are still written by the fixture; no house uses them and nothing of them is pictured.

Look D's boxes on one house, from the shared code (`packages/shared/src/editor/buildingTrim.ts`):

- Band: 3.004 to 3.496 m up, 3 cm proud of the wall, outside and inside. Outside 37.576 m in 11 boxes, inside 35.5 m
  in 11 boxes.
- Damp foot: outside only, to 0.6 m up, 1.2 cm proud, full shade to 0.42 m and three 6 cm steps above. 48 boxes on
  12 wall pieces, 138.016 m.
- Cornice: a lower band 3.5 to 3.84 m (10 cm proud) and a cap 3.84 to 4.04 m (21 cm proud), before the roof slab's
  edge. 20 boxes, 81.152 m. It runs on over the arch.

## Stops

Per house, from the door's middle on the south wall's outer face. East is +, north is into the house. The eye is
1.62 m up. Yaw 0 looks north. The full list per house is `stops.json` (the fixture's, a copy) and `stops-extra.json`
(two more, this helper's).

| stop | the eye stands (east, north) | looks | pitch | shows |
|---|---|---|---|---|
| `near` | −1, −6 | north | 0.14 | 6 m from the south wall: window, door, arch, the band over them |
| `far` | 0, −18 | north | 0.02 | 18 m from the south wall: the whole front |
| `inside` | 0, +6.6 | south | 0.2 | inside by the north wall, looking at the door (asked at +7.2, the game stands the player at +6.6) |
| `inN` | 0, +1.6 | north | 0.2 | the north wall's inside, its top, both top corners |
| `inE` | −1, +4 | east | 0.2 | the east wall's inside, its top, both top corners |
| `inW` | +1, +4 | west | 0.2 | the west wall's inside, its top, both top corners |
| `out` | +1, +6 | south | 0 | looking out through the arch; the door is shut |
| `heads` | +2, +4.5 | south | 0.35 | the band at the door's head and the arch, from inside |
| `win` | −4, +4.5 | south | 0.3 | the band over the window, from inside |
| `floorS` | −2.5, +4.5 | south | −0.35 | the floor west of the door, where a line of sun through the south wall's top falls |
| `corner` | −10, −5 | north-east (yaw 0.6747) | 0.2 | the south-west corner from outside, 6.4 m away; the west wall is in shade |

The inside faces of all four outside walls near the ceiling: south at `inside`, `heads`, `win`; north at `inN`; east at
`inE`; west at `inW`. Looking out through door and arch: `out`.

At `inN` the player stands 1.1 m from the door and it swings open: its leaf shows at the picture's right edge and
does not stand the same in two takes. Those columns (from 830) are left out where two `inN` takes are compared.

## What was pictured

169 pictures, 960×540 PNG, each with a `.json` (camera, stop, scene, exposure).

| what | houses | stops | presets | pictures |
|---|---|---|---|---:|
| the must-haves | j0 jc j3, q0 qc q3 | near, far, inside | High, Medium, Low | 54 |
| the ivory wall, Jade Empire trim and floor | p0 pc p3 | near, far, inside | High | 9 |
| the rooms | j0 j3 q0 q3 (and jc at inN, inE, inW) | inN, inE, inW, out, heads, win | High | 27 |
| the floor; the corner | j0 jc j3 q0 q3 at floorS; j0 j3 q3 at corner | | High | 8 |
| the rooms | j0 jc j3 q3 at inN, inE, inW, floorS; q0 at inE, inW, floorS | | Medium | 19 |
| the control (strips off) | j0 jc j3 q3 | inside, inN, inE, inW, floorS | High, Medium | 40 |
| no hour set | j0 j3 | near, inside, floorS, inE | High | 8 |
| no hour set, the control | j3 at inside, floorS, inE; j0 at inside | | High | 4 |

Not pictured: j1, j2, p2, t0, tc, t3 (in the build).

## The sheets

Each is a JPEG under 500 KB. Every one was looked at before this was written.

| sheet | shows | which ivory |
|---|---|---|
| `g3r-01-ochre.jpg` | ochre: plain, cornice alone, look D at 6 m, 18 m, inside (High) | – |
| `g3r-02-ivory-lane-b.jpg` | the same three for the ivory house as lane B has it | q |
| `g3r-03-ivory-wall.jpg` | the same three for the ivory wall with Jade Empire trim and floor | p |
| `g3r-04-ochre-rooms.jpg` | ochre, plain beside look D at six more indoor stops (High) | – |
| `g3r-05-ivory-rooms.jpg` | the same for the ivory house as lane B has it | q |
| `g3r-06-d-presets-ochre.jpg` | look D on ochre: High, Medium, Low at 6 m, 18 m, inside | – |
| `g3r-07-d-presets-ivory.jpg` | look D on ivory: High, Medium, Low at 6 m, 18 m, inside | q |
| `g3r-08-wall-top-2x.jpg` | the wall's top at 6 m, enlarged 2×: plain, cornice alone, look D | a row each: ochre, q, p |
| `g3r-09-foot-3x.jpg` | the wall's foot at 6 m, enlarged 3×: plain, look D | a row each: ochre, q, p |
| `g3r-10-far-3x.jpg` | the front at 18 m, enlarged 3×, with look D in greyscale | a row each: ochre, q, p |
| `g3r-11-sun-slit.jpg` | the line of sun at hour 12.25: strips off, on, plain house, difference; what is left | ochre; one row q |
| `g3r-12-joins.jpg` | band at the door, the arch, the window, the corner; the small faults | ochre and q |
| `g3r-13-two-lights.jpg` | hour 12.25 beside no hour set, at 6 m and inside; the control in that light | ochre only |

18 m cells are the middle of the picture pixel for pixel. Other whole pictures are scaled down (2/3 or 1/2, said in
the cell). Enlargements say their factor. Raw pictures are in scratch:
`/tmp/claude-0/s/846626614838/scratchpad/g3-rooms/raw/`.

## Findings

All numbers are grey levels (0 to 255) of the finished picture, the mean over a region of the wall found by
projecting the house's own measurements through the camera (`art02-g3-rooms-measure.py`; its projection agrees with
the page's to 0.05 px). "Contrast" is the WCAG contrast ratio of the two regions' mean luminance. The full tables
are in `numbers.md`.

### 1. Sun slit indoors

Asked: is any line of sun left along a frieze or cornice on High or Medium? Answer: **no line; dots are left.**

How it was measured. The same stop was pictured twice on the same build: with the strips (as shipped) and with
`?perfoff=sunskirts` (the control). Only the room's own faces are counted, not what shows through window, door and
arch. "Darkened": pixels 8 grey levels or more darker with the strips on. What is left was found by laying the look
D house on the plain house whose floor is pixel for pixel the same (j3 on j0, p3 on p0, q3 and qc on q0).

**The control: the line comes back** (sheet 11, first column).

- Where: on the floor, 1.62 to 1.68 m in from the south wall's inner face (the middle half of its pixels) on High. A
  ray through the corner where the cornice cap's top (4.04 m) meets the parapet lands 4.04 × 0.4705 / 0.8819 − 0.5 =
  1.655 m in. It runs the room's whole width but for the stretch before the door (from 1.5 m west to 1.75 m east of
  the door's middle). Nothing on the walls or the ceiling. Nothing at `inN`: the line's place is not in view there.
- **High**, floor pixels darkened, j3 / jc / q3: `inside` 1,800 / 1,786 / 1,814; `floorS` 2,992 / 3,023 / 2,993; `inE`
  794 / 802 / 795; `inW` 932 / 962 / 1,015. Most: 47 to 50 grey levels. The line stands over the floor 9 to 15 cm
  beside it by 36.3 to 41.4 (j3), 39.9 to 41.0 (jc), 42.4 to 49.8 (q3). With the strips on that measure reads 2.6 to
  4.1 (j3), 3.0 to 3.7 (jc), 9.4 to 13.0 (q3), and the plain house's floor reads the same (2.6 to 3.8; 9.5 to 12.8):
  what is left there is the floor's own pattern.
- **Medium**: not a line but a row of soft dashes about 0.5 m long with 0.5 m between, 1.59 to 1.71 m in. Floor pixels
  darkened, j3 / jc / q3: `inside` 1,545 / 1,609 / 1,688; `floorS` 2,942 / 2,209 / 2,438; `inE` 896 / 617 / 586; `inW`
  906 / 1,051 / 1,113. Most: 42 to 47. Mean over the floor beside it, dashes and gaps together: 18.0 to 26.3 (j3),
  17.7 to 23.4 (jc), 27.4 to 30.4 (q3). At the line's ends 5 to 11 pixels on the east and west walls.
- **A cornice alone opens the line** just as look D does (jc). Lane B's trace said so.
- **The plain house** has no line. The strips do take away one short streak there too, at the window's east side.
  On High it is 8 cm wide, 0.12 to 0.47 m in from the wall: 33 pixels at `inside`, 87 at `floorS`, 155 at `inW` (up
  to 42 grey levels). On Medium: 29 at `inside`, 322 at `inW`, none at `floorS`.
- **Why not before the door.** Not traced. By geometry the ray leaves the wall's inner face 3.10 m up at this hour,
  and the doorway's frame (its head 3.0 to 3.16 m up, 6 cm proud) stands in its way there. With no hour set it leaves
  3.26 m up, over the frame, and there the line does run on before the door.

**As shipped (strips on): the line is gone** on High and on Medium at every stop (sheet 11, second column). In all 40
pairs no pixel of the room's faces is 8 or more grey levels brighter with the strips on (the most: 5.1 on High, 1.0
on Medium). So the strips add no light, and nothing else differs between two takes.

**What is left: dots, where the line was** (sheet 11, last two rows). Counted: floor pixels within 15 cm of the
line's place that are 6 or more grey levels brighter than the plain house's floor, grouped into dots.

| preset | pictures with the line's place in view | of them with dots | dots | each | most over the plain floor |
|---|---:|---:|---:|---|---:|
| High | 12 | 9 | 20 | up to 6 cm long, 3 to 35 pixels | +13.7 to +22.1 |
| Medium | 9 | 5 | 7 | 12 to 31 cm long, 32 to 274 pixels | +35.8 to +41.7 |
| Low | 3 | 0 | 0 | | |

- High, ochre look D (j3): 3 dots at `floorS` (5.05, 3.09 and 2.25 m west of the door's middle; 6 cm each; +20.1,
  +22.1, +22.0), the same three at `inW`, two of them at `out`, none at `inside` and `inE`.
- High, ivory look D as lane B has it (q3): 1 at `floorS` (+19.4), 1 at `inside` (+19.9), 2 at `inW`, 3 at `out`, none
  at `inE`. Ivory wall (p3): 1 at `inside` (+17.1). Ivory cornice alone (qc): 4 at `inside` (+19.4 to +22.0).
- Medium, j3: 2 dashes at `inside` (17 cm each, +39.9 and +38.9), 1 at `floorS` by the west wall (31 cm, 274 pixels,
  +41.7), none at `inE` and `inW`. q3: 1 at `inside` (18 cm, +41.6), 1 at `inW` (12 cm, +35.8), none at `floorS` and
  `inE`. qc: 2 at `inside` (17 and 18 cm, +41.4 and +41.6).
- On High a dot is about half as bright as the line was. On Medium a dash is as bright as the control's dashes: it
  is one dash of the row that stayed.
- It is one-sided: 1,068 pixels where the house with trim is brighter, none where the plain house is. So the dots
  are not the floor's pattern and not noise.
- Their places differ from house to house and between some stops, and repeat between others. Neighbouring dots on
  High are 0.84 m apart (four pairs), 1.13 m (one) or 1.95 m (two). They are not at the joins of the wall's pieces
  (2 m west and east of the door's middle), but for one of qc's.
- Not measured: what is left in the ochre house with a cornice alone (jc). No plain house has its floor's pattern at
  the same place. One dot shows in its picture (sheet 11, second row, second column).

**With no hour set** (sheet 13; j3 and j0, High only). Strips off: the south wall's line falls 2.08 to 2.12 m in
(a ray gives 2.099), from the west wall to 2.75 m east of the door's middle, with no gap before the door, and climbs
the west wall (1,305 pixels at `inside`, 4,242 at `floorS`, within 6 cm of the ray's line; 25 to 26 grey levels over
the wall on average, 57 to 61 at most). A second line comes through the east wall's top: 2.94 to 3.00 m in from the
east wall (a ray gives 2.966), from 2 m north of the south wall to the north wall and up it (2,983 floor pixels and
1,157 on the north wall at `inE`). Pixels darkened by the strips: 12,064 at `floorS`, 4,315 at `inE`, 4,298 at
`inside`. Strips on: both lines are gone; no pixel is 8 or more brighter (the most: 5.6). Left: **one dot on the west
wall**, 0.65 to 0.71 m north of the south wall and 2.16 to 2.24 m up, 12.8 and 13.6 grey levels over the plain
house's wall (16 pixels at `inside`, 54 at `floorS`). No dot on the floor. Along the edge of the arch's own sun the
two houses differ both ways (up to 65 pixels one way, 166 the other): the patch's edge drawn a pixel apart, not the
line. In the plain house the strips take away 51 pixels of the window's sun on the west wall (up to 31).

### 2. Outdoors, 6 m and 18 m, ochre against ivory

**The band.** On screen it is 24.7 px high at 6 m and 8.6 px at 18 m; one repeat of its pattern is 27.6 px and
9.4 px. At 18 m the stepped shapes are still told apart (sheet 10, 3× and greyscale).

| picture | wall under the band | band (mean) | band darker by | contrast |
|---|---:|---:|---:|---:|
| High, 6 m, ochre (j3) | 156.5 | 95.2 | 61.3 (39.2 %) | 1.86 |
| High, 6 m, ivory as lane B has it (q3) | 175.7 | 95.2 | 80.6 (45.9 %) | 2.28 |
| High, 6 m, ivory wall, Jade Empire trim (p3) | 175.5 | 95.0 | 80.5 (45.9 %) | 2.28 |
| High, 18 m, ochre | 150.1 | 95.9 | 54.1 (36.1 %) | 1.86 |
| High, 18 m, ivory (q3) | 169.0 | 96.0 | 73.0 (43.2 %) | 2.28 |
| High, 18 m, ivory wall (p3) | 169.1 | 96.0 | 73.1 (43.2 %) | 2.27 |
| Medium, 6 m, ochre / ivory (q3) | 144.3 / 161.8 | 94.9 | 49.5 / 67.0 | 1.66 / 2.02 |
| Medium, 18 m, ochre / ivory (q3) | 143.9 / 161.3 | 95.0 / 94.8 | 49.0 / 66.5 | 1.74 / 2.12 |
| Low, 6 m, ochre / ivory (q3) | 145.1 / 162.5 | 99.2 | 45.9 / 63.3 | 1.56 / 1.90 |
| Low, 18 m, ochre / ivory (q3) | 144.6 / 161.9 | 99.5 | 45.0 / 62.4 | 1.63 / 1.98 |

- The band stands out more on ivory than on ochre at every distance and preset (2.28 against 1.86 on High).
- The two ivories read the same here (2.28 and 2.28 at 6 m): the band's contrast is the wall's matter, not the
  trim's or the floor's.
- The band's own pale ground is 22.4 grey levels lighter than the ochre wall and 3.2 lighter than the ivory wall
  (High, 6 m). On ochre the band reads as a strip with its own ground. On ivory the ground is the wall's tone and the
  green shapes read as standing on the wall.
- The band's dark reads 32.9 at 6 m and 53.2 at 18 m (darkest 5 %); its light 178.9 and 165.6.
- **The cornice's shadow on the band**: the band's top 12 cm reads 116.8 on Low (no shadows), 107.2 on Medium and 78.5
  on High. On High the shadow takes the top quarter of the band; on Medium it is faint.
- **Whole repeats? No.** The pattern (one repeat 0.5 m) starts anew at the west end of each of the band's boxes. On
  the south face: 8.06 repeats, then 8, then 1.5 up to the arch, then 1.56 from the arch to the east corner. So:
  - at the arch's west side the band ends in the middle of a shape, and at the east corner too (sheet 12);
  - at the joint 4 m from the west face the pattern slips 3 cm (measured 3.1 cm from the pattern's phase either
    side; 1.6 px at 6 m; sheet 12). The west box starts 3 cm outside the wall's face, where the band turns the
    corner, so it is 4.03 m long and the next box starts a new repeat. At the joint 8 m from the west face there is
    no slip (0.0 cm).
- **Over the door** the doorway's own frame (its head 3.0 to 3.16 m up, 6 cm proud, 3.32 m wide) stands before the
  band's lower third (16 of 49 cm), outside and inside (sheet 12).
- **Over the arch** (2.5 m) there is no band: the arch is 3.4 m high and cuts it. What shows there is the arch's dark
  head strip and 10 cm of bare wall. The cornice runs on over the arch.

**The damp foot** (the wall's lowest 0.6 m, measured 0.05 to 0.35 m up under the window):

| picture | plain house's foot | look D's foot | darker by | D's foot against the dry wall above it (0.66 to 0.86 m) |
|---|---:|---:|---:|---:|
| High, 6 m, ochre | 128.3 | 93.2 | 35.0 (27.3 %) | 38.7 % darker, contrast 2.27 |
| High, 6 m, ivory (q) | 145.3 | 108.7 | 36.6 (25.2 %) | 35.9 %, 2.21 |
| High, 6 m, ivory wall (p) | 146.4 | 110.4 | 35.9 (24.6 %) | 34.6 %, 2.13 |
| High, 18 m, ochre | 147.1 | 106.6 | 40.5 (27.5 %) | 31.3 %, 1.92 |
| High, 18 m, ivory (q) | 166.3 | 124.0 | 42.3 (25.4 %) | 28.3 %, 1.85 |
| Medium, 6 m, ochre / ivory (q) | 141.9 / 160.7 | 103.4 / 120.4 | 27.2 % / 25.1 % | 28.6 % (1.77) / 25.4 % (1.70) |
| Medium, 18 m, ochre / ivory (q) | 144.9 / 163.6 | 106.2 / 123.4 | 26.7 % / 24.6 % | 27.5 % (1.73) / 24.3 % (1.66) |
| Low | as Medium to 0.1 | | | |

- The damp foot is 27 % darker than the same wall's plain foot on ochre and 25 % on ivory, whatever the distance or
  preset. It reads about equally on both walls.
- On High at 6 m the plain house's foot is already 15.7 % (ochre) and 15.4 % (ivory) darker than the wall above it:
  High's own shading where wall meets ground. At 18 m that is 4.9 %; on Medium and Low 2.0 %.
- The fade above the full shade is three steps of 6 cm. At 6 m they show as three bands in the 3× crop (sheet 09);
  at 18 m they do not.
- In the plain ivory house as lane B has it, the floor slab's sandstone tile edge shows as a dashed line along the
  wall's foot; the damp foot covers it in look D (sheet 09).

**The roof slab's edge and the cornice** (edge region 3.55 to 3.8 m; with a cornice the same height on the cornice's
own face):

| picture | wall | slab's edge (plain) | minus wall | contrast | cornice's lower band | cornice's cap |
|---|---:|---:|---:|---:|---:|---:|
| High, 6 m, ochre | 158.6 | 199.8 | **+41.2** | 1.53 | 101.9 | 155.2 |
| High, 18 m, ochre | 154.8 | 199.8 | **+45.0** | 1.60 | 112.1 | 159.5 |
| Medium, 6 m, ochre | 145.1 | 181.8 | +36.7 | 1.49 | 112.9 | 145.8 |
| Low, 6 m, ochre | 145.1 | 181.8 | +36.7 | 1.49 | 150.4 | 145.8 |
| High, 6 m, ivory (q) | 179.1 | 179.4 | **+0.3** | 1.00 | 96.8 | 151.7 |
| High, 18 m, ivory (q) | 175.4 | 176.8 | +1.4 | 1.01 | 105.9 | 153.9 |
| High, 6 m, ivory wall (p) | 177.7 | 179.0 | +1.3 | 1.01 | 100.8 | 155.0 |
| Medium, 6 m, ivory (q) | 163.7 | 164.0 | +0.3 | 1.00 | 106.6 | 142.4 |
| Low, 6 m, ivory (q) | 163.7 | 164.0 | +0.3 | 1.00 | 142.6 | 142.4 |

- **The pale stripe** lane B found over a wall without a cornice is there on the ochre house: the roof slab's edge is
  41.2 grey levels lighter than the wall at 6 m and 45.0 at 18 m (contrast 1.53 and 1.60), on every preset. The ochre
  style's roof role is plaster with no tint; the wall is plaster tinted #e8c078.
- **On both ivory houses there is no stripe** (+0.3 and +1.3; contrast 1.00 and 1.01): their roof role carries the
  wall's tint. So the stripe is a matter of the roof role's colour, not of the missing cornice.
- A cornice stands before the slab's edge in every house. On High its lower band lies in the cap's shadow (101.9 on
  ochre, 96.8 on ivory) and reads as a dark line under a pale cap.
- **On Low the cornice casts no shadow.** On ochre its lower band is 6.8 grey levels from the wall (contrast 1.06):
  the cornice is told by its outline only. On the ivory house as lane B has it the sandstone cornice is 19.6 darker
  than the wall (1.27).
- The coping reads 150.8 on the ochre and `p` houses (limestone) and 125.7 on the `q` houses (sandstone).

**Hairlines and gaps at joins.**

- Between the band's boxes, between the cornice's boxes and where band, cornice and damp foot turn the corner: no gap
  seen from the front at 6 m on High (3× crops, sheet 12).
- **Two single pale pixels on the seam under the cornice's cap**, from the stop `corner` (6.4 m, looking up along
  the south wall, High): where the lower band's face meets the cap's underside (3.84 m up), 0.85 m and 2.17 m east
  of the west corner. Sky-pale (185, 190, 198) between pixels of 31 and 80. The same two in j3 and q3. None from
  the front (6 m on High, Medium and Low; 18 m on High; 6 m with no hour set). Cause not found. Not pictured on
  Medium or Low from that stop.
- **A dark dash at the joint of the window's and the door's wall pieces** (4 m from the west face), at 18 m on High:
  1 px wide, 5 px high, 1.50 to 1.77 m up, grey 61 to 75 on a wall of 145 to 164. It is in all six houses without a
  band (j0, jc, q0, qc, p0, pc) and in none with look D (j3, q3, p3). It is not at the other joint, not at 6 m, not
  on Medium or Low. A ray through those pixels meets the wall at 18.01 m: it is not a hole. The cause is not found.
  Lane B noted "a dark hairline flashes between window and door on High" and lane A put it on its MapMaker bug list
  (HANDOFF); this is very likely that one, seen again in a still.
- At 6 m on Medium and Low, one pixel at that joint 2.3 m up is 24 to 33 darker in the look D houses (j3, q3) and not
  in the plain ones.
- **The damp foot's top ledge on a wall in shade** (stop `corner`, High): the west wall gets the sun at a grazing
  1.77°, the ledge (1.2 cm deep, facing up, 0.6 m high) gets it in full. From 9.9 m it reads as a dotted bright
  line: 25 of the 149 pixels along the wall, up to 188 grey levels on a wall of 45 (ochre) and 187 on 53 (ivory). The
  plain house has none (sheet 12). Not pictured on Medium and Low.

### 3. Indoors

**The band is repeated inside**, on all four walls under the ceiling (3.004 to 3.496 m; 35.5 m in 11 boxes). The
damp foot and the cornice are outside only.

| picture | wall under the band | band | difference | contrast | band's dark | band's light |
|---|---:|---:|---:|---:|---:|---:|
| High, ochre, south wall (`inside`) | 50.7 | 35.5 | 15.2 | 1.20 | 15.7 | 64.7 |
| High, ochre, north wall (`inN`) | 64.0 | 41.3 | 22.8 | 1.32 | 18.0 | 74.4 |
| High, ochre, east wall (`inE`) | 51.8 | 33.6 | 18.1 | 1.23 | 15.7 | 60.0 |
| High, ochre, west wall (`inW`) | 64.4 | 41.8 | 22.6 | 1.32 | 18.9 | 75.2 |
| High, ivory (q), south wall | 59.7 | 35.5 | 24.2 | 1.37 | 15.7 | 64.7 |
| High, ivory (q), north wall | 77.0 | 41.3 | 35.8 | 1.60 | 18.0 | 74.4 |
| High, ivory (q), east wall | 62.2 | 33.6 | 28.6 | 1.43 | 15.7 | 60.0 |
| High, ivory (q), west wall | 77.5 | 41.8 | 35.7 | 1.60 | 18.9 | 75.2 |
| High, ivory wall (p), south wall | 59.9 | 35.4 | 24.5 | 1.38 | 15.7 | 64.5 |
| Medium, ochre, south / north / east / west | 48.9 / 61.1 / 49.4 / 61.9 | 39.0 / 45.5 / 36.9 / 46.1 | 9.8 / 15.6 / 12.5 / 15.8 | 1.08 / 1.16 / 1.12 / 1.16 | 16.5 / 18.8 / 15.7 / 19.6 | 70.4 / 81.6 / 65.5 / 81.4 |
| Medium, ivory (q), south / north / east / west | 57.6 / 73.5 / 59.5 / 74.4 | 39.0 / 45.5 / 36.9 / 46.1 | 18.6 / 28.0 / 22.6 / 28.3 | 1.24 / 1.39 / 1.29 / 1.40 | as ochre | as ochre |
| Low, ochre / ivory (q), south wall | 48.9 / 57.6 | 39.0 | 9.8 / 18.6 | 1.08 / 1.24 | 16.5 | 70.4 |

- The band is dim indoors: its pale ground reads 60 to 82 where it reads 179 outdoors. It is still told from the
  wall, more on ivory than on ochre, as outdoors. On Medium and Low it is closer to the wall than on High (1.08
  against 1.20 on the ochre south wall): the wall under it is 1.8 darker there and the band 3.5 lighter.
- On High the wall's top 8 cm under the ceiling is darker with or without a band (43.6 against 54.1 on Medium in the
  plain ochre house): High's shading in the corner. The band's top sits in it.
- **Door head, inside**: as outside, the doorway's frame stands before the band's lower third for 3.32 m (sheet 12).
- **Arch, inside**: the band is cut at both sides of the arch in the middle of a repeat; over the arch there is the
  arch's dark head strip and 10 cm of bare wall (sheets 04, 05, 12).
- **Window**: its head is at 2.5 m, the band starts at 3.0 m: clear (sheet 12).
- **Corners**: the band meets itself in all four corners with no gap seen (sheets 04, 05).
- **Nothing broken was seen** at the eight indoor stops in the look D houses on High, and at five on Medium: no hole,
  no missing face. Two takes of the same stop are equal on the room's faces but for what the strips darken (to 5.1
  grey levels on High, 1.0 on Medium).
- On Low there are no sun shadows: the room's floor reads 140.6 where it reads 101.6 on Medium (ochre), lit as if
  the house had no roof. That is Low itself, not the trim.

### 4. Counts

Trim boxes per house, by kind, from the shared code (`buildingTrim.ts` through `art02-g3-counts.test.ts`;
`counts.json`). Every house has 21 parts before trim.

| house | band outside | band inside | damp foot | cornice | all |
|---|---:|---:|---:|---:|---:|
| plain (j0, p0, t0, q0) | 0 | 0 | 0 | 0 | **0** |
| cornice alone (jc, pc, tc, qc) | 0 | 0 | 0 | 20 (81.152 m) | **20** |
| band alone (j1) | 11 (37.576 m) | 11 (35.5 m) | 0 | 0 | **22** |
| band and damp foot (j2, p2) | 11 | 11 | 48 (138.016 m) | 0 | **70** |
| look D (j3, p3, t3, q3) | 11 | 11 | 48 | 20 | **90** |

The whole map as played holds 602 trim boxes (4 × 0 + 4 × 20 + 22 + 2 × 70 + 4 × 90). The wall colour changes no
count. `counts.json` also lists look D's 90 boxes one by one (kind, place, size, material).

## Faults, in one list

1. The doorway's frame hides the band's lower third over the door, outside and inside (16 of 49 cm, for 3.32 m).
2. The arch cuts the band in the middle of a repeat at both sides, and there is no band over it (2.5 m), outside
   and inside. The band also ends in the middle of a shape at the south face's east corner.
3. The band's pattern slips 3 cm at the joint 4 m from the west face of the south wall.
4. The damp foot's top ledge is a dotted bright line on a wall in shade (25 of 149 pixels, up to 188 on 45).
5. With the sun-slit fix on, dots of sun stay where the line was: up to 6 cm and +22 grey levels on High, dashes of
   12 to 31 cm and +42 on Medium (hour 12.25); one dot of +13 on the west wall with no hour set.
6. A dark dash (1 × 5 px) at the window-door joint at 18 m on High in the six houses without a band; one dark pixel
   there at 6 m on Medium and Low in the look D houses. Cause not found.
7. Two single pale pixels on the seam under the cornice's cap from the corner stop (High). Cause not found.
8. The damp foot's fade is three visible steps at 6 m.
9. On Low the cornice is nearly the ochre wall's tone (contrast 1.06).
10. Not trim's: the ochre house's untinted roof slab (the pale stripe); the dashed tile edge at the foot of the plain
    ivory house as lane B has it.

## Where this differs from other notes

- **The fix's write-up** (`docs/perf/2026-12-22-sun-slit/README.md`) matched the two frieze houses on High and says
  the lines are gone. Its "known rest" names faint dots on St. Jasper's only. Here the lines are gone too, and dots
  stay in the study houses on High, and bigger, brighter dashes on Medium, which it did not picture for these houses.
  Whether they are its "faint dots" or the "short open ends" of QUEUE's SUN-STRIP-ENDS is not established. That item
  says "pictures first; if nothing shows, it is closed": something shows here.
- **Lane B's note** (HANDOFF): without a cornice "the floor slab's pale edge right over the frieze reads as an extra
  stripe". That holds on the ochre house (+41.2). On the ivory house as lane B has it there is no such stripe
  (+0.3): its roof role carries the wall's tint.
- **Lane B's trace**: "a cornice opens one too". Confirmed by the control (jc). This helper first expected the
  opposite.
- **Lane A's note of 21 Dec** calls the damp foot "about 20% darker". Its shade is #c6cad4 (78 to 83 % of the wall's
  colour). On screen the foot reads 25 to 27 % darker than the plain foot.
- **The kit's notes** (`docs/BUILDING_KIT.md`, the art02-g2 write-up): "each span between openings starts on a whole
  repeat" and the end of a span stops where its length runs out. Both hold. They do not name the 3 cm slip at a
  joint inside a span: each wall piece's box starts a new repeat, and the corner box is 4.03 m long.
- **The dark dash**: lane B saw the hairline between window and door "on the plain tile house too". Here it is in
  the houses without a band and not in the look D houses, at one stop, in stills.
- **The helper rules** speak of eight proto styles. The fixture now writes 19 style files, 15 of them in the map.
- This map shows trees and rocks in the distance, most at its east end where the `q` houses stand (its backdrop
  says `scenery: 'none'`; where they come from was not looked up). Lane B's map (`asb5-jaded-map.test.ts` on its
  branch) has seven houses, a crate by each, the same hour and the same backdrop. Not a contradiction: the two
  lanes' pictures will not match pixel for pixel.

## Not measured

- Hardware rendering. Every picture is software rendering (SwiftShader).
- Two players and seat orders, frame time, memory, draw calls: lane B's part.
- Motion: every picture is a still. Shimmer of the small things while walking (the band at 18 m, the dotted ledge,
  the dots of sun, the pale pixels, the dash) is not measured.
- Other hours than 12.25 and the light with no hour set. At another hour the line of sun falls elsewhere and other
  walls are lit. With no hour set: j0 and j3 on High only; no Medium, no ivory.
- What is left of the line in the ochre house with a cornice alone (jc): see above.
- The causes of the dots, the dash, the pale pixels and the gap in the line before the door: not traced in code.
- The dotted ledge and the pale pixels: pictured on High only.
- j1, j2, p2 (the band without a cornice) and the ivory tile houses: in the build, not pictured.
- Other resolutions than 960×540.

## Files here

- Sheets: `g3r-01-ochre.jpg` to `g3r-13-two-lights.jpg` (13, see the table above).
- `numbers.md`: every table (outdoors, band, damp foot, slab edge and cornice, indoors, the sun slit pair by pair,
  what is left picture by picture).
- `counts.json`: trim boxes per house and kind, look D's 90 boxes, the two lights.
- `stats.json` (slimmed: region means), `slit.json` (strips off against on), `left.json` (what is left).
- `stops.json` (the fixture's stops, a copy), `stops-extra.json` (`floorS`, `corner`), `sun.txt`.
- Scripts, as text: `art02-g3-fixture.mjs.txt` and `art02-g3-map.test.ts.txt` (the fixture: styles and map),
  `art02-g3-rooms-pictures.mjs.txt` (the pictures), `art02-g3-rooms-measure.py.txt` (the numbers),
  `art02-g3-rooms-sheets.py.txt` (the sheets), `art02-g3-counts.test.ts.txt` and
  `art02-g3-counts.vitest.config.ts.txt` (the counts), `queue.sh.txt`, `queue.txt` and `job-*.json` (the runs as
  they were queued: one line, one turn at the build lock).

## To repeat

```
cd /home/user/wt/g3                          # main 104c7b02d plus tools/proto; fixture on, build in place
node tools/proto/art02-g3-fixture.mjs on     # styles, maps/art02_g3.json, the set-piece table: never commit
/home/user/bin/heavy pnpm build
(cd packages/client && pnpm exec vite preview --port 4877 --strictPort --host 127.0.0.1) &
export CHROMIUM=/opt/pw-browsers/chromium
P="node tools/proto/art02-g3-rooms-pictures.mjs --base http://127.0.0.1:4877 --out <raw folder>"
S=docs/design/art/2026-12-22-art02-g3/stops.json,<this folder>/stops-extra.json
/home/user/bin/heavy $P --quality high --tag high --houses j0,jc,j3,q0,qc,q3 --stops near,far,inside
/home/user/bin/heavy $P --quality medium --tag medium --houses j0,jc,j3,q0,qc,q3 --stops near,far,inside
/home/user/bin/heavy $P --jobs <this folder>/job-x0-low-and-high-control.json --stopsfile $S
/home/user/bin/heavy $P --jobs <this folder>/job-x2-high-p-and-rooms.json --stopsfile $S
/home/user/bin/heavy $P --jobs <this folder>/job-x3-high-rooms-medium-rooms.json --stopsfile $S
/home/user/bin/heavy $P --jobs <this folder>/job-x4-medium-control-default-light.json --stopsfile $S
/home/user/bin/heavy $P --jobs <this folder>/job-x6-default-light.json --stopsfile $S
M="python3 tools/proto/art02-g3-rooms-measure.py"
$M stats <raw folder> stats.json; $M slit <raw folder> slit.json; $M left <raw folder> left.json
$M tables stats.json slit.json left.json > numbers.md
python3 tools/proto/art02-g3-rooms-sheets.py <raw folder> <out folder> [sheet name …]
G3_COUNTS_OUT=counts.json npx vitest run --config tools/proto/art02-g3-counts.vitest.config.ts
node tools/proto/art02-g3-fixture.mjs off    # when done: takes the styles and the map out again
```

Each `heavy` line is one turn at the machine's build lock (4 to 12 minutes here). The Low pictures are in job x0.
Job x4 holds the Medium control (its name is older than its content); the pictures with no hour set are job x6
(`"light": "default"` takes `timeOfDay` out of the map chunk as it is served; the build is not changed). A job with
`"query": "perfoff=sunskirts"` is a control. The scripts copied here end in `.txt`; they run from `tools/proto/` of
the worktree under their own names.
