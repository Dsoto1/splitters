# Group 2 design prep: Barrier Foam, Rewind Mine, EMP (G2-DESIGN, 2026-12-20)

Lane B, the weapons session, on the lead's go (17:28 UTC). These are design docs only: nothing is built until lane B's
feature turn and the lead's go. Read against main 087009347.

The source is docs/weapons/2026-12-14-new-kinds-brainstorm.md. Group 1's plan (docs/weapons/2026-12-14-group1-plan.md)
is the template.

**Owner decisions so far** (QUEUE, "Owner, 2026-12-14"):
- group 2 is Barrier Foam, the Rewind Mine and EMP, after group 1 (all four of which landed);
- pickups first;
- shot mines pop;
- the Rewind Mine rewinds anyone who steps on it.

Everything else below that is a gameplay rule is marked **Owner question** with a recommendation. Numbers are starting
points for bot matches and the owner's hands (docs/GUNPLAY_DIRECTION.md: responsiveness over realism, fun over simulation).

**Lane A's side.** Lane A owns:
- projectile identity: `by`/`side`, mine triggers, `ours` (BT04-P, on main);
- impact credit;
- hazards and zone damage;
- the terrain catalog.

Each kind lists what it needs from that code. Lane A's side is named here, not designed.

---

## 1. Barrier Foam Cannon: build cover anywhere

**Plays.** A launcher fires an arcing foam glob. Where it lands, the glob swells into a waist-high barrier, square to the
shooter. The barrier stops rounds until it has taken its health in damage, then crumbles.

**On today's code.** This is almost all there already: the sandbag throwable is this mechanic.
- `ProjectileSpec.cover` (`{ half, health }`, sim/weapons.ts:257) makes `Match.deployCover` (match.ts ~6193) set a box
  on the ground where the projectile lands. It sits square to the thrower, backs off a wall it hits, and hands the bag
  back when someone stands in the spot.
- Covers take shot damage (`damageCover`), and splash at 1.5× for kind 0 (sandbags). So "explosives break it fast" is
  already true.
- `MAX_COVERS = 16` is shared, and the oldest goes. Covers are in snapshots (`cv`).

What's new:
- **A weapon, not a throwable, firing a `cover` projectile.** Content: a weapon json whose projectile carries `cover`.
  The check is whether `deployCover` is reached from a weapon's projectile as it is from a throwable's; it reads only
  `p` and `cover`, so it should be.
- **Its own kind code**, so the client draws foam and not sandbags (CoverSnapshot's `kind`, 0 today = sandbags). Foam
  would be the weapon's code, as planted shields are; the take-back rule must skip it (Match.plantShield's take-back
  only matches `owner` plus `kind > 0`: foam must not be taken back with Use).
- **Swelling:** the box at full size at once (the sim stays simple), with the client easing the mesh up over about
  0.4 s. While it grows it already blocks rounds; that's the readable, responsive choice.
- **Fire burns it:** damage from fire zones (Molotov, oil fire) to a foam cover. This touches **lane A's zone damage**:
  foam needs zone damage to reach covers of a given kind. Lane A's API, not designed here.

**Look (in-house).** A lumpy off-white foam slab from our own procedural pieces (a rounded box with noise-displaced
vertices, a matte light-grey material with a faint yellow tint), no Meshy model. It shows its health by darkening and
cracking: a texture blend, no flash. The launcher itself is an existing owner model if one fits (the models audit lists
several unassigned launchers), else a Meshy ask through the owner.

**Reduce flashing.** No bright moment. The crumble is grey dust (the existing break-wall debris).

**Bots.** Placed covers aren't in the navmesh: it's rebuilt mid-match only in Fort Wars (NAV_REBUILD_MAX_AREA), so bots
walk into covers. That's already true for sandbags. Group 2 should give bots:
- (a) a cover-blocked test in route following, like the parked skyfighter's `hullDetour` (bots/hulls.ts) but for boxes;
- (b) use: fire foam between themselves and an enemy across open ground, or to block a doorway in Bomb.

(a) touches brain.ts route following; the bot experiments are parked, so it needs the lead's call.

**Map maker.** A pickup in the palette like the other group 1 pickups. Nothing else.

**Tests.**
- Unit: a foam glob lands → one cover of foam's kind, square to the shooter, `health`; the third blast breaks it;
  someone standing in the spot → the glob is refunded.
- Arsenal flow: the foam's lay step.
- Bots: a unit test of the blocked-route detour.

**Owner questions.**
1. Size and health: 2 m × 1 m, waist high, 120 health (the brainstorm's)? Recommended: yes. That's about one magazine
   of an SMG, two blasts.
2. Ammo: 4 globs, then a slow recharge (one back every 8 s, like the Repulsion Cannon's 3 + 4 s)? Or 4 globs and no
   recharge, as a pickup? Recommended: **4 globs, one back every 8 s, at most 2 of your barriers standing** (a third
   removes your oldest). Otherwise one player fills a room, and the shared cap of 16 goes to one person.
3. Can teammates' and enemies' rounds both break it, and can you shoot through your own? Recommended: anyone's rounds
   break it, nobody's pass through (it's cover, not a shield that picks sides).
4. Does fire burn it (needs lane A's zone damage)? Recommended: yes, double damage from fire, as the brainstorm's
   counter says. If lane A's zone damage can't reach covers soon, ship without it and add it later.

---

## 2. Surface Temporal Rewind Mine: undo

**Plays.** A thrown mine arms after 1 s. Anyone who steps within 1.5 m is snapped back to where they stood 3 s earlier
(owner: anyone, the one who laid it included).

**On today's code.**
- Mines exist: `ProjectileSpec.mine` (`armSeconds`, `triggerRadius`), stuck projectiles that wait, `shootMines` /
  `popMine` (shot mines pop: the owner's rule; the Gravity Inverter breaks).
- The Gravity Inverter (throwable 14) is the closest template: a floor mine with a non-damage effect (`float`), its
  event, prediction (`fl`), the bots' view (`plantedMines`, `minesFor`) and its pickup.
- **The 3 s history isn't there.** The brainstorm said "the server's lag-compensation history already keeps past
  positions (3 s fits it)". It doesn't: `MAX_REWIND_TICKS = 18` (about 300 ms) and `HISTORY_TICKS = 20`, and it keeps
  hit shapes, not health or ammo. The mine needs its own ring of 3 s of each combatant's position (and, per the owner
  question below, health and ammo) at a coarse step (every 6 ticks, 30 samples). That's a few hundred bytes a player.
  It's a new structure in match.ts next to lag compensation. It doesn't change lag compensation, which lane A's impact
  credit reads.

**What lane A's code must give.** The mine trigger is lane A's since BT04-P (`by`, `side`, `ours`, the fire-time
shooter). The Rewind Mine triggers on **anyone**, so it needs the trigger to take a "whoever steps on it" rule, as the
Inverter does today. Lane A says how a mine kind opts into that (a spec flag on their side). Kill credit for a death
the rewind causes (rewound into a fall or a fire): lane A's impact credit decides; the natural reading is the mine's
layer, as a push does today.

**The snap.**
- Teleport to the sampled position. If it's no longer standable (a floor that has gone, a door closed, a cover placed
  since), use the newest sample that is, else don't move. The prediction gets a `rw` event, like the Inverter's `fl`,
  so the local player's prediction jumps with the server rather than rubber-banding.
- Vehicles: a mounted player isn't rewound (the mine doesn't trigger under vehicles), as the Inverter does.
- Flag carriers: rewound with the flag (the brainstorm's "fun": a carrier pulled back 3 s).

**Look (in-house).** A flat brass disc with a slow blue-violet clock face (the Chrono family), its hand ticking once a
second (a slow pulse, flicker-safe). The snap: a blue-violet ghost trail from the old position to the new one fading
over 0.4 s, and a steady tint on the rewound player's screen, not a flash. A model only if the owner wants one; the disc
is in-house.

**Reduce flashing.** The brainstorm's rule: a steady blue tint for the 0.4 s snap, no flash, the clock face at most one
pulse a second. A moment in the flicker check (a flow under FLASHING_PARTS: the snap seen by the rewound player and by
someone beside them).

**Bots.**
- See it: `minesFor` already reports mines with `ours`. A bot steps round any armed Rewind Mine, its own side's
  included: the owner's "anyone".
- Lay it: where they'll retreat to (behind them, on the way back to cover), or on a flag route in CTF.

**Map maker.** A pickup in the palette. In-map placed mines (a level designer laying a Rewind Mine as a trap) only if
the owner wants it: map-placed mines don't exist today.

**Tests.**
- Unit: arming, trigger on an enemy, an ally and its layer; the snap to 3 s back; the fallback when the old spot is
  gone; a shot pops it.
- Prediction: the local snap matches the server's.
- Flicker moment; arsenal step; bots step round it.

**Owner questions.**
1. Rewind position only, or health and ammo too (the brainstorm says both)? Recommended: **position and health only**.
   Health back makes it a retreat tool and a trap: an enemy who just healed loses it. Ammo back invites reload exploits
   and needs per-weapon history. Position only is the simplest and still fun; that's the fallback.
2. 3 s back, a 1.5 m trigger, armed after 1 s? Recommended: yes.
3. How many can one player have down? Recommended: 2, and a third removes the oldest (as the Inverter). Thrown like a
   grenade from the throwable slot, a pickup of 2.
4. Does it trigger on the one who laid it while it arms? Recommended: no (the arming second protects the thrower); after
   arming, yes (owner: anyone).
5. Rewind a flag carrier with the flag? Recommended: yes.

---

## 3. EMP Pulse Disruptor: shut down the tech

**Plays.** Charge and release a slow pulse orb. Where it bursts, tech stops working for a few seconds. Bodies take almost
no damage.

**On today's code.**
- Charge and release: the Hyper Lumen Rifle X's charge (group 1, sim charge-on-release and prediction).
- A slow orb: any projectile with no drop (the Plasma family).
- A burst with a radius: `explode`'s splash loop.
- Turrets and sentries: mounts.ts has the sentry's state (`ArcSentry` wind-up and lock); an "offline until tick"
  field is new and stops their aim and fire.
- Vehicles: there's no stall state today. The brainstorm's "the tank's broken-down state" isn't on main. New: a
  `stalledUntil` on a vehicle (no drive input, the engine sound cut), in mounts.ts or match.ts.
- Mines: disarm. A planted mine (Proximity, Inverter, Rewind) in the radius goes back to unarmed, and its `armSeconds`
  start again; or it pops. This touches **lane A's mine trigger and `by`/`side`** (whose mine it was, for credit if it
  pops). Lane A to say whether a disarm is a state of theirs or ours.
- The HUD scramble: the Counter-UAV's minimap jam exists per side (`jamUntil`). EMP's is per player: a new `jammedUntil`
  on a combatant, read by the client HUD (no minimap, no hit markers, no ammo count) and by optics (scopes and red dots
  go dark: the iron-sight fallback).

**What lane A's code must give.**
- Mines: a disarm or pop on their trigger path.
- Credit: a vehicle crash or a fall while stalled goes to the EMP's shooter; impact credit's decision.

Nothing in zone damage or the terrain catalog.

**Look (in-house).** A slow cyan orb, the Arc family's look, calmed. The burst is a cyan ring expanding over 0.5 s on the
ground and in the air (the Repulsion haze's technique, coloured), with no white core. The scramble: a steady static
texture faded in over 0.3 s (the brainstorm's rule) and faded out at the end. Stalled vehicles get a few steady blue
sparks at most once a second. Turrets droop their barrel.

**Reduce flashing.** This is the riskiest of the three:
- the burst: ring brightness capped and eased in;
- with the setting on, the static is a still overlay at low contrast;
- the burst and the scramble need moments in the flicker check, for the one hit and for a bystander, and in split screen
  for what a player's own view makes (flashingSplit).

**Bots.**
- See the orb and step out of its path (as for the Inverter's warning).
- Use: at vehicles, turrets and sentries in range, and at groups of mines on a route.
- A bot hit by it loses its minimap-like knowledge for the same time: the brain's memory of unseen enemies is cleared,
  as the jam does to players. That's a bot change; the lead's call when the time comes.

**Map maker.** A pickup.

**Tests.**
- Unit: charge sizes the radius; the burst stalls a vehicle for 4 s, takes a sentry offline for 6 s, disarms a mine
  (its arming starts again), jams a player for 3 s; bodies take at most a few points.
- Client: the HUD hides the minimap, hit markers and ammo while jammed; a scoped gun falls back to iron sights.
- Flicker moments; arsenal step.

**Owner questions.**
1. What it shuts down. Vehicles 4 s, turrets and sentries 6 s, mines disarmed, HUD scramble 3 s (the brainstorm's)?
   Recommended: yes, except **mines: disarm, not pop**. Popping makes EMP a mine-clearing explosive. Disarming fits
   "shut down the tech" and lets the layer re-arm by waiting.
2. Scopes and red dots dark while jammed? It's strong against snipers. Recommended: yes, for 3 s only.
3. Damage to bodies: none, or a token 5? Recommended: 5, so a hit shows a hit marker to the shooter (whose HUD isn't
   jammed) and the kill feed can credit an EMP assist.
4. Does it affect the shooter's own team? Recommended: yes for vehicles, turrets and mines (it's a field, and it makes
   placement matter); **no for HUDs** (jamming your own team's HUD is frustration without play).
5. Charge 0.6 s for the bigger radius, 6 m full? Recommended: yes; 3 m uncharged.

---

## Build order and size (a recommendation)

One branch at a time, as group 1 was. Each lands alone with its flicker moment, arsenal step, bots and pickup.

1. **Barrier Foam** (S–M): on the sandbag path. Its fire-burn waits for lane A's zone damage and can ship later.
2. **Rewind Mine** (M): the 3 s ring is the one new piece; the Inverter is the template.
3. **EMP** (M–L): the most new states (vehicle stall, sentry offline, per-player jam, optics dark) and the most
   flicker risk.

The bot route detour for placed covers (Foam's (a)) is a bot change. It's listed, not started, while the bot experiments
are parked.

## For the owner, in one place

| # | Kind | Question | Recommendation |
|---|---|---|---|
| F1 | Foam | 2 m × 1 m, 120 health? | Yes |
| F2 | Foam | Ammo and how many stand | 4 globs, 1 back every 8 s, 2 of yours standing |
| F3 | Foam | Who can break it, who can shoot through | Anyone breaks it; nobody shoots through |
| F4 | Foam | Fire burns it? | Yes, double; may ship later (lane A's zone damage) |
| R1 | Rewind | What comes back | Position and health; not ammo |
| R2 | Rewind | 3 s, 1.5 m, arms in 1 s | Yes |
| R3 | Rewind | How many down | 2; a third removes the oldest |
| R4 | Rewind | The layer while it arms | Not while arming; after, yes (anyone) |
| R5 | Rewind | Flag carriers | Rewound with the flag |
| E1 | EMP | What it shuts down | Vehicles 4 s, turrets 6 s, HUD 3 s; mines disarmed, not popped |
| E2 | EMP | Optics dark | Yes, 3 s |
| E3 | EMP | Damage | 5 |
| E4 | EMP | Own team | Vehicles, turrets, mines yes; HUD no |
| E5 | EMP | Charge | 0.6 s; 3 m → 6 m |
