# Replacing Kenney and Quaternius assets: engineering proposal

**Status: Complete** · 2026-12-22, 23:07 UTC · Report name `in-house-replacements`

- **Topic:** QUEUE, Features, "Kenney and Quaternius out of the game" (takes in "Retire the Kenney Nature Kit"). Asked for in GPT's MASTER.md, "Parallel Claude reviews".
- **Reviewed revision:** main `1b88e1e70`. First pass on `8db5f91c5`; placements, catalogue and every line cited here were checked again on `1b88e1e70`.
- **Method:** reading code, map files, provenance and model files. No builds, tests, CI, browser runs, captures or assets. How things look, frame cost, bot play and mixed-version play are therefore **unverified**.
- **Authority:** evidence and proposals only. This starts, lands, removes and releases nothing. Migration timing stays with the owner; looks stay with the owner and Astra.

"K/Q" below means Kenney or Quaternius. An "alias" is the existing load-time rule that plays an old prop ID as an in-house kit piece without editing the map.

## Summary

1. **Order proposed:** a small safety step, then (1) an ancient stone kit, (2) Ancient Suns camp and vessels, (3) home interiors.
2. **Clearing placements won't clear the packs.** Code also draws K/Q rocks, logs and clutter past the border of up to 52 of the 90 map files, Step Temple among them. Files whose props are already aliased still ship.
3. **The alias test protects less than it seems.** For pieces with finer collision boxes it doesn't compare those boxes, and it never compares the drawn shape that shots are tested against.
4. **A new kit piece can lock out a guest on an older build.** Ship the pieces in one release and switch the aliases on in a later one.
5. **Packages 1 and 2 save materials; package 3 may not.** Home interiors are worth doing for the owner's rule, not for speed.

## Part A. Observations

### A1. The scenery past the border

`BELTS` and `THEME_BELTS` ([backdrop.ts L1241-L1263][belts]) name about 20 K/Q models. `buildBelt` ([L488][buildbelt]) places them outside the playable area, drawn only, with no collision.

- By configuration, 52 of the 90 map files (training and test maps included) can draw some. The rest have borders that replace the belt, water or no ground, or an all in-house belt.
- Ancient Suns:

| Map | K/Q placed | K/Q the scenery can draw |
|---|---:|---|
| Cradle of Idols (`jungle_steps`) | 22 | `pillar`, `rocks_tall` |
| Step Temple | 0 | `rock_large`, `log_big` |
| Vinefall Sanctum | 0 | none: its forest border replaces the belt |
| Qasr Medina | 3 | `rock_large`, `rocks_tall`, `rock_spire_tall`, `rock_flat`, `debris` |
| Sunken Kingdom | 3 | `rock_flat`, `rock_large`, `debris` |
| Sunstone Crag | 99 | `rock_flat`, `rock_large`, `debris` |

- In-house species for rocks and logs already exist (`env.rock.*`, `env.deadwood.log`).
- Neither lane's agreed share names this scenery. Lane B's covers "the skylines' fronts".

### A2. What an alias does and doesn't guarantee

The contract is in [kitProps.test.ts L169-L195][contract].

| Property | Checked? |
|---|---|
| Overall size and collision bounds | Yes, exact |
| Health, debris, blast, concealment | Yes, exact |
| Bullet material class | Yes, unless listed in `REMATERIALLED` |
| One box stays one box | Yes |
| Finer boxes (139 of the 260 placed K/Q models) | **Only that they stay inside the old bounds** ([L177-L186][finer]); the whole-suite check leaves them out ([L273-L276][reshaped]) |
| Drawn shape that shots hit | **No.** Shots test the closest-detail triangles ([propShotShapes.ts L10-L16][shots]) |

So an arch, tent or cart can pass the test and still change routes, sight lines and what a bullet hits.

### A3. Traps tied to an ID or a name

| Trap | Where | Affects |
|---|---|---|
| Rocks collide as two tiers when the category is "Rocks & Wood" and the ID contains rock, boulder, stone or cliff | [geometry.ts L718][isrock], [L786][tiers] | `stone_pillar`, `campfire_stones` |
| Hanging props are listed by ID | [settle.ts L277][hanging] | `hm_chandelier` |
| Bullet material is guessed from the name where no surface is set, with concrete as the fallback | [gunplay.ts L956][matclass] | Most stone pieces and urns are concrete; `cart` is thin metal because it contains "car" |
| The old ID must stay in the catalogue | [kitProps.test.ts L159][mustexist] | Every aliased prop, so its file can't simply be deleted |
| An aliased prop may not be named by any set piece, Dress recipe, Style Pack or scenery belt | [retiredProps.test.ts L17][retired] | All of these change in the same commit as the alias |

### A4. Old and mixed builds

- The host sends the map already aliased. A guest's build refuses any prop it doesn't know as an error ([validate.ts L601][unknown], [session.ts L3109][welcome]).
- Joining checks only the protocol and the map format ([matchHost.ts L931][mfhost], [server.ts L634][mfserver]). `docs/ADMISSION_COMPATIBILITY.md` doesn't mention props.
- The rejoin rule treats only "map format is newer" as final ([rejoinPolicy.ts L29][rejoin]), so this refusal may be retried.
- The other way round, a newer guest on an older host would alias the map itself. With different finer boxes, the two would disagree about collision.
- All of this is read from code and hasn't been reproduced.

### A5. What still ships

- 695 K/Q files in provenance: 544 props, 50 character files, 46 weapon, vehicle, turret and projectile models, 37 sounds, 6 city, 6 creature and 6 Neon pack files.
- K/Q prop models total 21.6 MB. 77 are aliased already and still ship, because MapMaker shows a map as made.
- The packs that really left the build used another route: the map is rewritten on every load, in MapMaker too ([natureAliases.ts][nature]).

### A6. New use that hiding the palette won't stop

- Of 1,408 visible palette props, 414 are K/Q. Hiding them all empties 11 headings: Sci-Fi, Sci-Fi Base, Sci-Fi Platforms, Sci-Fi Walls, Sci-Fi Decals, Pirate & Coast, Castle & Siege, Trains & Rail, Survival, Ruins and Dungeon.
- About 95 of the 204 models named in Dress recipes are live K/Q (a text count).
- 14 stock set pieces hold K/Q props, 7 of them on St. Jasper's.
- The content check approves by licence, not by creator ([build.mjs L188][licence]), and the creature rule names the Quaternius licence outright ([L471][creature]).
- `docs/ROADMAP_V1.md` still calls Quaternius packs approved ([L8][roadmap]).

### A7. Materials, by package

The 260 placed K/Q models use 88 shared materials. All 217 in-house kit families use 11. The saving is uneven:

| Package | K/Q materials today | Freed per map if it lands alone | Reading |
|---|---:|---|---|
| 1 · Ancient stone | 6 | 0.7 on average, 3 at most | Pays off together with package 2 |
| 2 · Camp and vessels | 18 | 2.0 on average, 7 at most | Best saving of the three |
| 3 · Home interiors | **2** | 0.7 on average, 2 at most | Can **add** materials: 6 of its 26 maps have no kit fabric yet, 14 no kit plastic |

Packages 1 and 2 together remove all 11 K/Q prop materials from both Cradle of Idols and Sunstone Crag, and add a few kit ones. Sunstone Crag's 28 K/Q models weigh 1.7 MB and about 79,000 triangles at closest detail.

### A8. Corrections to existing notes

- **St. Jasper's "in-house today" list** ([section 6][stj], lane B): six kinds are listed. Five don't have the old piece's proportions, so under the current test they need new families.

| Old piece | Size (m) | Nearest kit piece | Size (m) |
|---|---|---|---|
| `hm_armchair` | 1.571 × 1.04 × 1.2 | `kit.sofa.armchair` | 0.905 × 0.85 × 0.758 |
| `hm_couch` | 2.553 × 1.04 × 1.2 | `kit.sofa.two_seat` | 1.811 × 0.85 × 0.758 |
| `hm_fireplace` | 1.776 × 1.4 × 0.633 | `kit.wall.fireplace` | 3.2 × 3.6 × 0.8 |
| `altar` | 2.132 × 1 × 1.34 | `kit.table.altar` | 3 × 3.2 × 1.24 |
| `hm_table_round` | 2.583 × 0.78 × 1.35 | `kit.table.round` | 1.511 × 0.8 × 1.745 |
| `hm_rug` | 1.744 × 0.03 × 2.531 | `kit.library.rug` | 2.6 × 0.03 × 3.8: **usable** at about 0.67, since nothing collides |

- **CAMPUS-LAMPS as QUEUE words it** ([lane A notes L732][lamps]) gives today's Kenney posts new glass and a black variant. That builds on K/Q, which the rule rules out. Lane A's 22:43 UTC note already points to in-house lamps; the queue line should follow.

## Part B. Proposals

### B1. Families by reach and risk

Counts are props placed directly in the 90 map files. Props inside set pieces are extra, and some families overlap.

| Order | Family | Placements / maps | Risk | Form | Agreed lane |
|---|---|---|---|---|---|
| 0 | Scenery past the border | up to 52 maps | Very low | Existing in-house species | **Unassigned** |
| 1 | Ancient stone (16 IDs) | 149 / 11 | Medium: cover | Modular kit, two individual statues | Map holder, A for the kit |
| 2 | Camp, vessels, dressing (23 IDs) | 324 / 40 | Low to medium | Procedural, a few individual pieces | Map holder, A for the kit |
| 3 | Home interiors (25 IDs) | 1,197 / 26 | Medium: volume, set pieces | Procedural kit | A |
| 4 | Lamp posts (`lightpost`, `lantern_post`, `lightpost_double`) | 209 / 27 | Medium: light positions | Modular post and head | A, with CAMPUS-LAMPS |
| 5 | Barrels and containers | ~321 / 47 | Medium to high: main cover | Modular kit | A |
| 6 | Graves and the rest of the ruins | ~404 / 27 | Low to medium | Extends package 1 | A |
| 7 | Sci-fi and station | ~415 / 32 | High: a map's whole look | Modular kit | A |
| 8 | Rail | 181 / 9 | Medium | Modular kit | A |
| 9 | City buildings; creatures; Skyfighter | – | High | Individual originals | A; B; B |
| 10 | Backup weapon and vehicle models | ~102 items | Medium | In-house backups | B |
| Held | 33 sound IDs, shared skeleton, base clips | every match | Highest | No change now | – |

**Lamps can go earlier.** Lane B measured the street lantern as the most seen K/Q piece on St. Jasper's: within 30 m on 42 % of the way to flags and hills. If CAMPUS-LAMPS is built in-house at the old sizes, its pieces are the alias targets for all 209 placements, and nothing is built twice.

### B2. Step 0: safety work (effort: small)

1. **Content check by creator**, with an allow-list of today's files that can only shrink.
2. **MapMaker:** hide all 414 entries in one change, and take them out of Dress recipes and Style Packs with it. Existing maps keep working. The owner should see the 11 empty headings (A6) before agreeing.
3. **Comparison tool** for each old and new pair: a grid of rays against both drawn shapes, plus a diff of the finer boxes. It closes both gaps in A2.
4. **Two releases:** new families first, their aliases in a later release. The hub and dedicated servers need the new catalogue before any map names the pieces. The alternative is to switch aliases on together with a map format step that is already planned, because the format check then refuses old guests clearly.
5. **Scenery:** swap the belt's rocks and logs to in-house species. It needs no new art and doesn't affect joining.
6. **Docs:** correct ROADMAP_V1.md.

### B3. Package 1: ancient stone kit (effort: medium)

Clears 73 of Ancient Suns' 127 placements. Family names are proposals. Sizes are width × height × depth in metres; the new piece keeps them exactly. "AS" is placements in Ancient Suns, "All" is placements and maps in total.

| Old ID | Proposed family | Size | Boxes | Triangles | AS | All |
|---|---|---|---:|---:|---:|---|
| `obelisk` | `kit.ruin.obelisk` | 1.107 × 3.2 × 1.107 | 5 | 76 | 18 | 23 / 5 |
| `pillar` | `kit.ruin.pillar` | 0.591 × 3 × 0.591 | 5 | 152 | 2 | 2 / 1 |
| `column` | `kit.ruin.column` | 1.545 × 3.4 × 1.545 | 12 | 104 | 2 | 6 / 2 |
| `rn_column_broken` | `kit.ruin.column_broken` | 0.428 × 1.6 × 0.428 | 1 | 634 | 12 | 32 / 6 |
| `rn_column_round` | `kit.ruin.column_round` | 0.823 × 5 × 0.823 | 7 | 1,010 | 4 | 7 / 3 |
| `rn_wall` | `kit.ruin.wall` | 3.995 × 4 × 0.572 | 1 | 1,296 | 4 | 4 / 1 |
| `rn_wall_broken` | `kit.ruin.wall_broken` | 4.088 × 4 × 0.587 | 6 | 976 | 6 | 11 / 4 |
| `rn_wall_half` | `kit.ruin.wall_half` | 0.996 × 2 × 0.285 | 1 | 632 | 2 | 3 / 2 |
| `rn_wall_hole` | `kit.ruin.wall_hole` | 3.995 × 4 × 0.571 | 10 | 912 | 2 | 2 / 1 |
| `rn_wall_arch_ivy` | `kit.ruin.wall_arch` | 4.01 × 4 × 0.317 | 9 | 2,602 | 2 | 3 / 2 |
| `rn_arch_round` | `kit.ruin.arch` | 4.376 × 5 × 0.695 | 30 | 2,956 | 2 | 3 / 2 |
| `rn_buttress` | `kit.ruin.buttress` | 0.964 × 5 × 0.794 | 7 | 674 | 6 | 6 / 1 |
| `stone_pillar` | `kit.rock.stone_pillar` | 3.455 × 3.5 × 2.401 | rock tiers | 136 | 6 | 6 / 1 |
| `dg_pedestal` | `kit.ruin.pedestal` | 0.977 × 1.1 × 0.983 | 5 | 1,844 | 1 | 14 / 6 |
| `rn_statue_stag` | individual original | 1.294 × 2.6 × 0.714 | 13 | 4,042 | 2 | 16 / 6 |
| `rn_statue_fox` | individual original | 0.792 × 2.2 × 0.984 | 5 | 2,152 | 2 | 11 / 6 |

**Risks**
- `stone_pillar` keeps its rock collision only if the new ID contains "stone" or "rock", the category stays "Rocks & Wood" and it has no finer boxes.
- Sunstone Crag scales its obelisks 2.6 to 3.8 times. The old one has 76 triangles, so it can't be the detail budget for a piece 8 to 12 m tall.
- Calling these pieces stone instead of concrete changes how bullets pass through (resistance 6,000 instead of 7,000). Keep concrete unless the owner decides otherwise.
- One alias gives one look on all 11 maps. Point it at a neutral stone; other finishes are variants chosen with Replace all.

**Acceptance**
- The alias test passes. The ray and box comparison is attached, with every difference explained.
- Navigation, routes and objectives are unchanged on all 11 maps.
- Kit materials only. The package's triangles per map are no higher than today; single simple Kenney pieces may use more.
- Pictures reviewed from above, from inside and at every level of detail, the scaled obelisks among them, on Low, Medium and High.

### B4. Package 2: Ancient Suns camp and vessels (effort: medium)

Clears the other 54 placements.

**2a, no collision (20 in Ancient Suns; 84 on 21 maps in all). Land first.**

| Old ID | Size | Triangles | AS | All |
|---|---|---:|---:|---|
| `plant_small` | 0.27 × 0.4 × 0.27 | 102 | 4 | 8 / 4 |
| `lantern` | 0.279 × 0.45 × 0.279 | 224 | 2 | 21 / 7 |
| `campfire` | 1.019 × 0.4 × 0.987 | 305 | 2 | 6 / 4 |
| `banner` | 2.413 × 2.6 × 0.402 | 200 | 4 | 10 / 4 |
| `awning` | 0.864 × 1 × 3.03 | 68 | 2 | 3 / 2 |
| `rn_candles` | 0.581 × 0.4 × 0.556 | 844 | 2 | 12 / 5 |
| `dg_coin_pile` | 0.432 × 0.3 × 0.429 | 3,220 | 2 | 9 / 6 |
| `dg_coin_bag` | 1.543 × 0.4 × 0.776 | 976 | 1 | 2 / 2 |
| `dg_skull` | 0.261 × 0.2 × 0.19 | 1,392 | 1 | 13 / 7 |

**2b, solid or breakable (34 in Ancient Suns; 240 on 38 maps in all).**

| Old ID | Size | Boxes | Health | AS | All |
|---|---|---:|---:|---:|---|
| `rn_urn` | 0.639 × 0.8 × 0.639 | 2 | 25 | 5 | 34 / 10 |
| `rn_urn_broken` | 0.698 × 0.6 × 0.698 | 7 | – | 3 | 11 / 5 |
| `dg_vase` | 0.775 × 0.9 × 0.775 | 1 | 20 | 4 | 13 / 3 |
| `dungeon_barrel` | 0.978 × 0.9 × 0.978 | 2 | 40 | 1 | 27 / 12 |
| `coffin` | 1.059 × 0.6 × 1.547 | 2 | 40 | 2 | 9 / 5 |
| `dg_chest` | 1.05 × 0.8 × 0.733 | 1 | – | 2 | 12 / 6 |
| `stump` | 0.46 × 0.6 × 0.46 | 1 | 60 | 2 | 55 / 5 |
| `log` | 0.54 × 0.6 × 2.165 | 1 | 60 | 2 | 10 / 4 |
| `tent` | 2.511 × 2.2 × 2.512 | 29 | 40 | 2 | 6 / 3 |
| `tent_canvas` | 2.511 × 2.2 × 2.512 | 39 | 40 | 4 | 19 / 7 |
| `sv_tent` | 2.683 × 1.9 × 4.576 | 39 | – | 4 | 18 / 7 |
| `cart` | 2.668 × 1.6 × 4.004 | 24 | – | 1 | 12 / 6 |
| `rowboat` | 2.27 × 0.7 × 1.959 | 15 | 60 | 1 | 12 / 5 |
| `fountain` | 9.167 × 2.2 × 9.167 | 39 | – | 1 | 2 / 2 |

**Form:** one turned-shape generator covers urns, vases, barrels and the fountain. Tents, banners and awnings are procedural cloth on poles. The cart and rowboat are individual pieces. Our own obelisks, vases, dory, chest and fountain (`tiletrigger-*` packs) are design references: none has the old size, and an alias may only point at a kit family.

**Risks**
- `stump` and `log` must keep bark, 60 health and their size. The existing nature swap would lose that, so they need kit families.
- `cart` is thin metal today by accident of its name. Keep it or list it in `REMATERIALLED`; that's a decision, not a side effect.
- Flames must stay at the same point on the lantern and campfire.
- Tents have 29 to 39 boxes. Simplifying them changes cover and where players fit.

**Acceptance:** as package 1, plus identical health, debris and concealment, and no K/Q prop drawn on the six Ancient Suns maps on main, scenery included. New lights and flames follow Reduce flashing.

### B5. Package 3: home interiors (effort: large)

25 IDs, 1,197 placements on 26 maps. This is the widest reach. Its value is the owner's rule, not frame cost (A7). Three landings:

| Landing | IDs | Placements / maps | Why this order |
|---|---|---|---|
| **3a** · no collision | `hm_desk_lamp`, `hm_floor_lamp`, `hm_houseplant_tall`, `hm_houseplant`, `hm_potted_palm`, `hm_rug` | 306 / 22 | Can't change play. Touches two set pieces |
| **3b** · seats, storage, beds | `hm_chair_wood`, `hm_chair_office`, `hm_shelf_large`, `hm_bookshelf`, `hm_nightstand`, `hm_side_table`, `hm_stool`, `hm_dresser`, `hm_bed_single`, `hm_bunk_bed` | 588 / 24 | Generators mostly exist; no set piece holds one |
| **3c** · kitchen, bath, soft seats | `hm_armchair`, `hm_fireplace`, `hm_kitchen_counter_long`, `hm_fridge`, `hm_kitchen_sink`, `hm_toilet`, `hm_bathroom_sink`, `hm_shower`, `hm_bathtub` | 303 / 23 | New toilet, shower and tub generators; touches the dorm, gym and pool set pieces |

Leave `hm_chandelier` out until the hanging list (A3) handles kit pieces.

**Risks**
- Set pieces, Dress recipes and Style Packs change in the same commit.
- St. Jasper's is under map holds, and its performance comparisons are pinned to one map file. Agree the timing with lane B.
- Beds and chairs collide as several small boxes, which is where players and bots snag.

**Acceptance:** as package 1, plus doors and aisles checked in the dorms, materials and draws no higher on St. Jasper's in matched views, and an old saved map taken through open, undo, save, export and Replace all in MapMaker.

### B6. Duplicates to fold together

One family with variants can serve each same-size pair: `tent`/`tent_canvas`, `banner_red`/`banner_green`, `supply_truck`/`flatbed_truck`, `sf_low_wall_plates`/`sf_low_wall_triangles`, `sf_floor_squares`/`sf_floor_center`, `fountain`/`fountain_square`, `container_car_red`/`container_car_blue`. Where finer boxes differ (the tents), pick one set and compare the other against it.

Merged props copy their vertices, so a heavier replacement can cost more memory than its shared material saves. Report both.

### B7. Old maps, provenance and rollback

- **Player maps:** aliases apply at load; saved files don't change. Aliases, families and variant numbers are never removed once a map may name them.
- **Provenance:** each piece is recorded as ours, with its generator and seed. The two statues are tried in-house first; a Meshy model needs the owner's yes for that one model.
- **Rollback of a look:** remove the alias line. The old model returns as long as its file still ships, so keep it for at least one weekly version. Maps saved after Replace all name the new family, so the family stays.
- **Removing files** is a later, separate step with the owner's approval. It needs a record of each old prop's size, boxes, surface, health and debris, and a rewrite on every load as the nature pack has. A model no official map places may still be in a player's map.

### B8. Dependencies

- **Group 2 pickup sounds.** The sound comes from the effect kind ([sessionAudio.ts L822][pickup]), so new weapons and throwables would play Kenney's `pickup.weapon` and `pickup.throwable`. The [Group 2 choices][g2] ask for replacements first, while the owner's rule keeps existing sounds for now and allows no new use.
  - *Recommended:* a sound ID per new item, with Sonniss or in-house audio. Existing sounds stay as they are.
  - *Alternatives:* replace just those two shared sounds early, which needs an exception to the hold; or accept the shared sounds for a time, which is new use.
- **Shared skeleton and base clips** stay, by the rule on main ([CLAUDE.md L81][rule]). Every character uses them.
- **Weapons and vehicles:** 32 K/Q weapon models are fallbacks only. The Skyfighter's main model is Quaternius.
- **Live work:** `wip/kit-flagpole` (`3c5d0f4a3`) edits the kit's generated tables, so kit work queues behind it and rebuilds them after. FACADE-CORNERS edits `geometry.ts`; LANE-A-NEXT-4 edits `map/setPieces.ts` and the palette builder. `wip/campus-pieces-2` and the shower and houseplant repairs are on main already.
- **Cradle's current review:** switching an alias on would change what both sides of that comparison draw. Wait, or pin its build.

## Part C. Outstanding decisions

**For the owner**
1. When migration starts (already in QUEUE, "Waiting on the owner").
2. Hiding all 414 palette entries at once, given the 11 empty headings. *Recommended: yes, since the rule already excludes new use.*
3. Whether ancient stone stops bullets as concrete, as today, or as stone. *Recommended: keep concrete in this migration.*
4. The Group 2 pickup sound route. *Recommended: a sound ID per new item.*
5. Any file removal, later.

**For the owner and Astra:** the neutral stone, the Ancient Suns finishes and the two statues.

**For the leads:** who takes the scenery belt, and the CAMPUS-LAMPS wording (A8).

## Part D. Uncertainties

- Nothing was rendered. The scenery finding is what the code is set to draw, not what was seen.
- The older-guest refusal and the newer-guest collision difference are read from code.
- Material counts are not draw calls; the draw saving is unmeasured.
- The Dress recipe count is a text scan and may be a few off.
- Counts cover all 90 map files. QUEUE's smaller totals leave out retired, training and test maps.
- Effort is relative (small, medium, large), not a time estimate.

## Part E. Recommended next checks

1. **Scenery (either lead):** open Step Temple and look past the border for the Kenney rocks and logs.
2. **Older guest (lane B):** join a host whose map names a new kit piece from a build that lacks it. Note the message and whether it retries.
3. **Finer boxes (lane A):** for the pieces already aliased, compare old and new boxes and drawn shapes. That shows how much the current test has let through.
4. **Materials (lane B):** measure draws on Sunstone Crag before package 1, as the baseline for packages 1 and 2.

## Sources

| Source | Revision |
|---|---|
| main | `1b88e1e70dba56852541ff31c53ba831f4a0d104` |
| GPT's MASTER.md (`wip/gpt-engine-audit`) | [`613d8862a`][master] |
| Lane A's notes (`wip/notes-lead`) | [`2b95a74e3`, QUEUE L859][queuea] |
| Lane B's notes (`wip/notes-b`) | [`7880c5159`][queueb] |
| In-house asset study | [`a9cf61395`][study] |
| St. Jasper's list and sight counts | [`97a6f2b10`, section 6][stj] |
| Group 2 choices | [`7d7b3c533`, L48-L62][g2] |

[belts]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/backdrop.ts#L1241-L1263
[buildbelt]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/backdrop.ts#L488
[contract]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/test/kitProps.test.ts#L169-L195
[finer]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/test/kitProps.test.ts#L177-L186
[reshaped]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/test/kitProps.test.ts#L273-L276
[mustexist]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/test/kitProps.test.ts#L159
[retired]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/test/retiredProps.test.ts#L17
[shots]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/sim/propShotShapes.ts#L10-L16
[isrock]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/map/geometry.ts#L718
[tiers]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/map/geometry.ts#L786
[hanging]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/map/settle.ts#L277
[matclass]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/sim/gunplay.ts#L956
[unknown]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/map/validate.ts#L601
[welcome]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/game/session.ts#L3109
[mfhost]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/game/matchHost.ts#L931
[mfserver]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/server/src/server.ts#L634
[rejoin]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/game/rejoinPolicy.ts#L29
[nature]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/map/natureAliases.ts#L1-L14
[licence]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/tools/content/build.mjs#L188
[creature]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/tools/content/build.mjs#L471
[roadmap]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/docs/ROADMAP_V1.md#L8
[pickup]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/game/sessionAudio.ts#L822
[rule]: https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/CLAUDE.md#L81
[lamps]: https://github.com/Dsoto1/splitters/blob/2b95a74e3675b6833c7f88c2410c2957ca66841f/docs/QUEUE.md#L732
[queuea]: https://github.com/Dsoto1/splitters/blob/2b95a74e3675b6833c7f88c2410c2957ca66841f/docs/QUEUE.md#L859-L862
[queueb]: https://github.com/Dsoto1/splitters/blob/7880c5159f761b6bd3bfa37405944f943fcea777/HANDOFF.md
[master]: https://github.com/Dsoto1/splitters/blob/613d8862a35779304dfc18c263ceecbc11f0cf63/docs/audits/gpt/MASTER.md#L35-L55
[study]: https://github.com/Dsoto1/splitters/blob/a9cf6139573670e1e40dd816cbb50182438e02b0/docs/design/art/2026-12-22-in-house-assets.md
[stj]: https://github.com/Dsoto1/splitters/blob/97a6f2b1002431c1c0cf6975c6fcce9aa670d9ee/docs/map-briefs/st_johns/MAPMAKER_REQUESTS.md#L280-L325
[g2]: https://github.com/Dsoto1/splitters/blob/7d7b3c533d9a909b3a9e1e2b27c54ddef83a474c/docs/weapons/2026-12-22-group2-choices.md#L48-L62
