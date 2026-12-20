# Ancient Suns: kit inventory, reuse and environment controls

Study, 2026-12-20. Lane A helper, documents only (QUEUE.md, "Design, research and prototypes"). This note changes no code, maps, content or assets, claims no format number and orders nothing. It reports capabilities and gaps and makes no artistic choices.

**Sources.** The code, content and maps are cited from origin/main 9b987c761. The brief is cited from origin/wip/gpt-engine-audit e3a023554: `docs/audits/gpt/ANCIENT-SUNS.md` (below, **AS**) and `docs/audits/gpt/PLAN.md` (**PLAN**). This builds on [the 18 Dec art inventory](2026-12-18-art-inventory.md) (**INV**), which covers ART01–03 materials, terrain grounds and the weathering overlay. Those findings aren't repeated here.

**Units.** The grid is 8 m cells and 4 m levels (`packages/shared/src/map/catalog.ts` L138; `setPieces.ts` L103). Tile coordinates are metres from the cell centre, with y from the tile's floor (catalog.ts L31).

---

## 1. The ancient kit against the brief

### 1.1 What every code-built pack tile has in common

These facts apply to every tile in `packTilesAncient.ts`, `packTilesDesert.ts` and `packTilesJungle.ts`.

- **Collision:** a box is `solid` by default, which stops players and shots. `trim` boxes are drawn only (catalog.ts L47). The Ancient helpers: `paint()` gives a solid box a fixed library material, and `trim()` is visual only (packTilesAncient.ts L18–20). Column shafts are solid (L48–57).
- **Material:** almost every Ancient box carries its own `surface`, a fixed library material (catalog.ts L49–53). When drawn, a box's own surface beats everything else (`packages/client/src/mapMeshes.ts` L367–368). Only boxes without one go through `resolveSurface`, the placement's paint and then the theme (`map/surfaces.ts` L32–35). **So no style, role pack or Paint click changes the stone, gold or painted panels of an Ancient pack tile.** Only its derived walls and floors take paint.
- **Snap points:** `ports` (sides and levels; catalog.ts L76). `edgeDefault: 'open'` means unconnected sides stay open (L91).
- **Breakable:** only derived edge walls can break (`breakWalls`, format v54; schema.ts L191–202, L240). A tile's `solids` never break. Open pack tiles (pylon, aqueduct, arch) have no derived walls, so nothing on them can be breached.
- **Thumbnail:** a top-down SVG generated from the tile's own geometry, drawing only boxes below 3.9 m (`packages/client/src/editor/tileIcon.ts` L5–10). The aqueduct's deck and the pylon's terrace don't show in it.
- **Provenance:** the tiles are our own code, with no asset file and no provenance row (`content/provenance.json` has no `egypt.`/`imperial.` entry). Their materials are procedural (gold leaf, lapis, hieroglyphs: `content/materials.json` L38–42) or ambientCG CC0 scans already listed (Sandstone Blocks Tiles142 L153, Rough Sandstone Bricks083 L154, Dressed Limestone Tiles139 L149, Travertine009 L100).
- **Material families:** `familyOf` (catalog.ts L105–110; a placed tile's `family`, format v37, schema.ts L228) exists only for the tunnel kit (`content/tiles/tunnels.json` L7–). No Ancient tile comes in a family.

### 1.2 Pylon, hall, tomb and quay (packTilesAncient.ts)

Every part below is in fixed materials: Sandstone Blocks, Rough Sandstone, Gold Leaf, Painted and Carved Hieroglyphs, Lapis and Adobe. None has a breakable variant or a role.

| Part (id line) | Footprint · height | Key dimensions | Snap points |
|---|---|---|---|
| Temple Pylon `egypt.pylon` (L437) | 3 × 1 cells × 3 levels | Gate 3.2 m wide (x 6.4–9.6), lintel underside 3.6 m. Towers 10.4 m wide to 8 m, cornice to 8.5 m. A terrace at 4 m behind, up 16 × 0.25 m steps (L447–471) | perimeter, level 0 |
| Hypostyle Hall `egypt.hypostyle` (L475) | 1 × 1 × 2 | Four papyrus columns, r 0.62, 7.4 m. Roof 8.0–8.4 m, lapis soffit (L484–490) | all sides, level 0 |
| Sanctuary `egypt.sanctuary` (L494) | 1 × 1 | Dais 0.75 m, naos to 3.2 m (L501–510). Its N, E and W sides are derived walls, so `breakWalls` applies | S only |
| Step Pyramid `egypt.pyramid` (L514) | 4 × 4 × 3 | Five 2 m tiers to a 10 m platform. A stair of 40 × 0.25 m in a 3.2 m cut, capstone to 12.2 m (L522–545) | perimeter |
| Tomb Entrance `egypt.tomb_entrance` (L549) | 1 × 1 × 2 | 16 steps down 4 m under a mastaba, roof 8–8.5 m (L559–567) | N@0, S@1 |
| Tomb Corridor `egypt.tomb_corridor` (L571) | 1 × 1 | 3.2 m wide, 3.5 m ceiling (L580–589) | N, S |
| Burial Chamber `egypt.tomb_chamber` (L593) | 1 × 1 | 7 × 7 m, 3.5 m, two-step dais (L599–611) | all |
| Nile Quay `egypt.quay` (L615) | 1 × 1 | A 2.5 m drop: nine 0.25 m risers on 0.4 m treads, bed at −2.5 m (L624–629) | all |
| River Bed `egypt.river` (L633) | 1 × 1 | Bed at −2.5 m, filled with a Water body (L640–643) | all |
| Sphinx Avenue `egypt.avenue` (L646) | 1 × 1 | 4.8 m paving, 0.6 m plinths (L655) | all |
| Mud-Brick House `egypt.house` (L658) | 1 × 1 | 2.75 m walls, terrace at 3 m (L667–691) | all |

Imperial parts that matter for the brief:

| Part | Key dimensions | Notes |
|---|---|---|
| Aqueduct `imperial.aqueduct` (L260) | Piers 6.6 m apart (z ±3.3), round arch r 3.3 springing at 3.0, so **underside 6.3 m**. Upper arcade, deck at 9.3–9.6 m, channel walls to **10.4 m**. 2.4 m wide (L269–282) | Limestone and travertine, fixed. Ports at level 0 only: nothing snaps to the channel |
| Triumphal Arch `imperial.triumphal_arch` (L236) | Opening 3.4 m (piers ±1.7), arch r 1.7 springing at 3.0, so **underside 4.7 m**. Attic to **8.2 m** (L245–256) | Marble, fixed. Gilded inscription panels are trim (L251–252) |
| Hypogeum Tunnel and Pens, Lift Shaft, Arena Hatch (L335, L356, L381, L400) | 3.6 m passages, 3.5 m high; pen bars are 0.1 m Floor Grate boxes (`thin_metal` ballistic, materials.json L20) | Fixed rubble, timber and iron |
| Colonnade (L218) | Columns 4.6 m on a 0.25 m stylobate, roof 5.4–5.7 m | Its back wall is `kind: 'wall'` and takes the walls' paint (L231) |

### 1.3 The tiered pit (content/setpieces/sunkenarena.json)

- **Sunken Arena** (L6–46): 3 × 3 cells (24 m), levels −1..0, 12 opening ports on the rim (L13–26).
- **Tiles:** `core.arena_pit` and `core.arena_tiers`/`_corner` (`content/tiles/core.json` L2663–2735). Tiers are 1 m deep and 0.5 m high. Each side has a 2 m stair of eight 0.25 × 0.5 m steps (L2701–2703), and the pit floor is 2 m down. All its boxes are floors, so on terrain the pit carves its own hollow.
- **Materials:** roles only (paving, stone, trim; L28–42), so it **restyles fully**. Its low walls and pillars are role-material blocks (L37–42).
- **Breakable:** no breakable variant. Its 14 packs include jungle and desert (L10).

### 1.4 The hypogeum (content/setpieces/hypogeum.json)

- **Pieces:** seven 1–2 cell pieces (L6–183).
- **Tunnels:** `core.tunnel_vault` is a 3.6 m barrel vault springing at 2.2 m to a 3.28 m crown, with `wall`-kind sides (core.json L2223–2237). Those take the `stone` role, and the floor takes `paving`.
- **Hatch Risers** (L77–129) climb by **ladder**, 4 m high and 0.9 m wide (L97, L125). No piece in the family has a stair exit.
- **Fixed parts:** the risers' `imperial.hypogeum_lift` and `arena_hatch` tile parts keep their timber posts and capstan in fixed materials (§1.2).
- **Cage Block:** two portcullis doors as a `doorPair` marker (L147–148, L156).
- **Packs:** imperial, desert, medieval and gothic, not jungle (L10).

### 1.5 Other ancient, jungle and desert content

**Set pieces whose packs include desert or jungle.** I enumerated `content/setpieces/*.json` by reading the files. All are role-material, with these exceptions:

- **`setpiece.temple_pylon`** (courtyardgate.json L118) has 57 parts. Only `paving` is a role. Five fixed materials (Sandstone Blocks, Rough Sandstone, Gold Leaf, both hieroglyph finishes) mean it doesn't restyle. Sunken Kingdom places it twice (sunken_kingdom.json L6801).
- **`setpiece.city_gate_wall`** (courtyardgate.json L79) is roles plus one fixed `core.stone_trim`. Qasr Medina places it once (qasr_medina.json L3649).
- **Arena, carriageway, cliff stairs, courtyard gate, insula, overlook, plaza, stair towers and bunkers** (arena.json L6–163, cliffstair.json L6–67, insula.json L6–110, stairtower.json L6–95…) are all roles. None of these 35 pieces has a breakable block part. Only `carriageway_1` has an option (`east`).

**Desert and jungle pack tiles** are in `packTilesDesert.ts` (houses L345–347, rope bridge and gallery L401–402 at `DESERT_ROOF` = 8 m (L253), dome L559, minaret L626, city gate L680…) and `packTilesJungle.ts` (terraces L410–423, temple L438, arch hall L502, stone bridge L656, waterfall wall L684…).

- **Fixed materials:** there are 78 and 68 `paint(`/`trim(` uses respectively (a grep count), so they share the fixed-material property of §1.1.
- **Stone Bridge Span:** a 3.4 m deck with an arched soffit (packTilesJungle.ts L656–676).

**Styles.** Jungle Ruins (`content/styles/jungle.json`, 37 lines) and Desert City (`content/styles/desert.json`, 39 lines) give the seven roles plus facade, door and glass, and **no `building` block**. Buildings in those styles get no trim (`building.trim`) and no `upper` storey rule. Imperial has a full trim set (imperial.json L37–61). A style without `trim` makes none (`packages/shared/src/editor/buildingTrim.ts` L13–14).

**Props.**

- **Ancient pack:** 36 props in `content/props/tiletrigger-ancient.json`, including Reed Boat `eg_reed_boat` (L251), Felucca, Stele and Pyramidion.
- **Elsewhere:** Bell `mv_bell` (tiletrigger-medieval.json L102). Waterfall `jg_waterfall` is 8 m and `collide: none` (tiletrigger-styleprops.json L238–243).
- **Tint:** a placed prop takes a `tint` (schema.ts L522–526) and has its own health and `unbreakable` (L514–517).

### 1.6 The brief's dimensions against the kit

**The aqueduct cell (AS L199):** 3.80 m between the feet, a flat underside at 6.20 m and the top at 8 m.

| Candidate | Foot gap | Underside | Top | Restyles? |
|---|---|---|---|---|
| Imperial Aqueduct | 6.6 m | 6.3 m | 9.6 m deck, 10.4 m walls | no (fixed) |
| Triumphal Arch | 3.4 m | 4.7 m | 8.2 m | no (fixed) |
| Vaulted Tunnel (as a passage) | 3.6 m | 3.28 m crown | — | yes (walls/stone role) |
| Jungle Stone Bridge | 3.4 m deck | arched soffit | — | no (fixed) |

None matches. The brief's cell is exactly two 4 m levels high. Its 3.8 m gap fits one 4 m bay or one 8 m cell with 2.1 m piers.

- **Fixtures:** a comparison fixture can be built today from free blocks. Blocks take any material, tint, tilt to 45° and `breakable`/`startHidden` (schema.ts L628–667). AS L199 says a plain arch is enough.
- **Catalog part:** a reusable catalog part at these dimensions doesn't exist.

**The three desert maps:**

| Map | Scale | Built from | Settings |
|---|---|---|---|
| **Qasr Medina** (format 66, theme `core.desert_city`) | Bounds 104 × 136 m, height 16 (qasr_medina.json L3622). 195 grid tiles on cells x −6..6, y −8..8, level 0 only (138 Yards, then desert houses, bridges, stairs, walls, towers, dome and minaret). Rope bridges and roofs at 8 m (DESERT_ROOF) | 2 free blocks, 63 props, one City Gate Wall | No terrain. No time, weather or ambience set |
| **Sunken Kingdom** (66, `core.egypt`) | Bounds 192 × 176 m, height 30 (L6773). 122 tiles over cells x −11..10, y −10..9, levels −1..1: Hall of Columns ×24, Mud-Brick House ×17, Hypogeum Tunnel ×10, Hypostyle ×8, Colonnade ×8… | 47 free blocks in the two sandstones (tops ≤ 4.95 m), 10 water bodies, 175 props, two Temple Pylons. Terrain 121 × 121 at 2 m (L6389–6391) | No time, weather or ambience set |
| **Sunstone Crag** (57, `core.tomb`) | Bounds 298 × 298 m, height 12 (L20724). **No tiles**: 544 free blocks, 482 of them Travertine. The pyramid is 4 m tiers (3.6 m blocks under 0.4 m slabs, tops 4, 8, 12, 16 m… to 30.1 m) | 465 props, 9 water bodies. Terrain 151 × 151 at 2 m (L20250–20252) | `ambience: "desert"` (L20752) |

None of the three carries `setPieceDefs`, `lookDefs` or `groups`. Sunstone Crag's 544 unnamed literal-material blocks are the largest restyle case on main.

### 1.7 What's missing for the seven maps, as the brief describes them

Each line is a capability gap. This is not map design.

1. **An aqueduct span at 3.8 / 6.2 / 8 m that restyles,** with a removable accent group (AS L199–205). Nothing matches (§1.6), and the closest pieces are fixed-material.
2. **Ancient kit parts that restyle.** The pylon, hall, tomb, quay, aqueduct and arch can't be re-themed (§1.1). Two Suns asks for "the same cut stone under different ornament", with one aqueduct repaired in copper (AS L140).
3. **Breakable versions.** There's no breakable ancient part: no shutter, removable screen or brace plate (AS L73, L144, L153). Free breakable blocks and `destructible` boards or walls (schema.ts L371–386) are the current tools. No shipped ancient piece uses them.
4. **Story props to be kept replaceable** (AS L221): a small clay boat, a water gauge with notches, sun discs or lock faces, and gate teeth. The nearest are Reed Boat and Bell (§1.5). These would be new assets and need an owner order.
5. **A hypogeum exit by stair** (the spillway's "visible stair", AS L146). The risers use ladders (§1.4).
6. **Wear lines.** Chalk and flood lines and damp stone (AS L108, PLAN ART03): INV §7 covers these (salt and damp are gaps).
7. **A bell cue and positioned water sound** (AS L15, L63): see §3.
8. **A ring turning about a vertical axis** (AS L122). A mover's `angles` turn about a horizontal hinge only (schema.ts L912–923, L933–934). I have not tested whether a yawed group can stand in.

---

## 2. Reuse and restyle today

| Mechanism | What works now | What doesn't | Smallest change that helps | Format change? |
|---|---|---|---|---|
| **Material roles and styles** | Seven material roles: stone, trim, floor, paving, roof, wood, metal (schema.ts L1319). Also facade, door and glass (L1322). A style maps each role to a material and tint (`content/styles/*.json`, 15 styles). A placement picks a style (`pack`, L1730–1731) and the map theme's default otherwise. The player's own looks are `my_*`, up to 32 a map (L1349–1356). | No accent or ornament role: gold bands, lapis fans and inset diamonds must borrow `trim` or `metal`, or stay literal. Jungle and Desert give no building trim or upper rule (§1.5). | (a) An eighth role, e.g. `accent`. (b) Content: `building.trim` in jungle and desert. | (a) **Yes**: the role enum (L1319), SetPieceRoleValues (L1326–1337) and every style. Owner/GPT. (b) No format change, but it changes pictures of buildings already in those styles, and the material choice is art. GPT. |
| **Per-part paint** | `overrides.paint` by part index wins over role and look (setPieces.ts L451–456, block parts L476–479). Paint's "This surface only" writes it. "Across this piece" sets the role, or paints every part given the same literal material (`packages/shared/src/editor/paintTargets.ts` L185–196). A block part's literal material is used as given (setPieces.ts L566–578). | Paint is **per placement**: the same accent on four copies is four edits. A literal-material part is never reached by a style. On a tile part, paint changes only its slots. A box with its own `surface` ignores it (mapMeshes.ts L367). | **Promote to role:** on a map's own (`local.*`) piece, turn every part with material M (and tint) into `{role: R}` in the definition, so every copy and every style follows. `MaterialRef` already exists (schema.ts L1381). Make set piece already does this, but only for materials that exactly match the dominant style's role values (`packages/shared/src/editor/setPieceEdit.ts` L189–195, L296–298). The 25 aqueduct blocks in seven finishes (AS L199) mostly won't match. This is the **first missing editor operation** the brief asks about (AS L207). | **No** |
| **Linked structures** | A set piece placement is already an instance: it names a definition and is expanded at load (setPieces.ts L1–20). Buildings made in the Build tool are linked copies, with Edit in place and Save re-expanding every copy (docs/STRUCTURE_DESIGNER.md L155–171). | Per-copy changes, Make unique and Explode-to-parts for a building are phase 4. The buttons are disabled (`packages/client/src/editor/setPieceTools.ts` L974–981; STRUCTURE_DESIGNER.md L260–265; QUEUE L156). For a non-building `local.*` piece, I found no in-place part editor: the inspector offers Explode and Save as (setPieceTools.ts L1400–1408). | Keep to the queued phase 4 (QUEUE L156). Nothing new is proposed for Ancient Suns. | Phase 4 adds `overrides.edges`/`things` (STRUCTURE_DESIGNER.md L262), so yes, already planned |
| **Modular components** | Tiles snap by ports. Set pieces declare `opening`/`door` ports (sunkenarena.json L13–26). Buildings sit on a 4 m bay grid with storeys, openings in any edge style (`OPENING_STYLES`, schema.ts L339), roofs, plinths and Trim (schema.ts L1600–1660; buildingTrim.ts L1–14). The tunnel kit's material families give the same shape and collision in another family (tunnels.json). | The code-built pack tiles have fixed materials and no family (§1.1). They can't be converted to parts: Convert to parts refuses tiles with "shapes of their own" (`packages/shared/src/editor/buildTool.ts` L2078). | Let a code-built tile declare `familyOf` variants (the tunnel mechanism) so an Ancient part can come in a second family. Or give `LocalBox` an optional role hint that only an explicit placement or style override uses. The family route keeps every map unchanged while `family` is absent. | **No** for families (field since v37). The role-hint route changes how existing placements resolve, so it needs a picture check on Sunken Kingdom, which places 24+17+10+8 such tiles. The family materials are an art choice: GPT. |
| **Removable ornament as a group** | Per placement: untick parts one by one (`overrides.hide`, schema.ts L1749; setPieceTools.ts L1378–1398). Shipped pieces can carry `options` whose choice swaps parts in and out (`when`, schema.ts L1359–1377, v42/v49), and the inspector shows them (setPieceTools.ts L1345–1362). MapMaker `groups` select and move loose things together (schema.ts L1763–1768; play ignores them). | MapMaker can't author `options`/`when` on a map's own piece: only shipped JSON has them. Unticking N parts on M copies is N × M clicks and is undone per copy. A group is for loose entities, not parts of a piece. | **Make option from selected parts:** in a `local.*` definition, name a choice (e.g. "Ornament: on/off") and tag the chosen parts with `when`. Every copy then gets one switch, and restyling is unaffected. | **No** (v42/v49 fields) |

**The brief's step list (AS L207):** change style, override one accent, undo, save, reopen and import. With today's controls, these work on any set piece:

- Change style: the Materials rows and style picker (setPieceTools.ts L1336–1342).
- Override one accent: Paint, "This surface only".
- Undo: each is one command (`updateSetPieces`, paintTargets.ts L236–239).
- Save, reopen and import: the defs travel in `setPieceDefs` (schema.ts L1890), and Import checks unknown materials (setPieceTools.ts L986–993).

What fails is the step before: getting the fixed-finish blocks onto roles in the first place.

---

## 3. Environment controls in MapMaker today

All of these are set in MapMaker's Map settings, "Time of day & weather" (`packages/client/src/editor/skyWeatherSection.ts` L68–200).

| Control | What a map author sets | Where it lives | What's missing | Gap type |
|---|---|---|---|---|
| **Lighting** | Light entities: colour, intensity 0.1–5, range 1–30 m, fixture, start off, blink, sign text, ground area (schema.ts L881–910). Blocks of glowing materials light their surroundings (`glowLight`, L648–652). Logic: on, off, toggle, colour, flash, blink (`packages/shared/src/map/logic.ts` L149–157) | `entities[]` of kind `light`; `logic` | No logic control of the sun, sky or ambient light (ACTION_TYPES L81–116). An eclipse is lights plus timers only, which is what AS L82/L86 ask for ("authored lane states, independent of… the host's sun"). | — (works as the brief wants) |
| **Fixed hour vs day cycle** | Time of day 0–24 with presets (skyWeatherSection.ts L78–113). Day cycle Off, or 12/24/48/96 min; absent means 24 (L115–122; `packages/shared/src/map/dayCycle.ts` L22–27). Under a starfield the time changes nothing (L124–129) | `timeOfDay`, `dayCycle` (schema.ts L1903, L1909) | No logic event at an hour (EVENT_INFO L40–58). Automated runs pin the default cycle (dayCycle.ts L9–10, L57), so a captured "fixed hour" needs `dayCycle: 0`. None of the three desert maps sets an hour (§1.6), so they play the sky's hour on the default 24 min cycle. | Authoring (A): set explicitly on fixtures. Runtime (B): sunrise and dusk over the round length |
| **Weather** | Fall (none, rain, snow), how hard, wind, fog banks and clouds (skyWeatherSection.ts L131–181; `packages/shared/src/map/weather.ts` L13–24). Backdrop haze and mist (schema.ts L1205–1206) give a light haze without weather | `weather`, `backdrop.haze`/`mist` | Fixed for the match; changing weather and wet surfaces are later work (PLAN L239). No dust or haze preset, though the brief wants none ("No sandstorm", AS L96). Low graphics draw no rain or snow, only fog (`packages/client/src/weatherVisuals.ts` L21–22). | Runtime (B): Low and High readability |
| **Indoor and sheltered audio** | One indoor bed per map: hum, hall, cellar or hangar, or none (`packages/shared/src/map/ambience.ts` L19–28; skyWeatherSection.ts L188–199). Under a roof the outdoor bed fades and the indoor one comes in over about a second (`packages/client/src/game/loopAudio.ts` L269–317). Rain under a roof drops to 0.4 and wind to 0.5 (`packages/client/src/game/weatherAudio.ts` L21–24) | `indoorAmbience` (schema.ts L1881) | One indoor bed for the whole map: a market roof and a cistern can't differ. No desert, jungle or temple interior bed. "Soften the rain under the potters' roof" (AS L63) already happens by itself. | Runtime (B): shelter mix. New beds need assets (owner) |
| **Localized ambience** | Nothing. The bed is map-wide (`ambience`, schema.ts L1876; by theme otherwise, ambience.ts L52–61). Jungle and desert beds turn to crickets map-wide after dark (L64, L76–79). Logic `sound` plays four global cues: alarm, chime, buzzer, boom (logic.ts L117, L141) | — | No positioned loop or sound zone. I found no sound for the waterfall prop or water bodies. The Sonniss creek, water and rain loops in `content/sounds.json` (from L4675) are offered only as weapon active sounds (`packages/client/test/weaponManager.test.ts` L105). Not expressible: "waterfall audible outside" (AS L63), "crickets in one shaded niche" (AS L53), "drips underground" except as the map's single indoor bed (AS L108), "a vendor still calling" (AS L96), and bells (AS L15, L23). | Both: a new zone or emitter field (format change) and a runtime mixer. Owner/GPT decision |
| **Host overrides** | The host picks a weather preset and a day cycle, taking effect from the next match (`packages/shared/src/sim/rules.ts` L246–254). `matchWeather` replaces the map's weather outright, fog included (weather.ts L62–63) | `MatchRules` | The host can't pick an hour and the map can't refuse an override: a host can play snow on Qasr Medina. No host control of ambience. | Runtime (B) checks. A "map keeps its weather" flag would be a format and host change: decision |
| **Reduce flashing** | Logic-driven light blink and flash are calmed: a pulse at most once a second, flash to 1.35×, eased (docs/LOOK.md L1045). Weather has no lightning (weather.ts L6–7). The day cycle moves smoothly (dayCycle.ts L13–17). Cloud shadows are softened (LOOK.md L1065) | the player's setting | Nothing missing for the brief's warnings, provided tells are steady lights, movers or shapes (AS L163 "No flashing"). Any new tell effect needs a flicker-check moment (CLAUDE.md, "Accessibility"). | Runtime (B) |
| **Muted play** | Sound captions caption logic cues: Alarm, Objective lost, Objective chime (`packages/client/src/game/soundCaptions.ts` L69–71). `boom` plays the explosion sound (`packages/client/src/game/sessionAudio.ts` L1013). Ambience never captions (L66). Captions are **off by default** (docs/AUDIO.md L479) | the player's setting | A muted player gets no bell or timing cue unless the map also shows one: a `message` action, a light or a mover (logic.ts L138–165). Authoring a visual twin for every audio tell is manual. | Authoring (A): fixture shows a visual twin. Runtime (B): muted check |

---

## 4. Ranked improvements lane A could build

These are ranked by value for the seven maps, then by smallness. Each can be tested alone: a unit test on the shared command, plus the `editor` e2e flow, plus Undo, save, reopen and import. **D** marks a step that needs an owner or GPT decision.

1. **Promote a material to a role in a map's own set piece.** A Paint or inspector action: "Make Sandstone Blocks this piece's Stone". It rewrites every part of a `local.*` definition that has that material and tint to `{role}`, so all copies follow styles. Also offer the mapping in Make set piece when a finish doesn't match the dominant style. This unblocks the aqueduct pilot and the 13 private definitions (PLAN L232). **No format change.**
2. **Make option from selected parts** for a map's own set piece: one named on/off switch per copy for an ornament group (the three diamonds, AS L205). It is restyle-safe and uses the existing `options`/`when`. **No format change.**
3. **An Ancient material family for code-built pack tiles.** Extend `familyOf` from the tunnel kit to the Ancient tiles, so a placement can pick a second family with the same shape and collision. Engineering only. Maps without `family` are unchanged. **No format change. D:** which materials each family uses is art direction (GPT).
4. **The neutral aqueduct fixture's plain arch as a role-only shipped set piece** at 3.8 / 6.2 / 8 m, with its accent blocks under an option. Built from blocks, with no new asset, after item 1. **D:** a new catalog part, dimensions from AS L199 (GPT confirms it belongs in the catalog rather than in fixtures only).
5. **A breakable block part in one shipped ancient piece,** as the documented pattern for "breach a marked panel". The mechanism exists (behaviour `breakable`, `respawnSeconds`; schema.ts L628–647). Lane B owns bot traversal of a broken block. **D:** which piece.
6. **Jungle and Desert `building.trim` and `upper`.** Content only. **D:** art choice, and it changes pictures of any existing buildings in those styles.
7. **An `accent` material role.** **D, format change** (schema.ts L1319–1337 and every style).
8. **A bell logic cue.** **D:** a new sound asset and caption rule. The `SOUND_CUES` list is validated by the map schema, so an older client refuses it, which is a format question.
9. **Positioned ambience.** An optional loop on a zone, or a sound emitter. **D:** format change, runtime mixer (lane B), and asset selection from the Sonniss bundle.
10. **A map flag that keeps its authored weather and hour against the host.** **D:** format change plus host UI (rules.ts L246–254).

Not proposed here: new tint fields, red dust, the ART03 overlay (INV §10), phase-4 linked-copy work (QUEUE L156), and any new rendering system (AS L229).
