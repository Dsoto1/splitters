# In-house assets only, and the Broken Crown kit

Study, 2026-12-22. The Broken Crown environment and asset research session, working alongside lane A. Read-only research: this note changes no maps, content or code, claims no files or format number, and orders nothing. Existing map holds, the feature gate and Ancient Suns' place at the front of the queue all stand.

Counts are from origin/main f2d779bb1; main 8db5f91c5 changes no map, prop or pack, so they still hold. They cover all 90 files in `maps/` and leave out 166 placements the game already swaps for an in-house piece at load. QUEUE's item counts live maps only, so its totals are lower. The design bible is `docs/audits/gpt/PLAN.md` ("Broken Crown") on `wip/gpt-engine-audit` 0405f63d9.

## 1. What the owner decided (2026-12-22)

| Decision | The owner's words |
|---|---|
| No Kenney or Quaternius assets. Missing pieces are modular additions or built in-house | "we dont want kenny or quaternius assets used. we want modular additions if needed or build them in house" |
| The rule covers the whole game | "Whole game" |
| Eagle Spires keeps its 36 jump pads and gives them a timber look | "Keep pads, timber look" |
| The shared character skeleton with its base clips, and the existing sounds, stay for now | "Keep both for now" |

The rule is in `CLAUDE.md` ("Content rules"), and the work is on QUEUE under Features: "Kenney and Quaternius out of the game". This note is a study beside them; where they differ, they lead.

**Not decided yet:**

1. **When the game-wide work is scheduled** (section 5).
2. **Eagle Spires' other sci-fi items** (section 3), and the per-map questions in section 4.
3. **Whether the skeleton and the sounds go later.** Every character loads `characters/rig.glb`, the skeleton and base animations from Quaternius' Universal Animation Library, so replacing it means redoing those animations for the whole roster: its own project if it ever comes. The 37 sounds are Kenney's and much easier to replace.

## 2. Where the two makers' assets are

`content/provenance.json` lists 695 files from Kenney or Quaternius: 544 props, 50 character files, 46 models, 37 sounds, 6 creatures, 6 city buildings and 6 Neon buildings.

| Area | Size | Notes |
|---|---|---|
| Props placed on maps | 260 models, 4,071 placements, 71 of 90 files in `maps/` | Appendix A and B |
| Props placed on no map | 284 models | 139 have no other use that a text search found (appendix C). The rest are still named in set pieces, content files or code |
| City and Neon building tiles | 11 tiles on 6 maps: Riot Junction 58, Neon Spire 17, Maple Court 13, the coverage map 11, Serene City 5, Underdrain 4 | `content/tiles/core.json`, `city.*` and `neon.*` |
| Guns | 93 weapon files, as `fallback` only | Drawn only if the main model fails to load |
| Vehicles | Main model of the Sky Fighter, the Speeder's guns and the Tank's cannon; `fallback` in 9 more entries | |
| Creatures | cyclops, imp, oculus, puglin, scolitex, zombie | |
| Sounds | 37: announcer lines, pickups, power-ups, traps, impacts, menu and objective cues | These stay for now. Sonniss or our own could replace them later |
| Characters | Bodies, two outfits (peasant, ranger), hair, heads, first-person arms, and the rig | The rig stays for now |

Five packs hold 64 % of the placements: Quaternius House Interior alone has 1,303.

## 3. Eagle Spires: the timber jump pad

Positions, `power` and `push` stay as they are on all 36 pads (26 climbing, 10 throw-off), so climbs, bot links and flag runs need no retuning.

A pad has no look option today (`PadEntity`, `packages/shared/src/map/schema.ts`). What a player sees and hears comes from five places:

| Today | Where | Timber version (a suggestion; Astra directs the look) |
|---|---|---|
| Dark plate, 2.2 m across, with a cyan ring | `scenarioVisuals.ts`, `pad()` | Oak plate with iron bands, same size |
| Cyan chevrons gliding over the plate | `makePadMotion`, `PAD_MOTION` in `fixtureFx.ts` | The same chevrons in limewash or madder |
| Cyan rings rising to 2.4 m | the same | Removed, or two slow rope loops |
| Column of light, within 36 m | the lasting `pad` effect, `PAD_FX_RANGE` | Removed, or faint dust |
| Launch burst and `pad.launch` sound | `gameplayFxWatch.ts`, `sessionAudio.ts` | Dust puff, timber creak and rope snap |

- **Setting:** an optional, looks-only field whose absence means today's pad. A portal's `swirl`, `shape` and `look` were added that way without a format bump; a ladder's `style` is the pattern for the inspector and palette entry.
- **Reach:** the other 133 pads, on 23 maps, don't change unless someone picks the look. Gallows Yard's two pads are its second use.

**Rules for the design**

1. It must stand out from plank decks. Many of these pads sit on or beside scaffolds, and the cyan glow is what marks them today. This is the main risk: test in greyscale from the ground and from the next deck.
2. It keeps moving (owner, 2026-11-17: "it looks like it should have movement"), and the chevrons still show the throw direction.
3. Brightness stays steady, motion slows with Reduce flashing, and the flicker check passes.
4. Launch behaviour is untouched.

The coverage map needs a timber pad too (`maps/test_coverage.json`).

**Still open for Eagle Spires:** two dropships, six hover bikes, the drop carrier at match start (only a plane or dropship can fly it), and the railgun and rockets. There is no period vehicle in the game.

## 4. The Broken Crown kit

The three maps hold 109 Kenney or Quaternius placements from 30 models: Market Town 15, Eagle Spires 56, Gallows Yard 38. Their houses, walls, towers, plants and portcullis gate are already in-house, as are the crane, awnings, stalls and rubble.

### 4.1 Sets to build

Names are descriptions, not claimed IDs. Sizes are width × height × depth in metres.

| Order | Set | Pieces | Replaces | Starting point |
|---|---|---|---|---|
| 1 | Oak barrel | Closed and open, 0.653 × 0.95 × 0.653, 40 health | 10 `kit.drum.steel*`, 3 `prop.dungeon_barrel` | `tools/content/kit/drum.mjs` |
| 2 | Stone arch | Intact and broken crown, 3.2 opening to match the `arch_round` edge | Nothing placed; the catalogue has no broken arch | `parabolaArchMesh` in `tools/content/kit/library.mjs`; it collides as nothing today, so this needs collision |
| 3 | Town wall | Breached bay, wall end, merlon strip | Nothing placed; stands in for the Kenney castle kit | Set pieces from role-material blocks, after `setpiece.sea_wall_breach` |
| 4 | Cloth | Long banner, wall banner, pennant, in madder or cream | 9 banners and flags | `prop.dc_banner`, `prop.jt_banner_red` |
| 5 | Tombs | Low tomb, headstone, cross, grave slab, coffin, column | 18 pieces in Gallows Yard | `prop.ge_sarcophagus`, `prop.ge_headstone_tall` |
| 6 | Camp | Stump, campfire, torch stand, bucket | 48 pieces, 36 of them Eagle Spires stumps | `prop.eg_torch` and `prop.im_brazier` as stopgaps |

- **Barrels:** the steel drums are ours but the wrong period. `content/kitprops.json` turns the old `prop.barrel` IDs into drums on every map, and 39 maps use drums, so swap them per map and leave the alias alone.
- **Cover:** sets 1, 4, 5 and 6 copy the old outside sizes. Gallows Yard places its crypts at 0.35 to 0.9 scale and its gravestones at 2.2 and 2.5, so match the placed size.
- **Town wall sizes:** one 8 m cell, walk at 4 m and 3.4 m wide, merlons to 5.3 m, to meet `medieval.town_wall`. That tile's limestone is fixed in code and takes no style or paint; the new pieces should. Rubble meant to be walked needs steps of 0.3 m or less.
- **Gate:** `setpiece.courtyard_gate_wall` has a plain 1.1 m parapet on its tower. Merlons can be added as blocks, with a check on roof sightlines.
- **Crenellations:** the Build tool's parapet is a plain 1 m wall. The facades that add merlons (Gothic, collegiate, temple) bring their own dressing with them. A crenellated option would be new editor work and isn't needed for this kit.

### 4.2 Swaps from parts we already have

| Now | Use instead | Difference to check |
|---|---|---|
| 2 `hay_bale` | `prop.straw_bale` | Nearly the same size, same 30 health |
| 2 `cart`, `cart_high` | `prop.mv_hay_cart` | 2.0 wide against 2.3 and 2.7 |
| 4 `lantern_post` | `prop.mv_timber_post` with `kit.lamp.lantern_hanging` | 3.9 high against 2.6 |
| 4 `lantern` | `kit.lamp.lantern_hanging` | Needs something to hang from |
| 6 `tent_canvas` | `prop.mv_tarp_tent` | 4.2 wide against 2.5; doesn't break |
| 2 `wood_support` | `prop.mine_frame` | Doesn't break; the old one has 120 health |
| 1 `woodpile` | `prop.timber_stack` | Doesn't break; the old one has 40 health |
| 5 `rn_dead_tree` | `env.broadleaf.dead` | Already on Gallows Yard |
| 2 `candles` | Candle light fixture | A light instead of a prop |
| 2 `rn_urn_broken`, 1 `coat_rack` | Remove | None |

The hoist and the gallows both come from `prop.jt_crane` (1.2 × 4.6 × 4.8), `prop.mine_frame` (4.1 × 3.55 × 0.4), `prop.mv_timber_post` (1.8 × 3.9 × 0.6) and `core.oak_beam` blocks. `prop.ww_gallows` comes from another outside pack (LowPolyAssets, CC0); the recommendation is to replace it at the same 3.5 × 4.1 × 4.1.

Every siege engine we have is Kenney and none is on these maps. If one is wanted: a single modular frame from oak beams, `prop.wagon_wheel` and `prop.hb_capstan`.

Market Town's Loafbrr fence and its two CC0 Meshy community models (fountain, well) aren't covered by the rule and stay.

### 4.3 Order, once the holds and the feature gate allow

1. MapMaker study, thrown away after: intact gate, stepped gap, broken arch, with openings and cover heights fixed, in greyscale.
2. The owner and Astra choose the arch and the hoist.
3. Sets 1 to 3, after `wip/campus-pieces-2` and `wip/kit-flagpole` land: they touch the same generated tables.
4. Market Town, then Gallows Yard (after sets 4 and 5), then Eagle Spires (after set 6 and the pad look).
5. Take the Kenney castle pieces, carts and banners out of the Medieval palette (`packages/shared/src/editor/stylePacks.ts`).

**Questions for the owner and Astra**

- **Market Town:** is the gap in the wall only visual? A walkable breach adds a route.
- **Gallows Yard:** does the noose stay, or only the bare beam?

## 5. Suggested order for the whole game

QUEUE's item has a suggested order of its own. Neither is agreed by the owner. Its route for props is the better one: an in-house piece at the old piece's size and collision, then a line in `content/kitprops.json` `aliases`, so every map, players' saved ones too, draws the new piece with no map edit.

1. **Stop new use.** The `CLAUDE.md` rule covers this.
2. **Remove unused models** (appendix C) after a second check. Older and player-made maps may still name them, so each needs a load-time replacement, as the retired nature pack has (`packages/shared/src/map/natureAliases.ts`). The Kenney Nature Kit's retirement is already on QUEUE.
3. **Build the Broken Crown sets** (section 4).
4. **House interiors:** the biggest gain. `prop.hm_chair_wood` (191 placements, 0.41 × 0.95 × 0.44) is nearly the size of `kit.seat.chair` (0.40 × 0.95 × 0.40). The office chair, bookshelves, bunk and armchair differ more from their in-house counterparts and need a cover check.
5. **The rest by family:** graveyard, space station, sci-fi, train, street. Swap them as each map comes up for rework, so holds and active work aren't cut across.
6. **Buildings, creatures, vehicles, the old body and outfit parts and backup guns** last. The rig and the sounds are not in this order (section 1). Backup guns need an in-house stand-in before the old files go.

**Ancient Suns** stays first, and two of its maps need work. Cradle of Idols (`jungle_steps`) holds 22 of these props from 11 models. Qasr Medina holds three of these props (two `tent`, one `cart`) and Sunken Kingdom three (`fountain`, `rn_urn`, `rn_urn_broken`), but Sunstone Crag holds 99 from 28 models. A first showcase free of both makers means building replacements for those two maps early.

## 6. What this note doesn't show

- No game, test, build or bot run was made. Nothing here is checked for look in game, frame cost, bot routes or sightlines.
- Style judgements come from palette thumbnails and committed pictures, some older than the maps.
- "No use found" in appendix C is a text search over maps, set pieces, tiles, content files and source. It is a list to check, not a list to delete.
- Market Town is close to its draw budget (836 of 900 idle, QA report of 2026-10-31), so new pieces there should replace old ones.

## Appendix A. Placements by pack

| Pack | Models | Placed models | Placements |
|---|---|---|---|
| quaternius-house-interior | 43 | 37 | 1303 |
| kenney-graveyard-kit | 28 | 21 | 432 |
| kenney-space-station-kit | 15 | 15 | 296 |
| quaternius-modular-scifi-megakit | 110 | 32 | 291 |
| kenney-furniture-kit | 36 | 13 | 290 |
| quaternius-modular-dungeon | 23 | 16 | 215 |
| quaternius-survival-pack | 16 | 13 | 189 |
| quaternius-modular-ruins | 23 | 16 | 181 |
| kenney-train-kit | 21 | 18 | 165 |
| kenney-survival-kit | 28 | 12 | 151 |
| kenney-fantasy-town-kit | 20 | 10 | 122 |
| kenney-space-kit | 17 | 12 | 85 |
| kenney-pirate-kit | 12 | 6 | 77 |
| kenney-mini-dungeon | 9 | 8 | 77 |
| kenney-city-kit-roads | 11 | 7 | 52 |
| kenney-retro-urban-kit | 12 | 10 | 48 |
| kenney-city-kit-commercial | 1 | 1 | 34 |
| kenney-nature-kit | 55 | 4 | 20 |
| kenney-city-kit-industrial | 6 | 3 | 20 |
| kenney-modular-space-kit | 7 | 3 | 12 |
| kenney-castle-kit | 18 | 2 | 10 |
| kenney-platformer-kit | 7 | 1 | 1 |
| kenney-factory-kit | 16 | 0 | 0 |
| kenney-mini-market | 10 | 0 | 0 |

## Appendix B. Placements by map

capitol_mall 305, hollowmere_manor 234, norman_shores 209, riot_junction 202, flatpack_depot 178, iron_tide 157, maple_court 157, undergate_transit 144, glasswork_office 129, diamond_park 129, ironhold_prison 124, grand_marquee 111, rail_stockyard 105, creature_lab 104, sunstone_crag 99, backwoods 99, neon_galleria 98, jade_sanctum 94, apex_ring 85, primeval_park 81, st_johns 73, underdrain 73, serene_city 72, crossroads 61, serpent_gorge 58, eagle_spires 56, runway_nine 55, cinder_foundry 49, pump_tower 48, fernwood_moon 40, gallows_yard 38, neon_spire 37, iron_maw 35, obsidian_orb 32, dustwater 32, glacier_line 31, sushi_belt_sumo 28, halcyon_station 26, twin_spires 24, test_coverage 24, atomic_court 23, razor_edge 23, frost_basin 23, jungle_steps 22, citadel 19, express_lobby 18, ravenscroft_hall 18, concrete_annex 17, dockside_depot 17, dead_reel 16, blackout 16, bunker_cross 15, market_town 15, iron_compound 14, silo_complex 13, reactor 10, verdant_ziggurat 9, coldwater_gulch 8, shingle_point 5, pharaohs_reach 5, sandsweep 4, mercy_ward 4, canyon 4, saltmarsh_harbor 4, sunken_kingdom 3, qasr_medina 3, training_range 2, whiteout_station 2, skyward 1, cedar_lane 1, pantry_raid 1.

## Appendix C. Models with no use found (139)

IDs are without the `prop.` prefix. A star marks one MapMaker's style palettes still offer.

| Pack | Count | Models |
|---|---|---|
| kenney-castle-kit | 15 | `ballista`, `battering_ram`, `castle_gate`\*, `castle_stairs`\*, `castle_tower`\*, `castle_tower_round`\*, `castle_wall`\*, `castle_wall_corner`\*, `castle_wall_door`\*, `castle_wall_half`, `catapult`, `catapult_wrecked`, `drawbridge`, `siege_tower`\*, `trebuchet` |
| kenney-city-kit-roads | 3 | `nc_elevated_pillar`\*, `nc_streetlight_double`\*, `nc_traffic_light_hanging`\* |
| kenney-fantasy-town-kit | 3 | `water_wheel`\*, `windmill`, `wood_stairs` |
| kenney-mini-dungeon | 1 | `pot`\* |
| kenney-modular-space-kit | 4 | `os_bulkhead`\*, `os_bulkhead_window`\*, `os_laser_gate`\*, `os_wall_panel`\* |
| kenney-nature-kit | 1 | `cliff_steps`\* |
| kenney-pirate-kit | 3 | `bottle`, `cannon_mobile`, `mast`\* |
| kenney-platformer-kit | 4 | `conveyor_belt`, `lever_platform`, `saw_blade`, `spike_block` |
| kenney-space-kit | 3 | `nc_monorail_pylon`\*, `nc_skytrain_car`\*, `nc_skytrain_end`\* |
| kenney-train-kit | 3 | `rail_track_wide`, `railroad_broken`\*, `timber_wagon`\* |
| quaternius-house-interior | 5 | `hm_door`, `hm_door_double`, `hm_kitchen_counter`\*, `hm_open_shelf`, `hm_window` |
| quaternius-modular-dungeon | 6 | `dg_arch`, `dg_arch_bars`, `dg_arch_door`, `dg_iron_fence`, `dg_pillar`, `dg_stairs` |
| quaternius-modular-ruins | 7 | `rn_arch_gothic`\*, `rn_bridge`, `rn_cart`\*, `rn_column_square`\*, `rn_door_gothic`\*, `rn_stairs`\*, `rn_window_bars` |
| quaternius-modular-scifi-megakit | 78 | `sf_access_panel`, `sf_beam`, `sf_beam_curve`, `sf_cable`, `sf_clamp`, `sf_column`, `sf_column_astra`, `sf_column_hollow`, `sf_column_large`, `sf_decal_1`, `sf_decal_2`, `sf_decal_a`, `sf_decal_letters`, `sf_decal_line`, `sf_decal_line_bend`, `sf_decal_line_round`, `sf_door_dark`, `sf_door_metal`, `sf_door_simple`, `sf_doorway_blocked`, `sf_doorway_square`, `sf_doorway_tall`, `sf_floor_3plates`, `sf_floor_center_curve`, `sf_floor_dark`, `sf_floor_dark_curve`, `sf_floor_metal`, `sf_floor_metal2`, `sf_floor_simple`, `sf_floor_simple2`, `sf_floor_squares_curve`, `sf_floor_x`, `sf_glass_floor`\*, `sf_glass_floor_wide`, `sf_light_corner`, `sf_light_small`, `sf_light_wide`\*, `sf_low_wall_dark`, `sf_low_wall_metal`, `sf_low_wall_metal_corner`, `sf_low_wall_triangles_corner`, `sf_low_wall_white`, `sf_railing_2`, `sf_railing_3`, `sf_railing_incline_l`, `sf_railing_incline_r`, `sf_railing_incline_short_l`, `sf_railing_incline_short_r`, `sf_railing_round`, `sf_railing_round_small`, `sf_ramp_2`, `sf_ramp_4`, `sf_ramp_short`, `sf_ramp_wide`, `sf_round_platform`\*, `sf_stair_rails`, `sf_stair_rails_4`, `sf_stair_rails_tall`, `sf_stair_rails_wide`, `sf_stairs_2`, `sf_stairs_4`, `sf_stairs_tall`, `sf_vent_small`, `sf_wall_astra`, `sf_wall_astra_broken`, `sf_wall_astra_corner`, `sf_wall_astra_corner_round`, `sf_wall_astra_divided`, `sf_wall_astra_flat`, `sf_wall_astra_flat_window`, `sf_wall_astra_window`\*, `sf_wall_band`, `sf_wall_band_broken`, `sf_wall_band_corner`, `sf_wall_band_corner_round`, `sf_wall_window`, `sf_wall_window_corner`, `sf_wall_window_corner_round` |
| quaternius-survival-pack | 3 | `sv_axe`, `sv_campfire_out`, `sv_can` |
