# Audio

**Status:** first audio pass (October 2026), then the Sonniss passes (2026-11-22; pass 3, 2026-11-23: the picker filled and the sci-fi guns recorded), then sound pass 2 (2026-11-28: active sounds, grenade bounces, recorded engines, ambience beds; [below](#sound-pass-2-loops-bounces-engines-ambience-2026-11-28)), then Sonniss pass 4 (2026-11-29: every remaining file of the Drive's selection in the picker, [below](#sonniss-pass-4-every-file-in-the-picker-2026-11-29)). Every shipped sound is **CC0** (Kenney, and a few Freesound recordings by named authors), **synthesised by our own code**, or **recorded, from the Sonniss GDC Game Audio Bundles** (royalty free, no credit needed; [below](#recorded-sounds-from-the-sonniss-bundles)). The one exception is **the owner's own music and announcer** (2026-11-18): tracks and lines the owner made themself through Artlist, which the owner cleared for the game (owner, 2026-11-17: shipped inside the game only, never as separate downloads; [`AUDIO_MUSIC_ANNOUNCER_PLAN.md`](AUDIO_MUSIC_ANNOUNCER_PLAN.md)). Artlist's stock catalog stays excluded; see [`ASSET_SOURCES.md`](ASSET_SOURCES.md).

## Where sounds come from

| Group | Source | Sounds |
|---|---|---|
| Weapon fire | **Sonniss recordings** (everyday guns) and the **in-house synthesiser** (`packages/client/src/audio/synth.ts`) | recorded: pistol, rifle, SMG, shotgun, sniper, heavy, revolver, the melee swing, dry fire, reloads and the weapon switch, and (pass 3) plasma, pulse, railgun, arc, vortex, disc, goo, nail, the grenade launcher and rockets; synthesised still: laser, freeze, flame, bubble, flare, swarm and flak ([pass 3](#pass-3-the-picker-filled-and-the-sci-fi-guns-recorded-2026-11-23)) |
| Recorded (Sonniss) | Sonniss GDC bundles 2015-2020, 2026 | explosions and their debris, vehicle crashes, bullet impacts on stone, wood, metal, soft ground and glass, glass, wall and crate breaks, deaths (body falls), landing, footsteps, doors, rain and wind, splashes, the low-health heartbeat, the alarm cue, and `pad.launch` (a jump pad throwing someone) |
| Explosions | Kenney Sci-Fi Sounds (CC0) and the Sonniss recordings | layered since 2026-11-29: a near crack and body, a far rumble delayed by distance, a room echo indoors and debris after big blasts ([below](#layered-explosions-2026-11-29)); a vehicle blowing up adds `explosion.vehicle` (the same booms pitched down) and a metal crash |
| Vehicle crashes | Kenney Impact Sounds (CC0) | `vehicle.crash`: heavy metal and plate impacts for rams and run-overs, louder the harder the hit |
| Weather | synthesised (`rain` and `wind` recipes) | `weather.rain` (a hiss of high noise with a patter of drop ticks) and `weather.wind` (low noise swelling in gusts, a faint whistle): 2.4 s copies faded at both ends, one every 1.2 s while it rains or blows, unpositioned, louder with the weather (`game/weatherAudio.ts`); under a roof the rain is quieter. Our own code (no recordings), so no licence to record |
| Vehicle engines | **Freesound CC0 recordings, looped** (sound pass 2, [below](#sound-pass-2-loops-bounces-engines-ambience-2026-11-28)) | `vehicle.engine.car`, `.heavy`, `.hover`, `.flyer`: one seamless loop per vehicle while anyone rides, pitched and levelled by speed; yours round you, the nearest two others from where they are (the synthesised `engine` recipe is no longer used) |
| Active sounds, grenade bounces, ambience beds | **Freesound CC0 recordings** (sound pass 2) | `loop.*` (fire, gas, smoke, gravity pull, flare) while a zone or a burning flare lasts; `bounce.*` by surface; `ambience.*`, a quiet bed per map |
| Clocks, flags and birds | **Freesound CC0 recordings** and the synthesiser ([below](#clocks-flags-and-birds-2026-12-27)) | `place.clock` (synthesised), `loop.flag`, `place.bird.*`: by what stands on the map |
| Near misses | **Freesound CC0 recordings** (sound pass 3, [below](#near-misses-2026-12-27)) | `bullet.crack`, `bullet.flyby`: a round going by your head; `bullet.snap`, `bullet.thup`, `bullet.ricochet`: one landing beside you |
| Impacts, bodies, footsteps, landing | Kenney Impact Sounds (CC0) | bullet hits on walls, deaths, concrete footsteps, the low thud under body hits |
| Hits on players (flesh) | Freesound CC0: magnuswaker, modusmogulus, Pablobd, gprosser | `impact.body`, `impact.heavy` (45+ damage), `blood.splat` on kills; see [`PHYSICS_FX.md`](PHYSICS_FX.md). Under spawn protection none of them: `impact.energy` ([`GUNPLAY_SPEC.md`](GUNPLAY_SPEC.md) §21) |
| Reload, weapon raise, knife hits, ammo/weapon pickups | Kenney RPG Audio (CC0) | metal click/latch, belt handling, knife slices, coins |
| Hits you land | synthesised (`hitmark`, `hithead`, `hitarmor` recipes) | a tick for the body, a chime for the head, a clank for armour, and a hollow ping off a shield (the other two at other speeds); one sound a shot, none under a kill ([`GUNPLAY_SPEC.md`](GUNPLAY_SPEC.md), section 21) |
| Kill confirm, health pickup | Kenney Interface Sounds (CC0) | |
| Armor and powerup pickups | Kenney Impact / Sci-Fi Sounds (CC0) | |
| Prize bubbles found (collectables) | in-house synthesiser (`bubble`, the Acid Blaster's "Bubble: synthesised") | `pickup.prize`, a little higher (rate 1.15), heard near the bubble (owner, 2026-12-01) |
| Announcer | **The owner's own lines** (72 shipped, 70 in use: two switched off, see [`AUDIO_MUSIC_ANNOUNCER_PLAN.md`](AUDIO_MUSIC_ANNOUNCER_PLAN.md); `content/owner-audio.json`, made by the owner, owned) and Kenney Voiceover Pack: Fighter (CC0) | the owner's lines on the conditions in [`AUDIO_MUSIC_ANNOUNCER_PLAN.md`](AUDIO_MUSIC_ANNOUNCER_PLAN.md); Kenney's "You win", "You lose" and "Tie" (no owner line for them), and "Fight!" / "Multi kill" while an owner line isn't loaded |
| Music | **The owner's own tracks** (`content/owner-audio.json`, owned) | five on the main menu, Match Setup and lobbies, five in MapMaker; none in a match |
| Scenario (M3) | Kenney Sci-Fi / Impact / Interface (CC0) + synthesiser | doors, button press and refusal, spike/crusher/laser traps, crate and wall breaks, chime/buzzer cues, objective and message chimes; synthesised flame roar, mine warning beep and alarm siren |
| Glass and water | Kenney Impact Sounds (CC0) + synthesiser | `break.glass` when a pane shatters; synthesised `glass.crack` (a bright tick and short ring) when bulletproof glass takes a hit, and `water.splash` (a falling "bloop" under filtered spray) when someone or something goes into water |

The synthesiser is ordinary signal processing written by us, in the same spirit as the procedural map materials. Each weapon is a recipe of layers (supersonic crack, filtered noise body, low "thump" sweep, room tail, mechanical clicks, echoes), rendered at load time with fixed seeds, so it always sounds the same. It is a stand-in for recorded gunshots: when we get CC0 recordings (Sonniss GDC bundles, Freesound CC0, our own foley), switch that sound's entry in `content/sounds.json` from `synth` to file variants. No code changes.

The cloud development environment could not reach Freesound, OpenGameArt, itch.io creator pages or Sonniss when the first pass was made; the owner put the Sonniss bundles in their Drive instead (below).

## Recorded sounds from the Sonniss bundles

The owner's Drive `sounds/sfx/` holds a selection from the Sonniss GDC Game Audio Bundles (folders `GDC 2015` to `GDC 2019` and `GDC 2020-2026/{2020,2026}`, about 640 files; approved 2026-11-06, CLAUDE.md "Content rules"). They are royalty free and need no credit; the bundles' files themselves may never be passed on, so none enter the repo.

- **Picking (2026-11-22):** for each sound, the best fit on what it is (a close, clean, off-axis mic for gunshots; on-gun and far mics rejected), length and how it sits beside the sound it replaces, plus two alternates. Weak placeholders were replaced first (the synthesised everyday guns, the generic Kenney impacts and footsteps); the sci-fi guns, hit markers, kill confirm, Freesound flesh hits, UI chimes, pickups and the owner's announcer and music were kept.
- **Processing:** `node tools/content/sonniss-audio.mjs <folder holding the Drive's sfx folder>` reads each variant of `content/sounds.json` whose pack is `processed` (`sonniss-gdc-<year>`): `file` is the original under the pack's `drive` folder, `start` and `length` the part kept (one shot: the last of a burst, so its tail rings out; the next shot's start for single shots; a slow gun's report rings out longer, [below](#slow-guns-ring-out-2026-11-23)). It cuts that part, folds it to mono (`stereo` for the weather beds), compresses it when `punch` is set (a recording too thin beside the synthesised gun it replaces), fades it (3 ms in, `fade` out; `window` for the weather beds: a sine-squared fade over each half, so the copies laid every 1.2 s stay steady), sets its peak to `processing.peakDb` (-1 dBFS, plus the variant's `level`) and encodes Ogg Opus (48 kbps mono, 64 kbps stereo) to `packages/client/public/sounds/<id>_<n>.ogg`. `content/sonniss.lock.json` records each file with a hash of its cut; `pnpm content:check` holds the shipped files to the lock and the manifest (a changed cut that was never rebuilt fails) and to the 128 KB budget, and `pnpm content:build` writes provenance (the studio as creator, the bundle as title, licence `LicenseRef-Sonniss-GDC`, its note in `content/licenses/sonniss-gdc.txt`). `ONLY=<id,id>` rebuilds just those sounds.
- **Levels:** each pick's `gain` was set so its loudest 50 ms match the sound it replaced at that sound's gain (capped at 1.3; the recorded guns sit a little under the synthesiser's, which was dense). Ranges, jitter and voice caps are unchanged.
- **Guns louder, more compressed (owner 2026-11-22, "2b"):** every recorded gun and its alternates is cut with `punch: "gun"` (`GUN_PUNCH` in the tool: the cut brought to a 0 dBFS peak, a 3:1 compressor at -20 dB with a 1 ms attack so the crack's front gets through, +9.5 dB makeup, then a look-ahead limiter 6 dB into a 0 dBFS ceiling), its peak set to -1 dBFS as for every sound, and its decoded Opus peak held under `processing.gunCeilingDb` (-0.5 dBFS; Opus overshoots a limited crack by up to 2 dB, so the tool lowers the level until it doesn't). Gains were then set to these in-game levels (the loudest 50 ms, dBFS, file times gain): pistol -15.3 → -10.5, rifle -13.1 → -9.5, SMG -15.2 → -11.0, shotgun -11.1 → -7.1, sniper -7.4 → -5.9, heavy -9.4 → -8.3 (at the 1.3 cap), revolver -6.4 → -5.8; each gun's alternates to the same level where the cap allows. For comparison: explosion -5.0, the sci-fi guns -14.7 (laser) to -4.5 (vortex; plasma -10.7, railgun -8.4, launcher -5.6), the announcer's lines about -12 on their own bus. Every gun stays under the explosion, and the master limiter is unchanged.
- **The shotgun pump (owner, "3a"):** a weapon's `view.cycle` (`{ sound, at }`, content/weapons) is a pump or bolt worked after each shot, `at` seconds after it, for you (after the shot's own delay) and from other players' guns. The pump shotgun's is `fire.shotgun.pump` (TS Sound: Shotgun_Quick Pump_01, the first pump), 0.3 s after the shot, so it ends by the next shot (45 ticks, 0.75 s); there is no pump animation to follow. The auto, revolving and sawn-off shotguns share the report but aren't pump guns. `tools/content/weapons.mjs` checks the sound exists and that the pump starts inside the fire interval.
- **Footsteps by surface (owner, "4a"):** the step under your feet, and under other players', is looked up on your machine from the map (a short ray down the effects world: a tile face's painted material or its theme's, a free block's material, a prop's or plant's surface, the terrain cell's ground; `View.surfaceUnder`, `fxMap.ts surfaceOfFace`), so nothing is sent. The surface type's footstep family (content/surface-types.json) picks the sound: `footstep` (concrete, stone, brick, tiles, glass, plastic: the Tovusound asphalt boots), `footstep.metal` (Tovusound metal boots, 4), `footstep.wood` (Levan Nadashvili wood, 2: all the bundles have), `footstep.grass` (Tovusound grass sneakers, 4; foliage too), `footstep.dirt` (Levan Nadashvili ground and PMSFX dirt singles, 4; sand and fabric too), `footstep.gravel` (PMSFX dirt and gravel walk, 4), `footstep.snow` (Bluezone snow, 4), each levelled to the plain footstep's in-game level (metal 1 dB over). Every library material names its surface (`tools/content/material-surfaces.mjs`, below). Bullet impacts on tiles now use the same face lookup, so a round into a plank floor sounds and looks like wood.
- **Impact sounds by material (2026-11-26; QUEUE "Impact effects by material", GUNPLAY_GAPS G1):** a round landing in the level plays its surface type's sound family (content/surface-types.json `impact.sound`, `game/fxMap.ts impactSoundId`), each a set of takes the player hears at random with the usual pitch jitter: `impact.world` (hard: concrete, dressed stone, plaster, plastic; Olivier Girardot, 2), **`impact.stone`** (new: brick, rock, gravel; PMSFX Shattering Bricks PM_SB_SOURCE_16 and PM_SB_SOURCE_61 "Impact brick rock dirt gravel single hit", 2), `impact.wood` (wood, thin wood, bark; Antisample, Double Trouble Audio, **+ Double Trouble Audio "Impacts Hard - Short Wobbly Tail 01"**, 3), `impact.metal` (heavy metal, armour; 3maze metal_hit_004 **+ "sci-fi metal impact, steel bulkhead hit, low 01"** from GDC 2016's Impact folder, 2), **`impact.sheet`** (new: thin metal, containers, vehicles; SmartSoundFX "IMPACT METAL Scratchy Short Punch_03", which was metal's second take, and "IMPACT METAL Short Slam_03", 2), `impact.soft` (dirt, grass, sand, snow, foliage, fabric; PMSFX Dirt_3 **+ Matt Script "impact_gritty_grit_sandy_dirt_dig_shovel_shingle_roof_02"**, 2), `impact.glass` (PMSFX Glass_1), **`impact.ice`** (new: ice; the head of PMSFX Glass_1 cut short and David Dumais' "Magic_Spells_Impact_Ice13", played 12 % faster: a hard, glassy knock with no shatter tail, 2) and `water.splash`. Every take is cut by `tools/content/sonniss-audio.mjs` as before and levelled to its family's first take (the loudest 50 ms: wobbly tail -8 dB, bulkhead -2 dB, gritty -0.6 dB, the stone pair at the hard family's level, gain 0.29; sheet at metal's, gain 0.21). About 25 KB in all.
- **Alternates for the Weapon Manager:** the guns' and reloads' alternates ship as their own sounds (`fire.rifle.b`, `fire.rifle.c`, ...; about 5 KB each), so the Manager's sound picker offers them under "Weapon fire" and "Reload and handling". The rest are listed below only (the impacts on stone, metal and wood carry their first alternate as a second variant).
- **Size:** `public/sounds` went from 932 KB (79 files) to 778 KB (102 files): Opus mono is a fraction of the Kenney packs' stereo Vorbis.
- **Listening:** the helper's audition page (each sound now, the pick and the alternates) was made for the owner; it is not shipped.

| Sound | Was | Pick | Alternates |
|---|---|---|---|
| `fire.pistol` | synth `pistol` | Pole Position Production: Glock_18_1m_left_off_axis_MKH416_clean_Six_shots_x_1 | Pole Position Production: Beretta_93R_9mm_1m_left_on_ground_DPA4062_clean_Triple_shots_x_1 (`fire.pistol.b`); Pole Position Production: HK_VP70_9mm_1m_in_front_RE20_clean_Double_shots_x_1 (`fire.pistol.c`) |
| `fire.rifle` | synth `rifle` | Pole Position Production: HK_416_5.56mm_1m_left_off_axis_MKH416_clean_Six_shots_x_2 | Pole Position Production: Heckler_&_Koch_G36C_5.56mm_1m_left_off_axis_MKH416_clean_Six_shots_x_1 (`fire.rifle.b`); Pole Position Production: AKM_7.62x39mm_1m_left_on_ground_DPA4062_clean_Triple_shots_x_1 (`fire.rifle.c`) |
| `fire.smg` | synth `smg` | Pole Position Production: HK_MP7_4.6mm_1m_left_off_axis_MKH416_clean_Four_shots_x_1 | Pole Position Production: HK_MP5_9mm_2m_behind_clean_Double_shots_x_1 (`fire.smg.b`); Pole Position Production: FN_P90_5.7mm_1m_left_on_ground_DPA4062_clean_Double_shots_x_1 (`fire.smg.c`) |
| `fire.shotgun` | synth `shotgun` | TS Sound: Shotgun_Fire_Slug_01 | TS Sound: Shotgun_Fire_Round Eject_01 (`fire.shotgun.b`); Pole Position Production: M1918_Browning_Automatic_Rifle_.30cal_0.1m_to_right_Double_shots_x_1 (`fire.shotgun.c`) |
| `fire.sniper` | synth `sniper` | Pole Position Production: Barrett_M98B_.338_Lapua_2m_right_MKH60_clean_Single_shots_x_17 | Pole Position: K98k, Firing, t2, MKH416 (`fire.sniper.b`); Pole Position: M38, Firing, t2, BP4027 (`fire.sniper.c`) |
| `fire.heavy` | synth `sniper` | Pole Position Production: HK_G3_7.62x51mm_1m_left_off_axis_MKH418_clean_Triple_Shots_x_1 | Pole Position Production: FN_FAL_7.62x51mm_1.5m_behind_right_clean_2_shots (`fire.heavy.b`); Pole Position Production: M1918_Browning_Automatic_Rifle_.30cal_0.1m_to_right_Double_shots_x_1 (`fire.heavy.c`) |
| `fire.revolver` | synth `sniper` | Olivier Girardot: Hand Gun 6 | Pole Position: P38, Firing, t1, 2m, Behind, LS5 (`fire.revolver.b`); Pole Position: TT33, Firing, t1, Inside Car, Omni, CMC6 (`fire.revolver.c`) |
| `reload.start` | Kenney | Pole Position Production: Heckler_&_Koch_G36C_5.56mm_foley_close_up_MKH60_mag_in_&_out | Pole Position: P38, Handling, Removing Magazine, 1m, Right, MKH8060 (`reload.start.b`); Pole Position: MP 40, Handling, Cocking, MKH416 (`reload.start.c`) |
| `reload.end` | Kenney | Pole Position Production: Heckler_&_Koch_G36C_5.56mm_foley_close_up_MKH60_mag_in_&_out | Gamemaster Audio: gun_semi_auto_rifle_cock_02 (`reload.end.b`); Pole Position: K98k, Handling, Various, t2, 1m, Right, MKH8060 (`reload.end.c`) |
| `dryfire` | synth `dryfire` | Pole Position: M1911A1, Handling, Dry Fire, MKH416 | Pole Position Production: Steyr_TMP_9mm_foley_distant_MKH418S_S_cocking_&_dry_fire; David Dumais Audio: Cocking_11 |
| `weapon.raise` | Kenney | SoundMorph: Mechanism - AssaultRifle_PickUp_004 | Pole Position: MG 42, Handling, Top Cover Up, 1m, Right, MKH8060; Pole Position: PPSh41, Handling, Pulling Back Bolt, MKH416 |
| `fire.knife` | synth `swing` | knife: Whoosh_Swing_Fishing Pole_Full_Fienup_CLASSIC_001 | SmartSoundFX: WHOOSH AIR Steady Smooth_02; David Dumais Audio: METLFric_SWING SCRAPE Swift Melee Weapon Swing With A Long Blade 14_DDUMAIS_MWP2 |
| `knife.hit` | Kenney | stab: Stab_Punch_Hit_136 | Articulated Sounds: GORE Impact stab dagger in bodyparts flesh; knife: gore - large metal blade wet stab slash and remove from flesh - hard - 1 |
| `explosion` | Kenney | Bluezone: Bluezone_BC0271_explosion_outdoors_large_005 | explosions&impacts: Bluezone-BC0214-beep-mine-explosion-002; Double Trouble Audio: TAJ - Tank Battle Cannon Fire [XY Stereo]-001 |
| `explosion.debris` | Kenney | Bluezone: Bluezone_BC0271_debris_falling_rock_dust_002 | PMSFX: PM_SB_DESIGNED_IMPACT_116 Impact brick rock dirt gravel designed multi LFE; Matt Script: Brick_bricks_shuffle_impact_several_many_moving_laying_cement_hit_fall_10 |
| `vehicle.crash` | Kenney | SoundBits: Metal_Hit_Crash_090 | SoundBits: Metal_Hit_Crash_199; SmartSoundFX: IMPACT METAL Short Slam_03 |
| `impact.world` | Kenney | Olivier Girardot: Bullet rock Impact 4 | Olivier Girardot: Bullet Impact 16 - Light Version (second variant); PMSFX: PM_SB_SOURCE_16 Impact brick rock dirt gravel single hit |
| `impact.wood` | Kenney | Antisample: Wood_Impact_Wood_Sawdust_5 | Double Trouble Audio: Impacts Soft - Short, Crack (second variant); Double Trouble Audio: Impacts Hard - Short Wobbly Tail 01 (third variant since 2026-11-26) |
| `impact.metal` | Kenney | 3maze: metal_hit_004 | Impact: sci-fi metal impact, steel bulkhead hit, low 01 (second variant since 2026-11-26); SmartSoundFX: IMPACT METAL Scratchy Short Punch_03 (moved to `impact.sheet`) |
| `impact.soft` | Kenney | PMSFX: PM_BBI_Bullet_Impact_Dirt_3 | Matt Script: impact_gritty_grit_sandy_dirt_dig_shovel_shingle_roof_02 (second variant since 2026-11-26); SoundBits: Misc_Hits_118; Shapeforms: IMPACT_LOW_THUD_10 |
| `impact.glass` | Kenney | PMSFX: PM_BBI_Bullet_Impact_Glass_1 | 3maze: glass_bottle_smash_005; glass: Glass_Break_WineBottle_702T_Fienup_004 |
| `impact.stone` | (new, 2026-11-26) | PMSFX: PM_SB_SOURCE_16 Impact brick rock dirt gravel single hit | PMSFX: PM_SB_SOURCE_61 Impact brick rock dirt gravel single hit (second variant) |
| `impact.sheet` | (new, 2026-11-26) | SmartSoundFX: IMPACT METAL Scratchy Short Punch_03 | SmartSoundFX: IMPACT METAL Short Slam_03 (second variant) |
| `impact.ice` | (new, 2026-11-26) | PMSFX: PM_BBI_Bullet_Impact_Glass_1 (its first 0.2 s) | David Dumais Audio: Magic_Spells_Impact_Ice13 (second variant); both at rate 1.12 |
| `break.glass` | Kenney | glass: Glass_Break_ChampagneBottle_D50_Fienup_003 | 3maze: glass_bottle_smash_005; Epic Stock Media: GLASMvmt_Whoosh Glass Crystal Fragments Sharp Shards Dry 05_ESM_EMWI |
| `break.wall` | Kenney | PMSFX: PM_SB_DESIGNED_IMPACT_48 Impact brick rock dirt gravel designed multi LFE | PMSFX: PM_SB_DESIGNED_IMPACT_116 Impact brick rock dirt gravel designed multi LFE; Matt Script: Brick_bricks_shuffle_impact_several_many_moving_laying_cement_hit_fall_10 |
| `break.crate` | Kenney | Matt Script: wood_breaking_cracking_snapping_breaking_peeling_bones_break_snap_crack_13 | Matt Script: impact_wood_debris_fall_hit_02; Double Trouble Audio: Impacts Hard - Short Wobbly Tail 01 |
| `death` | Kenney | Red Libraries: RL_bodyfall_Concrete_Generic_Feet_Mid_Mono_Med_Impact_02 | Red Libraries: RL_bodyfall_Dirt_M4_Close_Stereo_Hard_Impact_10; The Chris Alan: Hand-to-Hand Combat - Body Hits - Body Slam Floor 08 |
| `land` | Kenney | Tovusound: 289_Foley_Footsteps_Rocks_Sneaker_Jump_Land_On_Two_Feet_Close | Levan Nadashvili: FS Concrete Soldier Crouch N02; Red Libraries: RL_bodyfall_Wood_Rustic_M2_Distant_Mono_Soft_Impact_07 |
| `footstep` | Kenney | Tovusound: 015_Foley_Footsteps_Asphalt_Boot_Walk_Fast_Run_Jog_Close | Levan Nadashvili: FS Concrete Soldier Crouch N02; Levan Nadashvili: FS Ground Civilian Walk N03 |
| `door.open` | Kenney | SoundMorph: Door - Sci-Fi - 04 | doors: door_SpaceShip_hatchway_04; The Sound Keeper: door-industrial open close office 03 |
| `door.close` | Kenney | 3maze: door_big_close_001 | 344 Audio: Exterior Metal Door Gate Close, Rattle 2; Doors: door_close_003 |
| `pad.launch` | none (new) | David Dumais Audio: Magic_Spells_CastShort_Push14 | PMSFX: PM_NANOTECH_ONESHOT_56 Robotic, Robot, Cyber, Tech, Nano, Micro, Movement, Mechanical, Servo, On; sci-fi weapons: Utilities-Mine or System activation-13 |
| `weather.rain` | synth `rain` | Borg Sound – Rain Indoor Ambiences: Rain EXT_Porch, Soft rain | Ivo Vicic: 01 Rain urban_gentle 1_MS STEREO; Double Trouble Audio: RATH - Rain on Plastic Outside Loop |
| `weather.wind` | synth `wind` | Hzandbits: Wind,Ext,Breeze,Treeline,Whoosh,Noise,Constant | Hzandbits: Wind,Ext,Alley,Whoosh,Fluctuating slightly,Wire flapping; Olivier Girardot: Desert Soundscape - Wind - Loop |
| `water.splash` | synth `splash` | Bluezone: Bluezone_BC0256_water_splash_small_008 | Bluezone: Bluezone_BC0256_water_splash_008; Articulated Sounds: LIQUID HIT Lake, Branch, Splash, Lake, Seaweed in Water, Small, CU 04 |
| `ui.heartbeat` | synth `heartbeat` | heartbeat and breathing: SW002_Stethoscope_Chest_Heart_Heartbeat_Blood_Flow_A | - |
| `cue.alarm` | synth `alarm` | alarms_radio: Bluezone-BC0226-alarm-effect-009 | - |

### Pass 3: the picker filled and the sci-fi guns recorded (2026-11-23)

The owner's request ("3" = both): every usable gunshot, handling, sci-fi, laser, energy and launcher sound of the Drive's `sfx` becomes a Weapon Manager picker sound, and the synthesised sci-fi guns get recorded defaults where the folder has a good fit. The folder was listed again on 2026-11-23: still the same 638 files as on 11-22 (the root's new uploads that day are announcer lines, not effects).

- **Picked:** 92 candidates downloaded and checked; rejected: far and on-gun mics (the 25-300 m and `on_gun` takes, MP 40 at 250 m, M1911 at 200 m, MG 42 on a mountain top), clipped recordings (flat tops in the original: MG4, L85, Five-seveN, Tavor, M1919 on its turret, the Thompson and M3 at 0.3 m, the MG 42, Laser Source 3), the M1919 at 5 m (8 dB quieter than the heavy gun after compression), takes with talk under them (tank machine guns with radio chatter) and near-duplicates (the Gun Locker Thompson kept, the Pole Position one clipped). New ids are `<sound>.<name>` (`fire.rifle.famas`, `reload.revolver`) or `<sound>.<letter>` for a sci-fi gun's alternates.
- **Cut and levelled as before** (`tools/content/sonniss-audio.mjs`): real guns with `punch: "gun"` and levelled to their sound's in-game level (the loudest 50 ms times gain); handling to `reload.start`'s; sci-fi and launcher sounds to the synth they replace or sit beside, `punch` where they were too thin (the grenade launcher and rockets with `"gun"`), gain capped at 1.3 (some alternates sit 2-5 dB under: the suppressed carbine, the L86, the PPSh, several vortex, disc and launcher takes).
- **Recorded defaults (10):** plasma, pulse, railgun, arc, vortex, disc, goo, nail, launcher, rockets. Their recipes stay in the picker as `<id>.synth` ("Plasma: synthesised (the old default)"). **Synth kept (7):** laser, freeze and flame (fired 20-30 times a second: a recording rings over itself and the voice cap cuts it), bubble (nothing in the folder bloops), flare (no flare or pop; the grapple shares it), swarm (no small-rocket fizz), flak (not on the list; a launcher alternate fits it in the picker).
- **Picker names and groups:** each weapon sound has a `label` in `content/sounds.json` ("Rifle: HK416 close"), which the picker shows (and searches) instead of the id; groups: Guns, Sci-fi and energy, Launchers and rockets, Synthesised weapon sounds, Reload and handling, then the rest.
- **Lazy loading:** sounds marked `lazy` (every picker alternate, the old synth recipes and pass 1's `.b`/`.c` alternates: 84) are not loaded with the game's sounds. Before this pass the game fetched and decoded every sound in the manifest on the first click (`AudioSystem.load`), picker alternates included. Now a match loads the rest plus any lazy sound a weapon uses (`SessionAudio` calls `audio.want` with every weapon's fire, second-trigger, reload and pump sounds, so an applied Weapon Manager pick is heard), and the picker loads one when its play button is pressed (`audio.ensure`). `test/audio.test.ts` holds that no weapon's default is lazy and no code plays a lazy sound by name; the weapon manager's e2e flow checks an alternate loads only when played.
- **Doors by material (`game/doorSounds.ts`):** sliding and blast doors keep `door.open` and `door.close`; saloon, oak, arched, vault and portcullis doors use `door.alt.*` picks already here (household creak, wood; door open 004, close 003; medieval open, dungeon door; metal gate latch; metal gate rattle), loaded only for a map that has such a door. Chosen by name, length, onset and level; swap one there.
- **Size:** `public/sounds` went from 812 KB (125 files) to 1,057 KB (191 files): 792 KB load with the game (it was all 812 before), 265 KB of picker-only alternates load only when used. Every file is under the 128 KB budget (the largest new one 9 KB).
- **The Laser Blaster recorded (pass 3b, owner 2026-11-23: "try recordings"):** the Laser Blaster fires `fire.laser.b` (Async Audio: Blast Laser 2, no longer lazy) and the Laser Rifle keeps the synthesised `fire.laser` (it fires 30 times a second). The Arc Caster already fires the recorded `fire.arc` since pass 3 (with the arc sentry); the synth stays in the picker as `fire.arc.synth`.
- **Gaps** (for a later upload): no pistol, sniper or shotgun takes beyond pass 1's (the Five-seveN is clipped, the M1911 and other pistols far), no flare gun or small rockets, no bubble or goo gun sound proper, no continuous laser or flame loop, nothing for a railgun's charge.

| Sound | Was | Pick | Alternates (picker) |
|---|---|---|---|
| `fire.plasma` | synth `plasma` (kept as `fire.plasma.synth`) | SmartSoundFX: CANNON Plasma Shot Tonal High 10 | PMSFX: PM_SFG_VOL1_WEAPON_8_2_GUN_GUNSHOT_FUTURISTIC (`fire.plasma.b`); Alliance-AssaultRifle_05-Single_Shot-04 (`fire.plasma.c`); David Dumais Audio: OtherGuns_Rifle_4 (`fire.plasma.d`) |
| `fire.pulse` | synth `plasma` (kept as `fire.pulse.synth`) | PMSFX: PM_AG_20_3_ABSTRACT_GUNS | Resistance-AssaultRifle_03-Single_Shot-04 (`fire.pulse.b`); PMSFX: PM_AG_33_3_ABSTRACT_GUNS (`fire.pulse.c`) |
| `fire.railgun` | synth `railgun` (kept as `fire.railgun.synth`) | Epic Stock Media: ELECMisc_Impact Electric Tonal Deep Movement Motion Hiss Glitch 01_ESM_EMWI | David Dumais Audio: HeavyGun_Experimental_3 (`fire.railgun.b`); PMSFX: PM_SFG_VOL2_WEAPON_15_5_GUN_GUNSHOT_FUTURISTIC (`fire.railgun.c`); PMSFX: PM_SA_CINEMATIC_IMPACT_101 (`fire.railgun.d`); Async Audio: Blast Laser 4 (`fire.railgun.e`) |
| `fire.arc` | synth `arc` (kept as `fire.arc.synth`) | David Dumais Audio: Magic_Spells_CastShort_Electricity_General08 | SoundMorph: Energy - electric_fuse-08 (`fire.arc.b`); David Dumais Audio: Magic_Spells_Impact_Electricity25 (`fire.arc.c`); Rock The Speakerbox: SORCERY - DESIGNED - MAGIC ELECTRIC Cast Large (`fire.arc.d`) |
| `fire.vortex` | synth `vortex` (kept as `fire.vortex.synth`) | PMSFX: PM_SA_WARPED_1 | Bluezone Corporation: Bluezone_BC0233_transition_016 (`fire.vortex.b`); Bluezone: Bluezone_BC0257_impact_005 (`fire.vortex.c`); PMSFX: PM_SA_DESIGNED_58_Vacum (`fire.vortex.d`) |
| `fire.disc` | synth `disc` (kept as `fire.disc.synth`) | Cinematic Sound Design: Impact Cut Sweep | Audio Summoners: FMW_Weapon_Layer_FX_24 (`fire.disc.b`); 2496SoundEffects: Hawk's Arrow Flies Bow and Arrow shoot 2 (`fire.disc.c`) |
| `fire.goo` | synth `splat` (kept as `fire.goo.synth`) | Epic Stock Media: WATRImpt_Impact Water Deep Submerge Bubble Drown Ship Hit 05_ESM_EMWI | 2496SoundEffects: The Web Slinger Shoots 4 (`fire.goo.b`); Articulated Sounds: CHEMICAL ACID Sizzle, Burn, Short 02 (`fire.goo.c`) |
| `fire.nail` | synth `nail` (kept as `fire.nail.synth`) | SoundMorph: Mechanism - Source - Metallic Auto Gun | PMSFX: PM_NANOTECH_ONESHOT_109 Robotic, Robot, Cyber, Tech, Nano, Micro, Movement, Mechanical, Servo, O (`fire.nail.b`); Cinematic Sound Design: Transition Frantic Shaker Snap (`fire.nail.c`) |
| `fire.launcher` | synth `launcher` (kept as `fire.launcher.synth`) | Fascinated Sound: Automatic Cannon - MK44 - 03 - Single Shot with Report 03 | Async Audio: Big Blast 4 (`fire.launcher.b`); David Dumais Audio: Magic_Explosion_Short19 (`fire.launcher.c`) |
| `fire.rockets` | synth `launcher` (kept as `fire.rockets.synth`) | Bluezone: Bluezone_BC0271_tank_artillery_cannon_shot_012 | Double Trouble Audio: TAJ - Tank Battle Cannon Fire [XY Stereo]-001 (`fire.rockets.b`); Bluezone: Bluezone_BC0271_shell_trajectory_004 (`fire.rockets.c`) |
| `fire.laser` | synth `laser` | synth kept | Async Audio: Blast Laser 2 (`fire.laser.b`); Async Audio: Recoil Blast 2 (`fire.laser.c`) |
| `fire.freeze` | synth `freeze` | synth kept | David Dumais Audio: Magic_Spells_CastShort_Ice_General24 (`fire.freeze.b`); David Dumais Audio: Magic_Spells_Impact_Ice13 (`fire.freeze.c`); David Dumais Audio: Magic_Spells_CastLong_Frost03 (`fire.freeze.d`) |
| `fire.bubble` | synth `bubble` | synth kept | Bluezone: Bluezone_BC0256_water_splash_drop_006 (`fire.bubble.b`) |
| `fire.flare` | synth `launcher` | synth kept | SmartSoundFX: MINE Placing 01 (`fire.flare.b`) |
| `fire.swarm` | synth `launcher` | synth kept | PMSFX: PM_AG_2_2_ABSTRACT_GUNS (`fire.swarm.b`); PMSFX: PM_AG_9_5_ABSTRACT_GUNS (`fire.swarm.c`); PMSFX: PM_SFG_VOL1_WEAPON_4_4_GUN_GUNSHOT_FUTURISTIC (`fire.swarm.d`); PMSFX: PM_SFG_VOL2_WEAPON_41_6_GUN_GUNSHOT_FUTURISTIC (`fire.swarm.e`) |
| `fire.rifle` | (pass 1) | unchanged | Pole Position Production: FAMAS_G2_5.56mm_1m_left_on_ground_DPA4062_clean_Four_shots_x_1 (`fire.rifle.famas`); Fascinated Sound: Assault Rifle - M4 - 03 - Burst 03 (`fire.rifle.m4`); FLYSOUND: AKSD0813 AK-74 spot A close burst 03 rounds (`fire.rifle.ak74`); Pole Position Production: De_Lisle_Carbine_.45ACP_suppressed_1m_right_MKH8040_1_clean_Single_shots_x_14 (`fire.rifle.suppressed`) |
| `fire.smg` | (pass 1) | unchanged | Pole Position Production: Ingram_M10_9mm_1m_right_CS3_clean_Double_shots_x_1 (`fire.smg.mac10`); Fascinated Sound: Submachine Gun - Tommy Gun - 01 - Burst 01 (`fire.smg.tommy`); Fascinated Sound: Submachine Gun - MP 40 - 02 - Burst (`fire.smg.mp40`); Pole Position: PPSh41, Firing, t1, Burst, Long, MKH416 (`fire.smg.ppsh`) |
| `fire.heavy` | (pass 1) | unchanged | Pole Position Production: Enfield_L86_LSW_5.56mm_1m_right_MKH8040_2_clean_Triple_shots_x_1 (`fire.heavy.l86`) |
| `reload.start` | (pass 1) | unchanged | Pole Position Production: SAIGA-12_12g_solid_slug_foley_close_up_RSM191_R_cocking (`reload.saiga`); Pole Position Production: Smith_&_Wesson_M29_.44_Magnum_foley_close_up_MKH416_cylinder_open_&_close (`reload.revolver`); TS Sound: Shell Load_Round Eject (`reload.shell`); FLYSOUND: AK0709 AK-74 assemble disassemble (`reload.ak`); Pole Position: M38, Handling, Various, t2, 1m, Above, Right, MKH8060 (`reload.bolt`); Pole Position: TT33, Handling, Clearing, MK012 (`reload.tt33`); SoundMorph: Future Weapons 2 - Bio Gun - reload_4 (`reload.scifi`); David Dumais Audio: Cocking_11 (`reload.charge`); David Dumais Audio: OverHeating_23 (`reload.vent`) |

Handling alternates (`reload.*`, levelled to `reload.start`): Saiga-12 cocking (`reload.saiga`), .44 Magnum cylinder (`reload.revolver`), shotgun shell load (`reload.shell`), AK-74 assembly (`reload.ak`), Mosin M38 bolt (`reload.bolt`), TT-33 slide (`reload.tt33`), sci-fi bio gun reload (`reload.scifi`), futuristic gun cocking (`reload.charge`), overheat vent (`reload.vent`).

Not done in this pass: grenade bounces (the game sends no bounce event), recorded engine loops (`vehicle.engine` stays synthesised: it is pitched with speed, which a recording does badly without loop points) and ambience beds (no per-map bed exists to put them in). The portal folder of the 2017 bundle turned out to be doors, so portals stay silent.

### Slow guns ring out (2026-11-23)

The owner ("do the sounds cut off short?", answer "1"): the recorded reports were cut to about 0.2-1.1 s, some ending on the next shot of a burst, while a real report rings for 1-2 s. **The rule now:** the report of a gun slower than about 4 shots a second (its `fireIntervalTicks`: snipers, shotguns, revolvers and hand cannons, the bolt, lever and flintlock guns), of every launcher, and of the single-shot or burst big sci-fi guns (railgun, vortex, disc) rings **1.0-1.5 s** where the source has a clean tail: one shot (the last of a burst) whose ring dies out before anything else is heard, cut with a long natural fade (`fade` 0.2-0.7 s, about the last third). Where the recording is dry (its ring dies in 0.3-0.5 s) the cut keeps what rings and no more. Full-auto guns stay short. The same goes for these classes' picker alternates.

- **A tail belongs to a sound file, so a sound shared by a slow and a fast gun is cut for the fast one:** a gun firing `r` shots a second needs `ceil(length × r)` voices of its sound, and past 6 (`MAX_VOICES_PER_SOUND`) your own oldest report is cut and a world copy from the same distance is dropped (a stutter). So a sound any full-auto gun uses stays under `6 / r` seconds. With the owner's second set of Weapon Manager picks (2026-11-23, `wip/weapon-edits-1123b`): `fire.heavy.b` (Flintlock, Gilded Pistol and the Woodland SMG at 8.57/s) 0.69 s (the dry FAL take rings to -50 dB by then, so the pistols lose nothing); `fire.launcher` (now the Sentry Gun's, 8.57/s) and `fire.launcher.b` (the Speeder Blasters', 8.57/s) 0.69 s, shorter than before; `fire.shotgun` and `fire.shotgun.b` (the Sawed-off's, 4.29/s) 1.38 s. Kept as they were: `fire.nail` (Crossbow, shared with the Nailgun at 12/s), `fire.goo` (Heart Taser, shared with the Goo Gun), `fire.rifle` (Burst Rifle), `fire.plasma` (now the Guided Rocket's too, shared with the plasma guns), and the synthesised sounds (the Grenade Launcher's is `fire.launcher.synth` now). The Mounted MG on `fire.heavy` (15/s × 1.0 s) and the Machine Pistol on `fire.heavy.l86` (20/s × 0.46 s) were over the limit already; they have short cuts since 2026-11-24 (below).
- **Your own shots at their fire rates** (voices needed, of 6): Pump Shotgun 2, Runebreaker 6, Auto Shotgun 5, Sawed-off 6, Marksman 5, Sniper 2, Revolver 2, Hand Cannon 3, Lever Action 3, Flintlock 2, Woodland SMG 6, Sentry Gun and Speeder Blasters 6, the launchers and rockets 2-3, Hornet 4, Railgun 3, Arena Disc 4, Disc Launcher 2. None is cut; a pair of Sawed-offs (dual wielding, 8.57/s) cuts each report at 0.70 s, as it did before.
- **The world's voices (40) in a 64-bot match:** three offline St. Jasper's deathmatches at 64 (default weapons, the Mixed and the Chaos sets; 40-46 s each) were recorded (every `play` call: sound, distance, time) and replayed through `voiceToSteal` with the old and the new lengths. The slow guns were a small share of what was heard (default: the sniper, 215 shots; Mixed: about 140 slow-gun shots; Chaos: 67 shotgun shots) and `dropped` stayed the same: 2,858 → 2,857, 90 → 90, 2,104 → 2,104 (nearly all the bots' rifles past their 6 voices); the world voices in use on average 15.9 → 16.2, 21.3 → 21.8, 19.4 → 20.0. With 45 more slow-gun reports a second on top (as if every bot carried one) the longer tails did crowd it: dropped 3,047 → 3,221 (default) and 210 → 359 (Mixed), all 40 voices in use 22% → 36% and 18% → 29% of the time. **So a far world copy of a long report rings shorter:** `worldTail` (audio.ts) lets a world `fire.*` sound longer than 0.6 s ring `length × (1 - distance / cull)`, never under 0.6 s, fading over its last quarter; near shots and your own ring whole. With it the same stress drops 2,993 and 184 (under the old lengths' 3,047 and 210), all voices in use 21% and 14% of the time; caps unchanged. (The live counters could not be read: on the shared 4-core machine the page's audio clock stalled during a 64-bot match, so the recorded calls were replayed, spread evenly over each run as the page took them in clumps.)
- **Checked by eye and by numbers:** every new file's waveform (no second report, no step at the end), its decoded end (-46 dBFS or lower over its last 5 ms, inside the fade), the peaks as before (`gunCeilingDb` for the `punch: "gun"` cuts). One old cut was wrong: `fire.rockets.b` (tank battle cannon) held three cannon shots in 0.9 s; it now takes the take's last shot (3.81 s in) and its ring. The revolver's own recording is only 0.81 s long: it uses all of it. `fire.sniper`'s second variant (1.4 s) and `fire.vortex` (1.3 s) already rang that long.
- **Size:** 33 files, 154 KB → 218 KB (the largest 9.2 KB, all far under the 128 KB budget).

| Sound | Used by (with the owner's Weapon Manager picks of 2026-11-23) | Was | Now | Source (the cut) |
|---|---|---|---|---|
| `fire.sniper #0` | Sniper Rifle, Marksman | 1.10 s | 1.36 s | Barrett_M98B_.338_Lapua_2m_right_MKH60_clean_Single_shots_x_17 |
| `fire.sniper.b` | picker | 0.25 s | 0.76 s | K98k, Firing, t2, MKH416 |
| `fire.sniper.c` | picker | 0.64 s | 1.21 s | M38, Firing, t2, BP4027 |
| `fire.shotgun` | Pump Shotgun, Runebreaker | 0.91 s | 1.39 s | Shotgun_Fire_Slug_01 |
| `fire.shotgun.b` | Auto Shotgun, Sawed-off, Battle Axe (alt) | 0.91 s | 1.39 s | Shotgun_Fire_Round Eject_01 |
| `fire.shotgun.c` | picker | 0.91 s | 1.31 s | M1918_Browning_Automatic_Rifle_.30cal_0.1m_to_right_Double_shots_x_1 |
| `fire.revolver` | Revolver | 0.65 s | 0.81 s | Hand Gun 6 |
| `fire.revolver.b #0` | picker | 0.18 s | 0.61 s | P38, Firing, t1, 2m, Behind, LS5 |
| `fire.revolver.c` | picker | 0.44 s | 0.91 s | TT33, Firing, t1, Inside Car, Omni, CMC6 |
| `fire.pistol.c` | Hand Cannon | 0.51 s | 1.11 s | HK_VP70_9mm_1m_in_front_RE20_clean_Double_shots_x_1 |
| `fire.heavy.b` | Flintlock, Gilded Pistol, Woodland SMG | 0.64 s | 0.69 s | FN_FAL_7.62x51mm_1.5m_behind_right_clean_2_shots |
| `fire.heavy.c` | Lever Action | 1.01 s | 1.31 s | M1918_Browning_Automatic_Rifle_.30cal_0.1m_to_right_Double_shots_x_1 |
| `fire.launcher` | Sentry Gun | 0.81 s | 0.69 s | Automatic Cannon - MK44 - 03 - Single Shot with Report 03 |
| `fire.launcher.b` | Speeder Blasters | 0.81 s | 0.69 s | Big Blast 4 |
| `fire.launcher.c` | Rocket Launcher | 0.81 s | 1.14 s | Magic_Explosion_Short19 |
| `fire.rockets` | Tank Cannon | 0.91 s | 1.51 s | Bluezone_BC0271_tank_artillery_cannon_shot_012 |
| `fire.rockets.b` | picker | 0.91 s | 1.31 s | TAJ - Tank Battle Cannon Fire [XY Stereo]-001 |
| `fire.rockets.c` | picker | 0.91 s | 1.31 s | Bluezone_BC0271_shell_trajectory_004 |
| `fire.swarm.b` | Hornet | 0.51 s | 0.66 s | PM_AG_2_2_ABSTRACT_GUNS |
| `fire.swarm.c` | picker | 0.61 s | 0.85 s | PM_AG_9_5_ABSTRACT_GUNS |
| `fire.swarm.d` | Blast Rockets, Swarm | 0.61 s | 1.26 s | PM_SFG_VOL1_WEAPON_4_4_GUN_GUNSHOT_FUTURISTIC |
| `fire.swarm.e` | Mounted Rockets | 0.54 s | 1.11 s | PM_SFG_VOL2_WEAPON_41_6_GUN_GUNSHOT_FUTURISTIC |
| `fire.railgun` | Railgun | 1.11 s | 1.51 s | ELECMisc_Impact Electric Tonal Deep Movement Motion Hiss Glitch 01_ESM_EMWI |
| `fire.railgun.b` | picker | 1.01 s | 1.31 s | HeavyGun_Experimental_3 |
| `fire.railgun.c` | picker | 0.59 s | 0.81 s | PM_SFG_VOL2_WEAPON_15_5_GUN_GUNSHOT_FUTURISTIC |
| `fire.railgun.d` | picker | 1.01 s | 1.51 s | PM_SA_CINEMATIC_IMPACT_101 |
| `fire.railgun.e` | picker | 0.91 s | 1.31 s | Blast Laser 4 |
| `fire.vortex.b` | picker | 1.04 s | 1.51 s | Bluezone_BC0233_transition_016 |
| `fire.vortex.c` | picker | 1.31 s | 1.51 s | Bluezone_BC0257_impact_005 |
| `fire.vortex.d` | picker | 1.31 s | 1.51 s | PM_SA_DESIGNED_58_Vacum |
| `fire.disc` | Disc Launcher | 0.51 s | 1.21 s | Impact Cut Sweep |
| `fire.disc.b` | Arena Disc | 0.51 s | 1.21 s | FMW_Weapon_Layer_FX_24 |
| `fire.disc.c` | Grapple | 0.51 s | 1.01 s | Hawk's Arrow Flies Bow and Arrow shoot 2 |

### Short cuts for the fastest guns (2026-11-24)

The owner's pick ("1") on the gap left above: the Mounted MG (`fire.heavy`, 15 shots a second, 1.0 s) needed 15 voices of its sound and the Machine Pistol (`fire.heavy.l86`, 20 a second, 0.46 s) 10, so past `MAX_VOICES_PER_SOUND` (6) each of your reports was cut after 6 shots with a 15 ms fade, and a seventh world copy from the same distance was dropped. Both now fire their own short cut, from the same originals, cut and levelled as before (`punch: "gun"`, gain 1.3):

| Sound | Used by | Length (file) | Voices at its rate | Size | Cut |
|---|---|---|---|---|---|
| `fire.heavy.fast` | Mounted MG (15/s) | 0.39 s (0.397) | 5.96 | 2.5 KB | HK G3 triple, the last shot (0.485 s in), 0.12 s fade |
| `fire.heavy.l86.fast` | Machine Pistol (20/s) | 0.29 s (0.297) | 5.94 | 1.9 KB | L86 triple, the last shot (0.663 s in), 0.08 s fade |

- **Starts on the crack:** each cut begins 1-2 ms before its shot's onset, so the attack is the shot's front, not the previous shot's ring. The G3 take is a hot, dense recording (its ring sits about 5 dB under the crack); the L86's crack stands 15-20 dB over its ring.
- **The long cuts stay** for the guns that fire them slower: `fire.heavy` (Battle Rifle) and `fire.heavy.l86` (picker). The fast cuts are in the picker too ("..., short (fast fire)"). Pick one for any gun over about `6 / length` shots a second.
- **Heard:** 2 s of each gun at its rate through the 6-voice rule (your own: the oldest cut with a 15 ms fade): before, 24 of the MG's 30 reports and 34 of the Machine Pistol's 40 were cut; now none. The loudest 50 ms is as before (-10.6 and -15.8 dBFS in the file). Decoded ends: the L86 cut -44 dBFS over its last 5 ms; the G3 cut -33 (a low thump 0.31 s into it, and Opus leaves it a small offset, -42 dBFS at the last sample), like the old `fire.heavy` (-36).
- **A pair of Machine Pistols** fires up to twice as often, so its reports are still cut (at about 0.15 s), as a pair of Sawed-offs' are.
- `test/shotAudio.test.ts` holds that each of the two guns fires its fast cut and that its file's length times its fire rate is at most 6.

## Sound pass 2: loops, bounces, engines, ambience (2026-11-28)

QUEUE "Sound pass 2, restarted" (owner, 2026-11-28). Every new sound is a **Freesound CC0** recording (the pack `freesound-cc0` in content/sounds.json; each variant's `freesound` is its Freesound id, `content/freesound.json` its name and author (kept out of the manifest the menu loads); `content/licenses/freesound-cc0.txt` lists them; provenance links `https://freesound.org/s/<id>/`). The Sonniss bundles sit in the owner's Drive as WAVs too large to fetch through this session's Drive connector, so this pass used Freesound's API (credentials injected by the proxy) instead. CC0 only: no CC BY, never CC BY-NC.

- **Processing** is the Sonniss tool's (`tools/content/sonniss-audio.mjs`): Freesound's high-quality previews (`<id>.ogg`) are kept outside the repo in a `freesound/` folder beside the Sonniss ones, and a pack with `processed` and `drive: "freesound"` points there. New variant fields: **`loop`** (seconds): the cut is made a seamless loop: [start, start + length + loop) is taken and its last `loop` seconds crossfaded (equal power) into its first, so the file's end runs on into its start; **`kbps`**: the Opus rate (the beds: 36 kbps stereo, 20 s, 60-120 KB). The lock (`content/sonniss.lock.json`) and `pnpm content:check` hold these as any processed file; `content:build` accepts a processed pack under CC0 (with `freesound` on each variant) besides the Sonniss licence. Levels: each loop's gain sets its file's mean level against the existing beds (rain -24 dB in game): fires about -26, gas -27, smoke -29, the pull -24, engines about -22 for your own; the beds about -34 dBFS (quiet).
- **Looping playback** (`AudioSystem.loop`, `audio/audio.ts`): a buffer looped whole, faded in, started at a random point (two fires lit together don't crackle in step), moved, levelled and pitched smoothly every frame (`set`) and faded out on `stop` (0.2-1.2 s: no click). At most `MAX_LOOPS` (14) at once, apart from the one-shot voices; `stopAll` stops them. Positioned loops get the same distance low-pass and HRTF panner as one-shots.
- **Active sounds** (`game/loopAudio.ts ActiveSounds`; shared `sim/weapons.ts` `activeSoundUse`, `activeSoundOf`, `zoneActiveSound`): what a weapon or throwable leaves plays its loop while it lasts, from where it is: its zone (fire, gas, goo, oil, a gravity field, smoke), or, for one that leaves no zone but lies burning (the Airstrike Flare until its strike), its projectile. A zone in the snapshot now carries its maker (`ZoneSnapshot`'s 7th field, `zoneMakerCode`: a weapon's code, a throwable's -(code + 1), 0 for a map's own); the maker's pick applies to the zone kind it leaves (oil laid by the Oil Slicker and set alight is a fire: the fire's own loop). Defaults by zone kind (`ZONE_ACTIVE_SOUNDS`): fire `loop.fire`, toxic `loop.gas`, singularity `loop.pull`, smoke `loop.smoke`, goo and oil silent; a lying flare `loop.flare`. The Flare Gun picks `loop.flare` for its fire (content). The nearest 6 within 45 m play; a zone's loop fades over its last half second. Loaded with the weapons' sounds (`weaponSoundIds`).
- **The Weapon Manager's Active slot** (`?mode=weapons&view=manage`): weapons that leave a zone or a burning flare (the Acid Blaster, Flare Gun, Goo Gun, Oil Slicker, Singularity Cannon) and throwables (Incendiary, Gas, Gravity and Smoke Grenades, the Airstrike Flare) show **Active**, with ▶ to hear it and Change… for the picker (its new group "Loops: fires, hisses, fields, engines, ambience"; alternates `loop.pull.b` generator hum, `loop.flare.b` fuse); "None (silent)" is offered. The change set's `sounds.active`; `apply-weapon-edits.mjs` writes `view.activeSound` (a weapon) or `activeSound` (content/throwables.json), and keeps "none" as "none" (left out, the zone's default plays). **Throwables have pictures now**, like the guns (their models through the same side-on renderer, `frontend/weaponIcons.ts throwableIcon`; the capture tool's model list includes them, so the next "Capture portraits" run ships them; until then they are rendered live on the page).
- **Grenade bounces**: the sim sends `bounce` (`{ e: 'bounce', s, w, p, n }`: owner, maker, where, speed into the surface) when anything bouncing but a disc knocks on a surface at 1.2 m/s or more (`BOUNCE_SOUND_SPEED`; a roll is silent). The client plays the surface's bounce (the impact family of what is under it, `bounceSoundOf`): `bounce.hard` (two takes), `bounce.metal` (two; metal and sheet), `bounce.wood`, `bounce.soft` (soil, grass, sand, snow), a splash on water; louder the harder it hit.
- **Engines** (`EngineSounds`): `engineSoundOf`: flyers `vehicle.engine.flyer` (a jet's roar), hover craft `vehicle.engine.hover` (a sci-fi engine hum), the tank and anything of mass 3 or more `vehicle.engine.heavy` (a tank's diesel), the rest `vehicle.engine.car`; `engineVoice` climbs each from its idle with the share of top speed (rate 0.8-1.4 by class, level 0.6-1.1). Loaded only for a map with vehicles.
- **Ambience beds** (`AmbienceBed`; shared `map/ambience.ts`): one quiet stereo loop round you for the match, faded in over 2 s, on the game sound volume (the master slider, as every effect; the Music slider is for music only), 45 % lower in full rain or wind (their own beds cover it) and 35 % lower under a roof. The bed: the map's own `ambience` (**map format v57**: one of the beds or `none`; MapMaker → Map properties → Time of day and weather → **Ambience**, `ed-ambience`, with undo), else by its theme (`ambienceFor`): city, neon, suburban and imperial → city; garden, forest, manor, castle, medieval, gothic estate → woods; factory, industrial, military, bunker → industrial; lab, station, orbital (and any map under a space sky) → station; ruins, temples, Egypt, canyon, desert city, frontier, saloon → desert; arctic and snow outpost → arctic; coastal → coast; jungle temple → jungle; tomb → cave; the plain prototype none. Outdoors after dark (a night sky, or a time of day before 5:30 or after 20:30) woods, desert and jungle turn to crickets; by an ocean backdrop, surf. Loaded for the map in play only.
- **Captions** (above): bounces and the steady loops. **Flashing**: sounds only; nothing drawn.
- **Hearing them**: the Weapon Manager's picker (▶ on any `loop.*`, `bounce.*`, `vehicle.engine.*` or `ambience.*`; a loop plays one pass of its file); the map's bed with ▶ beside Ambience and Indoors in MapMaker's Map settings (`hearSound.ts`: one at a time, as loud as in a match, MapMaker's music quiet meanwhile, until ■, Map settings closes or a Test starts); or in a match: an Incendiary, Gas, Gravity or Smoke Grenade, the Airstrike Flare, the Flare Gun; a frag thrown at concrete, a metal floor, grass; any vehicle; the map's bed (MapMaker's Ambience to try each on one map).

| Sound | Source (Freesound CC0, author) | Cut |
|---|---|---|
| `loop.fire` | "Fire burning loop" (757203), HenKonen; "Fire Burning Loop" (249418), midimagician | 6 s loops from 5 s and 2 s, 0.5 s crossfade (the first 6 dB down to match) |
| `loop.gas` | "hissing_gas - zischendes gas.wav" (327534), Taberius | 6 s from 3.5 s |
| `loop.smoke` | "Air_escaping.wav" (164623), a deleted account | 6 s from 10 s |
| `loop.pull` | "Void of a Black Hole (fictional)" (568574), ericnorcross81 | 7 s from 5 s, 1 s crossfade |
| `loop.pull.b` (picker) | "Scifi_Generator_Lp" (452768), Euphrosyyn | 7.4 s from 2.6 s (one pulse cycle) |
| `loop.flare` | "ROAD FLARE.wav" (348766), frankelmedico | 6 s from 3 s (after the strike) |
| `loop.flare.b` (picker) | "sparkler_fuse_nm.wav" (316682), Alex_hears_things | 6 s from 1.5 s |
| `bounce.hard` | "Grenade_Bullet_Shell_Drop_03.wav" (520033), xFromarge1; "Rock Dropped on Stone 1_2" (504389), Joao_Janz | 0.5 s, 0.4 s |
| `bounce.metal` | "Metal Plate Hit 4" (784155), loganzsound; "metalimpact_4.wav" (140722), j1987 | 0.45 s, 0.28 s |
| `bounce.wood` | "Rock Hitting Wood 1_11" (504486), Joao_Janz | 0.35 s |
| `bounce.soft` | "Rock Dropped on Forest Ground 1_2" (504428), Joao_Janz | 0.45 s |
| `vehicle.engine.car` | "engine4_loop.wav" (186934), ReadeOnly | 4 s from 1 s, 0.3 s crossfade |
| `vehicle.engine.heavy` | "Driving Tank Engine.flac" (187676), qubodup | 4 s from 0.5 s |
| `vehicle.engine.hover` | "Sci-Fi Engine Seamless Loop" (858707), qubodup | 5 s from 0.5 s |
| `vehicle.engine.flyer` | "Jet Plane Wind Noise Loop of a KC-135 Stratotanker 4" (162414), qubodup | 5 s from 1 s |
| `ambience.city` | "suburban_ambience_windy_distant_traffic_rustles_town_city_nature_reserve" (460114), nickmaysoundmusic | 20 s stereo from 20 s, 2 s crossfade |
| `ambience.nature` | "WINTER Forest day raven calls reverberating and other birds chirps with some wind … North Laurentian Woods" (Articulated Sounds, **Sonniss GDC 2018**) (fix batch 2026-11-30b; was Freesound 523372) | 20 s from 98 s, denoise 12 dB, 48 kbps |
| `ambience.campus` | "WINTER Forest morning crow calls echoing and various birds chirps … North Laurentian Woods" (Articulated Sounds, **Sonniss GDC 2018**) (fix batch 2026-11-30b) | 20 s from 46 s, denoise 12 dB, 48 kbps |
| `ambience.night` | "AMB_Rural_Summer_Night.wav" (425425), AnthonyRamirez | 20 s from 20 s, denoise 12 dB (2026-11-30b) |
| `ambience.industrial` | "General Fusion industrial workshop factory ambience11 overlooking factory floor" (450117), kyles | 20 s from 10 s |
| `ambience.station` | "Space ship atmosphere" (256269), jmayoff | 20 s from 10 s |
| `ambience.desert` | "Looping Gentle Wind Ambience on an Open Desert Plain" (697217), dhallcomposer | 20 s from 2 s |
| `ambience.cold` | "air tone arctic wind blowing, distant water tone, Quaqtaq" (450143), kyles | 20 s from 2 s |
| `ambience.coast` | "Gentle ocean waves birdsong and gull" (518637), jackmichaelking | 20 s from 8 s |
| `ambience.jungle` | "0457 - amazon jungle night" (**Sonniss GDC 2016**, Ambiance; fix batch 2026-11-30b, was Freesound 654009) | 20 s from 56 s, 40 kbps |
| `ambience.cave` | "102 Rain_cave entrance_waterdrops MS STEREO" (Ivo Vicic, **Sonniss GDC 2020**; fix batch 2026-11-30b, was Freesound 392668) | 20 s from 95 s, denoise 10 dB, 48 kbps |

**The beds measured (fix batch 2026-11-30b; owner, 2026-11-29: the woods bed on St. Jasper's had "a strange noise/wind/old" sound).** Each bed's file at its manifest gain, 100 ms frames: the level (median), and the hiss floor (the quietest tenth of frames in 8–16 kHz, dBFS as played), with how noise-like that band is (spectral flatness, 1 = white noise). A bed was taken as noisy when its hiss floor sat within ~25 dB of its level with a flat (noise-like) top band, or the recording itself was lo-fi (cut off below the top octave). Replaced with the best Sonniss match, or its hiss taken down by `denoise` (sonniss-audio.mjs: ffmpeg's afftdn over the source before the cut, so a loop's seam sees the same reduction on both sides); 20 s seamless stereo loops (2 s crossfade), levelled by gain to the others (about -35 to -38 dBFS median as played; the cave and campus sparser and a little lower).

| Bed | Level | Hiss floor before → after | Verdict |
|---|---|---|---|
| `nature` (Woods) | -38.3 → -37.7 | -59.1 (flatness 0.45) → -66.3 | noisy, old recording: replaced (Sonniss Winter Forest day birds, denoised) |
| `campus` (new) | -38.5 | -70.3 | Sonniss Winter Forest morning birds, denoised (replaced 2026-12-01: crow calls; below) |
| `night` | -35.2 → -35.1 | -58.3 → -70.0 | hiss above the crickets: denoised, crickets kept |
| `jungle` | -36.2 → -35.4 | -104 but the file stops at 8 kHz (a 16 kHz recording) → full band, -53.5 is insects (flatness 0.17) | lo-fi: replaced (Sonniss Amazon night) |
| `cave` | -35.9 → -41.0 | -42.7 (flatness 0.45: the bed was mostly hiss) → -62.4 (0.10) | noisy: replaced (Sonniss cave-entrance drops, denoised) |
| `city` | -35.0 | -68.8 | kept |
| `industrial` | -35.3 | -65.5 | kept |
| `station` | -37.2 | -158 (a low hum) | kept |
| `desert` | -35.1 | -80.3 | kept |
| `cold` | -36.1 | -102 | kept |
| `coast` | -36.5 | -61.0 (surf, broadband by nature) | kept |

**Campus** (`campus`, "Campus (quiet quad, breeze)"): offered in MapMaker's Ambience, never chosen by theme; St. Jasper's uses it (docs/map-briefs/st_johns/steps-ambience-campus.json). A map's own choice of an outdoor bed (woods, campus, desert, jungle) turns to the night crickets after dark, as the theme's does. A campus plays them at half (6 dB down; `CAMPUS_NIGHT`, loopAudio.ts; the owner heard them over shots, 2027-01-01): about 1 dB over its own day, which lay 7 dB under them.

**The campus bed replaced (fix batch 2026-12-01).** QUEUE Bugs "St. Jasper's campus bed is crows and odd birds" (owner, 2026-11-30): the 11-30 cut of Winter Forest "morning crow calls" was loud calls, not a quiet quad. Measured instead of listened to (`ffmpeg` to 24 kHz mono, 50 ms frames): the 0.5-2 kHz band's loudest frames (99.5th percentile) over its median show calls as transients. The old cut: 28-38 dB in every 20 s window. Candidates from the bundles' selection (the Drive's `sfx`), each best 20 s window:

| Candidate | Window | 0.5-2 kHz transients | Hiss (8-16 kHz under 0.5-1 kHz) | Notes |
|---|---|---|---|---|
| **Hzandbits "Wind In Trees": Breeze, Grass, Tall, Rustle (GDC 2017)** | 0-20 s | 2.7 dB (2.8 after denoise) | -12 dB raw, -22 to -26 dB denoised 12 | **picked**: a steady breeze in grass and leaves, mid-weighted (250 Hz-1 kHz), no calls; a little low buffeting (4.9 dB) |
| aXLsound "Scottish Highlands": air tone, quiet nature, deserted road (GDC 2020) | 210-230 s | 2.3 dB | -11 dB raw, -19 dB denoised | very quiet (needs +22 dB), mostly low rumble below 250 Hz: thin on small speakers; the runner-up (a far-off hum) |
| Hzandbits "Wind In Trees": Gust, Grasslands (GDC 2017) | 170-190 s | 3.9 dB | +1 dB (hissy) | buffeting 8 dB: rejected |
| Hzandbits "Wind In Trees": Breeze, Reeds, Howl, Whistle | 180-200 s | 6.4 dB | | howls and whistles: rejected |
| SoundBits "Collected Ambiences": Berlin, Alexanderplatz | 250-270 s | 3.0 dB | | a busy square (voices, traffic): too urban |
| Winter Forest: day raven calls, morning crow calls, blizzard with raven | | 28-38 dB | | corvid calls: rejected |

No recording in the selection has a soft songbird without crows or ravens; the bed has none. Cut 0-20 s with a 2 s seamless crossfade, `denoise: 12`, 48 kbps; `gain` 0.155 put its mean at about -33 dBFS in game, with the other beds (-32 to -34; the old cut sat at -25); 0.078 since 2026-12-27 ([Clocks, flags and birds](#clocks-flags-and-birds-2026-12-27)). Swap by ear later (QUEUE Features "Pick engines and ambience beds by ear").

### Every map's bed (fix batch 2026-12-01)

QUEUE Bugs "every map's ambience checked" (owner, 2026-11-29: Sunstone Crag played dripping water: its theme is the tomb's, whose bed is the cave). Each map's bed was listed (its own choice, else by theme, sky and scenery: `ambienceFor` in `packages/shared/src/map/ambience.ts`) and checked against its description. Changes:
- **Two rules in the theme table**, each wrong for every map it touched: by the sea the industrial themes play the surf too (Iron Coast, Midnight Keel, Cormorant Isle, Shingle Point: beaches, a ship, an island; they played machinery), and a dry theme (ruins, temples, saloon) whose scenery is forest plays the woods, not desert wind (Backwoods Lodge, Jade Sanctum, Step Temple).
- **Eleven maps' own Ambience, set in MapMaker** (Map properties → Time of day and weather → Ambience; the steps in `docs/map-briefs/ambience/steps-2026-12-01.json`): Sunstone Crag, Atomic Court and Flavius Rule → Desert; Capitol Mall, Glasswork Office, Grand Marquee and Serene City → City; Cradle of Idols, Serpent Gorge, Vinefall Sanctum and Primeval Park → Jungle.
- **The owner's picks** (2026-12-01, "all bold"; fix batch 2026-12-02, the steps in `docs/map-briefs/ambience/steps-2026-12-02.json`): Bunker Cross and Coldwater Gulch → Desert; Eagle Spires → Arctic; Dead Reel → City; Pantry Raid → None (silent); Outpost Siege → Industrial. Iron Compound, Mercy Ward and The Spillway keep the bed of their theme.

`packages/shared/test/soundPass2.test.ts` holds every map to this table (a new map adds its line), but for the ones the owner is replacing (`test/ownerSlots.ts`), whose bed is the owner's pick.

| Map | Theme | Bed | How |
|---|---|---|---|
| Apex Ring (`apex_ring`) | city (clear/city) | city | by theme |
| Atomic Court (`atomic_court`) | garden (sunset/mesas) | desert | its own (MapMaker, this batch) |
| Backwoods Lodge (`backwoods`) | saloon (cloudy/forest) | nature | by theme, new rule |
| Blackout (`blackout`) | city (night/city) | city | by theme |
| Breakyard (`breakyard`) | prototype (-/-) | none | by theme |
| Bunker Cross (`bunker_cross`) | bunker (clear/mesas) | desert | its own (MapMaker, 2026-12-02: the owner's pick) |
| Rockfall Canyon (`canyon`) | canyon (clear/mesas) | desert | by theme |
| Capitol Mall (`capitol_mall`) | temple (sunset/city) | city | its own (MapMaker, this batch) |
| Cedar Lane (`cedar_lane`) | suburban (clear/hills) | city | by theme |
| Cinder Foundry (`cinder_foundry`) | factory (storm/mountains) | industrial | by theme |
| Citadel (`citadel`) | castle (cloudy/mountains) | nature | by theme |
| Coldwater Gulch (`coldwater_gulch`) | bunker (sunset/mountains) | desert | its own (MapMaker, 2026-12-02: the owner's pick) |
| Concrete Annex (`concrete_annex`) | bunker (overcast/hills) | industrial | by theme |
| Creature Lab (`creature_lab`) | station (-/-) | station | by theme |
| Crossroads (`crossroads`) | city (clear/city) | city | by theme |
| Dead Reel (`dead_reel`) | manor (dusk/city) | city | its own (MapMaker, 2026-12-02: the owner's pick) |
| Diamond Park (`diamond_park`) | city (night/city) | city | by theme |
| Dockside Depot (`dockside_depot`) | factory (dusk/city) | industrial | by theme |
| Dustwater (`dustwater`) | frontier (clear/mesas) | desert | by theme |
| Eagle Spires (`eagle_spires`) | ruins (clear/peaks) | cold | its own (MapMaker, 2026-12-02: the owner's pick) |
| Environment Showcase (`env_showcase`) | prototype (-/-) | none | by theme |
| Erosion (`erosion`) | jungle_temple (cloudy/forest) | jungle | by theme |
| Express Lobby (`express_lobby`) | neon_megacity (night/city) | city | by theme |
| Fernwood Moon (`fernwood_moon`) | forest (dusk/forest) | nature | by theme |
| Flatpack Depot (`flatpack_depot`) | factory (dusk/city) | industrial | by theme |
| Fort Meadow (`fort_meadow`) | garden (clear/hills) | nature | by theme |
| Frost Basin (`frost_basin`) | arctic (snowy/peaks) | cold | by theme |
| Gallows Yard (`gallows_yard`) | castle (night/forest) | night | by theme |
| Glacier Line (`glacier_line`) | arctic (snowy/peaks) | cold | by theme |
| Glasswork Office (`glasswork_office`) | lab (night/city) | city | its own (MapMaker, this batch) |
| Grand Marquee (`grand_marquee`) | manor (night/city) | city | its own (MapMaker, this batch) |
| Grid Rings (`grid_rings`) | station (night/none) | station | by theme |
| Halcyon Station (`halcyon_station`) | orbital (space/none) | station | by theme |
| Hollowmere Manor (`hollowmere_manor`) | manor (storm/hills) | nature | by theme |
| Iron Coast (`iron_coast`) | military (sunset/ocean) | coast | by theme, new rule |
| Iron Compound (`iron_compound`) | military (sunset/hills) | industrial | by theme (the owner, 2026-12-01: kept) |
| Iron Maw (`iron_maw`) | factory (sunset/mesas) | industrial | by theme |
| Midnight Keel (`iron_tide`) | bunker (night/ocean) | coast | by theme, new rule |
| Cormorant Isle (`ironhold_prison`) | bunker (night/ocean) | coast | by theme, new rule |
| Ironworks (`ironworks`) | industrial (-/-) | industrial | by theme |
| Jade Sanctum (`jade_sanctum`) | temple (dusk/forest) | nature | by theme, new rule |
| Cradle of Idols (`jungle_steps`) | jungle_temple (sunrise/mountains) | jungle | its own (the owner's map, 2026-12-26) |
| The Vault (`m3_vault`) | factory (-/-) | industrial | by theme |
| Outpost Siege (`m4_outpost`) | lab (-/-) | industrial | its own (MapMaker, 2026-12-02: the owner's pick) |
| Maple Court (`maple_court`) | garden (sunset/hills) | nature | by theme |
| Market Town (`market_town`) | medieval (cloudy/hills) | nature | by theme |
| Mercy Ward (`mercy_ward`) | lab (night/city) | station | by theme (the owner, 2026-12-01: station hum kept) |
| Neon Galleria (`neon_galleria`) | neon (night/city) | city | by theme |
| Neon Spire (`neon_spire`) | neon_megacity (night/city) | city | by theme |
| Norman Shores (`norman_shores`) | garden (sunset/forest) | nature | by theme |
| Obsidian Orb (`obsidian_orb`) | orbital (space/none) | station | by theme |
| Pantry Raid (`pantry_raid`) | suburban (clear/none) | none | its own (MapMaker, 2026-12-02: the owner's pick, silent) |
| Pharaoh's Reach (`pharaohs_reach`) | egypt (clear/dunes) | desert | by theme |
| Phase 0 Arena (`phase0_arena`) | prototype (-/-) | none | by theme |
| Practice Range (`practice_range`) | prototype (-/-) | none | by theme |
| Primeval Park (`primeval_park`) | forest (storm/forest) | jungle | its own (MapMaker, this batch) |
| Pump Tower (`pump_tower`) | bunker (overcast/mountains) | industrial | by theme |
| Qasr Medina (`qasr_medina`) | desert_city (clear/mesas) | desert | by theme |
| Rail Stockyard (`rail_stockyard`) | factory (dusk/city) | industrial | by theme |
| Ravenscroft Hall (`ravenscroft_hall`) | gothic_estate (storm/forest) | nature | by theme |
| Razor Edge (`razor_edge`) | factory (storm/mountains) | industrial | by theme |
| Reactor (`reactor`) | factory (cloudy/city) | industrial | by theme |
| Riot Junction (`riot_junction`) | city (night/city) | city | by theme |
| Runway Nine (`runway_nine`) | city (dusk/city) | city | by theme |
| Saltmarsh Harbor (`saltmarsh_harbor`) | coastal (overcast/ocean) | coast | by theme |
| Flavius Rule (`sandfall_colosseum`) | imperial (clear/volcano) | desert | its own (MapMaker, this batch) |
| Sandgate (`sandgate`) | desert_city (clear/dunes) | desert | by theme |
| Sandsweep Circuit (`sandsweep`) | canyon (clear/mesas) | desert | by theme |
| Serene City (`serene_city`) | lab (clear/city) | city | its own (MapMaker, this batch) |
| Serpent Gorge (`serpent_gorge`) | ruins (misty/forest) | jungle | its own (MapMaker, this batch) |
| Shingle Point (`shingle_point`) | military (overcast/ocean) | coast | by theme, new rule |
| Silo Complex (`silo_complex`) | bunker (-/-) | industrial | by theme |
| Sky Islands (`sky_islands`) | garden (clear/peaks) | nature | by theme |
| Skyward Yard (`skyward`) | station (-/-) | station | by theme |
| St. Jasper's Military Academy (`st_johns`) | castle (clear/forest) | campus | its own (Campus, 11-30) |
| Step Temple (`step_temple`) | ancient_temple (sunset/mountains) | jungle | its own (the owner's map, 2026-12-26) |
| Sunken Kingdom (`sunken_kingdom`) | egypt (sunset/dunes) | desert | by theme |
| Sunstone Crag (`sunstone_crag`) | tomb (sunset/dunes) | desert | its own (MapMaker, this batch) |
| Sushi Belt Sumo (`sushi_belt_sumo`) | neon_megacity (night/city) | city | by theme |
| Breakthrough Range (`test_breakthrough`) | prototype (-/-) | none | by theme |
| Coverage Test (`test_coverage`) | prototype (-/-) | none | by theme |
| The Spillway (`the_spillway`) | military (clear/peaks) | industrial | by theme (the owner, 2026-12-01: kept) |
| Training Range (`training_range`) | prototype (-/-) | none | by theme |
| Twin Spires (`twin_spires`) | station (-/-) | station | by theme |
| Underdrain (`underdrain`) | city (night/city) | city | by theme |
| Undergate Transit (`undergate_transit`) | lab (night/none) | station | by theme |
| Verdant Ziggurat (`verdant_ziggurat`) | jungle_temple (misty/forest) | jungle | by theme |
| Vinefall Sanctum (`vinefall_sanctum`) | ancient_temple (misty/mountains) | jungle | its own (the owner's map, 2026-12-26) |
| Void Yard (`void_yard`) | station (space/none) | station | by theme |
| Whiteout Station (`whiteout_station`) | snow_outpost (snowy/peaks) | cold | by theme |

**Default sounds of the new and replaced weapons (checked 2026-11-28).** Every weapon's fire sound exists; none falls back to a missing `fire.<name>`. Still synthesised (no recorded pick yet): the Grenade Launcher (`fire.launcher.synth`, a Weapon Manager pick of 2026-11-23, while the recorded `fire.launcher` sits with the Sentry Gun), the Flare Gun (`fire.flare`), the Acid Blaster (`fire.bubble`), the Laser Rifle (`fire.laser`), the Flak Cannon (`fire.flak`) and the Spear's throw (`throw`). Borrowed sounds: the Nailgun fires `door.open` (owner's pick), the Heart Taser `fire.goo`, the Medkit and Medi-Beam `pickup.health`, the Builder `land`, the Woodland SMG, Flintlock and Gilded Pistol share `fire.heavy.b` (the FN FAL). Longer than their fire rate allows within the 6 voices a sound gets (so your own reports are cut early): the Amarillo (`fire.rifle.m4`, 0.44 s at 30 a second), Freeze Ray (`fire.freeze.b`, 0.51 s at 20) and Nailgun (`door.open`, 1.2 s at 12). Active sounds by default: the Acid Blaster gas, the Singularity Cannon the pull, the Flare Gun a flare; the Goo Gun's goo and the Oil Slicker's oil are silent until lit (then a fire).

## Sonniss pass 4: every file in the picker (2026-11-29)

QUEUE "The rest of the owner's Sonniss files as picker alternates" (owner, 2026-11-29: "i cant really do much on that page until all of the sounds get there"). The Drive's `sounds/sfx/` holds 638 files; 140 were in the game before this pass. The other 498 were downloaded (link-shared Drive files download whole from `drive.usercontent.google.com`; 8.2 GB, kept outside the repo), **479 ship as picker alternates** and 19 were skipped. Every one is `lazy`: nothing loads with a match or the menu unless a weapon uses it (an applied Weapon Manager pick) or the picker's ▶ is pressed.

- **Names:** `<slot>.<n>` (`fire.rifle.4`, `impact.melee.12`, `vehicle.engine.tank.3`, `ambience.rain.7`), each with a `label` the picker shows and searches: the slot, the file's own name and its studio ("Rifle: AK47 catacombs burst blanks… (Pole Position)").
- **By picker group:** Guns 27 (rifle 9, SMG 9, heavy 5, pistol 4), Sci-fi and energy 7 (pulse 3, laser 2, plasma, arc), Reload and handling 14 (6 handling, 8 swings `weapon.swing.<n>`), Impacts and explosions 91 (melee 22, flesh 16, stone 7, wood 4, metal 5, hard 5, body 5; 9 casings and shells as `bounce.casing.<n>`; 10 explosions `explosion.alt.<n>`, 4 thunder `explosion.thunder.<n>`, 4 breaks `break.alt.<n>`), Loops 140 (30 loops: fire 4, energy 10, machine 10, alarm 3, magic 3; 41 engines: tank 12, car 9, bike 6, ship 4, jet 4, truck 4, chainsaw 2; 69 ambience beds: scifi 21, rain 13, wind 12, water 10, city 4, cold 4, crowd 2, eerie 2, jungle 1), and three new groups: **Doors, foley and water** 61 (29 doors `door.alt.<n>`, 25 foley and footsteps, 4 vehicle foley, 3 splashes), **Voices and creatures** 72 (41 voices: shouts, grunts, pain, soldier and sci-fi lines; 31 creatures: monsters, zombies, dinosaurs, a dog), **Sci-fi, magic and UI** 67 (36 `fx.<n>`, 31 `ui.alt.<n>`).
- **Cuts** (worked out from each file's 10 ms loudness envelope, then `tools/content/sonniss-audio.mjs` as before): guns the last full-level shot of the take to the next shot or its tail (pistol 0.8 s, SMG 0.7, rifle 0.9, heavy 1.2 at most), `punch: "gun"`; explosions from their loudest hit (a beep-mine's beep left out); other one-shots their first event to where it falls 40 dB under its peak (impacts 1 s, voices, creatures, doors and effects 3 s at most, a longer fade where the cap cuts a tail); loops the steadiest stretch of the take's loud part (mean minus 1.5× its spread, 100 ms blocks) made seamless with `loop`: engines 4 s (0.3 s crossfade, mono), loops 6 s (0.5 s, mono, 40 kbps), ambience beds 12 s (2 s, stereo, 32 kbps).
- **Levels:** each one's `gain` puts its loudest 50 ms (loops and beds: its mean) at its slot's reference sound in game (a gun at its kind's `fire.<kind>`, energy at `fire.plasma`, handling at `reload.start`, melee and flesh at `knife.hit`, a material's impacts at `impact.<material>`, engines at `vehicle.engine.car`, loops at `loop.fire` or `loop.pull` (alarms 4 dB under), beds at the theme's bed, voices and creatures at `death`, UI at `cue.chime`, effects at `pad.launch`), capped at 1.3: the distant gun takes and some casings sit under it.
- **Skipped (19):** 16 clipped gun takes (flat-topped peaks in the original, as pass 3 found: the MG4 both mics, Tavor both, G3 at 55 m, FAMAS at 55 m, FAL at 25 m, L85 at 1 m, Five-seveN at 1 m, the HK416 and Barrett on-gun mics, the Beretta at 25 m, P90 and Glock at 75 m, G36C at 50 m, the M1919 on its turret at 1 m); the MG 42 on a mountain top (far and clipped); the tank machine guns (radio chatter under them); the Arctic Cat's slow onboard take (near-silent: -33 dBFS peak). No duplicates were found (the takes' loudness envelopes compared).
- **Size:** 7.6 MB of Ogg Opus in `public/sounds` (715 files, 12 MB in all): beds 3.1 MB, engines 0.9, loops 0.85, the rest 5-50 KB each. None of it is in a match's or the menu's download unless used.
- **The menu's manifest:** the client imports content/sounds.json through `packages/client/soundManifestPlugin.ts`, which drops the packs, the processing settings, each variant's source file and cut (the client only counts variants: `<id>_<n>.ogg`) and the picker names, which come from `virtual:sound-labels`, imported by the Weapon Manager only. The menu's first JavaScript was 802.8 kB gzipped of 810 before this pass and 812 with the new sounds listed in full; it is 799.3 kB now.
- **Reviewing:** the Weapon Manager (`?mode=weapons&view=manage`): a weapon's Fire, Reload, Explosion or Active slot → Change… lists every group; ▶ previews (it loads that one file), Use picks it. Engines and ambience beds can be heard there too; making one a vehicle's engine or a theme's bed is a content change (`ENGINE_SOUNDS`, map/ambience.ts), not a picker pick.

### The owner's picks of 2026-11-29 (b): short cuts and loops (`wip/weapon-edits-1129`)

The owner's Weapon Manager file (45 weapons, 6 throwables) went in as sent (`apply-weapon-edits.mjs`, every id accepted). Two kinds of pick needed a version of the same take to play as heard in the picker:

- **Fire sounds longer than their fire rate allows** (a sound gets 6 voices; past `6 / rate` seconds your own oldest report is cut with a 15 ms fade and a seventh world copy is dropped). Each gun fires a short cut of its pick, from the pick's own start, in the picker as "…, short (fast fire)"; the long cut stays for the slower guns that share it:

| Sound | Used by (rate) | Length | Voices at its rate | Was (the pick) |
|---|---|---|---|---|
| `fire.heavy.5.fast` | Spin Gun (20/s), Mounted MG (15/s) | 0.29 s | 5.9, 4.4 | 1.2 s: 24, 18 |
| `fire.laser.1.fast` | Laser Rifle (30/s) | 0.19 s | 5.9 | 1.2 s: 36 |
| `fire.railgun.c.fast` | Nailgun (12/s), Plasma Rifle (8.57/s) | 0.49 s | 6.0, 4.3 | 0.8 s: 9.7, 6.9 (the Heart Taser keeps the long one) |
| `fire.pulse.2.fast` | Arc Turret (10/s) | 0.59 s | 6.0 | 1.14 s: 11.5 (the Flak Cannon keeps it) |
| `fire.arc.1.fast` | Arc Caster (6.67/s) | 0.85 s | 5.7 | 1.2 s: 8.0 |

  The shot cuts end where their takes have fallen 20-35 dB under the peak (the M1919 34 dB, the railgun 26, the pulse 21); the arc's crackle and the laser run on, so those two are faded out over their last third (every cut fades over about its last 30 %). The Laser Rifle's pick is a continuous laser source, so at 30 shots a second it is a buzz of the source's first 0.19 s (as the voice cap already made it in game); a dedicated beam loop would suit it better. Within the cap without a cut: the Burst Rifle (`fire.rifle.9`: a seventh voice would start 0.8 s after the first at its fastest clicking, where the take is 40 dB down), the Twin-Shot Rifle (`fire.rifle.3`, 0.907 s against 0.9) and every other pick. `test/shotAudio.test.ts` holds each of the eight fast guns to its cut.
- **One-shots in the Active slot**, which loops its sound while the zone lasts (`AudioSystem.loop`: the whole buffer repeated): the Acid Blaster's acid sizzle (`fire.goo.c`, 0.45 s with a fade at each end, so it would pulse twice a second) and the Vortex Grenade's vacuum (`fire.vortex.d`, a suck and a hit) play seamless loops cut from the same recordings with `loop` (sound pass 2): `fire.goo.c.loop` (the sizzle's steady 0.3-1.05 s, 0.55 s with a 0.2 s crossfade) and `fire.vortex.d.loop` (the vacuum's steady 0.6-1.3 s, 0.5 s, 0.2 s crossfade; the hit left out), levelled to the loops they replace (gas, -27 dB; the pull, -24 dB in game). Both are short, so a listener may hear their grain repeat about twice a second; no step at the seam (its high-frequency energy is within the file's own, as the shipped loops'). **Kept as picked:** the Singularity Cannon's Active `explosion.alt.8` (a reverse explosion: a 3.5 s swell into a hit, with no steady stretch to loop), so its field repeats that swell every 3.5 s. The Singularity's explosion (`fire.vortex.d`) and the one-shot slots stay the one-shots.
- **Fast guns' impact picks** ring over their rates too (Spin Gun `impact.hard.3` 1.0 s at 20/s, Laser Rifle `impact.hard.5` 1.0 s at 30/s, Freeze Ray `fire.freeze.c` 0.51 s at 20/s, Laser Blaster `fx.8` 1.7 s at 7.5/s). These are world sounds where rounds land, spread over many spots, so the cap drops the farthest copies rather than cutting yours; left as picked.
- The lying default (`loop.flare`) is loaded with the zone kinds' defaults now that no throwable picks it (the Airstrike Flare's pick is the gas hiss, the Flare Gun's the fuse).

## Layered explosions (2026-11-29)

QUEUE "Layered explosions" (owner, 2026-11-29: "we need better explosions sounds"). Before, every blast played the one `explosion` boom and the `explosion.debris` crunch. Now a blast is up to four recordings at once (`packages/client/src/audio/explosionLayers.ts`, played by `game/sessionAudio.ts`):

| Layer | What it is | How it plays |
|---|---|---|
| **crack** | the near snap | at once; whole to 10 m, gone by 50 m; louder against the body the smaller the blast; pitch 1.12 (pop) to 0.92 |
| **body** | the boom | at once; level 0.6 (pop) to 1.0 (big), pitch 1.12 to 0.85; a little quieter far off. **A weapon's Explosion pick in the Weapon Manager is the body** (at its own pitch); the other layers still play under it |
| **rumble** | the far layer | delayed by the distance at 343 m/s, low-passed (3 kHz near, 220 Hz floor: 3000 / (1 + d / 40)), louder far off (0.35 near to 1 at 100 m) and for big blasts; pitch 1 to 0.85 |
| **debris** | rubble falling | only after a big blast (size 0.55 or more) or a vehicle, 0.2-0.45 s after the hit plus the sound's travel |

- **Size** comes from the blast's radius (the explode event's `r`; damage follows radius in the weapon tables): 0 at 1.5 m (the ammo box cook-off, the small splash guns), about 0.2 for a 2.5 m grenade pop, 0.55 for a 4.5 m rocket or airstrike bomb, 1 at 7 m and over, and a vehicle going up is always 1 (it keeps its `explosion.vehicle` layer and metal crash too).
- **Indoors**: when the blast is in a room (the room probe, [Interiors](#interiors-sound-like-interiors-2026-12-01); before 2026-12-01 the view's `roofOver`), the crack and body (and half as much of the debris) also go to that room's **echo**, small or large (`AudioSystem`, `echoImpulse`), send 0.3 (pop) to 0.6 (big); the rumble is halved there.
- **Several recordings per layer**: each layer picks at random from its list, never the same take twice running (`NoRepeat`). Each take has a `trim` (dB) that levels it to its layer, and crack and body takes a `skip` (s) so the hit lands with the blast (30 ms before the take's peak; `explosion` plays as it always did).
- **Voices**: each layer is an ordinary world voice (the usual caps: 6 per sound, 40 in all, the farthest given up first); a burst of blasts (more than 3 within 150 ms of each other, an airstrike) plays only the body past the third. The plan reuses its objects and the play options are one reused object, so a blast allocates nothing but its Web Audio nodes. The sfx volume (the master) covers every layer and the echo.
- **Captions unchanged**: only the body captions ("Explosion", as before); the other layers play with the caption key `explosion.debris`, which captions nothing. Nothing is drawn, so Reduce flashing is unaffected.
- **Loading**: the layers' recordings are `lazy` picker sounds; SessionAudio asks for them with the weapons' own (about 300 KB of Opus with a match's sounds).

### Which recording is in which layer

Sorted without listening by `node tools/content/explosion-layers.mjs` (`--write` updates the table): it decodes each shipped file and measures `length` (to 40 dB under its peak), `loud` (the loudest 50 ms, at its gain), `attack` (onset to peak), `head` (the spectral centroid of the first 120 ms), `centroid` (of the whole) and `low` (energy share under 150 Hz). The rule (`layerOf`): labelled debris → debris; peak more than 340 ms in (a swell) → unused; 2.5 s or longer and soft-fronted (peak 60 ms or more in) or thin in the lows (under 30 %) → rumble; under 2 s with a bright front (head 800 Hz or more) → crack; the rest → body (`explosion` is always a body). The result, in `content/explosion-layers.json`:

| Layer | Recordings (measures: length s, attack ms, head Hz, centroid Hz, low share) |
|---|---|
| crack | `explosion.alt.4` GORE Head Explode 6 (1.57, 100, 872, 2245, 0.38); `explosion.alt.5` Bluezone BC0237 impact 017 (0.95, 230, 1231, 433, 0.72) |
| body | `explosion` Bluezone explosion outdoors large 005 (2.0, 310, 628, 307, 0.51); `explosion.alt.3` Future Weapons 3 Grenade Launcher 2 Hit 2 (1.21, 80, 345, 397, 0.63); `explosion.alt.7` BROKEN EXPLOSION Boomy Crack (3.29, 0, 338, 214, 0.63) |
| rumble | `explosion.alt.1`, `explosion.alt.2` the beep-mine explosions (3.5, 180, very low: 0.93 and 0.96); `explosion.thunder.1` to `.4` (3.4-3.5, 20-170 ms, 205-394 Hz) |
| debris | `explosion.debris` Bluezone debris falling rock dust 002; `explosion.alt.10` Woosh Debris |
| unused | `explosion.alt.6` transition whoosh hit (peak 360 ms in), `explosion.alt.8` Reverse Explosion (2060 ms), `explosion.alt.9` Planes Takeoff BOOM (3010 ms): swells that would put the hit late; still in the picker |

**Changing it**: move an id between the lists in `content/explosion-layers.json` (any sound id works, a Weapon Manager alternate too), and add it to `"pinned"` so a later `--write` keeps it there; `trim` and `skip` are per id. The unit tests (`packages/client/test/explosionLayers.test.ts`, `tools/content/test/explosion-layers.test.mjs`) hold the table to the rule for ids not pinned.

**Hearing it**: in any match, throw a grenade (a small pop: crack and body) and fire the Rocket Launcher or call an airstrike (the big boom, its rumble and debris); stand 60-150 m from a fight to hear the rumble arrive after the flash, and set one off inside a building for the room echo. The e2e flow `offline` sets off a 6 m blast 30 m away and checks its layers.

## Gunfire from afar (2026-12-27)

Sound pass 3 (owner, 2026-11-29, approved again 2026-12-26): somebody else's gun, the farther off it is, is later, duller and another sound altogether (`audio/farShots.ts`, `FarShots`; `SessionAudio.report`).

- **Late by its way.** The report comes as long after the shot as sound takes (343 m/s): with the flash close by, half a second after it from 170 m. A shot waits in a list of 256 kept places (nothing is made per shot) and goes to the mixer up to 50 ms ahead (200 ms at a very low frame rate), so it is on time whatever the frame rate.
- **Another recording.** Between 45 and 80 m the gun's own close recording gives way to a far one of its family, seven of the bundles' takes the game already had in its picker: light (`fire.smg.1`, `fire.smg.3`, `fire.pistol.2`), rifle (`fire.rifle.7`, `.9`), heavy (`fire.heavy.2`, `.3`); 38 kB in all, 27 kB more than a match loaded before. The heaviest rounds are the lowest. Beams, launchers and suppressed guns keep their own sound. The low-pass that dulls every sound with its distance stays as it was.
- **What stands round it** (`audio/surroundings.ts`, `Surroundings`): a gun outdoors is in a street (house fronts on at least four of eight sides within 45 m), among hills (rising ground 30 to 160 m off on three of eight, or such scenery round the map) or on open ground. A street throws the shot back in slaps, hills roll it about, over open ground it dies away: two echoes beside the two rooms' (`ECHO_SHAPES`; our own code). Probed by a few rays on a grid of places and kept (14 to 80 µs a probe). By place: Market Town 86 % street, Serene City 93 %, Canyon and Coldwater Gulch all hills, St. Jasper's 87 % open and 13 % street. Under a roof the room's echo stays.
- **A crowd.** A far burst rings out once, after its last round, not once a round (`chain`); with more than 28 voices sounding, a shot from between 45 and 80 m plays only the louder of its two recordings; a shot that would give way at once to nearer ones is never built. Twenty rifles firing 90 to 223 m off: 34 % of their shots are heard against 20.5 % before, the nearest four over 95 %; a gun with the trigger held takes at most 4 voices.
- **Handed over early, not in the way early.** A shot goes to the mixer up to 50 ms before it is heard. Only voices that will still ring at that moment count against the limits, and one that gives way to it rings until then (`voiceToSteal`'s `when`): without that, near rifles in a crowd were cut short 70 times a minute instead of 61.

## Near misses (2026-12-27)

Sound pass 3, the owner's words: "sharper cracks for rifles and snipers, softer whizzes for pistols and SMGs, and several variants that grow louder on closer passes … surface-specific snaps and ricochets for nearby hits" (`audio/nearMiss.ts`, `NearMiss`). Before, one recording played for any round within 1.6 m, and only for one that ended beyond you within the same tick, so a rifle's round from farther than about 14 m was silent.

- **Going by.** A round faster than sound (500 m/s and up at the muzzle: rifles, marksman rifles, snipers, machine guns) **cracks** within 3.5 m of your head; a slower one (pistols, SMGs, revolvers, shotguns) **whizzes** within 2.5 m; a beam whizzes higher. Louder the closer (over half as loud at the edge of it, the distance itself takes the rest), at the place it passes and as long after the shot as it flies: from far off you hear the crack first and the gun after it. One a shot (its nearest pellet), at least 35 ms apart, not within 4 m of the gun, never your own and never one that hit you. The heaviest rounds go by lower.
- **Still in the air.** A round that hasn't landed when its shot is told is followed on along its line, with its drop, as far as you; one ray looks whether the level lets it (only for a round that would go by somebody on this screen).
- **Landing beside you.** On top of the surface's own impact: within 4 m a **snap** (stone lower, metal, ice and glass higher, wood dull) or, in soft ground, a **thup**; within 6 m now and then a **ricochet** off metal (about every second round), sheet metal, stone and other hard ground, more often the flatter the round came in. At most a snap every 60 ms and a ricochet every 180 ms.
- **On a shared screen** by any local player's head but the shooter's own, whoever it comes nearest to. Heads are where the eyes are: lying down, a round that would have hit you standing goes over.
- **Takes** (Freesound, CC0; names in content/licenses/freesound-cc0.txt): 4 cracks, 4 whizzes, 3 snaps, 2 thups, 3 ricochets, 30 kB. The one recording from before (three rounds in a row) is out.
- **Caption:** "Shots nearby" for all of it, one line for a round's snap and its ricochet.

### The crowd, before and after (2026-12-27)

Two Team Deathmatches of 64 bots were recorded (a minute each, after 20 s) and played again through the engine as it was and as it is, with the bots in turn as the listener (16 of them; for a shared screen 8 pairs and 4 fours). A minute and listener:

| | St. Jasper's (1,267 shots, nearly all rifles) | Market Town (796 shots, spears and lasers, close in) |
|---|---|---|
| Near reports heard (under 45 m) | 254 → 258 | 382 → 385 |
| of them cut before their body was over | 61 → 64 | 26 → 31 |
| Far reports heard | 652 → 644 | 177 → 175 |
| Sounds that gave way unheard | 339 → 343 | 384 → 386 |
| Voices in use, mean and 95 % (limit 40) | 12.0, 27 → 12.4, 28 | 23.7, 39 → 24.1, 39 |
| Rounds going by or landing beside you | 18 → 50 | 17 → 18 |
| Their caption (new lines; share of the time it is up) | 11 → 23; 16 % | 8 → 9; 5 % |

Two and four players on one screen on St. Jasper's: near reports 481 → 485 and 626 → 629, cut short 123 → 125 and 183 → 187, voices 16.6 → 17.0 and 20.9 → 21.5. A shot's work on the main thread: the middle one 6 µs before and after, the slowest in a thousand 6.6 → 1.8 ms (it looked at the level at once for every one; now one place at a time). Short-lived memory: the mixer's own went down by 2 MB a minute, looking round for rooms, streets and lines of sight adds about 8 MB (100 kB a second in all).

## Interiors sound like interiors (2026-12-01)

QUEUE Features "Interiors sound like interiors" (owner, 2026-12-01: "a and b"; not (c), wall occlusion). Under a roof the outdoor bed gives way to an indoor one, and everything heard under a roof rings in its room.

- **What counts as a room** (`audio/roomEcho.ts probeRoom`, the view's `roomShape`): a level box straight overhead within 40 m (the effects world's ray, as the weather's `roofOver`; terrain and trees' limbs are not a roof) and walls on at least 5 of 8 level sides within 24 m; or, where walls are few, the roof still overhead 10 m out on all four sides (a hangar's middle). A porch roof or a bus shelter is not a room. Nine rays (four more only where walls are few), about 0.15 ms.
- **Small or large** (`roomSizeOf`): the roof 5 m or more over the point (a head or a muzzle: a room about 6.5 m tall), or the room 14 m or more across (the geometric mean of its widths along four lines, so a long corridor is narrow), is large; else small. On St. Jasper's the quad is outdoors, the offices and dormitories small, the refectory large (`packages/client/test/roomProbe.test.ts`).
- **A chapel and an indoor pool ring as themselves (2026-12-27; owner, 27 Dec 14:56 UTC: "distinct chapel and pool echoes").** Two more places, by what stands there and not by the map's name, so they work on every map (the probe asks the view what its walls are made of and where the map's water lies: `game/fxMap.ts roomLook`):
  - **`nave`**, a high hall of stone: a large room with at least 3 of its 8 walls, and 60 % of them, stone or rock (glass says nothing: a chapel has windows, so has an office tower), and at least 9 m from floor to ceiling at the point or up to 8 m out, so the side aisles and the gallery belong to it. Chapels, crypts, caverns: on 7 of our 98 maps.
  - **`pool`**, water under the same roof: a pool's edge within 8 m, in sight, at most 6 m under the point or 3 m over it. Any size of room; on 10 maps.
  - **Their impulses** carry the same energy as the others and take the large room's send (0.075), so they are different, not louder. The nave: far reflections at 37 to 211 ms, a warm tail that rings for about 3.2 s (the large room's: 1.8 s), a fifth of it in the first tenth of a second. The pool: a thick cluster at 9 to 67 ms, the slap back and forth between tiled walls every 73 ms, a tail of 2 s that stays bright, close to half of it in the first tenth of a second.
  - **Made when the first sound in one asks** (`echoFor`, `echoWork`: 2 ms a frame, some 20 ms in all); until then the large room's stands in. A match without a chapel or a pool never makes them.
- **Two impulses** (`AudioSystem`, `echoImpulse`; one convolver each, made once): **small**, the blasts' echo as it was (early reflections at 11-53 ms, a 0.6 s tail); **large**, sparse early reflections at 29-131 ms and a 1.8 s tail that darkens as it dies (a one-pole low-pass closing over the tail), scaled to the small one's energy so a send means as much in either room. Both our own code (no recordings).
- **Everything under a roof** (`echoShareOf`, `AudioSystem.roomEcho`): a sound whose options don't name an echo is sent to its room's echo at `ROOM.send` (small 0.05, large 0.075) times its group's share: shots 1 (a knife swing 0.5), impacts, bounces, breaks and knife hits 0.9, deaths, doors and glass cracks 0.8, footsteps, landings and traps 0.7, reloads, dry fire, weapon raises, throws, splashes 0.6, blood 0.5. Not the interface, the announcer, music, beds, loops, engines or a near miss's whizz. Your own sounds take the room you are in (the listener's, below); others' take the room where they are, probed on a 2 m grid and kept 2 s (`RoomCache`: a burst from one spot costs one probe); sounds more than 60 m off take none. Blasts keep their own sends (`explosionLayers.ts`), now into their room's size.
- **Indoor beds** (map format **v59**, `indoorAmbience`; MapMaker → Map properties → Time of day and weather → **Indoors**, `ed-ambience-indoor`, one undo step): under a roof the outdoor bed fades down to 15 % (a door's or a window's worth) and the indoor bed up, following the listener's indoor level: the camera probed four times a second, eased over 1 s each way (`ListenerRoom`). A map without one keeps its outdoor bed, a third lower under a roof (now in clear weather too, not only in rain). Loaded lazily with the match, like the outdoor beds (`AmbienceBed.ids`).
- **On a shared screen (SS-BEDS, 2026-12-21):** the beds take every view's indoor level, averaged (`sharedIndoor`, game/loopAudio.ts; each other player's level from a ListenerRoom at their ears, session.ts `bedIndoorLevels`). One player in a hall and one outside hear both beds at a doorway's mix (St. Jasper's: hall 0.5, campus 0.575), whichever player is where. Before, the beds followed the first player alone. The screen keeps one listener: the room echo is still the first player's, no bed plays louder than solo, and the night bed swaps as before. e2e `splitbeds`. **What that proves:** the flow and the unit tests read the gains the game asks for (commanded gains). Headless Chromium plays no sound, so nobody has listened to it yet. Still missing: a listening check on real speakers or headphones (one player in a room and one out, both orders, against solo and same-room), for the owner's hardware list (GPT MASTER, SS-BEDS).
- **Per room type or set piece: not done.** A set piece's own bed would need the played map to keep which placement a room belongs to (the expansion drops placements); a later step if the owner wants it.
- **St. Jasper's**: Indoors → Hall, set in MapMaker (`docs/map-briefs/st_johns/steps-indoor-ambience.json`).
- **Reduce flashing**: sound only; nothing drawn.

| Bed | Source (Freesound CC0, author) | Cut | Level in game |
|---|---|---|---|
| `ambience.indoor.hum` "Office hum (lights, air)" | "Room Tone Office Industrial Ambience 01" (203297), mzui | 20 s stereo from 40 s, 2 s crossfade, 36 kbps | -35 dBFS mean (gain 0.133) |
| `ambience.indoor.hall` "Hall (big quiet room, vents)" | "room tone large convention hall ventilation +bass" (451615), kyles | 20 s from 70 s | -40 (0.085; -34 until 2026-12-27) |
| `ambience.indoor.cellar` "Cellar (drips, pipes)" | "wind, basement, dripping water" (181249), mario1298 | 20 s from 30 s, 40 kbps | -35 (0.068) |
| `ambience.indoor.hangar` "Hangar (big shed, rattles)" | "ambience_big hangar" (848923), michaelkroz | 20 s from 90 s | -34 (0.14) |

Picked by measure (each candidate's 20 s windows: median level, the 0.5-2 kHz band's 99.5th percentile over its median for calls and clatter, the lows' for thumps): steady windows with no voices; the office hum and the hall are the steadiest (2-2.6 dB of mid transients), the hangar 3 dB, the cellar's drips 10-15 dB over a draught. Rejected: Freesound 454170 (a cellar room tone, mostly sub-bass rumble), 454335 (drips over near silence: no bed), 708021 and 474829 (office tones, near-duplicates of the pick), 451614 (a convention hall with clatter every few seconds), 848926 (a small hangar, swelling 20 dB). The previews stay outside the repo (`tools/content/freesound-fetch.mjs`). Swap by ear later (QUEUE "Pick engines and ambience beds by ear").

**Hearing it**: on St. Jasper's walk from the quad into the refectory (the Campus bed fades and the Hall bed comes in over a second; a shot there rings for about a second and a half) or the offices (a short room echo). The tests: `packages/client/test/roomEcho.test.ts` (the room rule, which sounds ring, the fade, the cache, both impulses, AudioSystem routing to each echo, the bed crossfade), `roomProbe.test.ts` (St. Jasper's), `packages/shared/test/indoorAmbience.test.ts` (format v59, the command, the beds); the e2e flow `editorenv` (Indoors in Map properties, then in TEST a placed room: the probe, the beds fading in and out as the ear walks in and out, your shot into the small echo).

## Clocks, flags and birds (2026-12-27)

Owner, 27 Dec 14:56 UTC (GPT's list, "Academy details and sound"): "Try clock chimes, flags and birds outdoors … Protect speech, footsteps and combat cues." `packages/client/src/game/mapSounds.ts`: what stands on a map sounds, on every map that has it. No map setting and no new map format; put a clock face on a tower in MapMaker and it chimes. Sound only, on each screen by itself, no captions (they would say nothing you can act on).

- **The clock** (`place.clock`): faces of `kit.sign.clock_face` at scale 0.6 or more; faces within 14 m of each other are one clock. Every 150 s of the match's own time, so everyone hears it at once, four notes of the Westminster quarters (1793, public domain), the change by the quarter. Never on joining, nor when a match starts again. The bell is ours (`synth.ts` `bell`: a cast bell's partials with its minor third, each a resonator; 20 ms to make). Its note is a small bell's (622 Hz): a lower one (415 Hz) lies where the breeze is strongest, and a recording of the page had no chime in it at 45 m.
- **The flag** (`loop.flag`): at the top of `kit.monument.flagpole`, `prop.flag` and `prop.so_flagpole`, the two nearest within 34 m, harder and quicker in the wind.
- **Birds** (`place.bird.*`, four of them): on a map whose outdoor bed is Campus, by day, in fair weather. Every 6 to 15 s one bird calls one to three times from a treetop 12 to 48 m from a player. A shot or a blast within 40 m of you or of the bird silences them for 9 s, so in a fight there are none.
- **Indoors** all of it is down to a quarter, and dull.
- **Quieter than steps** (loudest 50 ms, at the ear, in dBFS):

| | 5 m | 10 m | 15 m | 25 m | 40 m | 70 m |
|---|---|---|---|---|---|---|
| Somebody's footstep on concrete | -35 | -42 | -46 | -51 | -55 | -60 |
| A bird (from 12 m on) | | | -46 | -51 | -55 | -60 |
| The flag at a pole's top | -41 | -48 | -52 | -57 | | |
| The clock (no louder nearer than 40 m) | -37 | -37 | -37 | -37 | -37 | -42 |
| For comparison: the Campus bed, everywhere | -39 | -39 | -39 | -39 | -39 | -39 |

The clock is the one thing louder than a step 10 m away, for four seconds every two and a half minutes; a step 3 or 5 m away stands out while it chimes as it does without.

**The academy's two beds are 6 dB lower than the other maps' (Campus 0.155 → 0.078, Hall 0.17 → 0.085; no other map uses either).** What a sound's level says nothing about is whether the bed covers it. Third octave by third octave (`docs/verify/2026-12-27-academy-sounds/mask.mts`), somebody's step on concrete stood 3 dB out of the breeze up to 4.5 m, on wood 5 m, on grass 15 m; 6 dB lower it is 8.5 m, 9 m and 30 m, and indoors 4 → 7.5 m. The same table for the other beds: that folder's README.

| Sound | Source (Freesound CC0, author) | Cut |
|---|---|---|
| `loop.flag` | "A flag flapping in the wind, at the small village of Assem Souk, in the High Atlas (Morocco)." (154794), felix.blume | 10 s from 47.5 s (its steadiest), 1.5 s crossfade, 40 kbps |
| `place.bird.cardinal` | "cardinal.wav" (572420), misternormmedia | 3.7 s |
| `place.bird.chickadee` | "Black Capped Chickadee bird call" (703254), nfrae | 1.3 s |
| `place.bird.titmouse` | "titmouse call" (271150), seth-m | 1.3 s |
| `place.bird.sparrow` | "White-crowned Sparrow Chirp" (695297), Zott820 | 2.2 s |

All five with `denoise: 12` but the flag. Tests: `packages/client/test/mapSounds.test.ts`. **Nobody has listened to it on speakers yet.**

## Under water (2026-12-27)
Owner, 27 Dec 14:56 UTC (GPT's list, five campus approvals): "Build on drowning across the game. Show air only while
submerged, recover it gradually, muffle sound, add bubbles and increasingly urgent breaths, give a subtle low-air warning and
a gasp after a long dive." On every map with water deep enough; 15 s of air and 10 damage a second after it stay as they were.

**The air** (`sim/liquids.ts` `stepBreath`): counted in ticks used. It goes with your eyes under water, wherever you look from (small,
large, crouched, leaning), and comes back four times as fast with them out (`BREATH_BACK`: all of it in under 4 s; until then one gulp
gave it all back). The host counts it, sends it in your own state (`br`) and hands it over with the match; your page counts the same
way between two states (`prediction.ts`, `breathPrediction.test.ts`: equal for every input over a 200 ms link). A page whose host doesn't say
`br` shows no meter.

**On the HUD** (`game/dive.ts`, `hud.ts` `setAir`): the row "Air 12" with its bar in stamina's place, only while you are under and half a
second after (treading water would make it flicker). Cyan, amber from 5 s left, red from 2 s, each change over 0.8 s. From 5 s a dark
edge comes in slowly, 0.6 of the low-health one at most and drawn by it, so there is one edge, not two. Nothing blinks or jumps,
with Reduce flashing on or off. In split screen each view has its own; in a quarter of the screen it takes armour's row.

**What you hear:**
- *The world muffled.* Each player's sounds go through a way of their own (`audio.ts` `earOut`); under water it lets through what is
  below 520 Hz, turned over 0.12 s. In split screen the others hear on as before; the rooms' echoes, which all share, are muffled when
  everybody is under. The menu, the announcer, messages, music and your own breath stay clear (`inside`).
- *Bubbles* every 2.4 s, down to 0.8 s as the air goes; from 7 s used a *straining throat*, every 2.8 s down to 1 s. Up after 8 s or
  more a *gasp* and three breaths that calm down; after 3.5 s a breath; after less nothing. Only the diver hears them.

| Sound | Made of | Gain |
|---|---|---|
| `dive.bubbles` | a clutch of short rising tones, larger ones lower | 0.34 |
| `dive.strain` | a closed throat: a low, wavering voice under noise | 0.5 |
| `dive.gasp` | air drawn in fast through an open mouth | 0.62 |
| `dive.breath` | a breath in and out | 0.3 |

All four come from our own synthesiser (`synth.ts`, three to four variants each), so there is nothing to credit. Captions: "Running out of
air", "Gasp for air". Tests: `dive.test.ts`, `breath.test.ts`, `breathPrediction.test.ts`; the flow `air` (one, two and four players). Not
tried: real speakers, a phone.

## Group 1's own sounds (2026-12-15)

The four new kinds of docs/weapons/2026-12-14-group1-plan.md borrowed other guns' sounds when they landed; this pass gives each its own (the lead's go, 2026-12-15; `wip/group1-sounds`). All from the owner's Sonniss files (Drive `sounds/sfx/`). Where a cut already in the picker fitted and no other weapon used it, it is used as it is; three new cuts were made with `tools/content/sonniss-audio.mjs` (`ONLY=…`, the source files downloaded from the Drive as before, kept outside the repo).

| Weapon | Moment | Sound | Source |
|---|---|---|---|
| Stormvolt Blaster | fire (every 0.37 s) | `fire.arc.d` (0.40 s, as cut in pass 4) | Rock The Speakerbox: SORCERY - DESIGNED - MAGIC ELECTRIC Cast Large |
| | a bolt's hit, and its leap (the `arc` event's `b`: `BOLT_LEAP_SOUND`, sessionAudio.ts) | `fire.arc.b` (0.35 s), the leap at 0.7 | SoundMorph ENERGY: electric_fuse-08 |
| Hyper Lumen Rifle X | release | `fire.railgun.e` (1.3 s); by the charge (`chargeVoice`): a tap at 0.55 gain and 1.2 rate, a full charge at 1 and 1 | Async Audio Sci-Fi Blaster: Blast Laser 4 |
| | charging | `loop.energy.4` looped (`view.wind`, `loop: true`), its rate 0.75 empty to 1.5 full, gain 2 (a quiet bed in the library) | SoundMorph ENERGY: handheld generators 6 |
| Repulsion Cannon | blast | **`fire.repulsion`** (new: 0.08 s + 1.5 s, a 0.5 s fade; gain 1.19, level with the borrowed `fire.railgun`) | David Dumais Audio Magic Sound FX Pack 1: Magic_Transformation03 |
| | wind-up (15 ticks) | **`fire.repulsion.windup`** (new: 4.05 s + 0.27 s, the riser's last rise to its peak; gain 0.81, about 6 dB under the blast) | 344 Audio Supernatural Ghosts: Piercing Riser, Harsh, Metallic, Layer, Creepy, Horror 7 |
| Gravity Inverter | goes off (`float`) | `fx.30` at 0.8 rate (a low knock), with **`inverter.lift`** (new: 1.3 s + 2.3 s of the shimmer's first swell, a 0.7 s fade; gain 0.76) 1.5 m up | David Dumais Audio Spells Magic 1: Magic_Spells_Impact_Creation20; Articulated Sounds Magic Elements vol.2: MAGIC GENERIC Texture, Shimmer, Processed Glass, Reversed Layer, Disturbing, High |
| | shot (`pop`) | `fx.30` at 1.35 rate, 0.7 gain | as above |

- **Wind-up and charge sounds** (`game/windAudio.ts`): a weapon's `view.wind` (`{ sound, loop?, rate?: [empty, full], gain? }`; content/weapons, checked by tools/content/weapons.mjs: only on a gun with `windupTicks` or `charge`) plays while its trigger winds. A loop is held, moved and pitched every frame and faded out over 0.06 s the moment the gun fires or is let go; a one-shot plays as the wind-up starts, and again when it starts over (the Repulsion's wind-up resets with each blast). Yours from your prediction (`windNow`); everyone else's from `PlayerSnapshot.wu` (how far, 1..100; docs/MULTIPLAYER_PROTOCOL.md section 38), sent only for a gun with a wind sound. The Railgun and LMG wind up too and stay silent: a pick for them is a content change.
- **Levels:** set so the loudest 50 ms sit where the borrowed sound sat in game (the Repulsion's and Lumen's `fire.railgun` at 1.06; the Stormvolt's `fire.arc.1.fast` at 1.3 matches `fire.arc.d` at 0.38 within 0.1 dB), the wind-up under the blast, the lift's shimmer under its knock. None were listened to in this session; the owner can audition and swap each in the Weapon Manager (Fire, Hit), and the new cuts are in its picker (Repulsion: force blast, Repulsion: wind-up wail, Gravity Inverter: lift shimmer).
- **Size:** 31 KB of new Opus (blast 9 KB, wind-up 3 KB, lift 19 KB); every one `lazy`, loaded with a match.
- **Tests:** `client/test/windAudio.test.ts` (the loop pitched and cut on release, the one-shot once per wind-up, a gun without one silent), `shared/test/mechanics.test.ts` (`wu` while the Repulsion and Lumen wind, gone after the shot, none for the Railgun), `shared/test/snapshotBinary.test.ts` (version 10).

**Rewind Mine** (2026-12-25; synth.ts, ours): `rewind.tick`, each step of its hand, a tick swelling and cut off (the step it arms with is the loudest); `rewind.snap`, sent back: ticks the wrong way round, ever faster, into a bell that swells and stops, at the mine and for whoever went, where they are now; `rewind.fail`, nowhere to go: three dull knocks; `rewind.break`, shot: a spring let go and cogs. Captions: "Rewind Mine ticking", "Rewind!", "Rewind Mine jams", "Rewind Mine breaks". Its pickup is `pickup.rewind` (SoundMorph Mechanism WindUp_003, the last clicks of a clockwork wound up); a throwable's own pickup sound is `pickup.<throwable>` where there is one. Loudest 50 ms in game: tick −28 dB (−21 as it arms), the rest −11 to −12.

## The Barrier Foam Cannon's sounds (2026-12-23)

Four are synthesised by the game (`audio/synth.ts`; no recording in the owner's folders is foam, rubber or a squeak, and the snow steps, the nearest dry crunch, already mean footsteps here). **Made by measurement and by picture, not by ear.**

| Moment | Sound | Recipe | What it is |
|---|---|---|---|
| Fired | `fire.foam` | `foamshot` | A hollow, wet thoomp: a falling low note, a second one above it that a small speaker can play (53 % of it lies over 300 Hz), two late bubbles |
| Sets | `foam.set` | `foamset` | A breath of air and three rubs, each shorter and higher: a squeak. Caption "Foam setting" |
| A round stops in it | `foam.hit` | `foamhit` | A dull pock, 0.12 s, no ring |
| Shot to pieces | `foam.break` | `foambreak` | A dry crunch, thick at first and thinning out. Caption "Foam breaks" |
| Picked up | `pickup.barrier_foam` | (recorded) | Sonniss 2017, SoundMorph: Mechanism - Designed Mega Steam Lever-001, 0 s + 1.10, fade 0.5 |

**The pickup's recording:** `SoundMorph - MECHANISM/Mechanism -  Designed Mega Steam Lever-001.wav` from the Sonniss GDC 2017 Game Audio Bundle (creator SoundMorph; royalty-free, no credit needed, under the bundle's own licence, approved by the owner on 2026-11-06). Done to it by `tools/content/sonniss-audio.mjs`: the first 1.1 s cut out, a 0.5 s fade at the end, level set, saved as Ogg (`public/sounds/pickup.barrier_foam_0.ogg`, 7 KB); played at 0.53. Only that file is in the repository, with its source in content/sonniss.lock.json and content/provenance.json.

A wall that stood before you joined doesn't squeak, and an oldest that makes room for a third goes quietly. A weapon has a pickup sound of its own by having one in content/sounds.json, `pickup.<weapon>` (`pickupSoundOf`, sessionAudio.ts); every other gun keeps `pickup.weapon`. Tests: client/test/foamSounds.test.ts.

## The EMP's sounds (2026-12-26)

Seven are synthesised by the game (`audio/synth.ts`), one is recorded. **Made by measurement and by picture, not by ear.**

| Moment | Sound | Recipe | What it is |
|---|---|---|---|
| Charging | `emp.hum` | `emphum` | A steady hum that climbs a fifth as the charge fills (played faster), for everybody near. Caption "EMP charging" |
| Fired | `fire.emp` | `empshot` | A low, round whum, no crack |
| The pulse | `emp.burst` | `empburst` | A soft thump, a breath of mains hum cut short, then nothing. Caption "EMP pulse" |
| A vehicle or turret goes off | `emp.down` | `empdown` | A motor's tone falling and cut short. Caption "Power out" |
| It runs again | `emp.up` | `empup` | The same tone rising till it holds. Caption "Power back" |
| Your own display is out | `emp.jam` | `empjam` | A thin steady whine, low, only for the one jammed, for as long as it lasts. No caption: JAMMED stands on the screen |
| Your display is back | `emp.back` | `empback` | One soft chime, two notes a fifth apart (not after dying). Caption "Systems back" |
| Picked up | `pickup.emp` | (recorded) | Sonniss 2016, SoundMorph: Future Weapons 2 - Source - ammunition_elements_13, 0.52 s + 0.70, fade 0.15 |

A stopped vehicle's engine loop fades out and starts again with its power (`EngineSounds`). A thing already off when you come, or destroyed while off, makes no sound (`MountState.takePower`). The two loops are the first synthesised ones: whole turns over one second, so the end runs on into the start (`SYNTH_LOOPS`; client/test/audio.test.ts measures the join). On a shared screen each player has their own whine and chime. Tests: client/test/empSounds.test.ts.

## Characters' reactions (2026-12-30)

Owner, 2026-12-30: wordless reactions from the sound library we ship; spoken lines stay for later. `content/character-reactions.json` holds the clips per kind of voice (man, woman, robot, undead, monster, spirit, alien, small, beast, dog, pig, silent) for three moments: **hurt**, **down** and **effort**. `audio/reactions.ts` picks the kind (`byLook`, else the look's name theme, else its body) and the clip (in turn), and `game/sessionAudio.ts` tells it what happened. Nothing is sent and the match knows nothing of it.

- **Hurt:** a hit in the flesh, said once the message is read, so a hit that kills is only the cry. One person's hurts keep 2.2 s apart; heard to 22 m.
- **Down:** over the fall's own sound; heard to 35 m.
- **Effort:** a landing at 9 m/s or more, or the fourth jump in 6 s; your own and your couch partners' only, at most every 8 s.
- **A crowd stays few voices:** other people's hurts and cries give way once 2 hurts or 3 cries have started within 0.3 s on the whole screen. The people playing on this screen are never cut off: their own hurt or cry always plays and counts towards that limit, so with four seats hit at once more than 2 can sound. And one person's next clip takes over from their last (`chain`). What gives way makes no audio node. Each clip is cut to a second or less (`PlayOptions.most`).
- No clip with words in it and no child's voice.
- To change one: edit the table; a new character needs a line only where its theme and body say the wrong kind.

## A reload, stage by stage (2026-12-29)

Your own guns only (`game/reloadSounds.ts`, read off `LocalPlayer.reloadNow`; others' reloads make no sound). All are
recordings the game had; nothing is sent. The start stays the weapon's own (`view.reloadSound`), at the key press.

| Moment | Sound |
|---|---|
| Magazine in | `reload.end` |
| Finish, rounds were left (nothing is chambered) | `foley.25`, a cloth rustle, gain 0.45 |
| Chambering (empty), a little after it begins, so it doesn't meet "magazine in" | `reload.bolt`; pistols, machine pistols and SMGs `reload.tt33` (a slide) |
| Finish, chambered | `reload.end.b`, gain 0.85 |
| Each shell in | `reload.shell`, one take at four slightly different pitches |
| Finish of a shell reload | `reload.end` |

Each gun's sounds share a chain (a new one fades the last out over 0.12 s), a pair's are panned to their hand. Guns
without a magazine or shells of that kind (launchers, energy, belts, bows, single shots) keep the start and one finish:
`reloadVoice`, and `NO_BOLT` for three whose sounds would be wrong. The table by weapon and a recording of before and
after: docs/verify/2026-12-29-reload-feel/. Tests: `packages/client/test/reloadFeel.test.ts`.

## Sound captions (2026-11-24)

The owner's ask (2026-11-19, "A"): important sounds shown on screen for hard-of-hearing players and phone play with the sound off. **Options → Accessibility → Sound captions**: **Off** (the default), **On** ("Gunfire ×3"), or **On, with direction** ("Gunfire, left ×3", "Grenade! behind", "Footsteps, far right"). Kept in the browser (`tiletrigger.captions`) and, signed in, on the account (the profile's new `prefs` map): Options shows and saves the account's value, and a match brings the browser in step with the account as it starts (`game/prefSync.ts`, in-match code; the menu's first load stays at its budget). An older hub keeps it in the browser only; the hub needs a redeploy for it.

- **Where they come from.** `AudioSystem.play` calls `onSound` for every sound within its range's cull distance, before its own checks (so a muted phone, or audio not started yet, still captions; a voice the mixer drops for its caps still captions). Your own sounds are never positioned, so they never caption; a player's sound within 1.5 m of the ear is the one you are or are watching, and doesn't either. `SessionAudio` tells it who made a sound (`by`: shots, steps, throws) and what a shot is (`caption: 'fire.shot'`, whatever sound a gun borrows: the Nailgun's report is a door's), so a teammate's shots read "Friendly gunfire" and a teammate's steps aren't captioned.
- **Which sounds** (`game/soundCaptions.ts`, `CAPTION_RULES`, first prefix that matches; rank decides which lines a full stack keeps):

| Sound id prefix | Caption | Teammate's | Notes |
|---|---|---|---|
| `fire.` (and `fire.shot`) | Gunfire | Friendly gunfire | not `fire.knife` (melee swings) or a gun's pump or bolt |
| `throw` | Grenade! | Friendly grenade | someone else's throw |
| `explosion` | Explosion | | not its debris or the vehicle layer |
| `bullet.` | Shots nearby | | a round going by, or landing beside you; its snap and its ricochet are one line |
| `footstep` | Footsteps | none | steady (kept up, not counted); within the steps' 30 m |
| `reload.` | Reloading | none | others' reloads aren't heard yet (snapshots don't carry them) |
| `vehicle.engine`, `vehicle.crash` | Vehicle, Crash | | the engine steady |
| `door.` | Door | | |
| `break.glass`, `break.wall` | Glass breaks, Wall breaks | | |
| `trap.warn`, `trap.` | Warning beep, Trap | | |
| `water.splash` | Splash | | |
| `objective.new`, `objective.complete`, `cue.alarm`, `cue.buzzer`, `cue.chime` | Objective updated, Objective complete, Alarm, Objective lost, Objective chime | | unpositioned: no direction |
| `ui.heartbeat` | Heartbeat (low health) | | your own warning, steady |

- **Direction**: from the listener's facing (the camera's yaw, as the audio listener has it), a quarter turn each: ahead, right, behind, left, with an arrow; past 40 % of the sound's cull distance it is "far" and drawn dimmer.
- **The stack**: at most 4 lines, bottom centre (above the weapon bar; on phones and short screens a little below the middle, clear of the touch controls); a repeat of the same caption, side and distance bumps its line's count; a line fades out 2 s after its last sound (0.5 s ease, 0.8 s with Reduce flashing). Light text on a dark translucent backing, legible over bright and dark scenes.
- **Cheap**: no hook at all while the setting is Off; a sound is a map lookup and a bump of a pooled line; the screen is redrawn at most every 250 ms and only when a line changes or starts to fade (200 shots a second make one "Gunfire ×99" line and a few redraws).
- **Flashing**: the captions are steady text that fades out eased; nothing blinks, brightens or covers the screen, so they add no bright moment to the flicker check (docs/LOOK.md, "Reduce flashing").
- **Sound pass 2 adds** (2026-11-28): "Grenade bounces" (a teammate's: "Friendly grenade bounces"), and the steady "Fire burning", "Gas hissing", "Smoke hissing", "Gravity pull", "Flare burning" while their loops play (refreshed every 0.9 s). Ambience beds are never captioned.
- **Not captioned yet**: pickups appearing (they make no sound), others' reloads (above).
- **Tests**: `packages/client/test/soundCaptions.test.ts` (the table against `content/sounds.json` and every weapon, the direction maths, merging, the line cap, fading, throttling, culling through a real `AudioSystem`), `prefSync.test.ts` (the account), and the e2e flow `captions` (the Options row; in a `?test=1` match with it on, bots' shots caption on the side the camera has them, none for your own, desktop and phone).

## How it fits together

- **`content/sounds.json`** is the single list of game sounds. Each sound has variants (files or a synth recipe) and mix settings: `gain`, `range` (`near` / `mid` / `far`: how far it carries), `jitter` (random pitch spread so repeats don't sound identical) and `rate`.
- **`pnpm content:build`** copies the selected Ogg files from `assets-src/kenney-*` to `packages/client/public/sounds/<id>_<n>.ogg`, removes stale files and adds each file to `content/provenance.json`. **`pnpm content:check`** (CI) verifies they're current, under budget (128 KB each) and CC0/CC-BY.
- **`AudioSystem`** (`packages/client/src/audio/audio.ts`) is one Web Audio graph for the whole app: per-voice gain → distance low-pass → HRTF panner → master volume → limiter. It caps voices (6 per sound, 40 total) and culls sounds beyond their range. Your own sounds (unpositioned) are only ever cut by your own; a world sound over a cap replaces the farthest world voice and is dropped when it is the farthest itself, and a cut voice fades over 15 ms (owner, 2026-11-18: in a 64-player Deathmatch about 110 bot rifle shots a second are heard, and the old oldest-first cut ended your own rifle's 0.4 s report after about 50 ms, every shot; `voiceToSteal`, `test/shotAudio.test.ts`). Your shots that one slow frame runs together keep their ticks' spacing (`shotDelay`, at most 50 ms, nothing at 60 frames a second). The browser only allows audio after a user gesture, so the first click or key press starts it.
- **`SessionAudio`** (`packages/client/src/game/sessionAudio.ts`) maps match events to sounds:
  - Your own shots, footsteps, landings, reloads, weapon switches and dry fire play instantly from client prediction and aren't positioned.
  - Other players' shots, impacts (at most two per shotgun blast), knife swings, deaths, pickups, footsteps and explosions are positioned in the world.
  - The hit marker and kill confirm play when the server confirms a hit or kill. Two kills within 4 s trigger "Multi kill". Round start and end have announcer lines.
- **Volume** is a slider in the pause menu, saved in the browser. **Music** and **Announcer** have their own sliders under it in Options (the Announcer in the pause menu too), saved as `cs.music` (default 50 %) and `cs.announcer` (100 %); 0 is off.
- **The owner's music and announcer** (`content/owner-audio.json`): `node tools/content/owner-audio.mjs <folder with the owner's files>` trims their silence, evens loudness to -16 LUFS (two-pass EBU R128) and encodes Ogg Opus (music 64 kbps stereo to `public/music/`, lines 48 kbps mono to `public/voice/`), recording each in `content/owner-audio.lock.json`; `pnpm content:build` puts them in provenance (owned) and `pnpm content:check` holds the files to the lock and the budgets (2 MB a track, 14 MB of music, 64 KB a line). The owner's originals never go in the repo, and the files are never listed or offered for download on their own.
- **Music** (`audio/music.ts`): each scene's tracks shuffled (none again until all have played), 3 s crossfades, a 1.2 s fade out when a match starts; streamed through an `<audio>` element into the music's bus, so only the playing track is fetched, and only after the first click or key (the menu's first paint and a match's start never wait on it); a hidden tab pauses it where it is. Browser tests leave it off unless `?music=1` (`?music=0` turns it off anywhere).
- **Announcer** (`audio/announcer.ts`): one line at a time, at least 2.5 s from one start to the next, the most important first (match flow, objectives, multi-kills, streaks, special kills, hype); a newer line of the same kind replaces a waiting one, and a line that waited too long is dropped. Its lines load after the game's sounds.

## Tests

- `packages/client/test/audio.test.ts`: every recipe renders finite, normalised, non-silent and deterministic samples that end in silence; the manifest only names known recipes and built files; every weapon has a fire sound and every item kind a pickup sound.
- e2e (`pnpm e2e`): all sounds load and decode in Chromium, and an offline bot match plays sounds.

## Known gaps

- **Laser, freeze, flame, bubble, flare, swarm and flak are synthesised** (the everyday guns are recorded since the Sonniss pass, ten sci-fi and launcher sounds since pass 3).
- **Ogg Vorbis** files may not decode on older Safari versions. Those sounds are skipped and the game keeps running. Add an AAC/MP3 copy in the build if Safari matters before then.
- No occlusion (sounds pass through walls). Rooms are two sizes of echo, a stone nave and an indoor pool, not modelled reverb ([Interiors sound like interiors](#interiors-sound-like-interiors-2026-12-01)). Grenade bounces on a wall take the sound of the floor under them (the surface is looked up straight down). Footsteps on roads (paths) follow the terrain cell under them, not the road's look. Remote reloads aren't audible because snapshots don't carry them.
