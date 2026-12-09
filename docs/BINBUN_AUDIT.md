# BinBun VFX audit (2026-12-09)

Audit and proposal only: no game code or content changed. Branch `wip/binbun-audit`.

The owner, 2026-12-09: "there are some amazing vfx we could have been using all along but it seems we made some in
house instead or just reuse the same ones... we have fire, portals, acid/gas clouds, purple goo...".

**In short: the game plays 58 of the 302 effects in the twelve packs.** Poison, Portal, Smoke and Magic Area each
play one effect. Fire VFX plays two of its 32. The purple goo, the acid puddles and areas, the oval and round portals
and the fireballs and trails are all in packs the owner has bought, and none of them is used.

| Pack (content/vfx.json id) | Effects | Used in game | Unused |
|---|---:|---:|---:|
| Muzzle Flash (`binbun-muzzle-flash`) | 24 | 10 | 14 |
| Stylized Hit FX (`binbun-hit-fx`) | 28 | 15 | 13 |
| Explosion FX (`binbun-explosion-fx`) | 16 | 9 | 7 |
| Electric FX (`binbun-electric-fx`) | 18 | 5 | 13 |
| Stylized Flame FX (`binbun-flame-fx`) | 30 | 5 (+2 shipped, unreferenced) | 25 |
| Fire VFX (`binbun-fire-vfx`) | 32 | 2 | 30 |
| Poison VFX (`binbun-poison-vfx`) | 30 | 1 | 29 |
| Smoke VFX (`binbun-smoke-vfx`) | 24 | 1 | 23 |
| Loot VFX (`binbun-loot-vfx`) | 12 | 4 | 8 |
| Portal VFX (`binbun-portal-vfx`) | 34 | 1 | 33 |
| Magic Area VFX (`binbun-magic-area-vfx`) | 36 | 1 | 35 |
| Stylized Status FX (`binbun-status-fx`) | 18 | 4 | 14 |
| **Total** | **302** | **58** | **244** |

"Used" means that `content/vfx.json` `map` names the effect, which makes `tools/content/prepare-vfx.mjs` ship it.
Code never names an effect directly (`fxMap.ts` reads the map). Flame FX's `vfx_basic_candle_02` and
`vfx_basic_fire_02` are still in `public/vfx/flame_fx.json`, but nothing names them: they are left over from an older
map and go at the next export of that pack.

## How this was made

- **Inventory.** The raw packs are not in the repo (`assets-src/binbun-*` hold only licence files), so the full
  lists come from the owner's Drive zips (the same files the docs name: `fx/PoisonVFX.zip`, `fx/PortalVFXFull.zip`,
  `FireVFX.zip` …). They were unzipped in a scratch folder and never committed. A scratch copy of `prepare-vfx.mjs`
  exported **every** effect of eleven packs (Muzzle Flash is already fully shipped) into a scratch folder. The game's
  `public/vfx` and the locks were not touched.
- **Pictures.** A throwaway Vite page (not committed) played each effect through the game's own player
  (`game/godotVfx.ts`, `GodotVfx.start` / `play`, high quality, seeded draws) under the world grade
  (`applyWorldGrade`, as in a match). The scene is a grey checker ground, a daylight sky colour and a 1.8 m capsule
  for scale. Rendering was headless Chrome with SwiftShader at 480x360. A lasting effect is shown after 2.5-4 s (a
  portal after its 2.5 s open), a one-shot at 0.25 s. The fire trail moved on a 1.2 m circle while it was shot. The
  pictures show shape, colour and size, not frame rate.
- **What the player can't draw yet.** Of the 278 effects exported (every pack but Muzzle Flash), 256 play with the
  shaders `godotVfx.ts` already ports. The 22 that need a new port (19 from Fire VFX, 3 from Status FX), and the
  other gaps:
  - Fire VFX's `fire_area_01-08` and `fire_forcefield_01-04` use their own mesh shaders and draw nothing today.
  - The fire balls' core meshes have no port either: the sheet shows only their particles.
  - Status FX's heal, nature and sleep auras (`heal_particle`, `texture_particle`, `sleep_particle`) draw nothing.
  - Magic Area's `pulse_area_*` and `basic_area_05/06` show their square quad: that shader needs work.
  - Portals' `StencilMesh` is left out, as the game already does.

Pictures (each tile is named by its effect; a yellow name marks one the game plays):

| Sheet | What it shows |
|---|---|
| `docs/pictures/binbun-audit-poison.jpg` | All 30 Poison VFX: area, bubble, cloud, puddle, stink in 01 green, 02 yellow-green, 03 purple, 04 magenta, 05 grey |
| `docs/pictures/binbun-audit-portal.jpg` | All 34 portals: rectangular gates, ovals and rounds in 11 looks, plus the plain one |
| `docs/pictures/binbun-audit-fire.jpg` | Fire VFX: 11 fires, 7 fire balls, candle, trail (the area and forcefield effects need ports, see above) |
| `docs/pictures/binbun-audit-flame.jpg` | All 30 Flame FX: fire, bonfire and two candles in basic, cold, green, light, purple and void |
| `docs/pictures/binbun-audit-smoke.jpg` | All 24 Smoke VFX columns |
| `docs/pictures/binbun-audit-magic-area.jpg` | All 36 Magic Area VFX: basic, lift, pillar, pulse, rim, ripple in six colours |
| `docs/pictures/binbun-audit-loot.jpg` | All 12 Loot VFX: ground and floating, six rarities |
| `docs/pictures/binbun-audit-status.jpg` | All 18 Status FX auras on the capsule |
| `docs/pictures/binbun-audit-hit-explosion-electric.jpg` | The 33 unused Hit, Explosion and Electric effects |

What the sheets show:
- **Poison.** The purple goo the owner means is real: `poison_puddle_vfx_03/04`, `poison_area_vfx_03/04`,
  `poison_bubble_vfx_03/04` and `poison_cloud_vfx_03/04` are magenta and purple versions of the green ones. Puddles and
  areas read clearly from 5 m. The stink columns are faint in daylight.
- **Portals.** The eight coloured looks (01-08) and the three special ones (09 white rim on violet, 10 amber on
  dark, 11 dark rim on cyan) are strong and distinct in every shape.
- **Fire.** In our renderer the fire balls are flat orange blobs: their glowing core is missing until its shader is
  ported.
- **Flame FX bonfires.** Big and soft, much wider than the capsule.
- **Smoke VFX.** Dark fire smoke only. Nothing in it suits a white smoke grenade.
- **Magic Area.** The pillars, `basic_06` and `pillar_06` (white) are very bright: they would need the Reduce
  flashing calm.

## Inventory and use, per pack

Effects that play for something unrelated to their look, or for several unrelated things, are marked **reused**.

### Poison VFX (30; 1 used)

| Effect | Used where | Notes |
|---|---|---|
| poison_cloud_vfx_01 | `lasting.cloud.toxic`: the toxic zones of the Acid Blaster (Bubble Blaster) and the gas grenade (arsenalVisuals.ts ZoneVisuals) | Drawn over an in-house dome (a flattened sphere at 0.22 alpha, kept fainter under the cloud) |
| poison_cloud_vfx_02-05 | unused | 02 yellow-green, 03/04 purple-magenta, 05 grey |
| poison_puddle_vfx_01-05 | unused | A glowing puddle, splashes on its rim, bubbles rising; 24 particles. 03/04 are the purple goo |
| poison_area_vfx_01-05 | unused | A wider ground patch with a rim of splats and bubbles; 16 particles; a `oneshot` animation too |
| poison_bubble_vfx_01-05 | unused | One bubbling blob (a "travelling orb" look); 16 particles |
| stink_big_vfx_01-05, stink_small_vfx_01-05 | unused | Thin rising wisps, faint in daylight |

In house instead: the **goo zone** (Goo Gun) is only its wrapped splat (splatDecals.ts, look `goo`), with no pack
effect. The **goo blob, acid bubble and flame puff in flight** are plain instanced spheres (arsenalVisuals.ts
`sharedShape`). The **goo splash** is Hit FX `vfx_hit_01` tinted pink, and the **acid splash** is `vfx_impact_06`
tinted green (both reused, see Hit FX).

### Portal VFX (34; 1 used)

| Effect | Used where | Notes |
|---|---|---|
| gate_portal_vfx_01 | `lasting.portal`: every MapMaker Portal Pair (scenarioVisuals.ts), tinted to the pair's colour, stretched to its size | The one rectangular look is used for every portal and every colour |
| gate_portal_vfx_02-11 | unused | Rectangular, 2.5 x 3.5 m: 02 yellow/pink, 03 violet, 04 blue/plum, 05 green, 06 mint/teal, 07 yellow/green, 08 peach/teal, 09 white/violet, 10 amber/dark, 11 dark/cyan |
| oval_portal_vfx_01-11 | unused | The same 11 looks as ovals, 2 x 3 m |
| portal_vfx_01-11 | unused | The same 11 looks as rounds, 2.5 m |
| simple_portal_vfx | unused | A plain grey ring |

In house instead: the **painted spiral** (`swirl: 'painted'`, for a dark portal such as Pantry Raid's mouse holes),
and the **singularity zone** (black sphere, violet torus, faint field sphere), which `portal_vfx_11` or
`portal_vfx_09` would suit. The **teleport moment** (`gameplay.portal`) is Hit FX `vfx_impact_07`, reused.

### Fire VFX (32; 2 used)

| Effect | Used where | Notes |
|---|---|---|
| fire_05 | `map.fire.look` (the burning patches' flame noise), `lasting.fire.zone`, `fire.trap` (flame trap), `flame.brazier` | **Reused** for four things (it is the "wide fire") |
| fire_09 | `lasting.fire.vehicle`, `fire.wreck`, `flame.torch` | **Reused** for three things (the "tall fire") |
| fire_01-04, 06-08, 10, 11 | unused | Fires of other shapes: 02 a big column, 07 a thin jet, 08 a low ground fire, 10 a wide low fire |
| fire_ball_01-07 | unused | Fireballs: a core mesh, flame particles and a smoke tail; 16-40 particles. The core needs a shader port |
| fire_trail | unused | A trail of flame puffs behind a moving point; 24 particles |
| fire_area_01-08 | unused | Burning ground rings and patches (the reference shots' scorch rings); one mesh each, needs a shader port |
| fire_forcefield_01-04 | unused | A dome of fire; one mesh each, needs a shader port |
| fire_candle | unused | Flame FX candles are used instead |

In house instead: the **burning patches** (patchFire.ts: tongue cards in fire_05's noise, an ember glow, smoke and
embers). The owner asked for this look on 2026-12-06/07, and it stays. The **flamethrower's puffs** are orange
spheres, and its **splash** is Hit FX `vfx_impact_05` tinted orange (reused). The **molotov** has no flame in flight
(a mesh with an orange rag sphere).

### Stylized Flame FX (30; 5 used)

| Effect | Used where | Notes |
|---|---|---|
| vfx_basic_fire_01 | `lasting.fire.flare`: the flare in flight and where it sticks | |
| vfx_basic_bonfire | `lasting.flame.campfire` (prop flames) | |
| vfx_basic_candle_01 | `lasting.flame.candle` (prop flames) | |
| vfx_purple_fire_02 | `lasting.aura.damage`: the damage powerup's aura | **Reused**: a fire on a player who isn't burning, next to Status FX's burn aura |
| vfx_cold_fire_02 | `lasting.aura.speed`: the speed powerup's aura | **Reused**, as above |
| vfx_basic_candle_02, vfx_basic_fire_02 | shipped, nothing names them | Dead weight in flame_fx.json |
| cold, green, light, purple, void: bonfire, candle_01/02, fire_01/02 (the rest) | unused | Five more colours of every fire: cold pink, green, cyan-white, lavender, inky void |

### Smoke VFX (24; 1 used)

| Effect | Used where | Notes |
|---|---|---|
| smoke_thin_vfx_01 | `lasting.smoke.wreck` (damaged and wrecked vehicles, prop flames' smoke), `smoke.flare` (tinted red) | **Reused**, for a red flare signal and black wreck smoke |
| smoke_thin_vfx_02-08, smoke_vfx_01-08, smoke_big_vfx_01-08 | unused | All dark columns; the big ones are three to four times taller |

In house instead: the **smoke grenade's** white cloud (arsenalVisuals.ts, thin-instanced puffs) and the **blast
plumes** (blastMarks.ts). Both are right as they are: the pack has only dark smoke.

### Magic Area VFX (36; 1 used)

| Effect | Used where | Notes |
|---|---|---|
| lift_area_vfx_02 | `lasting.pad`: every jump pad's column (with in-house chevrons and rings, `padChevrons`) | |
| basic_area_vfx_01-06 | unused | A soft ring and a low wall of light. 05/06 show their quad (port work) |
| lift_area_vfx_01, 03-06 | unused | The lift column in yellow, white, amber, green, pearl |
| pillar_area_vfx_01-06 | unused | A tall beam of light from a ring. Bright: 06 is a white-out up close |
| pulse_area_vfx_01-06 | unused | Shows its square quad today: needs port work |
| rim_area_vfx_01-06 | unused | A glowing ring on the ground with soft flames off its rim |
| ripple_area_vfx_01-06 | unused | Rings rippling outward |

In house instead: the **King of the Hill hill** (flagVisuals.ts: a translucent disc and a glowing rim), the **bomb
sites and rescue zones** (painted markings), the **gravity zone column** (scenarioVisuals.ts `gravityColumn`) and the
**spawn shield** (Electric FX ball, reused). The **jump pad launch** moment (`gameplay.pad`) is Hit FX
`vfx_impact_04`, reused.

### Loot VFX (12; 4 used)

| Effect | Used where | Notes |
|---|---|---|
| ground_loot_vfx_legendary | `lasting.loot.weapon` (gold) | Parts skipped: pillars, ring 2, flare 2, shapes |
| ground_loot_vfx_uncommon | `lasting.loot.health` (green) | |
| ground_loot_vfx_rare | `lasting.loot.armor` (tinted blue) | |
| ground_loot_vfx_common | `lasting.loot.ammo` (pale) | |
| ground_loot_vfx_epic, ground_loot_vfx_mythic | unused | Pink-violet and red-pink, the two strongest |
| loot_vfx_common … mythic (6 floating) | unused | The same glows round an item in the air |

Powerups, throwables, jetpacks, gliders and UAV pickups have no glow (lootGlow.ts covers weapon, health, armor and
ammo only).

### Stylized Status FX (18; 4 used)

| Effect | Used where | Notes |
|---|---|---|
| vfx_status_flame | `status.burn` | |
| vfx_status_poison | `status.poison` | |
| vfx_status_rot | `status.slow` (goo), tinted pink | A rot aura recoloured for goo |
| vfx_status_ice | `status.chill`, and frozen | Frozen keeps the in-house ice block under it |
| vfx_status_shard, vfx_status_shatter | unused | Cyan crystal shell; a burst of white shards |
| vfx_status_heal | unused | Needs `heal_particle` ported |
| vfx_status_divine, glow, magic, gem, dark, void, purple, green, water | unused | Auras in many colours |
| vfx_status_nature, vfx_status_sleep | unused | Need their particle shaders ported |

### Stylized Hit FX (28; 15 used)

| Effect | Used where | Notes |
|---|---|---|
| vfx_strike_01 | metal, sheet metal and armor impact accents; zipline | **Reused** |
| vfx_strike_02 | water impact accent; generic pickup | **Reused** |
| vfx_strike_03 | flesh impact accent; health pickup | **Reused** |
| vfx_strike_04 | armor pickup (blue) | |
| vfx_hit_01 | melee hit; weapon pickup; Goo Gun splash (pink) | **Reused** for three unrelated things |
| vfx_hit_02 | melee alt | |
| vfx_hit_05 | armor break | |
| vfx_hit_07 | powerup pickup | |
| vfx_impact_03 | spawn | |
| vfx_impact_04 | plasma explosion; jump pad launch; default small splash | **Reused** |
| vfx_impact_05 | flare explosion; spirit "blood"; flamethrower splash (orange) | **Reused** |
| vfx_impact_06 | trap trigger; Acid Blaster splash (green) | **Reused** |
| vfx_impact_07 | portal teleport; Singularity splash (violet) | **Reused** |
| vfx_big_impact_01 | railgun impact; heavy hit on a body | **Reused** |
| vfx_big_impact_02 | kill streak burst (gold) | |
| vfx_big_impact_03-08, vfx_hit_03/04/06/08, vfx_impact_01/02/08 | unused | Mostly white flash cards (bright) |

### Explosion FX (16; 9 used)

| Effect | Used where |
|---|---|
| vfx_ground_explosion_01 | grenade, default |
| vfx_ground_explosion_02 | trap |
| vfx_ground_explosion_03 | rocket, swarm |
| vfx_ground_explosion_04 | tank cannon, vehicle |
| vfx_burst_explosion_01 | disc, ammo box |
| vfx_burst_explosion_02 | plasma orb, vortex grenade (violet) |
| vfx_burst_explosion_03 | barrel |
| vfx_air_explosion_01 | air bursts |
| vfx_nuke_explosion_01 | bomb |
| vfx_air_explosion_00/02/03/04, vfx_burst_explosion_04, vfx_ground_explosion_00, vfx_nuke_explosion_02 | unused (bright, white-cored; nuke 02 is a white dome) |

### Electric FX (18; 5 used)

| Effect | Used where | Notes |
|---|---|---|
| vfx_zap_lightning_01 | Arc Caster bolts; electric fences | |
| vfx_zap_lightning_04 | arc sentry bolts | |
| vfx_impact_lightning_01 | arc and fence crackle; shock trap; robot "oil blood" sparks | **Reused** |
| vfx_impact_lightning_04 | arc sentry crackle | |
| vfx_ball_lightning_04 | arc sentry charge; spawn protection shield | **Reused**: a lightning ball as a spawn shield |
| ball_lightning_01-03, ball_plasma_01/02, impact_lightning_02/03, impact_plasma_01/02, zap_lightning_02/03, zap_plasma_01/02 | unused | Plasma balls and zaps in orange and green |

### Muzzle Flash (24; 10 used)

All 24 are shipped in the atlas. The ten used: `short_flash_01/03/04`, `muzzle_flash_01/02/05`, `big_flash_01/04/06`,
`wide_flash_01`. The other 14 (`big_flash_02/03/05`, `muzzle_flash_03/04/06`, `short_flash_02/05/06`,
`wide_flash_02-06`) are free variety for weapons that share a family's flash. Low priority: a flash lasts a frame or
two.

### Other BinBun packs on the owner's Drive (not in the twelve)

Battle FX, Dark Magic FX, Elemental Magic FX, Frosted Glass FX, Ice VFX, Magic Orbs VFX, Beam VFX, Magic Projectiles
VFX and Card FX are also in the Drive's fx folder. Impact VFX was evaluated and turned down (docs/LOOK.md, "Fire VFX
and smooth smoke"). They are not audited here. Magic Orbs, Magic Projectiles and Ice look like the next ones to open
for rounds in flight and freezing.

## Proposal: pairings, by what a player would notice most

Rules every pairing keeps:
- **Cheap streams.** The Goo Gun and Flamethrower keep the small-splash rule (docs/LOOK.md "Small splashes",
  shared `sim/smallSplash.ts`): no per-hit explosion and no per-hit lasting effect. A new look goes on the **zone**
  (one lasting effect per zone, in the lasting places by graphics quality: Low 4, Medium 10, High 16, nearest first,
  with lastingFx.ts's hold) or on the **round in flight** (only a few at once). Where no place is free, the current
  look stands in, as it does today.
- **Data, not code per map.** Each pairing is a `content/vfx.json` `map` entry (and a pack's effects exported by
  `prepare-vfx.mjs`). Map-facing choices (portal shape and look, area colour, fire colour) are optional fields on
  existing MapMaker palette pieces, shown in their inspector, so any map can use them. Nothing is built for one map.
- **Reduce flashing.** Lasting effects take the existing calm (`steady` / `slow`, level capped, eased in). Anything
  new and bright (pillars, white portal 09, fireball cores, plasma) gets a moment in the flicker check (`FLASHING_PARTS`
  in e2e/run.mjs) before it lands. No white-out: `pillar_area_06`, `basic_area_06` and the white Hit and Explosion
  cards are left out or dimmed.

| # | Pairing | Pack effects | Effort | Perf note |
|---|---|---|---|---|
| 1 | **Goo Gun: a purple goo puddle on its zone.** Each goo zone plays `poison_puddle_vfx_03` (purple) over its wrapped splat while the zone lasts; the splat stays as the shape under it. The goo splash becomes `poison_area_vfx_03`'s `oneshot` animation, in place of the tinted `vfx_hit_01` (which stays the melee hit). | poison_puddle_vfx_03, poison_area_vfx_03 | S | One lasting place per zone, nearest first; zones that find no place keep the splat alone. 24 particles a puddle. The splash stays merged (one per shooter every 120 ms) and minor. |
| 2 | **Acid Blaster and gas grenade: the green puddle and area under the cloud.** Toxic zones play `poison_area_vfx_01` on the ground (it shows the reach) under the cloud they have now. The in-house dome goes (it is only there to show the reach). The acid splash becomes `poison_puddle_vfx_01`'s `oneshot`. | poison_area_vfx_01, poison_puddle_vfx_01 | S | One more lasting place per toxic zone (cloud plus area: two), so on Low only the nearest zone gets both. The dome mesh is gone. |
| 3 | **Portals: shape and look in MapMaker.** The Portal Pair gets two optional fields: `shape` (gate, oval, round) and `look` (01-11, or "tint" for the pair's own colour, today's behaviour). This is like `swirl`: optional, so no format bump, and an older client draws the gate. The 8 coloured looks match the reference shots. 11 (dark rim on cyan) is a better dark hole than the painted spiral. The teleport moment uses the portal's own `close`/`open` animation in place of the reused `vfx_impact_07`. | gate/oval/portal_vfx_01-11 | M | The same cost as today (one fixture place per portal); the JSON grows from 8 KB to about 270 KB, loaded only on maps with portals. |
| 4 | **Singularity Cannon: a void portal for its zone.** The singularity's well plays `portal_vfx_11` laid flat (or `portal_vfx_09`, violet), with the void bonfire (`vfx_void_bonfire`) at small scale for the pull, in place of the in-house sphere and torus. | portal_vfx_11 or 09, vfx_void_fire_02 | S | 1-2 lasting places a zone; one zone at a time per shooter. |
| 5 | **Flamethrower, flare and incendiaries: fire in flight and on the ground.** One `fire_trail` follows **each shooter's stream** (one lasting place for the stream, not per puff), and the puffs stay instanced spheres under it. Flare rounds and molotovs in flight carry `fire_ball_02` (16 particles). Fire zones and flame traps get a burning ring under them (`fire_area_01-04`: the scorch rings in the reference shots). Fire areas and the fireball core **need shader ports** (`fire_area_01`, `fire_ball_*` in godotVfx.ts). The burning patches keep their tongue cards (the owner's choice, 2026-12-06/07). | fire_trail, fire_ball_02/06, fire_area_01-04 | M (L with the ports) | One trail per shooter, not per puff; fireballs only on the few rounds in flight; areas take the fire zone's existing place (draw the area in place of fire_05 at a distance). The small-splash rule is unchanged. |
| 6 | **Status: frozen, healing and powerups.** Frozen plays `vfx_status_shard` (a crystal shell) in place of the in-house ice block (keep the block as the fallback with no place). Medic healing, the sentry dispenser and the regen powerup play `vfx_status_heal` (port `heal_particle`). Powerup auras move off Flame FX fires, which read as "on fire": damage `vfx_status_dark` or `purple`, speed `vfx_status_glow`, the other six powerups (overdrive, regen, rapid, phantom, vampire, moon) each a Status FX aura of their own. | vfx_status_shard, heal, dark, glow, magic, divine, void, water | M | Status auras already have their own cap (STATUS_FX_MAX 3, within 40 m). Powerup auras share the lasting places, as today. |
| 7 | **Pickups and loot.** Powerups get `ground_loot_vfx_mythic` (red-pink); throwables, jetpacks, gliders and UAVs get `ground_loot_vfx_epic` (violet), so every pickup on the floor has a glow. Dropped weapons in the air (thrown, falling) use the floating `loot_vfx_*` of their rarity until they land. Remember the 2026-11-13 finding: the rings are faint on bright floors, so test them on sand and snow. | ground_loot_vfx_epic, mythic, loot_vfx_* | S | `decor` places, as the loot glows already are: nearest few, dropped first. |
| 8 | **Objectives and MapMaker areas.** King of the Hill's hill plays `rim_area_vfx_*` in the holder's colour (in place of the in-house disc and rim); bomb sites `ripple_area_vfx_04` (amber); rescue and extraction `pillar_area_vfx_05` (green, dimmed); spawn protection `rim_area_vfx_02` under the player in place of the reused lightning ball; the gravity zone column `lift_area_vfx_01-06` by its strength. A MapMaker **Area of light** palette piece (shape: basic, lift, pillar, rim, ripple; colour 1-6) lets map makers mark anything. | rim, ripple, pillar, lift area 01-06 | M | Fixture places (like pads and portals). Pillars are bright: dim them with Reduce flashing on and leave the white 06 out. |
| 9 | **Coloured fire as a MapMaker choice.** Braziers, torches, campfires and candles (prop flames and the fire palette pieces) get an optional `flame` colour: basic, cold, green, light, purple, void (Flame FX has all four sizes in all six). Green and void fires fit toxic and void maps, and cold blue fits an ice map. | Flame FX's 25 unused | S | Same cost as today's prop flames (`decor`). |
| 10 | **Smoke variety on vehicles and big fires.** A burning vehicle plays `smoke_big_vfx_01` (the tall column) in place of `smoke_thin_vfx_01`; a wreck keeps the thin one; the flare's red signal smoke moves to `smoke_vfx_01` (tinted) so it isn't the wreck's column recoloured. | smoke_big_vfx_01, smoke_vfx_01 | S | Same places; 48 particles a column (as thin). |
| 11 | **Plasma weapons get plasma.** The Plasma Rifle's bolt impact and the speeder guns use `vfx_impact_plasma_01/02` in place of the reused `vfx_impact_04` (which stays the jump pad's launch only if #8 doesn't replace it); the plasma orb in flight carries `vfx_ball_plasma_01`. | impact_plasma_01/02, ball_plasma_01 | S | Small splashes stay merged and minor; one ball per orb in flight. |
| 12 | **Fewer reused hits.** Give the moments that share a Hit FX effect their own: flesh accent `vfx_impact_01` (a dark burst, not the health pickup's strike), water accent `vfx_impact_02`, zipline `vfx_hit_03`, and the trap trigger its trap's own (electric for shock, `fire_ball_02` burst for flames). | hit_03, impact_01/02 | S | The same counts as today. |
| 13 | **Explosion variety.** Small grenades use `vfx_ground_explosion_00`, and vehicles `vfx_burst_explosion_04`, so a vehicle death no longer looks like a tank shell. The air 02-04 bursts are for future air weapons. | ground_explosion_00, burst_explosion_04 | S | Blasts already take the Reduce flashing calm (`blastStrength`); nuke 02 stays out (a white dome). |
| 14 | **Muzzle flash variety.** Weapons that share a family's flash pick one of the 14 unused ones (`view.muzzle`). | muzzle flashes | S | None (already in the atlas). |

### Order and first step

1-3 are what a player sees most: the Goo Gun's purple puddle, acid zones that look like acid, and portals in their
real colours and shapes. All three need only the export (`content/vfx.json` map entries, then `prepare-vfx.mjs`) and
a few lines where the zone or portal already asks for its lasting effect. 5 and 6 need shader ports first. Those
ports are worth doing once for the pack (`fire_area_01`, `fire_ball_*`, `heal_particle`, the pulse area): they also
unlock the forcefields and the other auras.

Before any of it lands: pictures in a match (St. John's, Crossroads, the coverage map) from the top, from inside and
at each level of detail; the flicker flows with a moment for each new bright effect; and `perf:budget` with the new
effects in view (the 2026-11-13 checks found it never has a lasting effect in view).
