# Content Pipeline — Building the Sandbox

**Status:** proposal, adopted direction.

The team hand-makes the toy box: building pieces, materials, colours, props, interactive objects, character parts and costume pieces, weapons, sounds, and the in-house tools. Players combine those parts their own way (see [`PLAYER_EXPRESSION.md`](PLAYER_EXPRESSION.md)). There are no player-uploaded assets and no generated content (see `OPEN_QUESTIONS.md`, "Decisions"). This document is how the team makes and ships the parts.

## 0. What players get to play with

Breadth and *combinability* matter more than polish per item. Every part shares the grid, scale, attach-point and material rules, so any piece works with any other and each new option multiplies the possibilities.

| Toy box | Vertical slice (M1–M6) | Growth after the slice |
|---|---|---|
| Structural pieces | ~15–20 graybox tiles (11 today) | More shapes per family: big rooms, ramps, bridges, balconies, pits, windows, open-air platforms |
| Materials and tints (painted per surface) | ~20 starter materials + tint swatches (M1.5) | Large library across all world families |
| Themes (default palettes for every piece) | 1 hand-made theme + the prototype grid look | 3–4 themes in Phase 2, then one per world family (tomb, gothic, lab, space station…) |
| Props / dressing | Small set (crates, barrels, cover, lights) | Per-theme prop sets, freely placed |
| Interactive objects | Doors, buttons, destructibles, trigger volumes, pickups, spawners | Elevators, teleporters, hazards, turrets, vehicles later |
| Logic blocks | WHEN → IF → DO with a starter set of events/conditions/actions, plus templates | More blocks and templates, then the visual graph |
| Character parts (heads, torsos, limbs, hands, feet, outerwear, attachments, accessories, swatches) | Enough parts for the Character Designer plus 12 preset characters built with it | Growing part library; the roster targets in CHARACTERS_BOTS_V2 §9 become presets |
| Weapons and items | 6 weapon roles, health/armor, 2 powerups | 20–30 weapons |
| Audio | Weapon/pickup/UI sounds, 1 ambience and music set | Ambience and music per theme; placeable sound emitters |

## 1. Principles

1. **Content is data plus assets, referenced by stable content ID.** Gameplay code never names a specific character, tile or weapon (master spec v1 §23 rule 2).
2. **Gameplay shape and visual dressing are separate.** Collision, navigation and hitboxes come from data (tile cells/ports/solids, capsule classes). Art meshes dress that shape. Visuals can change, or whole themes swap (v1 §8.6), without touching gameplay.
3. **Hand-made, no generated content.** Shipped assets are authored by the team (or, case by case, licensed from conventional asset libraries made by people). Generative AI is not used to create shipped models, textures, sounds, music, voices or writing. Every asset records its author and licence, and characters pass the originality review (CHARACTERS_BOTS_V2 §2).
4. **Budgets are checked by machines.** CI rejects assets over budget, with a wrong skeleton, without provenance, or with a broken reference. People review taste, readability and originality.
5. **Our own tools first.** Official maps are built in MapMaker, so the creator tools get used daily by the people shipping the game.

## 2. Content packs and the registry

```
content/
  core/                     # always present
    pack.json               # id, version, list of content entries
    tiles/*.json            # TileDefinition data (today: shared/src/map/catalog.ts)
    weapons/*.json          # WeaponDefinition data (today: content/weapons/*.json, see "How to add a weapon")
    characters/*.json       # CharacterDefinition (CHARACTERS_BOTS_V2 §28)
    bots/*.json             # BotProfile (§29)
    themes/*.json           # visual kit mapping per tile family
    props/*.json
    audio/*.json
  <theme-pack>/...          # later packs, referenced by maps' `dependencies`
assets-src/                 # source files (.blend, .psd, .wav): Git LFS or external storage, never shipped
```

- A **ContentRegistry** in `shared` loads pack data and is used by the server, the client and MapMaker alike. No separate representations that drift apart (v1 §18.3).
- Each entry has `id`, `version`, `displayName`, `assets` (built file hashes), `provenance` and `review` fields.
- Maps already declare `dependencies`. The validator checks that every content ID a map uses exists in a declared pack.

## 3. Build: source to shipped asset

**Build content with Node 22, as CI does.** Node 24 writes the sign of a zero differently in nine conifer models: the
same plant, other bytes, so their locks no longer match and `pnpm content:check` fails.

```
Blender / DCC export (glTF 2.0)
  -> validate (gltf-validator, naming, scale, skeleton)
  -> optimise (gltf-transform: dedupe, weld, meshopt compression, KTX2/Basis textures)
  -> build lower-detail LODs by mesh simplification, and render a thumbnail/portrait
  -> budget check
  -> content-hashed output in dist/content/  (CDN-ready, immutable, cacheable)
  -> registry entry updated with hashes + measured stats
```

Run it with `pnpm content:build` (local) and `pnpm content:check` (CI, fails on any violation).

### Pack imports from a downloads directory

Some packs are too big to keep in the repo, or their licence forbids
redistributing the raw files (the Quaternius Bestiary kit, QAL v1.0). For
these only the licence summary lives in `assets-src/<pack>/License.txt`; the
built files and their lock files are committed, and `content:check` verifies
them by hash. To re-run an import, download the packs from the creator's page,
unzip each into its own folder inside one downloads directory (the extracted
folder can sit directly in it or one level down), and run:

| Pack(s) | Command | Writes |
|---|---|---|
| Universal Base Characters, Modular Outfits – Fantasy, Universal Animation Library 1 + 2 | `node tools/content/prepare-characters.mjs <dir>` | `public/characters`, `content/characters.lock.json` |
| Modular SciFi MegaKit (`Modular SciFi MegaKit[Standard]`) | `node tools/content/prepare-props.mjs --downloads <dir>` | the `sf_*` props in `public/props`, `content/props.lock.json`, `shared/src/content/props.generated.ts` |
| Bestiary – Dungeon Monsters Kit (`Bestiary - Dungeon Monsters Kit[Standard]`), the MegaKit's aliens, Quaternius' Zombie (`Zombie by @Quaternius`) | `node tools/content/prepare-creatures.mjs <dir>` (creatures whose download is not there are kept as built) | `public/creatures`, `content/creatures.lock.json` |
| madduck's Modular 3D Hospital Environment (unzipped into a folder named `modular-3d-hospital-environment`, so its `FBX/` folder is inside) | `node tools/content/prepare-props.mjs --downloads <dir>` | the `hp_*` props (untextured FBX: flat colours per material from `colors`, height bands from a prop's `bands`) |
| LowPolyAssets' Low Poly Wild West (the folder `Low Poly Wild West`, with its `Clutter`, `Miscellaneous`, `Modular`, `Nature` and `Transportation` folders) | `node tools/content/prepare-props.mjs --downloads <dir>` | the `ww_*` props (untextured FBX, material colours kept; wall pieces with doorways collide as `openings`) |
| SigilsVault's Modular Dungeon Kit (the folder `modular dungeon kit`, holding `Modular Dungeon Pieces/` and `Props/`) | `node tools/content/prepare-props.mjs --downloads <dir>` | the `sd_*` props, from the GLB versions (textures embedded, shrunk to 256 px) |
| loafbrr's Fences (the folder `Fences`, one folder per fence set inside) | `node tools/content/prepare-props.mjs --downloads <dir>` | the `lf_*` props, from the GLBs (maps shrunk to 256 px; pieces marked `flatten`, the metal fence, lose their photo maps for a flat colour per face) |
| Kenney Modular Space Kit, Space Kit and City Kit Roads, each unzipped into a folder named after its zip (`kenney_modular-space-kit_1.0`, `kenney_space-kit`, `kenney_city-kit-roads`) | `node tools/content/prepare-props.mjs --downloads <dir>` | the Orbital Station and Neon Megacity `os_*` / `nc_*` kit props in `public/props`, `content/props.lock.json`, `shared/src/content/props.generated.ts` |
| Kenney Retro Urban Kit, City Kit (Industrial), Train Kit (`kenney_retro-urban-kit`, `kenney_city-kit-industrial_2.0`, `kenney_train-kit`, the zips from kenney.nl unzipped) | `node tools/content/prepare-props.mjs --downloads <dir>` | the Military Compound and Frontier Dust Kenney props in `public/props`, `content/props.lock.json`, `shared/src/content/props.generated.ts` |
| Kenney City Kit (Commercial) (`kenney_city-kit-commercial_2.1`) | `node tools/content/prepare-packs.mjs --downloads <dir>` | the Neon Megacity towers in `public/packs`, `content/packs.lock.json` |
| Designersoup Low Poly Car Pack 1 and its extras (`Designersoup_Low_Poly_Car_Pack_Volume_1_updated`, `extras`: each zip unzipped into a folder of that name), Low Poly Household Items (`Low_Poly_Household_Items`), Elbolillo's Gas station, Metro and House (the rars unpacked: `Gas_station`, `Metro_PSX`, `House`), loafbrr's Mines and Caves Set (`MinesAndCaves_Set_blend_gltf_fbx`) | `node tools/content/prepare-props.mjs --downloads <dir>` | the `car_*`, `ds_*`, `hh_*`, `gs_*`, `mt_*`, `hs_*` and `mc_*` props: FBX read by `tools/content/fbx.mjs`, the Elbolillo textures swapped for flat colours by `tools/content/flatten.mjs` |
| Meshy character downloads from the owner's Drive (Meshy Community CC0 unless the owner says they made them, owner 2026-11-06; licence per manifest, `source.license`): the rigged GLBs as `<id>.glb` or matched by `source.file`, and the textured FBX folders (`Meshy_AI_<name>_…_texture_fbx`, unrigged: the salamander warlord, the pirate) anywhere inside | `node tools/content/prepare-meshy-characters.mjs <dir>` (characters whose download is not there are kept as built; `ONLY=meshy_pirate,…` rebuilds just those; skin weights from `autoskin.mjs`) | `public/characters/meshy_*.glb`, `content/meshy.lock.json` |
| Meshy community T-pose characters (CC0 per owner; the unzipped `Meshy_AI_Elder_T_POSE_…`, `Meshy_AI_T_Pose_{Alien,Cat,Pilot,Pirate}_…_texture_fbx` folders) anywhere inside the same dir | `ONLY=meshy_elder,meshy_alien,meshy_cat,meshy_pilot,meshy_pirate,meshy_titan node tools/content/prepare-meshy-characters.mjs <dir>` | `public/characters/meshy_{elder,alien,cat,pilot,pirate,titan}.glb`, `content/meshy.lock.json` (with the model name and download date) |
| Meshy rock pile (`Meshy_AI_Rock_Pile_…_texture_remesh_tri_fbx`, Meshy Community CC0 per the owner: pack `meshy-community-rock-pile`) | `node tools/content/prepare-props.mjs --downloads <dir>` | the `rock_pile` prop (colour map attached by material name, 1024 px JPEG, `dropEmissive`) |
| Meshy community weapons and props (CC0 per owner; the unzipped `Meshy_AI_ANACONDA_44_…`, `Meshy_AI_Plasma_Annihilator_X_…`, `Meshy_AI_Nebula_Arc_Cannon_…`, `Meshy_AI_Industrial_Control_Panel_…`, `Meshy_AI_Wreckage_…` and `Meshy_AI_Spiky_Dinosaur_…_texture_fbx` folders, each named in its entry's `download`) | `node tools/content/prepare-guns.mjs --downloads <dir>` and `node tools/content/prepare-props.mjs --downloads <dir>` | `public/models/guns/{ironclad_revolver,plasma_spin_gun,arc_cannon_turret}.glb`, `content/guns.lock.json`; the `mp_*` props, `content/props.lock.json` (both through `tools/content/meshy-mesh.mjs`, below) |
| Meshy community nature models (Meshy community, CC0 per owner; each `Meshy_AI_<name>_…_texture_fbx` zip unzipped into a folder named `meshy-community-nature`) | `node tools/content/prepare-props.mjs --downloads <dir>` | the `mn_*` Nature props, built by `tools/content/nature.mjs` (below) |
| Meshy weapon, turret, medkit and vehicle downloads from the owner's Drive (textured GLBs `Meshy_AI_<name>_<id>_texture.glb`, named in each entry's `glb`; the download folders may sit side by side, or be linked, one level down) | `node tools/content/prepare-guns.mjs --downloads <dir>` (`ONLY=guns/<file>.glb` for one) | `public/models/guns/*.glb` and `public/models/vehicles/*.glb` of pack `meshy-community-arsenal` (Meshy Community CC0, the buggy and its tire too; an entry's `url` names its post, or the share link the owner gave, when known), `content/guns.lock.json` (then `capture-weapon-icons.mjs` and, for turrets, `build-palette-atlas.mjs`) |
| Meshy community pickup and prop downloads of 2026-11-03 (CC0 per owner; `medical_supply.glb`, `ammo_rifle.glb`, `ww2_ammo_crate.glb` in the folder `drive-2026-11-03-pickups`) | `ONLY=pickups/health_large.glb,pickups/ammo_rifle.glb node tools/content/prepare-guns.mjs --downloads <dir>/drive-2026-11-03-pickups`; `ONLY=ww2_ammo_crate node tools/content/prepare-props.mjs --downloads <dir>` (then `build-palette-atlas.mjs`) | `public/models/pickups/{health_large,ammo_rifle}.glb` (pack `meshy-community-pickups`, drawn by `game/pickupVisuals.ts`; pickup models sit in guns.json like the medkit and keep to the small-prop budget, as a map carries many) and `props/ww2_ammo_crate.glb` (pack `meshy-community-drive-1103`) |
| The owner's Meshy landmark uploads of 2026-10-31 (Meshy Community CC0 per the owner's rule of 2026-11-06; textured GLBs, named in each entry's `src`; the monk statue is the `_stylize.glb` from its zip), all in one folder named `owned_landmarks` | `node tools/content/prepare-props.mjs --downloads <dir>` (`ONLY=<id>,…` for some) | pack `meshy-community-landmarks`: market stalls (`dc_market_stall`, `mv_market_stall`, `rustic_market_stall`), the wishing well (`dc_well` and `mv_well`, one download), the crawler crane `dc_crane`, statues (`jt_statue_large`, `temple_fire_statue`, `temple_spear_statue`, `temple_monk_statue`) and fountains (`town_fountain`, `lion_head_fountain`, `eagle_fountain`); all hero tier |
| The Meshy airliner of 2026-11-04 (Meshy Community CC0 per the owner, 2026-11-06; the refined GLB in a folder `airliner-2026-11-04/refined/airliner.glb`; preview task 01a1a451-1dda-77ed-82ec-810c24ac1e9a, refine 01a1a451-ee8d-72d3-99ea-48063cd52abe) | `node tools/content/fuselage-profile.mjs <dir>` (its cross-section for the cabin kit, `assets-src/tiletrigger-cabin/fuselage.json`, and its collision and openings, written into its pack file), then `ONLY=airliner_shell node tools/content/prepare-props.mjs --downloads <dir>` | `props/airliner_shell.glb` (pack `meshy-community-airliner`, hero tier: 19.7k triangles, a 6.1k one from 120 m, 1.38 MB) |
| "Snowmobile" by roygbpjyt (Meshy Community, CC0: Meshy Terms of Use §3.3 "Community License"; the textured GLB `snowmobile.glb` in a folder `snowmobile-cc0-2026-11-04`) | `ONLY=vehicles/snowmobile.glb node tools/content/prepare-guns.mjs --downloads <dir>` | `public/models/vehicles/snowmobile.glb` (pack `meshy-community-snowmobile`, vehicle tier: 20k triangles plus a 5k one from 40 m, 2048 px colour and 1024 px normal map, 1.42 MB), the Snow Sled's model |
| The owner's own Meshy hover carrier of 2026-11-16 (Meshy, owned: "I made it on Meshy"; the textured GLB `Meshy_AI_hover_carrier_topdown_1116164125_texture.glb`, in any folder) | `ONLY=vehicles/hover_carrier.glb node tools/content/prepare-guns.mjs --downloads <dir>` | `public/models/vehicles/hover_carrier.glb` (pack `meshy-owned-drive-1116`, vehicle tier: 10k triangles plus a 2.5k one from 40 m, 1024 px colour map, 0.83 MB, 9.6 m long), the Dropship's model and the drop route's dropship |
| The owner's own Meshy excavator of 2026-11-17 (Meshy, owned; the textured GLB `Meshy_AI_CelShadedExcavator_1117150026_texture.glb` in a folder `owned-drive-1117`) | `ONLY=mining_excavator_deck node tools/content/prepare-props.mjs --downloads <dir>` (then `pnpm content:rebuild`) | `props/mining_excavator_deck.glb` (pack `meshy-owned-drive-1117`, hero tier: 13.7k → 9.0k triangles keeping the download's own texture charts (`meshSurface: texture`: a clean low cel-shaded download looks better kept than rebaked), a 4.0k one from 60 m (`lod: [0.45, 60]`: the default quarter shredded its tracks), 1024 px colour and normal maps, 0.73 MB; collides as `boxes`, the house roof a flat walkable deck at 9.2 m), Iron Maw's new excavator |
| The amphibious landing craft of 2026-11-06 (Meshy community, CC0 per owner; the textured GLB `Meshy_AI_Amphibious_Landing_Cr_1106110500_texture.glb` in a folder `intake-2026-11-06`) | `ONLY=lcvp_beached node tools/content/prepare-props.mjs --downloads <dir>` (then `build-palette-atlas.mjs`) | `props/lcvp_beached.glb` (pack `meshy-community-drive-1106`, hero tier: 16k triangles, a 4k one from 40 m, a baked normal map, 1.0 MB; collides as voxels), the Landing Craft (Beached): static dressing and cover, in the Beached Landing Craft set piece |
| Styloo Guns Asset Pack (`Styloo Guns Asset Pack GLTF FBX V1.1`), CC0 Guns & Explosives Pack (the rar's `Guns&Explosives` folder; unpack it with `unar`: three of its files don't unpack, none used) | `node tools/content/prepare-guns.mjs --downloads <dir>` | `public/models/guns`, `content/guns.lock.json` (see `content/guns.json`) |
| The weapons and grenades of 2026-11-06 (Meshy Community CC0: the 11 `Meshy_AI_<name>_1106…_texture.glb` in a folder `intake-2026-11-06c`) and the Guns & Explosives pack's guns and grenades, side by side in one downloads dir | `ONLY=guns/<out>.glb,… node tools/content/prepare-guns.mjs --downloads <dir>` (a `held` gun writes three files: everyone's, `.medium.glb` and `.high.glb`) | pack `meshy-community-drive-1106c` and `3dmodelscc0-guns-explosives` entries in `content/guns.json`; ARSENAL.md, "Weapons intake of 2026-11-06" |
| The owner's own weapons of 2026-11-27 (Meshy, owned; the textured GLBs `Meshy_AI_<name>_3d_20261127_image-to-3d-texture.glb` from the owner's Drive weapons folder, each in its own folder one level down; over 10 MB, so through the Drive file's direct download link; docs/WEAPONS_INTAKE_1127.md) | `ONLY=guns/<out>.glb,… node tools/content/prepare-guns.mjs --downloads <dir>` (the grapple gun's two poses together: `ONLY=guns/grapple.glb,guns/grapple_fired.glb`) | pack `meshy-owned-drive-1127` in `content/guns.json`; ARSENAL.md, "Weapon replacements of 2026-11-27" (and of 2026-11-28, batches 2, 3 and 4: the grenades with `height`, the projectiles small and unheld, the knife's untextured copy `flat`; the owner's scope models `guns/scope_rifle.glb` and `guns/scope_sentinel.glb` are built the same way and stood on guns by content/optics.json `scopeModel`) |
| The weapons of 2026-11-18 (Meshy Community CC0, owner 2026-11-18: the textured GLBs `Meshy_AI_<name>_1118…_texture.glb` and `Meshy_AI_Neon_Pulse_Rifle_1117160052_texture.glb` from the owner's Drive folder `weapons and stuff`; files over 10 MB come through the Drive file's direct download link, not the Drive connector) in one downloads dir | `ONLY=guns/<out>.glb,… node tools/content/prepare-guns.mjs --downloads <dir>` | pack `meshy-community-drive-1118` in `content/guns.json`; ARSENAL.md, "Weapons intake of 2026-11-18" |

Locomotion clips (walk, run, sprint) come from Library 1: the Standard edition
of Library 2 (43 clips, listed 2026-10-27) has no jog, run, sprint, strafe or
aim-run loops, only `Walk_Carry_Loop`, the zombie walk and a slide, so nothing
there replaces them. If a later rig changes those clips, update the measured
gait numbers in `packages/client/src/game/gait.ts` (`test/gait.test.ts`
re-measures them from `rig.glb` and fails until they match).

Then `pnpm content:build` (provenance) and `pnpm content:check`. Without
`--downloads` (or when a pack's folder is not in the downloads directory),
`prepare-props.mjs` rebuilds the in-repo packs and keeps the kit props as
built (checking them against the lock file), so a downloads directory holding
only some of the kits rebuilds just those. Kits with an `images` folder in
their `content/props/<pack>.json` (the MegaKit, and the Orbital and Neon Kenney kits) get
their materials baked and shrunk; the other GLB kits are normalised as they
are. Never copy the raw downloads into the repo. (Older Train Kit props whose
source GLB is in `assets-src/kenney-train-kit/` keep building from there.)

**Meshy downloads** (`tools/content/meshy-mesh.mjs`, `meshy: true` packs in
`content/guns.json` and `content/props/<pack>.json`). Meshy's textured FBX is one
mesh of 0.3–3.3 million triangles whose colour map is cut into thousands of
islands scattered over the atlas. Keeping those seams (`surface: texture`, the
seam-aware simplifier the creature originals use) stops far above a prop's
budget, so `surface: rebake` (the default for props) closes the seams, cuts the
mesh with colour and normals weighing in, lays it out afresh in flat charts
(triangles facing the same way along x, y or z, projected flat; creases over
40° keep their own normals) and paints the new map from the full download by
casting a ray along the low mesh's normal through every texel (the nearest
outward-facing surface wins; gutters and misses are filled from their
neighbours). `dropHidden` first drops the triangles no ray from outside can
reach (a wreck's engine bay and seat stuffing: 25% of it). `paintOut` (guns)
paints lettering and logos out of the colour map before anything else, from
colour rules (near-white, orange); `stone` (props) turns the map to stone of
one colour; `centre: base` (guns) centres a turret on its pedestal.
`surface: vertex` keeps the colours in the vertices instead (no image). `surface: texture` keeps the download's own charts (seam-aware simplifier, its map shrunk): for a download already low and clean, such as a cel-shaded one, where a rebake only blurs it. A prop whose `surface` names its surface type (`metal`) gives the mode as `meshSurface`.
Props take `paintOut` too (the guns' colour rules); a rule with `within` (boxes in
the built prop's frame) only touches the texels of the download's triangles
inside them (the airliner's nacelle lettering, not its windows of the same
grey), and the download's normal map goes flat under everything painted out,
or its relief would draw the marking again. A GLB download's metal/roughness map is dropped (the built
material is matte); `metalDarken: k` (prepare-guns.mjs) first folds its bare metal into the colour map, darkened
toward `k` (the snowmobile's ski struts and springs: grey in the colour map, dark steel only through the metal
channel), and `roughness` sets the built material's (default 0.85; the snowmobile's 0.5 keeps its glossy paint's
sheen). `bakeSize` sets the rebake's map
(px, default 1024) before `textureSize` shrinks it.

**Openings and box collision (any prop).** `cut` lists boxes
`[x0, y0, z0, x1, y1, z1]` in the prop's frame as the game draws it (x
mirrored like the collision boxes) where the built model is cut away, every
level of detail included; triangles crossing a box are clipped to its faces,
so the opening has straight edges (the airliner's doors). `collide: "boxes"`
takes the collision from the prop's own `boxes` (same frame); `collide:
"model"` from the `collision` boxes a code-built GLB carries in its first
node's extras (the cabin kit), normalised with the model. `scale` instead of
`height` keeps a code-built piece at exactly its modelled size.

**A sheet's other side (a kit prop from `assets-src/`).** Faces are drawn from their front only, so a curtain or a leaf
modelled as one sheet isn't there from behind. `backs` names the materials whose faces get a copy turned the other way
round (tools/content/backs.mjs), lit as the side it is; collision, material and draws stay as they were.

**Faces that have no place in the game (a prop from a `convert` pack).** A CC0 model may still carry a real maker's
name, and CC0 covers the model, not the name. Lettering that is faces of its own (not paint: that is `paintOut`) goes
with `leaveOut` (tools/content/leave-out.mjs): `{ "part", "box", "what" }`, the download's object the faces belong to,
the box they lie in (same frame as `cut`), and what they are, for the provenance. Whole faces go, of that part only, so
the sheet behind stays closed. It works on a prop kept as built too: no download needed. Collision taken from the
model (`voxel`) can come out a little different without them; the parked pickup, whose tailgate had such a name until
23 December 2026, keeps the boxes it had (`collide: "boxes"`), so nothing in play changed. Look at a new pack's models
from all sides for names and logos before it goes in.

**Normal maps (shape kept past the cut).** The cut mesh alone shades as flat,
lumpy facets: the download's 10k–1.8M triangles become a few thousand. So
`bakeNormals` (meshy-mesh.mjs) bakes a tangent-space normal map onto the cut
mesh's texture coordinates: each texel casts along the cut surface's normal to
the full download (as the colour rebake does), takes the download's
interpolated normal there, bent by Meshy's own normal map, and writes it in the
cut mesh's tangent space; the GLB carries the TANGENT attribute it was baked
against (`vertexTangents`) and the map as the material's `normalTexture`
(JPEG, 4:4:4, half the colour map's size; 512 px for weapons). The green
channel's sign was settled by rendering in Babylon against the download with
the colour map off (`GREEN` in meshy-mesh.mjs). Meshy characters get the same,
in their own texture layout (`prepare-meshy-characters.mjs`, 512 px). Vertices
are quantized with 8-bit normals and tangents (`MESHY_QUANTIZE`).
`ONLY=<id>,… node tools/content/prepare-props.mjs --downloads <dir>` rebuilds
just those props.

**The weapons intake's options** (`prepare-guns.mjs`, 2026-11-07): `maps`/`materials` put the Guns & Explosives pack's
own PBR maps on its FBX (colour, normal with a DirectX map's green flipped, metal and roughness packed for glTF;
`color` for a material with none); `move` shifts an object in the download's units (a magazine laid out for show, put
back); `noseDown` levels a model posed tilted (the pack's sniper); `height` scales an upright throwable by its height;
`pbr` keeps the source's metal and roughness (a Meshy GLB's metal/roughness map painted into the rebaked charts from
the same rays: `rebake`'s `also`) instead of a matte finish; `held` writes the weapon's copy for everyone plus Medium
and High copies for your own hands (colour 1024/2048, normal 512/1024, metal/roughness 256/512; budget tier `held`).
The pack's models are joined into one mesh and given their `lod`. ARSENAL.md, "Texture tiers", has the numbers.
`flat: "#rrggbb"` builds a model's untextured, tintable copy (one plain colour, the baked normal map kept: the pickups'
plain twins); `frameOf: <out>` with `align: { scale, shift }` builds a second pose of a model in the first one's exact
frame (Meshy scales each download to its own bounds: the grapple gun without its claw is moved by `align`, in the
download's units, onto the gun with it, so the two swap in place); a `held` entry with `glow` gives each tier its own
emissive map.

**Budget tiers.** `budgets` in `content/props.json` (shared by every prop pack) and `content/guns.json` are
the default caps (props 6,000 triangles / 400 KB; guns 8,000 / 512 KB);
`budgets.tiers.hero` (20,000 triangles, 1.6 MB, and a lower level of detail
required above 8,000) applies to entries marked `"budget": "hero"`: big landmark
props (excavator, haul truck, historic building, gantry crane, the shipping
containers; 1024 px colour map) and the first-person weapons, turrets and the
buggy. `content:check` reads the tier from the lock file entry. A hero entry
carries `lod: [share of triangles, metres]` (props default `[0.25, 40]`, guns
`[0.2, 12]`): a node with `extras.lod` that `ModelLibrary` turns into a Babylon
LOD level for placed props (merged instances) and for instanced copies (a
crowd's held guns, pickups); the first-person gun, a plain copy, always draws
full detail.

**Close-up props (owner, 2026-12-13).** The resupply Weapons Cache (`weapons_cache`, the Ammo Box in play) is on
the hero tier with its map sized by how close it is seen: `surface: rebake` from the full download with `bakeSize`
and `textureSize` 2048, `normalSize` 1024, 15.0k triangles, `lod: [0.25, 15]`, 1.60 MB (was a 5.5k-triangle, 512 px
rebake whose stencilled lettering smeared). An owner's Meshy remesh of the cache (15k triangles, its own 4096 px maps,
imported with `meshSurface: texture`) was tried against the 2048 px rebake: the rebake from the full download kept the
lettering and panel lines crisper (its charts spend the map on what shows; the remesh's own charts, shrunk to 2048,
came out softer), so the rebake ships (pictures `docs/pictures/closeup-hero-weapons_cache-*.jpg`). The walk-over
pickups (ammo cache, typed ammo boxes, health bag, medkit) were tried on the hero tier too (1024 px, 8-14k triangles)
and kept as they were (owner, 2026-12-13): at 0.5 m they already carry about 1,000 px of map per metre, the pictures
showed almost no difference, and it cost 5 MB. The texel density rule for the rest, and an audit of every
Meshy-derived prop, are in [PROP_QUALITY.md](PROP_QUALITY.md).

**Cockpit interiors.** A Meshy entry in `content/guns.json` may carry
`interior: { out, label, box, triangles, maxError, textureSize, normalSize,
budget }`: `prepare-guns.mjs` builds the body, then a second GLB from the same
download cropped to `box` (`[[x, y, z], [x, y, z]]` in the built model's frame,
metres, +Z forward, Y centred on the model's bounds; the source triangles whose
centre is inside), cut to its own `triangles` with its own colour and normal
maps, and placed with exactly the body's yaw, scale and centring, so the two
line up. The GLB's root node carries `extras.cockpit.box`. Both are rebuilt
together (`ONLY=` naming either). Budget tier `cockpit` (36,000 triangles,
5 MB). No model uses it now: the buggy's cropped interior (31.9k triangles,
3.6 MB) was replaced by a cockpit built in-house from data (docs/VEHICLES.md,
"In-house cockpits"), and the game no longer reads the box.

Pieces we make ourselves in code are licence `Owned`, which `content:check`
accepts for our own work:

- `node tools/content/prepare-packs.mjs` writes the Orbital Station and Neon
  Megacity props' sources to `assets-src/tiletrigger-stylepacks/` and the
  facade files to `public/packs` on every run.
- `node tools/content/build-kit-props.mjs` writes the Military Compound and
  Frontier Dust props (flat colours, a few hundred to 2,700 triangles each) to
  `assets-src/tiletrigger-kit/`. A piece with real surfaces
  (`content/surfaces/tiletrigger-kit.json` `props`: the beach-landing pieces) is
  one material per surface, its colours painted as vertex colours on it, so each
  copy on a map is one GPU instance and one draw per surface, not per colour.
- `node tools/content/build-style-props.mjs` writes the Gothic Estate, Jungle
  Ruins and Suburban Chaos props (56 pieces, flat colours, modelled with
  `tools/content/pieces.mjs`) to `assets-src/tiletrigger-styleprops/`.
- `node tools/content/prepare-ancient.mjs` writes the Imperial Arena and Sands
  of Egypt props (flat colours, built with `pieces.mjs`) to
  `assets-src/tiletrigger-ancient/`.
- `node tools/content/prepare-cabin.mjs` writes the airliner cabin kit
  (fuselage sections lofted from the shell's measured rings in
  `assets-src/tiletrigger-cabin/fuselage.json`, seats, bins, galley,
  lavatory, divider, boarding stairs; flat colours, each with its collision
  boxes) to `assets-src/tiletrigger-cabin/`, and `assembly.json` there (where
  each section sits in the shell). docs/BUILDING_KIT.md, "Airliner".

**Many copies of one model file** (the facade files at every bay, a border's wall panels) are drawn as thin copies
through `thinCopies` (`packages/client/src/content/thinCopies.ts`), never by hand: a glTF file's transform mirrors its
meshes, and the engine turns the faces of a mirrored mesh but not of mirrored copies, so without it every copy is drawn
inside out (December 2026, FACADE-SIDES; `facadeSides.test.ts` checks every piece of the three facade files and every
wall a border can be made of). The merged shadows (`game/shadowProxy.ts`) follow the same rule.

`prepare-props.mjs` then builds them like any in-repo pack. The 05, 06 and 08
facades are boxes drawn with the level (`map/geometry.ts`), so they need no
files; their new ambientCG sets come from `prepare-textures.mjs --only`.

Kit props (`content/props/<pack>.json` entries of a pack with a `download` folder)
take extra fields: `src` may list several pieces merged in kit space (a wall
and its top), `yaw` turns the piece so it faces +Z, `scale` replaces `height`
(the kit is already metric), `lift` raises flat pieces off the floor,
`simplify` decimates heavy pieces, and `collide` adds `stairs` (walkable
steps toward +Z, at most 0.25 m each), `frame` (a doorway open in the middle),
`shell` (boxes following the footprint, for corners and stair corners;
`shellTop` leaves out what is higher than that many metres, so a crane's boom
passes overhead) and `voxel` (boxes following the model in 3D, for anything
with an opening), written as `boxes` in the prop definition ("Prop collision" below).

Packs with `convert: true` (FBX-only packs and one-scene sets) are read with
`tools/content/fbx.mjs` (three.js' FBXLoader, world transforms baked in) or as
GLB; `src` is a file, or `file#<regex>` to keep only the scene objects whose
name (or a parent's) matches. The pack's `scale` (or the prop's) takes the
model to metres, `yaw` turns it to face +Z, `simplify` decimates it (normals
are dropped first and each face gets its own again), and `flatten` packs lose
their textures for one colour per face. `maps` attaches colour maps a download leaves
unlinked (by material name), `textureSize` keeps them as JPEGs of that size, and
`dropVertexColors` drops painting masks exported as vertex colours. Vertices are quantized.

Packs with `nature: true` (the Meshy community trees, plants and rocks) are
dense scanned-style meshes with a fragmented UV atlas, which neither the
triangles nor the texture survive a normal decimation. `tools/content/nature.mjs`
welds them by position alone, rebuilds clouds of separate leaves on a voxel grid
(`remesh` cells, `shell` for open leaves; meshoptimizer's remesher), simplifies
each level of detail to its triangle count, and paints every face with the
area-weighted colour of the original faces nearest it (one colour per face, as
8-bit vertex colours: no image ships). A prop's `nature` field lists its levels
(`lods`: `[triangles, distance]`, LOD0 first) and, for trees, an `impostor`
distance: a 128 × 256 picture of the model, rendered at build time by the small
software rasteriser in `tools/content/raster.mjs`, on a card that turns about
its upright axis to face the camera. The extra levels are glTF nodes whose
`extras` carry `{ lod, distance, billboard }`; `ModelLibrary` takes them out of
the loaded container (everything that copies a model sees LOD0 only) and gives
the instanced copy of a placed prop Babylon LOD levels, so every copy picks its
own level by distance. The lock file counts LOD0 against the prop budget and
lists the other levels as `lodTriangles`. Terrain plants use a model's lightest
mesh level.

### Starting budgets (to be tuned by profiling)

| Asset | LOD0 triangles | Textures | Other |
|---|---|---|---|
| Character | ≤ 15k | 1 × 2048² atlas (base, ORM, normal; KTX2: "GPU-compressed textures") | Shared humanoid skeleton, ≤ 60 bones, 3 LODs + impostor |
| Weapon viewmodel | ≤ 8k | 1024² | Sockets: muzzle, hand_r, hand_l |
| Weapon world model | ≤ 2k | shares the viewmodel atlas | |
| Tile kit piece | ≤ 3k per piece | Theme trim sheet / atlas | Must sit inside the tile's cell bounds; doorways keep 3 × 3 m clearance |
| Prop | ≤ 2k | Theme atlas | Collision proxy declared in data |
| Audio SFX | — | — | 48 kHz, mono, loudness-normalised, ≤ 2 s typical |

## 4. Per content type

### Characters (CHARACTERS_BOTS_V2 §30, condensed)

1. **Concept:** DNA sheet (era, archetype, species, body family, personality, twist, motif), then a batch of silhouette thumbnails.
2. **Originality gate 1:** checklist §2.2. No prompts or briefs that name existing franchise characters.
3. **Model (by hand):** modular parts on the **shared skeleton** for the body family (spec published as `docs/RIG_STANDARD.md` before M5).
4. **Rig check:** automated bone names/hierarchy/rest pose plus deformation test poses.
5. **Materials and LODs** via the build step.
6. **Data:** `characters/<id>.json` (default bot profile, voice set, animation attitude, tags).
7. **Readability:** the roster-wall tool (silhouette and lit views, equal size) and in-arena distance checks.
8. **Originality gate 2 and approval:** recorded in the entry's `review` field.
9. **Portrait:** Character Select's picture comes from the **Capture portraits** workflow (`tools/content/capture-portraits.mjs`,
   192×192 WebP from the menu's own renderer, `frontend/portraits.ts`). Framed automatically (head and shoulders); where
   that's off (a tall neck, wide ears, a creature), the owner frames it on the Character Manager's Portrait tab, and the
   framing becomes `portrait` in the manifest (docs/CHARACTERS.md, "Portrait framing"); capture again after it lands.

### GPU-compressed textures (characters, owner 2026-11-25)

Characters looked soft up close: their colour maps were 1024 px JPEGs, and a rebaked one (`surface: rebake`) was
painted at 1024 and shrunk again. The owner chose to go straight to GPU-compressed maps at 2048 px rather than an
interim fix. Every character body built from its download now ships:

- **Colour map at 2048 px** (`COLOUR_SIZE` in `prepare-meshy-characters.mjs`; the download's own size if smaller).
  A download kept in its own texture layout gives its own map, resized once (padded, scrubbed and recoloured as
  before). A rebaked one is painted at 2048 (`REBAKE_SIZE`), the size it ships at, so it is resampled once; its
  charts are packed with the same 2-texel gutter, so they also cover more of the map. The 1024 px JPEG still guides
  the seam-aware cut, so the meshes are the ones built before; a rebaked body's texture coordinates move with its
  new charts, and its far copy (cut with texture seams weighed) is cut again.
- **KTX2 with Basis Universal** (`KHR_texture_basisu`, required; `tools/content/ktx2.mjs`), mipmaps made ahead of time.
  Encoded with KTX-Software's `ktx` 4.4.2 (Khronos, Apache-2.0): `KTX_BIN=<path>`, else `ktx` on the PATH, else the
  pinned Linux release fetched once into `~/.cache/tiletrigger` and checked against its SHA-256. Only content builds
  encode; CI and the game only read. Choices, measured on Talon Skycrest's maps (`KTX2_KINDS`):

  | Map | Codec | Talon | Quality (against the lossless 2048 map) |
  |---|---|---|---|
  | colour 2048 | ETC1S (BasisLZ, `--clevel 4 --qlevel 255`) | 0.84 MB | 33.1 dB (the old 1024 JPEG, scaled up: 29.4 dB) |
  | colour 2048, rejected | UASTC + RDO (λ 1.5-12) + Zstandard | 3.3-4.0 MB | 38-52 dB: Meshy's noisy paint barely compresses, 2-3x the budget for every character |
  | normal (512, or 1024 with `fixes.normalSize`) | UASTC + RDO λ 4 + Zstandard 22 | 0.92 MB at 1024 | 0.5° mean error (ETC1S 6.1°, the old JPEG 4.7°) |
  | metal-roughness 512 | ETC1S | | |

  `--testrun` keeps the bytes the same for the same picture (no tool version or date), so a rebuild is reproducible.
- **The first-person arms** (`<id>_fparms.glb`, unused by the game since the universal arms) keep their JPEGs. The built site leaves them out
  (packages/client/unwornArmsPlugin.ts) unless the manifest says `firstPerson.arms: own`.
- **Characters without a download here** (the Meshy rig tasks, downloads no longer on the owner's Drive):
  `node tools/content/ktx2-built.mjs` turns the built maps to KTX2 at their size (1024), for the memory.
- Tools that read a built character's pictures go through `readPicture` (ktx2.mjs decodes KTX2 with `ktx extract`):
  `arm-colours.mjs` (grip fit), `reface-built.mjs` (which encodes the normal map again).

**In the game** (`packages/client/src/content/gltf.ts`) Babylon's glTF loader registers `KHR_texture_basisu` and its
KTX2 decoder (`KhronosTextureContainer2`) transcodes each map in workers to what the GPU takes: BC7 on desktops, ASTC
or ETC on phones, plain RGBA where none is supported (the texture still shows; only its memory is the old size). The
decoder (`babylon.ktx2Decoder.js`, npm `babylonjs-ktx2decoder` of the same release as `@babylonjs/core`, 9.32.0) and
its transcoders (`msc_basis_transcoder`, `uastc_*`, `zstddec`, from Babylon.js 9.32.0's
`packages/tools/babylonServer/public`) are served from `packages/client/public/ktx2/` (Apache-2.0, licence beside them):
Babylon's default is its CDN, and the game loads nothing from other hosts. When `@babylonjs/core` moves to a new
release, copy that release's files in.

The page fetches the decoder's script itself, once, asks again where it doesn't come, and starts every worker from
memory (`content/ktx2Workers.ts`, 2026-12-27). Babylon's own workers each fetch it as they start, and each ends after a
second without work, so they start again all the time. With the connection away at such a moment that texture never
came, the worker's place was lost for as long as the page lived (after as many as there are workers nobody showed any
more, in the menu or in a match), and the crash panel opened. Now such a texture fails, its model is asked for again
(LOADING.md, "Failed loads are tried again"), and a worker that failed at one is ended.

**Memory and download** (`node tools/content/texture-memory.mjs`: maps as uploaded, mip chains included, KTX2 at
1 byte a texel (BC7/ASTC), JPEG/PNG at 4):

| | Characters | GPU per character, before → after | Download per character, before → after |
|---|---|---|---|
| Talon Skycrest (2048 colour, 1024 normal) | 1 | 11.2 → 7.0 MB (2048 uncompressed would be 28 MB) | 1.52 → 2.55 MB |
| Colour at 2048 (rebuilt from the download) | 177 | 10.3 → 6.8 MB on average | 1.28 → 2.28 MB (largest 2.93) |
| Colour kept at 1024 (no download here) | 32 | 8.1 → 2.0 MB | 1.06 → 1.29 MB |
| All | 209 | 2,092 → 1,265 MB in all (10.0 → 6.1 each) | 261 → 444 MB in all (1.25 → 2.13 each) |

So a match of 24 different characters holds about 145 MB of character maps instead of 240, at twice the colour
resolution; the download is what grew (`characterBudgets.maxBytes` 1.8 → 3.2 MB in `content/models.json`). Pictures:
Talon in Character Select and from 0.75 m to 15 m, before and after (the lead's scratchpad, `chartex/`).

**How the 177 were rebuilt (2026-11-25).** Each from its download (the owner's Drive, the `characters` folder, by the
lock's `src` name), with `prepare-meshy-characters.mjs`. 118 came out with the mesh shipped (the rebaked ones in new
charts, so new texture coordinates and a recut far copy; the rest identical but for the maps). 58 came out with
another mesh: built by an older pipeline, or changed since by the `*-built.mjs` tools (grafted hands, refits), and
their grips, hands and skins were approved on the shipped mesh. Those keep the shipped mesh, and
`COLOUR_FROM=<fresh builds> node tools/content/ktx2-built.mjs` swaps in the fresh build's 2048 colour map once it is the
same picture in the same layout (32-41 dB over the texels the body covers; the gutters between charts are filled
differently by the newer `padCharts`); their normal maps are the shipped ones, compressed. The 32 kept at 1024: the
Meshy rig tasks (Ash Walker, Bonejack, Brannock, Brass Hare, Desert Ranger, Dust Trooper, Gorgle, King, Monk, Punkin,
Skeleton, Teddy, Uncle Bao, Zombie Groaner), downloads not on the Drive under the lock's name (Bill, Crimson Operative,
Galloway, Goblin, Grunt-68, Hector, Hollow Visitor, Lancer, Otter, Pirate, Ricochet, Rourke, Rusty Mech, Santa, T-350,
Titan, Umpire) and Zhao (rebaked, with grafted hands: a rebuild needs `rehand-built.mjs` and a grip check).

### Environment kits and tiles

- Gameplay shape stays in tile data, as today. An art kit supplies meshes per tile *part* (floor, wall, doorway frame, stairs, columns) per theme, snapped to the same grid and ports.
- The kit viewer shows every tile in the theme next to its collision boxes. `content:check` verifies each art piece sits inside its tile's cell and doesn't block a doorway.
- New tiles are added as data first (graybox is playable immediately), with art following: the core kit is in
  `content/tiles/` ("Tiles and edge styles" below).

### Weapons and items

- Data definition (damage, fire rate, bot desirability) plus viewmodel, world model, muzzle/impact effects and audio set, all referenced by ID.
- Balance changes are data-only and need no art rebuild.

#### How to add a weapon

Weapons, throwables, classes and class abilities are data (docs/CONTENT_SCALABILITY.md, "Weapons as data"); the
behaviour (projectile kinds, alt fire, status effects, the ability handlers, `gunplayOf`) stays in code. Read
`docs/GUNPLAY_SPEC.md` and `docs/GUNPLAY_DIRECTION.md` first: a new weapon has to be clearly different from the ones
there are.

| File | Holds |
|---|---|
| `content/weapons/families.json` | `defaults` (what every weapon file starts from), the ten gunplay `families` (velocity, spread, recoil, falloff, head and leg multipliers) and the dual-wielding trade (`akimbo`: the base block and one per family) |
| `content/weapons/<name>.json` | one weapon: id `core.<name>`, its network `code`, and only the values that differ from `defaults` |
| `content/throwables.json`, `content/classes.json`, `content/abilities.json` | thrown equipment, classes (loadout, health, speed, ability) and each ability's numbers |
| `content/codes.lock.json` | every network code ever given (written by the generator; never edit by hand) |

1. **Copy the closest weapon** to `content/weapons/<name>.json` and set `id` to `core.<name>`.
2. **Give it a new `code`:** the highest code in `content/codes.lock.json` plus one. Codes go on the wire and into
   inventories: never change one, never reuse one, also after a weapon is removed (the lock keeps it).
3. **Name and place it:** `displayName`, `category` (what random weapon pickups roll it as; leave it out for tools,
   mode-only and mounted weapons), `slot` (1 melee and tools, 2 sidearms, 3 rifles, 4 shotguns, 5 precision,
   6 lobbers, 7 automatics, 8 heavy, 9 energy and chemical; 0 mounted guns, never carried).
4. **Pick a `family`** for a conventional gun: it brings ballistic bullets, the spread model, the recoil pattern,
   falloff and the head and leg multipliers. Override only what differs: `accuracy` and `kick` merge field by field
   with the family's, `ballistic` too (`null`: hitscan), while `falloff` and `reload` replace it whole (write all of
   their fields). Exotic weapons (beams, heat, projectiles) can go without a family.
5. **Numbers:** time is in ticks (60 a second: `fireIntervalTicks` 6 is 600 RPM, `reloadTicks` 90 is 1.5 s).
   Damage is per pellet. `projectile` for anything that flies (its fields are in `ProjectileSpec`, sim/weapons.ts),
   `heat` for a weapon without ammunition, `alt` for a second trigger.
6. **Presentation:** `view.model` must exist under `packages/client/public/models` (or be a `procedural/` model).
   Leave `view.fallback` out: while the model can't be had, a shape made from the weapon's own grip, support, shoulder
   and `muzzleAt` stands for it (standInShapes.ts), and goes once the model is in (ModelLibrary.whenRight). Also
   `view.sound` in `content/sounds.json` (default `fire.<name>`), `view.reloadSound` too
   (default `reload.start`, every weapon's). Holds (`view.hold`) are set with the grip tool, not by hand or in the
   Workbench. `"hidden": true` hides a weapon (the owner's Weapon Manager; docs/FEATURES.md, "Weapon Manager"): out
   of random pickups, sets, class loadouts, Roulette and MapMaker's palette, still spawning where a map places it;
   the generator refuses it on a mode's starting weapon, a set's spawn or sniper gun and the rifle.
7. **Notes:** put the design intent in `notes` (`design`, `model`, or the field it explains), not in code comments.
   `notes.description` is the one-line description the Weapon Manager shows and edits.
8. **Generate and check:** `pnpm content:weapons` (`node tools/content/weapons.mjs`) checks the schema (an unknown
   field is an error), the references (ammo types, models, sounds, slots 0-9, codes; classes naming real weapons,
   throwables and abilities) and writes `packages/shared/src/content/weapons.generated.ts` (throwables, abilities and classes: `equipment.generated.ts`),
   `weaponFamilies.generated.ts` (the families, which load with a match, not the menu) and the lock. `--check`
   only verifies that both are up to date (the unit test `tools/content/test/weapons.test.mjs` does the same).
9. **Test:** `pnpm typecheck`, `pnpm test:changed` and the `arsenal` e2e flow; a weapon that changes an existing
   one's numbers also changes `packages/shared/test/fixtures/weapons-resolved.json` (rewrite it with
   `UPDATE_WEAPON_FIXTURE=1 pnpm vitest run packages/shared/test/weaponsData.test.ts` and read the diff: only the
   weapon you meant to change may move). A new weapon is added to the fixture the same way.
10. **Pictures:** its icon and, for one the Armory lists, its larger picture there come from the "Capture portraits" workflow
   (`tools/content/capture-weapon-icons.mjs`); a weapon given a new model needs them too. For a few, against a served build:
   `node tools/content/capture-weapon-icons.mjs http://localhost:4799 guns/<model>.glb` takes both (`--small` or `--large`: only
   that one; CHROMIUM=<path> for another browser build); it also drops pictures of models no weapon uses any more. The unit test
   `packages/client/test/weaponIcons.test.ts` fails while a weapon has none (the Weapon Manager would show "no picture", the
   kill feed would build the model mid-match, and the Armory would show the small one).

A throwable or class is added the same way in its file, with the next code: their codes run 0, 1, 2... without
gaps (clients read them by position). A class ability is code first (`sim/classes.ts`), then its numbers go in
`content/abilities.json`.

The Workbench (`.control-center/workbench.json`) shows weapons, weapon families, classes, class abilities and
throwables from these files; id, code, kind and holds are read-only there.

#### Making a weapon eligible for dual wielding

Dual wielding (docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield"; in the match since step 2, off in normal play until the second gun is drawn) is one
line in the weapon's file:

- `"akimbo": true` for a weapon whose `family` has an `akimbo` block in `families.json` (pistol, machine_pistol,
  smg, shotgun): it takes that family's trade.
- `"akimbo": { "as": "pistol" }` for a weapon without a family (the Pulse Pistol): `as` names the family whose
  trade it takes.
- Its own numbers go in the same object and win over the family's: `"akimbo": { "kick": 1.5, "reload": 1.6 }`.
  The fields: `cone`, `pattern` (a shotgun's pellet spread), `kick`, `reload`, `raise` (multipliers, 1 to 3) and
  `move` (added to `handling.move`, −0.1 to 0).

A family that has no trade yet gets an `akimbo` block in `families.json` first (only what differs from the
top-level `akimbo` base block). The generator refuses the flag on a weapon with an alt-fire (`alt`), a zoom scope
(`view.zoomFov` or `view.optic`) or fire modes (`fireModes`), and on melee: a pair needs right mouse and the
fire-mode key, and can't aim. Then `pnpm content:weapons`, rewrite the fixture (step 9) and add the weapon to the
eligible list in `tools/content/test/weapons.test.mjs` and `packages/shared/test/akimbo.test.ts`.

### Vehicles, turrets and NPC roles

Mounts (vehicles, turrets, sentries) and NPC roles are data too (docs/CONTENT_SCALABILITY.md step 4): the numbers are
in JSON, the behaviour in code (driving, suspension, flying, sentry aim and the arc lock in the match; the brain;
`NPC_PROFILE`, the NPC skins and their colours in `sim/npc.ts`; `NPC_KEPT_LOOKS` in `content/looks.ts`).

| File | Holds |
|---|---|
| `content/vehicles/<id>.json` | one mount: `kind` (`turret`, `sentry`, `vehicle`), `order` (MapMaker palette order), model (and `scale`: drawn that many times its built size; VEHICLES.md, "Drawing a model larger"), health, collision box, seats (role, label, place, mounted `weapon`, aim `arc`), get-in reach, respawn, blast, `armour` and `bailHealth`, the `vehicle` handling (speeds, grip, mass, hover, fly, suspension, `pivot`, `idleBrake`, `routeFit`) or the `sentry` block, drawing numbers (`rideHeight`, `wheels`, `cockpitEye`, `glow`), `blurb` and `notes` |
| `content/npcs.json` | every NPC role: its network `code`, health, weapon, speed, size (`scale`), `damage` multiple, `creature` / `melee`, the character `look` it is drawn as, and `bot` (what its bot profile changes from `NPC_PROFILE`) |

#### How to add a vehicle or turret

1. **Copy the closest mount** to `content/vehicles/<id>.json` (`id` = the file name, lower case and `_`). Maps name
   a mount by id: never rename one. Mounts have no network code (a mount travels as its map entity index).
2. **Give it an `order`:** where it goes in MapMaker's palette and inspector (unique; renumber freely, maps don't
   store it). The two route crafts (`airplane: true`: `airplane`, `dropship_drop`) have none and can't be placed.
3. **Kind and seats:** a `turret` has gunner seats only, each with a mounted `weapon`; a `sentry` has no seats,
   `enterRadius` 0 and a `sentry` block; a `vehicle` has a `vehicle` block and exactly one `driver`. Gunners need a
   `weapon` (a slot-0 weapon from content/weapons: add a new mounted gun there first); a driver may have one (fires
   ahead within `arc`); passengers never do (they shoot their own). `arc` is radians either side of the seat's
   `facing` (leave it out for all round). Seat `offset` is the feet, or the cushion with `seated: true`; a seated
   rider's `legDrop` is the floor under the cushion and `straddle` (radians) turns the thighs out either side of a
   saddle (the snowmobile).
4. **Model:** `model` (and `wheels.model`) must exist under `packages/client/public/models` (content/models.json or
   guns.json builds it). The palette picture comes from `pnpm content:rebuild`. While `model` can't be
   had, a plain hull made from `half` and the seats stands for it (standInShapes.ts); leave `fallback` out. A guns.json `lod` level is drawn on
   vehicles too, per part (ModelLibrary.attachLods).
   **A gun that turns on a vehicle** (the Tank): build the model in parts (guns.json `parts`, prepare-guns.mjs
   `splitParts`: boxes in the built frame cut it into `hull`, `turret` and `barrel` on pivot nodes, with a `cap` disc
   closing the deck under a turning turret), and give the mount `turret: { seat, pitch }`: that seat's aim turns the
   turret within its `arc` and pitches the barrel within `pitch` (drawing only; shots leave from the gunner's eye as on
   every mounted weapon). Measure the boxes and pivots on a first build without `parts`.
   **A body whose tires come off** (the buggy, gun jeep, troop truck and armored rover ride on the separate tire,
   `wheels` in their JSON): a part with `round: true` is a wheel-shaped cut (the ellipse its box holds, the axle
   along X, so the arch stays on the body) and `drop: true` throws its triangles away instead of writing a part.
   Set `rideHeight` to how far the body's lowest point left stands over the ground the tires stood on.
   **Tanks and armour** (owner, 2026-11-07; the Tank is the example):
   - `armour`: `surface` (a surface type from content/surface-types.json: its ballistic class decides what rounds do
     to the hull, `armor` stops them all, its impact the sparks and sound; empty: metal), the share of each kind of
     damage it takes, `bullets` (every hitscan and ballistic round), `blasts` (splash and a projectile's direct hit:
     rockets, grenades, shells) and `melee` (each default 1; crashes, falls and hazards always take full damage), and
     `sealed`: nobody aboard can be shot, blasted or struck from outside, and everyone still inside dies with it when it
     is destroyed (credited to whoever destroyed it). The Tank: `armor`, bullets 0.1, blasts 1.25, melee 0, sealed.
   - A seat's `ammo` (`max`, optional `start`, `refillSeconds`, `pickups`): limited rounds for its mounted gun, one
     back every `refillSeconds` (0: none over time) and all of them when the vehicle, crewed, drives over one of the
     ammo pickups `pickups` names (ids from content/pickups.json, ammo pickups only; absent: none refills it) while it is
     up (it takes it; any other pickup is left lying). The HUD counts them (`PrivateState.mo[3]`). The Tank's cannon:
     10, one every 15 s, `pickups: ["core.ammo"]` (the general Ammo Box only, owner 2026-11-08: Light, Rifle, Shells,
     Sniper rounds and the rest no longer refill it).
   - A gunner seat's `driverFires`: while it is empty the driver fires its gun, the shot kept within its arc (and a
     turret seat's aim turns the model's turret). At most one per vehicle; the driver must have no gun of their own. The
     Tank's cannon has it (kept by the owner, 2026-11-08: a crew of one can fight).
   - Weapons that hurt vehicles more say so in their own data (content/weapons/<name>.json): `vehicleDamage`
     multiplies what the weapon's rounds, direct hits and blasts do to a vehicle (kind `vehicle`; players, turrets and
     sentries take the usual), before the vehicle's `armour` share; above 1 it also marks the weapon as one bots fetch
     and draw against vehicles (as a splash of 50 or more does: grenade launchers). The rockets (owner, 2026-11-08):
     `core.rockets`, `core.guided`, `core.swarm`, `core.blast_rockets` and `core.mount_rockets` are 2. Against the Tank
     (blasts 1.25): a Rocket Launcher hit on its side is 2 × (40 + 120) × 1.25 = 400, so 3 kill it (4 off its front or
     at an angle; 6 before), a Guided Rocket 412 (3), a Blast Rocket 288 (5), a full Swarm volley 500 (3); a grenade
     launcher's grenade stays 125 (10), a cannon shell 262 (5). Light vehicles go quicker too: a Rocket Launcher hit is
     320 to anything unarmoured (a buggy, 450, in 2; a speeder or hover bike in 1).
   - `vehicle.pivot` (rad/s): tracks, turning on the spot, fading out by 5 m/s. The Tank: 0.8.
   - `vehicle.idleBrake` (m/s²): with nobody at the wheel it brakes to a stop at this rate, its slide too (default 10;
     not ambient track cars, which a track driver drives). From 12.7 m/s a Hauler (12) stops in about 7 m.
   - `vehicle.routeFit`: bot drivers take only routes clear this share of its half width either side
     (bots/vehicles.ts `vehicleRouteFits`; default 0.95, the probe's width; the Tank 0.8), and high enough for its hull
     (`half[1]` × 2) over the highest ground within half its length (a level hull up stairs); and its footprint (that
     width, its full length) swept along the route's heading every 0.75 m, swinging through both legs at a corner, must
     clear doorways and gaps (`hullFits`: a 1.3 m sled doesn't take a 1.6 m door it would have to turn in). Flyers have
     no check.
   - `bailHealth`: bots get out below this share of health (default 0.3; the Tank 0.25), or when it is on fire.
   Bots: drivers fight from a sealed vehicle (close to 28 m, hold and turn the hull onto the target), fire limited
   shells only at targets worth one (a vehicle, a turret or a sentry; someone on foot past 10 m while over 30 % of the
   load is left, or with another enemy beside them), drive to one of the pickups the seat's `ammo.pickups` names
   (the Ammo Box) within 120 m when out, and prefer a tank to another vehicle (15 m further, 20 m more detour).
   Against one (owner, 2026-11-08): an armoured vehicle (`armour.bullets` under 0.5, or sealed) with an enemy aboard
   within 60 m is remembered for 12 s; a bot carrying no weapon that hurts vehicles (frag grenades don't count against
   armour) goes up to 60 m for a launcher (30 m for other vehicles), values launcher pickups (and ammo for an empty
   launcher) 3 times more, draws a launcher it carries even before it has a target, and aims explosives at the middle of
   the hull (the crew can't be hit and the turret isn't solid). `pnpm bot-report` prints a `tanks` line for maps with
   one (with the launchers picked up).
5. **Generate and check:** `pnpm content:vehicles` (`node tools/content/vehicles.mjs`) checks the schema (an unknown
   field is an error), the weapons, the models, the seats by kind and the order, and writes
   `packages/shared/src/content/mounts.generated.ts`; `--check` only verifies it is up to date.
6. **Test:** `pnpm typecheck`, `pnpm test:changed` and the `vehicles` e2e flow. Changing a mount's numbers changes
   `packages/shared/test/fixtures/vehicles-resolved.json`: rewrite it with
   `UPDATE_VEHICLE_FIXTURE=1 pnpm vitest run packages/shared/test/vehiclesNpcsData.test.ts` and read the diff.
   To offer it in a Style Pack, add it to that pack's `mounts` (`editor/stylePacks.ts`).

#### How to add an NPC role

1. **Add it to `content/npcs.json`** with the next `code` (the highest in `content/codes.lock.json` `npcRoles` plus
   one): NPC snapshots carry it and clients read a role back by position, so codes run 0, 1, 2... with no gaps and a
   code is never changed or reused (the lock keeps it).
2. **Numbers:** `health`, `weapon` (a carried weapon, slot 1-9), `speed` (multiple of a player's), `scale` (drawn
   size), `damage` (multiple on its attacks, default 1), `melee` (charges into claw range).
3. **Looks:** a soldier role is drawn as a uniformed mannequin (its colour: `NPC_LOOK_COLORS` and `NPC_ARM_COLORS` in
   `sim/npc.ts`, code); `look` draws it as a character look from `content/characters` instead; `creature: true` needs
   its body in `sim/creatures.ts` `CREATURE_SPECS` first (code).
4. **Bot:** `bot.id` (`core.npc_<role>`), `displayName`, the 0-100 traits that differ from `NPC_PROFILE` and `tags`
   (ones the brain reads: docs/BOTS.md).
5. **Generate and check:** `pnpm content:npcs` (`node tools/content/npcs.mjs`) checks the schema, the weapon, the
   look, the creature body, the tags and the codes, and writes `packages/shared/src/content/npcRoles.generated.ts`
   (`NPC_ROLES` in code order, `CREATURE_ROLES`, the specs and bot changes) and the lock.
6. **Test:** `pnpm typecheck`, `pnpm test:changed` and the `zombies` and `outpost` e2e flows (NPC squads); rewrite
   `npc-roles-resolved.json` as above and read the diff. MapMaker's encounter roster offers every role in
   `NPC_ROLES` (client `editor/editorApp.ts`).

`pnpm content:rebuild` and `pnpm content:check` run all the data generators (weapons, vehicles, NPC roles, pickups, materials, tiles). The
Workbench shows **Vehicles & turrets** and **NPC roles** from these files; id, kind, order, code, creature and look are
read-only there, and a seat's place is edited in the JSON (the Workbench edits the first three seats' weapon and arc).

### Pickups

Pickup items and the pickup rules are data too (docs/CONTENT_SCALABILITY.md step 5): the names and numbers are in
`content/pickups.json`, what each effect does is code (`sim/match.ts` `applyItem`; random weapon pickups,
`sim/pickupRoll.ts`; how much bots want one, `bots/brain.ts` `pickupNeed`; the pickup models and MapMaker's icons and
groups in the client).

| File | Holds |
|---|---|
| `content/pickups.json` `pickups` | every pickup, in MapMaker's palette order: `id`, `displayName`, `effect` (its `kind` and numbers), `respawnSeconds` (the default; a placed pickup can override it), `botValue` (0-1, before the situation scales it), `notes` |
| `content/pickups.json` `rules` | `armor` (`max`, `absorb`: the share of incoming damage armour takes while any is left), `powerup` (`speedBoost`, `damageBoost` multiples), `pickup` (`radius`: how close you walk to take one) |

#### How to add a pickup

1. **Add it at the end of `pickups`** (the order is the palette order and the order a random weapon pickup rolls
   from, so inserting in the middle changes what a seeded match rolls). `id` is `core.<name>`; maps name a pickup by
   id, so never rename or remove one a map or Style Pack uses (the generator refuses). Pickups have **no network
   code**: pickup events and snapshots carry the id.
2. **Effect:** `health` / `armor` (`amount`), `ammo` (`ammo`: one ammo type, which fills those weapons by their
   `pickupAmmo`; leave it out for the general box, half a pickup to every weapon), `throwable` (`throwable` from
   content/throwables.json, `count` up to its `max`), `weapon` (`weapon`: a carried weapon, slot 1-9; the id must be
   `core.weapon_<name>`, since drops and the match look a weapon's pickup up by it), `powerup` (`powerup` `speed` or
   `damage`, `seconds`), `jetpack`, `glider`, `uav` (`seconds`), `disc` (`power`). A new kind of effect is code first
   (`ItemEffect` in `sim/items.ts`, `applyItem`, `pickupNeed`, the client's pickup model and MapMaker's group), then
   its case in the generator's schema.
3. **Names and bot value:** a weapon pickup takes its weapon's `displayName` and a disc power its label
   (`sim/discs.ts`) when `displayName` is left out; a weapon pickup without `botValue` gets
   0.55 + `respawnSeconds` / 120, at most 0.9 (power weapons respawn slower and are worth more). Every other pickup
   writes both.
   `rolls: false` (weapon pickups only) keeps a pickup out of every roll: random pickups, the host's mix-up and
   weapon sets never hold it, and it lies only where a map maker placed it (the Pistol, which everyone starts with:
   its pickup is the second gun of a dual-wield pair). A pickup added with it changes no roll.
4. **Generate and check:** `pnpm content:pickups` (`node tools/content/pickups.mjs`) checks the schema (an unknown
   field is an error), the weapons, ammo types, throwables, powerups and disc powers, the numbers (amounts, seconds
   and respawn above 0, bot value 0-1, throwable count within the carry limit), that every pickup `maps/*.json` and
   the Style Packs (`editor/stylePacks.ts` `pickups`) name exists, and writes
   `packages/shared/src/content/pickups.generated.ts` (`CORE_ITEMS`, `PICKUP_RULES`); `--check` only verifies it
   is up to date (`tools/content/test/pickups.test.mjs` does the same). A weapon renamed in content/weapons renames
   its pickup on the next run.
5. **Test:** `pnpm typecheck`, `pnpm test:changed` and the `arsenal` e2e flow. Changing a pickup's numbers or adding
   one changes `packages/shared/test/fixtures/pickups-resolved.json`: rewrite it with
   `UPDATE_PICKUP_FIXTURE=1 pnpm vitest run packages/shared/test/pickupsData.test.ts` and read the diff. To offer it
   in a Style Pack, add it to that pack's `pickups`.

`pnpm content:rebuild` and `pnpm content:check` run it with the other data generators. The Workbench shows
**Pickups** (name, respawn, bot value and the effect's numbers; id, kind, weapon and disc power read-only) and
**Pickup rules** from this file.

### Materials and themes

Library surface materials, themes and the tint swatches are data too (docs/CONTENT_SCALABILITY.md step 6): names,
colours and settings in `content/materials.json`; drawing is code (the pattern painters,
`packages/client/src/materials/patterns.ts`; the Babylon materials, `client/mapMeshes.ts`). What a material is made of
for bullets and how hits on it look is its optional `surface` (a surface type, next section; `ballistic` overrides the
class alone); unset, both are guessed from the id and category as before (`materialClass` in `sim/gunplay.ts`, the
`guess` words of `content/surface-types.json`). Which terrain layer a material paints as (`map/terrainPaint.ts`) is
derived in code; the eight terrain grounds (`map/terrain.ts`) are stored by index in
maps and stay in code.

| File | Holds |
|---|---|
| `content/materials.json` `materials` | every material, in MapMaker's palette order: `id`, `displayName`, `category` (palette group: `MATERIAL_CATEGORIES`), either a procedural `pattern` (`PATTERN_IDS`) with `base` and `accent` colours, or a scanned `texture` set with `base` (its average colour, for minimaps and icons); `scale` (metres one repeat covers), `shine` (0 matte to 1 glossy), `emissive` (glows whatever the light), optional `surface` (a type in `content/surface-types.json`) and `ballistic` (a class in `BALLISTIC_MATERIALS`), optional `wrap` (upright faces lay the texture along x + z, unbroken round corners and buttresses; for irregular textures that hide the mirroring) and `shadeLift` (0-0.5: that share of its colour added to the light, so its shaded faces still read; docs/LOOK.md, "What a colour shows as"), optional `dressing` (`material` and `tint`: what a built wall of this finish has round its doorways and windows, in place of the theme's trim and of the plain Dressed Stone round an arched window; Collegiate Rubble's pale stone), `notes` |
| `content/materials.json` `themes` | every theme: `id`, `displayName`, `sky` colour and `slots` (`floor`, `walls`, `solids`, `underside`, `trim`: each a `material` and optional `tint`) |
| `content/materials.json` `tintSwatches` | the tints MapMaker offers first (any #rrggbb is allowed) |

#### How to add a material or theme

1. **Add it to `materials`** where it belongs in the palette (the order is only the palette's; maps don't store it).
   `id` is `core.<name>`; maps, tiles, themes, Style Packs and code name a material by id, so never rename or remove
   one that is used (the generator refuses). Materials have **no network code**: maps carry the id.
2. **Procedural or scanned:** a procedural material names a `pattern` and gives `base` and `accent` (lower-case
   #rrggbb). A new pattern is code first (its id in `PATTERN_IDS`, `map/materials.ts`, and its painter in
   `client/materials/patterns.ts`). A tint multiplies both colours, so it can only darken: a finish meant to be tinted
   needs a pale one (Figured Damask, Ivory beside the Red). A scanned material gives `texture` (and no pattern or accent): the set must be in
   `content/textures.json` and prepared (`node tools/content/prepare-textures.mjs --only <id>`), so that
   `packages/client/public/textures/<id>_color.jpg` and `_normal.jpg` exist (and `_emission.jpg` for `emissive`).
3. **Settings:** `scale` above 0, `shine` 0-1, `emissive: true` only for light panels, neon, lava.
4. **A theme** sets each of the five slots to a `material` from the list and an optional `tint`, plus the `sky`
   colour. Keep `core.prototype` (the fallback theme). Offer it in a Style Pack through that pack's `themes` (and new
   materials through its `materials`, `editor/stylePacks.ts`).
5. **Generate and check:** `pnpm content:materials` (`node tools/content/materials.mjs`) checks the schema (an unknown
   field is an error), patterns and categories, colours, numbers, the texture sets and their files, unique ids, that
   the themes' materials exist and that every material and theme named in `maps/*.json`, the Style Packs' `themes` and
   `materials`, the terrain grounds (`TERRAIN_SURFACES`) and code (`material:` / `surface:` / `skin:` 'core.…' in the
   shared and client sources) exists, and writes `packages/shared/src/content/materials.generated.ts`
   (`CORE_MATERIALS`, `CORE_THEMES`, `TINT_SWATCHES`); `--check` only verifies it is up to date
   (`tools/content/test/materials.test.mjs` does the same). The Style Pack tiles' own paint (`paint(box, '<name>')` in
   `map/packTiles*.ts`) is checked by `packages/shared/test/materialsData.test.ts`.
6. **Test:** `pnpm typecheck`, `pnpm test:changed` and the `editor` and `visual` e2e flows. Changing or adding a
   material changes `packages/shared/test/fixtures/materials-resolved.json`: rewrite it with
   `UPDATE_MATERIAL_FIXTURE=1 pnpm vitest run packages/shared/test/materialsData.test.ts` and read the diff (it also
   shows each material's ballistic class and terrain layer, so a rename that changes what bullets do shows there).

**A new ground** (a material in the `Ground` category; ART01 Natural Terrain, docs/design/art/) is offered by
MapMaker's Ground paint by itself, with a swatch painted from its pattern; nothing else lists grounds. Three things
decide how it plays, and each is set, not guessed: its `surface` (footsteps, impacts and its ballistic class: `sand`,
`dirt`, `gravel`, `grass`, `snow`, `rock`), its behaviour kind (plants, the Environment brush's filters, the ground
past the border: a new pattern gets a `BY_PATTERN` line in `map/terrain.ts`, or the kind falls to a guess from the
base colour), and the Ground themes that offer it first (`groundThemes[].grounds`: append only; a theme's `base` and
the themes' order never change, since old maps resolve through them). A terrain holds 16 painted grounds of its own
(`MAX_GROUNDS`); the library has no such limit, so a new ground needs no map format number. Lane B's budget
(docs/perf/2026-12-18-art-budget.md) holds a painted ground to a 128 px tile unless it visibly repeats, and its
painter to 5 ms (`docs/perf/2026-12-18-art-budget/paint-times.test.ts`).

| Ground | Pattern | Plays as | Offered first by | Notes |
|---|---|---|---|---|
| Rippled Sand (`core.rippled_sand`) | `ripples`, 128 px over 3 m | `sand` (soil; sand's footsteps and impacts; behaviour kind sand) | Desert | Eight asymmetric wind ripples a repeat, wandering crests, fine grain. Base `#b98f56`: a step darker than pale limestone paving, so a path across it is the lightest ground in greyscale. Static. Tests: `packages/shared/test/art01Grounds.test.ts`, `packages/client/test/patternsArt01.test.ts`; pictures `docs/pictures/art01-rippled-sand-{mapmaker,high,low,phone}.jpg`. |
| Red Clay (`core.red_clay`) | `clay`, 128 px over 6 m | `dirt` (soil; dirt's footsteps and impacts, no red dust; behaviour kind dirt) | Desert, Moorland, Woodland | Dry clay: a mottle paler and darker than the base, drying cracks in patches over about a third of the tile (never a closed net, so it doesn't read as paving), each with a pale lip, pale and dark grit. The study's round-three painter (lane B's near patch: greyscale sd 0.028 to 0.037, mean at its control's). Static. The cell points behind the cracks come from a table made once (`pointsOf`). Laid over 6 m, not the study's 4 m (data only, the pixels unchanged): from above every painted ground shows its repeat (`docs/pictures/art01b-grounds-from-above.jpg`), clay's cracks most plainly; 6 m thins the grid while the cracks still read at player height, 8 m blurs them (`art01b-clay-scale-*.jpg`). |
| River Silt (`core.river_silt`) | `silt`, 128 px over 4 m | `sand` (soil; sand's footsteps and impacts; behaviour kind sand) | Desert, Moorland | Smooth wet mud: two sets of faint crossing flow lines, fine grain, a few pebbles; shine 0.12. Calm on purpose (lane B's clean patch: sd 0.009 to 0.014): it parts from sand and clay by being darker and by its shine, not by pattern. Static. |
| Mown Lawn (`core.mown_lawn`) | the photo Grass005, 3 m | `grass` (soil; grass's footsteps, impacts and plants; behaviour kind grass) | Lawn, its base | A cut lawn as it looks at noon, a clear step lighter than Grass. Calmed with `gain` (.96, .917, 1.18; content/textures.json). The land past the border follows it. docs/LOOK.md, "The lawn"; tests `art01Grounds.test.ts`, `groundLayersV45.test.ts`. |

The clay and silt tests pin each tile's greyscale mean and standard deviation to the study's (`patternsArt01.test.ts`): a change that moves them is a different ground from the one measured, and needs its pictures and lane B's readout again. Pictures: `docs/pictures/art01b-*.jpg`.

`pnpm content:rebuild` and `pnpm content:check` run it with the other data generators. The Workbench shows
**Materials** (name, category, pattern, texture, colours, tiling, shine, glow, notes; id read-only) and **Themes**
(name, sky, each slot's material and tint, notes; id read-only) from this file.

### Surface types

What a surface is made of, for gameplay, is one shared list: `content/surface-types.json` (generator
`tools/content/surface-types.mjs` → `packages/shared/src/content/surfaceTypes.generated.ts`, read through
`packages/shared/src/sim/surfaceTypes.ts`). The server's ballistic class and the client's impact effect and sound come
from the same type, so they can't disagree for anything that names one. These are gameplay types, not looks (a prop's
look is its model).

| File | Holds |
|---|---|
| `content/surface-types.json` `types` | each type: `id`, `name`, `ballistic` (its class: `BALLISTIC_MATERIALS` / `MATERIAL_BALLISTICS` in `sim/gunplay.ts`, penetration resistance, ricochet, destruction), `impact` (`decal`: `hole` or `none`; `debris`: any of `dust`, `splinters`, `chips`, `leaves`, `sparks`; `sound`: `hard`, `stone`, `wood`, `metal`, `sheet`, `soft`, `glass`, `ice`, `water` or `none`) and optional `footstep` (the family whose recorded steps play on it: `hard`, `wood`, `metal`, `grass`, `dirt`, `soft`, `foliage`, `sand`, `gravel`, `snow`, `water`; docs/AUDIO.md, "Footsteps by surface") |
| `content/surface-types.json` `guess` | the legacy effect guess for entries with no `surface`: words per type (moved unchanged from content/vfx.json `map.surfaces`), else `fallback` |
| `content/vfx.json` `map.impacts` | how each type's hit is drawn, keyed by type id: `sparks`, `dust` colour and `dustSize`, `chips` and `chip` colour (splinters, leaves, grit), the Binbun `accent` |
| `content/props/<pack>.json` | `surface` on a prop, or at the file's top level for every prop of the pack (a prop's own wins) |
| `content/materials.json` | `surface` (and `ballistic` to override its class alone) on a library material |
| `content/sounds.json` | the impact sounds per family, each a set of takes: `impact.world` (hard), `impact.stone`, `impact.wood`, `impact.metal`, `impact.sheet`, `impact.soft`, `impact.glass`, `impact.ice`, `water.splash` (docs/AUDIO.md, "Impact sounds by material") |

The types (2026-11-04): `concrete`, `stone`, `rock` (boulders, cliffs; stone class), `brick`, `plaster` (drywall),
`wood`, `thin_wood`, `bark` (trunks, stumps, logs; class `heavy_wood`, full cover), `foliage` (bushes; class
`foliage`, pass-through), `metal`, `sheet_metal` (thin_metal), `glass`, `dirt`, `grass`, `sand`, `gravel`, `snow`
(all soil), `ice` (2026-11-26: the three ice materials; class stone, the floor ices keep their `soil` override, so nothing shoots differently; no sparks, shards and a hard glassy knock), `water`, `flesh`, `fabric` and `plastic` (drywall), `armor`, `cast_iron` (2026-12-27: the cast-iron lamp posts; class `energy`, so every round stops and none glances off, as at the posts they stand in for, with plate's mark, sparks and sound), `planks_as_sheet` and `planks_as_concrete` (2026-12-28: wood that stands in for a piece with another class and keeps what that did to a round, `thin_metal` or `concrete`; mark, splinters, sound and steps are `wood`'s; the hand cart and the rowing boat; a third class gets its own type the same way), `metal_as_concrete`, `metal_as_wood`, `metal_as_thin_wood` and `metal_as_glass` (2026-12-29: the same for metal, for the pieces that take over from the old packs' consoles, crates, tables and gas tanks; mark, sparks, sound and steps are `metal`'s; the names are never sent, each page looks a piece's type up itself), `energy`.

**How a hit is drawn by material** (impact effects by material, 2026-11-26; `game/impactVisuals.ts`): the hole takes its surface's look (`propHoles.ts holeLook`, by sound family: wood warm, metal small and bright, stone and brick wide, glass and ice small and frosted, soft ground dark and wide), in the level as in props and blocks (a per-hole tint on the level's one hole mesh); chips take their shape and flight from the type's `debris` (long thin splinters that spin, flat leaves that drift down slowly, chunky grit that drops, clods, thin shards for glass and ice); sparks only where `debris` lists them, a third of them (smaller, shorter) under Reduce flashing, which also leaves out the metal strike accent. Spark, chip and dust records are reused, so a burst into a wall makes no new objects.

**Every library material names its surface** (2026-11-22, for footsteps by surface): `node tools/content/material-surfaces.mjs` derives one for each material that has none from words in its id and name (`RULES`, the first match: `ice` not inside lattice), else its category (`CATEGORY`), and lists any it can't place (none today); `--write` writes them, then `node tools/content/materials.mjs`. It never changes what the server does to a round: where the type's class differs from the class the material had (`packages/shared/test/fixtures/surface-classes-before.json`), the material keeps that class as `ballistic`. Correct a pick in the Workbench's Materials table or the file (MapMaker paints materials but doesn't edit the library). A tile face's surface is its material's (its paint, else its theme's for the slot), for footsteps and impacts alike.

**Unset keeps today's behaviour.** A prop or material with no `surface` keeps the ballistic class `materialClass`
guesses from its id and the effect the `guess` words give, exactly as before; nothing changes until a surface is set.
Tile structure stays concrete to the server (on the client a tile face takes its material's surface), terrain concrete to the
server and its cell's ground on the client. `packages/shared/test/surfaceTypes.test.ts` compares every material's and prop's class
and effect with `packages/shared/test/fixtures/surface-classes-before.json` (taken before surface types; never
regenerated) and lists every intended change by id: setting a surface that changes a class means adding it there, on
purpose.

**Ballistic overrides that stay on purpose** (material ballistics fixes, owner 2026-11-23; GUNPLAY_SPEC §8): a
material's `ballistic` is kept only where its surface is a skin over something heavier or a floor that should not
bounce rounds: `whitewash`, `stucco`, `harbour_render` and `lighthouse_bands` (render on masonry: stone),
`snowy_concrete` (snow on concrete), `sandbags`, the asphalts, `parking_bays`, `pbr_lava`, `pbr_ice` and `lake_ice`
(soil: no ricochet off the ground), `grate` and `pbr_walkway` (thin metal; owner: unchanged), `pier_decking` (wood),
`circuit` (concrete) and `tactile_paving` (stone). The other overrides the surface pass left (regex accidents such as
`panel` read as glass) were removed; `surfaceTypes.test.ts` lists each by id in `INTENDED_MATERIALS`.

#### How to add or change one

1. **Name a prop's surface** with `"surface": "<type>"` in its entry in `content/props/<pack>.json` (or the pack's top
   level), a material's in `content/materials.json`. Prefer a type whose class is what the piece should do to bullets;
   if the class must differ (rare), a material can add `ballistic`.
2. **A new type**: add it to `types` and its drawing to `content/vfx.json` `map.impacts` (what it draws must match its
   `debris`: sparks only if it lists `sparks`, `chips` only for `chips`, `splinters` or `leaves`, `dust` only for
   `dust`). A new ballistic class is code first (`BALLISTIC_MATERIALS` and `MATERIAL_BALLISTICS`, `sim/gunplay.ts`;
   read docs/GUNPLAY_SPEC.md and GUNPLAY_DIRECTION.md first).
3. **Generate and check:** `node tools/content/surface-types.mjs` checks the schema (unknown fields are errors), that every
   class is in `BALLISTIC_MATERIALS`, every surface named by a prop, pack or the guess is a type, every type has its
   drawing in vfx.json and nothing else does, and writes the generated file (`--check` only verifies; it runs in
   `pnpm content:check` and `pnpm content:rebuild`; `tools/content/materials.mjs` checks materials' `surface` and
   `ballistic`). Then `node tools/content/vfx-map.mjs` if vfx.json changed.
4. **Test:** `pnpm typecheck`, `pnpm test:changed` (the fixture test above; `packages/client/test/fxMap.test.ts`) and
   the `physicsfx` and `arsenal` e2e flows.

The Workbench shows **Surface types** (name, class, decal, debris, sound, footstep; id read-only) and a surface and
ballistic column on **Materials**.

### Environment species (procedural, Phase 1)

The procedural environment (docs/PROCEDURAL_ENVIRONMENT.md, plan in PROCEDURAL_ENVIRONMENT_AUDIT.md §9–10): trees,
shrubs, grass, boulders and cliff faces generated in code from seeds, owned, nothing downloaded or AI-made.

- **Sources:** `content/environment.json` (generator version, the pack's provenance, picture seeds, budgets per
  category and level of detail) and `content/environment/<family>.json` (species: id `env.<family>.<species>`,
  category, `assetVersion` with a note per version, nav, role, conceals, placement rules, the generator's settings and
  seed, levels of detail, the far stand-in, material variants with their colours).
- **Build:** `pnpm content:environment` (`node tools/content/environment.mjs`; `content:rebuild` and `content:check`
  run it). Code in `tools/content/env/`: `rng.mjs` (the only randomness: seeded; `Math.random` is banned by the test),
  `noise.mjs`, `textures.mjs` (bark, rock, leaves atlas), `tree.mjs`, `conifer.mjs`, `plants.mjs`, `rock.mjs`, `deadwood.mjs`,
  `branches.mjs`, `impostor.mjs` (software rasteriser for the far cards; a plant
  wider than tall fills its picture both ways and the card stretches it back, so it is as high as near by), `mesh.mjs` (GLB writer).
- **Outputs:** `packages/client/public/env/<family>.<species>.<variant>.glb` (level 0 plain; lighter levels with glTF
  extras `{ lod, distance }`, the crossed-card stand-in `{ crossed }`), `env/bark.webp`, `bark_n.webp`, `rock.webp`,
  `rock_n.webp`, `leaves.webp`; `content/environment.lock.json` (sha, bytes, triangles per level, generator and asset
  versions, the atlas cards' alpha coverage); `packages/shared/src/content/environment.generated.ts` (gameplay only:
  size, collision shapes, surface, nav, conceals, placement) and `packages/client/src/content/environment.generated.ts`
  (files, level distances, pictures). Vertex colours carry species and season, so material variants share pictures.
- **Checks:** `--check` rebuilds in memory and fails unless every file is byte-identical; budgets per level and per
  file; leaf cards cover ≥ 55 % of their rectangles; `tools/content/test/environment.test.mjs` (built twice, budgets,
  cliff seams, coverage, no Math.random); `packages/shared/test/environmentData.test.ts` (schema, surfaces, and
  `fixtures/environment-resolved.json`, which pins every species' shapes and size by assetVersion: a change to them
  needs an assetVersion bump, a note and a fixture entry, on purpose: it is a gameplay change).
- **Maps:** species are props (`model: 'env.…'`, optional `variant`); `getProp` gives a view of them with no box: their
  shapes collide (`map/environment.ts` → physics capsules, hulls, meshes; nav triangles; `shapeAt` → surface).
- **Showcase:** `maps/env_showcase.json` (made in MapMaker with `?env=1`; in `RETIRED_MAPS`, never offered): the §10
  stress target, 2,001 trees, 401 boulders, 30 cliff panels, 94 shrubs and ~46 k grass clumps (thick grass painted
  over the 200 m square). Play it with `?offline=env_showcase&env=1`; compare with
  `PERF_QUERY=env=1 node tools/perf/client-perf.mjs env_showcase` against `node tools/perf/client-perf.mjs backwoods`
  (`PERF_BOTS=2`, medium, same turn at the spawn). Its 2,526 species placements are within the environment budget (docs/MAP_BUDGETS.md): it validates clean.
- **Ground cover the plants brush grows** (owner, 2026-11-05: our own grass replaces Kenney's): `env.grass.clump`
  (summer, dry), `env.flower.meadow` (white daisy, yellow buttercup, purple clover, red poppy (assetVersion 2: the buttercup card
  in red, no new atlas cell): basal leaves and stems in vertex colour, a flower-head card per stem from the leaves
  atlas' `flower.*` cells) and `env.fern.bracken` (summer,
  autumn: fronds as bent `fern.0` cards), then (owner, 2026-11-05, items 2a and 3a) `env.rock.pebbles` (category
  `rock`: four rounded convex stones up to 0.58 m across, bedded to their waist, grey and sand, 60 triangles, rock
  surface; assetVersion 2 made them bigger (1.24 × 0.32 m at scale 1, was 0.83 × 0.13) so they read at play distance)
  and `env.water.eelgrass` (7–8 long ribbons in a seeded S, green and olive, 49 triangles). Ground cover and small
  rocks are checked to have no collision or nav; they are decoration (role `decorative`, no concealment) except the
  fern, which conceals (role `cover`; assetVersion 2): its cylinder comes from its bounds like any bush, so at the
  Kenney fern's 0.9 m (scale 1.62) it hides a crouching player (`packages/shared/test/conceal.test.ts` proves the
  replacements hide players in the same stances, and from bots, as the Kenney fern and small bush did).
  `packages/client/src/foliage.ts` grows them at every plants level in every match and in MapMaker, no flag needed:
  grass and tall grass → the clump (2.2 a Kenney patch's count), flowers → the meadow flowers, low plants → the
  fern, bushes → `env.shrub.broadleaf` at its lighter level (100 triangles), pebbles → `env.rock.pebbles` (the sand
  variant on sand), shallow water → `env.water.eelgrass`. MapMaker offers them, and the shrub, in Nature → Plants &
  Flowers / Rocks & Wood (pictured from their first variant, in the `environment` palette atlas) and the scatter brushes plant them; Kenney's grass, flowers, low
  plant, fern, small bush and stones and the Meshy eelgrass are retired from the palette (`editor/paletteCatalog.ts`
  `RETIRED_PROPS`), still loaded and drawn where maps place them.
- **Swapping placed pieces:** MapMaker's prop inspector has **Replace all N <prop>** (`replacePropsCommand`,
  shared/src/editor/operations.ts): every prop of that model becomes the chosen prop or species variant, keeping ID,
  position, facing, name, solid and tint; "Keep height" (default) scales it to the old piece's height (concealment
  follows), "Keep scale" keeps the number; a prop bedded into the terrain is bedded again under its new footprint;
  one undo step. A retired piece suggests its replacement (`REPLACEMENTS`). The nine maps that placed Kenney grass,
  ferns, flowers, low plants or stones by hand were updated with it (HANDOFF, Environment Phase 1c).
- **Environment Phase 2 (2026-11-08): trees, bushes and hedges** (the owner's rule: no Kenney foliage anywhere).
  Nine species, generated the same way:
  - `env.broadleaf.maple` (Field Maple: a rounder, denser crown on a taller bole; summer, autumn) and
    `env.broadleaf.acacia` (Umbrella Acacia: the oak generator's lobes drawn flat and wide across the top,
    `generator.umbrella`, longer scaffold limbs `limbStep`, its own `acacia.0` leaf card; green, dry);
  - `env.conifer.spruce` (a dense narrow spire, branches to the ground; summer, snow): conifer settings only;
  - `env.palm.coconut` and `env.palm.leaning` (`tools/content/env/palm.mjs`: a ringed trunk leaning from a bulb and
    curving back up, 14–18 pinnate fronds as folded, bent strips of the `palm.0` / `palm.1` cards, dead fronds and
    nuts on the nearest level; collision three trunk capsules; green, dry);
  - `env.cactus.saguaro` (`env/cactus.mjs`: a 12-ribbed column and 2–3 elbowed arms, the star-shaped rings' normals
    from their shape, the areoles on the bark picture's cactus strip at the rib crests; collision the column and each
    arm's two stretches as capsules; green, dry);
  - `env.shrub.laurel` (a large dense evergreen bush, 1.7 m, conceals; green, dry);
  - `env.hedge.privet` (4.8 × 1.2 × 0.8 m) and `env.hedge.yew` (3.6 × 2.2 × 1.2 m) (`env/hedge.mjs`: a clipped block
    along z with rolled top edges, a core of leaf and the `hedge.0` cards set just proud of it; collision one hull that
    stops everything, nav obstacle, role blocking, surface `bark` like the trunks (a species may name its `surface`),
    and, colliding, they stand upright: `envTilts` is plants without shapes).
  The bark picture is 1024 × 512 now (four strips: `BARK_STRIPS` oak, pine, palm, cactus) and the leaves atlas
  1024 × 1280 (a fifth row: `palm.0`, `palm.1`, `acacia.0`, `hedge.0`); every GLB was rebuilt for the new uv, shapes
  and sizes unchanged. The plant budget is 700 / 200 / 8 triangles (hedges are long). `conceal.test.ts` proves the
  laurel and shrub hide players as the Kenney bushes did (by height; the leafy bush's cylinder is 5 cm narrower).
- **Scenery outside the map** uses our species too (`client/src/environment/envScatter.ts`, an EnvironmentVisuals of
  its own with bigger squares): the forest border's undergrowth, front and far rows, the backdrop belt's plants and the
  scenery forest's far trees (stand-ins only). In matches the environment renderer is on by default (`?env=0` draws
  species as prop nodes); MapMaker draws them as prop nodes.
- **Rocks and deadwood for Rockfall Canyon (2026-11-11):** counterparts of the Kenney pieces the map places, near
  their sizes, two variants each (bare, moss), all solid nav obstacles:
  - `env.rock.boulder_round` (2.0 × 1.4 × 2.2 m; for `prop.rock_large`): the boulder generator with `round` (the
    subdivided hull relaxed until edges and corners are gone) and `fit` (its size); collision is the rounded form's
    hull, thinned to 32 points;
  - `env.rock.slab` (3.7 × 0.4 × 3.0 m; `prop.rock_flat`; generator kind `slab`): a flat top that falls 8 cm across,
    to stand and walk on; one hull. `nav: obstacle`, so navigation gets its footprint and its top as a surface;
  - `env.rock.outcrop` (4.2 × 2.4 × 4.2 m; `prop.rocks_tall`; kind `outcrop`): three fused masses, role blocking;
    one hull per mass (20 points each), so the notches between them stay open; faces buried in a neighbour are dropped;
  - `env.deadwood.log` (0.53 × 0.57 × 2.2 m along z; `prop.log`; family `deadwood`, category `deadwood`,
    `tools/content/env/deadwood.mjs`): a tapered trunk with a sawn butt showing rings, a broken end and two branch
    stubs; bark and, for the cut faces, vertex-coloured wood (material `env.grass`); one hull, surface `bark`. Not
    breakable (species carry no breakable data; `prop.log` has 60 health).
  They are in MapMaker's Environment group (Boulders, Deadwood) but not in the brush presets (a new species in a
  preset's mix changes what a seed paints). Their palette pictures come with the next `pnpm content:rebuild`.
- **Environment Phase 4, more variety (2026-11-17, owner: "yes"):** seventeen species, every one through a generator
  that was already there (one new kind, `rosette`), from the shared pictures (no new atlas cell, so no existing model
  changes):
  - trees: `env.broadleaf.birch` (Silver Birch: tall and slender, pale bark, a narrow open crown; summer, autumn),
    `env.broadleaf.olive` (short, gnarled and leaning under a low, wide grey-green crown; green, dry),
    `env.conifer.mountain_pine` (short and stocky, a lean, the tree line's pine; summer, snow), `env.conifer.larch`
    (tall and open, light upturned branches; summer, autumn gold), `env.conifer.cypress` (Italian Cypress: a narrow dark
    column; green, dry);
  - bushes: `env.shrub.juniper` (Creeping Juniper: a low wide mat of needle sprays, 0.7 m; decoration, no
    concealment; green, blue; the shrub generator's new `cards` names the atlas pictures it uses, the broadleaf ones by
    default) and `env.shrub.sagebrush` (a rounded silver-grey desert bush, 0.95 m, conceals like the other bushes; grey,
    dry);
  - grasses: `env.grass.tall` (0.9 m, arching; summer, dry) and `env.grass.tussock` (a dense upright bunch, 0.5 m;
    green, straw), 60 triangles each;
  - flowers: `env.flower.alpine` (a low cushion of small heads, 0.18 m; blue, pink, white) and `env.flower.desert`
    (Desert Marigold: wiry grey stems, a daisy head each; yellow, orange);
  - desert: `env.cactus.barrel` (a squat ribbed barrel, no arms, one capsule; green, dry) and `env.succulent.agave`
    (family `succulent`, generator `rosette` in `env/plants.mjs`: twelve stiff sword leaves in two rings, vertex colour
    only, 60 triangles, decoration; blue, green);
  - rocks: `env.rock.boulder_shard` (a tall sharp-edged block, 1.3 × 2.4 × 1.4 m; bare, lichen, snow) and
    `env.rock.sandstone` (Sandstone Boulder, wide, low and flat-bedded; tan, red), one hull each (a species name never
    holds `_l`: the renderer names its meshes `env_<file>_l<level>`, and the lab and the e2e `environment` flow split on it);
  - cliffs: `env.cliff.sandstone` (8 × 7 m, thin beds and deep ledges; tan, red) and `env.cliff.crag` (Mountain Crag,
    8 × 10 m, vertical ribs and tall joints, a ragged top; bare, snow), each its own family (`familySeed`), so its
    panels butt seamlessly with each other (the seam test checks every family).
  Each has the levels of detail and far stand-in of its kind (trees three levels and the crossed cards at 140 m, the
  barrel cactus at 100 m, bushes two and the cards at 60 m, boulders and cliffs three, ground cover one), so the static
  shadow sets (game/shadowCasters.ts) and the level hysteresis take them as they take the others. MapMaker lists them
  in the Environment group by category; the presets append them (Temperate: birch, tall grass; Jungle: tall grass, green
  agave; Alpine: mountain pine, larch, juniper, tussock, alpine flowers, shard boulder; Arid: barrel cactus, agave,
  sagebrush, straw tussock, desert marigold, sandstone boulder, olive, cypress), the earlier entries unchanged
  (`envBrush.test.ts`); a preset's mix is a new one, so a brush seed paints a different set than before (placed plants
  are stored in the map: no map changes). `?envlab` has them in a lineup of their own (views `variety`,
  `variety-small`, `variety-cliffs`). The table's rounding now writes `0` for `-0` (a shape must read back from the
  fixture's JSON); no earlier entry had one.
- **Environment Phase 5, polish (2026-11-18, owner: "yes"):**
  - **Shared looks (draw calls).** A species' looks of one shape at a level (summer and autumn, green and dry: the
    same model painted differently) draw as one batch per square: the batch's mesh carries each look's vertex colours
    past the first as `envLook1`… and each copy names its look (`envLook`, a per-copy value; `EnvLooksPlugin` in
    `environment/envMaterials.ts` picks the colour in the vertex shader, GLSL and WGSL). Which looks share is worked
    out at load from the models themselves (`environment/envLooks.ts`: same positions, indices, normals, uvs, wind
    and material; at most four looks a mesh), so nothing in the content says it and the looks look exactly as before.
    Looks of another shape (the snow-laden conifers, the meadow flowers' heads) and the crossed-card stand-ins (each
    look its own picture) keep their own batches. The static shadow sets cast shared looks as one batch too. Measured
    (`PERF_STILL=1`, Medium, mean of the 4 views): docs/PROCEDURAL_ENVIRONMENT.md §11, "Phase 5 status".
  - **The jungle set:** `env.broadleaf.jungle` (Jungle Tree: 13 m, a buttressed trunk under a high, wide crown of big
    leaves, a dozen lianas hanging from its outer limbs; green, dry; the broadleaf generator's new `vines` =
    { count, reach, leaves, cardSize }: three-sided ropes, flat ribbons past the first level, `lod.vines` of them kept,
    small leaf cards along each, their own random stream so a tree without `vines` is drawn byte for byte as before),
    `env.fern.tree_fern` (Tree Fern: 3.6 m, a fibrous trunk under arching fern fronds and a skirt of dead ones; green,
    dry; the palm generator with `frondCards: ["fern.0"]`, a tree: the trunk stops everything) and
    `env.shrub.elephant_ear` (Elephant Ear: 1.2 m of long stalks holding big heart-shaped blades that hang out and down,
    folded on a pale midrib; green, dark; a new kind `leafplant` in `env/plants.mjs`, vertex colour only, two levels
    and the stand-in at 60 m (an `env.grass` part is pictured untextured for it), conceals like the bushes). Jungle's
    preset gains all three.
  - **Alpine reads lighter.** The Mountain Pine (on no map) is assetVersion 2: a brighter, warmer green, a bare trunk
    under its lowest live whorl, more open whorls, smaller far sprays and leader. The Spruce gains a third look,
    `alpine` (a lighter green; the same model, so it shares the summer spruce's batches); its summer and snow models are
    unchanged (St. Jasper's and the other maps look as before). The Alpine preset paints fewer spruces, in that look, fewer
    tall pines, more mountain pines and larches, a little less densely: the dark spruces were the "solid cones with no
    trunk" in the painted preset.
  - **A season across the whole map:** the Environment pane's **Season (whole map)**, Summer / Autumn / Snow-dusted /
    Dry season and **Apply to map** (`shared/editor/envSeason.ts`): every placed species takes its look for the season
    in one undo step (oak and maple autumn, pines snow, grass dry; ground cover with no autumn look dries in autumn; a
    species with no look for the season goes back to its first). Looks picked on purpose (moss, the flowers' colours,
    red sandstone, the alpine spruce) stay. Only `variant` changes, which the looks share collision, size and
    concealment for: play and the map format are unchanged.
  - **Small species' shadows:** plants, ground cover and pebbles cast only in the near cascades (High's far cascade
    drops them: a bush's shadow there is a speck of a quarter-metre texel); trees, rocks and cliffs as before. Medium's
    one map is a near cascade, so Medium is unchanged.
- **Rock:** boulders are a convex hull cut by 8–12 fracture planes (the collision hull), then, on the visual surface
  only and only inward of the hull: bedding grooves, corner chips (never at the six corners that set the bounds) and a
  little edge wear; vertex colour from strata, curvature (cavities dark, worn edges pale), patchy moss and hue patches.
  Cliff panels add joint blocks to their near levels only (the collision level is unchanged) and read colour noise on
  a circle round the panel, so neighbours match. The rock picture (`rock.webp`: albedo, roughness in alpha;
  `rock_n.webp`) is drawn tri-planar in world space on medium and high (`EnvRockPlugin`, envMaterials.ts, GLSL and
  WGSL: no uv seams, no two boulders alike, a larger second sample of the same picture breaks up the repeat); low
  keeps the GLB's box-projected uv.
- **Adding a species** (Phase 2+): a new entry in its family file (or a new family file and generator kind), budgets
  for its category, run the build, add its fixture entry, check it in `?envlab`. No simulation code changes.
- **Map budget:** environment species have their own (docs/MAP_BUDGETS.md), apart from props.

### Kit props (procedural, Phase 6)

Simple man-made props generated in code from seeds, the way the environment species are (docs/PROCEDURAL_ENVIRONMENT.md
§11 Phase 6, owner-approved 2026-11-05): owned, nothing downloaded or AI-made. They replace the Kenney toy crates,
barrels and boxes first; fences and walls, then containers, come next.

- **Sources:** `content/kitprops.json` (generator version, pack provenance, budgets by generator kind, `aliases`) and
  `content/kitprops/<type>.json` (families: id `kit.<type>.<name>`, display name, palette `category` (an existing prop
  category), `assetVersion` with a note per version, `size` (the box it fills), `surface` (a surface type: impacts and
  ballistics), `detail` (the content/surfaces.json picture drawn on it; a variant's `grain`, 0 to under 1, says how much of its colour a coat of paint leaves, its relief stays), optional `breakable` (`health`, `debris`, and
  `blast` for a piece that explodes: the pipe valve), optional `collide: "none"` (a family that replaces a prop
  nothing collided with: the traffic cones; every other family collides), optional `bounds: "within"` (a part of a
  larger build drawn where it stands in it: the dome kit, below), the generator's kind and
  settings, levels of detail, variants: `index`, `name`, `seed`, `look` (colours and wear) and optional `set` (settings
  of its own: an X brace, no brace, narrower planks)).
- **Build:** `node tools/content/kitprops.mjs` (`content:rebuild` and `content:check` run it, after prepare-props).
  Code in `tools/content/kit/`: `geom.mjs` (flat-shaded boards and boxes, turned shells, colour helpers; every quad faces
  the way it is asked to), `crate.mjs` (the board crate: sheathing inside a batten frame on every face, a diagonal or X
  brace, skids; the steel-framed crate; the open cargo bin), `drum.mjs` (a steel drum turned from a profile: chimes,
  rolling hoops, a lid with bungs or open with something inside; paint worn bare at the hoops, rust from seeded noise),
  `carton.mjs` (a taped carton with softened corners and bowed sides, a label or a second tape), `furniture.mjs`
  (tables, chairs and benches, bookcases), `shop.mjs` (shelving, stalls, counters, bins), `sofa.mjs` (armchairs and
  sofas: a frame on feet or a skirt, seat and leaning back cushions, piping, a throw or a scatter cushion; the corner
  sofa with its chaise), `bed.mjs` (the double bed and the bunk bed), `furniture.mjs` again for the office chair and
  the pedestal table (these five collide as finer boxes set by their generator settings, as the props they replace did),
  `cabinet.mjs` (cabinets: a carcass on a recessed plinth, doors, drawers and open bays under a top; appliances: a
  fridge's doors, a stove's hob rings, knobs and oven door, a washing machine's round door; handles and knobs stand
  inside the box, the case set back for them; the bank of upright shop freezers: framed glass doors over shelves of
  goods), `factory.mjs` (the shipping crate under a lifting saddle, the warning signs, the belt conveyor), `market.mjs`
  (shop fittings: the wire shopping cart, the bakery stand, the checkout, the chest freezer, the bottle-return
  machine, the produce stand), `plant.mjs` (the control console, the valve on a large pipe; these eight collide as
  finer boxes written in their generators, in metres, as the props they replace did), `machines.mjs` (the heavy
  press, the chamber machine with a port in each end, the round and the tall hopper, the piston, the scanner gate,
  the lever panel, the giant cog), `yard.mjs` (the glass pipe, the capped pipe riser, the workbench, the traffic
  cone, the anvil on its timber block; all but the cone collide as finer boxes written in their generators),
  `outpost.mjs` (the station's coolant pipe along z, the bore open from end to end; its column, truss and frame module; the
  camp fire that is out; stacked coins),
  `pipebend.mjs` (the smooth quarter bend with a flange at each end, in the big valve's bore and flange, `kit.pipebend.*`: a prop
  turns about the upright only, so one bend stands here three times, from the floor, upwards and level;
  with it the straight pipe, 4 m and 2 m, and the hand-wheel valve stand),
  `crag.mjs` (a rock wall in pieces, `kit.crag.*`, 4 m or 8 m high: upright cracks first, each column broken across at heights of its own; a face stands every 8 m
  along and the next one on its top, forms and heights join in any order; a corner's middle is where the two walls' middle lines cross, 6.6 m from the next face
  either way; every wall box is the full height, so no ledge can be climbed),
  `messhall.mjs` (the mess hall's pieces, St. Jasper's step 7d: "The mess hall's kit" below),
  `dome.mjs` (the Desert City dome kit: "The dome kit" below), `academy.mjs` (the dormitory pieces: the Oak Door
  in its frame, shut, ajar and open as three families, since a family has one collision; the desk with a hutch; the
  slim closet, and the front of a closet built into a wall, 12 mm thick, no collision: the wall is the closet:
  "Doors as props" below; the Painted Door's leaves), `street.mjs` (Tileset 11, Urban & Civilian: the striped Shop
  Awning, no collision; the Street Bollard, the Street Mailbox, the Newspaper Box and the Cable Spool, each colliding as
  its box; the Bike Rack, colliding as its hoops only), `fence.mjs` `chainlinkMesh` (the Chain-link Fence, the
  Chain-link Gate and the Site Fence Panel on feet: each collides as its posts, rails, frames and feet and an upright
  bar every 0.25 m across the mesh, as the Iron Fence does, so nobody walks through and most rounds pass), `court.mjs`
  (the Tennis Court Fence and Net: a whole court's fence, two gateways and net as one piece, colliding as posts and
  upright bars: a body in the air steps onto a level rail and climbs from one to the next), `glb.mjs`
  (the writer).
  `geom.mjs` also has square bars between any two points, wire panels (flat strips seen from both sides), and
  cylinders and rings along any axis.
  Randomness only from `env/rng.mjs` streams.
- **Outputs:** `packages/client/public/kit/<type>.<name>.<variant>.glb`: one material (the family's surface: roughness,
  metalness and material extras `{ surface, tile, uv, detail }` that `client/content/propSurfaces.ts` turns into the
  shared detail map, as for the Kenney props), vertex colours for everything else, box-projected detail coordinates in
  TEXCOORD_1 (whole millimetres; glass and the like in a wooden piece all read one spot without grain: the generator
  draws it inside `bare(m, …)` and the surface names the spot, `even` in content/surfaces.json), lighter levels as nodes with glTF extras `{ lod, distance }` (ModelLibrary and the prop
  batches read them; one material keeps every level one mesh). `content/kitprops.lock.json` (sha, bytes, triangles per
  level, bounds, generator and asset versions) and `packages/shared/src/content/kitProps.generated.ts` (`KIT_PROPS`:
  each family as a PropDefinition; `KIT_FAMILIES`: surface, level distances, each variant's file; `KIT_ALIASES`).
- **In the game:** a family is an ordinary catalogue prop (`CORE_PROPS`, `getProp`; shared/src/content/kitProps.ts), so
  collision, settling, footing, budgets, breaking, the palette and the inspector need nothing new. Its collision is its
  box: every variant's level 0 fills `size` to 2 mm and no level leaves it (the build and
  `tools/content/test/kitprops.test.mjs` check). A family with `bounds: "within"` only has to stay inside `size`;
  it collides as its generator's boxes, or not at all. **The boxes hold what is drawn**: a shot counts only on drawn faces inside them, so a wall outside its box (2 cm are enough) lets every bullet through; a round body gets nested boxes round its circle, never boxes inside it. `node tools/content/outside-boxes.mjs <type> <piece>` says what no box holds and where; `tools/content/test/outsideBoxes.test.mjs` allows 8 % (rods, wires, fittings). Variants (`PropEntity.variant`) share the size, collision, surface and
  breakable data and change only the drawn file (`kitModelFile`; client game/propVisuals.ts). MapMaker offers each
  family in its category; the prop inspector picks a variant, Randomise rolls one.
- **Budgets:** triangles per level by kind (`budgets.triangles`), bytes per file; and against what each alias
  replaces: from the first lighter level on, no more triangles than the retired prop (content/props.lock.json).
  The Kenney crates were 124 triangles, the barrel 412, the cardboard box 60.
- **Aliases** (`aliases`: retired id → family, variant, scale): as played, loadMap gives a retired prop's placements
  the family (shared/src/map/propAliases.ts, after set pieces are expanded); MapMaker keeps the map as made, lists the
  retired props as `RETIRED_PROPS` (out of the palette) and suggests the family in Replace all (`REPLACEMENTS`). Each
  family has the retired prop's exact size and a surface of the same ballistic class, so an alias changes no
  collision box, breakable health, ballistic class or footing (`packages/shared/test/kitProps.test.ts` checks every
  official map; the pieces whose class is changed on purpose are its `REMATERIALLED` list: the iron fences, the wooden
  furniture and cabinets, the sofas, the beds, the bin, the white goods, the warning sign and the shop freezers). The retired props' files stay in the build until no official map places them (MapMaker's Replace all)
  and no alias needs them.
  **A match's map is the exception** (ALIAS-ON-JOIN, 2026-12-23): a joining player's page takes the pieces and the
  ground its host plays (`mapAsSent` in shared/src/map/validate.ts, `packages/shared/test/sentMap.test.ts`). The host
  may run an older build, whose players and rounds are stopped by the old piece. So a retired piece's files also stay
  as long as a host that still plays it may be joined, and a new alias comes one release after its family.
  **Before an old id points at a new piece**, measure the two: `node --experimental-transform-types --no-warnings
  tools/content/compare-pieces.mts <old id> <new id>[#variant][@scale] […]` compares, by the match's own rules, the
  ground each takes, the bots' ground round it, what bots see past, what shots strike and what stops a round, and says
  what is over a limit (0.1 m² of ground, 10 % of the shots that struck the old piece or 25 % from its worst side, an
  opening of 12 cm that wasn't there, 15 % of the area that stops a rifle, another material). A limit is a flag, not a
  verdict: the reason goes beside the swap, and the ways round the piece, its material and its cover are looked at on
  the maps it stands on all the same. The 77 pieces replaced so far, with their flags:
  [coordination/2026-12-23-replaced-pieces.md](coordination/2026-12-23-replaced-pieces.md). The 23 camp and
  vessel pieces and the old wall banner came after them: [coordination/2026-12-28-kit-takes-over.md](coordination/2026-12-28-kit-takes-over.md).
  **The next vehicle that goes** follows the same rule: its old data (`content/vehicles/<id>.json`, its model) stays
  in the build for one release after the swap, and as long as this build has it, `mapAsSent` leaves that vehicle on a
  match's map as the host sent it. Only a vehicle this build has none of any more becomes its replacement there, as the
  Go-Kart, the Ice Cream Truck and the Buggy do today.
- **Adding a family:** an entry in its type file (or a new type file and generator kind in `KINDS`), a budget for its
  kind, run the build, add it to the content test's family list, look at it in the lineup
  (`node tools/content/prop-lineup.mjs` with `ONLY=`, or `window.__lineup.show(['kit.crate.wood#2'], 'eye')`). A change
  to a family's size, collision or surface bumps its `assetVersion` with a note: it is a gameplay change.

#### The kit's weathering

One rust-and-grime material for the whole kit (owner, 2026-12-14), made in code by `tools/content/kit/weathering.mjs`
and written by the kit build (`kitprops.mjs`) as `public/kit/weathering.webp` (384 px, lossless; locked and in
provenance as generated, owned). A family takes it with `"wear": "steel"` (the containers now; crates and barriers
can join the same way) and its generator gives each vertex two masks (glTF TEXCOORD_0, floats): x rust, y streaks
(`m.wearOf(p, n)`, read by geom.mjs's quads). The material's extras carry `wear: { map, tile, macro }`, so every
weathered family shares one material and one texture.

- **The picture:** red, a rust field (broad blotch noise, clusters round cell points, fine raggedness) made uniform, so
  a point rusts where its mask is above it and a mask of 0.2 rusts a fifth of what it covers; green, thin vertical
  runs (uniform the same way). One repeat every 1.7 m.
- **The client (`packages/client/src/content/kitWear.ts`, a material plugin, GLSL and WGSL; medium and high):** the
  picture projected in world space along the axis each face looks most, so every copy shows its own patch. A sample
  7.3 times larger varies the rust mask over metres (and darkens the paint as grime where it is high) and shifts the
  fine one; between them no repeat shows at 20 m. Rust where the mask stands above the field: an orange-brown halo at
  the edge, brown, a dark core where it stands far above, rough; the paint stained just round each spot. Runs stain
  the paint brown where the streak mask stands above the streak field. Where the picture's texels grow smaller than a
  pixel the spots give way to their average (the paint tinted as far as the mask says), so nothing shimmers. A level
  with no masks (the baked far levels) takes only the grime. Low graphics draw none of it (the vertex tint remains).
- **Calibration:** `rustAt` and `coverage` repeat the client's sum in JavaScript; a generator scales its rust masks
  until `coverage` (area-weighted over the outside) is the share it wants.

#### Glass that shines at night

A street lamp's glass is part of its one mesh and one material, so its lighter levels and its merged squares work as any
kit piece's do (CAMPUS-LAMPS, 2026-12-27; `tools/content/kit/lamps.mjs`). A family that has such glass names the light's
colour, `"panes": "#ffbf78"`; its generator gives every corner of the glass its share of that light as the first texture
coordinate (glTF TEXCOORD_0, x: 0 iron, 1 the glass's brightest place; `m.vertex(p, n, [share, 0.5], colour)`), and the
build writes the colour into the material's extras. The game reads the two as a glow turned up at dusk and down at dawn
(docs/LOOK.md, "Lamps' glass"). All lamps of one light share one material, whatever their paint: one draw more in a
square that has lamps. Their lighter levels are the generator's own, not baked from the first (a baked level has no first
coordinates, and its glass would go out from afar), and such a family can't be weathered too.

#### The containers (in place of the Meshy set, 2026-12-13)

Owner, 2026-12-13: the Meshy shipping containers looked blurry up close (hero tier, but one 1024 px map over 6–12 m of
box), "start on the in-house shipping containers". `tools/content/kit/container.mjs` builds them all; families in
`content/kitprops/container.json`:

- **Crisp at 1 m:** everything is geometry and vertex colour under the tiling painted-metal detail map, so edges stay
  sharp at any distance. The door end: four recessed panels a leaf, header, sill and seal, locking bars with cams and
  handles, hinges, stencilled marks and a data plate. Castings stand at the corners; rails run between them (no shared
  planes: no family of the type is on the coplanar list any more).
- **Weathering (owner, 2026-12-14: the rust decals' 4–6 % read as scattered spots, "measles", not an old box):** no
  rust geometry. The kit's shared weathering material (below) draws rust, runs and grime where masks a vertex say: rust
  thick at the bottom rail (a row at 0.42 m where it fades out), into the corners and up the corner posts, along the
  door seam and the hinge edges, a little on the corrugations' ridges and on the roof; streaks strongest under the top
  rail, fading down, more by the hinges and the seam (`zone` and position in `containerMesh`). The rust masks are then
  scaled until the outside shows the paint's share (`wearTarget`, from `rusty`): 3.7–5 % on the clean paints, 20 %
  rusty blue, 21.5 % rusty red, 26 % rusty, 30.5 % old blue (open doors' old blue too). Grime: by vertex, the paint
  greyed and browned by `grime` and toward the rust, darker low and into the corners. The far levels are baked from
  the colours the weathering averages to (`farC`); level 2 is tinted by the share.
- **Open doors' detail:** both faces of each open leaf are built as a leaf (panels, bars, cams, hinges; the inside a
  shade darker); the walls' insides are corrugated (the sheet's other face, 8 mm in), the plank floor grimier toward
  the back and the walls, with a few scuffs and stains; the walls darker low and into the back corners.
- **Builds:** closed (the default; `boxes: false` collides as its bounds with no boxes of its own, as the Meshy ones
  did); `open` (degrees): hollow, a plank floor, its doors standing open, their tips on the footprint's edges, so the
  box's width and length come from the footprint and the angle; each leaf collides as three boxes along it (a turned
  box's own extents would reach past the footprint); `office`: a box `body` wide along one side of the footprint,
  `windows` barred windows and a doorway (on whole corrugations) in its other long side, a steel step out to the
  footprint's edge, the doors at the far end; collides as its walls round the openings, floor, ends, roof and step.
- **Families:** `kit.container.shipping` (20 ft, the Kenney size; assetVersion 2, look only, nine paints),
  `kit.container.shipping_40` (40 ft: two 20 ft end to end with their gap, 2.783 × 2.6 × 12.36 m), and the five that
  play the Meshy props (aliases, variant 0 each, the Meshy prop's exact `size`):

| Meshy prop | Kit family#variant | Size (m) | Collision as played |
|---|---|---|---|
| `prop.cargo_container` White Container | `kit.container.dry_58#0` white | 5.793 × 2.6 × 2.348 | its box, as before |
| `prop.cargo_container_rusty_red` | `kit.container.dry_57#0` rusty_red | 5.663 × 2.6 × 2.333 | its box, as before |
| `prop.cargo_container_rusty_blue` | `kit.container.dry_50#0` rusty_blue | 4.987 × 2.6 × 2.23 | its box, as before |
| `prop.cargo_container_old_rusty` Old Rusty | `kit.container.open_doors#0` old_blue | 5.916 × 2.6 × 3.429 | its parts (were voxel boxes): the box 2.21 m wide inside its walls (was 2.3), 4.96 m long (was 5.36; the doors at 120° stand where the old ones did), floor 0.14 m (0.1–0.2), roof from 2.5 m (2.4) |
| `prop.cargo_container_red` Red (Long) | `kit.container.site_office#0` red | 8.082 × 2.6 × 3.855 | its parts (were voxel boxes): the same box (z −1.927 to 1.15) and step (0.2 m, out to 1.927); three windows 1.15–2.0 m up (were 1.2–2.0) and the doorway, each edge within 35 cm of the old openings |

  Paints read off the Meshy colour maps: white `#d9d9d6`, rusty blue `#3f8fcf` (rust 0.6), rusty red `#8a3236` (0.65),
  old blue `#6f8ea3` (0.95), oxide red `#97372b` (0.35).
- **Budgets:** the container kind 4200 / 900 / 120 triangles and its own byte cap (`budgets.maxBytesByKind`, 320 KB;
  the long corrugated walls). The five that play the Meshy props: 3.05 MB → 0.91 MB (591–646 KB each, 6,900–7,000
  triangles, a 1024 px map and a normal map; now 136–256 KB, 1,398–2,604 triangles at level 0), plus the shared
  weathering picture once (101 KB) for every container.
- **Not containers, left as they are** (the pack's other pieces): Army Crate, Wooden Crate, Wooden Crate (Cube), Low
  Wooden Crate, Crate Stack, Sci-Fi Cargo Crate, Yellow Gantry Crane, IBC Tank.
- **Files kept:** the Meshy container files stay in the build: MapMaker opens maps as made, and Concrete Annex, Iron
  Compound, Iron Maw, Runway Nine and Saltmarsh Harbor (28 placements) still name them until Replace all moves them.
- **Pictures:** `node tools/content/kit-container-pictures.mjs <url> <out>` (the lineup's `view`): each Meshy prop
  beside its family from 1 m, both ends and 20 m (`docs/pictures/kit-containers-*.jpg`); in a match on Iron Maw: `kit-containers-map-iron-maw-*.jpg` (site office, open doors, rusty blue).

#### Doors as props (the dormitory's Oak Door)

A door that never opens is a prop, not a door entity: no logic, nothing each tick, so a hall of 140 rooms costs what
140 props cost (docs/map-briefs/st_johns). `content/kitprops/door.json` has three families from one generator
(`kit/academy.mjs` `doorMesh`), because a family has one collision:

| Family | Collision | Where its centre goes |
|---|---|---|
| `kit.door.oak` Oak Door (shut) | its box, 2 × 2.6 × 0.16 m: a closed room | the middle of the wall, in the doorway |
| `kit.door.oak_ajar` (ajar, 25°) | the same slab in the doorway, and its leaf at its angle (asset version 2; owner, 2026-11-19, "2b"): a box with a seventh number, its own turn (`PropDefinition.boxes`), reaching 0.8 m into the room; the turned leaf is left out of the bots' navmesh (`WorldBox.navThrough`), the slab keeps the room closed (`bounds: "within"`) | the same |
| `kit.door.oak_open` (open, 90°) | its leaf (asset version 2; owner, 2026-11-19: open doors are cover): a 7 cm box from the floor to the leaf's top, square into the room on the hinge side; the doorway beside it stays clear. A `passage` (sim/passages.ts) takes bots through, and the leaf is left out of the navmesh's walls (`WorldBox.navThrough`), whose 0.8 m keep-off would otherwise close the room; its footprint is cut out of the navmesh with 0.5 m round it instead (`NAV_THROUGH_MARGIN`, nav/index.ts), so routes go round the leaf, not through it (bots stuck on propped doors, 2026-11-26) | 0.92 m inside the room from the wall's middle: its box is the frame and the leaf, no more, so a set piece can stand one in a wall at its footprint's edge |

The leaf hangs on the +x jamb and swings to +z: turn the prop so +z points into the room. Variants are leaves: `oak`
(boards under three iron strap hinges, a ring handle each side), `glazed` (a half-glazed office door), `diamond` (a
diamond of mouldings on each panel), `dark`. They fit the wall style `door_room` (Room doorway, 2 × 2.6 m, an oak
frame of its own) and a 2 m gap in a partition of blocks (0.12 m: the frame stands 2 cm proud each side).

**Painted doors** (Tileset 11, Urban & Civilian): `kit.door.painted` (shut) and `kit.door.painted_open` are the same
frame, size and collision (the open one: its leaf, and a passage) as the Oak Door's shut and open families, with painted leaves as variants: `red` and
`blue` (a two-panel house door, a brass knob, a letter plate), `white` (half-glazed) and `shop` (a kick plate under
one tall pane, an upright pull bar). Generator settings `leaf: 'framed' | 'shop'` and `handle: 'knob' | 'pull'`.
A door that opens by itself is still the Door entity; a new door style there would be a schema change.

**Slim Oak Doors** (St. Jasper's step 3; owner, 2026-11-15: the room doors were a bit wide): `kit.door.oak_slim`
(shut), `kit.door.oak_slim_ajar` and `kit.door.oak_slim_open`, the same door and leaves 1.5 m wide (sizes 1.5 × 2.6 ×
0.16, × 1.3 and × 1.5 m; the open one's frame 0.67 m behind its centre). They stand in a doorway brought in to 1.5 m
(the dorm pieces' Room doors option, Slim: the piers either side 0.25 m wider). They were 1.2 m until 2026-11-20 (owner:
"the dorm doors should be slightly wider, they now look too slim"). 1.5 m is still narrower than the bots'
navmesh keeps open (it stays 0.8 m off walls, so it closes any gap under about 1.8 m), so the open slim door is a
**passage**: its family says `"passage": { "frame": -0.67 }` (the frame's z in the prop's own frame), and
`sim/passages.ts` gives a straight walking link each way through it, from 1.6 m before the frame to 1.6 m beyond
(`navLinks`). A body (0.4 m round) walks through on it; a shut or ajar door says nothing (no way in). Any kit family
can say `passage` for a doorway of its own narrower than the navmesh.

**Conical Turret Roof** (`kit.roof.cone`, `content/kitprops/roof.json`, generator kind `spire` in `kit/academy.mjs`):
a shingled cone 3.4 m across and 4.6 m to its finial's tip over a short eaves skirt, nine courses; variants `slate`
and `red`; collides as three stacked boxes. It caps the Round Corner Turret (`setpiece.corner_turret_round`) or any
round tower.

**Paired dorm furniture** (St. Jasper's step 4: a map as played holds at most 4,096 entities, and a dorm room was 9
props): `kit.table.desk_hutch_pair` (generator kind `deskpair`: two Desks with Hutches side by side 0.15 m apart, a
Chair pushed in at each, built from the desk's and the chair's own generators and seeds so it looks as the separate
pieces did; it collides as the two desks' four boxes, `bounds: "within"`, the chairs not at all, as the separate
chairs placed not solid; variant `empty` has no chairs) and `kit.cabinet.closet_front_pair` (`closetpair`: the two
Built-in Closet Fronts either side of a doorway, centres 2.94 m apart, no collision). Every dorm piece and the Hall
Centre has a set piece option **Room furniture**: Paired (the default) or Separate pieces (the old parts, kept at their
part indices, so `overrides.hide` on them still works with Separate). A room is then 5 props: door, desk pair, closet
pair, sink, bunk. `setPiecesAcademy.test.ts` checks that Paired collides exactly as Separate in every piece and turn.

**The grounds** (`tools/content/kit/grounds.mjs`; St. Jasper's step 4). Fieldstone is laid by `fieldFace`: rows of
rounded stones of mixed colour, each a pillow (its foot on a dark mortar ground, its face smaller and a few centimetres
proud, the sides sloping between on shared corners so it shades round); lighter levels lay the stones flat, the
farthest only the ground. Flat-shaded triangles cost about 90 bytes each in a GLB, so the 140 kB a file allows is about
1,500 triangles: the stones are kept large. Families: `kit.monument.cairn` (a 5.5 m cairn on a dressed plinth with a
pointed-arched niche on its +z face; collides as the plinth and three steps), `kit.monument.island_bed` (an oval kerbed
bed 6 × 9 m with a fieldstone wall 0.4 m high, mulch and flower clumps; three stepped boxes, a step up),
`kit.monument.marker` (a dark marker stone, a border and a plain star cut in it), `kit.monument.class_stone` (a school class's
stone: ten outlines, each with its year and six made-up names in engraved letters, `tools/content/kit/classstones.mjs` and
`kit/lettering.mjs`), `kit.monument.mulch_bed` (a low bed in a stone edge), `kit.monument.class_bed` (a set: the stone
between two stone benches in the bed), `kit.monument.headstones` (three
weathered headstones in a row, 4.2 m, one prop for three graves: `tools/content/kit/graves.mjs`, five outlines, three
looks, plain cut lines and no words; everybody walks between them. On a slope let it into the lawn by its lower end, or
turn the row along the hill), `kit.monument.obelisk` (3.2 m on two steps, in the same weathered stone), `kit.wall.fieldstone` (4 m) and
`kit.wall.fieldstone_short` (2 m; variants fieldstone and limestone), `kit.wall.pier` and `kit.wall.pier_lamp` (a
gate pier with a blank bronze plaque; the lamp's globe in an iron cage is paint: stand a light by it),
`kit.lamp.post_banner` (a black lamp post with a lantern and a banner of plain colours and a chevron on an arm reaching
+x; collides as the post), `kit.seat.bench_stone`. Nothing in them glows or blinks. Step 4b added
`kit.booth.guard_post` (Guard Post, Military: a stone guard post 3.4 × 3.0 m, 3.45 m tall, for a gate: layered stone
walls by `fieldFace` with the openings left out, a wide front window (+z), a window on −x and a door on +x, dark glass
in white frames, a dressed lintel band, a white fascia and a low hipped slate roof; collides as its box: cover, not a
room; variants lannon and grey), `kit.sport.volleyball_net` (two steel posts 10.6 m apart over all and a 9.5 m net
with its top at 2.43 m; collides as its posts and the net's band, a lattice to sight as the chain-link fence is:
`LATTICE_KIT_KINDS` in `map/geometry.ts`, and fabric, so rounds pass) and `kit.sport.court_sand` (Sand Court: a sand
bed 15 × 24 m and 4 cm deep with the lines of a 9 × 18 m court and a centre line across; no collision, so lay it on
ground made flat with the Terrain tab's Flatten and stand the net across its middle, turned as the court is).

**The classroom** (`tools/content/kit/school.mjs`; St. Jasper's step 5). Family type `board`: `kit.board.chalk` (a
3 × 1.25 m wall chalkboard in a wooden frame with a chalk ledge, chalk and a duster, a few pale strokes and no words;
variants green, black, and a white board), `kit.board.screen` (a pull-down projector screen, its case under the
ceiling and the sheet 0.8 m down); both hang on a wall (back on −z; place them at the height they hang) and collide as
nothing. `kit.board.notice` (an outdoor notice board on two posts under a small shingle roof, blank sheets pinned on both
faces; collides as its box). `kit.table.school_desks`: four single desks in a row, two each side of a 0.7 m aisle, a
chair pushed in at each on +z (one prop where there would be eight); collides as the four desks, the chairs do not;
variant empty without chairs. The wall style Classroom windows (`windows_school`) and the set piece Classroom Bay
(`setpiece.classroom_bay`, option East end) use them; the facade Collegiate fieldstone (`collegiate_fieldstone`)
is St. Jasper's Brennock's. Map format v46 names the style and the facade. Nothing glows or blinks.
Step 5b: `kit.board.pennants` (Pennant String: a 7 m string of triangular pennants sagging a little, both faces drawn, plain colours: school or bright; collides as nothing), hung by the Classroom Bay's Pennants option (off by default); the Classroom Entry Bay (`setpiece.classroom_entry_bay`); the 3-floor Stair End Bay's First-floor door option (a slim oak door over the lobby's, for a bridge).

**The mess hall and the clock tower** (St. Jasper's step 6). `kit.sign.clock_face` (Clock Face, `tools/content/kit/school.mjs` `clockface`; family type `sign`): a 2.6 m tower clock face, a round dial in a moulded ring, twelve hour marks (the quarters longer), the hour and minute hands fixed at ten past ten and a boss; its back on −z, hung with its foot at the height given; collides as nothing; variants cream (black hands, stone ring) and black (gilt marks and hands). No numerals or maker's name; nothing moves, glows or blinks. The tile **Clock Tower** (`gothic.clock_tower`, `map/packTiles2.ts`, in the Gothic Estate pack): a square stone tower, 1 cell and 6 levels (24 m): a door south, a stair of 0.25 m steps switching back round a solid stone core (2.4 m flights east and west, full-width landings north and south) to a belfry gallery 17.5 m up along the south wall, paired openings on all four sides with sills a metre up (a perch), a plain stage under the belfry for clock faces, string courses, a roof at 21.8 m with a crenellated parapet and pinnacles; tile boxes only, painted by the placement's surfaces. The set pieces **Clock Tower** (`setpiece.clock_tower`: the tile in its pack's stone and trim, four Clock Faces centred 15.3 m up, a light on the stair; option Clock faces: cream, black, none) and **Refectory Bay** (`setpiece.refectory_bay`: 8 m of a mess hall 16 m across, 1 × 2 cells with no wall between them, dressed stone walls, a beamed timber ceiling, a stone pier at the bay's west end against each long wall, two Long Tables with Benches either side, a Chandelier with one light, a Banner; option Long walls: Arched windows (default), a round-arched door south, north or both, or a solid wall with a fireplace of blocks (a cold hearth) north or south).

**The mess hall's main entrance** (St. Jasper's step 7a). The wall style **Twin arches** (`arch_twin`,
`content/tiles/edges.json`; map format v49 names it): two round arches side by side in one side of a cell, each 2.8 m
wide, a semicircle springing at 1.8 m to its crown at 3.2 m, on a middle pier 0.6 m wide, the end piers 0.9 m; one
storey, so it goes under any floor (not a tall style). Collision steps over each curve as the Round arch's; nine
voussoirs and a keystone a ring, the two rings meeting over the middle pier, impost blocks on the three piers; no facade
(the arches dress themselves, as the Round arch). Bots have a 1.2 m lane through each arch. The Refectory Bay's Long
walls gained **Main entrance north** and **Main entrance south** (the Twin arches in that wall, an arched window
opposite). The bay's banner hangs on the south wall for every choice but Main entrance south: its `when` lists the
choices it is in for (below, "Options"). Data only: no entities, no new models.

**DeVarne's pieces** (St. Jasper's step 7b; data only, no map format change). Tiles (`content/tiles/core.json`):
**Basement Stairwell** (`core.stairwell_basement`) and **Basement Room** (`core.room_basement`): the Stairwell and the
Room with the ground's surface cut out of their own cell (`bore.cut`, as a tunnel piece's; `sky`, so no portal is
offered), for rooms under a building. Why: under a building the ground as played lies 2 cm under the ground floor's
slab, within reach (`settle.ts` `FLOOR_REACH`, 3 m) of anything with a top in the room below; where a point of the
ground's grid falls on a partition or a wainscot the ground steps down it and lies across the basement (St. Jasper's 2.5 m
grid does, on the Admin Bay's corridor wall), and across a stair's flights in any case (a basement floor is 4 m down).
Cut ground to floors would dig the whole basement out and leave a ditch along the outside walls. Close a basement's
outside walls: a Basement Room's side left open into the ground is reported like a tunnel's (`tunnel.mouth_buried`).
Set pieces: **Stair End Bay (3 floors, roof stair)** (`setpiece.stair_end_bay_roof`, academy: a third Stairwell over the
first, out north at 12 m onto the roof over the lobby's side under a stair head with its own ceiling and roof; four
levels); **Basement Stair Bay** (`setpiece.stair_down_bay`, academy: placed at the ground floor, it claims the level
below; the hall runs through on the ground floor past the Basement Stairwell's landing, a waiting room north, a lobby
below with the basement hall's mouth east; option Over the stair: a roof, or left for the floor above); **Admin Entry
Bay (Reception)** (`setpiece.admin_entry_bay`, campus: the Admin Bay's south half a reception hall under a Round arch,
stone walls, our Crest Roundel in the corridor floor, the Crest Shield opposite the way in, a Trophy Case, an Honours
Board, a Desk and Office Chair; option Offices). The **Admin Bay** gained Outer walls (Twin sash windows, or Solid: no
windows, no facade, Basement Rooms) and East end (Open, Closed: a hall's last bay). Walks in every turn:
`setPiecesAcademy.test.ts` (and "DeVarne Hall's shape", on a 2 m and a 2.5 m ground grid), `setPiecesCampus.test.ts`.

**The corner's pieces** (St. Jasper's step 7c; data only, no map format change, one new prop model). Set pieces
(`content/setpieces/academy.json`): **Entrance Porch (pointed arch)** (`setpiece.entrance_porch`, 1 cell, against a
doorway on its north side: 5 m wide, 3.5 m out, a pointed arch 3.2 m wide between stepped buttresses, a stepped head,
our Crest Shield either side, one light) and **Gate Tower Front (twin stairs)** (`setpiece.gate_tower_front`, 3 × 1
cells against a three-floor hall: a landing 4 m up with a crenellated parapet over a pointed-arch way in, two mirrored
outside stairs of fifteen solid steps along the wall, two eight-sided turrets on corbels from 7 m to 16.6 m, a raised
battlement between them from 11.3 m). Both are blocks in the look's stone and trim on Platforms (so they wear the
hall's own stone, and the ground comes down to their paving). **A pointed arch out of blocks:** each side is four
dressed voussoirs laid along the chords of an arc struck from beyond the middle, rolled blocks (none past 45 degrees:
a voussoir nearer upright is a tall block rolled the other way), 6 cm proud of both faces of the wall, with a keystone
over the point; the wall over the opening is plain blocks stepped behind that ring, each one's foot on the opening's
line at its inner edge. No wall style, so no map format number. **A facade stands out from its cell:** the Collegiate
stone facade's face is 0.64 m outside the cell's side, its plinth 0.74 m and its buttresses up to 1.19 m (and they
collide), 0.13 to 0.77 m in from each bay's ends: a piece built against a hall runs into that (the porch's side walls,
the stairs' solid steps), and a stair beside a hall needs 2.2 m clear of the buttress, not of the cell's side (2.2 m
from the cell's side lost the bots' way up). New options: the **Stair End Bays'** Stair rails (Wood, or Black
metal: the new prop `kit.fence.stair_rail`, Stair Railing, 3.5 × 1 × 0.1 m, slim bars under a flat handrail, the
railing generator's `handrail` setting; on all seven stair pieces), the **Stair End Bay (3 floors)**'s Lobby's side
wall (Sash window, or Doorway: a 2 m oak doorway with a dark Oak Door standing open, the bench gone) and Top-floor
door (None, or At the landing room: a 2 m oak doorway in the top floor's west wall), the **Dorm Entry Bay**'s Way in
(Round arch, or Open: no wall on the entrance hall's outer side, for a door the piece beside it builds) and the
**Admin Entry Bay**'s Way in (Round arch, or Room doorway: a first-floor way in off a landing). Two halls joined at a
corner on an upper floor: the Stair End Bay's First-floor door or Top-floor door on one side, a Dorm Entry Bay turned
to it with Way in: Open on the other. Walks: `setPiecesAcademy.test.ts` ("two halls joined at a corner").

**The campus kit** (`tools/content/kit/campus.mjs`, set pieces `content/setpieces/campus.json`; St. Jasper's steps 7-10,
built ahead of the halls: DeVarne, Lantern Hall, the chapel, the gym and pool). All generated in code, no downloads,
no real school's crest or flag; nothing glows, flickers or moves (the stained glass is plain vertex colour).
Props: `kit.seat.pew` and `kit.seat.pew_rows` (seven pews as one prop, collides as the seven boxes),
`kit.seat.pew_pair` and `kit.seat.pew_pair_long` (two rows 1.8 m apart, 3.6 and 7.2 m long: rows every body size walks
along; the next pair stands 3.6 m behind, a cross way for bots is 2.1 m or more),
`kit.seat.bleacher` (four tiers of 0.28 m, walked up as stairs), `kit.window.stained` (a pointed two-light window
2.2 × 6.1 m) and `kit.window.rose` (a 3.2 m wheel), both drawn on both faces of the 0.5 m wall they are set in (the wall
stays solid: a window to look at, not through; a prop that collides as nothing may stand 5 cm past a set piece's
footprint, `map/setPieceCheck.ts`), `kit.window.rose_arch` (that rose from inside; from outside a wider wheel of twelve
petals in a ring of dressed stones under a tall pointed arch, 8.8 × 9 m: a great chapel's end wall), `kit.table.altar` (altar and reredos), `kit.cabinet.organ`, `kit.cabinet.trophy`,
`kit.sign.crest_floor` / `kit.sign.crest_wall` (the game's own crest: a shield, two gold stars on royal purple over a
gold chevron, an open book on silver; Q12), `kit.sign.honours` (a faceless portrait between two bronze plaques),
`kit.roof.vault_bay` (an 8 m bay of a barrel vault 24 m across on a steel bowstring truss, a sheet roof over its
boards, four pendant lamp shades; variant end closes its gable, the arched ends hold a half-round window whose bars stand in front of its glass on both faces), `kit.sport.court_lines`, `kit.sport.hoop_wall`,
`kit.sport.pool_lanes`. Tiles (`content/tiles/core.json`): `core.stair_spiral` (Spiral Stair: 16 treads in one full
turn round a newel in a round stone shaft against the cell's south wall, doors north on both floors; the kit's new
`spiral` builder in `map/catalog.ts`; no tread over another, which kept the navmesh whole), `core.hall_tall` (Tall
Hall: the Tall Room without its column), `core.porch_round` (a round room with doorways north and south). Set pieces:
Admin Bay, Library Bay, Library Porch, Chapel Nave Bay, Chapel Chancel, Chapel Narthex (both spiral stairs and the
gallery), Gym Bay, Gym Entrance, Pool Hall (its water is a set piece part: `water` parts, shipped pieces only;
MapMaker's Make set piece leaves water out, so maps carry none). Walks in every turn: `setPiecesCampus.test.ts`. No map
format change.
Rooms as one model (`content/kitprops/room.json`, `tools/content/kit/set.mjs`): a family of the generator `set` is other
kit pieces put together, each with its place in the room, so a furnished room is one prop and one draw; its pieces share
one material, and all its variants collide as the first one's boxes. `kit.room.cadet` (a cadets' room) and
`kit.room.office` (an office 8 m wide: a desk with two chairs before it and a long table with six, the chalkboard over
its end; variants duty desk, planning, registry, each with its own wall behind the desk). Every body size walks round
both. Its two groups stand by themselves too: `kit.school.desk_group`, `kit.school.table_group`
(`tools/content/kit/office.mjs`). The Barracks Centre's option Offices and landings uses them.

**The mess hall's kit** (`tools/content/kit/messhall.mjs`, set pieces in `content/setpieces/academy.json`; St. Jasper's
step 7d, built ahead of Wexcombe's mess hall as the owner drew it; `docs/map-briefs/st_johns/MESS_HALL_PLACEMENT.md`
says what goes where). All generated in code, no downloads, no real school's crest, no real flag; nothing glows,
flickers or moves (a bowl, a window's glass and a hearth are plain vertex colour; each bay has one steady light).
No map format change.
Tile (`content/tiles/core.json`): **Sunk Room** (`core.room_sunk`): the Room with no slab at its own level and a slab
half a metre down (`floors: []`, an `extraFloors` box), its walls and doorways where a Room's are. MapMaker's sunken
centre is refused on the ground (a height grid has no room under a floor), so the piece cuts the ground's surface out
of its own cell (`bore.cut`, as the Basement Room) and brings the ground round it down to its doorways' level
(`bore.open` at the level: what a plain Room's slab does by itself; a bored piece's floors pull no ground). It brings
no steps: a doorway arrives half a metre over the floor. Needs nothing built below it.
Props: `kit.roof.timber_bay` (8 m of a flat timber ceiling for a hall 16 m across: beams across the hall at the bay's
middle and ends, joists, boards; variants brown and dark; hung, collides as nothing), `kit.wall.arcade` (8 m: two round arches 3 m across
between coursed piers, half a pier at each end, so it is its own mirror image and a row ends in a respond; collides as
its piers and the stone over each arch stepped along the curve; its foot goes 0.45 m under a floor or on a sunk one),
`kit.table.mess` and `kit.table.mess_small` (a mess table with its chairs as one prop: collides as the table, the
chairs do not), `kit.shop.serving_line` (tray rail, hot wells, sneeze guard), `kit.shop.drink_station`,
`kit.table.lectern`, `kit.monument.bell_stand`, `kit.lamp.chandelier_bowl` (hung on chains, no light of its own),
`kit.board.flags` (a row of four hanging flags: colour fields of our own picked by the seed, three variants),
`kit.wall.fireplace` (a stone fireplace with a gilt frame over it: a faceless portrait or a landscape, both ours; a
cold hearth), `kit.wall.panel_window` (dark panelling with a tall narrow window standing in it, drawn on a solid wall; variant plain),
`kit.door.walk_in` (a walk-in cooler's door, a still prop).
**Doors made of parts** (`tools/content/kit/doors.mjs`, docs/design/2026-12-28-modular-doors.md; pictures docs/verify/2026-12-28-door-leaves):
seven **leaves** without a frame, `kit.door.leaf_{dorm,panel,utility}` (1.88 × 2.54 m), `leaf_{entrance,gym}` (1.44 × 2.94),
`leaf_chapel` (1.5 wide, its top on a round arch from 1.7 m at the hinge to 3.2 in the middle) and `leaf_gothic` (the same under
a pointed arch: from 1 m to 3.2, an arc of 2.36 m, so the doorway's ring of stones still fits under a 3.5 m ceiling), and eight pieces of **hardware**,
`kit.hardware.{straps,straps_chapel,straps_gothic,knob,lever,ring,pull,push_bar}`, in iron, brass and steel. A leaf is centred on x like every
piece (hinge edge at −w/2, latch edge at +w/2), 8 cm thick and alike on both faces, so one model hangs on either post. The
hardware's x = 0 is the leaf's edge: straps reach in from the hinge edge (+x), handles from the latch edge (−x), so any
handle fits any leaf. Its y = 0 is the door's foot. It is never placed by itself, so the palette doesn't offer it
(`content/retiredProps.ts`). The rail from 1.68 to 1.86 m on the dorm and the painted leaf is left plain for a room's number.
`tools/content/test/doorLeaves.test.mjs` holds all this.
Set pieces: the **Refectory Bay** gained seven options, each starting at the bay as it was (so placements made before
keep their look): **Floor** (Level, Sunk 0.5 m: Sunk Rooms with a polished reddish-brown floor, a footing under each long wall whose top is the doorways'
threshold, a step of 0.25 m inside every doorway, furniture half a metre lower: a floor-standing part is listed once a
floor), **Ceiling** (Plain, Timber beams, Timber beams on piers: on the north side a stone pier with a capital under every
beam, blocks; the north window becomes Twin sash windows either side of the middle pier), **Side aisle** (None, Arcade south: 4 m from the south wall), **Furniture**
(Two tables with benches, Rows of mess tables, Rows with a cross aisle, Rows with a podium, None), **Chandelier** (Iron
ring, Two with pale bowls), **Flags** (None, Hung along both sides), **West end** (Open, Steps up, End wall, Fireplace
wall, Drink stations, Fireplace and drink stations). New: **Refectory Serving Bay** (`setpiece.refectory_servery`: the
bay's shell with three serving counters across it; Floor, Ceiling) and **Refectory Kitchen**
(`setpiece.refectory_kitchen`: cross walls of blocks with a doorway to the line, ranges, fridges, a prep counter,
shelving, the walk-in door; Floor, East end Wall or Back door). A set piece part may reach up to 1 m under the piece's
lowest floor (`map/setPieceCheck.ts`). Walks in every turn, mirrored and not, on a 2 m and a 2.5 m ground grid:
`setPiecesAcademy.test.ts`, "a mess hall's kit".

**The library kit** (`tools/content/kit/library.mjs`; St. Jasper's step 8b, Lantern Hall to the owner's direction and
photos: two storeys, a faceted end under a spire, an arch in its wall, alcoves below and rows of bookcases above under
an open timber roof). All generated in code, no downloads, no real school's or college's mark; nothing glows, flickers
or moves (a lantern's panes and a window's lights are plain vertex colour). Props: `kit.roof.spire_faceted` (a steep
eight-sided shingle pyramid 17.4 m across its flared eave and 15 m high with a small copper cap, drawn inside too;
variant `hall` is cut away on −z where a Ridge Roof Bay runs in under it, so the two roofs are one room inside),
`kit.roof.ridge_bay` (an 8 m bay of a ridge roof over a hall 16 m across: shingle slopes with a flared eave, pale
panels, rafters, purlins and two arch-braced trusses on stone corbels underneath; its eaves 1.8 m over its foot;
variant `end` closes the gable on −z), `kit.roof.gable_swept` (a steep 6 m roof with swept eaves over a wing 5 m
across, a half-timbered gable on +z, its −z end open against a taller wall), `kit.bookcase.press` (a double-sided case
3 m long and high standing out from a wall, a sloped reading ledge and a bench with a high panelled end beside it:
collides as the case and the bench), `kit.bookcase.double` (a freestanding double-sided case 3.2 × 2.2 × 0.8 m),
`kit.window.leaded` and `kit.window.leaded_band` (a square window of dark leaded panes in a thick pale stone surround,
1.5 m, and a wide cream-framed one, 3 × 1.3 m, drawn on both faces of the 0.5 m wall they are set in: windows to look
at, not through, as the stained glass), `kit.wall.arch_parabola` (a pale smooth stone arch of a low parabola's shape,
5.6 × 3.7 m, its opening 4.5 m wide at the ground; collides as nothing: the wall it stands in is stepped inside its
band), `kit.wall.banner` (a cloth banner in folds on a pole, 1.55 × 2.5 m, its back at the wall: purple and white, deep red or undyed linen; no crest, no
letters; the size and origin of the old dungeon banner; collides as nothing), `kit.lamp.lantern_hanging`, `kit.library.globe`, `kit.library.rug`, `kit.library.runner`, `kit.monument.bird`
(a bronze bird on a stone pedestal). Tiles (`content/tiles/core.json`): `core.hall_end_faceted` and
`core.hall_end_faceted_stair` (half an octagon 16 m across, two storeys, the hall on its south side; the ground
storey's walls are `wall` and the upper storey's `solid`, so a set piece gives the two storeys two materials; the
stair one has the Spiral Stair's drum, treads and landing in its middle, turned to face the hall, and the upper
floor cut round it; no roof of its own). Set pieces (`content/setpieces/campus.json`): **Library Bay (two storeys)**
(option Arch porch, south or north: the Parabolic Stone Arch in that wall of the ground storey, the wall stepped in
blocks behind its band, our crest on its crown, and a panelled porch recessed 3 m into the hall behind it with a 2 m
door on in), **Library End Bay (two storeys, spiral stair)**, **Library Faceted End (spire, spiral stair)** (the
octagon's whole square: the hall's last bay, with the same Arch porch option west or east, and the faceted end),
**Small Stucco Wing (steps)** (blocks, no tile: 5 × 6 m on a concrete base, three steps and a black handrail up to a
red door under its half-timbered gable). The upper storeys are hung with Clay Roof Tiles as shingles (a tile's wall is
one material on both faces, so the upper rooms are lined with plaster: "The campus pieces' shells" below). A roof prop's
eaves may overhang a set piece's footprint: a prop that collides as nothing and stands a storey or more over the piece's
lowest floor may reach 0.75 m past it (`map/setPieceCheck.ts`, `EAVE`). The roofs collide as nothing (nobody reaches
them; a grenade thrown high leaves through them). Walked: `setPiecesCampus.test.ts` (every piece, every turn, each Arch
porch) and `setPiecesAcademy.test.ts`, "Lantern Hall's shape" (on a 2 m and a 2.5 m ground grid). No map format change.

**The library kit, rounded (the Lantern Hall pass, owner 2026-11-23; PLAN 4q).** Tiles (`content/tiles/core.json`,
made by a script from their dimensions): **Hall Bay (two storeys)** and **Hall Bay (two storeys, east side open
below)** (a bay 16 m across: side walls with real openings, a square one below at sill 1.23 m and two wide ones above at
sill 5.97 m), **Rounded Hall End**, **Rounded Hall End (doorway)** (2 m in the end's middle) and **Rounded Hall End
(spiral stair)** (the end's corners quarter circles of 4 m; the stair turned so its doors face the hall's middle, its
drum against the corner). The openings are bare: a set piece puts a breakable glass block (6 cm, the opening's size)
and the window's frame in each. Props: `kit.window.leaded` and `kit.window.leaded_band` variant `open` (the frame and
mullions alone, lined through the wall's depth), `kit.roof.spire_round` (the Faceted Spire over a square plan with
corners rounded 4.7 m at the eave: each corner a cone between two flat faces; variant `hall` cut under a ridge roof)
and `kit.roof.hip_round` (the −z half of such a pyramid with a Ridge Roof Bay's span, rise and flare: a hall's hipped
end that meets the bay in one line; generator `roundroof`), `kit.bookcase.press_tall` (3.15 m) and
`kit.bookcase.double_tall` (3.2 m), six rows of books a face. Ridge roofs (`ridgeroof`) close a gable's verge with a
barge board 0.45 m deep (the slopes were a skin with open ends; a slit showed along every gable). Light seams (St. Jasper's 12, 2026-11-24): a ridge roof's eave hollow is closed from below from the wall plate out to the
soffit, so a wall thinner than 0.5 m under it shows no sky along its top; an `open` leaded window's four bars are boxes
through the wall's depth (the lining had stood 2 cm inside the wall's cut, a channel open to the sky at its outer end).
Dorm furniture: `kit.bed.bunk_chest` (Bunk Bed with Footlocker: the bunk with a black trunk with grey edging and three
latches 4 cm off its foot, colliding as the bunk's boxes and the trunk's), `kit.cabinet.sink_mirror` (Sink with Mirror
Cabinet, generator `sinkmirror`: a vanity on the Sink Unit's footprint, a basin and tap, a small mirror cabinet on the
wall over it; collides as the vanity) and `kit.table.desk_hutch_pair` 2.8 m long with the desks flush; every dorm
piece's rooms put the desk run in the window corner and the bunk's trunk against the window wall. Set pieces: the
Library Faceted End and Library End Bay take **Plan** (Faceted or Square as built / Rounded corners: the tiles above,
glass windows, taller and more bookcases; the Faceted End without its stair), the Faceted End **Annex door** (the
doorway end) and **Window bench** (a seat 1.2 m deep, 1 m up three steps of 0.25 m on 0.5 m treads, along a side's
upper wall under its windows); **Gable Annex (into the building behind)**: the Small Stucco Wing centred on two cells,
its back open in a doorway, two steps down inside. Academy: the **Dorm Bay End**'s **Room** option (Dorm room /
Washroom: two toilet stalls, two showers, two sinks with mirrors / Closed: walled and filled). Walked: `setPiecesCampus.test.ts` (each new option, every turn; every pane fills a clear
opening) and `setPiecesAcademy.test.ts` ("Lantern Hall with rounded corners and its annex", "the Dorm Bay End's Room
option"); the verge and the hip's join in `tools/content/test/kitprops.test.mjs`. No map format change.

**The campus pieces' shells (St. Jasper's requests 2 to 7, 2026-12-22).** What each academy and campus piece owes whoever
looks at it, with any choice: a roof over every stair, no corner column over air, no indoor brick or plaster out of
doors, no roof shingles indoors, a floor from wall to wall (`setPiecesShells.test.ts`). New choices, each as before by
default: **Stair End Bay (3 floors)** End front (`front`: solid / windows / paired / over_door; the one with the roof
stair: windows / solid / paired), **Basement Stair Bay** End (`end`: open / stone, a stone wall with a round-arched
doorway 2.4 m clear), **Gable Annex** West wall (`west`: plain / arch / window). What it took, for the next piece:
- **A wall that is another material inside** is lined with 6 cm plaster boards set into it, 3.5 mm proud of its face and
  cut to the wall's own openings. Boards that meet in one plane overlap by 1 cm: where two only touch, a 1 mm strip of
  the wall behind stays drawn and shows as a dark dash from about 10 m. A board's end stays 10 cm or more behind the
  outside of a wall turned another way, or it shows through that wall from far off. The same indoors: a wall seen along
  its length from 10 m is drawn some 20 cm further back than it is (`LEVEL_DEPTH_BIAS`), so whatever faces the viewer
  close behind its lining shows as a line from floor to roof. In a round corner the boards therefore stand 4.5 cm or
  more before the joints of the wall's own pieces, and each runs on until its end is 4.5 cm behind the next one's face.
- **A roof over a round stair** lies 10 cm above the end of the stair's wall. Level with it, the wall's last centimetres
  show through the roof as a thin light ring, seen from above (`LEVEL_DEPTH_BIAS` again).
- **A facade's corner column** stands only where the storey below has walls on both sides too; an Open side has none.
  The Archway has: 6.5 m wide and 3.4 m high between two piers of 0.75 m, with a block wall in the part to close.
- **A wall is one block a storey** with its doorways cut in it (`doorways`), not a block for each pier and head.

#### Far looks baked from the real model

(Owner, 2026-11-17, "recs".) The generators' own lighter levels were simplifications made by hand, and the last one
was usually a flat block of two colours (`geom.mjs` `standIn`): a shop shelf of goods turned into a grey box, a chair
into a cube. For the families of the types `content/kitprops.json` lists in `farLooks` (every kit type since
2026-11-17, "1a"), every lighter level is now chosen from candidates
made from that variant's own level 0 (`tools/content/kit/farLook.mjs`):

- **Recoloured**: the generator's own level (its outline), its faces divided where level 0's picture varies across
  them, each part taking the colour level 0 shows there (rays from just in front of the face onto level 0): a tier of
  goods as one block keeps its goods' colours.
- **Cells**: level 0 sampled into a coarse grid (4-10 cells along its longest side, once or twice as many rows), solid
  where its surface covers a cell or closes it in, the outward faces coloured by rays from outside onto level 0,
  reduced to a palette of 4-10 colours and merged into rectangles. Gaps of a cell or more (under a table, between a
  chair's legs) stay open. A bake that breaks the model into more pieces than it has is not used.
- **Picture box**: the same with every cell solid: the bounds, each face a grid of the model's colours.
- **Own**: the generator's level as it was.

Each candidate is drawn in five views (four sides and one from above, software rasterised, `raster.mjs`) at about its
size on screen where it starts (64 px across for level 1, from 20 m; 32 px for level 2, from 45 m) and compared with
level 0 drawn the same way; the closest within the level's cap wins (`farCap`: level 1 up to 60 % of level 0's
triangles, later levels a quarter of it, 48-120, always fewer than the level before and never under the generator's
own; an alias's level 1 stays within the retired prop's triangles). The choice is kept in `content/kitprops.lock.json`
(`far`, with a key of the inputs), so a build only makes the chosen one again; a change to a model, a generator or the
bake (`FAR_VERSION`) searches again (about 3 minutes for the 186 variants). The kind budgets
(`budgets.triangles`) were raised to the baked levels. Tested in `tools/content/test/farLook.test.mjs`.

As built (2026-11-17), shop shelves and furniture first (186 variants): level 1 recoloured in 84, unchanged in 102;
level 2 cells in 67, a picture box in 14, recoloured in 83, unchanged in 22. Then every other kit type (`wip/farlooks-kit2`,
612 variants in all): level 1 recoloured in 211, unchanged in 401; level 2 cells in 122, a picture box in 29, recoloured
in 319, unchanged in 142. Thin lattices (chain-link, iron railings) mostly keep the generator's levels: a coarse bake
fills their gaps, and the picture says so.

**The byte budget.** A variant whose file would pass `budgets.maxBytes` with its baked levels is baked again with every
lighter level held to the generator's own triangles (`tight` in its plan: recoloured at most), and if it is still over,
keeps the generator's levels (`key: "own"`): ten files went tight (whole and hall domes, a shipping container), and
the five 12-panel hall domes keep the generator's levels.

**Making it again.** A plan keeps what the search found down to the recolouring's steps (`tries`) and the palette's
size (`k`), so a build makes each level once: the whole kit builds in about 13 s, the kit test builds it twice.

The catalogue packs have no flat blocks: 35 of 1,378 props (hero pieces) have a lighter level, and it is their own
model simplified (`prepare-props.mjs` `HERO_LOD`); the rest are drawn whole. The environment's trees end on a picture
card already rendered from the tree.

#### The railway (28 December 2026, in place of the old pack's)

`content/kitprops/train.json`: `tools/content/kit/train.mjs` draws the locomotive and the flat wagon, `wagons.mjs` the passenger
car, the hopper, ore and timber wagons, two widths of track and bare rails, `stock.mjs` the container and tank wagon, the tub, log
wagon and trolley of the narrow track, the diesel shunter, the metro car and the tram. Every piece looks towards −z with its wheels on
y = 0 and has the old piece's size, so *Replace all* swaps them in place. `underframe`, `trucks`, `couplers` and `brakeWheel`
(`train.mjs`) are shared: a new wagon is a body on them. A wheel with few sides needs a corner at the bottom at every level,
or the whole level sinks when it is set on y = 0. `slab` (`stock.mjs`) lays panes, doors and stripes on an upright wall from one
corner to another. Pictures and numbers: docs/verify/2026-12-28-steam-train/. MapMaker's
**Steam Train** card (`mover:train`, `packages/shared/src/editor/operations.ts`) hides steel blocks in the drawn train, because
a mover's props never collide; change a piece's shape and those blocks want another look.

**Layers stand further apart from far away.** The depth buffer tells two faces apart only when they are d² × 6e-7 m apart (5 mm at 95 m,
22 mm at 190 m; docs/LOOK.md, "Depth buffer"). A pane 6 mm in front of its frame is right up close and goes black and light again from there.
The build therefore moves the layers of every piece's middle and far level out, each off the one under it, by what the level's whole range needs
(`layersApart` in `kit/coplanar.mjs`, on the finished level; the game's own range, by size: a large piece's middle level is drawn to 173 m), and keeps
the piece inside its size. A generator need not do anything; `kitprops.test.mjs` measures every look. What is too thin for it, and what is left:
docs/coordination/2026-12-28-layers-apart.md.

#### Streets and yards (28 December 2026, in place of the old pack's)

`content/kitprops/street.json` and `depot.json`: `tools/content/kit/roads.mjs` draws the street lights, the traffic lights, the
street name sign, the overhead sign gantry and the power line; `depot.mjs` the square guard frames, the floodlight mast, the yard lamp, the
pallet, the fuel and the storage tank, the steel water tower and the lorry (one `armytruck`, with a cover or a flat bed). Each has the old piece's
size, so *Replace all* swaps them in place. Shared parts: `stack` turns a pole's rows round an upright axis, `shell` thickens a sheet, `plate`
is a sign with a border and marks that read as lettering from a distance without being any, `prism` pushes an outline along an axis.
**Lamps that shine:** `lit` gives a lamp's glass the share of the glow each corner has, and the family names the colour (`panes`); it
shines at night and dusk, steadily, and lights nothing round it (`packages/client/src/content/lampPanes.ts`). **A tank's hoops are rings
of their own round a wall that runs on behind them:** hoops as steps in the wall's outline let the sun through at each step.
**The elevated line** (`skytrain.json`, `skytrain.mjs`): a train that rides astride its beam, so its skirts hang to y = 0 and its floor lies
0.62 m up: on a beam (1.04 m high) it stands 42 cm above the beam's foot. Cars couple 5 m apart, beams run into each other every 8 m and lie
on the pylon's upper ring, 7.06 m up. The body is `loft`, rings from back to front, and its collision boxes are cut from the same rings, a new
set for every 20 cm of the raked nose. Numbers and
pictures: docs/verify/2026-12-28-streets-and-yards/.

#### The far planet

`content/kitprops/planet.json`, drawn by `tools/content/kit/planet.mjs`: `kit.planet.far`, scenery for a map in space (Void Decks, 30 December 2026).
Stand it well past the boundary, its +Z side to the map, about 370 m off at scale 4; it collides with nothing. It is only the part of a ball that is
seen from there (`from`: how many of its own radii off), because from so near a ball hides its own edge: the first version was a whole half, and its
bright rim and thin air stood behind its curve, unseen. Its light is part of its colours (`light`: lit from the upper right, dark at the lower left), so
no map's sun turns it; the spokes crowd on the lit half, where the clouds are. It needs no word about shadows: they end 120 m from the eye, and at
370 m it is drawn into none, not even on the sun's side of the map (measured on High, both places). `tools/content/test/planet.test.mjs`.

#### The manor

`content/kitprops/manor.json`, drawn by `tools/content/kit/manor.mjs` (30 December 2026): a pointed window one sees through, a balustrade in lengths of 4, 2 and 1 m (each ends in half a post, so any two share one) with a whole post for an end, a corner or a junction (its middle goes on the length's end), a wall bookcase as high as a storey (flat back at -Z, one binding in three is pale so that dark clothes stand out), a ladder to lean on it, a great chandelier, a longcase clock and a pair of curtains tied back. `grainUp` turns the wood's grain on upright parts. The two lit windows (`litwindow`) stand on a closed wall: their glass is `panes`, each corner carrying its own share of the light, so the glow is brightest in the middle and the whole window is one draw.

#### The rainforest

`content/kitprops/rainforest.json`, drawn by `tools/content/kit/rainforest.mjs` (30 December 2026): the Buttressed Root (set a tree in its middle: a jungle tree at 1.45 to 1.6 fills it) and the Temple Panel (a variant's `look.motif` picks the serpent or the sun; its flat back is at -Z, its origin at the foot like every piece's). The River Canoe, empty or with its load of cloth, points its bow to +Z and collides as floor, ends and sides, so a body can jump into it. A canoe on deep water needs something under its middle, at most 20 cm below it (a sunk timber does), or it settles to the bed when the map opens.

#### The station (28 December 2026, in place of the old packs')

`content/kitprops/station.json`, drawn by `tools/content/kit/station.mjs`: consoles, a computer bank, a wall display, two tables that show things, a power
unit, a chair, and what a hold keeps (chest, crate, canisters, barrel, ore skip), in the old pieces' sizes. A machine is put together on `face(origin,
along, up)`, a flat of its own on which `strip`, `pad`, `vents`, `keys` and `display` lie by their place on it, so a leaning screen is drawn as a straight one.
Round pieces are `rise`: rings from the foot up, each skin run 2.5 cm past every inward fold, so no sun comes through where two meet. Their
collision boxes come from the same rings (`round`). Screens are `panes` as lamps are. A one-sided piece stands as the old one stood: `swapped`
turns the left and the right about. Numbers and pictures: docs/verify/2026-12-28-station/.

#### Works and motors (31 December 2026, to follow ten bought models)

`content/kitprops/works.json` (`tools/content/kit/workyard.mjs`): the air cargo case, switch cabinet, smith's bench, jerrycan and village well.
`motor.json` (`kit/motorpool.mjs`): the armoured truck, landing craft, crawler crane, haul truck and raiders' buggy. Each has the size and the
collision boxes of the bought model it is to follow (docs/PROP_QUALITY.md); no old id points at one until the owner has seen the pictures
(docs/verify/2026-12-31-ten-props/). Helpers worth reusing: `block` (a box with cut edges, plain when the cut is 0) and `wedge` (one convex outline
pushed along an axis) in `workyard.mjs`; `roller` (a wheel with lugs and openings in its dish, any axle), `dusty` (a machine's paints with dust
from the ground up, `look.dust`), `strap` (a plate that follows a line),
`pane` (glass in its rim) and `moved` (draw, then bend or turn what was drawn) in `motorpool.mjs`. The wheels are drawn after the Rugged Off-Road
Tire the game's buggies ride on: that model has a picture of its own, which a kit piece can't carry, and without it reads only from about 1,400
triangles a wheel.

#### Crates and barriers (in place of the Meshy set, 2026-12-13)

Owner, 2026-12-13: "start crates and barriers next" (docs/PROP_QUALITY.md's "in-house rebuild" crates and barriers).
`tools/content/kit/cargo.mjs` builds them (kinds `plankcrate`, `cratestack`, `armycrate`, `ammocrates`, `castbarrier`,
`waterbarrier`); the weathering is shared in `tools/content/kit/wear.mjs`. Families in `content/kitprops/crate.json` and
`content/kitprops/barrier.json`:

- **Plank crates:** a frame of end battens round each face, boards with seams between them, an X or K brace, corner
  plates, nail heads, cleats and skids on the low one, stencilled words (a 5 × 7 stencil font in wear.mjs, some strokes
  worn away). The army crate and the WW2 ammo boxes: posts and rims round recessed plank panels, latches, hinges, steel
  or rope handles, corner caps, a painted finish (the painted-wood detail map) worn to the wood on edges and corners.
- **Barriers:** the jersey and the hazard block are one moulded profile extruded along the barrier, chamfered at the
  ends, drain slots and lifting loops, the hazard stripes cut into the faces as diagonal bands (no picture); the plastic
  water barrier is one moulded profile with lugs, fill caps, forklift slots and its bands, slightly glossy.
- **Weathering (the lead's review: no blocky strips):** dirt, stains, scuffs, chips and rust are small irregular patches
  (2.5–15 cm across) laid on the face as decals 0.5, 1.0, 1.6 or 2.1 mm off it: a star-shaped outline with noise in
  its radius, its outer ring the colour under it (a soft edge), a rim tone and a core tone. More near edges and
  corners; patches never overlap on one layer, so nothing z-fights (the coplanar check passes for every variant).
  Edge wear is thin broken lines along corners (chipped paint, bare wood), clear of the corner plates and caps.
- **Every level inside the size:** the faces stand 1.3 mm in from the bounds, so the decals stay inside.
- **Families (aliases, variant 0 each, the Meshy prop's exact `size` and collision class):**

| Meshy prop | Kit family#variant | Size (m) | Bytes before → after | Collision as played |
|---|---|---|---|---|
| `prop.cargo_wooden_crate` | `kit.crate.cargo#0` brown | 1.202 × 1 × 1.202 | 216,860 → 98,668 | its box, as before |
| `prop.cargo_wooden_crate_cube` | `kit.crate.cargo_cube#0` brown | 1.213 × 1.2 × 1.213 | 212,816 → 113,032 | its box |
| `prop.cargo_wooden_crate_low` | `kit.crate.cargo_low#0` tan | 2.549 × 0.6 × 1.202 | 219,692 → 124,044 | its box |
| `prop.cargo_crate_stack` | `kit.crate.cargo_stack#0` brown | 2.093 × 1.6 × 0.873 | 247,800 → 124,728 | four boxes, one a crate (were six) |
| `prop.cargo_army_crate` | `kit.crate.army#0` olive | 1.38 × 1 × 1.247 | 193,788 → 116,208 | its box |
| `prop.ww2_ammo_crate` | `kit.crate.ammo_ww2#0` olive | 1.035 × 0.9 × 0.625 | 242,236 → 126,128 | its two boxes, as before |
| `prop.jersey_barrier_hazard` | `kit.barrier.jersey_hazard#0` hazard | 1.939 × 0.9 × 0.808 | 141,200 → 116,252 | five boxes stepping up the profile (were five others) |
| `prop.hazard_block_barrier` | `kit.barrier.hazard_block#0` yellow_black | 1.324 × 1 × 0.699 | 148,796 → 119,028 | three of its four boxes (the small loose one dropped) |
| `prop.plastic_road_barrier` | `kit.barrier.water#0` orange | 2.551 × 1 × 0.454 | 165,624 → 112,188 | its box |

  More paints in MapMaker: crates pine, weathered, olive, export red; army dark green, desert, grey; ammo brown, field
  grey; jersey red/white, plain, worn; hazard block red/white, plain, worn; water barrier white, red, yellow. Breakable
  ones keep their health and debris (wooden crates 60, ammo boxes 40); the army crate stays unbreakable.
- **Budgets:** triangles per kind in `content/kitprops.json` (`plankcrate` 3400 / 120 / 40 … `waterbarrier` 1800 / 400 /
  100); every file under `budgets.maxBytes` (140 KB). The nine Meshy props: 1.79 MB → 1.05 MB.
- **Files kept:** the Meshy files stay in the build (maps open as made); placed maps still name the Meshy ids and play
  them as the kit variants until Replace all moves them.
- **Pictures:** `node tools/content/kit-crate-pictures.mjs <url> <out> [before|after|both]` (the lineup's `view`): each
  Meshy prop beside its family from 1 m, both ends and 20 m (`docs/pictures/kit-crates-*.jpg`); in a match:
  `kit-crates-map-runway-nine-jersey.jpg`, `kit-crates-map-runway-nine-water-barriers.jpg`,
  `kit-crates-map-shingle-point-crates.jpg`.

#### The dome kit

Desert City domes built from parts, from the owner's reference sheet (2026-11-12): `tools/content/kit/dome.mjs`,
`content/kitprops/dome.json`, 31 families `kit.dome.*` in the Desert City palette category and Style Pack. Our own
geometry; nothing glows or blinks (every look is paint).

- **One axis, one drum.** Every part's origin is the dome's centre axis at the foot of the drum, and a part is drawn
  where it stands on that drum: the drum's wall is 7.2 m across (7.6 m with its trims: one 8 m cell), 0.4 m thick and
  2.6 m high; the panels spring 2.6 m up; the cap sits on the crown, 6.1 m up. So parts dropped on one point make
  the dome with nothing to measure, each turned by its own step. That is what `bounds: "within"` is for: such a
  part's `size` is the box round the whole build up to its own top, not the part.
- **Parts** (one drum diameter):
  the cap (`cap`); a panel of a dome of 4, 6, 8 or 12 segments (`panel_<n>`), with a pointed window open to shots
  (`panel_<n>_window`) or broken off 1.9 m up (`panel_<n>_broken`), half a rib along each edge; a quarter of the
  drum, two bays each: arched doorways 1.4 m wide and 2.1 m high (`drum_arch`), arched windows 0.7 m wide with the
  sill 0.85 m up (`drum_window`), or blind arches (`drum_solid`); the ring trims: the cornice under the dome's foot
  (`trim_top`), the impost band at the arches' springing, on the piers only (`trim_middle`), the plinth
  (`trim_bottom`).
- **Arch transitions** (`arch_4way`, `arch_3way`, `arch_2way`): one cell square (8 m) and one level high (4 m), a
  pier in each corner, an arch 5.4 m wide and 3.3 m high in four sides, three (a wall with a blind arch at −z) or
  two opposite ones (+z and −z: a passage). The top is flat and solid, level with the next floor, with the drum's
  round seat marked in it: what is dropped on its middle lands on it.
- **Whole domes** for quick placing, the same dome in one piece: `whole_8` and `whole_12` (one cell; eight
  doorways, or six under the twelve ribs), `hall_8` and `hall_12` (15.2 m across and 12.2 m high, for a hall of 2 × 2
  cells: doorways 2 m wide; the twelve-segment one has a blind arch between each two doorways), and the ruins
  `ruin_8`, `ruin_12` and `hall_ruin_12` (panels broken off or gone, no cap). Ruins are families of their own
  because their collision differs (a family has one collision).
- **Closed domes** for roofs, `closed_8` and `closed_12`: the one-cell whole dome (same size, origin and six looks) on a
  solid drum whose eight arches are blind, with no inside; collision is 28 boxes that are solid all through (the drum
  five crossed boxes within 0.12 m outside and 0.21 m inside the wall's face, the dome stepped in six such layers of
  four or three with their corners on the shell, the cap's foot): nothing to walk or shoot into, as the old `dc_dome` props were. 1260 / 1290 triangles (364 / 56 further off).
- **Looks** (variants): stone, sandstone, plaster, copper (verdigris with bare patches), blue tile, green tile; on the
  masonry parts the last three change the frieze under the cornice, the trims and the cap. The ruins have four
  (stone, sandstone, plaster, blue tile).
- **Collision:** boxes written by the generator: small boxes round the drum's curve and in bands up the shell, the
  middle hollow (a player stands inside under the dome), doorways, windows and breaks open; a doorway's sides are
  drawn back so no box stands more than 3 cm into it (1 m clear). The trims do not collide (mouldings 0.2 m proud of
  the wall). A quarter drum has 12–22 boxes, a panel 2–20, a whole dome 95–133, a transition 17–29.
  Surface: stone for every part and look (a family has one surface, so the copper look plays as stone too).
- **Budgets:** `dome` 1700 / 620 / 60 triangles, `domearch` 540 / 260 / 20, `domepanel` 320 / 130 / 10, `dometrim`
  260 / 80 / 50, `domecap` 200 / 70 / 20, `domedrum` 190 / 80 / 10; the bytes budget is what holds a whole dome to
  about 1500 triangles. Level 1 (from 45 m; 70 m for the hall) keeps every opening open; level 2 (from 160 m;
  220 m) is a closed stand-in.

**How to assemble a dome in MapMaker** (props turn in 15° steps with R, 5° with Shift+R; the inspector's Facing takes
a number):

1. Optional: place an arch transition on a cell's middle (snap to the grid). Its top is one level up.
2. Drop a drum quarter on the same middle (on the transition's top, a roof or the floor) and three more on the same
   point, turned 90°, 180° and 270° (six presses of R each quarter turn). Mix arches, windows and solid quarters.
3. Drop the trims you want on the same point (no turning).
4. Drop the panels on the same point: a dome of *n* segments takes *n* panels of that count, each turned 360° / *n* on
   from the last (4: 90°, 6: 60°, 8: 45°, 12: 30°). Leave one out, or use a broken one, for a ruin.
5. Drop the cap on the same point.

Every part lands at the same height because the drum is hollow: a drop on its middle falls to what the drum stands
on. To set panels and a cap straight on a wall of your own with no kit drum, lower them by 2.6 m (Height in the
inspector). The kit drum has eight bays, so the ribs of a 6- or 12-segment dome do not all stand over piers.

### Tiles and edge styles

The core building kit is data (docs/CONTENT_SCALABILITY.md step 7, scope "core kit"): what a tile occupies, where its
doorways can open, its default walls and the parts it is built from are in `content/tiles/core.json`; how each side
of a cell can be built (an edge style: what collides, the trim, the openings) is in `content/tiles/edges.json`. The
builders are code: the parts (`map/catalog.ts`: `kitPart`, `resolveKitTile`), the room options (layouts, floor
inserts, ceilings, corners), the facades and the auto/open rule (`map/geometry.ts`), `TILE_DIMENSIONS` (8 m cells,
4 m levels, 0.5 m walls, 3 m doorways). The Style Pack tiles drawn in code (`paint(box, …)` in `map/packTiles*.ts`)
stay there and follow the kit in the catalog.

| File | Holds |
|---|---|
| `content/tiles/core.json` `tiles` | every kit tile in palette order: `id`, `displayName`, `category` (palette group: `TILE_CATEGORIES`), `blurb`, `cells` or `footprint` ([w, d] or [w, d, levels]), `floors` (levels with a slab), `ports` (`{side, level, cell}`, or `{allSides: level}`, or `{perimeter: [w, d], levels}`), `open`, `edgeDefault`, `edgeDefaults` (`"dx,dy,dz:S"`: style), `configurable` (room options), `model` (`file`, `lift`), `solids` and `extraFloors` (parts), `notes` |
| `content/tiles/tunnels.json` | the tunnel kit (Tileset 04; docs/map-briefs/tunnels/PLAN_2026-11-13.md): `profiles` (a bore's half width, clear height and cap), `families` (a family's `materials`, `lining` and `trim`) and `shapes` (`arms`: the sides the passage runs to; a portal's `mouth`, `headwall` and `wings`). `tools/content/kit/tunnel.mjs` makes a tile `core.tunnel_<family>_<shape>` for each pair, in the `Tunnels` group, and tiles.mjs checks and writes them after core.json's. One shell a shape (what collides, the ports, the `bore`); a family only changes materials and drawn trim. A new family is a new entry under `families` |
| `content/tiles/edges.json` `edges` | every edge style in MapMaker's order: `id`, `label`; `auto` and `open` are `rule`s in code; the rest give `segments` (collide: `u` along the side, `y` up, `t` thick, or a `repeat`), `trim` (`base`, `cornice`, `frame`, `window`, `arch` (a segmental arch's voussoirs, keystone and soffit: `u`, `y` springing and crown, `count`, `band`, `key`, and optionally `depth`, `keyDepth` (how much prouder the keystone stands) and, beside `arch`, a `surface` of its own), a box with `depth`, or a box set in the wall itself with `v` ([from, to] in from the cell's boundary: a sash's bars by the glass, which sits at 0.25); `outside`: on the wall's outer face too where nothing is built beyond the side; `surface` on a frame or a box: a library material of its own (`material`, `tint`) instead of the tile's trim surface: an oak door frame, painted sash bars), `trimFrom`, `openings` ([u0, u1, y0, y1]: framed under a facade, glazed when `glass`), `corner`, `facade`, `street`, `openDefault`, `dressing` (`door` / `window` with `span`, or `see-through`), `notes` |

A part names one builder and its numbers (local metres: x east, y up, z north from the first cell's centre and
floor): `box` [x0, y0, z0, x1, y1, z1] (with `yaw`), `flight` (steps of 0.25 m: `axis`, `dir`, `from`,
`across`, `steps`, `base`, `run`, `floor`), `descending` (steps down off a raised block), `rail` (1 m railing),
`columns` (square columns at points), `partition` (a thin interior wall with gaps), `lamp`, `arc`, `arcTrim`,
`arcade` (curves; `turns` in quarter turns), `roundRoom`, `discStrips` (a half-round floor), `vault` (a segmental
barrel vault in tilted strips: `axis`, `span`, `along`, `spring`, `crown`), `block` (a model's collision, centred on the
footprint). `kind` says what paints it: `solid` (default; the theme's solids slot), `wall`,
`floor`, `trim` (drawn, never collides) or `prop` (collides, invisible: a model is drawn); `surface` gives every box
a part builds (a box, a flight's steps) a library material of its own. `"paint": "solids"` on a plain `trim` box
draws it in the tile's paint for solids instead of its trim's: a skin in one side of an inner wall gives that side a
paint of its own, and the wall behind keeps its material for shots and bodies (Two Small Rooms' side to the hall: one
click in MapMaker paints a hall and leaves the rooms behind it white). Such a skin lies level with the wall, 0.05 mm
before it, so that no edge shows where a plain wall goes on, and its end reaches 2 cm into a slab: a box wholly inside
another isn't drawn. Edge values are metres or `half`, `-half`, `half-0.75`, `-half+0.75`, `height`,
`height*2`, `height-0.15`, `height*2-0.2`, `min(3.5,height)`.

#### How to add a tile or an edge style

1. **A tile:** add it to `content/tiles/core.json` where it belongs in the palette (the order is only the palette's).
   `id` is `core.<name>` (or `city.` / `orbital.` / `neon.` for those pieces); maps and Style Packs name a tile by id,
   so never rename or remove one they use (the generator refuses). Tiles have **no network code**: a map carries the
   id. Give its cells (or a `footprint`), the levels with floors, the ports, and its parts from the builders above. A
   new kind of part is code first (`KitPart` and `kitPart` in `map/catalog.ts`), then its case in the generator's
   schema. To offer it in a Style Pack, add it to that pack's `tiles` (`editor/stylePacks.ts`).
2. **An edge style:** add it to `content/tiles/edges.json` (between `auto` and `open`, which stay first and last);
   maps store a side's style by id, so never rename or remove one a map uses. Give `segments` and `trim` (an empty
   list for none), and the flags that apply. MapMaker offers it at once (Walls & Openings, the inspector; its icon is
   drawn from the segments) and maps accept it. Bars and barred gates take `"paint": "metal"` (railings and fences don't: the walls' surface, owner 2026-11-15): their segments and
   trim are drawn in the tile's Metal surface (format v41: the theme's optional `metal` in `content/materials.json`,
   which must be a Metal, else iron), never the walls' stone (`shared/test/metalBars.test.ts` checks every theme and
   look).
3. **Generate and check:** `pnpm content:tiles` (`node tools/content/tiles.mjs`) checks the schema (an unknown field is
   an error), palette groups and sides (`map/tileOptions.ts`), cells and footprints, that ports and default edges
   sit on the tile's own cells, default edges are edge styles, one builder per part, boxes with min ≤ max, models
   under `packages/client/public`, surfaces are materials in `content/materials.json`, edge values and repeats, that
   glass styles have openings, unique ids, and that every tile and edge style `maps/*.json` and the Style Packs name
   exists (kit ids here, other prefixes in `packTiles*.ts`); it writes `packages/shared/src/content/kitTiles.generated.ts`
   (`KIT_TILES`) and `edgeStyles.generated.ts` (`EDGE_STYLES`, `EDGE_STYLE_LABELS`, `EDGE_SHAPES` and the glass,
   corner, facade and street lists); `--check` only verifies they are up to date (`tools/content/test/tiles.test.mjs`
   does the same).
4. **Test:** `pnpm typecheck`, `pnpm test:changed` and the `editor`, `visual`, `scenery` and `maps` e2e flows; a
   climbable tile also needs its bot paths (`test/kit.test.ts`). Changing a tile or a style changes
   `packages/shared/test/fixtures/tiles-resolved.json` (the kit, the styles at six sizes, and a hash of what every map
   builds: geometry, trim, facades, glass, validation, room dressing): rewrite it with
   `UPDATE_TILE_FIXTURE=1 pnpm vitest run packages/shared/test/tilesData.test.ts` and read the diff. A changed tile
   also needs its palette picture redrawn (`pnpm content:rebuild`; the picture is keyed by a hash of the tile's
   resolved definition, key order included, so keep a tile's keys in their order).

`pnpm content:rebuild` and `pnpm content:check` run it with the other data generators. The Workbench shows **Kit tiles**
(name, palette group, blurb, floors, open, room options, default edge, model; id, cells, ports and parts read-only:
edited in the JSON) and **Edge styles** (name, trim offset, the glass / corner / facade / street / open flags, room
dressing; id, segments, trim and openings read-only) from these files.

### Set pieces

Set pieces (docs/SET_PIECES_PLAN.md) are multi-cell structures placed as one, made of the ordinary map pieces: a
carriageway through a hall, an enclosed skybridge. They are data: `content/setpieces/<family>.json` (one family a
file) and `content/styles/<id>.json` (the styles: the role packs, one file each since map format v69; `content/setpieces/roles.json` before), checked and built by `tools/content/setpieces.mjs` into
`packages/shared/src/content/setPieces.generated.ts` (`SET_PIECE_DEFS`, `SET_PIECE_PACKS`). Only map loading and
MapMaker read them (`map/setPieceLibrary.ts`, through `loadMap`): the menu's first download leaves them out
(`node tools/ci/bundle-budget.mjs`).

| File | Holds |
|---|---|
| `content/setpieces/<family>.json` | `family` (the file's name) and `pieces`: `id` (`setpiece.<name>`), `displayName`, `category` (MapMaker's Set pieces tab group), `blurb`, `packs` (the role packs it suits), `footprint` (`cells` [dx, dy] and `levels` [dz min, dz max]: what it claims on the grid), `mirror` (`free`, or `none` for a piece with a tile that isn't its own mirror image), `pictured` (`back`: the side one knows it by lies at +z, away from where the palette pictures look from, so its card shows it turned half round; the palette's only, not in the definition), `roles` (its own value for a role no pack gives), `ports` (`side`, `cell`, `level`, `kind` `door` or `opening`: where it meets what is built round it, facing out of the footprint), `parts`, `markers` (`doorPair`, `spot`: notes for logic and MapMaker, inert in play), `notes` |
| `content/setpieces/aliases.json` `tiles` | Retired tiles: `tile` (a catalog tile kept loadable, out of MapMaker's palette), `piece` (the set piece that replaces it: it must cover exactly the tile's cells and levels unturned), `since`, `notes`. Generated into `SET_PIECE_TILE_ALIASES`; a map that places the tile plays the piece in its place (`map/setPieceAliases.ts`) and MapMaker's tile inspector offers Replace all. An entry is never removed. |
| `content/styles/<id>.json` | `order` (its place in the list: the first style that lists a theme is the theme's), `building` (optional, look only: `posts`, the post look a Build-tool building in this style takes), `id`, `displayName`, `stylePack` (the Style Pack it goes with), `themes` (maps in these themes take it when a placement names no pack; a theme has one pack at most), `roles`: `stone`, `trim`, `floor`, `paving`, `roof`, `wood`, `metal` (a library material and optional tint), `facade` (a room facade), `door` (a door style), `glass` (`breakable`, `reinforced` or `none`) |

A part is a map piece in the piece's own frame: a **tile** (`kind: "tile"`, `tile`, `x`, `y`, `z` cells from the anchor
cell, `rotation`, and `edges`, `glass`, `upperFloors` keyed in the tile's own frame, `surfaces`, `options`, as a map's
tile placement), or a **block**, **prop**, **door**, **ladder** or **light** (`position` in metres from the anchor
cell's centre on its level's floor, `yaw`, and the entity's own fields). Where re-theming should change a look, a part
names a role instead of a value: a surface or a block's `material` `{ "role": "stone" }`, a door's `style`
`{ "role": "door" }`, a room's `facade` `{ "role": "facade" }`, a window's glass `{ "role": "glass" }`. A placement
takes each role from its overrides, else its pack (its own `pack`, else the pack listing the map's theme), else the
piece's `roles`; a material role nothing gives leaves the part's surface to the theme (stone: walls, trim: trim, floor
and paving: floor, roof: roof, wood and metal: solids).

**Options** (map format v42): a piece may list `options`, each a `name` (camelCase), a `label` and two to eight
`choices` (`value`, `label`, `blurb`); the first choice is the default. A part with `when` (`{ "roomDoors": "slim" }`)
is in the piece only while every option it names has that value, so a choice swaps parts in and out (`map/setPieces.ts`
`placementOptions`, `partInPlay`); a `when` value may be a list (`{ "walls": ["windows", "door_north"] }`, map format v49): the part is in for
any of those choices (what stays for most choices and goes for one: the Refectory Bay's banner); a placement sets one in `overrides.options` (MapMaker's set piece inspector,
Options). Parts that differ by a choice go at the end of the list like any new part, and a part's first-choice twin
gets `when` for the first choice. The content check expands each choice of each option in every turn and pack; a
placement naming a choice the piece doesn't offer is a warning and plays as the first. The academy's dorm pieces offer
Room doors (Wide, Slim) and the Round Corner Turret Top (merlons, slate cone, red shingle cone).

**Placements** (map format v27, `setPieces` on the map: `id`, `piece`, `x`, `y`, `z`, `rotation`, `mirror`, `pack`,
`overrides` with `roles`, `hide` by part index, `paint` (v41) and `options` (v42)) expand at load into ordinary tiles and entities
(`map/setPieces.ts` `expandSetPieces`), with ids `sp_<placement id>_<part index>`: a placement's id is at most 48
characters, so with at most 1024 parts every part's id stays a StableId (64). The mirror swaps east and west in place
over the footprint (dx → W − dx, W the footprint's least plus greatest dx), then the turn goes clockwise about the
anchor cell. Tiles mirror only onto themselves (`tileMirrorAxis`: their cells, ports, default edges and parts are their
own mirror image), turned the other way with their edge, glass and upper-floor keys mirrored; blocks, props, doors,
ladders and lights mirror in position and facing (a block's roll too; an untilted block turned a quarter keeps its yaw
with its width and depth swapped). A map can carry pieces of its own (`setPieceDefs`, ids `local.<name>`: saved from a
selection in MapMaker), so it plays anywhere.

#### How to add a set piece

1. **The piece:** add it to its family's file (or a new `content/setpieces/<family>.json`). Maps name a piece by id
   and its parts by index, so **an id never changes and parts are only ever added at the end** (hide one in a
   placement instead; the generator refuses to lose a piece a map places). Build it from kit tiles, edge styles and
   room options first: the tile, geometry and collision pipeline stays the one source of truth. A new kind of kit part
   is code (`map/catalog.ts`, `map/geometry.ts`) and an edge style is `content/tiles/edges.json` ("Tiles and edge
   styles"), never something only a set piece has.
2. **Roles:** name roles for what should re-theme; add a style file to `content/styles/` for a new look (an id never
   changes either: maps name packs).
3. **Generate and check:** `node tools/content/setpieces.mjs` checks the files' shape (an unknown field is an error),
   the packs' materials, facades, door styles, themes and Style Packs, ids, families and the pieces and packs maps
   name; then, with the game's own code (`tools/content/setpieces-check.ts`), each piece against the map schema and
   `map/setPieceCheck.ts` (tiles, props and materials exist, the footprint covers every part (a block's and a prop's
   own box as it stands turned, so furniture can stand against a wall at the footprint's edge), ports face out of it,
   markers name its parts, `mirror: "free"` only when every tile mirrors onto itself), and placed in a map in each
   turn, mirrored and not, in each of its packs and in a theme with none: `validateMap` must find no error in what it
   expands into. It writes the generated file; `--check` (in `pnpm content:check`) only verifies it is up to date.
   `pnpm content:rebuild` runs it after the tiles.
4. **Test:** `packages/shared/test/setPieceExpand.test.ts` (every turn × mirror × pack; determinism; ids),
   `setPiecePlay.test.ts` (collision, trim and nav from the expansion equal the exploded map's; the z-fighting audit
   over every piece; shots, players and bots through its arches and doorways: a piece whose ports are not all walled
   doorways or arches, such as a trench, a stand, a tunnel or a dormitory bay, goes in its `OPEN_SIDED` list and is
   proved by a test of its own, as in `setPieces3.test.ts` and `setPiecesAcademy.test.ts`) and `setPieceEdit.test.ts` (placement checks, commands, budgets) pick a new
   piece up; add a case for what is new about it. Look at it in the game (MapMaker
   → TEST): nothing floating, upside down, flickering or blocking an opening.

#### How to add a prop group

`content/setpieces/groups.json` holds the prop groups MapMaker ships (docs/MAPMAKER_BLOCKS.md, section 2). One is written
like a set piece of loose parts, but it is never placed as one: its things go on the map, in a group of its name.

- Its parts are kit pieces of ours only (`kit.*`; a test asks), two or more. Its back, the side that goes to the wall, is
  at −Z, its floor at 0; nothing of it stands in another of its things.
- The quickest way: set it out in MapMaker, Save as prop group…, then Export… and copy the parts.
- `node tools/content/setpieces.mjs`, then the card's picture (`pnpm content:rebuild`), and look at it in MapMaker.
  `packages/shared/test/propGroups.test.ts` puts each one down at a wall.

The map as played (hand-placed pieces and parts together) holds at most 4096 tiles and 8192 entities (4096 before map format v48) and 3 MB of JSON (2 MB before 2026-11-22),
the schema's own caps: it is what a joining player's welcome carries and every client loads it again. The file's caps
count what it stores (a placement is one entry, at most 1024).

### Audio

- Original recordings, foley and synthesis by the team.
- If a conventional (human-recorded) sound library is ever used, it must be **CC0 or a commercial licence**. No CC-BY-NC, no "personal use". CC-BY is allowed only with an attribution entry, and every file's licence and source go into provenance.
- Loudness normalisation and trimming run in the build step.
- Current state: [`AUDIO.md`](AUDIO.md). Kenney CC0 packs plus an in-house weapon synthesiser, listed in `content/sounds.json`.

### Official maps

- Built in MapMaker, saved to `maps/`, validated in CI (`validate-map`), and bot-tested with the headless bench (no stuck bots, every spawn reachable).
- **Map thumbnails.** Every map has two thumbnails, always shown as separate boxes, never composited
  (`frontend/mapThumbs.ts`):
  - **Picture:** an in-game look at the map. Shipped maps (not retired ones) ship an automatic one,
    `packages/client/public/maps/shots/<id>.jpg` (640×360 JPEG, at most 60 KB, checked by `content:check`).
    Regenerate after changing a map: `pnpm build`, serve it
    (`pnpm --filter @tiletrigger/client exec vite preview --port 4799`), then
    `node tools/content/capture-map-shots.mjs http://localhost:4799 [map ids…]`
    (`SHOT_CANDIDATES=<dir>` also keeps every rendered candidate for review). The tool picks the camera
    itself: eye points across the play area (a grid at two heights, plus spawns, pickups and objectives),
    raised above the floor, kept under ceilings and out of geometry, 16 directions each, scored by
    raycasting the map's collision world (seeing far, many distinct structures, looking across the play
    area; anything solid within a few metres ahead, close walls, lots of sky or void lose). The best three
    distinct views are rendered and judged again on the image (detail and contrast; big flat areas such as
    a wall, blank sky or one material lose). Look at the pictures afterwards. Where the choice is poor, set
    the card camera in MapMaker: Map properties → **Card shot** (eye level by default, seen in the card's
    frame; stored as `metadata.cardCamera`, format v30), export the map, and the tool renders from it as is.
    (An older fixed camera, `metadata.thumbnailCamera`, is used when there is no card camera; `SHOT_CHOOSE=1` leaves both
    out, for a map where a prop has come to stand before its own.)
  - **Card picture:** Match Setup's map cards show a small copy of the shot,
    `packages/client/public/maps/cards/<id>.webp` (480 × 270 WebP, about 10 KB; 674 KB for all 70 against 1.9 MB of
    shots), loaded lazily as a card nears the view. `node tools/content/map-cards.mjs` makes the missing or stale ones
    (`cards.lock.json` records each card's shot) and drops cards of maps no longer shipped; `pnpm content:check`
    fails when a shipped map has no shot or no up-to-date card. **A new map:** capture its shot (above); the tool makes
    the card at its end.
  - **Story's picture:** a map of the Story campaign (`content/campaign.json`) has a larger one of the same view,
    `packages/client/public/maps/story/<id>.webp` (1280 × 720 WebP, at most 160 KB), which Story's page alone loads,
    behind the chosen mission. The same command takes it with the shot; `pnpm content:check` wants one for each map of
    the campaign and nothing else there (`tools/content/story-maps.mjs`; docs/design/MENU_REDESIGN.md, "Story").
- **Map categories** (map format v51; owner, 2026-11-24, "one tab per map"): MapMaker → Map properties → **Category**,
  one pick of Modern, Historic, Future & Space or Weird (shared `map/categories.ts`), stored as `metadata.category`.
  Match Setup lists the map under that tab only; Custom (your own and community maps) is worked out. v50's
  `metadata.categories` tag pairs become the pick on load (`categoryFromV50Tags`, the lead's first assignment: Weird
  for abstract / impossible / experimental / alternate, then Future & Space for future / space / alien, then Historic
  for prehistoric, or ancient / medieval / industrial era without modern, else Modern). The shipped maps' picks are in
  `docs/map-briefs/categories/steps.json`; `tools/maps/mapmaker-categories.mjs` picks them in MapMaker (Playwright:
  Import, pick, Export) when a map moves, and a unit test holds each map to it.
  - **Plan:** the flat top-down MapMaker schematic, drawn live from the map (`frontend/mapPlan.ts`): tile
    floors, walls, blocks and props as outlines, terrain as height contours, and dots for spawns (team
    colours), pickups, flags, hills, bomb sites, hostages, NPC squads and vehicles.
  - **Maker pictures:** MapMaker → Map properties → **Set thumbnail** frames the editor camera's view (a
    16:9 guide over the viewport) and captures it in-engine as a 384×216 JPEG stored in the map
    (`metadata.thumbnail` with the camera in `metadata.thumbnailCamera`, format v22, capped at 48,000
    data-URL characters so it rides along in saves, exports and every map transfer). It replaces the
    automatic picture; **Clear** goes back to it. There is no way to pick an image file: players can't
    upload assets.

### Painted characters (the Characters page)

226 looks, nearly everyone, have a painting behind their live figure (docs/design/MENU_REDESIGN.md, "Characters (the second landing)"), by hand-off (a pack each in the
manifest, with its licence text in `assets-src/<pack>/`): Balam (`astra-character-art`, five paintings; the owner chose them on 2026-12-23), Ziggy with his ten
variants (`astra-ziggy`; approved on 2026-12-27), and 214 of everyone else (`astra-paintings`; the whole set approved on 2026-12-27), the second versions of Juno,
Rio, T-350 and Quartzanox among them, because the first ones all stood before Balam's moon. Astra (GPT) made them for the owner with OpenAI image generation. The
paintings themselves never ship and lie in no folder here, only in the repository's history (commits 266e854186, d959f46593 and 0c160b0408; a hand-off's branch is
never merged). The third hand-off holds full-size WebP copies (quality 94) in place of the PNGs: they are read as they are, and the sha256 on the list is the copy's.
Everyone else has their portrait, and a dim close-up of their model behind them; so has a painted look whose file doesn't come.

- `content/character-art.json`: each painting's pack, its sha256 and its crops (`grid`, `backdrop`, `phone`), as CSS says them for a
  background: position x and y, and width, in %; `from`, where the face begins. `backdrop` is what a phone on its side shows and `phone` an upright one; in every other window one
  rule (`STAGE` in the importer) places the painting by the face, from `grid` and `from`: no crop by hand.
- `node tools/content/character-art.mjs <folder with the paintings>` makes of each a backdrop (WebP, 1672 px wide, at most 150 kB) and a square tile
  (256 px, at most 20 kB) in `packages/client/public/art/characters/`, and `content/character-art.lock.json`. Each gets the best quality that stays within
  its bytes; a painting too full of detail for quality 55 (a jungle, foliage) is packed as tightly as WebP can, with a lower one, 20 at the least; what still doesn't fit then
  (seven paintings) may take up to 180 kB at that: look at it beside the painting at the size the page shows. A look whose painting isn't in the folder keeps the pictures it has, so a new hand-off brings its own only. Its
  header says how to fetch the paintings. Without a folder (as `pnpm content:rebuild`
  runs it) it only writes the two tables in `frontend/design/`: `homeArt.generated.ts` (whose painting Home stands on, in the menu's first load) and
  `characterArt.generated.ts` (where each shows on the Characters page, which brings it along): after a change to `STAGE`, `from`, a `backdrop` or a `phone` crop; a `grid` crop is cut into the tile and needs the paintings.
- `held` on a look, with why, keeps its painting back: no picture of it is made and the character keeps their portrait. (Five waited like that until their
  second paintings came, without the real marks the first ones had: the owner, 2026-12-27.) To bring a new painting in, put its sha256 and crops on the list,
  take the `held` line out, and run the importer on a folder with the painting.
- The figure stands on the right in all of them, clear of Home's list and of the grid's edge on the stage. A painting with its figure at the left gets
  `mirror: true`: every picture made of it is turned round, and its crops are those of the turned one. Look at it at full size first, for anything that reads
  wrong then (letters, flags, emblems); with something written on it, it can't be used so. `content:check` names a painting whose face is at the left.
- `pnpm content:check` fails for a look that isn't in play, a crop that shows past the painting's edge, a picture made from
  another painting or crop, or one over its size.

### Palette pictures (MapMaker)

MapMaker's palette shows a picture of every shipped tile, prop and vehicle/turret (about 1,600
pieces) without rendering 3D thumbnails in the browser: they are pre-rendered into sprite sheets.

- `packages/client/public/thumbs/<atlas>.<hash>.webp`: one atlas per content source
  (`editor/paletteCatalog.ts` `atlasGroup`): `tiles-<style pack>` (the tile id's prefix: `tiles-core`,
  `tiles-desert`), `props-<content pack>` (the prop's `content/props/<pack>.json`), `kit-<type>` (our own
  kit's `content/kitprops/<type>.json`) and `vehicles`. An atlas with a new or changed picture is drawn whole
  (`tools/content/palette-sheets.mjs`): packing the old pictures again would cost them colour each time.
  80 px cells (rendered at 160 px and shrunk), 16 to a row, transparent background, WebP. Two
  branches adding different packs write different files, and the hash in the name keeps two
  versions of one atlas apart, so atlases never conflict in git.
- `packages/client/public/thumbs/palette.json`: the index (version 2), one line per atlas, sorted:
  its file, rows, bytes, the pack its props come from (for search) and its pieces in cell order as
  `[palette key, hash of what the picture was made from]` (the tile's definition or the model file).
  The client builds its key lookup from it (`editor/paletteAtlas.ts`).
- MapMaker loads an atlas the first time one of its pieces is shown and draws the cells as CSS
  sprites; a piece missing from the atlas is rendered at runtime by `ModelThumbnails`, as before.
- `content:check` fails when a shipped piece has no picture, its hash no longer matches (the model
  or tile changed, or the prop moved pack), a piece in the atlas isn't shipped, an atlas has the wrong
  size, isn't a WebP or isn't named after its atlas, an atlas is over 400 KB, all of them over 3 MB,
  the index over 160 KB, or another file sits in `thumbs/`.

`pnpm content:rebuild` (below) keeps them up to date. By hand: `node
tools/content/build-palette-atlas.mjs --offline` rewrites the atlases from the pictures already made
(a piece keeps its cell from whichever atlas held it) and exits with code 3 when something needs
rendering; to render, `pnpm build`, serve it (`pnpm --filter @tiletrigger/client exec vite preview
--port 4799`), then `node tools/content/build-palette-atlas.mjs http://localhost:4799` (`--all`
re-renders everything; `ATLAS_JOBS=2` uses two pages). Atlases with no change keep their file. The
tool and the check list the pieces with `tools/content/palette-items.ts` (run by Node with
`--experimental-transform-types`).

### Prop surfaces (man-made Kenney props)

Kenney paints every part one flat colour: a material per colour in the older kits (Furniture, Space
Kit: `wood`, `metalDark`, `carpet`…) or one palette texture (`colormap`) whose swatches the faces point
at in the newer ones. That flatness is much of the "toy" look (docs/LOOK.md). `tools/content/surfaces.mjs`
maps each colour to a surface, as data, when `prepare-props.mjs` builds the prop:

- **Surfaces** (`content/surfaces.json`): `wood`, `painted_wood`, `painted_metal`, `metal`, `concrete`,
  `stone`, `fabric`, `plastic`, `cardboard`, `glass`. Each names one of our ambientCG sets
  (`content/textures.json`; nothing new downloaded), its roughness and metalness, `tile` (metres per
  repeat), `detail` (how strongly it changes colour, roughness and normals, 0-1) and `grime`. The tool
  turns each set into one shared 256 px Babylon detail map, `public/surfaces/<id>.webp` (RGBA: high-passed
  brightness, normal y, roughness, normal x; tileable grime blotches worked into brightness and roughness),
  locked in `content/surfaces.lock.json`. `glass` has no picture (roughness only).
- **Mapping, one file per pack** (`content/surfaces/<pack>.json`): `default` (any colour not listed;
  `none` leaves it as it is), `materials` (flat-material kits, by material name), `colors` (palette kits:
  `#rrggbb` of a swatch; the nearest listed colour within 40 wins, since Kenney's swatches are gradients),
  `minShare` (a palette prop's surfaces under this share of its area join its largest, default 0.18, so most
  props stay at one or two parts), `skip` (props left alone) and `props.<id>` (a prop's own `default`,
  `materials`, `colors`, matched before the pack's). `node tools/content/surfaces.mjs --palette <pack>` lists
  the colours a pack uses, grouped by family, with their area and which props use them.
- **What a prop gets**: each mapped part keeps its colour (the base colour or the palette swatch) as the
  tint, gets the surface's roughness and metalness, a second set of texture coordinates box-projected in
  the prop's frame as drawn (after `height`/`scale`; whole centimetres in 16 bits, KHR_mesh_quantization), and
  material extras `{ surface, tile, uv, detail }`. A palette material whose faces land on several surfaces is split into one
  part per surface (one draw each for every copy on the map). The game (`content/propSurfaces.ts`, from
  `ModelLibrary`) gives those materials the shared detail map; on low graphics it is left off. (A flat-colour
  material also gets a shared 1×1 white colour map on the same coordinates: Babylon picks a mesh's texture
  coordinates before the detail map asks for them, and without a texture of its own the material would draw
  its detail from nowhere.)
- **Natural pieces are never mapped** (trees, bushes, grass, plants, rocks, logs, stumps, cliffs: a
  procedural environment replaces them): the Nature Kit has no mapping file, and the other packs `skip`
  theirs.
- **Kit props kept as built** (packs from a `download`: City Kit Industrial and Roads, Retro Urban,
  the Modular Space and Space kits) are surfaced once, in place; changing their mapping afterwards needs
  their download (`--downloads`). The lock entry lists `surfaces`, and provenance says so.

Mapped packs: Castle, City (Commercial, Industrial, Roads), Factory, Fantasy Town, Furniture, Graveyard,
Mini Dungeon, Mini Market, Modular Space, Pirate, Platformer, Retro Urban, Space, Space Station,
Survival and Train kits. Real-world sizes are the props' `height` in their pack files as before (the
2026-11-04 pass shrank the chunkiest clutter: barrels, the powder keg, bottle, bucket, anvil, lantern,
candles, shopping cart, fridge); collision follows the built size.

### Prop material atlases

`tools/content/prop-atlas.mjs`, run by `prepare-props.mjs` on every prop it builds (after its surfaces) and, once, in
place on props kept as built (docs/PERF_PROPS_2026-11-23.md). Each pack is its own atlas:

- **Flat colours move into the vertices.** A material without a picture (the household items paint a part per colour:
  the cupboard sink had three) gives its colour to the vertices it paints (`COLOR_0`, three components, multiplied
  into any vertex colour already there; 8-bit where that shows within half a step on screen, else 16-bit, so the
  near-blacks keep their shade) and keeps white in its place. Alpha, roughness, metalness, emission, culling and the
  surface stay on the material. A vertex list two parts of different colours shared is split first (each part keeps
  only the vertices it uses).
- **Every material gets its pack's atlas key**, `extras.atlas = "<pack>/<kind>"`, the kind a hash of everything it draws
  with apart from that colour (alpha mode, both sides, roughness, metalness, emission, extensions, the surface extras
  and, for a textured material, its pictures' pixels, sampler and coordinates). `extras.atlasColor` keeps the colour it
  had and `extras.atlasVersion` the step's version (`ATLAS_VERSION`: a prop atlased by an older version is done again).
- **The game shares one material per key** (`content/models.ts`; `?perfoff=propatlas` draws each material on its own,
  exactly as before): a prop is a draw per kind, and props of a pack with the same kind can be merged into one draw
  where they stand together (`game/propBatches.ts`, `?perfoff=propmerge`). The generated kit families already carry
  their colours in their vertices; the game shares their materials by what they are (name, surface, factors).
- **Textured materials keep their pictures and coordinates.** Packing several pictures into one would break
  coordinates that repeat (a tiled plank or brick), so they only get the key: the Kenney kits' shared colour map is one
  material for every prop of the pack that uses it with the same surface.
- **Left alone:** nature props (the environment draws them) and a fire prop's own flame materials (the game hides them
  by name: `flame.hide`).

The lock records each prop's bytes as before; the step adds 5.6 MB (7.5 %) to `public/props` in all (the vertex
colours). The palette pictures of the props it changed are made again by `pnpm content:rebuild` (they look the same).

### Prop collision

What a placed prop collides with (shots, players, bots' navigation, cover) is its catalogue collision
(`props.generated.ts`: `collision`, the box round it, and `boxes`, finer boxes in its own space that
replace it), built by `prepare-props.mjs` from its pack entry's `collide`:

| `collide` | Collision |
|---|---|
| `box` (default) | its bounds (kit walls with one face thickened to 0.2 m); natural rocks two rounded tiers. Only where the box is the shape (crates): bounds that stand off the model fail the slack audit |
| `none` | none: decoration you walk and shoot through |
| `trunk` | a column standing on the model's real trunk, as thick as the trunk (0.2–0.5 m) |
| `voxel` | boxes that follow the model in 3D: arches, windows, holes, doorways and the space under tables, bridges and vehicles stay open |
| `stairs`, `frame`, `openings` | steps a player walks up; a doorway between posts; every doorway along a wall |
| `shell` | 2.5D: a column over each 0.4 m cell of the footprint, as high as the model there, cells of one height (within 0.1 m, or the coarser step the box budget allows) merged (corner pieces, round railings, stair corners) |
| `boxes`, `model` | boxes the pack entry gives, or a code-built model carries |

**Voxel collision** (`tools/content/voxel-collision.mjs`, owner's bug of 2026-11-06: rounds stopped in empty
air inside arches, windows and holes, because `shell` and `box` fill every overhang): the model's
triangles are rasterised into 0.1 m cubes; the space reachable from the sides and from above (never
up from under the ground, so a wall with no floor face stays solid inside) through cubes no triangle
touches is open, everything else solid. The solid cubes are covered exactly by boxes, then merged
two at a time, cheapest first, while a merge fills little open space and none of it in sight (no
cube a straight line from outside reaches along x or z, or down from above, more than 0.1 m from
the model: no merge closes a window or a niche), and each box face open all across is pulled in to
the model inside the box, so bullet holes sit on the stone. A single plane of the model (a kit wall
with one face) gets 0.2 m round it. Each prop keeps to a box budget (48; `budget: "hero"` props 160;
`voxelBudget` for a prop that needs more, with the reason in the change): when the boxes don't fit,
the build tries coarser cubes and bigger merges (`VOXEL_LADDER`) and takes the first that fits and
still leaves every opening open. `voxelCell` and `voxelAir` set where the ladder starts.
Deterministic; `prepare-props.mjs` keeps the results in `node_modules/.cache/tiletrigger/` by the
model's bytes and the settings, so a rebuild only voxelises what changed.

**Trunk columns**: a `trunk` prop's column used to stand in the middle of its footprint, which a crown
or an arm to one side moves off the trunk (Meshy birches 1.5 m off, broadleaf trees 0.6 m, street
lights 0.9 m): rounds stopped in the air beside the tree and players walked through the trunk. Now
the model is cut into 0.25 m slices; the column stands on the narrowest slice of the bottom 1.5 m,
follows the trunk up while its cross-section stays narrow (leaning with it, as thick as it, 0.2 m at
least), carries on straight up while the model closes round it (inside a pine's tiers or a crown)
and stops where neither holds (where a broadleaf tree forks, where a pole ends). A column within
12 cm of the old one is left as it was.

**The openings audit** (`node tools/content/prop-openings.mjs`, in `pnpm content:check`): every prop's
collision against its model, as straight lines along x and z that miss the model but cross the
collision. Lines with the model on both sides of them (the ground and the sky may close them below
and above: a window, a hole, an arch, a doorway, a gateway between posts, under a table or a bridge)
that a 0.5 m square fits in are a filled **opening**: the check fails unless the prop collides as
`voxel` (or `frame`/`openings`) or says why in `fills` (nine do: five long stair flights kept solid
underneath, hand-built collision of the airliner and its stairs, the bucket-wheel excavator's
lattice, one city block). Lines reached from either side (over a car's bonnet, beside a column's
shaft) are **slack**: the slack audit below. Gaps narrower than 0.5 m (bars and fence rails) are no
opening. The check also fails on a voxel prop over its budget or not rebuilt, and a trunk column the
build would now put elsewhere. `packages/shared/test/fixtures/prop-openings.json` records every prop
whose collision these passes changed (lines through what its old collision filled, now clear; points
of its model its new one holds) and a digest of every other prop's collision; after a deliberate
collision change, `node tools/content/prop-openings.mjs --fixture <git ref before>` enters the props
changed since that ref (against what they were before) and keeps the earlier entries.

**The slack audit** (owner's bug of 2026-11-06, Capitol Mall: "These pillars are blocking my bullets":
the white Ionic column's box was as wide as its plinth and capital all the way up, 0.28 m of
invisible wall beside its round shaft along x and 0.55 m at 45°). `voxel-collision.mjs` `propSlack`
looks along x, along z and along both diagonals (rounds come from every side, and a square box round
a round shaft stands furthest off it at 45°): in the plane across each direction, cut into 5 cm
squares, a line that crosses the collision, misses the model and is reached from beside the prop
without crossing the model is slack; each row's widest run of it is measured. **A prop carries slack
when, seen along one of the four directions, air 0.15 m or wider beside its model runs over 30 % or
more of its collision's height** (`SLACK_WIDTH`, `SLACK_SHARE`): about the width of a head or a
shoulder at the edge of cover, over enough of the prop that rounds at someone beside it meet it.
`pnpm content:check` fails a `box` prop that carries slack unless it collides as `voxel` (or `trunk`
for a pole) or its entry says why in `fills`; natural rocks keep their two rounded tiers (a collision
model of their own, to climb on) and aren't checked. Props of the other modes are listed, not failed:
`node tools/content/prop-openings.mjs --slack` lists every prop that carries slack (how much of its
height, how wide, seen along what, the maps placing it). The pass of 2026-11-06 moved 391 `box` props
to `voxel` (28 columns, pillars, obelisks and posts first, then the rest: statues, vehicles,
furniture, machines, fences and the like); 18 keep their box with a `fills` reason, round or thin
pieces whose voxel collision is that same box (barrels, drums, bins, pots, picket panels: a box
round a barrel stands off it only at 45°). Prop collision boxes on the 73 maps in play went from
31,682 to 58,638 (Iron Maw, the busiest, 1,481 to 3,281); physics and navmesh build times and shot
raycasts on the busiest maps stayed within the noise. Bars and rails as voxel: rounds pass between
bars where the gap is wider than the 0.1 m the merges may fill beside the model (`dg_arch_bars`), and
stop on a plate where it is narrower (`iron_fence`'s close bars).

Breakable props collide as their `boxes` too (one collider each in `ScenarioBodies`, all of them the
prop: a shot anywhere damages it); their bounds still decide blasts, footing and paths.

### Real-world sizes

Props stand at their real-world size beside the characters: 1.80 m standard (1.40 m small, 2.12 m
large), the standing eye at 1.6 m. Furniture is judged by what it is for, not by its bounding box: a
chair by its seat, a table by its top, a bed by its mattress, a fridge, a bookcase or a door by its
height. A tall back over a small, low seat reads as a child's chair beside a 1.8 m body.

| Piece | Reference |
|---|---|
| Dining chair | seat 0.46 m |
| Office chair | seat 0.48 m |
| Bar stool / counter stool | seat 0.75 m / 0.65 m |
| Sofa or armchair | seat 0.44 m (back 0.85–0.95 m) |
| Bench | seat 0.45 m |
| Desk or table | top 0.75–0.78 m |
| Kitchen counter | 0.92 m |
| Bar or shop counter | 1.05 m |
| Bed | top 0.5–0.6 m, length 2.0 m |
| Bunk | 1.6–1.8 m |
| Toilet | seat 0.42 m |
| Sink or wash basin | rim 0.85 m |
| Fridge | 1.75–1.85 m |
| Bookcase | 1.8–2.0 m |
| Door opening | 2.05–2.1 m × 0.9 m |

A chair seat narrower than about 0.42 m reads as a child's chair too.

- **The catalogue carries the size**: one `height` per prop in its pack file (the pack's `scale` when a
  whole pack is off), chosen so its seat, top or height lands on the reference. Maps place props at ×1;
  an instance scale is for a deliberate difference (Pantry Raid's giant kitchen), never to make up for a
  prop the catalogue has wrong.
- **Real size, no "game size" factor** (owner, 2026-11-07: "Keep real size"): furniture stands at the
  reference sizes, with no factor over them to make it read bigger. The lineup drawn at ×1.1 (`SCALE=1.1`)
  showed why: seats then sit at 0.48–0.50 m and read high beside the 1.8 m body, and rooms built around
  today's sizes crowd (a living room's sofa and armchair run together).
- **The 10 % rule**: a prop whose seat, top or height is more than 10 % off its reference (off the
  range, where the reference is one) gets a new height; one within 10 % keeps its own. A height scales
  the prop whole, so where its proportions are off (a bed top right but the bed 3.6 m long) it is listed
  below instead of stretched.
- **Kept-as-built props follow their height** (packs from a `download` that isn't being rebuilt):
  `prepare-props.mjs` scales the built model about its foot to a new `height` (a rebuild from the
  download makes it at that height anyway).
- **`node tools/content/prop-sizes.mjs`** measures every furniture prop from its built model: its kind
  and reference (`tools/content/furniture.mjs`), the seat or top (the largest upward-facing area in the
  band of its height where that sits), the height that would bring it to the reference, its width then,
  and how the maps place it; it marks seats narrower than 0.42 m. `PACKS=` or `ONLY=` limit it, `--json`
  prints JSON. The area can catch the wrong face (a basin's bowl, armrests, a dungeon chair named
  "Stool"): look at those in the lineup.
- **`node tools/content/prop-lineup.mjs <url> <out dir>`** (against a served build; `?mode=lineup`,
  `packages/client/src/tools/propLineup.ts`) draws a sheet per pack: its furniture and everyday props in
  rows beside the three characters and a ruler, the seat, table, counter and door heights drawn across,
  each row from a standing player's eye and from the side. `PACKS=` or `ONLY=` pick props;
  `SCALE=<factor>` draws them that much bigger, to show a "game size" factor without changing anything.
- **Maps after a resize**, in MapMaker (never by hand): placements whose instance scale made up for the
  old size go back to ×1, props resting on a resized prop follow its top, and a prop whose new bounds
  reach into a wall or a neighbour moves clear of it.

The pass of 2026-11-06 (measured from the built models, before → after):

| Prop | Height | Seat, top or rim |
|---|---|---|
| `bench` (Kenney Furniture) | 0.45 → 0.92 m | seat 0.22 → 0.46 m |
| `graveyard_bench` (Kenney Graveyard) | 0.5 → 1.02 m | seat 0.22 → 0.45 m |
| `office_chair` (Kenney Furniture) | 1.0 → 1.26 m | seat 0.37 → 0.47 m |
| `dungeon_chair` (Kenney Mini Dungeon) | 0.8 → 1.12 m | seat 0.33 → 0.46 m |
| `hm_couch`, `hm_couch_large`, `hm_couch_l`, `hm_armchair` (Quaternius House) | 0.85 → 1.04 m | seat 0.35–0.37 → 0.43–0.45 m |
| `hm_dresser` (Quaternius House) | 1.0 → 0.8 m | top 1.0 → 0.8 m (65 of its 79 placements were at ×0.8) |
| `mt_bench` (Metro) | 0.81 → 0.96 m | seat 0.39 → 0.47 m |
| `hh_toilet` (Household) | 1.01 → 0.89 m | seat 0.48 → 0.42 m |
| `hh_desk` (Household) | 0.85 → 0.77 m | top 0.84 → 0.76 m |
| `hh_basin` (Household) | 0.76 → 0.95 m | rim 0.67 → 0.84 m |

The maps followed in MapMaker: 44 Kenney benches at ×2.5, ×2.6 or ×1.5 (Cormorant Isle, Diamond Park,
Neon Galleria, Riot Junction, Grand Marquee) and St Jasper's 65 dressers at ×0.8 went back to ×1; 7
monitors and lamps on household desks came down with the desk tops; 27 placements (14 sofas, 6
armchairs, 6 benches, a basin) moved 0.05–0.32 m clear of the wall, bookcase or plant their new size
reached into. Listed, not changed:

- Seats the right height but narrow: Kenney `chair` (0.40 m wide, 182 placements) and the household
  `hh_chair` (0.41 m, 80): widening them takes the model.
- Low beds whose length is right: Kenney `bed` (top 0.38 m, 1.95 m long) and the household beds (top
  0.38 m, 2.22 m long); raising the top to 0.5 m would make them 2.6–2.9 m long. Quaternius
  `hm_bed_king` is the other way: top 0.65 m but 3.6 m long and 2.8 m wide.
- `hp_wheelchair`: seat 0.40 m, but bigger it would be 0.83 m wide and 1.23 m long.
- Doors sized to their wall kits: the hospital's doors are 3.0 m high in 3.75 m doorways, and the Wild
  West, sci-fi, castle and dungeon doors follow their walls; a real-size door needs its kit and its
  maps rebuilt.
- The household kettle (0.55 m) and desk fan (0.59 m) are twice their size, but Pantry Raid places the
  kettle at ×4 as a giant, and MapMaker's scale stops at 4.
- `hm_chair_wood` (seat 0.42 m) and `hm_chair_office` (0.44 m) are within 10 % and keep their heights.

### Adding a prop pack

Props live one file per content pack, `content/props/<pack>.json` (the pack id is the file name),
read by `tools/content/props-manifest.mjs` for every tool:

```json
{
  "pack": { "title": "…", "creator": "…", "url": "…", "license": "CC0-1.0", "licenseFile": "assets-src/<pack>/License.txt", "retrieved": "2026-11-04" },
  "order": 830,
  "props": [
    { "id": "…", "src": "…", "name": "…", "category": "…", "height": 1.2, "collide": "box" }
  ]
}
```

- `pack` is the pack's licence and build settings (what `packs.<id>` was in the old single file);
  props carry no `pack` field. `content/props.json` holds only the budgets shared by every pack.
- **Order.** The prop table (`props.generated.ts`, so the palette within each category) lists props by
  `order`, then pack id, then place in the file. A prop may carry its own `order`: from it until the
  next prop with one, those props sit there instead (how a pack's trees sit with the other packs'
  trees). Orders in a file only go up. A new pack takes a number above the highest in use; two
  branches picking the same number still give one order (by pack id) and no merge conflict.
- **Its front.** A piece faces +z (`yaw` turns it there), and MapMaker's palette pictures it from there, a little from
  the left and from above. A piece that stands on maps already isn't turned any more: where its front, or what it is
  known by (a roof's boards, a stair's steps, a dish), stands at −z, `"pictured": "back"` has it pictured from that side.
  A kit family takes the same word (`content/kitprops/<type>.json`), and so does a tile (`content/tiles/core.json`):
  tiles are pictured from −z, over their S side, and one with its wall there (the Side Stair) shows its back. Look at the
  new pictures: what is built into a wall has no back (the Dorm Room Set's closets) and falls apart from there; leave it.
- **Whose it is.** Nothing by Kenney or Quaternius, CC0 or not (owner, 2026-12-22): `content:check` looks up who made
  every shipped file and refuses a new one of theirs by its maker's name ("Who made it", below). A gap gets a modular
  piece of our own.
- **Build.** Add the sources (`assets-src/<pack>/` with `License.txt`, or a `download` folder), then
  `pnpm content:rebuild`. Commit the pack file, the built GLBs and what the rebuild wrote.

**`pnpm content:rebuild`** (`tools/content/rebuild.mjs`) rebuilds every generated content file in
order, deterministically (run twice, the second run changes nothing): settle and format the lock
files (`tools/content/lockfile.mjs`) → the tables, from `prepare-props.mjs` and `character-manifests.mjs`
(the prop and character tables; packs from downloads kept as built) to the set pieces, which come after
every table their check reads (so a new model and the piece that uses it can come in one change;
`tools/content/test/rebuild-order.test.mjs`) → the palette atlas offline, and only when
a picture is missing `pnpm build`, `vite preview` on a free port (never 4173, 4391 or 4567; stopped by
its PID) and the atlas tool rendering against it → `content:build` (provenance) → `content:check`.

**After a merge**, resolve the source files git couldn't merge (a pack file both sides edited, code,
maps; the rebuild stops and lists them), then run `pnpm content:rebuild` and `git add` what it wrote.
Generated files are rewritten, not merged: `props.generated.ts`, `characters.generated.ts`,
`provenance.json` and the palette index, conflict markers and all. The lock files (every
`content/*.lock.json`) and `provenance.json` are one entry per line, sorted by file, so different
files merge line by line; where git still conflicts in a lock (neighbouring lines), the rebuild keeps
both sides' entries and, for a file on both sides, the one matching the file on disk. What can
still conflict: the same pack file edited on both sides, the same built GLB rebuilt on both sides
(binary: pick one and rebuild the other), and an entry one side removed inside a conflicting part of
a lock (it comes back from the other side: the props lock is rewritten anyway; for the others
`content:check` names the missing file).

### Who made it

No Kenney or Quaternius pieces any more, in the whole game (owner, 2026-12-22): a gap gets a modular piece of our own.
Saved maps and the game itself still use the ones that ship, so `content/legacy-packs.json` lists every shipped file by
the two, by pack: 695 on 2026-12-23 (544 props, 50 character files, 46 weapon, vehicle, turret and projectile models,
37 sounds, 6 creatures, 6 city and 6 Neon files).

- **The rule** (`tools/content/legacy-packs.mjs`, part of the content check): a shipped file by either that isn't on the
  list fails, and so does an entry whose file no longer ships. The two names are looked for, in any case, in every field
  of the file's provenance line and of its pack's record (`content/props/<pack>.json`, `models.json`, `sounds.json`,
  `packs.json` …), and in its licence's text, so a second creator field or a renamed pack doesn't get past it.
- **The list only shrinks.** When a file goes, take its line off, lower the count in
  `tools/content/test/legacy-packs.test.mjs` and run `pnpm content:rebuild`. Only the owner may add to it.
- **Nobody places one anew.** The 544 props have no card in MapMaker's palette, so its searches, favourites and recent
  pieces don't bring one back; the inspector's Model list and "Replace all" don't offer one, and a step list run without
  the browser stops at one with the reason (`MapActions.placeProp`). They read the list through the table it writes,
  `packages/shared/src/content/legacyPacks.generated.ts` (`RETIRED_PROPS`, `editor/paletteCatalog.ts`). A map that has one
  opens, draws, plays, saves and copies it as before.
- **Nor one of the 11 tiles drawn with a model on the list** (2026-12-25: Brownstone, Midrise, Office Block, City Street,
  City Crossroads and Neon Megacity's six): no card, not in the tile inspector's Type list but for the tile's own, in no
  Style Pack, refused in a step list. The same tool finds them (`model` in `content/tiles/*.json`) and writes them beside
  the props (`LEGACY_PACK_TILES`), so a tile that gets a model of ours is offered again with nothing else to change.
- **Known exceptions, until a piece of ours stands in the old one's place.** An old piece still gets onto a map anew by
  - 14 stock set pieces that hold some, placed whole or taken apart with "Explode to tiles": Concrete Frame, Crossroads
    Plaza, Dorm Bay End (as a washroom), Dorm Corner Bay, Dorm Entry Bay, Dorm Office Bay, Gym Front, Hall Centre,
    Loading Dock, Pool Locker Wing, Power Core Hall, Reactor Room, Refectory Bay and Server Vault. What each holds is
    listed in `packages/client/test/retiredProps.test.ts`, which fails when another set piece names one;
  - copying, pasting or duplicating what a map has already, and a player's own saved set piece that holds some
    (`packages/shared/test/legacyPieces.test.ts`).
- Quaternius's own licence (QAL, the Bestiary creatures) is accepted only for creatures on the list.

`node tools/content/build.mjs --check --files` checks the shipped files alone (who made each, its licence, size and
budget) in a few seconds, without the data tables' own checks.

## 5. In-house tools to build

These are tools for the team's artists and designers. The player-facing creation tools are MapMaker itself (PHASE1.md).

| Tool | Purpose | When |
|---|---|---|
| ContentRegistry + pack loader | Single source of content truth for client/server/editor | With M2 (weapons as data) |
| `content:build` / `content:check` | Optimise, budget-check, provenance-check in CI | M2 |
| Asset viewer (dev page in the client) | Inspect any asset: LODs, wireframe, sockets, budgets | M2 |
| `RIG_STANDARD.md` + Blender export preset | One skeleton per body family; one-click compliant export | Before M5 |
| Character viewer + roster wall | Animation playback, silhouette mode, side-by-side readability | M5 |
| Kit viewer | Theme art over tile collision; port/doorway clearance overlay | First art theme |
| `ASSET_SOURCES.md` (built by script) | Licence/attribution ledger built from provenance fields | M2, CI-maintained |

## 6. Roles and review

- **Content owner** per pack approves additions.
- **Originality reviewer** signs both character gates (a second person, not the author).
- **Readability review** at each roster-wall milestone (CHARACTERS_BOTS_V2 §31).
- CI is the performance and compliance gatekeeper. Humans handle taste, readability and originality.
