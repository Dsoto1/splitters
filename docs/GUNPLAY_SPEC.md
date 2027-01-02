# Gunplay, Ballistics & Weapon Feel Design Specification

**Project:** Browser-first arcade FPS / MapMaker platform  
**Document role:** Authoritative design reference for firearm handling, ballistics, damage feedback, ammunition/environment interaction, reloads, recoil, aim assistance, kill feedback, death presentation, and creator-facing combat rules.  
**Status:** Pre-production design target. All numerical values are tuning baselines, not immutable constants.

---

## 1. Design Goal

Gunplay must be **immediately responsive, highly readable, mechanically learnable, and rewarding to master**.

The game is intentionally fantastical in characters, maps, weapons, and scenarios, but weapon handling must have enough physical consistency that players can develop real skill.

The target feeling is:

- Easy to understand in seconds.
- Responsive from the first input frame.
- Satisfying at point-blank range.
- Skillful at medium and long range.
- Distinct weapon personalities rather than statistically similar guns.
- Predictable enough to learn recoil, velocity, drop, reload timing, and effective range.
- Forgiving enough that casual players can participate.
- Deep enough that strong players can noticeably outperform through movement, tracking, leading, recoil control, positioning, and weapon knowledge.
- Visually and audibly satisfying without obscuring gameplay information.

### Core Principle

> **Every weapon should make a different promise to the player.**

A revolver should not feel like a slower pistol. A heavy machine gun should not feel like an SMG with more damage. A rail weapon should not feel like a sniper rifle with a different model.

Each weapon must have an intentionally exaggerated profile containing meaningful strengths and meaningful liabilities.

---

# 2. Combat Pillars

## 2.1 Immediate Input Response

Vital combat inputs must begin immediately whenever mechanically legal:

- Fire
- Aim
- Reload cancel
- Weapon swap
- Melee
- Sprint / evade
- Interact
- Use equipment

Cosmetic animation must never be allowed to make the player feel as though the game ignored a valid command.

## 2.2 Physical Projectiles Where They Matter

Long-range shooting should require:

- Leading moving targets.
- Understanding projectile velocity.
- Compensating for gravity/drop.
- Predicting movement.

However, simulation must not make close-range arcade combat feel sluggish.

## 2.3 Extreme Weapon Identity

Weapon attributes should occupy broad ranges rather than clustering around a safe middle.

Examples:

- Revolver: huge impact, low capacity, slow cadence, severe kick.
- SMG: instant handling, extremely high cadence, weak individual rounds, escalating dispersion.
- Battle rifle: strong velocity and precision, demanding recoil.
- Shotgun: devastating nearby, increasingly unreliable with distance.
- LMG: enormous sustained pressure, poor agility and reload commitment.
- Marksman rifle: powerful controlled shots, weaker close-range handling.

## 2.4 Readability Before Realism

Physics may be plausible, but gameplay information must remain obvious.

Players should understand:

- Why they missed.
- Why a shot did less damage.
- Whether armor stopped it.
- Whether a projectile penetrated something.
- Whether the target is nearly dead.
- Whether recoil or dispersion caused deviation.

## 2.5 Learnable Systems

Randomness should create texture, not determine fights.

Prefer:

- Deterministic recoil patterns or strongly bounded recoil behaviors.
- Predictable recovery.
- Clearly defined spread growth.
- Consistent projectile velocity.
- Consistent penetration rules.

Avoid hidden arbitrary accuracy penalties.

---

# 3. Combat Simulation Model

The weapon system should support three firing models.

## 3.1 Hitscan

Used when immediate ray-based behavior produces better gameplay than physical travel.

Good candidates:

- Very short-range energy weapons.
- Beam weapons.
- Special arcade weapons.
- Certain close-range pellet simulations if required for performance.

Hitscan should **not** automatically be the default simply because it is easier to implement.

## 3.2 Ballistic Projectile

Preferred for conventional bullets.

Projectile properties include:

```text
muzzleVelocity
gravityScale
drag
mass
caliber
energy
penetrationClass
ricochetPotential
tracerFrequency
lifetime
```

This enables visible and learnable:

- Travel time.
- Target leading.
- Bullet drop.
- Penetration.
- Material interaction.

## 3.3 Slow Projectile

Used for visibly traveling ordnance:

- Rockets.
- Grenades.
- Plasma.
- Arrows.
- Thrown weapons.
- Experimental weapons.

These can have much more dramatic trajectories.

---

# 4. Hitscan vs Projectile Balance

A hybrid system is recommended.

Conventional firearms should generally use ballistic projectiles, but **close-range behavior must remain crisp**.

Recommended approach:

### Near Range

For approximately the first **5–10 meters**, conventional bullets should effectively feel instantaneous to the player even if internally simulated as fast projectiles.

Do not introduce artificial visual delay.

### Medium Range

Projectile travel becomes perceptible and leading begins to matter.

### Long Range

Velocity, gravity, drag where applicable, and target movement become important.

The exact transition depends on weapon velocity.

A pistol round should require more lead than a high-velocity rifle round at equivalent range.

### Example velocity families

These are gameplay baselines rather than real-world replicas:

| Projectile family | Approx. gameplay velocity |
|---|---:|
| Heavy slow handgun | 250–350 m/s |
| Standard handgun | 325–450 m/s |
| SMG / light cartridge | 350–500 m/s |
| Rifle | 650–900 m/s |
| Precision rifle | 800–1100 m/s |
| Heavy fictional slug | 200–500 m/s |
| Plasma / visible energy | 80–300 m/s |
| Rocket | 40–120 m/s |

These ranges should be tuned against actual map dimensions rather than realism alone.

---

# 5. Gravity & Bullet Drop

Gravity should be **subtle at ordinary combat distances and meaningful at extended distances**.

We do not want players aiming several feet above an opponent at 30 meters.

Instead:

- Close range: effectively negligible.
- Medium range: visible to skilled players.
- Long range: deliberate compensation required.
- Extreme range: substantial skill requirement.

Scopes may provide optional markings that correspond to useful holdover distances.

Do not automatically compensate for drop unless a weapon specifically has that characteristic.

**Implementation note (2026-11-18): holdover marks.** A scope (`view.zoomFov`) and a real optic (`view.optic`) on a
bullet weapon carry short marks down the crosshair at 200, 300, 400, 500, 600 and 800 m (within its reach), labelled
in hundreds of metres, longer every 200 m. Each sits the drop at that distance below the centre (`holdoverMarks` in
`sim/gunplay.ts`, from `flightTo` under the match's ballistics rule; rounds leave from the eye along the aim, so there
is no zero distance and nothing compensates by itself), placed for the view's own zoom (client `game/holdover.ts`; the
second zoom spreads them). Marks closer than about 1 % of the reticle's radius to the centre are left off, so a gun
whose drop never matters inside its reach (the Marksman Rifle) shows none.

### Creator Control

Scenario rules may expose:

```text
Ballistics:
[ Arcade ] [ Standard ] [ Advanced ]
```

**Arcade** reduces gravity/travel effects.  
**Standard** is the official multiplayer default.  
**Advanced** increases projectile physics emphasis.

Weapon identity must remain intact across all three.

---

# 6. Leading Moving Targets

Projectile velocity must be sufficiently differentiated that leading becomes weapon knowledge.

Example:

A player sprinting laterally at long range should require:

- Almost no lead with an extremely fast precision weapon.
- Modest lead with a rifle.
- Significant lead with a pistol or heavy slug.
- Dramatic lead with plasma/launchers.

This creates mastery without adding interface complexity.

Optional training ranges should include moving targets specifically for learning lead and drop.

---

# 7. Ammunition / Round Families

Ammunition should affect more than damage.

Each projectile can influence:

- Damage.
- Armor effectiveness.
- Penetration.
- Velocity.
- Drop.
- Recoil impulse.
- Environmental damage.
- Ricochet.
- Suppression effects if enabled.
- Tracer visibility.

Recommended families:

## Standard / Ball

Balanced general-purpose ammunition.

## Hollow / Expanding

Strong against unarmored targets; poor penetration.

Environmental behavior:

- Weak against metal.
- Limited wall penetration.
- Strong flesh impact feedback.

## Armor-Piercing

Lower soft-target advantage but improved armor/material penetration.

Can pass through thin metal, wood, or light cover depending on caliber.

## Heavy / Magnum

High impulse, high damage, stronger environmental reaction, greater recoil, often lower weapon capacity/cadence.

## Subsonic

Lower velocity and increased drop, quieter report when paired with appropriate weapon systems.

## Incendiary

May ignite compatible materials or targets under defined conditions.

Should be visually readable but not turn every impact into fireworks.

## Explosive

Small area effect, destructible-environment interaction, usually rare and strongly constrained.

## Flechette

Multiple narrow projectiles, good soft-target behavior, unusual spread/penetration characteristics.

## Slug

Shotgun single projectile with much better range and penetration but demands precision.

## Buckshot / Pellet

Multiple physical or logically grouped projectiles with predictable spread behavior.

## Tracer

Provides visual trajectory information; may reveal shooter position.

Tracer frequency should be configurable (for example every third/fifth round) rather than necessarily every bullet.

## Energy / Plasma

Visible slower projectile, unusual armor/material interaction, potentially no conventional drop or a custom trajectory.

## Exotic

The architecture must support deliberately absurd ammunition:

- Bouncing rounds.
- Sticky projectiles.
- Drilling rounds.
- Electric arcs.
- Freeze rounds.
- Paint/marker rounds.
- Portal or teleport effects.

These are content-level behaviors built on standardized projectile hooks.

**Implementation note (owner, 2026-12-24): what sticks or bounces hurts what it strikes.** A projectile with impact damage and
no blast of its own (Crossbow, Flechette Launcher, Scorpio, Harpoon Bolter, Flak Cannon, Nailgun, Frost-Bore, the thrown
Spear) damages cover, crates, vehicles and fort pieces by a bullet's rules (armour, `MATERIAL_BALLISTICS.destruction`), once,
at its first strike. `dartsStrike.test.ts` lists them; docs/weapons/2026-12-24-darts-strike.md has the numbers.
What sticks falls to the ground once the thing it stuck in is broken or gone (`Match.loosened`).

---

# 8. Material Interaction

Environment materials should expose ballistic properties.

Recommended material classes:

```text
Flesh
Glass
Thin Wood
Heavy Wood
Drywall / Light Wall
Stone
Brick
Concrete
Thin Metal
Heavy Metal
Armor Plate
Water
Terrain / Soil
Special / Energy Surface
```

Each material can define:

```text
penetrationResistance
ricochetChance
energyLoss
impactEffect
decalType
destructionDamageMultiplier
soundSet
```

### Examples

**Glass**
- Easily penetrated.
- Shatters.
- Low projectile energy loss.

**Wood**
- Light rounds may penetrate thin surfaces.
- Heavy rounds penetrate more reliably.
- Splinters communicate impact.

**Concrete**
- Most small arms stop.
- Strong dust/chip response.
- Heavy weapons may damage destructible variants.

**Metal**
- Sparks and strong impact sound.
- Certain shallow-angle impacts may ricochet.

### Penetration

Penetration should be energy-based rather than binary where practical.

Conceptually:

```text
remainingEnergy = projectileEnergy - materialResistance
```

If energy remains above a threshold, the projectile exits with reduced:

- Velocity.
- Damage.
- Penetration capacity.

This allows a powerful rifle round to pass through a thin wall but arrive weakened.

### Ricochet

Ricochets should be rare, readable, and bounded.

They should primarily provide spectacle and occasional skill expression—not random unavoidable deaths.

### Implementation note: surface types (2026-11-04)

The classes above live in `sim/gunplay.ts` (`BALLISTIC_MATERIALS`, `MATERIAL_BALLISTICS`). What a surface is made of
comes from one shared list, `content/surface-types.json` (docs/CONTENT_PIPELINE.md, "Surface types"): each type names
its ballistic class and its impact (decal, debris, sound family), so the server's penetration and ricochet and the
client's impact effect and sound agree. Props and library materials name a type (`surface`); unset ones keep the
class guessed from their id (`materialClass`). Two classes were added with it:

- **Heavy Wood** (`heavy_wood`, resist 6000, no ricochet, destruction 0.3): tree trunks, stumps and logs (surface
  `bark`). Full cover: a 0.5 m trunk post stops every round in the game (the strongest, the precision family, carries
  3000 energy), as concrete did, but nothing ricochets off bark and hits show splinters and a wood knock.
- **Foliage** (`foliage`, resist 30, no ricochet): bushes. Rounds pass through barely slowed; bushes still have no
  collider and still conceal from bots.

Boulders and cliffs are `rock` (the stone class, as rocks already were) instead of concrete. Owner decision Q3 of
PROCEDURAL_ENVIRONMENT_AUDIT.md; `packages/shared/test/surfaceTypes.test.ts` lists every prop whose class changed.

### Implementation note: material classes fixed (owner, 2026-11-23)

When library materials got surfaces (2026-11-22), 42 kept the class the id guess had given them as a `ballistic`
override, so nothing changed then. Most were regex accidents. The owner's fixes, data only (`content/materials.json`):

- **White Orbital Station / Industrial / sci-fi panels** (`pbr_white_panel`, `orbital_panel`, `scifi_panel`): `panel`
  read as a glass pane. Now sheet metal (`thin_metal`): a 0.4 m panel wall stops the pistol, SMG, rifle and battle
  rifle; the marksman and precision rifles punch through, weakened; grazing hits may ricochet (45%, as sheet metal).
- **Bunker Concrete** (`pbr_bunker_panels`: Military walls, the set-piece stone role, the MapMaker barrier): glass, now
  concrete. Full cover; the barrier (400 HP) takes 56 Assault Rifle hits instead of 8.
- **Lights** (`light_strip`, `glow_trim`, `lamp_glow`, `beacon_red`): bulletproof `energy` (meant for force fields
  only), now plastic (drywall): rounds pass, a wall behind still stops them. **Neon tubes** are surface `glass` (glass
  chips and sound).
- **Masonry**: the lighthouse wall (`light` in lighthouse: energy), carved temple stone (`car`: sheet metal, 45%
  ricochet), painted hieroglyphs (`paint`: drywall) and the five sandstones (`sand`: soil) are all `stone`.
- **Cleanups**: prefab cladding sheet metal (was heavy metal), wattle and the mashrabiya lattice thin wood (still
  breakable screens), adobe soil (no ricochet off mud), planks labelled `thin_wood` (no change in play).
- **Unchanged on purpose**: floor grates and walkways (thin metal), render on masonry, roads and floors as soil, and the
  rest listed in CONTENT_PIPELINE.md, "Ballistic overrides that stay on purpose". Ice keeps its class; an ice surface
  type comes later.

`packages/shared/test/surfaceTypes.test.ts` (`INTENDED_MATERIALS`) lists each change by id;
`packages/shared/test/materialBallistics.test.ts` shoots each through the server's rules.

### Implementation note: bullets hit props by their real shape (2026-12-04)

Solid props still collide as their boxes for movement, sight lines and the navmesh, but shots (hitscan rays, bullets
in flight, thrown things, the bots' "would my round get there") test a prop box they strike against the triangles the
prop is drawn with: one shared query-only trimesh per model (level of detail 0), the ray moved into the placement's
frame. A round through a chair's back, under a table or between a desk's legs goes on to whatever is behind; one that
meets a leg stops there, and its penetration measures the leg, not the box. Hits never land outside the box. The host
and your own shots' prediction both use it. Details and measures: docs/perf/2026-12-04-prop-shot-shapes.md.

---

# 9. Environmental Damage

Different weapons should leave different signatures.

Examples:

### Pistol
- Small decals.
- Breaks glass.
- Damages small fragile props.

### Magnum / Heavy Revolver
- Larger material reaction.
- Can break light wooden objects.
- Stronger impulse.

### Rifle
- Better penetration.
- Chips masonry.
- Punches through appropriate cover.

### Shotgun
- Wide surface damage.
- Excellent against doors/glass/light props.

### LMG
- Sustained environmental destruction.

### Explosive
- Structural/destructible damage.
- Debris and impulse.

MapMaker objects should expose:

```text
Ballistic Damage: On/Off
Destructible: On/Off
Material Type
Health
Minimum Penetration Class
Explosion Response
```

---

# 10. Damage Model

The default official rules should favor **moderate TTK rather than extreme high or ultra-low TTK**.

Reasoning:

- Low enough that weapons feel dangerous.
- High enough for movement and aim skill to matter.
- Allows unusual characters and weapons without constant instant deaths.
- Works better with 16v16 and chaotic scenarios.

Recommended baseline:

> A competent player who gets the first accurate shots should have a strong advantage, but a defender with better movement/aim can still reverse the engagement.

### TTK Profiles

MapMaker / server rules should expose:

```text
LETHALITY
[ Arcade ] [ Standard ] [ Tactical ] [ Custom ]
```

Possible behavior:

**Arcade**
- ~125–150% effective health.
- Longer fights.
- Strong emphasis on tracking and powerups.

**Standard**
- Official intended balance.
- Moderate TTK.

**Tactical**
- ~65–80% effective health.
- Much more lethal.

**Custom**
- Creator-controlled health/damage multipliers.

As built (`gunplay.ts` `LETHALITY_HEALTH`): Arcade 1.4× effective health, Standard 1×, Tactical 0.72×, applied as one
damage multiple so every gun keeps its shape. Re-read 2026-11-16 with the clearer ranges: unchanged.

**Body TTK at Standard, ideal aim** (seconds, body shots to kill in brackets; `pnpm gun-report`, docs/gunplay-audit.json;
before → after the clearer ranges and damage by impact speed of 2026-11-16). Arcade multiplies the shots by about 1.4,
Tactical by about 0.72.

| Gun | 10 m | 25 m | 50 m | 100 m |
|---|---|---|---|---|
| Pistol | .67 (5) | .70 (5) | 1.10 (7) → **1.78 (11)** | 1.23 (7) → **1.97 (11)** |
| Heavy Revolver | .67 (2) | .72 (2) | .80 (2) | .97 (2) → **1.67 (3)** |
| Hand Cannon | .50 (2) | .55 (2) | 1.13 (3) → **1.63 (4)** | 1.30 (3) → **2.33 (5)** |
| Machine Pistol | .75 (16) | 2.43 (29) → **3.03 (41)** | 2.50 (29) → **3.12 (41)** | – (reach 60 m) |
| Pulse Pistol | .60 (5) | .75 (6) | 1.35 (10) → **1.95 (14)** | 1.35 (10) → **– (reach 90 m)** |
| SMG | .40 (7) | .63 (10) → **.83 (13)** | .90 (13) → **1.37 (20)** | 1.02 (13) → **1.53 (20)** → **1.67 (22)** |
| Assault Rifle | .50 (6) | .52 (6) | .75 (8) | 1.00 (10) |
| Burst Rifle | .53 (6) | .55 (6) | .92 (8) | 1.30 (11) |
| Battle Rifle | .60 (4) | .62 (4) | .83 (5) | 1.10 (6) |
| Spin Gun (LMG) | .55 (12) | .57 (12) | .65 (13) | .87 (16) |
| Marksman Rifle | .60 (3) | .62 (3) | .63 (3) | 1.00 (4) |
| Precision Rifle | .83 (2) | .85 (2) | .87 (2) | .92 (2) |
| Shotgun | .75 (2) | – | – | – |

The long guns did not move: at Standard damage by impact speed gives exactly the old distances (§37).

**The newer guns beside the benchmark guns (owner, 2026-12-12; docs/core-feel/2026-12-12-gun-tuning.md).** Three guns
from the later intakes killed quicker than the benchmark guns they sit beside (the Squad Rifle a third quicker than
the Assault Rifle, the M1 Garand nearly twice as quick as the Battle Rifle and the Marksman Rifle, the Laser Blaster
the same at every range). Same measure as the table above, before → after:

| Gun | Change | 10 m | 25 m | 50 m | 100 m |
|---|---|---|---|---|---|
| Squad Rifle | damage 26 → 24 | .35 (4) → **.47 (5)** | .37 (4) → **.48 (5)** | .52 (5) → **.63 (6)** | .80 (7) |
| M1 Garand | a round every 10 → 15 ticks (0.25 s) | .33 (3) → **.50 (3)** | .35 (3) → **.52 (3)** | .37 (3) → **.53 (3)** | .60 (4) → **.85 (4)** |
| Laser Blaster | the Pulse Pistol's falloff (§37) | .53 (5) | .53 (5) → **.80 (7)** | .53 (5) → **2.13 (17)** | – (reach 80 m) |

Arms as their own zone (2026-11-17, §11) moved one cell: the SMG at 100 m, 20 → 22 rounds (1.53 → 1.67 s), its spread
there putting some rounds on an arm. Every other ideal body cell is unchanged (the report aims at the chest's middle);
hip-fire, ADS and tracking cells, which spray, take about one round more in places. Arcade and Tactical scale as before.

**Arm shots to kill at Standard, 10 m** (unarmoured, every round on an arm; body in brackets): Pistol 5 (5), Heavy
Revolver 2 (2), Hand Cannon 2 (2), Pulse Pistol 5 (5), Machine Pistol 18 (16), SMG 8 (7), Assault Rifle 7 (6), Burst Rifle 7 (6),
Battle Rifle 5 (4), Spin Gun 13 (12), Marksman Rifle 4 (3), Precision Rifle 2 (2). The one-shot and two-shot guns keep
their counts on an arm, as do the Pistol and Pulse Pistol (24 a round: 21.6 still kills in five); the rest take one
round more, the Machine Pistol two. From the report's first-hit damage (docs/gunplay-audit.json `firstHit`). Ranges
(falloff) are unchanged.

Important:

**Do not rebalance every gun separately for these modes.** Apply systemic modifiers so relative weapon identity remains intact.

---

# 11. Body Damage

Recommended simple readable model:

```text
Head       1.5–2.0× depending on weapon
Upper body 1.0×
Arms       0.8–1.0×
Legs       0.75–0.9×
```

Specific weapons can vary.

Shotguns may use reduced headshot multipliers to prevent random pellet distribution from producing excessive instant kills.

Explosives should not use conventional headshot logic.

**Implementation note (2026-11-04): measured hit shapes.** Zones are no longer height bands on a 0.4 m capsule.
Every look has its own head sphere, torso, thigh, shin and (where they stick out) arm shapes measured from its model
standing, crouching and prone; the zone is the shape a round meets (head sphere: head, legs: legs, torso and arms:
upper body at 1.0×; the zone is the shape whose own core the round passes nearest). Lag compensation rewinds the
same shapes.

**Arms (2026-11-17):** the arm shapes are their own zone now, at **0.9×** for every bullet family (`arms` in
content/weapons/families.json; a weapon may set `armshot`; weapons without a family 0.9): between the body and the
legs (0.8-0.9), inside the spec's 0.8-1.0. Server-authoritative (sim/hitbox.ts, sim/match.ts `zoneScale`), from the
same measured rows. The rule is unchanged: the shape whose core the round passes deepest into wins, so a round through
a forearm into the chest is a body shot, and one that clips a forearm held out and misses the chest is an arm shot
(about 2 % of rounds aimed at the chest's middle from any side, about a third of upper-body hits sprayed near a body).
Arm hits show the body marker; the target flinches as for a body hit. Every shape carries a margin (`HITBOX_MARGIN`: 0.18 m body, 0.12 m head at a 1.8 m body) so hit rates
and TTK stay where the 0.8 m capsule had them: a standard chest is 0.68 × 0.62 m with it, the head 0.50 m across.
Melee keeps its forgiving reach and thrown projectiles are 0.12 m thick. docs/CHARACTERS.md, "Hitboxes".

---

# 12. Recoil Philosophy

Recoil should be **strongly learnable**.

Every automatic weapon has:

1. Initial kick.
2. Sustained recoil behavior.
3. Horizontal behavior.
4. Recovery speed.
5. Spread growth.

These are separate parameters.

Do not use spread as a substitute for recoil.

### Predictable Recovery

When firing stops, aim should recover toward the player's pre-recoil orientation using a consistent weapon-specific curve.

The player must always be able to learn:

> “If I stop firing now, this gun settles in approximately this amount of time.”

Avoid random or inconsistent recentering.

### Player Counter-Control

Players must be able to counter vertical recoil through input.

Do not completely negate their input with animation.

**Implementation note (2026-12-25, a repair): a round's kick is the next round's, for what is launched too.** `Match.fireNow`
works out the aim, then the kick; a bullet flew by that aim, but a launched round asked for the aim anew and had its own
kick in it (the Crossbow's 20 mrad: 30 cm at 15 m, the Harpoon Bolter's 40: 60 cm), and in third person aimed at enemies
where they are now, not as the shooter saw them. `launch` now takes the aim the trigger was pulled with. Kick, spread, speed
and drop are as they were. Against the crosshair, spread off, both views, cm up (- is below) at 5, 15 and 30 m:

| | before | now (its drop alone) |
|---|---|---|
| Crossbow | 8, 16, 3 | -2, -14, -57 |
| Scorpio Carbine | 7, 15, 17 | -1, -7, -28 |
| Harpoon Bolter | 16, 20, -42 | -4, -40, -162 |
| Hornet | 6, 18, 36 | 0, 0, 0 |
| Heart Seeker | -4, -69, -307 | -8, -81, -331 |
| Blaster X42 | 4, 12, 24 | 0, 0, 0 |
| Stormvolt | 4, 11, 21 | 0, 0, 0 |

They also flew up to 13 cm aside at 30 m. No sight, scope mark or drawn arc was set to the old flight. Test:
`packages/shared/test/ownKick.test.ts`.

**Implementation note (owner, 2026-12-12): climb that tapers.** A kick's `pitch` is a list, one value a round, the
last repeating (`KickSpec`, `kickOf` in shared `sim/gunplay.ts`). The rifle family's was one kick and then 8.5 mrad a
round with no end: held without pulling down, the Assault Rifle was 86 mrad up after 10 rounds and 257 after its
magazine (a chest at 25 m is about 24 tall). It now tapers: 10, 8.5, 8.5, 7, 6, 5, 4.5, 4, 3.5, then 3 a round, which
is 60 mrad after 10 rounds and 120 after 30. The first three rounds are unchanged, so a tap and the Burst Rifle's
burst feel as they did; the Jungle Carbine shares the pattern (90 mrad over its 20 rounds, was 171). What it changes
is how much there is to pull down, and how far out a light pull keeps a spray on the target (pulling a tenth of the
recoil each input, a kill at 75 m takes 1.2 s and 12 rounds; it took 2.5 s and 25). A spray nobody pulls down at all
is the same for its first four rounds, so it is no better at 25 m: aimed at the middle of the chest, the fourth round
already passes over the head and the rest of the magazine follows it (4.9 s, before and after). Data only: the list
already expressed it, and the sim was not changed.

A gun that fires slower than its recoil's `delay` (the inputs before the aim starts to settle) settles between its own
rounds. Two SMGs on the family's 3-tick delay settled fully every round, so their pattern never got past its first
value and there was nothing to pull down: the APC9 (a round every 5 ticks: 3 mrad, then back to nothing) and the
Woodland SMG (every 7: 9 mrad). The APC9 now has `delay` 4 and a small pattern of its own (3 mrad a round for six
rounds, tapering to 1 from the thirteenth: 27 mrad after 10 rounds, 48 over its 30; the Submachine Gun is 61 and 281
after as many). The Woodland SMG has `delay` 5, which leaves one settling tick between rounds, so its own pattern (9,
11, 13, 15) builds as it was written and levels off near 48 mrad (42 after 10 rounds). The Squad Rifle (every 7 ticks
on the rifle's 5-tick delay) already levelled off that way (42 mrad after 10 rounds, 54 after its 20, never past 59);
it keeps the old rifle pattern as its own, because on the tapered one its recoil would sink back while the trigger is
held. Not touched, and still climbing without an end: the 900 rpm SMGs past their fifth round (281 mrad over 30
rounds), the Desert Carbine (361 over its magazine), the Spin Gun (600 over 120 rounds) and the two machine pistols
(144 and 192 over a magazine). No other automatic gun settles fully between its rounds. Tests:
`packages/shared/test/gunTuning.test.ts`, `recoil.test.ts`.

---

# 13. Extreme Weapon Profiles

Weapons should deliberately occupy extremes.

## Heavy Revolver

```text
Damage          VERY HIGH
Fire Rate       LOW
Initial Recoil  EXTREME
Recovery        SLOW but predictable
Capacity        5–6
Reload          Deliberate rhythmic reload
Accuracy        Excellent first shot
Velocity        Medium
Penetration     Strong
```

Feel:

> Every trigger pull is an event.

## SMG

```text
Damage          LOW
Fire Rate       VERY HIGH
Initial Recoil  VERY LOW
Sustained Recoil MEDIUM
Spread Growth   HIGH
Recovery        VERY FAST
Capacity        HIGH
Velocity        Low/Medium
```

Feel:

> Immediately controllable, increasingly wild if the trigger stays down.

Short bursts remain accurate.

## Assault Rifle

Balanced but **not boring**.

```text
Damage          MEDIUM
Fire Rate       MEDIUM/HIGH
Initial Recoil  MEDIUM
Sustained       Predictable vertical climb
Spread          LOW/MEDIUM
Velocity        HIGH
```

## Battle Rifle

```text
Damage          HIGH
Fire Rate       MEDIUM/LOW
Recoil          HIGH
Accuracy        HIGH
Velocity        VERY HIGH
Capacity        MEDIUM
```

## Shotgun

```text
Damage          EXTREME CLOSE
Cadence         LOW/MEDIUM
Range           LOW
Environment     VERY HIGH
Reload          Shell rhythm
```

## LMG

```text
Damage          MEDIUM
Fire Rate       HIGH
Capacity        EXTREME
Handling        POOR
Reload          VERY LONG
Sustained Fire  Excellent
```

## Precision Rifle

```text
Damage          VERY HIGH
Fire Rate       LOW
Velocity        EXTREME
Handling        POOR CLOSE
Drop            LOW but meaningful at extreme range
```

## Machine Pistol

Extremely high fire rate and mobility with aggressive ammunition consumption and poor sustained precision.

## Lever Action

Strong damage with a distinctive fire/rechamber rhythm and rewarding deliberate cadence.

## Burst Rifle

Burst timing should be mechanically meaningful rather than merely cosmetic.

---

# 14. First-Shot Accuracy & Spread

Spread should communicate weapon role.

### Recommended model

```text
baseSpread
movementSpread
airSpread
sustainedFireSpread
maxSpread
spreadRecovery
```

Avoid arbitrary bloom that makes bullets feel disconnected from the barrel.

The first shot from a settled precision-capable weapon should generally go where the reticle indicates.

### SMG Example

First 3–5 rounds:

> Tight.

Rounds 6–15:

> Rapidly increasing dispersion.

Release trigger:

> Very quick recovery.

This naturally teaches burst control without a tutorial box.

**Implementation note (owner, 2026-12-11): a semi-automatic's spray recovers from 0.1 s.** `spreadRecovery`
(`AccuracySpec.recovery`, spray rounds forgotten a second) only began once a whole fire interval had passed without a
round. That is right for an automatic (anything shorter is the same spray) and wrong for a trigger pulled once a
round: a Heavy Revolver fired at its own top rate (0.67 s a round) never recovered between rounds, so the second and
third paced hip shots went into 22.5 and 44.5 mrad cones (42 % and 11 % on a chest at 25 m), with nothing on screen
to say so. Now a semi-automatic's or a burst trigger's spray starts to recover `SEMI_RECOVERY_DELAY_TICKS` = 6 inputs
(0.1 s) after a round (`sprayHold` in shared `sim/gunplay.ts`: the match, the prediction and the tuning tool pass it to
`recoilIdle`); automatics keep their fire interval. The revolver family's recovery is 2 rounds a second (was 3), so
its cone is back 0.6 s after a shot: the Heavy Revolver's second and third paced hip shots are true (0.5 mrad, 100 %
and 100 %), a round sooner than that still goes wide (Rapid Fire; a fifth of a second after a shot the cone is 18
mrad), and the family's quicker guns keep a little of the rhythm (the Hand Cannon and the Flintlock at 0.5 s a round:
5.6 and 10.8 mrad on the second and third, still on a chest at 25 m). The rhythm the revolver asks for is its kick's
now (120 mrad, settling in 0.77 s, yours to pull down), which you can see, not a cone you can't. Other semi-automatics
only gain: the Marksman's follow-up shots at its top rate 1.4 and 1.8 mrad (were 6 and 11), the Pistol's third 2 (was
5). Bots fire by the same rule. Tests: `packages/shared/test/semiRecovery.test.ts`, `benchmarks.test.ts` (the
revolver's rhythm).

**Implementation note (owner, 2026-12-12): the SMG family's cone.** The family's sustained-fire spread (`perShot` 6.5
mrad a round from the seventh round on, `max` 90 mrad, reached on the nineteenth) made the Submachine Gun need its
whole magazine at 25 m: over 100 fights with real spread (the gun report's lab, from the hip, recoil pulled down), 3.4
s and 33 rounds at the median against an ideal 0.83 s and 13, and only two fights in five ended inside the 32 rounds.
Now `perShot` is 5 and `max` 50 (reached on the fifteenth round): 1.2 s and 18 rounds at 25 m from the hip, 0.97 s and
15 aimed, every fight inside the magazine. 10 to 20 m did not move (0.40 s and 7 rounds at 10 m). At 30 m it still
takes more than a magazine (3.5 s), and the Assault Rifle (0.52 s at 25 and at 30 m) keeps the middle distance. All of
this is with the recoil pulled down, as the report measures: with no pull at all the family's climb (61 mrad after 10
rounds, not changed) still carries a held spray over a target from 20 m out (3.7 s at 25 m, before and after). The
SMGs without spread numbers of their own move with it: the APC9 (1.4 s and 17 rounds at 25 m, was 2.2 s and 27), the
P90 (1.6 s and 25 of its 50, was 4.9 s and 51), the Scorpion EVO (1.4 s and 22, was 3.3 s and 32) and the Woodland SMG
(25 m as before, 0.97 s; 30 m 2.0 s and 18 rounds, was 4.4 s and 26). The Amarillo (4, 110) keeps its own numbers. The
Compact Carbine, "the SMG that reaches", stays the tighter one (owner, 2026-12-13, decision 19a): `perShot` 4, `max` 40
(was 5 and 70), at 40 m it kills inside its 40 rounds
in 39 fights of 40 (median 1.48 s and 23 rounds; was 22 of 40, 1.68 s and 26), where the Submachine Gun kills in none. The example above still holds: tight for the first rounds (six leave in
the settled cone), rapidly wider to the fifteenth, steady again a moment after letting go. Tests:
`packages/shared/test/gunTuning.test.ts`, `benchmarks.test.ts`. docs/core-feel/2026-12-12-gun-tuning.md has the tables
and what was tried.

---

# 15. Hip Fire vs ADS

ADS should improve precision and visual targeting but should not be mandatory for every weapon.

### Hip-fire specialists

- Shotguns.
- SMGs.
- Certain pistols.
- Weird arcade weapons.

### ADS specialists

- Rifles.
- Marksman weapons.
- Snipers.

Players should be able to fire during the ADS transition.

Do not require the animation to finish before the weapon responds.

Accuracy can smoothly interpolate toward ADS values.

### Look speed while zoomed

Zoomed look speed follows the zoom 1:1 at the crosshair ("monitor distance 0"): the mouse sensitivity is
multiplied by `tan(fov/2) / tan(hipFov/2)`, so a given mouse movement moves the image at the screen centre
as far as it does in hip fire, for sights and every scope level alike. The player's **Zoom sensitivity**
(0.2–3×, default 1×) multiplies on top, easing in as the sights come up so nothing jumps
(`zoomLookScale` in `packages/client/src/game/lookFilter.ts`).

### Sights that line up

**Implementation note (2026-11-19; owner, 2026-11-18, the sights and scopes pass, step 1).** Aiming down the sights
puts the camera behind each gun's own drawn sights, with the front sight's top on the point of aim: the crosshair's
centre, where the round goes (rounds leave from the eye along the aim, §5). The gun is turned and moved to the eye;
nothing about the shot changes, and the blend, the field of view (0.72 of the hip's), the bob, the kick and the sway
are as they were. At the hip nothing changes.

- **The fit** (`tools/content/sight-fit.mjs`, run by `pnpm content:rebuild`, checked by `pnpm content:check`) reads each
  gun's model. On the plane of the barrel it takes the gun's top profile and the line that rests on it across the
  middle between the grip and the muzzle: its front end is the **front sight**'s top, its rear end the **rear sight**.
  A slice across the rear sight then says what the eye does there: through the middle of an **aperture**'s hole, over
  the ears of a **notch** (through the notch's own middle), or 1.5 mm over a plain **post** or, with a front sight
  only, the receiver (**bead**), so the front sight shows above it. The **eye point** is on the line through the two,
  as far behind the gun as it aimed before (the stock's end 0.2 m ahead of the eye, a handgun at its hip distance):
  any nearer and the camera's near plane (0.1 m) cuts the stock open inside the view. The line from the eye to the
  front sight is tested against the model's triangles and must be clear.
- **The table** is `packages/shared/src/content/sightFit.generated.ts` (eye, rear and front points per weapon, in the
  model's space like `view.muzzleAt`), loaded with the match's view, not with the menu. `game/sightPose.ts` turns it
  into the gun's placement (`sightPlacement`); `view.ts` blends to it from the hip.
- **Tolerance: 0.1°** (`SIGHT_TOLERANCE_DEG`) between the sights and the aim. Before the fit the 13 fitted guns were
  0.6° to 4.1° off (the gun's highest point sat 6 mm under the eye line, centred on its bounds); as drawn (the sheet's rays)
  the front sight's top is now within 0.03° of the aim's height and its middle within 0.09° across. `packages/client/test/sightPose.test.ts` holds every fitted gun to it and names the fitted, the
  hand-corrected and the excluded weapons, so a new gun cannot slip in unfitted.
- **No fit** (`SIGHT_EXCLUDED`, each with its reason): guns whose models have no usable sights keep the placement they
  had: the flat-topped kit guns (Arc Caster, Acid Blaster, Flak Cannon, Laser Rifle, Oil Slicker, Flamethrower,
  Swarm Launcher, Disc Launcher, Arena Disc), the tube launchers (Rocket Launcher, Guided Rocket, Blast Rockets,
  Grenade Launcher until its revolving launcher of 2026-11-28, fitted on its flip-ups), the Spin Gun (held at the hip), the Sawed-Off, the Singularity Cannon, the Plasma Rifle (a
  holographic sight on its rail since 2026-11-28), the Flare Gun (fitted on its notch and post since its new model, 2026-11-28) and the Spear (the Gilded Pistol until its Gold PPK of 2026-11-28, fitted on its irons; the Swarm Launcher since its new model, fitted on its nubs).
  Eight of them carry an optic since step 2 (below); the rest keep that placement.
- **Beside the tube** (the Rocket Launcher, weapon replacements batch 4, owner 2026-11-28 "recs yes"): the heavy
  Anti-Armor launcher is aimed as a real AT4 is, from a sight line beside its tube: a hand correction in
  content/sight-fit.json puts the line 16 cm left of the bore, level with the tube's top and parallel to it,
  so `sightPlacement` brings the eye there and the tube, with its wide rear flare, sits low on the right of the aimed
  view instead of filling its middle (over the tube the flare 0.2 m ahead of the eye covered the centre). No optic: the
  HUD's dot as before. The Oil Slicker, Flamethrower and Goo Gun's new models (batch 4) are fitted on their flip-ups and
  the Disc Launcher's on its flip-up aperture (corrected by hand: the line through the ring's open middle).
  Scopes (`view.zoomFov`: Marksman Rifle, Precision Rifle, Railgun, Lever-Action, Crossbow) hide the gun behind the scope overlay, the Battle
  Rifle brings its optic's eyepiece to the eye (`view.optic`: since 2026-11-28 the eyepiece of the scope model on its rail), and melee weapons, tools and mounted guns do not aim.
- **The audit** is the sight sheet, `?mode=sights` (client `tools/sightSheet.ts`): each weapon from the eye as the game
  places it, the crosshair's centre marked, a target 15 m off; ←/→ step through the weapons, A toggles the aim, B the
  placement from before the fit. `window.__sights.audit()` casts rays at the gun as drawn and reports how far its
  top edge on the centre column (the front sight's top) is from the aim, the blade's middle across, and the nearest
  drawn point to the eye.

**The weapons intake's guns (2026-11-22; owner reports: the Woodland SMG's front post sat under the aim dot, the
Flintlock Pistol's fists filled the aim).** The intake had excluded five guns "until the sights pass" and the checks let
any exclusion with a reason through, so the Woodland SMG aimed over the top of its bounds (its front sight's hood) with
the post 1.3° under the HUD's dot. Now:
- the fit reads a front sight's hood wider than its band (a ring up to 4.4 cm across, its post a little further into
  it): the Woodland SMG's post is its front sight, and it is fitted (it carries a red dot by default, irons on choice);
- **an exclusion is refused** for a gun with no optic (`content/optics.json` `none`) whose sights the tool can read (a
  fit with no flags, or one only `blocked`): fit it, with a correction where the line is blocked, or give it an optic;
- **the hands stay out of the sight picture**: `sightPose.test.ts` holds each hand's point (`view.hold`) under the aim
  at full aim for every optic a gun may carry (`HANDS_UNDER_AIM_DEG`: a handgun's 14°, its fists drawn some 11° above
  their points; a long gun's shooting hand 8°, its support hand 3°, both behind the gun), and the sight sheet's audit
  measures the drawn arms round the aim (`arms`, the frame drawn with them and without; under 3° fails). The Flintlock
  Pistol's hold points moved down and back onto its butt (18.8° and 20.1° under the aim; they were 9.0° and 10.4°).

**Adding a gun.** Run `node tools/content/sight-fit.mjs --report`. A gun whose sights it finds joins the table; look at
it on the sight sheet, then add it to `FITTED` in `sightPose.test.ts`. When the tool reports `no-sights`, `off-bore`
(the line is over 4° off the barrel), `rear-on-stock` or `blocked`, decide in `content/sight-fit.json`: a
**correction** (`rear` and/or `front` points read off the model, with the reason) when the gun has sights the tool
misread, or an **exclusion** (with the reason) when it has none. No corrections were needed for the first 13.

### Optics by gun

**Implementation note (2026-11-19; owner, 2026-11-18, the sights and scopes pass, step 2: "real optics by gun: red dot
or holographic for close range, 2-3x for rifles and carbines, a full scope for snipers, each with its own reticle,
keeping the holdover marks").** Every hand-held gun carries one optic, or none with its reason. **No gun's zoom
changed**: each got the optic that matches the zoom it had (the sights' 0.72 of the hip field of view is 1.52×).

| Optic (kind) | Reticle | Guns | Zoom |
|---|---|---|---|
| Iron sights (`irons`) | none: the front sight is the aim | Pistol, Heavy Revolver, Hand Cannon, Pulse Pistol, Machine Pistol, SMG, Nailgun, Shotgun, Auto Shotgun, Freeze Ray, Goo Gun, Assault Rifle, Woodland SMG (since 2026-11-27), Gilded Pistol (its Gold PPK, since 2026-11-28) | 1.52× |
| Red dot (`reddot`) | a dot on its glass | Laser Rifle, Acid Blaster, Sawed-Off, Singularity Cannon (its new model's top rail, since 2026-11-27), Burst Rifle (its new model's flat top, since 2026-11-28: its low flip-up sights put the eye at the stock's butt) | 1.52× |
| Holographic (`holo`) | a ring with four ticks and a dot, on its glass | Flak Cannon, Arena Disc (Disc Launcher until batch 4: its new model aims down its own flip-up aperture), Plasma Rifle (on its new model's rail since 2026-11-28; was in its old model's sight box), Arc Caster (its model's own scope tube, since 2026-11-27) | 1.52× |
| 2-3× optic (`scope`) | a chevron with holdover ticks | Nova 6 (its model's own scope) | as before |
| Sniper scope (`sniper`) | a fine crosshair with holdover marks | none since 2026-11-28 (kept for a gun with a scope of its own) | |
| Rifle scope (`rifle_scope`, the owner's Scope model on the rail) | a chevron with holdover ticks | Battle Rifle (3.5×, looked through: its eyepiece), Marksman Rifle (2.19×, the scope overlay), Lever-Action (2.59×) and Crossbow (2.19×), both the scope overlay, the scope low on their rails (since 2026-11-28, owner: the Brass Sentinel stood out too far; scopes plain) | as before |
| Long-range scope (`long_scope`, the same Scope model) | a fine crosshair with holdover marks | Sniper Rifle (3.95×, 8.9× on the wheel), Railgun (3.13×) | as before |
| Brass Sentinel scope (`sentinel`, the owner's Brass Sentinel Scope model) | a chevron with holdover ticks | none since 2026-11-28 (its tall mount stood out too far; kept for a later choice) | |
| none | the HUD's aim dot, as before | the Rocket Launcher, Guided Rocket, Blast Rockets, Grenade Launcher, Swarm Launcher, Oil Slicker, Spin Gun, Flare Gun, Spear (the Grenade Launcher, Swarm Launcher and Flare Gun down their new models' own sights since 2026-11-28, the Oil Slicker and Flamethrower since batch 4, the Rocket Launcher from a line beside its tube, the dot kept) | 1.52× |

- **A scope of our own** (`scopeModel` on a `model` or `overlay` kind; weapon replacements batch 3, 2026-11-28): the
  scoped guns whose new models have no scope (the Battle Rifle's SCAR, the Marksman's DMR, the Sniper Rifle's Steyr, the
  Railgun's plasma sniper, the Lever-Action's Civil War repeater, the Crossbow's arbalest) carry one of the owner's scope
  models, stood on the gun's rail: its `foot` (the middle of its base's underside) on the weapon's hand-set `mount`
  (`at`, `scale`, read off the gun's rail), drawn for everyone (client `opticHousing.ts`, your own copy from its sharper
  `held` model), its zoom and its aim the gun's own as before. Looked through (the Battle Rifle), the weapon's
  `view.optic` is that scope's eyepiece where it stands (`eye`, `radius` at scale 1; `tools/content/optics.mjs` checks
  them). Another kind swaps in by changing the gun's `default` and `allowed`.

- **A model's own sight** (`window`): the glass and its mark go in the model's opening, a clip hides what lies behind it
  while aimed; `round` for a round eyepiece (the glass and the clip a disc), `lens` for a closed sight whose own glass and
  body stand in the line (the z range the check along the barrel leaves out). Such a gun may offer a red dot or a
  holographic mark in it (only the mark changes; nothing is built): the Desert Carbine's holographic sight, the
  Twin-Shot Rifle's red dot tube and the Blaster X-42's scope tube carry a red dot by default (owner, 2026-11-22, "2a").
- **One sight at a time** (owner, 2026-11-27, "two sights stacked": the Woodland SMG's red dot on a riser over its own
  rear sight, the Arc Caster's holographic box on top of its own scope tube, "looks very odd"). Every gun in `weapons`
  says what its model has of its own, `hasSight`: `"optic"` (a scope, a red dot or holographic sight, or a sight box:
  the Arc Caster, Desert Carbine, Twin-Shot Rifle, Blaster X-42 and the Nova 6; since 2026-11-28 the other scoped guns' new models have none of their own), `"irons"` (iron
  sights only) or false (none: Acid Blaster, Sawed-Off, Flak Cannon, Disc Launcher, Arena Disc, Laser Rifle), each
  read off the model on the sight sheet (`__sights.inspect('rear' | 'side' | 'top')` shows the shown gun from outside).
  A gun with an optic of its own aims down it (its `window`, its own tube or its scope) and `tools/content/optics.mjs`
  refuses any housing built in code for it, default or allowed (`packages/client/test/optics.test.ts` holds the list).
  The Woodland SMG aims down its iron sights and offers no housing: one would stand on its raised rear sight. A saved
  pick a gun no longer offers falls back to its default (`optics.ts opticOf`; the host's check does the same). The red
  dot's tube now sits on a tapered saddle along most of its length instead of a short post, so it reads as seated on the
  gun's top.
- **The table** is `content/optics.json`: `kinds` (reticle, housing, aimed field of view: `adsFov` for 1× sights, a
  `mag` range for magnified ones, the glass's size and the mark's) and `weapons` (`default` and `allowed`: those the loadout
  may pick, below, "Optic choice"), `none` with reasons. `tools/content/optics.mjs` (run by
  `pnpm content:rebuild`, checked by `pnpm content:check`) checks it and writes
  `packages/shared/src/content/optics.generated.ts`, loaded with the match's view, not the menu. A zoom stays in the
  weapon file (`view.zoomFov`, `view.optic.mag`); the tool only checks it lies inside its kind's range.
- **Housings** for the red dot (a tube) and the holographic sight (a hooded frame) are built in code
  (`game/opticHousing.ts`: a few boxes and a tube in one mesh, no outside models) and stand on the gun's top at the
  **mount** the tool measures from the model: the rearmost flat stretch of the top from the hand forward that the rest of
  the gun does not stand in front of, centred on the top's middle and seated over the whole foot, sized to the top's
  width (2026-12-10, "Fitted to each gun" under Attachments; it was the gun's length, 0.85-1.2); a `mount` or, for a model with an open sight
  of its own (the Plasma Rifle), a `window` can be set by hand with its reason. A `window` is also a clip while aimed: a
  depth-only sheet over the opening, drawn first, so nothing of the gun behind it shows (the Plasma Rifle's box holds
  loose scraps of its model). They are on your own gun, in third person
  and on other players' guns; crowds (GPU-instanced guns), pickups and icons show the plain model.
- **Reticles on the glass, not the HUD.** The glass's material works out for each of its pixels where that pixel is in
  the view (the tangents of its angles from the view's axis, from its clip position and the projection) and lights the
  mark's pixels. So the mark is on the point of aim itself (the middle of the view: rounds leave the eye along the aim,
  §5), stays there while the gun bobs and kicks, is hidden outside the window, and is one screen pixel sharp at any
  resolution. Steady, brightness capped (0.92; 0.8 with Reduce flashing), a red under High's bloom threshold: no
  flicker, no bloom, no halo. Iron sights show no HUD dot; `#reddot` remains only for the guns with no optic.
- **Magnified reticles** are the HUD's (`#optic`, `#scope`, `data-reticle`): `chevron` (its tip the aim) for the 2-3×
  optics, `fine` for the sniper scopes, with the holdover marks of §5 placed for each view's own half-angle
  (`game/holdover.ts`, unchanged).
- **The sight picture.** A glass 0.4-0.7 m from the eye is a few dozen pixels across, so an aimed gun with a glass is
  drawn larger about the view axis as it comes up (`optics.ts` `pictureScale`: its window's half-height brought to 0.13
  of the screen's, at most 2×; 0.2 and 3× until 2026-11-23, below), the frame the Battle Rifle's optic uses: only x and y scale, every depth stays, nothing
  nears the near plane. Long guns' iron sights get it gently (`ironsPicture`: the rear sight as large as at 0.36 m, at
  most 1.6×: the Assault Rifle, SMG and shotguns 1.6×, the Burst Rifle 1.26×; handguns unchanged; since the new models of 2026-11-28 the SMG, a stockless MP5K whose rear sight is already near the eye, is drawn plainly). Points on the axis
  stay on it, so the sights stay on the aim. The gun's bob and kick are drawn that much smaller, so they move the
  picture as far as before; the hands keep their own size.
- **The audit**: the sight sheet shows every weapon that aims with its optic (scopes with their own view and marks) and
  `__sights.audit()` adds the reticle's distance from the aim: a glass's mark found on the drawn frame (the pixels it
  changes when switched off), a HUD reticle's origin as laid out. All measured 0.00° (glass marks at most 0.01°).
  `packages/client/test/optics.test.ts` names every gun's optic and zoom and holds the rest (a weapon without an entry
  fails with what to do); `tools/content/test/optics.test.mjs` covers the tool.

**The eye at a long gun's glass (2026-11-23; owner's screenshot of the Woodland SMG, "that scope tho": a huge crude tube
on a blocky square mount filling the middle of the screen, the view through it seeming aimed elsewhere, the gun low with
its rear a big black shape).** Causes: a gun aimed through a red dot or holographic sight stood wholly ahead of the eye
(its rear end 0.2 m ahead, as an unfitted gun), so the glass was 0.5-0.65 m off and the sight picture drew the whole gun
up to 3× larger to bring its window to 0.2 of the screen: housing, riser, slab and receiver all grew with it (the
Woodland SMG, mounted far forward on its rear sight block, at the 3× cap). The lens itself was on the aim (in the owner's
screenshot the dot sits within a pixel or two of the glass's middle and the glass shows the world straight through; the
camera was looking at the grass), but with that much gun round it the view read as aimed elsewhere. Now:
- **The eye comes to the glass** on a long gun (`view.hold.style` long): `tools/content/optics.mjs` `fitEye` measures the
  eye's place from the model (`mount.eye`, model z): the glass 0.3 m off (`EYE_NEAREST`), or further where the gun near
  the eye would show in the aimed view (points within 0.16 m of the eye, the near plane's 0.1 m and a margin, must be out
  of the picture as drawn). 0.3-0.39 m on the 16 long guns (the Woodland SMG 0.39, its receiver under the eye). Handguns
  are held out as before. `sightPose.ts` `glassPlacement` uses it.
- **A smaller sight picture**: the window's half-height 0.13 of the screen's, the gun drawn at most 2× (0.2 and 3× before);
  most long guns now draw at 1-1.5×. The model's own sight windows (Desert Carbine, Twin-Shot Rifle, Blaster X-42) share
  the cap.
- **The red dot's mount**: a low clamp and a tapered riser in place of the square block on a square slab.
- **Checks**: `optics.test.ts` holds every glass as drawn (`optics.ts` `glassAt`, where `opticHousing.ts` puts it), both
  ends of its housing and every 2x eyepiece on the aim for every optic a gun offers, and each long gun's eye fitted
  (0.3-0.45 m, picture at most 2×, window at most 0.13); `tools/content/test/optics.test.mjs` checks the fit (nothing near
  the eye shows; nearer, the Woodland SMG's receiver would); the sight sheet's audit adds `lens` (the drawn glass's middle
  against the aim, failing over 0.1°).
The 2x optic was already right on every gun that offers it (its eyepiece on the aim at 0.12 m, the world at 2×); unchanged.

**Adding a gun or changing its optic.** Give it an entry in `content/optics.json` (`weapons`, or `none` with a reason),
run `node tools/content/optics.mjs` (`--report` prints the table and mounts), look at it on the sight sheet, then name
it in `optics.test.ts`. A new kind: add it to `kinds`; a new housing shape or mark needs its builder or shader branch
in `opticHousing.ts`.

### Scope feel

**Implementation note (2026-11-19; owner, 2026-11-18, the sights and scopes pass, step 3: "scope feel: sway with
breath-hold on Shift/stamina, scope edge darkening, zoom steps, a soft sniper glint (calm under Reduce flashing)").**
For the magnified optics: the Battle Rifle, the Marksman Rifle, the Sniper Rifle and the Railgun. Nothing about a shot
changed (damage, spread, recoil, timing), nor the sim or the protocol; `game/scopeFeel.ts` holds the rules,
`content/optics.json` the feel numbers (`feel`, and `steps` per kind or gun).

- **Sway and breath** (as before, now data). Through a magnified optic the aim drifts in a slow figure of eight, and
  the drift moves the real aim: `sway` 0.0035 rad (0.2°), the same angle at every zoom. **Shift** (which sprints
  otherwise; never while aiming) or a controller's L3, for as long as it is down (it starts no sprint then; over the shoulder
  it swaps the side instead), holds your breath on a meter of its own, not on sprint
  stamina: the drift shrinks to `swayHeld` 0.12 of its size for `breathSeconds` 3.5 s; run out and it grows to
  `swaySpent` 2.2 × until the meter is back to `readyAt` 0.5 (2 s; a full refill takes `recoverSeconds` 4 s, scoped
  or not). New: the drift's size **eases** between the three (`settle` 0.15 s) where it used to jump, which moved the
  aim by up to a quarter degree in one frame when the breath was taken and far more when it ran out; the meter's label
  reads "Out of breath" in red while spent (steady, no blinking) and names the player's own key. Every player at one
  screen has the sway, the breath and the eye box, each their own (`game/scopeHold.ts`; until 2026-12-27 only the first
  did), and looks through the real optic of the gun in their hands, by their own picks (`game/opticEye.ts`; the glass is
  0.62 of their own view's half-height).
- **Zoom steps** on the mouse wheel while scoped (`steps`: shares of the gun's own aimed field of view; the first is
  always 1, the zoom the gun comes up at; unchanged from before, now data): Sniper Rifle 3.95× → 8.87×, Railgun
  3.13× → 7.08×, Marksman Rifle 2.19× → 5.04× (`[1, 0.45]`). The Battle Rifle's tube has one zoom (3.5×). The
  holdover marks are placed for the field of view of the step you are on, so they spread out at the second zoom.
- **The eye box (scope shadow).** Inside the glass the picture darkens softly toward the edge, and a darker crescent
  slides in from the side: with your own turning (the clear picture leads the turn), against a kick (the gun rises,
  the shadow comes in from the top) and a little with the sway; it eases back when the view is steady, and holding
  breath stills it with the sway. It is a dark sheet with a clear round hole the size of the glass (soft from 0.8 to
  1.08 glass radii), clipped to the glass and slid by a CSS transform: no render pass, no repaint, as sharp as the
  screen. The hole never moves further than 0.5 radii, so the reticle's centre is always at least 0.3 radii clear.
  Coming up to the eye the shadow starts off the middle and opens.
- **The surround** (the black round the glass) now comes in at once with the zoom and goes out over 0.1 s. It used
  to fade in over 0.16 s and cut out: since the zoom snaps, the magnified picture showed all over the screen for a
  few frames before the dark arrived (over pale ground, a bright flash), and leaving a scope cut from black to the
  scene in one frame. Coming up to the eye is shown by the eye box opening instead.
- **The glint.** Other players see a small, soft, steady point of light at the scope of a player who aims a
  sniper's scope (its fine crosshair: the Sniper Rifle and Railgun's long-range scope) their way: within 14° between that player's aim and the line to your eye
  (full within 4°), from 18 m (full from 30 m; nearer you see the gun), down to 0.55 of its level by 320 m. It is one
  square of four vertices facing the camera, its soft round worked out in its shader, drawn in the scene with the
  scene's own depth, so walls, hills and crates hide it for nothing; no fog, no depth written. It spans the same angle
  at any distance (its square the tangent 0.02 at the hip: 18 px across on a 720-line screen, the light its middle third;
  through your own scope the square root of the zoom larger). Steady: its level only eases (0.15 s up, 0.25 s down), its colour stays under
  High's bloom threshold, a thin dark ring keeps it readable against a bright sky. `game/scopeGlint.ts`.
- **Who is scoped: the host says.** `PlayerSnapshot.zm` (docs/MULTIPLAYER_PROTOCOL.md section 23) is set by the
  match while a player's scope picture is up: a magnified optic in hand, the aim button held, the gun ready and its
  aim at least half way up (`GunState.ads` ≥ 0.5, the line between a no-scope shot and a scoped one: 0.1 s after the
  button), and it goes the tick the aim is let go. The glint is drawn only with it and a sniper-kind optic (Sniper
  Rifle, Railgun), so a player who merely holds the rifle, reloads it or runs with it does not glint. Bots are no
  different: a bot holds the aim button when it fires a scoped weapon, or waits on a shot with one, at something more
  than 7 m off (`bots/brain.ts`), and its `zm` comes from the same state; the glint no longer reads a bot's AI state.
  **Older hosts** (from before the field) never send it, and nothing in the protocol tells such a host from one where
  nobody is scoped: there nobody glints. The earlier guess (`seemsScoped`: a sniper-kind weapon held, alive, not
  sprinting; for a bot, fighting) is gone: a missing glint is better than a wrong one.
- **Reduce flashing** (docs/LOOK.md): the shadow moves less far (0.3 radii), less dark (0.6 against 0.94) and through
  a quarter-second filter, so turning hard left and right cannot swing a dark area from side to side; the surround
  goes out over 0.22 s; the glint is dimmer (0.5 against 0.85) and comes up over half a second. The `flashing`
  flow's `scope` (by day) and `glint` (at night) moments record them.

| Number (`content/optics.json` unless noted) | Before | Now |
|---|---|---|
| `feel.sway`, `swayHeld`, `swaySpent` | 0.0035 rad, × 0.12, × 2.2 (in code) | the same, as data |
| `feel.breathSeconds`, `recoverSeconds`, `readyAt` | 3.5 s, 4 s, 0.5 (in code) | the same, as data |
| `feel.settle` (the drift's size easing) | 0 (a jump) | 0.15 s |
| `steps`: sniper kind, and the Marksman Rifle | `[1, 0.45]` (in code, every scope overlay) | the same, as data |
| `steps`: 2-3× kind (the Battle Rifle) | one zoom | `[1]` |
| Surround fade in (`style.css`, then `scopeFeel.ts`) | 0.16 s, growing from 1.15 × | 0 (with the zoom) |
| Surround fade out (`SCOPE_FADE`) | 0 (a cut) | 0.1 s (0.22 s calm) |
| Eye box (`EYE_BOX`): turn 1.5, kick 2.2, sway 0.1, decay 0.12 s, most 0.5 radii, dark 0.94 | none | new (calm: 1, 1.2, 0.06, filter 0.25 s, 0.3, 0.6) |
| Glint (`GLINT`): cone 14° (full 4°), 18-30 m in, 0.55 by 320 m, level 0.85, rise 0.15 s, fall 0.25 s | none | new (calm: level 0.5, rise 0.5 s) |

Tests: `packages/client/test/scopeFeel.test.ts` (the numbers above, the breath's times, the easing, the shadow's
limits, the glint's cone); `tools/content/test/optics.test.mjs` (the table's checks).

**Left for later:** the Marksman and Sniper scopes are still the full-screen overlay with the gun hidden; the scope models
on their rails could be looked through in the Battle Rifle's frame (`opticView.ts`) instead. The snapshot bit above.


### Attachments

**Implementation note (2026-11-29; QUEUE Features "Weapon attachments", rounds 1 and 2; owner 2026-11-28).** A gun may
carry attachments beside its optic, one per slot, at most three (`content/attachments.json`; `tools/content/attachments.mjs`
writes `attachments.generated.ts`): picked in the Armory (each gun's Sights box: one choice per slot, none by default), kept
with the optic picks and riding them (a pick's key is `<weapon id>-<slot code>`: `mz` muzzle, `ub` underbarrel; shared
`sim/attachments.ts`), so it travels in `hello`, the `optics` message and the roster's `op` and is kept with the account,
and an older host or client ignores it. Bots carry none. Everyone sees them on your gun (client `game/attachments.ts`: the
owner's models at each gun's anchors: a muzzle attachment's rear end on `view.muzzleAt`, an underbarrel one's top under the
handguard over the support hand, measured from the model; the muzzle flash moves to the front end; a foregrip takes the
support hand). **First landing: muzzle and underbarrel**; the rail light, laser, bipod, extended magazine and offset irons
follow. **Second landing (`wip/attachments-2`):** side rail (laser, rail light; the left of the handguard, measured), bipod, extended magazine; Pause → Settings picks the gun in hand's attachments too; at most three on a gun (a fourth is refused until one comes off: `attachmentRoom`). Offset irons and camo tints wait (below).

**Fitted to each gun (2026-12-10; owner 2026-12-10: "many sights are way too large or not properly aligned or attached
properly", the extended magazine's model to go; docs/ATTACHMENTS_FIT.md).** Every placement is measured from the gun's
model (`tools/content/gun-top.mjs`): a built sight is sized from the width of the gun's top under it (handgun 0.55-0.75, long
gun 0.6-1.1, grown only as far as the eye and the window need) and seated on the top's middle over its whole foot; the
holographic sight stands on a 26 mm rail clamp; a red dot or 2x sits as low as the gun's window allows (`mount.rise`) on solid risers, a handgun's red dot as a low plate sight (`mount.plate`); a muzzle device sits on the barrel's middle measured at the muzzle, drawn as
wide as a round barrel's end where it is narrower; the rail light and laser lie against the handguard 3 cm ahead of the
support hand. **The extended magazine has no model:** the gun's own magazine, cut out of its model (`magazineCut`), is drawn
45 % longer (`stretch` in the magazine slot; client `stretchMagazine`); all four guns that take it can be cut. Its rounds,
reload and unlock are unchanged. `tools/content/attach-audit.mjs` measures every gun × attachment, `attach-pictures.mjs`
draws them.

What they change is small and arcade (multiples of the gun's own, `gunplayWith`, in the match and client prediction alike):

| Attachment | Slot | Changes |
|---|---|---|
| Suppressor, Shadowed Suppressor | muzzle | a muffled, quieter report heard over a shorter distance (bots' hearing ×0.45/0.4, the sound's reach and captions too), a small flash; slightly less range (falloff ×0.9/0.88) and a touch slower aim (×1.08/1.1) (owner, 2026-11-28) |
| Compensator | muzzle | less climb (the kick's pitch ×0.8) |
| Muzzle Brake | muzzle | much less kick (pitch and sideways ×0.7); a bigger flash (only with Reduce flashing off) and a louder report heard further |
| Flash Hider | muzzle | no muzzle flash |
| Foregrip | underbarrel | steadier sideways (yaw and wobble ×0.8) |
| Titan Grip | underbarrel | less kick both ways (×0.88), a touch slower aim (×1.05) |
| Angled Grip | underbarrel | faster aim (×0.85) |
| Bipod | underbarrel | folded under the handguard; crouched or prone its legs come down and the kick both ways is ×0.6; a touch slower aim (×1.1). Battle Rifle, Marksman Rifle, Sniper Rifle |
| Laser Sight | side rail | tighter hip-fire (the hip and moving spread ×0.8); a steady thin red beam everyone sees (dimmer with Reduce flashing; never blinks) |
| Rail Light | side rail | a look: a steady soft beam (fainter with Reduce flashing; no real light, so nothing flickers or hitches) |
| Extended Magazine | magazine | ×1.5 rounds, reload ×1.2 (the match fits the gun in hand each tick: `fittedWeapon`; rounds over a smaller magazine go back to the reserve). Assault Rifle, Burst Rifle, Desert Carbine, Battle Rifle (hand-set anchors at their magazine wells); shown as the gun's own magazine drawn 45 % longer, no model of its own (2026-12-10) |

Muzzle: Assault Rifle, Burst Rifle, Battle Rifle, Desert Carbine, Submachine Gun, Compact Carbine, Woodland SMG, Machine
Pistol, Marksman Rifle, Sniper Rifle, Pistol (no brake), Gilded Pistol (suppressors). Underbarrel: Assault Rifle, Burst
Rifle, Battle Rifle, Desert Carbine, Compact Carbine, Woodland SMG, Marksman Rifle (the Submachine Gun has its own grip, the
Shotgun its launcher, the pump guns their forends, the bolt sniper a stock: none). Damage, rate of fire and magazines are
the gun's own. Each attachment with a model (all but the extended magazine) also has an untextured copy (`_plain`) for camo tints later, not drawn yet. **Not built yet:** offset iron sights on scoped guns (the owner's models are built-ready on the Drive; they need a second aim, a canted sight line beside the scope, a gunplay change of its own) and camo tints (they want a camo choice in the loadout and unlocks).

### Optic choice

**Implementation note (2026-11-22; owner, 2026-11-18, the sights and scopes pass, step 4: "optic choice per weapon in the
loadout (red dot, holographic or 2x), built on 1 and 2").** For a gun that may carry more than one optic, the player picks
which in their loadout: **Profile → Favourite loadout → Optics** (every gun with a choice, its own optic first), or
**Pause → Settings → Optic** for the gun in hand. The pick is kept per gun in this browser (client `opticPrefs.ts`), goes
to the match as you join and when you change it (docs/MULTIPLAYER_PROTOCOL.md section 27), and everyone draws the optic
you picked on your gun (the roster's `op`). **Nothing about a shot changes with it**: damage, spread (aiming tightens
every gun's spread the same, through any optic), recoil and timing are the gun's own; no gun's own zoom changed. What
changes is what you see: the sight picture, the reticle and, with the 2x optic, a narrower view.

| Gun | Optics offered (its own first) |
|---|---|
| Assault Rifle, Submachine Gun, Compact Carbine | iron sights, red dot, holographic, 2x |
| Burst Rifle (since its new model, 2026-11-28: its front sight is clear of the window) | red dot, iron sights, holographic, 2x |
| Amarillo | iron sights, 2x (its rear block stands in a red dot's or a holographic sight's window) |
| Laser Rifle | red dot, holographic, 2x |
| Shotgun, Auto Shotgun, Runebreaker, Nailgun, Freeze Ray, Goo Gun | iron sights, red dot, holographic |
| Pistol, Heavy Revolver, Hand Cannon, Pulse Pistol, Machine Pistol, Laser Blaster, Gilded Pistol (since 2026-11-28) | iron sights, red dot |
| Acid Blaster | red dot, holographic |
| Desert Carbine, Twin-Shot Rifle, Blaster X-42 | red dot, holographic (in the model's own sight) |
| Arc Caster | holographic, red dot (in the model's own scope tube, since 2026-11-27) |
| Flak Cannon, Disc Launcher, Arena Disc | holographic, red dot |
| Plasma Rifle (since its new model, 2026-11-28) | holographic, red dot |
| none: Sawed-Off (red dot), Flintlock Pistol (irons), Woodland SMG (irons, since 2026-11-27: a housing stood on its rear sight) | |
| none: snipers and every gun with a scope (Battle Rifle, Marksman, Nova 6, Lever-Action, Crossbow, Sniper Rifle, Railgun) | they keep their scope |

- **The 2x optic** (kind `x2`, housing `magtube`, `power` 2: twice the hip view, a little more than the sights' 1.52x)
  is a tube built in code on the gun's top (`game/opticHousing.ts` `scopeParts`: a foot and two rings, the tube, an
  eyepiece bell and a wider objective bell, a turret; no outside model), standing on the gun's mount. Aimed, it is looked
  through as the Battle Rifle's own tube is (`opticView.ts`): the eyepiece (the tube's rear end, its clear radius the
  glass's) comes to the eye at the usual relief (0.12 m), the world narrows to 2x, the HUD's `#optic` shades round the
  glass and draws the **chevron** with the holdover marks of §5 for that view, and scope feel applies (sway, Shift
  breath-hold, the eye box). `optics.ts` `eyepieceOf` gives the eyepiece (`OpticSpec`) from the mount, so every place
  that looked through a model's own tube (`sightPose.ts`, `view.ts`, `session.ts`, the sight sheet) takes it the same
  way. One zoom (`steps` [1]). It sets `PlayerSnapshot.zm` while up (a magnified optic), so others' clients know you
  are scoped; it never glints (only sniper scopes do).
- **One mount a gun.** Every built housing a gun may carry (red dot, holographic, 2x) stands on one mount, found by
  `tools/content/optics.mjs` for the first of them in its list (its default when that is built) and checked for each:
  nothing ahead of it in its window's lower half, nothing **behind** it in its window as the eye sees it (the gun
  between the eye and the glass may cover only the lowest 15 %; for the 2x, nothing over the eyepiece's lowest 15 %
  between the eye and the tube), and the line from the eye through its glass clear. A gun that fails for an optic does
  not offer it, or gets a hand-set `mount` with its reason (the Amarillo's 2x: ahead of its rear block).
- **Who carries what.** `opticOf(def, choice)` takes a pick only when the gun's `allowed` has it, else the default, so a
  stale or foreign pick is harmless. `opticFor(def, slot)`: your own from your loadout at once, anyone else's from the
  roster; bots carry each gun's default (bot sets have no loadouts), and so does everyone on a host older than the field.
  Your own first-person gun is built again when you change its optic (`view.ts` `refreshOptics`), others' when the roster
  says theirs changed; crowds (GPU-instanced guns) draw no housing, as before.
- **Checks.** `packages/client/test/optics.test.ts` names every gun's choice and checks every offered optic (glass marks
  on the aim, the 2x's eyepiece on the aim at its relief and 2x, its holdover marks); `packages/shared/test/opticChoice.test.ts`
  the wire and the match (made valid, the roster, spectators, bots, `zm`); `tools/content/test/optics.test.mjs` the tool's
  new checks; the `characters3` e2e flow picks the 2x for the Assault Rifle in the pause menu, aims through it and checks
  the roster. The sight sheet (`?mode=sights`) shows any optic on any gun (`__sights.show(id, { optic })`) and its audit
  passes for every offered pair.

---

### The gun in your hands: its own lens (2026-12-01)

Owner, 2026-11-29: as Ricochet the Blast Rockets looked "small and short in the hands", and the Gilded Pistol sat
tiny and upright between two huge gloved hands. **Cause:** every gun model is its real length (content/guns.json
`length`, checked against a reference table in `packages/client/test/gunLens.test.ts`) and held at a real arm's length
(`view.viewOffset`), but it was drawn through the world's lens: 77° vertical, about 107° across 16:9. A lens that wide
draws what is near the eye small, so every gun read shrunken, and the hands (as near as the grip) large against it.
It was never one gun's size or placement, and third person was not involved.

**As built** (`game/gunLens.ts`, `game/view.ts`): a held gun is drawn through a lens of its own, `GUN_FOV` 1.07 rad
(about 61°), as most shooters draw the gun in your hands. The node the gun hangs under (`opticRoot`, already scaled
across the view axis for a sight's picture) is scaled by `GUN_LENS` (tan of the half angles, about 1.35): the same
picture a narrower lens gives, the same shape 1.35 times the size, so the launcher reads longer as well as larger.
The gun keeps its height on screen (its hip `y` is divided by the lens, so the hands under it stay in view) and goes
out to the right with its size, which also leaves a pistol less upright. The hands keep their own size and hold the gun
where it is drawn (`CharacterAnimator.gripExternal`). Aiming down the sights the lens eases back to the world's
(`(1 - ads)²`: under 1 % is left at 0.9, where an optic's eyepiece starts to take the eye), so every sight fit,
red dot and scope lines up exactly as before. A pair's second gun has the same lens inside its mirror (`pairLens`).
Untouched: melee weapons, shields and mounted or vehicle guns (`hasGunLens`), throwables in hand, third person and
everyone else's guns.

**Big hands.** Full-body first person draws your hands at 0.85 of their size (`FP_HAND_SCALE`); a hand longer than a
real one at that (wrist joint to knuckles over `FP_HAND_MOST`, 0.105 m) comes down to it (`fpHandScale`, measured once
per hand), so gauntlets and paws (Ricochet's left glove 0.134 m at its own size, a gorilla's or a knight's 0.15 m) no
longer swallow the lower screen.

# 16. Animation Priority & Interrupt Rules

This is a hard requirement.

> **Animation represents game state. Animation does not own game state.**

The animation system must never prevent a valid emergency action solely because a cosmetic sequence is still playing.

### Priority concept

```text
DEATH / INCAPACITATION
↓
FIRE (when mechanically legal)
↓
MELEE / EMERGENCY ACTION
↓
WEAPON SWAP
↓
ADS
↓
RELOAD
↓
INSPECT / COSMETIC
```

Exact ordering can vary by weapon, but cosmetic actions are always lowest priority.

### Reload Cancel

A reload can be interrupted by:

- Firing if ammunition is already available.
- Weapon swap.
- Melee.
- Sprint/evade where appropriate.
- Interact where appropriate.

Magazine state must reflect the actual reload stage reached.

### Shotgun Example

Shell inserted → that shell exists immediately.

Player may interrupt and fire it.

### Magazine Weapon Example

Possible stages:

1. Magazine removed.
2. New magazine inserted.
3. Chamber action if required.

The weapon's usable state follows these mechanical events, not the animation's final frame.

### Reload stages (RELOAD-FEEL, 2026-12-29)

`reloadNow(def, reloads, part)` (sim/gunplay.ts) is the one place that says where a reload is, for whatever shows or
sounds it: the hand (`main`, or a pair's `off`; the gun that waits its turn is never reported), the stage, how far
through the stage (`at`) and through the whole (`done`), and the shells in and to come. It reads the reload state the
match and the prediction keep, with the boundaries stepReload moves the ammunition by: no second timer and nothing on
the network. On the client: `LocalPlayer.reloadNow(part)`, null the moment a reload is broken off.

- A magazine: `out`, `in`, then `settle` (tactical) or `chamber` (empty). Shells: `open`, `shell` for each, `close`.
- Broken off with the new magazine in and nothing chambered, a reload has only its chambering left: Auto-reload
  finishes it once the gun is up, also with an empty reserve; without it, the key or an empty trigger pull does.
- The host's word arrives late, so the prediction plays the inputs it hasn't seen over it (`replayGun`), a pair's second gun
  too (put away or out, its reload, its rounds): bar, count and sounds are the same at any distance, each sound once.
- Touch's Reload button shows when the key would load something (`LocalPlayer.canReload`: the weapon as it is fitted,
  either hand, the chambering too).
- Sounds follow the stages (docs/AUDIO.md, "A reload, stage by stage"): the start when a hand begins on a gun, the load
  as it goes in, the finish once, when a reload runs to its end (`LocalPlayer.reloadsDone`), never when one is broken off
  or a waiting gun gives up its turn. Others' reloads make no sound.
- The ammo panel (`game/reloadShown.ts`, `Hud.setWeapons`): the counts and the reserve stay up, orange while that gun
  can't fire for its reload (this wins over the red of few rounds left). `#reload-bar` fills by `done`; a notch marks where chambering
  begins and what fills past it is white, so it reads without colour. Broken off before chambering, bar and
  orange stay until it is chambered. "Reloading…" stays as hidden text for screen readers.

---

# 17. Reload Rhythm

Reload speed should be part of weapon identity.

Avoid making every weapon reload in roughly 2 seconds.

Examples:

### SMG

Fast, snappy magazine change.

### Assault Rifle

Reliable medium reload.

### Heavy Revolver

Slow deliberate sequence; potentially individual rounds or speedloader depending on model.

### Shotgun

Per-shell reload creates tactical rhythm:

> Load 1 → can fire → load another → can fire.

### LMG

Major commitment.

The huge magazine advantage is paid for through an intentionally dangerous reload window.

### Energy Weapon

May vent heat rather than reload.

### Reload Mastery

Optional perfect-timing mechanics can exist on specific weapons, but should **not** become a universal rhythm minigame.

---

# 18. Reload Rules

Support both:

**Tactical Reload** — ammunition remains in magazine/system as appropriate.

**Empty Reload** — usually longer due to chamber/bolt requirement.

This difference should be noticeable but not tedious.

Creator settings may optionally enable hardcore magazine retention, but this is not default behavior.

## 18.1 The reload you see (as built, owner 2026-12-29)

Your own gun in first person is worked through its reload (`packages/client/src/game/reloadView.ts`). It is drawn
only: the pose is a function of the running reload (`ReloadRun`: its ticks, stage and kind) and the weapon's reload
data, so there is no second timer, nothing on the network, and no reload is a tick longer or shorter for it.

- **Rifles** tilt inward; the off hand goes to the magazine, draws it, comes back with a new one and seats it with a
  nudge. A tactical reload then puts the hand back; an emptied gun is chambered first. A reload broken off between
  the two is taken up with the chambering alone.
- **Pistols** turn a little and come toward you, with the same steps.
- **Shell-fed guns** tilt, and the hand brings each shell as the reload loads it, then the gun is closed.
- **Heavy guns** sink further and settle more slowly (a gun's weight is its `handling.move`).
- **An interrupt** (firing, swapping, melee, a sprint) lets the gun and the hand ease back from where they are.
- **The magazine itself** comes out only of guns whose model has one that parts cleanly (`magazine.stretch` in
  `attachments.json`: rifle, burst rifle, battle rifle, desert carbine; `game/magazinePart.ts`). The model
  is cut clean at the measured height and both ends closed. It costs nothing at rest: the gun is one draw as before,
  and two only while the magazine is out. A pistol's hand brings a plain magazine, a shotgun's its shells, a
  revolver's its rounds (one small mesh each, made at the first reload). Elsewhere the gun and hand tell it.
- A weapon whose new magazine counts at the very end (`in` 1) is drawn taking it at 84 % of the time, so the hand is
  back when it can fire. A reload under 20 ticks, a heat weapon and a pair keep the plain dip.

---

# 19. Weapon Switching

Switching must feel fast enough that carrying multiple weapons matters.

Weapons can have different equip speeds:

- Pistol: extremely fast.
- SMG: fast.
- Rifle: medium.
- LMG: slow.
- Rocket launcher: slow.

A player caught reloading a heavy weapon should often be rewarded for swapping to a sidearm instead of waiting.

This creates meaningful sidearm gameplay.

## 19.1 Choosing a weapon: categories, keys and the wheel (as built, owner 2026-11-22)

With dozens of weapons on you (a pickup deathmatch, the Training Range), choosing is by **category**. Eight
categories, in this order everywhere (the wheel clockwise from the top, the keys 1-8):
**Pistols, SMGs, Rifles, Shotguns, Snipers, Heavy, Energy, Melee & gadgets**
(`packages/client/src/game/wheelCategories.ts`). A weapon's category comes from its own data, never a list of names:
melee weapons and tools (medkit, grapple, builder, medi-beam) → Melee & gadgets; energy cells or heat → Energy;
explosives and the `lmg` family → Heavy; the other specials → Pistols if a sidearm (slot 2), else Heavy; otherwise its
pickup `category`. A new weapon, or one whose category the Weapon Manager changes, lands in its slice with no code
change. (`slot` stays in the data: bots still read it, and so does a pickup's switch with no gun in hand.)

**Picking up a weapon** (owner, 2026-12-14: "when picking up new weapons it shouldn't just change to it. only if i dont
have a weapon"): a new weapon, from a map pickup or a drop, goes into the inventory; the weapon in hand changes only
when no gun is held (a melee weapon or a tool, or nothing): then a gun comes up, or a melee weapon from a higher slot
(`sim/drops.ts pickupTakesHand`). Bots choose what they hold themselves, so nothing changes for them.

- **Category keys** (default 1-8; Options → Controls → Weapons rebinds them, docs/CONTROLS.md): away from the category, the key takes out the weapon you used last in it (its first, the first time);
  again, the next one you hold in it, round to the first. Holding the key doesn't spin through it.
- **The wheel** (hold Tab since 2026-11-23, was Q; hold a controller's Y, the Weapons button on a phone): the eight slices, each with its key,
  the icon of its last pick and how many you hold; empty slices dimmed and not pickable. Pointing at a slice opens its
  weapons on an outer arc (icon and name; the middle shows the pointed one's ammo), laid out so the slice's last pick
  sits in line with the slice: a quick flick to a slice and letting go brings it back, and moving round the arc picks
  another. The mouse, the right stick and a finger point it the same way (`categoryAim`); letting go (a click, a lift)
  switches.
- **Unchanged:** the mouse wheel steps through everything held (in category order, as on the wheel; through a scope it steps the zoom); X
  (a tap of Q until 2026-11-23) goes back to your last weapon; Fort Wars' builder takes keys 1-8 as its pieces.
- **On the wire** nothing changed: a switch is still the weapon code in the next inputs (`PlayerInput.weapon`), sent
  until a snapshot both acknowledges an input that carried it and shows it in hand (`weaponRequest.ts`). Bots never
  used the keys or the wheel.
- **The number-key bug (2026-11-22):** the old keys picked a `slot` (2 pistols, 3 rifles…) and, from another slot,
  always the slot's first weapon: the Pistol, the AK. A request was also dropped by any snapshot showing the asked-for
  weapon in hand, even one from before the host read it (a quick press out and straight back was lost), and a request
  for a weapon no longer held stayed, so every key counted from a weapon outside its slot and landed on the first.

---

# 20. Aim Assist

Aim assistance must be **subtle** and primarily intended for controller parity/accessibility.

Mouse should generally receive no magnetic aim correction.

Controller assistance may include:

- Mild slowdown near valid targets.
- Very small rotational assistance while actively tracking.
- Optional projectile-lead assistance only for deliberately casual settings, not competitive default.

Never visibly drag the player's reticle onto a target.

Aim assist strength must be configurable.

Cross-input matchmaking may expose aim-assist policy.

As built (2026-12-24): in third person aim assist works about the crosshair's own line, from the camera over either
shoulder and nearer beside a wall, where the picture is drawn from (`sim/thirdPerson.ts`), with first person's cone,
strengths and range. It never turns you toward someone your rounds can't reach from the eye, or someone a corner hides
from the camera. While the camera glides back out past a wall's end it measures from where that is by now, and it holds
still where its own turn would only bring the camera in and out there (`session.ts` `aimAssist`). A ping, and an order to
your squad, mark what the crosshair is on along the same line (`Match.aimAt`), also over low cover your rounds would
meet. A Disc Arena disc leaves the eye the way a round does, toward what the crosshair is on, a triple throw fanning out
about it (`throwDisc`); the guided rocket steers for what the crosshair is on, an enemy or the world (`guide`).

---

# 21. Hit Feedback

Every successful shot should communicate immediately through several restrained channels.

Possible layers:

- Hitmarker.
- Impact sound.
- Target reaction.
- Material/flesh effect.
- Small crosshair response.
- Damage number only if mode/UI enables it.

Avoid enormous hitmarkers that obscure the target.

### Distinct Hit Feedback

Differentiate:

```text
Normal hit
Headshot
Armor hit
Shield hit
Critical / weak point
Kill
```

Players should recognize these largely by **sound and shape**, not by reading text.

As built (2026-11-17): **shield hit** is a hit on a player under spawn protection (its shield takes the round, no
damage) or on the face of a raised shield ("Shields that block"): a pale gold ring, round where every other marker is
angular, and a ping. The client knows spawn protection from the snapshot's `FX_PROTECTED` bit; no new event.
**Critical / weak point**: the game has no weak points yet (no shielded enemies or vehicles with a weak spot), so there
is no marker for it.

As built (owner, 2026-12-27): **one rule for the marker and the sound** (`game/hitKind.ts`): a shot was a shield's when
a shield took every pellet that hit; else what got past it says what it was, a head before armour before the body.

| What was hit | Its sound (all already in the game, synthesised in-house) |
|---|---|
| Body, a blow, a disc | a crisp tick (`ui.hit`) |
| Head | a higher, metallic chime (`ui.hit.head`) |
| Armour | a muted clank (`ui.hit.armor`) |
| Armour break | the clank an octave down and a dry crack over it (below) |
| Shield | a hollow ping: the clank lighter (×1.35) and the head's chime far down (×0.42, 1.76 kHz), ringing 0.2 s |
| Kill | the crunch (section 22), climbing with kills in a row |

**Nothing is said twice** (`game/hitCues.ts`; `SessionAudio.settle`, called when a message of the match is read to its
end, so nothing waits): the hits in one message are one sound, for the most that was hit; pellets of a shot that land
in a later message are heard only if they struck more than was said; **the shot that kills is told by the kill**, with
no tick, clank or armour break under it (a head still chimes). A hit on somebody else is heard at once, however soon
after a kill. In automatic fire the takes of a sound go up and down one by one, never the same twice (`PlayOptions.run`;
the shield's ring keeps its one note: three notes over each other buzz); a hit by itself is always the first take. Each
player on a shared screen hears their own. Tests: `packages/client/test/hitSounds.test.ts`.

As built (owner, 2026-12-27): **the marks** (HIT-FEEDBACK; `game/hitMarks.ts` decides, `game/hud.ts` draws, all CSS).
They are told apart by shape, with a dark edge for bright walls, and leave the aiming point clear.

| What was hit | Its mark (Hit marker: Ticks, the default) |
|---|---|
| Body, a blow, a disc | four tight white diagonal ticks |
| Head | the ticks with an amber chevron over them |
| Armour | four blue corner brackets |
| Armour break | the brackets part outward (0.42 s) |
| Shield, spawn protection, Overdrive | a gold ring |
| Kill | a larger red X that goes outward as it fades (0.38 s; a little larger and longer for kills in a row) |

- **A bolt, an arrow, a nail** (2027-01-02, BOLT-MARKER; `boltMarker.test.ts`, docs/verify/2027-01-02-bolt-marker/): told as a bullet is, by the
  `land` event's `z` (somebody was hurt: 0 the body, 4 a raised shield's face), `ar` (armour) and `n` (the shards of one
  blast are one hit). No head: a projectile hurts the same wherever it lands. A heal and a frost that takes no health give none.
  Left out by oversight until then: nothing here had said so.
- **A kill never hides the next hit.** The X is an element of its own (`#killmarker`) under the hit's (`#hitmarker`): a
  hit on somebody else shows at once while it fades. Only the killing shot's own hit is left out, whichever the match
  tells first, the kill or the shot: marks are collected through a message and drawn at its end (`Hud.settleHits`).
- Pellets of one shot that land later show only if they struck more than was shown. A mark fades as what it was.
- **Every player on a shared screen has the same marks**, by the same rule and with the same setting. Until then players
  2 to 4 had no mark for a kill, an armour break, a blow or a disc, and always the diamond, even with hit markers off.
  The chosen crosshair is on every view too.
- **Diamond** keeps its shapes; **Off** hides all of it; an enemy's EMP hides all of it while the display is out.
- **Reduce flashing:** nothing pops, the X fades where it is, the brackets ease in and out where they are. The flicker
  check has the marks in rapid fire, 15 hits a second (`hitmarks`, `hitsplit`; docs/LOOK.md).
- **A hit under spawn protection looks like one on a raised shield** (2026-12-27; `game/hitLook.ts`, by `hitKind.ts`'s
  rule): no blood, and the strike's sparks for rounds and projectile landings (a blade sparks on neither), in every view
  of a split screen.
  Decided as the message is read, not as the round lands. The sound goes with it (below); the flinch is as it was.
- **Spawn protection keeps an enemy's hit off altogether** (owner, 2026-12-27; `Match.spared`): no shove (stopping power,
  knockback, blasts, the Repulsion Cannon, a kick, Disc Arena's disc, an enemy's
  vehicle, their Overdrive's bump), freeze, chill, slow, burn or poison. As before: one's
  own blast, a teammate's, the surroundings', how long it lasts and what ends it, and what else an enemy can do (the
  harpoon's reel, a singularity's pull, the Inverter's lift, foam).
- **Overdrive** takes no damage either: a hit on it shows the ring (`hitMarks.ts` `blockedSlots`); its sound and look are a body's.
- Tests: `packages/client/test/hitMarks.test.ts`, `crosshairSeats.test.ts`, `hitLook.test.ts`, `hitLookInFlight.test.ts`,
  `hitSounds.test.ts`; the match: `packages/shared/test/spawnProtectionRule.test.ts`.

**What everyone near hears** of a hit follows the same rule (`SessionAudio.strikeShield`): the face of a raised shield
gives its plate or hide, and somebody under spawn protection (you too) a field's short crackle (`impact.energy`, 3 to
4 dB under a hit on a body), for a round, a thrown blade, a blade in the hand and a fist alike. Flesh is heard only where
something was hurt.

As built (owner, 2026-12-11): **armour break.** The round of yours that takes the last of someone's armour has a sound
and a marker of its own: the armour clank an octave down and louder with a dry crack over it (two in-house synthesised
sounds already shipped, `ui.hit.armor` and `glass.crack`: no new audio), and four armour-blue corner pieces that come
apart from the crosshair and fade in 0.42 s, in place of the armour hit's own brackets (`#armor-break`, `Hud.armorBreak`;
with Reduce flashing on they stay put and ease in and out, dimmer; hit markers off hides them). The match already said whose armour broke (the `hurt` event's `a: 'armor'`, for the sparks on them) and
which of your rounds met armour (`ar`), not who broke it: the page pairs the two within a message
(`game/armorBreak.ts`, asked by `SessionAudio.event` for the sound and by `game/hitMarks.ts` for the mark), so no protocol change. Not told: a break by your blast or
burn alone, and when two players' rounds land on the same armour in one tick both hear it. Tests:
`packages/client/test/armorBreak.test.ts`.

---

# 22. Crunchy Kill Confirmation

Kills should feel decisive.

Recommended layers:

1. Distinct kill-confirmation sound.
2. Sharper hitmarker transformation.
3. Brief visual pulse.
4. Strong target death response.
5. Kill feed entry.
6. Optional tiny score/medal event.

The sound is particularly important.

It should be short enough that rapid multikills produce a satisfying rhythm rather than audio clutter.

### Multi-Kill Rhythm

Consecutive kills can subtly escalate the confirmation sound or UI treatment.

Do not cover the screen in medals.

As built (owner, 2026-12-11): **the brief visual pulse** is the crosshair's own. While the kill marker punches in, the
18 px crosshair swells to 1.4 times and brightens a little for a third of a second (CSS only, from `#killmarker`'s
class: `xh-kill` in style.css); nothing else on screen changes, and nothing flashes. With Reduce flashing on it swells
to 1.15 times over half a second and doesn't brighten. Not on a gunner's reticle, not through a scope (the crosshair is
hidden there), and none with hit markers off.

---

# 23. Impact Reactions

Character reaction must reinforce weapon power without stealing control excessively.

Examples:

- Pistol → small flinch.
- Magnum → strong upper-body response.
- Shotgun → large impulse at close range.
- Explosion → dramatic physical reaction.

In competitive multiplayer, reaction animations must not create long unavoidable stun-lock chains unless a specific weapon explicitly owns that mechanic.

### Implementation: stopping power (2026-10-30)

Arcade-light, server-authoritative (`packages/shared/src/sim/impact.ts`):

- Each weapon has a **stopping power** 0..1 (`stoppingPower` on the definition;
  default by category: pistol 0.15, SMG 0.12, rifle 0.3, shotgun 0.8, sniper
  0.9, explosive 0.4, melee 0.55, special 0.25; revolvers 0.45; mounted guns 0.3).
- A full hit at power 1 shoves the body 3.6 m/s along the shot (on the
  ground, gone in about a quarter of a second: a pistol round moves someone
  ~7 cm, a shotgun blast ~35 cm) and slows it by 42 % for 0.12–0.42 s
  (scaled by power). Pellets add up to their weapon's figures; a round
  softened by range or glass gives its share.
- **No stun-lock**: in one stagger window the shove stops at 4.5 m/s, the
  slow at 50 % (and at the hardest weapon's own slow), the window at 0.6 s
  however many rounds land; then the body is immune for 0.5 s. Under
  sustained fire at most ~55 % of the time is slowed.
- The shove is push velocity and the slow part of the status speed (`ms`),
  so the local player's prediction replays both on reconciliation; bots run
  the same movement, so suppressing fire slows a push.
- `knockback` stays for weapons that deliberately shove hard (the Battle Axe,
  the railgun), on top.

**Punchier (owner, 2026-11-16: "punchier please").** Measured in the sim (one full hit at 5 m on a standing
target; `impact.test.ts`). Shove 4.4 m/s at power 1 (was 3.6); powers shotgun and sniper 1.0 (0.8, 0.9), revolvers
0.75 (0.45), the Battle Rifle 0.6 (a rifle's 0.3), rifle 0.3, pistol 0.12 (0.15), SMG 0.1 (0.12): the heavy hitters
most, rifles a little more, SMGs and pistols as light as before. Ground travel of one hit, before → after: SMG
5 → 5 cm, pistol 6 → 6 cm, rifle 12 → 16 cm, Battle Rifle 12 → 31 cm, shotgun 33 → 52 cm, Precision Rifle 38 → 52 cm,
Marksman 37 → 52 cm, Hand Cannon 62 → 82 cm and Heavy Revolver 90 → 131 cm (their own `knockback` on top). **In the
air** a body takes 1.5× the shove (`IMPACT.airShove`) and, with no ground grip, carries it until it lands: a shotgun
blast on a jumping player 1.5 → 3.4 m. Stagger: slow 48 % at power 1 (42 %), 0.12–0.5 s (0.12–0.42). **The no-stun-lock
caps are unchanged** (slow 50 %, window 0.6 s, immunity 0.5 s); the shove's own cap grew with the shove (5.5 m/s, was
4.5) so one blast is never cut. The **drawn flinch** is bigger (head 0.7 rad, twist 0.5, buckle 0.3) and lasts 0.5 s,
and heavy hits (power 0.6 and up: the Battle Rifle, revolvers, shotguns, snipers) play the hit clip. The **player who
is hit** gets a small camera kick (`client/src/game/hitKick.ts`): presentation only (split recoil, §29: the aim does
not move), up about 1.3° for a full power-1 hit and a little away from the round, capped at 1.8° however many rounds
land, gone in 0.6 s. Reduce flashing: both the kick (0.55×, eased in over 90 ms, slower to settle) and the flinch
(eased in over 100 ms) lose their snap. Damage by impact speed (§37) scales the shove with the damage.
- The **flinch** is drawn only (`characterAnimator.flinch`): head hits snap
  the head back, torso hits twist the shoulders away from the round, leg hits
  buckle the body; a heavy hit (stopping power × 2.2 or damage/25 of 1.6+) plays
  the `hit` / `hit_head` clip on the upper body.
- **Explosions** (`blastKnockback`, `blastThrow`): every explosion of 35+
  splash damage throws (4 + damage × 0.06 m/s, 6–13, unless it sets its own
  `knockback`), up 0.9× (more from below, at least 0.35×) and out 0.85×,
  falling to 40 % at the edge. Your own blast throws 0.7× out and 0.8× up: a
  rocket at your feet is a ~2.4 m rocket jump.
- **Unarmed quick melee** (`UNARMED`, `BUTTON_MELEE`): punch 15 damage, 1.9 m,
  stopping power 0.5, 0.37 s between strikes; kick (moving forward, or within
  0.6 s of a punch) 22 damage, 2.2 m, stopping power 0.85 plus a 3.2 m/s shove,
  0.7 s. No lockout of the gun.

---

# 24. Death Presentation

Deaths should be readable, fast, and entertaining.

Support:

- Authored death animations.
- Physics blending/ragdoll.
- Directional impulse.
- Explosive reactions.
- Special weapon-specific deaths where appropriate.

The game has an absurd tone, so death presentation can be exaggerated without becoming gore-dependent.

---

# 25. Death Cam

Default multiplayer death flow:

1. Death occurs.
2. Very brief impact hold if appropriate.
3. Camera provides readable view of death/attacker.
4. Optional killcam depending on mode.
5. Respawn flow.

Death cameras should answer:

> “What killed me and from where?”

rather than merely showing a cinematic.

### Killcam

For modes where information leakage is acceptable, show approximately **2–4 seconds** surrounding the kill.

For competitive modes where teammate callouts make this problematic, killcam may be delayed, shortened, or disabled.

---

# 26. Slow Motion

Slow motion should be a **special punctuation tool**, not routine interruption.

Good uses:

- Final kill of a round.
- Scenario boss death.
- Challenge completion.
- Last player elimination.
- Particularly dramatic environmental kill.
- Offline/local modes.

Avoid global slow motion during normal online firefights.

For online matches, a final-kill presentation can use replay/time-scaling presentation without changing authoritative live simulation for active players.

---

# 27. Movement & Shooting

Movement should influence accuracy without making weapons feel unusable.

Possible states:

```text
Standing
Walking
Sprinting
Crouched
Airborne
Sliding / special movement
Vehicle
```

General philosophy:

- Walking: small penalty.
- Crouching: small accuracy benefit for appropriate weapons.
- Sprinting: cannot immediately have precision ADS accuracy; weapon transition remains responsive.
- Airborne: substantial accuracy penalty for conventional precision weapons.

Arcade weapons may intentionally violate these rules.

**Implementation note (2026-11-18): handling per weapon (G2).** Every family carries `handling` (content/weapons/
families.json; a weapon's own overrides it; `gunplayOf(def).handling`): `move`, the running speed holding it (a share
of everyone's: walking and running, never sprinting, which is the same with every weapon so getting about a map does
not depend on what you hold), and `sprintExit`, the ticks from leaving a sprint to the first round. The sim holds the
trigger on the raise timer for that long (Match.applyInputs; client prediction replays it, a correction's replay
included), so a trigger held as you stop fires the moment the gun is up, and the scope waits for it. Values, mild on
purpose (GUNPLAY_DIRECTION: no severe movement penalties, no slow sprint-to-fire):

| Family | move | sprint exit |
|---|---|---|
| pistol | 100 % | 3 ticks (50 ms) |
| machine pistol | 100 % | 4 (67 ms) |
| SMG | 100 % | 5 (83 ms) |
| revolver | 100 % | 6 (100 ms) |
| shotgun | 97 % | 7 (117 ms) |
| rifle | 97 % | 8 (133 ms) |
| battle rifle | 95 % | 9 (150 ms) |
| marksman | 95 % | 10 (167 ms) |
| precision | 93 % | 12 (200 ms) |
| LMG | 90 % | 13 (217 ms; its spin-up follows) |

Weapons without a family: 100 % and 6 ticks (melee at once); rocket launchers (Rocket Launcher, Guided Rocket, Blast
Rockets, Swarm Launcher, Singularity Cannon) 92 % and 12, the Grenade Launcher 95 % and 10, the Railgun 93 % and 12
(the Flamethrower's 95 % and 8 went with it, 2026-12-09). The content check holds `move` to 0.85-1.1 and `sprintExit` to 18 ticks at most.

**The trigger and a held sprint (2026-11-18, owner: "gunshots are lagging now… chugging").** The sprint stops while
the trigger is held, so with sprint held every gap between taps sprinted again and every tap waited the exit time (a
rifle's 6-tick click fired nothing). The client's trigger latch (`packages/client/src/game/triggerLatch.ts`) sends the
sprint button only once the trigger has been let go for 0.5 s (a slow gun: its fire interval and 0.25 s), and holds
a pull made while the gun comes up (out of a sprint, or any raise) until it is up. Only the buttons sent change, so the
host and prediction rules above are untouched and it works on every host. `packages/client/test/triggerLatch.test.ts`.

### Slide and peek (owner, 2026-11-18, "a"; built 2026-11-21)

Two movement moves, shared by the host and client prediction (`packages/shared/src/sim/moves.ts`, stepped inside
`stepMovement`), so they are predicted like the rest of movement and need no new message.

**Slide.** Sprint, then crouch (Shift held, then C). The slide starts a little faster than the sprint (×1.1, about
8.6 m/s), keeps that momentum along the way you were running (the legs steer only a quarter of a crouch walk's worth),
slows at 3 m/s² on the flat and lasts 0.75 s (less uphill, where it ends once it is slow): 6.0 m, a little more than the
5.85 m a sprint covers in that time. With sprint and forward still held it **ends up and sprinting**; otherwise it ends
crouched at a crouch walk. (Owner, 2026-12-11, core-feel review M2. Until then it slowed at 8 m/s² to a crouch walk and
covered 4.6 m, a metre less than sprinting, and always ended crouched: with crouch a toggle on the keyboard, that left
you crouch-walking at 2.5 m/s with sprint held until you pressed crouch again.) The keyboard's crouch can be a hold
(Options → Accessibility → Crouch, owner 2026-12-11, M2): held, you stay down; let go, you stand. The sim is the same
either way: a slide that ended at a sprint already ignores a crouch still held until it is let go.
Rules:

| Rule | Value |
|---|---|
| Starts from | a sprint the tick before, a fresh crouch, on the ground (not in the air, swimming, on a ladder or under a canopy) |
| Stamina | 0.2 of the bar to start (1.6 s of sprinting: `SPRINT.drain` is 0.125/s since 2026-12-11, was 0.22/s); none comes back while sliding; with less than 0.2, or winded, no slide (a plain crouch) |
| Cooldown | 0.5 s after a slide before another stamina move (no chaining) |
| Slopes | the grade it slides over adds (downhill) or takes (uphill) half of gravity along it, so a downhill slide lasts a little longer, never faster than it started |
| Ends early | letting go of crouch or jumping (you stand; the push keeps only what is over the legs' own speed, and legs and push together are at most 1.15 × a sprint, `MOVE_CARRY`, then it fades as a knockback does), a wall in the way, leaving the ground (the momentum carries on through the air) |

Ending up: the crouch that slid is spent (`MoveState.up`), so crouch counts for nothing until it is let go; under
something too low to stand under you stay crouched and stand once clear. `up` is not in the snapshot: the client keeps
its own, as predicted after each input, and puts it back on the host's state before replaying
(`LOCAL_MOVE_FIELDS`, `prediction.ts localMoveAfter`), so there is no new message and nothing new on the wire. Known
wart, for the input layer (`game/input.ts`, with the hold-to-crouch option, both deferred): the keyboard's crouch
toggle is still on after such a slide, so the next press of crouch only turns it off; a press of sprint or jump clears
it as before.

The momentum is the existing push velocity (`MoveState.vx/vz`, which knockback and jump pads use), slowed by the slide
instead of the ground's quick decay; when the slide ends the push keeps only what is over a crouch walk, so there is no
lurch. Shooting while sliding is allowed (hip fire's moving spread applies; responsiveness over realism).

**The hand-over** (owner, 2026-12-11, core-feel review M1, "keep a small skill bonus"): whenever a slide, a dodge-step or
a roll ends and the legs take over, the push keeps only what is over the legs' speed the way it goes, and legs and push
together are capped at `MOVE_CARRY` (1.15) × a sprint, about 9 m/s. Before, a slide let go of into a jump kept its whole
push on top of the full sprint: 14.4 m/s at take-off and 10.2 m covered, against a sprint jump's 7.8 m/s and 5.3 m (and
a dodge-step then a jump 11.8 m/s, 14.4 with sprint pressed; a roll out of a sprint came out at 10.8 m/s). Now a jump in
the first tenth of a second of a slide takes off at up to 8.8 m/s and covers 6.2–6.7 m from the slide's start; later in
the slide it is a sprint jump. Tests: `packages/shared/test/coreFeelMove.test.ts` (M1).

**Stamina moves.** `STAMINA_MOVES` is the table the bigger moves take stamina from: a cost to start and one cooldown
they share (`MoveState.moveCd`, so a slide can't be chained into a dodge). The dodge-step and combat roll are rows of
it (below).

**Peek (lean).** Held: Q left, E right (owner, 2026-11-23: "Q and E need to be the peeks"; until then ` and Left Alt,
with Q the last weapon and E use). Options → Controls rebinds both, like every key (`game/keyBindings.ts`,
docs/CONTROLS.md); a player who had moved the old lean keys keeps them. Ten ticks to lean all the way (0.17 s), back the same. The upper body rolls
about the hips by up to 0.3 rad (17°) and shifts 12 cm at the hips, so the eye moves about 0.33 m out standing
(0.24 m crouched) and 3 cm down. No stamina. Not while sprinting or sliding, prone, in the air, swimming or seated.
Controller (owner, 2026-11-23): D-pad left / right lean while LT aims (held or toggled), and are the previous / next weapon
otherwise (docs/CONTROLS.md, "Controller"); the pad sets the same lean buttons as the keys.

Never into a wall: a ray from the upright eye stops the lean 0.2 m short of anything to that side, and a wall that
comes closer pulls it in at once.

- **Hit shapes move with it** (`sim/hitbox.ts`, `HitBody.lean`): the head, torso and arms are tested rolled and
  shifted exactly as the eye is; the legs stay. **Lag compensation rewinds the lean** with the rest of the body
  (`Match.recordHistory` keeps it), so a round aimed at a head seen round a corner lands where the shooter saw it.
- **Rounds, throws, melee and sight lines leave the leaned eye** (`Match.eyeOf`, `sim/moves.ts eyePoint`); third-person
  aim works from it too. Bots see a leaning head where it is, and see from their own leaned eye.
- **The camera** moves out with the eye (always: it is where your rounds go) and rolls at most 0.07 rad (4°), eased;
  Options → Camera shake scales that roll (Off: none) and the system's reduce-motion setting removes it. No flash, no
  fade: the slide's camera is the crouch's own eased drop.

**Drawn.** In third person and for everyone else, the body leans (the spine rolls 0.65 rad, more than the hit shapes'
roll because a skinned spine can't shift at the hips; the drawn head lands where the hit head is) and slides (the
crouch pose tipped back 0.42 rad over the feet, the spine bringing the shoulders back onto the aim and the hands placing
the gun on the aim with the tip taken out, `characterAnimator.ts aimFrame`: without that the drawn gun pointed 24° up). The snapshot says
`sd` (sliding) and `ln` (lean steps); docs/MULTIPLAYER_PROTOCOL.md section 26.

**Bots** (docs/BOTS.md, "Slide and peek"): a bot sprinting the last few metres into cover under fire may slide into it
(once per spot, with the stamina for it); a bot peeking round tall cover steps out less and leans the rest of the way.

Tests: `packages/shared/test/slidePeek.test.ts` (momentum, the 0.6-0.9 s slide, stamina and its refusal, no slide in
the air or from a walk, the cooldown, a replay from any tick; the lean both ways, never into a wall; hit shapes and
lag compensation with the lean; a leaning shooter's rounds), `packages/client/test/slidePeekPrediction.test.ts` (no
correction at 100-300 ms), the e2e flow `slidepeek` (a slide and leans in a real match, first and third person,
another body drawn sliding and leaning, and two players on a dedicated server: one sees the other lean and slide).

### The camera on stairs (owner, 2026-12-11, core-feel review M4, the camera part)

Going up stairs the feet rise in bursts (a 0.25 m stair at a walk: 0.125 m in one tick, then 0.04, 0.04, 0.03, 0.01),
and the first-person camera's height followed each one. Now the drawn height (the camera's and your own body's:
`LocalPlayer.renderPos`, `prediction.ts STEP_EASE`, `stepEase`) takes a rise made on the ground evenly, a little behind:
what the feet rose in a tick is held back and let in over the next ticks (70 % of it kept each tick: half in 2 ticks,
95 % in 8, 0.14 s), never more than 0.3 m below where you are. Up a flight at a walk the biggest rise in a tick goes
from 0.125 m to 0.061 m (the middle one 0.037 → 0.045) and the change from one tick to the next from 0.110 m to
0.027 m; the camera rides at most 0.2 m low on the flight (0.3 m at a sprint) and is exactly yours again 0.28 s after
the landing. Only rises on the ground of 0.015 to 0.4 m a tick: flat ground, jumps, mantles, ladders, water, going down
and everything in the air are drawn as they are. Client only, and only what is drawn: the sim, your aim and your shots
use the true position (as the small-correction ease does), so nothing lags the aim. Tests: client `stepEase.test.ts`.
Not done here (the review's M4, second part, M): restoring the ground lost to a step or a settle (stairs are 15-20 %
slower to climb, and 3-6 % of ticks on flat ground move short).

### Sprint stamina (owner, 2026-12-11, core-feel review M7, decision 9a)

`sim/constants.ts SPRINT`. A full bar is **about 8 s of sprinting** (`drain` 0.125/s: 8.3 s as stepped, since the bar
moves in thousandths; it was 0.22/s, 4.15 s as stepped), and
running it dry leaves you out of breath for **half a second** (`rest` 0.2 s before it starts coming back, then `regen`
0.3/s up to `restart` 0.09 of the bar; it was 0.8 s and a quarter of the bar, 1.6 s). The bar still refills at 0.3/s
(3.3 s from empty), and the slide, dodge-step and roll cost what they did (0.2, 0.15, 0.3 of the bar). Sprinting on with
the key held after running dry, you get 0.7 s of sprint for each half second of rest (it was 1.1 s for 1.6 s).
Tests: `coreFeelMove.test.ts` (M7), `movement.test.ts` (stamina).

### Jump forgiveness (owner, 2026-12-11, core-feel review M6)

`sim/moves.ts JUMP_FEEL`, stepped inside `stepMovement` by the host and client prediction alike.

| | Before | Now |
|---|---|---|
| A press just before landing | lost unless it came on a tick that started on the ground | a press made in the air up to 6 ticks (0.1 s) before the landing tick jumps the tick after you land (`buffer`) |
| A press just after walking off a ledge | nothing from the first tick in the air | for 5 ticks (0.08 s) it jumps as from the ground (`coyote`); one jump, and none after a jump, a mantle, a jump pad's or a blast's launch, a ladder, water or a canopy |
| Jump held through a mantle or vault | hopped again where it landed, and on (three more take-offs in 2.5 s) | no hop until jump is let go and pressed again; a second ledge ahead is still mantled with it held |
| Jump held on flat ground | a hop each landing | the same (kept: nothing here conflicts with it) |

A buffered press never hops out of a crouched landing, and a press that a double jump or a jetpack's thrust took is not
kept. In the grace, jump jumps rather than pulling a parachute's cord. The state is four fields of `MoveState` (`jd` jump
down last tick, `jb` buffer ticks, `coy` grace ticks, `mh` held since a mantle). **Nothing new on the wire and no
protocol change:** the snapshot doesn't carry them; the client keeps its own as predicted after each input and puts
them back on the host's state at a snapshot before replaying (`LOCAL_MOVE_FIELDS`, `localMoveOf`, `withLocalMove`;
`prediction.ts localMoveAfter`), with a slide's spent crouch and "on a ladder". If the two ever disagree (the host
stepping a tick without an input from you), it is one ordinary correction, gone within the timers' few ticks.
Tests: `coreFeelMove.test.ts` (M6), client `coreFeelPrediction.test.ts` (no correction at 100-300 ms).

### Ladders (2026-12-11, core-feel review M5)

From the ground a ladder takes you only when you walk into it facing it: forward held and the look within 60° of
straight at it (`LADDER_FACING` 0.5, `sim/movement.ts`), not looking well down. Anything else at its foot is plain
walking, sliding and dodging included: walking along its wall across it, strafing or backing across it (before, that
lifted you 1.8 m and cost a quarter of a second). On the rungs nothing changed: forward climbs unless you look well down
or away, backing off climbs down, jump lets go; from the top you walk off and take the rungs down. Bots face the ladder
on it and at its ends (docs/BOTS.md, "Ladders"). Tests: `coreFeelMove.test.ts` (M5), `botLadders.test.ts`.

**Swimming at the surface (2027-01-02, the owner's word):** people, not bots (`MoveEnv.floats`, water only; swamp, acid and lava
are as they were). Within 1 m of the surface and nothing held, you come to lie still, chest 8 cm under. Crouch held dives at
2 m/s, the body stretched out until it stands on the bed, held whatever Options says (B held on a controller, no prone there; the pad's middle held on a phone, and the finger
steers as it slides off). Jump is one hop a press; still held it hops again only with something to stand on within 0.6 m
ahead and no more than 1.5 m over the water, or while the feet are still wet on a bank's side, never once ashore. Deeper than
1 m nothing changed: you sink, and a held jump rises tick for tick as it did. Bobbing with jump held was a fifth faster
than swimming (4.6 against 3.6 m/s, sprinting 6.4 against 5.4); that is gone, held or pressed again
and again: a hop keeps the swim's pace until you have footing (`MoveState.wh`), and opens no parachute. With land, a wall or a
hull within 2.5 m ahead it goes at a jump's pace, so climbing out is as quick as it was. Tests: `swimSurface.test.ts`, `padInput.test.ts`, `touchCancel.test.ts`.

**In deep water (2026-12-21):** a ladder can be climbed straight from the water, by the same rule as from the ground: go into
it, facing it. Floating by it, past it or away from it you swim as if it weren't there; on its rungs in the water, heading
away or down lets go. Tests: `movement.test.ts`, `ladderWaterPrediction.test.ts`, `botPoolLadder.test.ts`.
Jump on the bottom pushes off at 1 m/s (`SWIM_PUSH_OFF`; docs/SET_PIECES.md, Water). **On different versions** (measured
2026-12-22, 100 ms each way): an older page on a newer host settles within a second (one 25–30 cm correction at the
jump, a few of up to 52 cm at a ladder); a newer page on an older host is corrected on every snapshot while the key is
held (5–12 cm) and stays down as before the fix (seen on a real host and page, software-drawn at about 10 frames a
second: the view first floats up by as much as 2.7 m, then hangs up to 1.2 m over where the player really is,
shivering, and drops back within half a second of letting go: a false hope of being nearly out, while they drown as before). The
2.7 m came with that slow page: at 60 frames a second (the page's own prediction and smoothing on a fixed clock) the view is
never more than 50 cm over the player at the bottom and trembles by 1 cm a frame, and at a ladder it shakes 5 to 7 cm up and
down on every frame, as corrections on a ladder aren't eased; an older page on a newer host sees two jumps of up to 53 cm as
it takes the ladder (docs/core-feel/2026-12-22-pool-two-versions.md; two real pages over a network not run). An older host is a host's tab left open since before the update, or a
player's own Dedicated host (docs/HOSTING.md) until its owner updates it.

### Dodge-step and combat roll (owner, 2026-11-18, "a (ensure any of the more substantial moves use stamina too)"; built 2026-11-25)

The second step after slide and peek, on the same footing: `packages/shared/src/sim/moves.ts` (`DODGE`, `ROLL`), stepped
inside `stepMovement`, so the host and client prediction step them alike and they need no message of their own.

**One button, Dodge** (`BUTTON_DODGE`, sent once per press like Use): **V** on the keyboard (rebindable in Options →
Controls; V was the second trigger's alternative key, which now has none: middle mouse stays), **B while aiming** (LT held
or toggled) on a controller, the way the d-pad leans while aiming (B without the aim is the crouch as before), and a
**Dodge** button on touch. Pressed standing or walking it is a **dodge-step**; pressed crouched or sprinting it is a
**combat roll**.

| | Dodge-step | Combat roll |
|---|---|---|
| Starts from | on the ground, standing or walking (not prone, sliding, in the air, swimming, on a ladder or under a canopy) | the same, crouched or sprinting |
| Way | the move keys' way in the view's frame; none held: straight back | the same; none held: straight ahead |
| Burst | 1.5 × running pace (a sprint's 7.8 m/s) held 0.15 s, then the push keeps only what is over the legs' speed and fades as a push does: about 2 m in 0.4 s | 1.5 × running pace (a sprint's 7.8 m/s; 8.3 m/s with its steering) held 0.4 s: about 3.3 m, then the push keeps only what is over the legs' speed (a crouch walk, a walk or a sprint). Until 2026-12-11 (core-feel review M8): 1.15 × (6 m/s) for 0.55 s, so out of a sprint it lost ground (3.4 m where sprinting on covered 4.3 m); now 3.3 m where sprinting on covers 3.1 m. (The review's "0.4 s measured" against this table's 0.55 s was its 24-tick measuring window: the roll did last 0.55 s.) |
| Stamina | 0.15 of the bar (less than a slide's 0.2) | 0.3 |
| Cooldown (shared with the slide) | 0.4 s | 0.6 s |
| Body | standing; the legs keep 30 % of their steering | the crouch's height and hit shapes for its time (it goes under what a crouch does); 20 % steering; jump does nothing; ends crouched if crouch is still on, standing otherwise |
| Gun | stays up: fire and aim as normal (hip fire's moving spread applies) | down: no shot, no aim; it comes up after the roll in the weapon's sprint-exit time (`rollRaise`, on the raise timer, as out of a sprint) |
| Ends early | a wall in the way (the push stops dead); off the ground (a jump out of it, a ledge) only 0.35 of the push goes on (less where legs and push would pass 1.15 × a sprint), so a dodge-jump carries no further than a sprint jump | the same |

No invulnerability: the docs never asked for i-frames, and responsiveness over realism is served by the speed and the
lowered profile (a roll's crouch hit shapes), not by ignoring hits. With less stamina than the move costs, or winded, or in
the cooldown, the press does nothing. No stamina comes back while either lasts. Character stats' stamina stretches the
cost as it stretches a sprint.

**First person** stays comfortable: never a flip. The roll's eye drops to a crouch's height (the stance's own eased drop)
and the gun goes down as out of a sprint; the view banks at most 0.035 rad (a step) or 0.06 rad (a roll) toward a sideways
move, most at its middle, scaled by Options → Camera shake and none with the system's reduce-motion setting
(`session.ts leanView`). No flash, no fade, nothing for Reduce flashing to calm.

**Drawn** (third person and everyone else): a roll is the crouch pose turned a full turn about the body's middle toward
the way it goes, done by 85 % of the roll so a snapshot's lag never leaves it part way round (`characterAnimator.ts`,
`tumble`); a step leans the body into the step (0.16 rad) and lifts it 5 cm at its middle. Your own body under a
first-person camera isn't turned. The snapshot says `dg: [kind, ticks]`; docs/MULTIPLAYER_PROTOCOL.md section 28.

**Bots don't use them** (the simpler of the two choices; a bot's own dodging already strafes under fire). Help: the
Controls page's rows (keys, controller, touch) and a first-time tip once you are hurt and still standing.

Tests: `packages/shared/test/dodgeRoll.test.ts` (each move's distance, time and way, stamina and its refusals, the shared
cooldown both ways, a dodge-jump's length, no lean, the roll's crouch and how it ends, a wall, a replay from any tick; in a
match the roll's lowered gun and the step's raised one, the snapshot), `packages/client/test/dodgeRollPrediction.test.ts`
(no correction at 100-300 ms), `padInput.test.ts` and `inputWheel.test.ts` (B while aiming, V once a press), the e2e flow
`dodgeroll` (both moves in a real match and predicted on the page, the roll's gun, another body drawn rolling;
`DODGEROLL_PICS=<dir>` takes frames of each).

---

# 28. Suppression

Do **not** make conventional suppression a major default mechanic.

Being shot near should not randomly destroy player accuracy.

If suppression exists:

- Primarily audio/visual.
- Bullet snaps.
- Near-miss sounds.
- Small environmental reactions.

Actual aim disruption should be extremely limited or mode-specific.

Player skill should remain in the player's hands.

---

# 29. Camera & Weapon Feedback

Recoil feedback can include:

- Weapon model kick.
- Camera kick.
- Reticle movement.
- Sound impulse.
- Muzzle flash.
- Controller vibration.

Do not make camera shake so strong that the player cannot visually track their own target.

### Mantle and vault (owner's request, 2026-11-29; built 2026-11-29)

One more movement move in the shared movement (`sim/moves.ts` MANTLE and `mantleLedge`, stepped in `stepMovement`), so
the host, client prediction and bots step it alike and it needs no new message. Read against docs/GUNPLAY_DIRECTION.md:
no lockout, no animation you wait for: you keep your gun and your aim the whole way.

**Mantle.** Jump (held) moving forward into a wall whose top is within reach and has room to stand: from the ground up
to **2.1 m** above your feet (a plain jump clears 1.2 m), in the air up to **1.3 m** above them (jump held near the top
of a jump or falling: hands over your head, so a jump and a grab reach about 2.5 m). The lift is exactly what clears
the lip by 0.3 m (never less than a plain jump from the ground), and a push of 2.6 m/s carries you onto the top. While
you rise against the wall nothing goes into it (the character controller would read that as sliding up a too-steep
slope and stop the climb); the push goes on once your feet clear the lip.

**Vault.** Low cover (1.15 m or lower) with the ground falling away or open a body's width past it, at a run or a
sprint: the same lift over it with a push of 4.2 m/s, so you sail over and land running. Without the run it's a
mantle onto it, where it is deep enough to stand on.

**Not**: prone, mid-roll, with a jetpack firing, on a ladder, swimming or under a canopy; a ledge under a low ceiling
(no room to come up); anything lower than 0.55 m (a step or a plain jump does).

**Bots** (docs/BOTS.md, "Parkour"): `up` links now reach the mantle's height (2.1 m), each one played through the
same movement with a bot's inputs, so a bot climbs what a player climbs. The navmesh key (NAV_KEY_VERSION) went up so
kept navmeshes are built again with them.

### Split Recoil

Prefer separating:

**Mechanical recoil** — changes actual aim.

**Visual recoil** — weapon/camera animation used for impact.

This lets designers make a gun feel huge without making it mechanically unusable.

---

# 30. Audio

Weapon sound is a core gameplay system.

Every weapon needs layers for:

- Mechanical action.
- Muzzle blast.
- Tail/reverb.
- Distant report.
- Projectile crack where appropriate.
- Impact.
- Reload mechanics.
- Empty click.

Environment should influence weapon tails:

- Small interior.
- Large interior.
- Exterior.
- Tunnel.

The same revolver should sound materially different in a concrete bunker and open desert.

---

# 31. Muzzle & Projectile Readability

Muzzle flashes should be visible but short.

Tracers should help players understand trajectory without turning every automatic weapon into a laser beam.

Recommended configurable tracer intervals:

```text
None
Every shot
Every 2
Every 3
Every 5
Magazine final rounds
Custom
```

Enemy/friendly tracers may use subtle faction readability where appropriate.

---

# 32. Power Weapons

Rare map weapons should be allowed to violate normal balance expectations.

Examples:

- Minigun.
- Experimental beam cannon.
- Heavy launcher.
- Alien weapon.
- One-shot precision cannon.

Balance comes from:

- Spawn location.
- Limited ammunition.
- Respawn timer.
- Handling liability.
- Visibility/noise.

Not every weapon must be equally strong in a vacuum.

This is especially important to the arcade/MapMaker heritage.

---

# 33. Weapon Pickup Philosophy

Map weapons create movement and conflict.

Strong weapons, ammunition, armor, and powerups should create intentional hotspots.

MapMaker should visualize estimated pickup value and distribution so creators can identify accidental imbalance.

---

# 34. Weapon Archetype Matrix

The initial architecture should support at least:

```text
Semi-auto pistol
Heavy revolver
Machine pistol
SMG
Assault rifle
Burst rifle
Battle rifle
LMG
Pump shotgun
Semi-auto shotgun
Lever action
Marksman rifle
Bolt / precision rifle
Anti-material / heavy rifle
Grenade launcher
Rocket launcher
Beam weapon
Plasma weapon
Flamethrower / stream weapon
Bow / crossbow
Thrown weapon
Melee weapon
Novelty / experimental weapon
```

The vertical slice does not need all of them.

Recommended first six remain:

1. Pistol.
2. SMG.
3. Assault rifle.
4. Shotgun.
5. Precision rifle.
6. Rocket/explosive weapon.

Add the heavy revolver early because it is an excellent test of exaggerated weapon identity.

---

# 35. Weapon Data Model

Weapon tuning should be data-driven.

Conceptual schema:

```text
WeaponDefinition

identity
  id
  name
  family
  tags

handling
  equipTime
  adsTime
  sprintExitTime
  movementModifier

fire
  mode
  rpm
  burstCount
  burstDelay
  triggerBehavior

projectile
  projectileType
  velocity
  gravityScale
  drag
  penetration
  ricochet

accuracy
  baseSpread
  movementSpread
  airSpread
  sustainedGrowth
  maxSpread
  recoveryRate

recoil
  initialVertical
  initialHorizontal
  sustainedPattern
  horizontalVariance
  recoveryDelay
  recoveryRate

ammo
  magazineSize
  reserve
  ammoType

reload
  type
  tacticalDuration
  emptyDuration
  interruptStages

 damage
  baseDamage
  headMultiplier
  limbMultiplier
  falloffCurve

feedback
  cameraKick
  visualKick
  muzzleProfile
  audioProfile
  controllerImpulse
```

Do not bury fundamental behavior in weapon-specific code.

As built, `handling.equipTime` is `raiseTicks`, `adsTime` is `accuracy.adsTicks`, and `sprintExitTime` /
`movementModifier` are `handling.sprintExit` / `handling.move` (§27's note).

---

# 36. Fire Modes

Architecture must support:

- Semi-auto.
- Full-auto.
- Burst.
- Charge.
- Hold/release.
- Spin-up.
- Pump/cycle.
- Alternate fire.
- Dual-function trigger.

Alternate fire should be allowed to radically alter behavior.

Example:

> Rifle primary = automatic bullets.  
> Alternate = underbarrel grenade.

Or:

> Energy weapon primary = rapid plasma.  
> Alternate = charged slow projectile.

**Implementation note (2026-11-16): switchable modes.** A weapon lists its modes in `fireModes` (content/weapons; shared
`sim/fireModes.ts` `firingOf`): the first is the weapon's own trigger, a later one overrides the fire interval, the
burst (count, ticks between rounds) and the kick. The player switches with a key (U; B is the quick-message key) and
the mode wanted travels in every input (`PlayerInput.fireMode`), so the host applies it and client prediction replays
it like the rest of the input; bots choose by range (`bots/fireModePick.ts`). Every trigger reads through the same
code, so weapons without a list keep theirs exactly. First user: the Battle Rifle's Single and 3-round Burst
(docs/ARSENAL.md, "The Battle Rifle: fire modes").

**Implementation note (owner, 2026-12-11): a press kept while the gun cycles (no dropped clicks).** A semi-automatic
or burst trigger fired on a held trigger only: a click that came and went inside the gun's cooldown was forgotten, so
mashing a Pistol faster than it cycles fired fewer rounds than clicking in time (modelled at 60 ticks a second, 8
clicks a second of 50 ms each: 41 rounds in 10 s of the gun's 60; now all 60). Now a fresh press of such a trigger
while the gun cycles (its cooldown, or a burst still running) is kept for `TRIGGER_BUFFER_TICKS` = 8 inputs (133 ms)
and fires the moment the gun is ready, held or not: `triggerBuffer` in shared `sim/gunplay.ts`, one step run by the
match (`Combatant.fireBuffer`) and by your prediction (`LocalPlayer.fireBuffer`) on the same inputs, so both fire on
the same one. One press is one round: the kept press is spent with the round, and a held semi-automatic still fires
once. A press earlier than 133 ms before ready is still dropped (a stray click doesn't fire half a second later), a
gun that isn't up (a switch, a sprint's exit, where the page's own trigger latch already keeps the pull) forgets it,
and it doesn't interrupt a reload. People only, on foot, one gun in hand: automatics, spin-up and charge triggers,
seat guns, pairs and bots are as before. No protocol change (the trigger's state was never on the wire). Still
open: a click shorter than a frame that falls between two input samples never reaches the sim (the page reads the
trigger as held or not once a tick); that needs the page's click queue. Tests:
`packages/client/test/triggerBuffer.test.ts`.

---

# 37. Damage Falloff

Avoid identical linear falloff across weapons.

Different profiles:

### SMG
Strong close → rapid falloff.

### Rifle
Stable medium → gradual falloff.

### Revolver
Strong close/medium → moderate falloff.

### Precision Rifle
Minimal falloff within intended map ranges.

### Shotgun
Effective damage loss emerges through both pellet dispersion and per-pellet range tuning.

Players should be able to learn effective ranges visually and experientially.

### Implementation: damage by impact speed and clearer ranges (owner, 2026-11-16)

**Damage by impact speed** (`gunplay.ts` `impactFalloff`, `Match.bulletFalloff`). Bullets fly with drag by family
(share of speed lost a second: pistol 1.5, machine pistol 1.8, SMG 1.5, revolver 0.6, rifle 0.6, LMG 0.6, Battle
Rifle 0.5, marksman 0.45, precision 0.3). Under **Standard and Advanced** ballistics a round's damage (and so its
shove) follows its speed when it strikes over its muzzle speed, on each gun's own curve: the speed its round has at
Standard at the falloff's start is full damage, the speed at its end is the floor, in between the falloff's own shape.
Under the sim's drag, speed falls linearly with distance (v/v0 = 1 − drag (x − 8) / (v0 q), q = 1 − drag/120), so at
Standard **every gun keeps its tuned kill distances exactly**. **Advanced** (0.8× velocity, 1.5× drag) loses speed
and so damage about 1.9 times as fast; **Arcade** keeps the distance falloff. Penetration, water and ricochets take
their own damage share (`scale`) and lower the speed reference with it, so nothing counts twice. Drawn rounds (yours
and others') fly with the same drag.

**Water and pellets (2027-01-02):** every shotgun carries a `waterEnergy` in content, the same units as a round's `energy`:
400 a metre, spent at 60 (`waterTakes`, asked by the match and the shooter's page alike). Pellets 340 (0.70 m), the Net
Scattergun's slugs 450 (0.98 m); both triggers. Water takes nothing from beams, lightning, cold and the railgun, nor (the owner's
word, 2 January 2027) from the mounted machine gun, sentries and the Gilded Pistol.

| Gun | Muzzle (m/s) | Drag | Full damage at or above | Floor at or below | Floor | Advanced: full → floor | Speed at its reach |
|---|---|---|---|---|---|---|---|
| Pistol | 375 | 1.5 | 96 % (18 m) | 85 % (45 m) | 40 % | 13–28 m | 59 % at 110 m |
| Machine Pistol | 360 | 1.8 | 100 % (8 m) | 91 % (25 m) | 35 % | 8–17 m | 74 % at 60 m |
| SMG | 400 | 1.5 | 97 % (15 m) | 90 % (35 m) | 35 % | 12–22 m | 65 % at 100 m |
| Hand Cannon | 300 | 0.6 | 98 % (20 m) | 91 % (55 m) | 40 % | 14–33 m | 79 % at 110 m |
| Heavy Revolver | 300 | 0.6 | 97 % (25 m) | 89 % (65 m) | 40 % | 17–38 m | 79 % at 110 m |
| Assault / Burst Rifle | 820 | 0.6 | 99 % (25 m) | 95 % (70 m) | 60 % | 17–41 m | 64 % at 500 m |
| Battle Rifle | 880 | 0.5 | 98 % (40 m) | 95 % (100 m) | 75 % | 25–57 m | 66 % at 600 m |
| Spin Gun (LMG) | 760 | 0.6 | 98 % (30 m) | 94 % (80 m) | 70 % | 20–46 m | 77 % at 300 m |
| Marksman Rifle | 900 | 0.45 | 97 % (60 m) | 93 % (150 m) | 85 % | 36–84 m | 89 % at 220 m |
| Precision Rifle | 950 | 0.3 | 96 % (150 m) | 91 % (300 m) | 90 % | 84–164 m | 69 % at 1000 m |

Shotguns (hitscan pellets), the Pulse Pistol and other hitscan guns keep the distance falloff under every rule.

**Clearer ranges.** Close-range guns reach less far and fade to a low floor; rifles, the LMG, the Battle Rifle and
the snipers stay long. Each gun's best range is in its weapon file (`notes.range`) and `impactSpeed.test.ts` checks it
against the data and the sim (the stated body shots at the best range, at Standard).

| Gun | Best range (full damage) | Body shots there | Floor (by) | Reach (before) |
|---|---|---|---|---|
| Pistol | 18 m | 5 | 40 % (45 m), was 65 % | 110 m (250) |
| SMG | 15 m | 7 | 35 % (35 m), was 55 % | 100 m (200) |
| Machine Pistol | 8 m | 15 | 35 % (25 m), was 50 % | 60 m (60: already short) |
| Pulse Pistol | 15 m | 5 | 30 % (45 m), was 45 % | 90 m (110) |
| Laser Blaster (since 2026-12-12: the Pulse Pistol's falloff) | 15 m | 5 | 30 % (45 m), was full damage at every range | 80 m (80) |
| Hand Cannon | 20 m | 2 | 40 % (55 m), was 70 % from 60 m | 110 m (140) |
| Heavy Revolver | 25 m | 2 (to about 50 m; a head shot kills to about 45 m) | 40 % (65 m), was 70 % from 60 m | 110 m (300; owner, 2026-11-16: "short range yes") |
| Assault Rifle | 25 m | 6 | 60 % (70 m) | 500 m |
| Burst Rifle | 25 m | 6 | 60 % (70 m) | 160 m |
| Battle Rifle | 40 m | 4 | 75 % (100 m) | 600 m |
| Spin Gun (LMG) | 30 m | 12 | 70 % (80 m) | 300 m |
| Marksman Rifle | 60 m | 3 | 85 % (150 m) | 220 m |
| Precision Rifle | 150 m | 2 | 90 % (300 m) | 1000 m |
| Shotgun / Sawed-Off / Auto | 8 m | 1 / 1 / 2 blasts | 25 % (28 m) | 40 / 25 / 40 m |

Bots' weapon bands were re-measured (`pnpm gun-report --bands`): the Pistol and Pulse Pistol 45 → 37.5 m, the SMG
27.5 → 22.5 m; the long guns' bands did not move. The Hand Cannon's and the Heavy Revolver's hand-set stand-off is 3–30 m (was 35 and 40); the revolver's measured band stays 0–27.5 m (its two-shot kill holds to about 50 m).

---

# 38. Network Architecture Requirements

The dedicated server remains authoritative for:

- Fire validation.
- Projectile creation.
- Hit validation.
- Damage.
- Penetration outcomes.
- Destruction.
- Kills.

The client should predict presentation aggressively enough that firing never feels delayed by round-trip latency.

### Client immediately predicts

- Muzzle flash.
- Weapon recoil.
- Fire animation.
- Local projectile/tracer presentation.
- Audio.

Server reconciles authoritative results.

### Implementation note: one shot, one hole (2026-12-05)

The owner's report (2026-12-05, a picture: two holes 3 cm apart on a wall from one Heavy Revolver shot). The cause:
the shooter's page drew each round from its prediction, whose spread was a cosmetic roll of its own (square, from
`Math.random`), and kept that hole; the match rolled its own cone (`Match.spreadDir`, the match's stream) and its event
named the surfaces its round went through (`pn`), which the page drew as well, yours included. A revolver round (1800
energy) goes through most walls (0.2 m of concrete costs 1400), and fired before the last one's spray settled its cone
is about 0.02 rad, so the two holes landed centimetres apart; a first shot (0.0005 rad) put them on top of each other.

- **Agreement.** A person's round is rolled from the input that fired it: `shotRoll(seq, pellet, trigger)` and
  `shotSpreadDir` (`sim/gunplay.ts`), in `Match.fireNow`/`fireBullets` (`roundDir`; bots and NPCs keep the match's
  stream) and in the prediction (`LocalPlayer.hitscanShot`), the same disc-shaped cone; the prediction also adds the
  scoped rifle's hip-fire cone as the match does (`noScopeSpread`). Same eye, aim, recoil and cone give the same
  round to the bit (`packages/client/test/ownRounds.test.ts`: revolver, pistol, rifle, SMG and shotgun under 6 ticks
  of lag, every round's first surface within 1 cm of where the prediction drew it). The seed is the input's sequence
  number, so a modified client could pick its rolls by skipping numbers (as in other shooters that seed by command
  number); the cones are small and the direction is arcade (GUNPLAY_DIRECTION), so agreement wins.
- **Drawing.** The `shot` and `impact` events carry `q` (the input that fired) for a person's rounds. Your page keeps
  your drawn rounds by `q` and trigger (`game/ownRounds.ts`) and settles them with the match's word: a surface the
  match names within 0.3 m of where your round landed is that round's hole (kept; a level hole a little off slides
  onto the match's point), a surface no round of yours reached is drawn, and a round the match put elsewhere or into a
  body loses its hole (or lands with nothing if still in the air). When the two disagree on when the gun was ready
  (a raise, a reload, a correction) the match fires on another input: within 30 inputs it is the same shot (its
  round rolled differently, so replaced); a shot the match never fired (unanswered after 2 s, or skipped by a later
  one) loses its hole. One shot, one hole; a shotgun one a pellet. Hole
  refs: `ImpactVisuals.removeHole`/`moveHole`. E2E `ownholes`: inputs held back 120 ms, the revolver fanned at a wall,
  then a pistol and a shotgun.

### Implementation note: a launched shot is a shot (2026-12-23)

A gun whose main trigger launches a projectile (`kind: 'projectile'`: 26 hand guns, three on mounts) sent only the
projectile's `spawn`, so nobody but the shooter saw its flash, heard it or saw the body kick, and bots never heard it.

- **The event.** `Match.launchedShot` sends one `shot` a discharge, however many rounds it launched: `to` and `hit`
  empty (nothing was traced; the projectile tells its own end), `off` for the second gun of a pair, `q` (the input that
  fired) for a person. It is sent where `fireNow` launches, never in `launch()`, so a cluster's pieces, a turret's rounds
  or a thrown item send none. A second trigger's launch keeps its own event (`alt: 1`).
- **Counting.** A `shot` with an empty `to` has no rounds that could hit: anything that counts accuracy leaves it out
  (`tools/bots/feel.ts`).
- **What the page shows.** Everyone else: the report at the gun, the muzzle flash (for the guns that have one) and the
  body's shot clip. The shooter: nothing more, the prediction played it already (`ownRounds.ts` settles the empty shot by
  `q`). A gun on a mount isn't in the body's hands, so `view.holds` gives its launchers no flash in the hands.
- **The limits.** Reduce flashing: `nailseen`, `stormown` and `nailsplit` (docs/LOOK.md, "The flicker check"). Sound: a
  crowd of the fast ones keeps the nearest gun whole and drops the farthest (`packages/client/test/crowdSound.test.ts`).
- **A burst without a magazine.** The Stormvolt's prediction ended each burst after one bolt, because a gun without a
  magazine counted as empty; it goes on now until the heat is full, each bolt adding its own, as in the match
  (`packages/client/test/burstPrediction.test.ts`).

### Implementation note: the ready tick, the same on both sides (2026-12-06)

Fix batch 2026-12-05g found the prediction and the match a tick or more apart on when the gun is ready after a reload
or a switch (the SMG after a reload fired two inputs late in the match's eyes), so the match fired on another input or
not at all. The cause was reconciling: the host's reload (`rl`, `rd`) was only moved on by the count of inputs it
hadn't seen, so a reload that ended within them never chambered (an empty reload then started a fresh chamber), a
reload they started was dropped, and the rounds they spent came back to the magazine. Now each predicted input logs
what it did to the gun in hand, in the host's order (`LocalPlayer.gunLog`: a switch, a reload step, a reload started
or stopped, rounds spent, a magazine fed or filled), and reconciling replays those ops on the host's reload and
magazines (`replayGun`), the same functions the match runs (`beginReload`, `stepReload`). The raise timer was already
replayed. Pairs keep their own (`reconcilePair`). Test: `packages/client/test/readyTick.test.ts` (SMG, rifle, pistol,
shotgun, revolver at 0, 1, 3 and 6 ticks of lag, through a reload and a switch: the same inputs fire on both sides).

### Lag Compensation

Use bounded historical state / rewind for appropriate weapon classes so a player does not need to aim at where an opponent will be **because of network latency in addition to projectile travel**.

Important distinction:

> Players should lead because bullets travel through the world—not because the network feels bad.

Projectile simulation and lag compensation must be designed together.

---

# 39. Browser Performance

Do not create one heavyweight scene object per bullet if automatic weapons and 32-player battles make that expensive.

Projectile simulation should support:

- Pooled representations.
- Server-efficient ballistic integration.
- Client visual tracers separated from authoritative projectile state where appropriate.
- Interest management.
- Simplified simulation for distant/unobservable projectiles where safe.

NPC firing should use the same combat rules where practical but may use optimized simulation paths that preserve player-visible outcomes.

---

# 40. AI Weapon Handling

Bots must obey weapon characteristics.

Do not allow bots to bypass recoil, projectile travel, reloads, or weapon limitations.

Bot skill changes:

- Reaction time.
- Target prediction quality.
- Recoil compensation skill.
- Burst discipline.
- Leading accuracy.
- Drop compensation.
- Weapon-selection intelligence.

A weak bot with a sniper should genuinely struggle with moving long-range targets.

A strong bot should lead well—but not cheat by knowing future player positions.

---

# 41. NPC Combatants

Lower-cost scenario NPCs may simplify some decision-making, but their bullets must still appear consistent with player weapon rules.

NPC archetypes can intentionally have different accuracy behavior:

- Suppressive soldier.
- Marksman.
- Berserker.
- Close-range shotgunner.
- Heavy gunner.

This helps large battles remain readable.

---

# 42. Accessibility

Support:

- Adjustable controller aim assist.
- Toggle/hold ADS.
- Toggle/hold crouch.
- Recoil accessibility options only where they do not compromise competitive integrity.
- Crosshair customization.
- Hitmarker customization.
- Camera shake reduction.
- Muzzle flash reduction.
- Screen-flash reduction.
- Controller vibration strength.
- Color-independent armor/shield indicators.

As built (2026-11-17, Options → Accessibility and the pause menu; client `game/combatPrefs.ts`, `game/rumble.ts`):
**Aim** Hold / Toggle (a toggled aim lets go on a sprint (not with a scope or optic in hand: Shift holds the breath
there), a weapon change, death, a vehicle or leaving play, and stays through a reload; works with every
scope and the Battle Rifle's optic; touch's Aim button always toggles); **Camera shake** Off / Reduced (0.35) / Full
for the view's own movement, every source in `game/cameraShake.ts`: heavy-shot shake, the hit kick (§23), blasts and
crashes, the lean and zipline roll (mechanical recoil stays: it is
where the rounds go, §29; Reduce flashing keeps its calmer kick on top); **Controller vibration** on/off and strength
(10-100 %, 70 % by default) through the Gamepad API's `vibrationActuator` (else `hapticActuators`) for firing (a buzz a round for automatics, a
thump for heavy shots), hits taken and blasts and crashes near you; hidden where the browser can't rumble a
controller. Saved in this browser (`tiletrigger.combat`).

Competitive playlists may standardize mechanics while preserving presentation/accessibility settings.

---

# 43. MapMaker Combat Settings

Creators should be able to modify combat feel without rewriting weapons.

Recommended scenario controls:

```text
LETHALITY
Arcade / Standard / Tactical / Custom

BALLISTICS
Arcade / Standard / Advanced

FRIENDLY FIRE
Off / Reduced / Full

HEADSHOTS
Off / Standard / Enhanced

AMMO
Limited / Standard / Abundant / Infinite

RELOAD
Standard / Instant / Disabled

WEAPON PICKUPS
On / Off

STARTING LOADOUT
Custom

POWER WEAPONS
On / Off

ENVIRONMENT PENETRATION
Off / Standard / Enhanced

DESTRUCTIBLE ENVIRONMENT
Off / Standard / Enhanced

KILLCAM
Off / On / Final Kill Only

AIM ASSIST POLICY
Playlist / Controller Standard / Custom
```

Creators may also globally scale:

- Damage.
- Projectile velocity.
- Gravity.
- Recoil.
- Ammo capacity.
- Reload speed.

Use sensible clamps to avoid broken simulation values unless an explicit experimental mode is enabled.

---

# 44. Training Range

A weapon testing range should be available from the weapon browser/editor.

Include:

- Static targets at marked distances.
- Moving lateral targets.
- Armor targets.
- Penetration materials.
- Destructible objects.
- Recoil wall.
- Damage readout.
- Projectile velocity/drop visualization toggle.

This serves players **and developers**.

**Where it lives (owner, 2026-11-24; moved 2026-11-28):** Armory → **Test my loadout** (it was Profile → Favourite loadout → Test weapons), not the map list: a training map (`TRAINING_MAPS`, shared `map/retired.ts`) with no modes, offline, alone, your class and optic picks, no score or clock; Back returns to the Armory (docs/FEATURES.md, "Training maps"). Its boards, walls, racks and range troopers are as before; the armour targets, damage readout and drop view above are still to come (QUEUE, "Gunplay gaps").

Developers should be able to compare two weapon builds rapidly.

---

# 45. Weapon Tuning UI / Debug Tools

Internal tools should visualize:

- Recoil path.
- Spread cone.
- Bullet trajectory.
- Velocity over distance.
- Damage over distance.
- Penetration energy.
- TTK against common health values.
- Reload timeline.
- ADS/equip timing.

Provide side-by-side weapon comparison.

Example:

```text
HEAVY REVOLVER vs SMG

Damage       ██████████   ██
Fire Rate    ██           ██████████
Recoil       ██████████   ███
Capacity     ██           █████████
aVelocity    █████        ██████
Spread       ██           ███████
```

Extreme profiles should be visible immediately.

**Implementation note (2026-11-18): the weapon tuning page.** An internal tool, as above, so a team tool page rather
than an Options screen (players feel weapons in the Training Range, §44): `?mode=weapons` (client
`tools/weaponTuning.ts`, its numbers in `tools/weaponTuningData.ts` from the sim's own functions). Up to three weapons
side by side, with their fire modes: stat bars on one scale across the whole arsenal (damage, fire rate, recoil,
capacity, velocity, spread, move speed, sprint to fire, sights up, draw, reload), the recoil path over up to 30 rounds
with the recovery between them, spread cones at 25 m against a body (hip, sights, running, airborne, after a spray),
damage and time to kill over distance (a crosshair and values on hover), and drop with the holdover angles, all under a
chosen ballistics rule and health. Deep link: `?mode=weapons&w=core.smg,core.revolver&ballistics=advanced&hp=100`.
Not yet shown: penetration energy, the reload timeline, velocity over distance.

**The Weapon Manager (2026-11-22, owner: "manage the weapons we have in game… rename, suggest things, removal,
selecting sound").** The page's Manage tab (`&view=manage`, client `tools/weaponManager.ts`; the comparisons are shared
from `tools/weaponCompare.ts`) lists every weapon and edits its name, hidden state, category, description, sounds,
sets and stats (each in its range, the game's value beside it, the comparisons above drawn for the game's weapon and
the edit side by side) and takes notes. It writes nothing: **Send changes** makes a versioned JSON change set
(`tools/content/weapon-edits-format.mjs`) that `node tools/content/apply-weapon-edits.mjs <file>` checks and writes
into the weapon content data in the repo; a session lands it. Hidden weapons (`"hidden": true`) leave random pickups,
sets, class loadouts, Roulette and MapMaker's palette; placed on a map they still spawn. The flow for the owner, step
by step: docs/FEATURES.md, "Weapon Manager".

**Ballistics choice (owner, 2026-11-27).** The Manage tab also picks a gun's round (its family's, a family's §4
profile from families.json, or hitscan) and its impact look (`view.impact`: one of `ROUND_IMPACT_LOOKS`, the landing
looks of projectiles with no blast; absent, the surface's own). Only existing profiles and looks; a round from a gun
with a look lands through client `projectileLand`, so Reduce flashing calms it as it does that projectile's.

---

# 46. Feel Validation

A weapon is not complete because its numbers are balanced.

Every weapon must pass a feel review covering:

### Input
- Does firing happen immediately?
- Does ADS feel immediate?
- Can emergency actions interrupt correctly?

### Identity
- Can testers identify the weapon family blind from handling/audio?
- Does it have an obvious strength?
- Does it have an obvious liability?

### Mastery
- Is recoil learnable?
- Is recovery predictable?
- Is effective range understandable?
- Does burst discipline matter where intended?

### Feedback
- Can the player tell hits from misses?
- Armor from flesh?
- Headshot from body shot?
- Kill from ordinary hit?

### Ballistics
- Does long-range shooting reward lead/drop knowledge?
- Does close-range shooting still feel crisp?

### Animation
- Does animation ever make input feel ignored?

If yes, fix it.

---

# 47. Recommended Default Combat Character

The official default should sit between twitch arena shooter and tactical shooter.

It should **not** become:

- Pure hitscan laser combat.
- Mil-sim realism.
- Extremely spongey hero-shooter combat.
- One-frame tactical death everywhere.

Target:

> **Arcade readability + physical ballistics + exaggerated weapon identity.**

Players can move quickly and fight aggressively, but precision, recoil control, projectile leading, drop compensation, weapon selection, and map knowledge create a substantial skill ceiling.

---

# 48. Additional Systems Worth Supporting

## Chambered Round

Weapons can optionally track a chambered round separately from magazine capacity.

Keep hidden from casual UI unless useful.

## Heat

Supports weapons that overheat rather than conventionally reload.

## Weapon Condition

Architecture may support condition, but **do not use random jams in standard multiplayer**.

Randomly denying a trigger pull is incompatible with the responsiveness goal.

## Charge State

For bows/energy weapons.

## Akimbo / Dual Wield

**Status: steps 1 to 4 built: the data and the rule, play (the match, prediction, the HUD's two counts, the
snapshot's fields), the pair in first person with its sounds, and the pair in third person for everyone else. On in
normal play since step 4:** `AKIMBO_READY` is true, so a person who picks up a second of an eligible gun they hold
makes a pair in any match whose rule allows it (on by default), and Match Setup, a dedicated server's rules and
docs/HOSTING.md offer the switch. Tuning (step 5) waits for the owner to play it.

Owner's decision (2026-11-19): one-handed guns (pistols, machine pistols, small SMGs) and sawn-off or short
shotguns can be paired; melee pairs later; never rifles. A host can turn it off; it is on by default.

Owner's answers on step 3's two questions (2026-11-20): **the same-tick double kick stays as it is** ("1a, let me test
first": both triggers on one tick take both rounds' kick on the one aim, the Sawed-Off pair about 9.6° against 3.4°
for one gun; the owner plays it before anything changes), and **the pair's first-person pose stays** 2 cm wider and
2 cm higher than the one gun ("2a", `PAIR_POSE`).

### The design in brief

- **Making a pair.** Pick up a second of the same gun while you carry one and you hold one in each hand. Only the
  same weapon pairs with itself, and only a weapon marked eligible.
- **Ammunition.** The two guns share the reserve; each has its own magazine.
- **Triggers.** Left mouse fires the gun you already held, as now; right mouse is the second gun's trigger. There
  is no aiming down sights while paired. The fire-mode key puts the second gun away: back to one gun, with its
  sights.
- **Reload.** R reloads the emptier gun first, then the other; the gun that isn't being reloaded still fires.
  (Responsiveness over realism: a reload never takes both triggers away.)
- **The trade.** A pair is volume for precision, never a better gun: a wider cone (a wider pellet pattern for a
  shotgun), more kick, slower reloads and a slower raise, as data per family (below). Weapons keep their identity:
  the numbers multiply what the one gun has.
- **The rule.** `MatchRules.akimbo`, default on ("Akimbo" in Match Setup, the player-facing name since 2026-12-01, with the weapon rules: "Pick up a
  second of the same small gun to hold one in each hand."; `akimbo` in a dedicated server's RULES, taking effect at
  the next match). Off: a second gun of the same kind is ammunition, as today.

### The trade as data

`content/weapons/families.json`: the top-level `akimbo` block is where every pair starts (everything × 1, the raise
× 1.25), and a family's `akimbo` block is its trade. `cone`, `pattern`, `kick`, `reload` and `raise` multiply the one
gun's aim cone, pellet pattern, recoil, reload time and raise time (each 1 to 3: never better than one gun); `move`
is added to `handling.move` (−0.1 to 0, and the result stays at 0.85 or more: no severe movement penalties).

| Family | Cone × | Pattern × | Kick × | Reload × | Raise × | Move |
|---|---|---|---|---|---|---|
| pistol | 1.5 | 1 | 1.2 | 1.35 | 1.25 | 0 |
| machine_pistol | 1.6 | 1 | 1.25 | 1.35 | 1.25 | 0 |
| smg | 1.7 | 1 | 1.3 | 1.4 | 1.25 | −0.03 |
| shotgun (for the sawed-off) | 1 | 1.15 | 1.4 | 1.5 | 1.25 | 0 |

A weapon is eligible only by its own flag, `"akimbo": true` in `content/weapons/<name>.json` (or an object that
overrides numbers; `"as": "<family>"` names the family to take them from for a weapon that has none). Today:
`core.pistol`, `core.machine_pistol`, `core.sawed_off` and `core.pulse_pistol` (as a pistol). Not the revolver, the
hand cannon, the full-stock SMG, the gilded pistol, the flare gun, the goo gun, the freeze ray, the nailgun, the
LMG, the shotgun or the auto shotgun; adding one is that one line (docs/CONTENT_PIPELINE.md, "Making a weapon
eligible for dual wielding"). The generator refuses the flag on a weapon with an alt-fire, a zoom scope or fire
modes (the pair needs right mouse and the fire-mode key, and can't aim), and on melee until melee pairs exist.

In code: `akimboOf(def)` beside `gunplayOf` (`packages/shared/src/sim/gunplay.ts`) returns the resolved numbers
(base, then family, then the weapon's own) or null for a weapon that can't be paired.

### The steps

1. **Data and the rule (landed).** The trade and the eligible weapons as data, `akimboOf`, `MatchRules.akimbo` from
   Match Setup and a dedicated server's rules to the match and the client. Hidden behind `AKIMBO_READY` (false, in
   `packages/shared/src/sim/rules.ts`): no switch in Match Setup, no `akimbo` rule on a server, nothing in a rules
   summary.
2. **Play (landed, off by default).** The sim and prediction: making a pair on pickup, the second trigger, two
   magazines over one reserve, the staggered reload, the trade applied, the fire-mode key back to one gun, drops and
   bots; the wire for it; the HUD's two magazine counts. "As built" below.
3. **The pair in first person (landed, off by default).** The second gun in your left hand with its arm, each
   gun's own kick, flash, case, muzzle and reload dip, the raise and the putting away, the sounds, Reduce flashing.
   "As built: the pair in first person" below.
4. **Third person, then on (landed).** Everyone else (and you in third person) sees the second gun: the public `dw`
   on a character, its left hand's gun, flash and tracers. Then `AKIMBO_READY` true, which makes pairs in normal
   matches and shows the switch and the server rule (and their row in docs/HOSTING.md). "As built: the pair in third
   person" below.
5. **Tuning and more pairs.** The numbers above played and adjusted; small SMGs and whatever else the owner adds;
   melee pairs.

### As built: play (step 2, 2026-11-19)

In the match (`packages/shared/src/sim/match.ts`), mirrored by client prediction (`game/prediction.ts`); the numbers
come from `akimboOf` through five small helpers in `gunplay.ts` (`akimboCone`, `akimboKick`, `akimboLoader`,
`akimboRaise`, `akimboMove`).

- **On or off.** A match makes pairs only when dual wielding is in play (`akimboReady()` in `rules.ts`: the
  constant `AKIMBO_READY`, true since step 4; tests turn it on with `setAkimboReady`; a match can be told either way with
  `MatchOptions.akimbo`) and its rule allows (`MatchRules.akimbo`). Off, nothing below exists: a second gun is
  ammunition, the second trigger and the fire-mode key do what they did, and no new field is sent.
- **`?akimbo=1`** turns it on for this browser's own matches (Play offline, MapMaker Test, the host's page of Host
  game), where test mode is honoured: a dev server, a test-hooks build, or a page served from this machine
  (`testMode.ts` `allowedHere`). Since step 4 it is on in every match whose rule allows it, so the switch is no longer
  needed to try it.
- **Making a pair.** A person (never a bot) who walks over a pickup of an eligible gun they hold, or takes a drop of
  one, holds a pair. A pickup's second gun has a full magazine and the pickup still gives its ammunition (a pair is
  made even with a full reserve); a drop's second gun has the drop's magazine, its reserve tops yours up and the
  drop is gone. A third gun is ammunition. A loadout never grants a pair. **The Pistol's pickup** (`core.weapon_pistol`, owner, 2026-11-20) lies only where
  a map maker places one in MapMaker (Weapons group): random pickups, the host's mix-up and weapon sets never roll it
  (`rolls: false` in content/pickups.json), so no seeded match rolls differently (placed, it is mixed up like any weapon pickup unless kept
  fixed). Walking over it with the Pistol
  everyone starts with makes the Pistol pair; while dual wielding is off it is the Pistol's ammunition, as any
  same-gun pickup. The Pistol still never drops from a body that started with it.
- **State.** `WeaponState.off` is the second gun: its magazine (and `unchambered`, and `away` when put away) over
  the weapon's one reserve. The second gun has its own cooldown, semi-automatic latch and reload on the player
  (`fireCooldown2`, `semiLatch2`, `reload2`, `reloadTicks2`). **One `GunState` for both**: every round of either gun
  kicks the one aim and grows the one spray, so firing both doubles the climb and the bloom by itself.
- **Triggers.** `BUTTON_FIRE` is the gun you held, `BUTTON_ALT` the second gun, by the same rules (an empty pull
  starts that gun's reload; firing interrupts that gun's reload when a round is ready). Both can fire on one tick.
  The second trigger ends a sprint as the first does (the sprint-exit time on the raise timer). On a zipline one
  hand holds the trolley: the first gun only. The second gun comes out in the pair's raise (the weapon's × `raise`)
  when the pair is made or brought back, without holding up the first gun; switching to a pair takes that raise.
- **No aiming.** With the pair in hand the match drops the aim button: no sights, no aimed walk, no `zm`.
- **One gun again.** The fire-mode key sends `PlayerInput.fireMode` 1 (one gun; the second is put away with its
  magazine) or 0 (the pair); it beats a reload, like a swap. With one gun everything is today's weapon, sights
  included.
- **Reloads.** R asks for both; one hand reloads at a time (`pairReloadTurn`): the one under way goes on, the other
  waits at its start, and of two waiting the emptier gun goes first (the gun you held on a tie). Each is the gun's
  ordinary reload at the pair's pace (`akimboLoader`: every time × `reload`, the stages at the same shares; the
  Sawed-Off shell by shell). A gun that waits or isn't reloading fires, which gives up its turn. Auto-reload is per
  gun. A swap, a sprint, a use or a quick melee stops both.
- **The trade.** Aim cone × `cone` and pellet pattern × `pattern` for every round of a pair; every kick × `kick`
  (the settling is the gun's own); reloads × `reload`; the raise × `raise`; `move` added to the running speed.
- **Switch, drop, death.** Switching away keeps the pair. A death drop is one gun with the first gun's magazine and
  the reserve; a new life has no pair. There is no manual drop in the game.
- **Controls.** While a pair is in hand the client sends the aim button (right mouse, X, a controller's LT, touch's
  Aim) as `BUTTON_ALT`, always held (Aim: Toggle does not latch a trigger), a click of it between two ticks still
  goes out, and touch's Fire pulls both. The trigger latch keeps a pull of either trigger made while the pair comes
  up. The fire-mode key (U) shows "Pair" or "One gun".
- **HUD.** Two magazine counts, "L | R" (the second gun left, the gun you held right), over the one reserve; a gun
  that is reloading shows ↻ in its place; each count turns red when low by itself.
- **Prediction.** The second gun's shots, cooldown, latch and reloads are predicted with the first's. A pair's
  rounds fired in inputs the host has not acknowledged come off the host's magazines on each snapshot, so neither
  count runs back up under latency.
- **The wire.** docs/MULTIPLAYER_PROTOCOL.md section 24: public `dw`, private `ow`, `rl2`, `rd2`, `shot.off`.

**Time to kill, one gun against a pair** (`packages/shared/test/akimbo.test.ts` prints it: a standing target, aimed
at the chest, both triggers pulled whenever their gun is ready, recoil fully pulled back; seconds, 12 runs; in
brackets the share that killed inside 6 s):

| Gun | 5 m one | 5 m pair | 15 m one | 15 m pair | 30 m one | 30 m pair |
|---|---|---|---|---|---|---|
| Pistol | 0.73 | 0.37 | 0.75 | 0.35 | 0.97 | 0.34 |
| Pulse Pistol | 0.67 | 0.33 | 0.67 | 0.29 | 1.00 | 0.49 |
| Machine Pistol | 0.71 | 0.38 | 4.41 (75 %) | none | none | none |
| Sawed-Off | 0.00 | 0.00 | 4.19 (92 %) | 5.73 (67 %) | none | none |

Read with care: both triggers on the same tick put the second round one kick above the first, which at 15 and 30 m
lifts it from the chest to the head, so the semi-automatic pairs look better at range than they are in a hand that
has to aim; the Machine Pistol pair's wider cone and doubled spray take away what little range it had (and with no
recoil control it is slower than one gun even at 5 m: 0.97 against 0.69 s). Up close a pair of pistols is two guns'
worth. Tuning is step 5.

### As built: the pair in first person (step 3, 2026-11-20)

The client only (`game/view.ts`, the numbers and small decisions in `game/pairView.ts`, tested in
`packages/client/test/pairView.test.ts`); nothing in the match, prediction or the wire changed. With no pair in hand
the view does exactly what it did (the second gun's nodes are not even made until the first pair).

- **A mirror, not a second rig.** The second gun hangs under a node on the camera whose X is flipped (`pairRoot`):
  a second copy of the gun's model (the sharper held copy when the first has one), drawn mirrored, so it is the
  first gun's place, kick and reload seen in a mirror. Its arm is your look's first-person arms a second time under
  the same mirror: the character's right arm becomes a left one and holds the gun by the ordinary grip code
  (`CharacterAnimator.gripExternal`, now with `solo`: the shooting hand alone, the support point dropped). No
  per-gun hand numbers. The first gun's own left hand lets go while the second gun is up. **Markings on the left
  gun read mirrored** (so does an ejection port: it faces left, which is where its cases go).
- **Where they sit.** `PAIR_POSE`: each gun a little wider and higher than the one gun's hip place
  (`view.viewOffset`), the left the mirror of the right, so the crosshair and the middle of the screen stay clear and
  the hands on the grips stay above the HUD's corner panels.
- **Each gun by itself.** Its own kick (`kickAmount2`), its own muzzle flash (a second `MuzzleFlashRig`), its own
  spent case (thrown outward: left from the left gun), its own muzzle for tracers and beams
  (`view.localMuzzle(off)`: the session passes `shot.off`; a Pulse Pistol pair's steady beams under Reduce flashing
  are one per gun). The camera's recoil is the one aim's, as in the match.
- **Reloads.** One hand: the gun whose turn it is (`local.pairReloading()`) dips out of view, tipped and rolled
  outward, and comes back (`pairReloadDip`, in and out over ten ticks: the reload itself is the match's). The
  other gun stays up and fires. No magazine hand.
- **Raise and lower.** The second gun comes up from below over the pair's raise (the weapon's raise × the trade's
  `raise`, `stepPairUp`) once its model is in, while the first slides out to the pair's place; a switch to a pair
  brings both up with the weapon's own raise. The fire-mode key (one gun) puts it away in 0.18 s and both hands
  come back onto the first gun; switching to another weapon, a throwable in hand, a seat, death: gone with the gun.
- **Walk, sprint, strikes.** The walk's sideways sway moves both guns the same way on screen (the body's), the
  lift comes half a step apart (the hands in turn); a punch or a kick dips both, each to its own side. There is no
  separate sprint or landing pose for one gun today, so none for a pair.
- **Sound.** No new files: the gun's fire sound and the reload cues, panned by a stereo panner
  (`PlayOptions.pan`, `gunPan`): the second gun 0.35 left, the first 0.35 right while a pair is in hand; one gun
  stays in the middle.
- **Reduce flashing** (docs/LOOK.md): with the setting on a pair shares one flash (`PairFlashGate`): a round's
  flash is drawn only when no flash of either gun was drawn within the gun's own firing interval, so two guns are
  never brighter than one (never two flashes at once, each at `SAFE_MUZZLE`) and never flicker faster than one
  gun's rounds come; both triggers on one tick take turns. The round whose flash is left out still kicks, sounds
  and throws its case. Off, every round of both guns flashes. Its moment in the flicker check: `pair` (e2e
  `flashing`).
- **Full body first person.** Your own character still holds the first gun (its left arm hangs at its side, as with
  a one-handed weapon); the left gun's arm is the mirrored one from the arms-only view.
- **Third person and everyone else:** step 4, below.

### As built: the pair in third person (step 4, 2026-11-20)

The client only (`game/characterAnimator.ts` `holdPair`, `pairPose`, `placePair`; `game/view.ts` `setAvatarPair`,
`remoteFlash`; the numbers in `game/pairView.ts`, tested in `pairView.test.ts`); the wire is step 2's (`dw`,
`shot.off`).

- **Who.** A character whose snapshot says `dw` (another player, or a bot a test pairs), and your own character in
  third person while a pair is in hand (from prediction), holding the first gun already; a capsule stand-in or a
  creature draws one gun. An older host sends no `dw`: one gun, as before.
- **Two real guns, not a mirror.** The second gun is a second copy of the same model in the left hand (in a crowd a
  GPU instance like the first), not mirrored as first person's is: a pair of guns in someone's hands reads as two of
  the same gun, so both throw their cases to the right.
- **The hold.** Each gun in one hand out in front at the aim, at a little under arm's length (`PAIR_HOLD_3P`, shares
  of the arm's reach from each shoulder: 0.86 ahead, 0.2 down, 0.06 in), level with the aim and turned with it
  (pitch and the third-person aim's turn). Both arms are solved onto their grips and the hands closed on them by
  first person's one-gun-a-hand hold (`gripOne`: the hand turned onto the grip, a pistol's knuckles down its raked
  grip, the fingers round it, the thumb along the frame), the left hand worked out in a mirror. Same for every
  family: the Machine Pistol and the Sawed-Off are held by their pistol grip and wrist, stocks free in front.
- **Up, down, reload.** The second gun comes up over 0.3 s once its model is in (others' raise is theirs: the snapshot
  says only that the pair is out) and goes down as fast as first person's when the pair ends, then is gone; a switch
  takes it at once with the first. Your own reload in third person dips the gun whose turn it is (drawn back, lower,
  tipped up and rolled out: `pairHold3p`); others' reloads aren't sent, so theirs aren't drawn (as for one gun).
- **While an action has the hands** (a punch, a throw, a flinch) each gun rides in its hand, as one gun does.
- **Far off.** The same hold at every distance (the near and the low-detail meshes share the skeleton); the coarse
  animation detail's cached arms are not used for a pair (a pair's grip is worked out each evaluation), and both guns
  are drawn between evaluations with the skin (`blendGun`).
- **Flashes, tracers, cases.** Each gun has its own muzzle (`muzzleOf(slot, off)`): a round's tracer, a beam and its
  flash leave the gun that fired it (`shot.off`); a Pulse Pistol pair's steady beams under Reduce flashing are one
  per gun. Your own cases in third person leave the drawn gun that fired (before, they left the hidden first-person
  gun, near the camera). Others' guns throw no cases, as with one gun.
- **Reduce flashing** (docs/LOOK.md): one shared flash per character (`PairFlashGate`), as your own first-person
  pair: never two at once, never more often than one gun's rounds. Others' rounds come a snapshot at a time, so
  both guns' rounds in one message are `together` (`bothGunsFired`) and the flash takes turns between the hands.
  Your own pair asks the gate once a round for first and third person alike. Its moment: `pairtp` (e2e `flashing`).
- **Over the network.** e2e `hostgame` gives the host a pair of machine pistols 3 m in front of the friend (who
  plays over the host's compressed stream) and holds both triggers: the friend sees the second gun up, a flash at
  each gun's own muzzle, the two muzzles apart with the first gun on the host's right, and the second gun gone when
  it is put away.
- **Not done.** Others' reload, raise timing and putting away are not on the wire (step 2 sent only `dw`): their
  reload is not drawn (as for one gun: no one's reload is sent); no third-person sprint pose for a pair (none for one
  gun either).

## Shields that block

Owner's lead, 2026-11-30: "we should allow the player to actually block things (for most part)". Built on
`wip/shields-block` (2026-12-02). A shield is a piece of the body that stops rounds, not a facing check.

- **The shape.** A shield worn on the off arm (a shield in hand by itself, or one carried beside a one-handed blade:
  sim/offhand.ts `shieldGuard`) is an extra hit shape on the body (sim/hitbox.ts, zone 4 `SHIELD_ZONE`): an oval the
  shield's measured size (`guard.size`, width and height in metres from its model), placed on the left forearm from
  the head's centre (sim/shieldShape.ts `SHIELD_PLACE`: carried out to the left and in front of the left half of the body, its face
  turned 0.35 rad outward; raised in front of the chest and face, square on). It moves with the body as the other
  shapes do: stance, lean, scale and the lag-compensation history (a raised shield is rewound like the rest).
- **What it stops.** A ray that meets the shield's face first takes the shield's zone: hitscan rounds, ballistic
  bullets, every pellet of a shotgun, a projectile's impact (not its blast) and melee (a swing's trace that meets the
  shield within 0.6 m past its reach). The hit's damage and its stagger are cut by the shield's `guard.block`.
  The face counts only within `guard.arc` (120°: up to 60° off square), so a round from the side meets the rim and
  carries on into the body, and one from behind never meets it.
- **What it doesn't.** Splash from the side or behind (grenades, rockets' blasts, mines, fire and gas) is never blocked (a blast in front of the face is, since "Shields wear down and break"); neither is anything
  from the side or behind; neither is a gun beside a shield (only `withShield` blades wear it: a pistol and a riot
  shield stay one or the other).
- **Raising it.** The second trigger (right mouse, LT, touch's Aim; `BUTTON_ALT`) raises a worn shield in front
  while the hand's weapon has no second trigger of its own (`raisableShield`: the shield in hand, the Gladius, Knife
  and Scimitar; the Spear keeps its throw, so its shield stays at the side). Raised: speed ×0.8
  (`SHIELD_RAISE_MOVE`), no sprint, the shape covers the chest and face; you can still swing and bash. Others see it
  by the snapshot's `sb` (docs/MULTIPLAYER_PROTOCOL.md section 32). Pressing it drops spawn protection like any
  alt press.
- **Numbers** (content/weapons, `guard`; fun first, GUNPLAY_DIRECTION: the shield is a real answer up close, never
  invulnerability):

| Shield | Blocks | Arc | Shape (w × h, m) | Notes |
|---|---|---|---|---|
| Riot Shield | 90 % | 120° | 0.62 × 1.15 (was 0.56 × 0.95) | the most; slowest (move 0.88) |
| Space Shield | 80 % | 120° | 0.74 × 0.45 | |
| Gladiator Shield | 75 % | 120° | 0.73 × 0.73 (was 0.62 × 0.62) | |
| Zulu Shield | 65 % | 120° | 0.55 × 1.45 (was 0.43 × 1.23, first 0.37 × 1.05) | hide; the least; a real isihlangu (owner, 2026-12-04) |

- **Bots** raise a worn shield when a foe is within 25 m (`SHIELD_RAISE_REACH`, bots/brain.ts) and keep swinging.
- **Feedback.** A round on a shield sounds and sparks as metal (wood for the Zulu's hide) where it lands, no blood
  (`shieldWear.ts shieldStrikeSound`; until 2026-12-27 it sparked so but sounded as flesh); the shooter's hit marker is
  the shield marker and their sound its ping (section 21); a melee blow on a shield likewise (`bl` on the melee event).
  Calm under Reduce flashing as every impact is.
- **Tests:** packages/shared/test/shieldBlock.test.ts (front blocked, side and behind not, splash not, riot above
  wooden, pellets, melee, the raised shape and speed, bots raise it). Pictures: docs/pictures/shields-fp.png,
  shields-bash.png, shields-fp-blades.png, shields-tp.png.
- **Owner decisions taken with the recommended option** (2026-12-02): the shield wins whenever its face is met (no
  chance roll); blocked hits also stagger less; the Spear keeps its throw rather than a raise; raising is allowed
  beside a blade only when the blade has no alt of its own.

## Shields wear down and break

Owner, 2026-12-04: "shield might also need to be larger and have its own health tracker and as it takes damage or
blocks stuff such as bullets and explosives, etc. it goes down eventually breaking and destroyed". Built on
`wip/shields-hp`.

- **Health.** Each shield has its own `guard.health` in its weapon file (editable in the Weapon Manager: Shield
  health, Shield blocks, Blast wear). What the shield stops (the `block` share of a round, pellet, thrown or launched
  hit, or melee blow that meets its face) comes off it; so the bigger the hit, the more it wears. The share stops
  being on the weapon (`WeaponState.wear`, absent while whole), so a planted Riot Shield starts from it and gives
  back what it kept (one number for both).
- **Blasts from the front.** A blast whose centre is in front of the worn shield's face (across the ground from its
  middle, within its 120° arc, more than half a metre out) loses the `block` share like a round, and wears the shield
  `guard.blast` times over (2): explosives are the quick way through. A blast at the feet, beside or behind still
  hurts in full and wears nothing (sim/match.ts `blastOnShield`).
- **Stages.** Under half it is dented and cracked, under a fifth splintered (sim/offhand.ts `SHIELD_CRACKED`,
  `SHIELD_SPLINTERED`): the `shield` event (`k` 1, 2) plays a crack (approved sounds already in the game: the riot and
  space shields `glass.crack`, wood and hide `break.crate` softly), and the marks are drawn on its face and its inside
  (client game/shieldWear.ts: dark on wood, bronze and hide, pale on the dark polymer and on every inside; still, unlit,
  nothing flashes). Everyone sees it by the snapshot's `sw` (whole percent left; docs/MULTIPLAYER_PROTOCOL.md section 34);
  the holder also has a bar under the ammo readout (amber cracked, red splintered; steady).
- **Breaking.** At none it breaks (`shield` event `k` 3): it bursts into chunks of its colour (the cosmetic debris
  bodies crates use; no flash or light, so Reduce flashing has nothing to calm), it is gone from the hands, and the
  best other weapon comes up (the highest slot), a knife if it was all they had (`SHIELD_FALLBACK`). A new life gives
  a whole one, as does a pickup (a new weapon is whole).
- **Larger.** The hit shapes and the drawn models grew together (`guard.size` and `view.modelScale`): the Riot Shield
  0.62 × 1.15 m (carried, it covers the body from the knees, 0.56 m up, to the top of the head), the Gladiator Shield
  0.73 m across (+18 %), the Zulu Shield 0.43 × 1.23 m (+17 %), then 0.55 × 1.45 m (owner, 2026-12-04: "too small": a real isihlangu is ~1.4–1.5 m tall and ~0.5–0.6 m wide, its top at the chin with its foot on the ground; `modelScale` [1.46, 1.38, 1.38]); the Space Shield (hidden) is unchanged. The shield is a
  hit shape, not a collider: moving through doors and the bots' cover finding (bots/cover.ts, the body's capsule) are
  unchanged. The guard arc is unchanged (120°).
- **Numbers** (starting values; fun first, GUNPLAY_DIRECTION: a real answer up close that a focused team breaks):

| Shield | Health | Blocks | Blast wear | Roughly breaks after |
|---|---|---|---|---|
| Riot Shield | 500 | 90 % | × 2 | ~20 rifle rounds, or 3-5 rockets in front |
| Space Shield | 300 | 80 % | × 2 | |
| Gladiator Shield | 350 | 75 % | × 2 | ~15 rifle rounds |
| Zulu Shield | 250 | 65 % | × 2 | ~13 rifle rounds |

- **Bots** raise it as before; once it breaks they fight on with what came up (raisableShield finds none).
- **Tests:** packages/shared/test/shieldWear.test.ts (health per shield, wear by the share stopped, stages and their
  events, the break and what comes up, blasts in front and behind, melee, a new life, the sizes, the arc unchanged, a
  bot after a break), shieldBlock.test.ts (a blast in front blocked), snapshotBinary.test.ts (`sw`);
  packages/client/test/shieldWear.test.ts (the marks, sounds, debris colours, model scale).

## A planted shield

`wip/loadouts-rest` (2026-12-03; owner 2026-11-28, "Thematic default loadouts"). A shield that plants (a weapon's
`deploy`: today only the Riot Shield) is set down as cover: deployed cover has a **kind** (sim/match.ts `Cover.kind`:
0 sandbags, else the planted weapon's code), so any later deployable is data, not code.

- **Planting.** Reload (a press) with it in hand, standing on the ground, not seated, on a zipline or while it comes
  up, and with another weapon to hold: it stands 0.8 m in front (`PLANT_REACH`; nearer before a wall across its whole
  width, refused when even that won't fit, without ground under every part, or where someone stands in any part),
  square to your facing. It leaves your hands and your highest-slot weapon comes up (Sgt. Mackie: his pistol). One
  each: planting again (after a respawn) takes your earlier one away.
- **The hint (owner, 2026-12-06: nothing said how to plant it).** While it is in hand the ammo panel reads "Plant as
  cover" with the Reload key from your own binding (a controller's X after a controller press; client
  game/plantHint.ts, hud.ts `setPlantHint`); with nothing else to hold it is dimmed and says to carry another weapon.
  Touch's Reload button reads Plant meanwhile and shows whenever it can plant. Options → Controls lists Reload as
  "Reload · plant a shield as cover" (keyboard and controller).
- **Its shape (owner, 2026-12-03: "bigger").** `deploy.boxes`, a list of boxes standing on the ground (half extents and
  an offset across and forward; sim/weapons.ts `deployBoxes`), so a later deployable is data: the Riot Shield's middle
  is 0.98 m wide and **1.95 m** tall (a standard body standing behind it is hidden, head included), its two wings 0.63 m
  wide and **1.09 m** tall (crouch cover, like sandbags), 2.2 m across in all, 0.16 m thick. The model
  (`guns/riot_shield_deployed.glb`, Extended Wings) is built to that size and drawn unstretched (2027-01-01; until then
  a 0.95 m build was pulled 1.4 × across and 2.05 × up to fill the boxes, which bent its frame, bolts and lines): one
  even scale of the owner's download, made taller by one more of its own hexagon rows in the middle and in each wing and
  by a taller window (only the window's straight sides are drawn longer: 1.43 to 1.83 m, across a standing eye), its
  wings tucked in behind the middle (`rows` in content/guns.json, tools/content/rows.mjs). Its windows are openings cut through, with a rim and one clear pane each: painted-on windows glazed front and back
  looked milky from behind. packages/client/test/plantedShield.test.ts holds its size to the boxes'.
- **What it does: the sandbags' rules, not the worn shield's 90 %.** Chosen for readability (GUNPLAY_DIRECTION
  "Readability > visual spectacle"): a planted wall that lets a tenth of a round through would look like cover and
  not be it, with nothing on screen to say so. It stops every round, pellet and throw that meets it (ballistic
  material `armor`: nothing goes through; sandbags are `soil`), takes their damage, and breaks at 500 health (sandbags
  300; about twice the face it had at 350, so a little less per square metre). Blasts hurt it at their plain rate
  (sandbags soak them, 1.5 ×), so explosives are the quick way through. Behind the middle you stand hidden and step
  out to shoot; behind a wing you crouch hidden and stand to shoot over it. The owner kept this rule (2026-12-03).
- **Taking it back.** Use within 1.8 m of its foot (`TAKE_REACH`) by its planter only: it comes back to your hands
  (and up) with the health it kept, which the next plant this life starts from (`Combatant.shieldWear`). The use prompt
  says "Take back your Riot Shield"; it goes without breaking (the `plant` event, `on` 0).
- **Bots.** Cover finding is physics-based (bots/cover.ts `assessSpot`), so the parts sort themselves: behind the middle
  a spot is tall cover (standing hidden, a side to step out to), behind a wing low cover (crouched hidden, standing sees
  over). Hiding behind its own planted shield's middle a bot stands (`CoverSpot.stand`); behind any other cover it
  crouches as before (standing behind all tall cover kept bots out of Fort Wars' flag runs, forts.test.ts).
  A bot carrying a shield that wants cover at more than 8 m (`PLANT_MIN_RANGE`) and finds none brings it up and plants
  it facing the threat, then takes the spot it planted from, judged the same way (`plantStep`). Bots never take one back.
- **Network:** the cover row gains its kind and planter (docs/MULTIPLAYER_PROTOCOL.md section 33).
- **Tests:** packages/shared/test/riotCover.test.ts (planting and its snapshot, the parts' heights and what a spot
  behind each hides, the wider footprint, sandbag rows unchanged, rounds stopped, breaking, blasts, taking back with
  the wear, only the planter, refusals, a bot planting and hiding behind it).
  Pictures: docs/pictures/riot-cover-*.jpg.

## Underbarrel Attachments

Architecture should permit alternate projectile emitters.

## Mounted / Vehicle Weapons

Reuse the same projectile, damage, material, feedback, and ammunition systems rather than creating a separate combat stack.

### Implementation note: tanks (2026-11-07)

The Tank's cannon is an ordinary mounted projectile weapon (`core.tank_cannon`, unchanged: 60 on impact, 150 splash
over 6 m) with limited ammunition from the vehicle's data (content/vehicles/tank.json, seat `ammo`: 10 shells, one back
every 15 s, all at an ammo pickup), so a power weapon is balanced by its ammunition (§32). Vehicles name their armour
in data (`armour`): the Tank's hull is the `armor` surface type (the Armor Plate class, §8: rounds stop and may
ricochet, nothing penetrates), takes 0.1 of bullet damage, 1.25 of blasts and none from melee: rockets, grenades and
shells wear it down (about 6 rockets, 5 shells), small arms barely mark it. Its crew is sealed in: no round, blast or
blade from outside reaches them; they die with the tank. Readability (§2.4): a hit on the hull sparks like armour.
Numbers and how to change them: docs/CONTENT_PIPELINE.md, "Tanks and armour".

The turret (owner, 2026-11-11). With a gunner in the cannon seat the turret turns the full circle, at a traverse rate
from the vehicle's data (`turret.traverse`, 1.2 rad/s: a half turn in 2.6 s, faster than the hull pivots, slow enough
to get round behind on foot); the match turns it (`aimYaw`), so every screen draws the same turret. The cannon holds
its shot until the barrel is within 3 degrees of the gunner's aim and fires as it arrives (trigger held): a shell
always goes where its gunner is looking (responsiveness over simulation: no shot off the crosshair), and the
traverse is the cost of a target behind. A driver alone working the cannon keeps 0.6 rad either side of the hull
(`driverArc` on the seat): a crew of one can fight ahead, a crew of two covers every direction. The roof gun is
unchanged.

Balance pass (owner, 2026-11-08: no tank was destroyed in 36 bot-minutes). Rockets hurt vehicles more: a weapon's
`vehicleDamage` (data, content/weapons) multiplies what it does to vehicles only, never to players; the five rocket
weapons (Rocket Launcher, Guided Rocket, Swarm Launcher, Blast Rockets, Mounted Rockets) are 2, so a Rocket Launcher
hit on a tank's side is 400 of its 1200 (3 kill it, 4 at an angle; 6 before), its armour (blasts 1.25) unchanged. A
heavy launcher is the tank's counter (§32: power weapons balanced by placement, ammunition and their counters): bots
without one fetch one when a tank is about, draw one they carry and aim it at the hull. The cannon refills only from
the general Ammo Box (seat `ammo.pickups`; since 2026-11-13 a solid crate, so the tank refills pulled up beside it, a
use of its ten: sim/resupply.ts), and the driver keeps firing it while its seat is empty (owner kept it).

---

# 49. Things We Explicitly Do Not Want

Avoid:

- Random weapon jams in standard modes.
- Long uninterruptible reload animations.
- Long uninterruptible weapon-inspection animations.
- Excessive camera shake.
- Extreme muzzle flash obscuring targets.
- Random recoil so large that mastery becomes impossible.
- Huge invisible accuracy penalties.
- Bullets coming from the center of the screen while visibly contradicting weapon orientation at close range.
- Bots ignoring ballistics.
- Network latency masquerading as projectile skill.
- Identical reload timing across the arsenal.
- Every gun tuned toward the same TTK and effective range.
- Every automatic gun becoming accurate only through arbitrary bloom.
- Excessive aim magnetism.
- Kill UI covering combat.
- Environment effects that make competitive outcomes unreadable.

---

# 50. Implementation Priority

## Phase G0 — Feel Prototype

Build one test room and:

- Pistol.
- Heavy revolver.
- SMG.
- Rifle.

Prove:

- Immediate firing.
- Projectile travel.
- Gravity.
- Leading.
- Recoil/recovery.
- Reload interruption.
- Hit feedback.
- Kill confirmation.

Do **not** build a giant arsenal before these four feel excellent.

## Phase G1 — Material Ballistics

Add:

- Glass.
- Wood.
- Concrete.
- Metal.
- Penetration.
- Ricochet rules.
- Destructible props.

## Phase G2 — Archetype Expansion

Add:

- Shotgun.
- Precision rifle.
- LMG.
- Rocket launcher.
- Burst rifle.
- Lever action.

## Phase G3 — Network Validation

Test:

- 8 players.
- Latency simulation.
- Packet loss.
- Projectile reconciliation.
- Server authority.
- Kill validation.

Then scale toward 16/24/32.

## Phase G4 — AI

Teach bots:

- Weapon selection.
- Leading.
- Recoil control.
- Burst discipline.
- Reload decisions.
- Effective range.

## Phase G5 — Creator Controls

Expose safe combat-rule controls to MapMaker.

**As built (2026-11-28, `packages/shared/src/sim/combatRules.ts`, map format v56).** Six match-wide knobs, never per
weapon, so every gun keeps its identity: **headshots** off (a head hit counts as the body, multiple 1; no headshot mark
in the killfeed), normal (each weapon's `head`), high (its head bonus doubled: 1 + (head − 1) × 2); **ammo** normal,
unlimited (the held gun's reserve stays full) or scarce (half, rounded up, of the spawn reserve and every weapon or
ammo pickup; drops keep what they hold); **reloads** off (the magazine feeds straight from the reserve before and after
every shot, a round chambered, nothing reloads; a melee weapon's barrel still loads); **bullets through walls** off
(§8 penetration skipped; glass still breaks and still costs a little); **damage scale** (everything a player, bot or NPC
deals to a combatant; falls and hazards untouched) and **health scale** (players' and bots' effective health, as
Lethality's: damage they take is divided by it, so the HUD and heals keep their meaning), each 0.5×, 1×, 1.5× or 2×.
A map saves its defaults (`combatRules`, MapMaker's Map properties → Combat rules); the host's Match Setup → Rules
change each (MatchRules, the same keys; kept on map travel); unset plays the map's, else the standard
(`combatRulesOf`). The host's sim reads them once per match (`Match.combat`); the client resolves the same for
prediction (feeding, no reload) and the Practice Target's gun report (its damage comes from the host with the rules in
it; hits to down at the health scale). Bots need nothing of their own: a fed magazine and a full reserve never send
them to reload or to an ammo box. A dedicated server sets them as Match rules (`serverRules.ts`: `headshots`, `ammo`, `reloads`, `walls`, `damagescale`, `healthscale`; `map`, the default, leaves the map's own; 2026-11-28), the same precedence: the server's choice, else the map's, else the standard.

## Phase G6 — Exotic Arsenal

Only after the conventional gunplay foundation is excellent should production expand aggressively into strange weapons/ammunition.

### As built: the Stormvolt Blaster (new kinds, group 1, 2026-12-14)

The first of the new kinds (docs/weapons/2026-12-14-group1-plan.md): `core.stormvolt`, code 98, the owner's own Meshy
model (content provenance: Meshy, owned). A burst trigger (3 bolts, 4 ticks apart, a pull every 22 ticks) firing
lightning bolts: projectiles at 120 m/s with no drop (`voltBolt`, the Blaster X-42's streak retinted electric cyan, unlit
and steady like the beams), 18 each. A bolt that strikes a player **leaps on** to the nearest other enemy within 5 m in
sight, for half its damage (`chain` `{ jumps: 1, range: 5, falloff: 0.5 }`, Match.chainLightning with `bolt`): the
leap's arc is drawn from where the bolt struck, not from the muzzle (protocol `arc` `b`), and a bolt with nobody to leap
to draws no arc. A bolt on a shield, a wall or a vehicle does not leap. No magazine: heat (0.06 a bolt, cooling 0.008 a
tick). Irons only: its only sight is a front post (content/sight-fit.json excludes it; content/optics.json `none`).
Bots: desirability 0.68, `botRange` 6-35 m. A map pickup only (`rolls: false`) until the owner has played it. Flicker
check: the night scene's `stormvolt` moment (flashing6): three bursts into two bots 3 m apart; with Reduce flashing on,
the leap is one steady beam.

### As built: the Hyper Lumen Rifle X (new kinds, group 1, 2026-12-14)

`core.lumen`, code 99, the owner's own Meshy model. A marksman beam you **charge on release**: a new weapon field
`charge { maxTicks, minScale }` (`{ 60, 0.25 }`: 1 s to full). Holding the trigger charges (the combatant's `windup`
counts the ticks); letting go fires, its damage `chargeScale`: from a quarter at a tap to all of it at a full charge. A
shot is still a shot: a reload, a swap or a freeze while charging drops the charge, and nothing fires while the trigger
is held. 95 to the body at a full charge (no kill on 100 health), ×2.2 to the head (209: a kill through full armour);
the owner: a full charge kills only with a headshot. A tap does about 24. The host and the client's prediction count
the same ticks and fire on the same one (`packages/client/test/chargePrediction.test.ts`); the `shot` event carries
the charge as `c` (0-1, optional). Heat, no magazine: 0.2 a shot, cooling 0.006 a tick (five shots from cold).

- **Trace:** a pale violet beam that lingers, wider and longer the fuller the charge (0.025 + 0.085 × charge wide, 220
  + 780 × charge ms), with a pale core past half a charge. Reduce flashing: no core, the trace at 60 % brightness (a
  charge weapon never takes the fast beams' steady-beam path). Your own trace follows your prediction, which stops at
  the level, not at players: it runs on past the player it hits, as every beam gun's does.
- **HUD:** a thin bar under the crosshair fills while charging, brighter once full; steady (no blink). Split-screen
  seats show their own.
- **Sight:** the model's own tube sight, looked through with a red dot (content/optics.json window; content/sight-fit.json
  excludes it); no other optic offered.
- **Bots** (bots/aim.ts): hold while lined up and let go once charged enough: a fifth of a charge under 20 m, three
  fifths to 45 m, a full one further (`packages/shared/test/botCharge.test.ts`); `fireReach` leaves charge weapons out.
  `botRange` 20-90 m.
- **Flicker check:** the night scene's `lumen` moment (flashing6): a full charge, then two partial ones while the first
  trace still shows. Pictures: docs/pictures/lumen-charge.jpg.

### As built: the Repulsion Cannon (new kinds, group 1, 2026-12-15)

`core.repulsion`, code 100, the owner's own Meshy model. A blast of force in a cone, no rounds: two new weapon fields,
`cone { range, angle, push, lift }` (`{ 8, 40, 9, 4 }`) and `recharge { every }` (`{ 4 }`). Owner: 3 blasts, one back
every 4 s. Its magazine is the 3 charges (no reserve, no reload; a charge comes back every 4 s by itself while it isn't
full, host and prediction counting the same ticks: `packages/client/test/rechargePrediction.test.ts`). A 15-tick wind-up
(a quarter second; letting go starts it again), then 36 ticks between blasts.

- **The blast** (sim `match.ts` `coneBlast`): everyone within 8 m and 20° of the aim, in line of sight, is thrown out
  along the line from the shooter and up (full strength to 2 m, a third at 8 m) and takes 15 × that; a shield held
  toward it takes 40 % of the push (braced). Thrown grenades and armed mines in the cone fly on with it, a stuck mine
  coming loose. No shot is traced: the `shot` event has no ends (the shooter's kick and sound) and a new `wave` event
  carries where it went off, its direction and reach.
- **The look** (client `view.ts` `forceWave`): nearly invisible, "like Banshee": the air bends in bands rolling out
  along the cone (the heat haze's wave mode, `heatHaze.ts`; Medium and High), dull dust off the floor rolling on along
  it (patchFire's `fan` drift, the blasts' own dust), the grass bowed, and bodies in it (alive or already down) shoved
  along it. Nothing brightens, so Reduce flashing needs nothing more (the haze's own calm motion applies).
- **HUD:** three pips in the ammo counter, filled while ready.
- **Sight:** none (valves and the tank on top: content/optics.json `none`, content/sight-fit.json excludes it).
- **Bots** (bots/aim.ts): wind it up only with someone inside three quarters of its reach (6 m) and in front, and hold
  through the wind-up (`packages/shared/test/botCharge.test.ts`); `botRange` 0-8 m. Since 2026-12-18 (docs/BOTS.md,
  "The Repulsion Cannon"): out to 95 % of its reach when the shove would put them out of the world, into a hazard or a
  killing fall (`bots/shove.ts`), never with a teammate in the cone, and an enemy's wail with a bot in front: it runs
  sideways off the line.
- **Flicker check:** the day scene's `repulsion` moment (flashing6, without uniform buffers): blasts at two bots 3 m off,
  0 transitions/s with the setting on and off, at Low and at High (with the haze). Pictures:
  docs/pictures/repulsion-wave.jpg; the pips in a normal match (3, 2 after a blast, 3 again after 4 s): docs/pictures/repulsion-pips.jpg.

### As built: the Gravity Inverter, and mines you can shoot (new kinds, group 1, 2026-12-15)

`inverter`, throwable code 14, the owner's own Meshy model (the temporal stasis cube, its blue lights made amber:
content/guns.json `glow` with `cool`). Pickup `core.inverter_mines`, 1 of them (2 until 27 December 2026; `rolls: false` and map pickups only until the sets took it in;
weapon sets' "all" grenades skip it), `botValue` 0. A floor mine: two new projectile fields, `float { seconds, height }`
(`{ 2, 4 }`) and `shootable`.

- **Who and whom** (owner, 27 December 2026; `inverterRules.test.ts`): once armed (1.2 s after it stops) it waits for an
  enemy's foot within 0.7 m (`mine.triggerRadius`); its layer and their side walk over it, and somebody under spawn
  protection, in a vehicle, in ice or on a zipline doesn't set it off. Then everybody goes up who stands in the square of
  8 x 8 m round it (`float.across`; one MapMaker tile in size, its middle on the device, its sides along the map's axes, not
  the tile the device happens to lie in: so it is always as wide on every side): the enemy on it, others, its layer and
  their side, people, bots and NPCs. Walls and floors don't shield anybody; solid things still stop the body, a ceiling ends the rise. Left out: whoever is
  under spawn protection, in a vehicle, in ice or on a zipline. (Until then anybody within 1.4 m set it off, its layer too,
  and only they were lifted.)
- **Its levels:** its own, the one above and the one below: feet less than 6 m above or below it (`LIFT_LEVELS`), one and a
  half of MapMaker's 4 m storeys. Heights, not storeys counted, as a map needs no building to have levels. Looked at on 13 of our maps
  (a grid of 1.5 to 2.2 m, floors with room to stand on): of 22,492 floors with a second one over them, 110 (0.5 %) had that second
  one nearer than 6 m. A hall 6 m high or more counts as two levels, so the floor over it is out of reach.
- **How many** (owner, 27 December 2026; `float.each` 1, `side` 2, `match` 4; `Match.setLimit`, `inverterLimits.test.ts`):
  one carried, one set per player, two per team, four in the match, bots alike, those in the air counted. At a limit the
  throw is refused: it stays in the hand and a message for that player alone says which limit ("Your Gravity Inverter is
  still set: one at a time (shoot it to set another)").
- **How long, in Chaos** (owner, 28 December 2026; `inverterFuse.test.ts`): 30 s instead of 90 (`rare.fuseSeconds` in
  content/weapon-sets.json, from the throw, kept by one already out if the set changes). A foot sets it off at any time as
  ever. Its time up, armed and untripped, it looks once at all it would lift: an enemy it can lift anywhere in there, off
  the trigger, behind a wall or a level up or down, and it goes off as if stepped on, else it is gone without a sign, its
  layer and their side in there or not. Either way there is room for another. An EMP stops its clock as before. Every other
  set keeps the 90 s and the silent end.
- **The lift** (sim `match.ts` `lift`): each floats: up the whole height over the first 45 % of the time (easing out), a slow hover, then
  gravity again (shared `movement.ts` `floatVelY`, MoveEnv `float`). A ceiling stops the rise. Jump and sprint do
  nothing while floating; guns, throws and everything else work. The rise doesn't count as a fall. Not in a vehicle or held in ice. The float counts the floater's own inputs, so the host sends the floater
  their own `fl` and client prediction floats the same (`packages/client/test/floatPrediction.test.ts`).
- **The landing** (owner, 27 December 2026; `Match.trackFall`, `LIFT_LANDING`, `inverterLanding.test.ts`): coming down
  costs up to 5 health, once, by the real drop from the top (times gravity there): nothing up to 1 m, all 5 from 3.5 m; in
  the open the drop is about 3.6 m, under a low ceiling less. It counts whether or not the match has fall damage; with it
  on, the larger of the two counts, never both. Nothing for a landing on water, a ladder, a zipline or a jump pad, under a
  canopy or in Moon Boots. For an enemy it is the layer's hit (`core.inverter`), so a kill by it is theirs; their strength or Double
  Damage makes it no harder, while a match's own damage scales hold. The layer and their side land as hard, whatever friendly
  fire is set to, and it is nobody's hit, as a fall is: a death by it is no kill and no team kill. Nobody is lifted again in the air or for 1.5 s after
  landing (`LIFT_REST`): a second trap beside the first waits.
- **Shootable mines** (owner, 2026-12-14: "yes pop the proximity mine too"): a planted mine with `shootable` pops when a
  round or a thrown thing passes within 0.25 m of it (every path that shatters glass: hitscan, rounds in flight,
  projectiles, mounted guns): a Proximity Mine goes off where it lies (its blast still the layer's), a Gravity Inverter
  breaks and lifts no one (a `float` event with `pop`). Rounds go on through.
- **Bots** (docs/BOTS.md, "Mines", 2026-12-17): a bot steps round every armed Proximity Mine and its own side's
  Inverters, an enemy's Inverter once it has seen it, and shoots one in its way. A bot with no grenades picks the Inverter up (`botValue`
  0.45) and drops one in the way of an enemy running at it, or lays one toward the enemy while it holds a spot.
- **The look** (client `view.ts`): the cube on its base; once armed, 22 bits of grit and small stones (1-8 cm, mostly
  small) rise off the ground over its first second and hang over its reach, bobbing and drifting round. Nothing else marks
  it: the standing amber ring and Binbun's lift over it went on the owner's word (2026-12-27), and with them the one lasting
  effect each armed mine held; going off, a soft amber square spreads over the ground to the edge of what it lifts in 0.65 s, 36 small stones jump
  off the ground inside it, and each floater rolls slowly up to 8 degrees either way about the waist (`floatRoll`: the model
  others see; your camera, your aim and the shapes shots are tested against stay upright) and is wrapped in a faint amber
  column that follows them up and down (`floatLift`; not round your own first-person body). Shot: a small ring and a
  few sparks. Nothing bright and nothing that flickers. Its own sounds (a low knock and a glassy shimmer through the
  lift; shot, the knock higher): docs/AUDIO.md, "Group 1's own sounds", as for the other three group 1 kinds.
- **Flicker check:** the day scene's `inverter` moment (flashing6, without uniform buffers): one going off under a bot
  3 m ahead, the bot floating up and down. Pictures: (those that show the standing ring are from before 2026-12-27) docs/pictures/inverter-ring.jpg (armed, 2026-12-17: Binbun's lift (Magic Area VFX's lift area, map.lasting `mine.inverter`, a faint warm tint, see-through: owner, "this is gravity") over its trigger reach and 22 bits of grit and small stones rising off the ground and hanging in it, bobbing and drifting round; on grass arming and armed, on road, and with Reduce flashing on, where the lift is held still), docs/pictures/inverter-throw.jpg (the throw, first person, Reduce flashing on and off: it flies about 8 m, lands, its ring eases in), docs/pictures/inverter-lift.jpg (from 7 m in front and to the side, and the floater's own
  view) and docs/pictures/inverter-mines.jpg (an armed Inverter's ring, and both mines shot with a pistol,
  Reduce flashing on and off).

---

# 51. Initial Benchmark Weapons

Use these as **design poles**, not final balance values.

### As built: the Rewind Mine (new kinds, group 2, 2026-12-25)

`rewind`, throwable code 15, our own model (content/guns.json `guns/rewind_mine.glb`, made by
tools/content/build-kit-props.mjs `rewindMine`). Pickup `core.rewind_mines`, 2 of them, `rolls: false` (map pickups only).

- **The rule** (sim/rewind.ts, `Match.rewind`, `Match.sendBack`): it arms 1 s after it lies still; whoever then steps
  within 1.5 m, its layer too, is put back where they stood 3 s ago with the health they had then, else at the oldest
  place since that is free and in play. Crouched, prone, swimming and foam-walled places count. Nowhere free: the mine is
  used up and nothing about them changes. Ammunition, spears and discs stay as they are. Two down for each layer: a third
  takes up their oldest. Shot, it breaks. Everybody's last 3 s are remembered only in a match that holds one (`Match.rewinds`).
- **Objectives:** a flag goes back with its carrier only after 3 s of carrying it without a break; else it is dropped at the
  mine, and that carrier must leave its reach once before taking it again (ctf.ts `barred`). A bomb stays with its carrier;
  planting and defusing stop.
- **Look** (client game/rewindMine.ts): an iris over the glass, shut while it arms and open once armed; a hand that steps back
  one of three marks a second; a 0.5 m hourglass of
  pale and dark grains running upwards. Three arrows at its reach, against the clock, only while it arms and a second after:
  a cue, no standing ring.
  Sent back: the hand whips one turn back, with arrowheads and up to three violet shapes along the way, gone in 0.6 s (under
  0.8 m of way: none); whoever went back sees none of the shapes within 4 m of them, where an enemy may stand. Nowhere to go: the hand judders, no trail. Shot: cogs, plates and springs. Taken up or run out: it
  shuts and sinks. No light and no flash; with Reduce flashing the grains stand still and the hand doesn't judder.
- **Whoever it moves** is told on their own HUD (ownLines.ts, `Hud.rewound`): a steady violet tint at the edges (0.7 s, calmer
  with Reduce flashing) and "⟲ 3 s" by the health bar with ▲ or ▼ and by how much their health changed (never the red hurt cue
  for it); "⟲ ✕ no place free" when it failed. The flag's carrier reads "Flag dropped: carried under 3 s" and, while they
  still stand in its reach, sees a dashed ring round it that nobody else on the screen sees (modeHud.ts `showRetake`).
- Others are cut to the new place, never drawn sliding there (interpolation.ts `spawnedIn`).
- **In the hand** it is smaller and held by its sides, the dial towards you (view.ts `DISC_HOLD`).

## Benchmark A — Service Pistol

Purpose: baseline responsiveness.

- Immediate handling.
- Moderate damage.
- Moderate velocity.
- Low recoil.
- Strong first-shot accuracy.
- Fast reload.

If this gun does not feel good, the combat foundation is not ready.

## Benchmark B — Heavy Revolver

Purpose: prove impact and extreme identity.

- Very high per-shot damage.
- Slow cadence.
- Severe recoil.
- Excellent settled accuracy.
- Small capacity.
- Distinct reload rhythm.
- Strong material reaction.

## Benchmark C — SMG

Purpose: prove sustained-fire behavior.

- Very high rate of fire.
- Weak rounds.
- Low initial recoil.
- Rapid spread growth.
- Very fast recovery.
- Excellent mobility.

## Benchmark D — Battle/Assault Rifle

Purpose: prove long-range ballistics.

- High velocity.
- Visible long-range travel/drop.
- Predictable recoil climb.
- Strong medium-range role.

These four weapons should feel **radically different before adding more guns**.

---

# 52. Final Quality Bar

The desired player reaction is not:

> “The weapon stats seem balanced.”

It is:

> “I love shooting this thing.”

A player should be able to develop favorites because of **rhythm, sound, recoil, projectile behavior, reload cadence, handling, visual response, and mastery**, not simply because one weapon has the best DPS.

The system should support an absurd arsenal while retaining one coherent physical language:

> bullets travel, gravity exists, materials matter, recoil can be learned, animation obeys the player, and every trigger pull communicates clearly.

That is the foundation of the project's gunplay.
