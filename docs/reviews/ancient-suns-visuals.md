# Ancient Suns visual consistency and asset needs

**Status: Complete** · 2026-12-22 23:20 UTC · report `ancient-suns-visuals` · topic: Ancient Suns showcase (GPT MASTER, "Parallel Claude reviews", row A · Fable 5.2)

Independent, read-only art direction review. Nothing was built, rendered, captured, edited or claimed beyond this report and its branch-local claim. It is evidence for the owner, Astra, GPT and the leads; it starts no feature and grants no landing, activation or map authority.

Stage codes follow PLAN.md, "Ancient Suns progression": J1–J3 (first trilogy), D1–D3 (second trilogy), C1 (finale). No layouts, encounters or story details are given here.

## 1. What was reviewed

| Source | Revision |
|---|---|
| main (maps, content, kits, docs) | [8db5f91c5](https://github.com/Dsoto1/splitters/commit/8db5f91c521f35cbd0656c44bdd2da5cac3c70ce); maps, prop packs, styles, materials and kit tiles are unchanged on 1b88e1e70 |
| GPT master list, PLAN and Ancient Suns brief | `wip/gpt-engine-audit` 63c7c6d88 (study), 613d8862a (publication instructions) |
| Lane A notes (ART02-G3, CRADLE-5) | `wip/notes-lead` 09b6a041e |
| Lane B notes (AS-B5/B6-JADE-D claim) | `wip/notes-b` 371a51d1b |
| In-house assets study | a9cf61395, `docs/design/art/2026-12-22-in-house-assets.md` |
| Art inventory, AS-B5, AS-B6 | `docs/design/art/2026-12-18-art-inventory.md`, `docs/ancient-suns/AS-B5.md`, `AS-B6.md` on main |

**Method.** Counts are read from the six stage files in `maps/` on main (theme, tiles, blocks, props, lights), with each prop attributed to its pack in `content/props/`. Style and material facts come from `content/styles/`, `content/materials.json` and `packages/shared/src/map/packTiles{Jungle,Desert,Ancient}.ts` and `geometry.ts`. Six committed pictures were looked at (`docs/map-briefs/*/screenshots/`, `docs/pictures/art01-study-*`, `perf-splitreach-*`).

**Limits.**

- The private first-trilogy exports were not seen. J1–J3 rows describe the files on main plus what the lanes' notes say about the private passes. Main's J1 file is the older public build.
- C1 has no map file. Its row is requirements only.
- No render was made. The committed pictures are older than some maps.
- Team-colour contrast is a risk read from palettes and pictures, not a measurement.

## 2. Observations

### 2.1 Six stages, six themes, two texture families

| Stage | Structure theme | Wall and floor finishes actually used | Family |
|---|---|---|---|
| J1 | `core.ruins` | Rock, moss, travertine, castle stone (theme slots) | Scanned |
| J2 | `core.ancient_temple` | Carved Temple Stone (fret), Mossy Stone Slab, Temple Sandstone | Painted patterns |
| J3 | `core.ancient_temple` | Temple Sandstone, Relief Carving, flagstone (scan), Sandstone Tiles | Mostly painted |
| D1 | `core.desert_city` | Sandstone Ashlar, Weathered Plaster, Worn Paving, Mashrabiya | Painted patterns |
| D2 | `core.egypt` | Sandstone Blocks, Rough Sandstone (both scans), Desert Sand | Scanned |
| D3 | `core.tomb` | Travertine (482 of 544 blocks), Sandstone Blocks, plaster | Mostly scanned |

The scanned sets (512 px photographs with normal maps) and the painted patterns (128–256 px, relief painted in) differ in grain, contrast and scale. Stages built from different families do not read as one world, and within a trilogy the walls change character from stage to stage. AS-B5 already records the memory side of this: the D2 reference carries 51.7 MiB of level textures, 98 % of it scans, against 22.9 MiB for J3.

### 2.2 The selected look cannot reach most Jade walls today

Look D (jade frieze, damp foot, cornice) is selected for Jade Empire only and activation is held. Lane A's CRADLE-5 note establishes that Trim is computed only for buildings made of parts: a Build-tool room or a Structure Designer structure takes D in full; a kit tile, a fixed piece, a building saved with anything else, and free blocks take none. The Jungle kit's terrace and stair tiles keep their carved stone under any paint.

On main, J2 is 195 kit and yard tiles and no Build-tool buildings; J3 is 58 tiles and 8 blocks; J1 is 70 tiles. So the walls a player actually sees in J1–J3 are mostly outside D's reach, whatever is decided about activation. Lane A has written up four ways to close this (F1 wall mark, F2, F4, F5 kit finishes that follow the style); none is started and all await review.

The same carved fret covers nearly every elevation in J2 (see `view-temple-gate.jpg`), which matches the owner-side note in PLAN that the fret repeats across most elevations and that quiet wall faces with one complete band would read better.

### 2.3 Outside-pack props are concentrated in two stages

| Stage | Props | In-house (plants, kit, style packs) | Kenney or Quaternius | Other |
|---|---|---|---|---|
| J1 | 196 | 174 | 22 | 0 |
| J2 | 130 | 128 | 0 | 2 Meshy community |
| J3 | 419 | 403 | 0 | 16 Meshy community |
| D1 | 63 | 56 | 3 | 4 Meshy community |
| D2 | 175 | 172 | 3 | 0 |
| D3 | 465 | 366 | 99 | 0 |

These agree with the in-house assets study. D3's 99 are mostly ruin masonry (broken columns, wall fragments, buttresses, arches), graveyard pieces, urns and camp items. The owner's rule keeps them only until in-house replacements land.

### 2.4 Dressing is mirrored where the layout is mirrored

Share of built (non-plant) props that have an identical twin at the mirrored or half-turn position:

| Stage | Built props | Twin share | Distinct models | Models used once |
|---|---|---|---|---|
| J1 | 35 | 69 % (one axis) | 19 | 5 |
| J2 | 122 | 93 % (half turn) | 29 | 0 |
| J3 | 101 | 87 % (half turn) | 16 | 1 |
| D1 | 51 | 0 % | 23 | 6 |
| D2 | 122 | 0 % | 23 | 8 |
| D3 | 109 | 79 % (half turn) | 32 | 3 |

Symmetric cover is a fair-play choice and is not questioned here. The point is that decoration is copied with it: J2 has no model placed only once. D1 and D2, which have no mirrored dressing, are the two that look most authored in the committed pictures. Scale variety is also low: J2 and D1 place every built prop at scale 1.

### 2.5 Period breaks

- **Cover:** steel drums and plain crates (`kit.drum.steel`, `kit.crate.wood*`) are on J1, D1, D2 and D3. J1 also places a dining table, a bench and a bookcase.
- **Plants:** J1 and J3 are dressed mostly with temperate plants (maple, oak, laurel, bracken): 161 and 318 plant props. `env.broadleaf.jungle` appears only in J3 (25).
- **Backdrop:** J2 and J3 use the `forest` scenery, which is conifers in the committed J2 picture.
- **Lights:** J2, J3 and D2 use the `bulb` fixture; all five lit stages use a near-identical orange (`#ff9a3c` to `#ffb060`), so light colour does not separate the sectors.
- **Objects in play on D3:** eight jump pads with the cyan sci-fi look, and eight modern vehicles. Whether these belong is a design call; they are the most readable objects in the stage and the least in period.

### 2.6 Readability of teams, pickups and objectives

- **Teams.** The default pair is Embers orange and Tide blue (LOOK.md, "Colour vision"). Orange sits close to the Jade ground and wall targets (red clay `#AD5738`, ochre plaster) and to every warm sandstone in the Dynasty. Blue sits close to the Dynasty accent (lapis `#204584`), the blue dome and awnings in D1, and water. J2 places teal and red banners in mirrored pairs, both near a team colour. AS-B5/B6-JADE-D includes "a fighter in front of the wall"; its result is not yet in the notes read here.
- **Pickups.** Floor glows are a shared system with caps per quality level and a calm mode. On pale limestone and ivory the ring contrast is the open question (LOOK.md already tests glows on white tiles by day).
- **Objectives.** Flags, hills and vehicles take team colours, so the same warm-on-warm and blue-on-blue risks apply. D2's walls, ground and props are close in value (`fp_palace_courtyard.jpg`), which makes anything team-coloured carry the whole read.
- **Split screen.** AS-B6 found split High about 6 % darker than solo and the jade band still readable; SS-SEAT2-SHADOW is a separate open fault.

## 3. Seven-stage visual requirements matrix

Observation columns are from section 2. "Intended variation" is a proposal for the owner and Astra, drawn from the public art direction in PLAN (palette targets, "one courtyard, two looks"), not a decision.

| Stage | Shared materials (proposal) | Intended variation (proposal) | Team and objective readability | Reuse available now | Unknowns |
|---|---|---|---|---|---|
| J1 | Pale limestone path, ochre plaster, jade band; red clay and river silt grounds | Bright and open; quiet walls, one complete band at the main opening; wet bank | Orange against clay and ochre is the main risk | `core.red_clay`, `core.river_silt`, `core.jade_band`, `core.pbr_limestone`, `core.stucco`, `core.worn_paving`, all cleared for Pass 5 | Private Pass 5 unseen; kit terraces and stairs keep carved stone |
| J2 | Same backbone; carved fret demoted from every wall to an accent | Height, canopy, timber and water; overgrowth as the wear | Teal and red banners near both team colours | Jungle kit (14 tiles), `jt_*` and `jg_*` props, vines edge style | Backdrop; how much of the kit can take the backbone |
| J3 | Same backbone at its most formal; relief stone as the special finish | Monumental and ordered; interior light against open court | Warm lights on warm stone flatten fighters indoors | Statues, braziers, fire bowls, shrine and terrace tiles | Plant mix; interior lighting review is an open owner decision |
| D1 | Pale limestone path, ivory plaster or ashlar, lapis accent held for G3 | Cloth, lattice, tile band, timber; the most lived-in stage | Blue against blue awnings, dome and tile | Desert kit (13 tiles), `dc_*` props, city gate set piece | No ground variety: the stage has no terrain |
| D2 | Same backbone; rippled sand and silt at the water | Water against dry stone, colonnades, depth and shade | Lowest value contrast of the six | `eg_*` props, temple pylon set piece, hypogeum pieces | Sunken Dynasty trim and salt on hold |
| D3 | Same backbone on the hand-built blocks | Scale and ascent; warm outside, cool inside | Pads and vehicles dominate the read | Little: 544 bespoke blocks | 99 outside props; pad look; vehicles |
| C1 | Both sectors' finishes on the same pieces | The two material sets meeting | Must hold with either team on either side | Role-material set pieces restyle today; kit tiles do not | Everything: concept only |

**What ties the set together (proposal).** One walking surface (pale limestone), one plaster family (ochre for Jade, ivory for Dynasty), one accent per sector (jade, lapis), shared river silt at every water edge, and one light language. **What separates the stages:** the secondary material and the wear (wet, overgrown, formal; lived-in, flooded, monumental), plus one landmark silhouette each.

## 4. Missing assets and capabilities, in priority order

| # | Need | Stages | Why |
|---|---|---|---|
| 1 | In-house ruin and tomb masonry set: whole and broken columns, wall fragments, round arch, buttress, urns, obelisk, small statues, in role materials | D3, J1, D2 | Replaces most of the 99 + 22 outside placements and gives both sectors one ruin vocabulary |
| 2 | Period cover set at the old sizes: clay jars, baskets, cut-stone blocks, bound chests | J1, D1, D2, D3 | Removes steel drums, crates and furniture without changing cover |
| 3 | Kit tiles and fixed pieces that follow the style (lane A's F1 and F5, unstarted) | J1–J3, C1 | Without it neither a shared backbone nor look D reaches the Jade kit |
| 4 | Jungle canopy: broadleaf backdrop scenery and jungle plant variants | J1–J3 | Replaces conifers and temperate plants |
| 5 | Water-edge pieces in role materials: bank, quay step, channel lip | J1, J2, D2, C1 | The shared element of both sectors has no dedicated pieces |
| 6 | Objective furniture: a stone or bronze jump-pad look; a plinth for flags, hills and pickups | D3, all | Keeps objectives readable on warm stone and in period. The pad look can reuse the optional looks-only field proposed for the timber pad |
| 7 | Period light fixtures: fire bowl and oil lamp as fixtures, with a sector colour each | J2, J3, D1–D3 | Replaces bulbs; lets light separate the sectors |
| 8 | One landmark silhouette per stage | All | The owner's and Astra's to design; in-house first |

Nothing here is ordered, generated or sized. Items 1 and 2 overlap the `in-house-replacements` review, which should lead on IDs, aliases, bounds and old saves.

## 5. Three highest-impact recommendations

1. **Choose one masonry backbone for all seven stages, then let kit pieces follow it.** Decide the shared walking surface and the per-sector wall stone once, prefer the painted patterns (cheaper and already the art direction), and review F1/F5 against that choice. This is the largest cohesion gain and the precondition for look D mattering on J1–J3. It does not activate anything.
2. **Build the ruin, tomb and period cover sets first.** One in-house kit removes both outside makers from the showcase and gives D3 and J1 the vocabulary J2 and D1 already have.
3. **Stop mirroring decoration.** Keep cover and sightlines symmetric, and give each side its own dressing: clean, worn and overgrown variants of the same pieces, varied scale and yaw, and one landmark. This is what makes a stage read as authored.

## 6. Outstanding decisions (owner and Astra)

- The shared backbone: which walking surface and which wall stone per sector.
- Whether fixed walls should wear look D at all, and by which route (F1, F2, F4, F5). Activation stays held.
- The Dynasty's equivalent of look D. Sunken Dynasty and the salt line are on hold; this report proposes nothing there.
- D3's jump pads and vehicles: keep, restyle or remove.
- Whether environment colours near the team pair (teal and red banners, blue awnings) stay.
- The landmark for each stage.

## 7. Uncertainties

- J1–J3 conclusions may be partly out of date against the private passes.
- All readability statements are unmeasured. No hardware, phone or Safari evidence exists for any of this.
- Twin shares count exact position matches to 0.1 m; a hand-nudged copy would not be counted.
- The pictures looked at predate ART01 and ART02.

## 8. Recommended next checks

- **Lane A:** review F1/F5 against a single backbone; size sets 1 and 2 against D3's placed pieces, with the `in-house-replacements` report.
- **Lane B:** measure orange and blue fighters, a flag and a pickup glow against ochre, red clay, ivory and lapis at 6 and 18 m, on Low and High, solo and split, with Reduce flashing on; fold into AS-B5/B6-JADE-D if its owner agrees.
- **GPT and the owner:** compare section 2 against the private Pass 5 before acting on any J-row.
