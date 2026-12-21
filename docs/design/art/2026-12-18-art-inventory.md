# MapMaker art collections ART01–ART03: inventory and gap list

Study, 2026-12-18. Lane A, the ART study helper. The owner approved the three collections on 2026-12-18 (GPT MASTER.md, "MapMaker art collections"; PLAN.md, "MapMaker art direction").

This is a study (QUEUE.md, "Design, research and prototypes"): documents, pictures and throwaway code only. Nothing here lands code, edits a map, claims a format number or orders an asset. The study code is on `proto/art01-study` and is never merged.

All counts are from origin/main abb5e0858.

## 1. Headline

| Collection | Families looked at | Covered today | Tint-able (data only, or a one-line tint) | Real gaps (a new pattern) |
|---|---|---|---|---|
| ART01 Natural Terrain | 9 named by GPT (of a ~25-surface target) | 2: leaf litter, exposed roots | 5: red clay, river silt, rippled sand, basalt, ash | 2: alpine scree, lunar dust |
| ART02 Architecture & Interiors | 12: GPT's 7 named finishes, plus the 5 palette finishes in the courtyard study | 4: matte limestone floor, plain sandstone floor, ochre plaster, woven wall coverings | 5: ivory tile, copper edge, jade inlay band, lapis fan tile, embossed metal | 3: parquet, linoleum, acoustic ceiling panels |
| ART03 Weathering | 5 treatments | 1: clean (today's finishes) | 2 in part: chipped and overgrown exist only as baked variants of a few materials | 2: damp, salt-stained. All five want one shared, optional overlay (section 7) |

"Tint-able" means it can be made today with no new code. On a procedural pattern, that is a recolour (a new entry with new `base`/`accent`). On a scanned set, it is a tint. Section 3 covers a catch with terrain tints.

The ART01-a pictures (section 9) show that a tint works as a stopgap only. Recoloured Packed Dirt reads as flat paint near the camera. Tinted Desert Sand turns into a featureless brown. The patterns for clay, silt and rippled sand read better at every distance and stay distinct in greyscale. I recommend patterns for these three.

## 2. How materials and patterns are made today

- **The library:** `content/materials.json`. It holds 155 materials, 36 Structure themes, 10 Ground themes and 30 tint swatches. That is the "201 entries" in HANDOFF: 155 + 36 + 10. Each material is one of two kinds:
  - **Procedural:** 94 materials. Each names a `pattern` with `base` and `accent` colours. There are 52 pattern ids (`PATTERN_IDS`, packages/shared/src/map/materials.ts). Their painters are our own code in `packages/client/src/materials/patterns.ts`, made from hash, value noise, fbm and edge distances. Each painter returns a seamless RGBA tile, painted at load: 128 px, or 256 px for the `FINE_PATTERNS`. The same pixels feed the GPU texture and the palette thumbnail. There is no normal map, so the relief is painted in.
  - **Scanned:** 61 materials on 59 texture sets. Each names a `texture`: an ambientCG CC0 set listed in content/textures.json. `tools/content/prepare-textures.mjs` downloads it and keeps the colour and OpenGL normal maps at 512 px JPEG. The files are in `packages/client/public/textures/` (4.4 MB on disk), with a budget of 160 kB per file. For a scanned material, `base` is only the average colour, used by minimaps and icons.
- **Other fields:** `scale` (metres per repeat), `shine`, `emissive`, `surface` (a gameplay type in content/surface-types.json), an optional `ballistic` override, `wrap`, `shadeLift` and `notes`.
- **Drawing:** `packages/client/src/mapMeshes.ts`, a StandardMaterial per style key (material plus tint). The tint is the material's `diffuseColor`: a multiply, so it can only darken. Faces that share a style merge into one mesh. `mergeSources()` can also pack opaque styles together into one texture atlas.
- **Atlases:** the only atlases are the prop palette atlases (`build-palette-atlas.mjs`, for props). Library materials are not atlased.
- **Tints:** a theme slot, a Style role (content/styles/*.json, 15 styles), a tile or block surface, or a hand-paint override can each carry a `tint`. MapMaker offers the 30 swatches first, but any `#rrggbb` is allowed.
- **Styles:** content/styles/*.json gives each Style roles: stone, trim, floor, paving, roof, wood and metal, each a library material and tint. Each also has a facade, door, glass, `upper` and posts. Jade Empire leans on `jungle` (Jungle Ruins: carved_stone, temple_sandstone, mossy_stone, pbr_mossy_cobble, palm_thatch, gold_leaf). Sunken Dynasty leans on `desert` (Desert City: ashlar, sandstone_tiles, worn_paving, stucco, cedar, brass).

## 3. The terrain's grounds and their limits

- **What a ground is:** any material in the Ground category, plus the two pre-v45 layers Mossy Rock and Hex Paving (`isGroundMaterial`, packages/shared/src/map/terrain.ts). That makes 21 today. The 19 in the Ground category are Packed Dirt, Packed Snow, Snow Drift, Lake Ice, Shingle, Sea Bed, Root Cover, Grass, Moss, Forest Floor, Gravel, Desert Sand, Snowy Ground, Ice, Asphalt, Wet Asphalt, Lava, Dusty Road and Parking Bays.
- **The limit, `MAX_GROUNDS = 16`, is per terrain, not per library.** A map's terrain lists at most 16 painted grounds plus the base from its Ground theme, and a cell stores 0–16. The library can grow by ~25 surfaces with no format change. A single map still paints at most 16 of them, and Ground paint refuses a 17th until an unused one is dropped.
- **No tint on terrain cells.** A cell names a ground and nothing else. A ground's look on the terrain is `groundStyle(id)`: the material plus a code table, `GROUND_TINTS`. Today that table holds only Gravel (`#8f877b`), because its photo reads as snow in daylight. So the "tint of an existing ground" route on terrain is one of two things:
  1. A recolour of a procedural ground: a new library entry with the same `pattern` and new `base`/`accent`. This is data only.
  2. A tinted scan: a new entry naming the same `texture`, plus a `GROUND_TINTS` line in code. The tidier option is an optional `tint` field on materials. That is a content-schema change, not a map format change. Either is the lead's call. Tints only darken, so Desert Sand (#a08a64 average) cannot be lifted to GPT's #D9AE70.
- **The ground's behaviour kind:** `terrainMaterialFor` gives each ground a behaviour kind: plants, the Environment brush, and the ground past the border. It goes by the old layer, then `NEAREST`, then `BY_PATTERN`, then the base colour's hue. **A trap:** recolouring the `snow` pattern into sand gives a ground that behaves as snow (no plants, the snow filters). A new pattern needs a `BY_PATTERN` line, or it falls to the colour guess. Clay and silt guess as dirt and the ripples as sand, which is right.
- **Ground themes:** a Ground theme's `base` and its order are load-bearing. The v45 migration picks a map's base by the order of `groundThemes`. Changing a theme's `base` re-skins every unpainted cell of every map on it. So new surfaces only add to themes' `grounds` lists (what MapMaker offers first), or add new Ground themes at the end. GPT flags the current pairings: Jungle Temple with Moorland, Orbital Station with Urban, Volcanic on Wet Asphalt. New options stay explicit, and existing maps keep their look.
- **Draw cost:** each distinct ground a terrain shows is its own set of terrain meshes, plus the soft-border blend meshes (`buildTerrainBlend`). More grounds per map means more draw calls until `mergeSources()` packs them. This is lane B's to measure.

## 4. What a new ground or finish entry must name

From docs/CONTENT_PIPELINE.md ("How to add a material or theme"), content/surface-types.json and content/vfx.json:

| Field | Rule | ART notes |
|---|---|---|
| `id` | `core.<name>`; never renamed or removed once a map uses it | e.g. `core.red_clay`, `core.river_silt`, `core.rippled_sand` |
| `displayName`, `category` | palette group; terrain grounds must be `Ground` | ART02 finishes go in Tile / Stone / Wood / Metal / Paint / Fabric |
| `pattern` + `base` + `accent` (or `texture`) | a new pattern is code first: its id in `PATTERN_IDS`, a painter in patterns.ts, and `FINE_PATTERNS` if it needs 256 px | this study proposes three painters (section 9) |
| `scale`, `shine` | metres per repeat; 0–1 | clay 4, silt 4 (shine 0.12, damp), ripples 3 |
| `surface` → ballistic class, impact, footsteps | one of the 24 surface types. Ground ones: `dirt` (soil; dirt steps), `sand` (soil; sand steps), `gravel` (soil; gravel steps, stone sound), `grass`, `snow`, `rock` (stone class; hard steps) | clay and silt `dirt`; ripples and lunar dust `sand`; ash `dirt` or `sand`; scree `gravel`; basalt `rock` |
| `ballistic` | an override of the class alone; rarely needed | none expected |
| Impact look | content/vfx.json `map.impacts` by surface type (dust colour, chips) | red clay throws the brown `dirt` dust (#7d6a52). A red dust needs a new surface type (`clay`) and an impact row. It is optional, and is an effect, so the flicker check applies only if it brightens |
| `BY_PATTERN` (terrain.ts) | the ground's behaviour kind | clay `dirt`; silt `dirt` (or `mud`, "Dark earth", which has no plants); ripples `sand` |
| Ground theme `grounds` | add to the lists only; never change a `base` | Moorland and Desert for ART01-a, plus a possible new "Riverbank" theme at the end |
| Fixture | `packages/shared/test/fixtures/materials-resolved.json` changes; review it with `UPDATE_MATERIAL_FIXTURE=1` | shows the ballistic class and terrain layer of each |
| Provenance | procedural patterns are our own code: no asset file and no provenance row (like the 52 today). A scanned set is an ambientCG CC0 download listed in textures.json (pack licence on file). This study downloaded nothing. A new scan is a download, so it needs the lead's go-ahead. Kit-style generated images (like `kit/weathering.webp`) are recorded as generated and owned | prefer procedural (owner: "favor original in-house procedural content") |
| Checks | `pnpm content:materials`, `pnpm typecheck`, `pnpm test:changed`, the `editor` and `visual` e2e flows; Undo, save and reopen; collision unchanged (a material never changes collision) | PLAN.md "For later implementation" |

No material needs network code or a map format number: maps carry the id.

## 5. ART01 Natural Terrain Expansion (target ~25 surfaces)

GPT named 9 families. The other ~16 surfaces of the target would be variants of these (wet and dry, colour, coarse and fine). The table names what covers each family today.

| Family | Covered today by | How | Verdict |
|---|---|---|---|
| **Red clay** `#AD5738` | Adobe (`core.pbr_adobe`, Clay005 scan) is the closest look, but it is Stone category, so not paintable on terrain. Packed Dirt's `noise` pattern recoloured | a data-only recolour | **tint-able**; the pattern is better (section 9) |
| **River silt** `#604139` | Sea Bed (`noise`, green-grey) or Packed Dirt, recoloured; Desert Sand's scan tinted `#997891` (a `GROUND_TINTS` line) | recolour or code tint | **tint-able**; the pattern is better |
| **Wind-rippled sand** `#D9AE70` | Desert Sand (flat; a tint can't lighten it); Snow Drift's `snow` painter already draws ripples, but a sand recolour of it behaves as snow (section 3) | scan; recolour, with the snow trap | **tint-able**; the pattern is better |
| Leaf litter | Forest Floor (Ground037 scan); Root Cover's leaves | existing ground | **covered** |
| Exposed roots | Root Cover (`roots` pattern, Style Pack 06) | existing ground | **covered** (a lighter "few roots" recolour is a variant) |
| Alpine scree | Gravel (fine, round), Shingle (`pebbles`, round), Mossy Rock and Frozen Rock (Stone category) | none reads as angular scree | **gap**: an angular-stones pattern (Worley cells, lit tops) |
| Volcanic ash | Packed Dirt or Sea Bed recoloured grey | data-only recolour | **tint-able** (a cinders variant would be a pattern) |
| Basalt | the `hex` painter (Hex Tiles, a Tile) recoloured dark reads as columnar basalt tops; Layered Rock (Stone category) | data-only recolour in the Ground category | **tint-able** |
| Lunar dust | Desert Sand tinted grey (code tint), or a recolour of `noise` | flat | **gap**: regolith with small craters and footprint-scale grain |

Existing controls for the first comparison: Packed Dirt, Desert Sand, Root Cover and Moss (all Ground), and Dressed Limestone (`core.pbr_limestone`, Stone) as the walking strip. Following GPT, the strip is "existing paving on built paths", not a ground, so the path stays a block or tile surface.

## 6. ART02 Architecture & Interiors (target ~30 finishes)

| Finish | Covered today by | Verdict |
|---|---|---|
| Matte limestone floor `#DBBE94` | Dressed Limestone, Travertine, Sandstone Tiles (with a tint) | **covered** |
| Plain sandstone floor | Sandstone Tiles, Sandstone Blocks (Tiles142) | **covered** |
| Ochre plaster | Sun Plaster (`core.plaster`), Rough Plaster with a tint, Weathered Plaster (`stucco`) | **covered** |
| Woven wall coverings | the `weave` painter (Canvas, Carpet, Wattle) recoloured; Burlap, Army Canvas scans; Damask Wallpaper (`stripes`) | **covered** (recolours) |
| Ivory tile `#F1DAB2` | White Tiles tinted ivory (a tint darkens white, so this one works) | **tint-able** |
| Copper edge `#995730` | Brass or Gold Leaf (`plain`, shiny) recoloured | **tint-able** |
| Jade inlay, a stepped band `#28634E` on ochre | Temple Inlay Tiles (`inlay`: teal and gold lozenges) recoloured; Carved Temple Stone's `fret` painter is already a stepped fret (Mesoamerican greca) and recolours to jade on ochre | **tint-able** as a finish. Placing it as one band above the opening, repeated once inside, is a Trim/Dress placement: it builds on the 3b Trim pass |
| Lapis fan tile `#204584` on ivory | Blue Dome Tiles' `scales` painter draws lapped discs, which read as fans when recoloured; Zellige, Lapis Paint | **tint-able** first; a true fan motif is a pattern if the owner wants more than scales |
| Embossed metal | Tread Plate (MetalPlates006 scan), Steel Plate (`plates`), Prefab | **tint-able** for industrial; a decorative embossed panel is a pattern |
| Parquet | Oak Planks, Old Floorboards (straight boards only) | **gap**: a herringbone or basket pattern |
| Linoleum | Painted (Gloss) and Terrazzo approximate it | **gap**: a sheet with faint marbling and seams |
| Acoustic ceiling panels | `tiles` recoloured white at 0.6 m gives a lay-in grid without perforations | **gap**: a perforated lay-in tile |

ART02's alignment needs (patterns aligned across wall bays and at corners; GPT) touch `wrap` and the Dress builder. Hand paint, storey overrides (`upper`) and Trim must be preserved. That belongs to the Trim lane and is noted here only.

## 7. ART03 Weathering and environmental details

**What exists:** baked aged variants of a few finishes. Weathered Plaster (`stucco`), Damaged Plaster (`spalled_plaster`: plaster fallen to brick), Mossy Stone Slab, Mossy Planks, Mossy Cobbles, Mossy Castle Stone, Graffiti on Brick, Rusted Metal, Rusted Plating, Weathered Planks and Siding, Charred Wood, Snowy Concrete, Frozen Rock and Worn Paving. Each is a separate material, so every aged look is another library entry.

| Treatment | Today | Verdict |
|---|---|---|
| Clean | every finish as it is | covered |
| Chipped | Damaged Plaster only (plaster over brick) | partly covered, as a baked variant |
| Damp | Wet Asphalt (shine 0.85) is the only damp look | gap |
| Salt-stained (a chalk line above damp stone; the Sunken Dynasty water level) | nothing | gap |
| Overgrown (moss in shade) | Mossy Stone, Planks and Cobbles; the Moss ground | partly covered, as baked variants |

**The kit's weathering** (CONTENT_PIPELINE "The kit's weathering"; `tools/content/kit/weathering.mjs`, `packages/client/src/content/kitWear.ts`):
- **The picture:** one 384 px lossless webp, generated and owned. Its red channel is a rust field and its green channel is streaks.
- **The masks:** the kit generator writes two per-vertex masks (rust and streaks) into the family's TEXCOORD_0.
- **The shader:** a material plugin (GLSL and WGSL, medium and high) projects the picture in world space along each face's dominant axis. A sample 7.3× larger varies the mask over metres, so no repeat shows at 20 m. Where texels shrink below a pixel it falls back to the average, so nothing shimmers. Low draws none of it, and one material and texture are shared.

**Can ART03 reuse it?** The method fits, but the masks don't exist on level geometry. Library materials draw on merged level and terrain meshes with no per-vertex masks. A reusable ART03 overlay would keep the kit's parts: world projection, a macro sample, the sub-pixel fade, medium and high only, one shared texture. It would derive its masks in the shader from what the level already has:
- **Damp and salt:** height above the floor or the nearest water top (a band), for the damp darkening and the salt line.
- **Overgrown:** an up-facing normal, plus being low and in shade.
- **Chipped:** nearness to a box edge or corner, from the face UV.

It would stay static and optional: a per-surface choice in Dress or Paint, so existing maps change nothing. It would keep tread nosings, openings, breakable cues and team markings clean. This is shader work: lane B owns the rendering cost and behaviour, and lane A owns the catalog and MapMaker choice. One more material plugin is a "major architecture" question only if it grows beyond the kit's; it doesn't need to.

The cheaper alternative is more baked variants (×5 per finish), which grows the library and texture memory linearly. I'd use baked variants only for the 2–3 most-used finishes.

## 8. Risks

- **The ground limit:** 16 painted grounds plus the base per terrain. A map that adopts many ART01 surfaces will meet it; Ground paint already handles that. No change is proposed. Raising it would change a map format number and is an owner question.
- **Texture memory** (lane B's area; sizes only). Uploaded as RGBA8 with mips (×4/3):

  | Item | GPU memory | Download |
  |---|---|---|
  | A 512 px scanned set (colour + normal) | ≈ 2.8 MB | 25–160 kB per JPEG |
  | A 128 px pattern | ≈ 87 kB | 0 B (painted at load) |
  | A 256 px fine pattern | ≈ 350 kB | 0 B |

  ~25 new ART01 surfaces as fine patterns would cost ≈ 8.7 MB across the library. Only the ones a map uses are uploaded, so with at most 16 per map the cost is ≤ 5.6 MB. As new scans they would cost ≈ 70 MB across the library. Patterns are ~8× cheaper; this is another reason to prefer them. Painting costs CPU at load: 65k painter calls per 256 px pattern, cached per material, which is small. Lane B should still record the first-frame cost.
- **Draw calls:** each extra ground a map shows adds terrain and blend meshes until merged (section 3).
- **Shipped maps' looks:** never change an existing id, `base`, `accent`, `scale`, a Ground theme's `base`, or the order of Ground themes. Add to `grounds` lists and new themes only. `GROUND_TINTS` entries must name only new ids. Today's `fret`, `inlay` and `scales` users (Carved Temple Stone, Temple Inlay, Blue Dome Tiles) keep their colours: ART02 recolours are new entries.
- **Readability:** the clay pattern's first version (regular cracked plates) read as paving next to the path. Ground patterns must stay lower in contrast than the walking strip (section 9). Fine detail at 256 px aliases at a distance, though the mips handle it. Lane B should check the Low and phone views.
- **Gameplay:** a new `surface` type (red dust) touches impacts. Ballistic classes stay within soil and stone, so there is no TTK change.
- **Process:** one catalog writer (lane A). The paused terrain session's claims must be checked before terrain.ts (`GROUND_TINTS`, `BY_PATTERN`) is touched. ART02 must not collide with the Trim pass's content/styles claim.

## 9. Proposed first batch, ART01-a: red clay, river silt, rippled sand

**The study:** GPT's one-courtyard comparison, drawn by the client's own renderer from a throwaway map. The map has four identical courtyards, one per variant, under one fixed light: noon, clear, no wind. Each courtyard has a watercourse on the left, a 3 m Dressed Limestone path up the middle, three broad steps and a square gateway ahead, and a shaded gallery on the right.

**The variants:**

| Theme | Tint (no new code) | Pattern (three new painters) |
|---|---|---|
| Jade Empire | clay = Packed Dirt's `noise` recoloured #ad5738; silt = Desert Sand's scan tinted #997891 | `study_clay`: mottled worked clay with hairline drying cracks that never close into tiles. `study_silt`: flow laminae, damp blotches, a few pebbles, shine 0.12 |
| Sunken Dynasty | sand = Desert Sand tinted #fff4e0, which can't reach #D9AE70; silt as above | `study_ripples`: asymmetric wind ripples (gentle windward face, a lee shadow), wandering crests, fine grain; silt as above |

**The pictures:** `docs/pictures/art01-study-*.jpg`. Each sheet sets the tint (left) against the pattern (right).

| Picture | What it shows |
|---|---|
| art01-study-swatches.jpg | flat swatches: the three candidates, each with its tint and its controls (Packed Dirt, Sea Bed, Root Cover, Desert Sand, Snow Drift, Moss, Dressed Limestone, Travertine, Dusty Road, Adobe) |
| art01-study-jade-approach.jpg / -sunken-approach.jpg | from the path's start toward the gateway, eye height |
| art01-study-jade-inside.jpg / -sunken-inside.jpg | from inside the gateway, looking back over the bank and the path |
| art01-study-jade-overhead.jpg / -sunken-overhead.jpg | near top-down |
| art01-study-jade-near.jpg / -sunken-near.jpg | eye height at the path's edge, the bank and the water 5–10 m away |
| art01-study-jade-far.jpg / -sunken-far.jpg | elevated, ~45 m away |
| art01-study-jade-phone.jpg / -sunken-phone.jpg | the approach at one phone split-screen seat (360 × 203) |
| art01-study-jade-grey.jpg / -sunken-grey.jpg | the approach in greyscale |
| art01-study-jade-low.jpg / -sunken-low.jpg | the approach on Low graphics |

**What the pictures show** (I looked at each one):

- **Red clay.**
  - *Tint:* Packed Dirt recoloured is right in colour but reads as flat velvet near the camera (jade-near, jade-approach). From above, its 3 m blotch repeat shows as a grid (jade-overhead).
  - *Pattern:* the hairline cracks give it scale and the dry-clay read at every distance. But near the path they close into polygons that can read as crazy paving beside the limestone (jade-near, right). That conflicts with "keep the walkable strip light and quiet".
  - *Verdict:* pattern, with about half the crack density and softer cracks (cracks only in patches, nothing within ~2 m of a laid surface; that is a map choice, but the default should be sparse).
- **River silt.**
  - *Tint:* Desert Sand × `#997891` comes out salmon pink, nowhere near `#604139`, because the scan's lit colour stays light. A multiply tint cannot reach a dark target from a light scan. This is the clearest case against the tint route.
  - *Pattern:* reads as dark, damp, laminated silt, and parts the clay from the water cleanly in colour and greyscale. At far and overhead distances it is close to shadow-dark: lift it about 10 % so a bank in shade doesn't read as a hole. Its pebble dots repeat visibly from above: fewer, smaller and less regular.
  - *Verdict:* pattern, lifted.
- **Rippled sand.**
  - *Tint:* Desert Sand cannot be lightened, so the tinted quadrant is today's Desert ground unchanged. It even merges with the ground past the border (sunken-far).
  - *Pattern:* the ripples read at once at every distance and on Low, and give direction (sunken-near). Up close they are strong; about 30 % less relief would be calmer.
  - *Verdict:* pattern, toned down.
- **The walking strip.**
  - *Jade:* in greyscale, Dressed Limestone stays clearly lighter than clay in both versions (jade-grey).
  - *Sunken:* the rippled sand's luminance is close to the path's (sunken-grey, right). The path reads by texture, not by value. Either darken the sand base a step (toward `#c99e62`) or use a paler strip (Travertine or a lighter limestone).
  - Recommendation: darken the sand, since GPT asks for the walkable strip to be the lightest thing.
- **Phone split-screen size** (jade-phone, sunken-phone): the path, the bank and the water all stay legible in both versions; the patterns' texture mostly disappears and their colour carries. **Low** (jade-low, sunken-low): the patterns draw as on High; the water turns flat cyan on Low.
- **Study artefacts:**
  - The quadrants sit side by side, so a neighbouring courtyard shows at the edge of some overhead and far frames.
  - The ground past the terrain's border is the map's default ground, not a study surface.
  - The swatch sheet's clay is the revised (softer) painter used in the renders.

**The batch I propose (lane A, once the Trim pass has landed and readiness allows):**
1. **Three patterns.** `PATTERN_IDS` gets `clay`, `silt` and `ripples`. The painters come from the study, with the tuning above: sparser clay cracks, lifted silt with irregular pebbles, gentler ripples and a darker sand base. Add `FINE_PATTERNS` and `BY_PATTERN` lines, and one more round of these pictures before landing.
2. **Three Ground materials.** `core.red_clay` (dirt), `core.river_silt` (dirt, shine about 0.12) and `core.rippled_sand` (sand).
3. **Ground themes.** Add them to the `grounds` lists of Moorland and Desert (and Woodland for clay). No `base` changes and no new tint code.
4. **The path.** Dressed Limestone stays the walking strip (existing paving), so the batch adds no new material for the path.
5. **Checks.** The resolved-materials fixture, the materials generator, the typecheck, `test:changed`, and the `editor` and `visual` flows. Then a MapMaker Ground-paint check (Undo, save and reopen), and before and after pictures of a shipped map on Moorland and on Desert, which must be identical.
6. **Lane B first.** Lane B takes its baseline before the batch lands (texture bytes, draw calls, shader warm-up, frame-time tails, one and two views) on the same camera path. A red dust surface type is a separate, optional follow-up.

**Next study candidates:** alpine scree and lunar dust (ART01's two real gaps), then ART02-a (the jade fret band and the lapis fan as recoloured finishes placed with Trim).

## 10. For the lead and the owner

1. **The tint route on terrain:** new entries that recolour procedural patterns are data only. A tinted scan needs a `GROUND_TINTS` code line or an optional material `tint` field. Which do you prefer, if any tinted scans are wanted? This study recommends patterns, which need neither.
2. **Red impact dust for clay:** do you want it? It needs a new surface type plus an impact row.
3. **ART03's shared overlay:** a world-projected shader overlay like the kit's, or baked variants? The overlay is lane B's rendering work, kept optional and static.
