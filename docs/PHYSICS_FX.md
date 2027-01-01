# Ragdolls, debris, blood and hit sounds

All of this is **drawn only**. Each client runs its own small physics world
(`EffectsWorld`, `packages/shared/src/sim/effectsPhysics.ts`, Rapier, the same
engine as the game) holding the level's static shapes and the terrain. Nothing
in it feeds back into the match, so it can't cause desyncs or cheating, and
the server never runs it.

## Ragdolls

When a player or bot dies, their body goes limp, thrown by whatever killed them:

- **Shots** push the body along the shot (harder for big guns; shotgun pellets add up).
- **Melee** knocks it back and up a little.
- **Explosions** throw everyone nearby up and away from the blast, with its force (a big blast harder).
- Otherwise it keeps the speed it was running at.

Every death is physical, cheaply. A body gets one of three tiers
(`ragdollBudget.ts`):

| Tier | When | What |
|---|---|---|
| Full | within 10 m, or in view within 35 m | ten capsules (torso, head, upper and lower arms, thighs, shins) joined at the neck, shoulders, elbows, hips and knees |
| Cheap | in view, further away | three bodies (pelvis, chest, head); the arms and legs hang in the death's limp pose, and go down on the floor under them as the body settles (`Ragdoll.layLimbs`) |
| Laid down | out of view | no simulation: the body lies on the ground under where it died, along the hit, in the death's final pose; on a slope up to 40° it lies along it (`View.lieAlong`), and where a wall or a crate stands in its way it lies to the first free side (`View.turnFree`: behind, left, right, ahead; one short ray each, once a death) |

- **Budget**: at most 300 ragdoll bodies awake at once (a full ragdoll is 10, a
  cheap one 3). Past it, one already lying on the ground stops where it
  lies; else the farthest ragdoll still moving drops a tier (full to cheap with
  the same motion, cheap to laid down on the ground under it, never one that
  has only just begun to fall) before a new death is lowered; nothing falls back to the canned death animation.
- **Out of view in a crowd** a fighter is switched off and asleep; a death switches its body on again, so it lies there
  when you turn round.
- **Pool**: ragdoll bodies are parked in the effects world and reused (a
  dozen standard bodies are made with the map), so a blast that kills ten
  allocates nothing.
- **Settle and freeze**: after the first tumble (0.6 s) the bodies are damped
  harder; once they rest, or after 3 s (cheap: 2 s) as soon as they are slow,
  the bodies go back to the pool and the pose stays as it is: the skeleton and
  its joints stop updating, so a body on the ground costs nothing per frame.
- **Nobody stays sitting** (DEATH-SITS): a body that isn't lying and whose trunk
  still turns is tipping over, and doesn't rest. A full body's back is one stiff
  piece, so one that comes down on its seat or its knees could balance there for
  good: once its neck has kept its place for 0.25 s it slumps over to the side
  with more room, at 2 rad/s at least until it lies, unless a wall, a stair or a
  bank bears it (`Ragdoll.slumpOver`).
- **Joint limits** (`ragdollJoints.ts`): every joint is limited like a body's:
  knees and elbows are hinges that fold one way only (never past straight),
  hips swing forward far and back a little, shoulders cover the arm's
  reach, the neck nods and turns but never round, and nothing twists far.
  The joints' frames are made from where the joints are at the moment of
  death (body up, right, forward; each limb's direction; the elbow's and
  knee's own bend), never from the bones' axes, so the same limits hold for
  the modular rig and every whole-body Meshy rig, small or large, a rig that
  folds two joints into one place, or one that calls its left side right.
  Each range is widened to take the pose at death, so nothing snaps.
  Before 2026-11-02 the joints were free balls: bodies came to rest folded
  with knees and elbows bent backwards and limbs twisted round.
- Creatures (zombies' toads, aliens and the like) keep their own death and
  fall to the ground under gravity.

`view.ragdollStats()` reports bodies by tier, frozen ones and awake physics
bodies. The mass-casualty perf scenario (`PERF_SCENARIOS=mass node
tools/perf/perf96.mjs`, docs/PERF_96.md) kills 20 with one blast in a
24 v 24 and times the frames after it.
(`packages/client/src/game/ragdoll.ts`, `ragdollBudget.ts`)

## Debris

Chunks from broken crates, barrels, glass, walls and props are real little
boxes now: they bounce off the floor and each other, roll down slopes and come
to rest, then shrink away after 6 s. Glass panes (window glass and glass
blocks, see [`BUILDING_KIT.md`](BUILDING_KIT.md#glass-glass-panes)) shatter
into a shower of pale shards sized to the pane, with the CC0 glass-break sound;
bulletproof glass only cracks (a synthesised `glass.crack` tick). A vehicle blowing up throws two dozen
charred and glowing chunks harder and further, alongside its layered fireball,
shockwave ring, sparks and smoke (see [`VEHICLES.md`](VEHICLES.md)); blasts
and crashes near you shake the camera.

At most 160 chunks lie about at once (the oldest go first: a busy fight's
blasts, 9-14 chunks each since the Blast pass, put hundreds down in a few
seconds), and every chunk is a thin instance of one white box coloured per
chunk, so however many lie about they cost one draw call a pass and one mesh in
Babylon's active-mesh walk, not one each with a material of its own
(`GameView.debris`, `debrisOverCap`; perf (budget)'s frost_basin clump went over
its 900 draws on them: docs/FLAKES.md, "Root-caused"). Spent cases and glass
shards keep their own cap, and are thin instances too: one brass case, and one
unit shard a glass tint, written back to front from the eye as the transparent
pass sorted them when each was a mesh (`game/thinBatch.ts`: a piece is placed
like a mesh, `position`, `rotationQuaternion` or `rotation`, `scaling`,
`dispose()`, and the batch writes the matrices once a frame;
docs/perf/2026-12-08-fewer-meshes.md). A smoke grenade's cloud is one mesh of
22 thin-instanced puffs, each placed as Babylon placed its camera-facing plane
(`arsenalVisuals.ts` `smokePuffMatrix`).

## Blood

Light by default: a quick spray of droplets and a puff of mist where a shot or
blade hits, small splats on the floor and on the wall behind the target, and a
small pool under a body. Splats fade after about 9 s (at most 50 at a time,
120 on heavy). (`packages/client/src/game/bloodVisuals.ts`)

**Per map** (MapMaker → Map properties → **Blood**):

| Setting | Values |
|---|---|
| Colour | any colour; quick picks: Red, Alien (green), Oil (black), Ichor (gold), Coolant (blue) |
| Amount | None, Light (default), Heavy |

Stored as `blood: { color, amount }` in the map (format v10; `null` means red
and light).

**Per player**: Pause menu → **Blood** switch, remembered in the browser.
Off hides all blood and the splat sound, whatever the map says.

**Per character** (owner, 2026-11-17): each character names what it bleeds (`blood` in its manifest: red, green,
blue, black oil with Electric FX sparks, bone dust, stone dust, or a white-grey spectral wisp with no decals), and that wins over the
map's colour; anyone without one (part-built presets, designs, the soldier mannequins) bleeds the map's. The map's
amount and the player's switch still rule every kind. Bone and stone dust and wisps make no wet splat on a kill. Who gets what,
and how each is drawn: [`CHARACTERS.md`](CHARACTERS.md#blood).

## Hit sounds

Every hit on a player or bot plays a fleshy impact at the victim:

- `impact.body`: three CC0 recordings (Pound of Flesh, Meat Slap by magnuswaker; Meaty Damage Impact by modusmogulus), layered with
- `impact.thud`: a low Kenney punch for weight;
- `impact.heavy` for big hits (45+ damage per shot: shotgun blasts, rifles, rockets): Gore Impact (magnuswaker) and Headshot (Pablobd);
- `blood.splat` on a kill (gprosser), unless blood is off or the victim bleeds bone dust or a wisp;
- `ui.hit`: your own hit-confirm tick, synthesised in code (four variants).

One body hit per victim per shot, so a shotgun blast is one meaty thump, not
eight. All recordings are CC0; credits are in each `assets-src/freesound-*/License.txt`.

## Physics barrels

Unlike everything above, these are **in the match**: the host moves them and everyone sees them in the same place
(`packages/shared/src/sim/barrels.ts`, `scenario.ts`; tests `packages/shared/test/barrels.test.ts`).

- **Which:** MapMaker's explosive barrel and gas cylinder, unless the inspector's **Physical** switch is off for that
  placement (`physical: false` in the map; absent means on). Nothing else moves yet (crates may follow).
- **At rest** a barrel is a fixed cylinder in the host's Rapier world (group `LOOSE`: shots, bots' shots and players
  walking hit it; sight lines, wheels and drops don't), so a map full of them costs nothing until one moves.
- **Pushing one online:** the page reckons its own player's push itself, ahead of the host, with the host's rule
  (`walkPush`), along the ground and round walls; every snapshot starts it again from the barrel's row
  (`packages/client/src/game/barrelGive.ts`; test `packages/client/test/barrelGive.test.ts`; `?perfoff=barrelgive`). It
  is drawn where that reckoning has it (`BarrelLead`). Tipping, rolling and everybody else's pushes stay the host's.
- **Woken** by a player walking into it (it's pushed at about his speed, never faster than 7.5 m/s), a vehicle driving
  into it (kicked ahead with a lift, "thrown" above 6 m/s), a blast it's in reach of (thrown up and out, 14 m/s at
  the centre down to 4 at the edge), a bullet (a small nudge at the hit, with spin from the lever arm), or something it stood on
  breaking. It then becomes a dynamic round-edged cylinder (barrel 70 kg, gas 35 kg, friction 0.6, a little bounce)
  stepped on its own, with gravity, against the level, the other barrels and nearby players; it tips, rolls downhill
  and goes back to sleep after half a second slower than 0.15 m/s.
- **A hard hit lights a fuse:** a jolt of 11 m/s in one step (a long fall, a crash), or 4 m/s if it was thrown (by a
  blast or a fast vehicle), so a thrown barrel bursts where it lands. Fuse: 0.5 s barrel, 0.35 s gas. A lit fuse
  draws a small torch flame on top (steady with Reduce flashing on). Shot to zero health it goes off at once, as
  before; chains and the 4.5 m blast are unchanged. One that falls 150 m below where it was placed goes off.
- **Cap:** 24 awake at once; past that the slowest awake one sleeps where it is (the host warns once).
- **Network:** snapshots carry `bp` rows only for barrels that have moved or are lit (docs/MULTIPLAYER_PROTOCOL.md,
  section 35). Clients interpolate them at the render tick like players, and their prediction collider follows.
- **Bots:** a moved barrel is an obstacle they walk round (the same path as melting ice), its old spot on the navmesh
  is free again, and a lit one is a 5 m hazard they leave.
- **Flicker check:** the `barrels` moment in `flashing3` throws one into two others.
- **Cost** (2026-12-04, cinder_foundry's 20 barrels, 24 bots, headless host sim): asleep, nothing; a tick with barrels
  awake costs 0.3 ms at the median (2–2.6 ms at the 95th percentile with all 20 thrown at once); over a minute with
  all 20 kicked every 10 s, 0.46 ms a tick on average. Host heap +0.5 MB. A moving barrel is about 30 bytes in a
  snapshot (JSON 564 B with all 20 moved).

## Props on slopes

Props no longer float on hillsides:

- **Placing** a prop on the terrain beds it in: its base goes to the lowest
  ground under its footprint (trees use their trunk, not their crown), so no
  corner hangs in the air.
- **Moving** a prop sideways (a drag, the arrow keys, X and Z typed in) keeps it to what it stands on. On the ground it
  stays on the ground, up or down hill. On a floor (a set piece's too), a block or another thing it keeps its height over
  that; carried out of the door it goes to the ground, and back over a floor it stands on it. With a thing that moves
  along (its room, its pallet) it keeps its place there. From the ground it steps up only onto floors and blocks: a plant
  dragged past a rock stays in the ground (`moveEntitiesCommand`; only props within 20 cm of where the ground would take
  them, others keep their height).
- The **Scatter** brush beds every plant and rock the same way.
- **Rocks, logs, stumps and plants lean** with the slope (up to 25°). Trees,
  buildings, crates and furniture stay upright.
- **Settle on what's under it** (inspector and right-click menu, with props
  selected; of several: *Settle each prop …*) and **Settle all props on ground**
  (the tool bar's More menu) fix older maps in one undo step. Props standing
  on floors (a set piece's too), blocks or other props stay put; one floating
  over such a thing comes down onto it, not onto the ground below. By hand a
  picked prop comes down onto its floor from any storey, however little it is
  over it (from 5 cm), with what stands on it if that is picked too; several
  from up to 3 m, one alone from any height (`settlePicked`).
- The validator warns about props floating more than 20 cm over the terrain
  (`prop.floating`), and map scripts settle props when they save. What hangs
  doesn't float (`hangsThere`): a banner, board or lamp with its back or face at
  a wall, a window between its jambs, a lamp under a ceiling. Settle all leaves
  those; with one selected, Settle on what's under it takes it down.

(`packages/shared/src/map/settle.ts`)

## Pack effects (Binbun VFX)

Also drawn only. The owner's Binbun packs are Godot 4 projects; `tools/content/prepare-vfx.mjs` writes each pack
named in `content/vfx.json` (`packs.<id>.dir`, `.file`) as JSON (only the effects `map` names; pictures they sample
as small WebPs), and `game/godotVfx.ts` plays them: a small GPUParticles3D simulator plus each pack shader rewritten
in GLSL (`PORTS`, keyed `<PackDir>/<shader>` where two packs' shaders share a name). Rebuild one pack with
`ONLY=<file> node tools/content/prepare-vfx.mjs --downloads /home/user/fx-packs/links-full` (the links point at
the extracted zips in `/home/user/fx-packs/`: `links-full/<pack id>` → the folder its zip was extracted into, so
`<pack id>/assets/BinbunVFX…` is there (a zip with a top folder of its own, `PortalVFXFull.zip` and
`MagicAreaVFX.zip` and `StatusFXFull.zip`, is linked to that folder); the zips come from the owner's Drive folder `fx` and are fetched again on a
new machine, never committed); `node tools/content/vfx-map.mjs` after editing the map.

- **One-shots** (`GodotVfx.play`): impacts, explosions, lightning bolts (`map.arcs`: each jump a pack zap whose
  tube is stretched to the jump and played 2.5-4x faster to fit 0.1-0.15 s between arcs), moments of play.
- **Lasting effects** (`map.lasting`, `game/lastingFx.ts`): owners ask every frame for an effect at a spot under
  an id (a fire on a burning patch, a vehicle, a flare, a flame trap; the Arc Turret's charge ball; a toxic cloud;
  wreck smoke). The nearest within 70 m are drawn, as many as the graphics quality allows (low 4, medium 10,
  high 16; low also thins their particles), started once and moved; the rest keep their plain look (`drawn(id)`).
  Places go by tier, nearest first within each: the effects of the moment, then the map's `fixture`s (portals,
  jump pads), then `decor` (pickup glows, prop flames). A request may carry its own `range`, `yaw`, `tint`
  (changing it starts the effect again) and `stretch` (`LastingPlace`).
- **Fire props** (`game/propFlames.ts`): braziers, fire bowls, torches, campfires and a few candles carry a
  `flame` in content/props/<pack>.json (`fx` brazier / torch / candle / campfire → map.lasting `flame.<fx>`,
  `at` the flame's foot in the prop's space as drawn, x mirrored; `size` its height in metres; `hide` the model's
  own flame materials). They are `decor`: placed after every gameplay effect, not drawn on low graphics, and the
  model's flame shows wherever the pack flame isn't drawn. Torches use the cheaper candle effect (24 particles).
- **Pickup glows** (`game/lootGlow.ts`, map.lasting `loot.<kind>`; Binbun's Loot VFX, the ground glows): a ring,
  a flare of soft streaks and a low glowing dome on the floor under a weapon (the pack's gold), health (green),
  armor (the pack's teal one tinted the game's armor blue) or ammo (pale) pickup that is there to take, with a few
  sparkles drifting up. The pack's pillars of light, second rings and flares are left out (`skip` in the map: the
  pillars stood through the pickup itself). `decor`: placed after every gameplay effect, the nearest pickups within
  28 m, at most half the lasting places (low 2, medium 5, high 8); the pickup's own model, ring and bob never
  change, so one without a glow looks as it always did. It eases in over about a second (a pickup coming back
  doesn't pop). **Reduce flashing on:** held still (`steady`: the shaders' clock at zero, so no scrolling streaks
  and no bob, and no sparkles), at 0.5 of its strength instead of 0.8, eased in over two seconds. The pack counts
  on Godot's glow pass; without one its flare (20 % opaque at most) and thin rings could not be seen, so they are
  lifted three times and the flare adds its light (`LOOT_LIFT`). It is light added to the scene: clear on dark and
  mid floors, and on its own near invisible on pale ones (1.06-1.18 contrast on sand, snow and white tile:
  docs/FX_CHECKS_2026-11-13.md). So each glow has a **thin dark outline** (`LOOT_OUTLINE`, owner's pick 2026-11-14): a
  black band from just inside the pack's ring to 7 cm past it, soft at both edges, up to half dark
  (`pickupVisuals.ts createLootOutline`), as dark as the glow is up as a share of its full level, so it comes and
  goes with the glow and holds still; Reduce flashing leaves it as it is (it adds no light). Cost: four draws a glow
  (three held still) and one for its outline, so at most 10 / 25 / 40 draws on low / medium / high. `pnpm
  perf:budget`'s `fixtures` view (Pantry Raid) has pickups in view. The flicker check records six of them
  coming up at night (moment `loot`, flow `flashing3`) and four on white tiles by day (moment `lootlight`, flow `flashing5`, which fails a ring under 1.3
  contrast on average with the setting on). Low graphics draws them too (at most 2): only prop flames are off on Low.
- **Pickup guns are drawn 1.4x** (`pickupVisuals.ts PICKUP_GUN_SCALE`, owner 2026-11-14; the MapMaker lane agreed),
  so they read at a distance: never longer than 1.3 m (the weapon glow's ring is 1.375 m across), and short of the
  nearest wall or prop at the height they turn at (`pickupRoom`, with 4 cm to spare), never smaller than in the hand.
  Looks only: what you can reach to take is unchanged. Dropped guns lie at their own size. MapMaker draws them 1.4x
  without the wall check.
- **Portals and jump pads** (`game/fixtureFx.ts`, map.lasting `portal` and `pad`; asked for by
  `scenarioVisuals.ts`). A portal that is switched on wears the gate of Binbun's **Portal VFX**
  (`gate_portal_vfx_01`: sheets of cloud turning slowly and drawn back into the frame, with a glow licking round
  its edge), tinted the pair's colour (blue unless the map gives one), sized to the frame (the map's scale is per
  metre of width; the swirl and glow quads are stretched to the frame's height) and set 4 cm proud of the frame's
  face. It comes up over the painted swirl in about 0.8 s and the painted one fades as it does (`portalCover`); a
  portal with no place, or switched off, shows the painted swirl as before; the stone frame and the rim in the
  pair's colour never change. A portal's **Swirl** (MapMaker's inspector: Pack effect / Painted; `PortalEntity.swirl`,
  optional, no format bump) set to Painted never asks for the pack's gate: it keeps the painted spiral in the pair's
  colour, which for a dark colour reads as a dark hole (Pantry Raid's mouse holes, owner 2026-11-14). A jump pad wears the blue lift area of Binbun's **Magic Area VFX**
  (`lift_area_vfx_02`: a column of pale blue streaks rising 2.3 m off the plate, a faint ring round it), at 0.75 of
  the pack's size so it stands on the 2.2 m plate; it is light added over the pad, so the plate, the glowing ring
  and the chevrons that show which way it throws you stay as they are and show through it. **Places:** both are
  `fixture`s, a tier of their own in `lastingFx.ts`: after the effects of the moment (fire, gas, a charge ball, a
  shield: tier 0) and before every `decor` one (pickup glows, prop flames), nearest first within a tier. So when
  places run out, pickup glows and prop flames go first, then the far pads and portals; pickup glows still take
  at most half the places of what is left to them. **Out of view** (behind the camera, or off the side: the camera's
  frustum, 4 m round the camera always counting as seen) every effect comes after everything in view, tier by tier;
  and an effect that was stopped and is fading out
  (0.2-0.6 s) no longer holds a place (`GodotVfx.loopRoom` counts the live ones). Before both (2026-11-14), Low's four
  places went to Pantry Raid's oven burners cycling out of sight, and the counter pads' lift faded in and out; now the
  pads and the nearest two pickups' glows keep them (`pnpm perf:budget`'s `fixtures` view checks it). Portals ask within 60 m, pads within 36 m (a map with many pads
  does not hold places for ones across the map). **Reduce flashing on:** both are held still (`steady`: the swirl
  does not turn, the streaks do not rise), dimmer (portal 0.7 of its strength, pad 0.6) and eased in over about two
  seconds; off, the motion is a slow turn and a slow rise, nothing blinks or pulses. The swirl is drawn unlit and in its own colours (the
  pack's portal is its own light; the effects' usual roll-off is undone for it, which had turned an orange pair
  mustard), so the pair's colour is the colour seen, as bright at night as by day; it fills the frame (a 2.4 x 3.2 m panel),
  which up close is much of the screen, hence the slow rise. **What is not ported from the Portal pack:** its
  particles (they start from 512 points written into each scene as a float picture and are drawn with a plain
  StandardMaterial3D; `prepare-vfx.mjs` leaves such pictures out of the JSON, 150 KB an effect), its Warp mode
  (it bends a copy of the screen) and its stencil window; the swirl is drawn in the pack's Opaque mode (the
  effect's second colour between the sheets), where the pack's scenes use the stencil one. New in the player for
  these: the `portal` and `portal_glow` shaders (parallax through `layers` sheets; a varying of their own for the
  view in the quad's frame), square gradient fills (a gate's shape), ping-pong noise (folded into bands for the ports that ask, `pingPong`;
  the toxic cloud's one ping-pong mask stays the plain noise it was fitted to), and
  `magic_areas/transparent`: the Vol. 1 family's shader drawn additive, unlit and lifted three times, since the
  Magic Area pack too leans on Godot's glow pass (its masks multiply down to a few per cent of alpha; unlifted the
  column could not be seen even at night). Cost: a portal two draws (the swirl's fragment shader reads 24 texels a
  pixel), a pad four; not measured with `pnpm perf:budget`. The e2e flow `flashing3` records a portal and a pad
  coming up at night (moment `fixtures`).
- **Status auras** (`game/statusFx.ts`, map.lasting `status.<kind>`; Binbun's **Stylized Status FX**, asked for by
  `view.ts` for every other character in view with a status). Burning: `vfx_status_flame` (a tall shell of orange
  and yellow streaks twisting up round the body, flecks drifting up). Poisoned: `vfx_status_poison` (a soft green
  haze and green bubbles). Slowed by goo: `vfx_status_rot` tinted the goo's pink `#ff5ac8` (a pink haze, small
  bubbles). Chilled or frozen: `vfx_status_ice` (pale ice crystals growing and melting round the body, a faint cold
  haze); a frozen character keeps its block of ice under them, since the block is what says "can't move". One aura
  a character, the strongest status (frozen, burn, poison, slow, chill: the plain shell's order). Placed at the
  middle of the body at 0.9 of the pack's size (its figure is 2 m) times the character's own. **Drawing only**: what
  a status does and how long it lasts is the simulation's. **Places:** effects of the moment (tier 0, with fire and
  gas: someone near you on fire is news, and a status lasts two to four seconds), but only the nearest 3 characters
  within 40 m ask (`STATUS_FX_MAX`, `STATUS_FX_RANGE`), so a burning crowd cannot take every place and Low graphics
  (4 places) always keeps one for a fire. A character with no place keeps the plain look (the see-through shell in
  the status' colour, `arsenalVisuals.ts setAura`), and the shell is hidden while the aura is worn
  (`plainStatus`). The auras are see-through and sit round the body: the character's own colours, its ally outline
  and its outline against the scene stay readable (checked on dark characters at night, the worst case for the
  poison haze). **Your own character** never wears one: from its eyes an aura is a sheet over the view; the
  screen's tint in the status' colour (`hud.setStatusTint`) is unchanged. A cloaked character is not asked for
  either (its shell fades with it). **Reduce flashing on:** each aura runs at half the pack's speed (`slow`: the
  shaders' clock and the particles; flames and bubbles drift), at 0.65 of its strength instead of 0.8, eased in
  over about 0.8 s instead of a quarter second; the plain shell, which pulsed about twice a second, holds still.
  Off, nothing blinks either: the motion is noise scrolling and particles fading in and out over two seconds. The
  aura starts with its particles already out (`prefill`), so it is whole for a three second status; its level
  fades it in. New in the player for these: the pack's five shaders used here (`StatusFX/aura_particle`,
  `aura_sphere`, `noise_particle`, `bubble_particle`, `ice_particle`), `VfxOptions.slow` and `prefill`
  (`LastingPlace.slow`, `.prefill`; a slowed play is gone as soon as it has faded out, so its long-lived particles
  do not hold a place unseen), and orbit speeds given as a `CurveXYZTexture` (about Y, each particle its own
  between `orbit_velocity_min` and `_max`). **Not ported:** the pack's 17 overlay materials (`status_overlay`: a
  second pass over the character's own meshes that recolours its rim; it would cover team and skin colours and
  needs a next-pass on every character material), its proximity fade (reads the depth buffer), the flecks'
  `directional_velocity_curve` (they rise straight instead of weaving), and the 14 other auras (heal, sleep,
  nature, dark, shard, green, water, divine, glow, purple, shatter, gem, magic, void: the game has no state for
  them; `streaks`, `heal_particle`, `sleep_particle` and `texture_particle` have no port). Spawn protection and
  the powerups keep their Electric and Flame FX looks. Cost: two draws an aura (three for the flame), 64 particles;
  at most 3 at once; not measured with `pnpm perf:budget`. The e2e flow `flashing3` records three bots' auras
  (burning, poisoned, slowed) coming up at night (moment `status`).
- Map entries may `skip` parts of an effect (node names) and lasting effects may be held `steady`
  (`VfxOptions.steady`, `LastingPlace.steady`; changing it starts the effect again).
- Every effect piece has its own geometry: thin-instance buffers live on the geometry, so pieces sharing one
  drew with another's buffers and nothing once it was gone (the mesh-part bug that hid fires' `Core`, and the
  loot glows' rings, flare and dome in the 3 Nov pass: an effect's MeshInstance parts all shared the base mesh's
  geometry, so of several plays of one effect, or one started after the same effect was warmed, only the last
  piece to set its buffers drew, and none once that piece was gone. Checked again on 12 Nov with three of each
  side by side: fires' `Core`, the toxic cloud's `Glow` and the loot glows' parts all draw; with shared geometry
  put back for the test, a twentieth of the loot parts' pixels and a seventh of the fire cores' were left).
- A lasting effect asked for after the frame's `update` (pickups) is kept until the next one, however long the
  frame took: at under three frames a second it was dropped and started again every frame (`lastingFx.ts` KEEP_MS).
- One-shots are capped too (low 6 / medium 12 / high 16 at once, minor ones 3 / 7 / 10), and every mapped effect
  is built while the map loads (`warm`), so the first one mid-fight costs no build.
- `pnpm perf:budget` times starting each kind (`arc`, `arc sentry`, `lasting <key>`) against the 40 ms budget.
