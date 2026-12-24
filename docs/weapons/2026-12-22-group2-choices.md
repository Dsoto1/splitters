# Group 2 (Barrier Foam, Rewind Mine, EMP): what is really the owner's to choose

For the lead (lane B weapons session, 22 December 2026). Read only: nothing built. From [G2-DESIGN](2026-12-20-group2-design.md)'s 14 questions, GPT's three rows (MASTER,
"Group 2 gameplay") and main f2d779bb1. GPT and G2-DESIGN agree on every starting value. Already decided by the owner: the order, pickups first, shot mines pop, the Rewind
Mine takes anyone who steps on it.

## Five choices

**1. Barrier Foam: does your own side shoot through it?** **APPROVED by the owner, 22 December 2026, 21:15 UTC.**
- **Recommended: no.** It is cover, like the sandbags: it stops everybody's shots, and everybody's shots break it.
- **The rule as approved** ([MASTER](https://github.com/Dsoto1/splitters/blob/158cb35a7/docs/audits/gpt/MASTER.md), "Group 2 gameplay"): "Stops shots from both teams. Either team can destroy it." [Cases](#cases-for-choice-1-barrier-foam).
- If yes: a one-way wall you fire from in safety, much stronger, and shown clearly enough that an enemy sees why they can't hit back. It also costs a new rule in every kind of shot and in what
  bots can see; the recommended way uses the sandbags' code as it is.

**2. Rewind Mine: does health come back too, or only the place?** **APPROVED by the owner, 22 December 2026, 21:15 UTC.**
- **Recommended: place and health, not ammo.** Then it is a trap (whoever just healed loses it) and a way out for the one who laid it.
- **The rule as approved** ([MASTER](https://github.com/Dsoto1/splitters/blob/158cb35a7/docs/audits/gpt/MASTER.md), "Group 2 gameplay"): "Restore position and health from 3 s ago. Leave ammunition unchanged." [Cases](#cases-for-choice-2-health-and-the-place).
- What that brings: an enemy you hurt a second ago gets that health back if they step on your mine. If that sounds wrong, choose place only: simpler to build, weaker, never
  helps an enemy's health.

**3. Rewind Mine and the flag: what if you took it less than 3 s ago?** **APPROVED by the owner, 22 December 2026, 20:46 UTC.** (New: neither G2-DESIGN nor GPT's row settles it.)
- The gap: lay your mine by the enemy's flag, sprint in, take the flag, step on the mine. You are back where you were 3 s ago, up to about 23 m away, flag in hand.
- **Recommended: you keep the flag only if you already had it 3 s ago.** Else it drops where you stepped on the mine. A carrier on the run is pulled back with it, as proposed.
- **The rule as approved** ([MASTER, "Group 2 gameplay"](https://github.com/Dsoto1/splitters/blob/a54c7de2d1/docs/audits/gpt/MASTER.md)): "A carrier keeps the flag only if they also held that same flag 3 s ago. A flag picked up less than 3 s ago drops where the mine triggered. Never restore a flag the player has dropped." [Cases](#cases-for-choice-3-the-flag).
- If the flag always comes along: a trick some will love, and the best way to steal a flag. If it never does: every rewind of a carrier is a free stop for the defenders.

**4. EMP: does it hit your own side's things?** **APPROVED by the owner, 22 December 2026, 21:15 UTC.**
- **Recommended: vehicles, turrets and mines yes, your teammates' screens no.** Where you fire it then matters.
- **The rule as approved** ([MASTER](https://github.com/Dsoto1/splitters/blob/158cb35a7/docs/audits/gpt/MASTER.md), "Group 2 gameplay"): "Disable both teams' vehicles, turrets and mines. Mines rearm without detonating. Friendly displays stay usable." [Cases](#cases-for-choice-4-the-emps-targets).
- The cost: somebody can stop their own team's tank on purpose, 4 s at a time. If enemies only: no griefing, easier to use, and nothing to think about before firing.

**5. EMP: what goes dark for the player it hits, for 3 s?** **APPROVED by the owner, 22 December 2026, 20:46 UTC.**
- **Recommended, changed from G2-DESIGN: map, hit markers and ammo count; the sights stay.** G2-DESIGN and GPT's row also darken sights. But many guns have none of their own to fall back on: the Laser
  Rifle, Flak Cannon, Sawed-Off and others, and since 28 November the scoped guns' new models. Those players couldn't aim at all; the ones with iron sights would hardly notice.
- **The rule as approved** ([MASTER, "Group 2 gameplay"](https://github.com/Dsoto1/splitters/blob/a54c7de2d1/docs/audits/gpt/MASTER.md)): "For 3 s, hide only the affected enemy's minimap, hit markers and ammo count. Keep sights and scopes usable." [Cases](#cases-for-choice-5-the-emps-display).
- If sights too: strongest against snipers, but uneven between guns; it needs a fallback mark for every gun without iron sights, and one more flicker check.

## Not worth a question: starting values, changed after playing
| Kind | Value |
|---|---|
| Barrier Foam | 2 m wide, 1 m high (the sandbags: 1.9 by 1 m), 120 health (the sandbags: 300). 4 charges, one back every 8 s. 2 standing per player; a third removes your oldest |
| Rewind Mine | 3 s back, 1.5 m, armed after 1 s, and not for its layer before that. 2 down; a third removes your oldest |
| EMP | Charged in 0.6 s, 3 to 6 m. 5 damage. Vehicles 4 s, turrets 6 s. Mines are switched off and arm again, they don't go off |

The limit of 2 barriers matters more than it looks: sandbags and planted shields share one limit of 16 for the whole match, so without it one player's foam would remove other
players' cover.

## Models and sounds: nothing from Kenney or Quaternius
The owner's rule of 22 December 2026 (CLAUDE.md, "Content rules"): neither pack anywhere in the game, nothing new from either, nothing new built on what still ships. Looked through this page and
[G2-DESIGN](2026-12-20-group2-design.md) for it: **neither names a model or sound of the two, so no named one had to be replaced.** What the design leaves open is settled here so none slips in:

| Piece | What it is made from | What it must not borrow |
|---|---|---|
| Foam Cannon, in hand | The owner's Barrier Foam Cannon from Drive: it fits (below), once its origin is recorded | `models/weapons/launcher.glb` and `disc_launcher.glb` (Quaternius) |
| The foam: glob, slab, cracks | Our own shapes and our own procedural texture | |
| Foam breaking | The game's own debris (`View.debris`, as sandbags use), in foam's colour | `props/debris.glb` (Kenney) |
| Rewind Mine | Our own flat disc with a clock face, drawn in code; the trail and tint too | |
| EMP launcher, orb, ring, sparks | The owner's EMP Pulse Disruptor from Drive as the gun (below), once its origin is recorded. Orb, ring and sparks drawn in code, as the Repulsion Cannon's haze | `models/weapons/plasma.glb` (Quaternius) |
| Turrets and vehicles switched off | Only a state and an effect that fit any model. No part or pose made for today's: the three turrets and nine of the vehicle models are from the two packs and will be replaced | "Turrets droop their barrel" (G2-DESIGN) only if the new turrets have a barrel of their own to move |
| Sounds: firing, setting, breaking, arming, rewinding, the pulse, switched off and on again | Sonniss, or made in-house, each with its provenance | The 37 Kenney sounds still shipping, `impact.thud`, `use.denied`, `cue.chime` and the `powerup.` ones above all |

**Pickup sounds (owner, 22 December, 23:20 UTC):** each of the three gets a pickup sound of its own with its own id, original, nothing bought and nothing generated; the sounds that exist stay as they are.
Candidates, three each: [2026-12-23-group2-pickup-sounds.md](2026-12-23-group2-pickup-sounds.md).
So group 2 doesn't wait for the common pickup sounds (`pickup.weapon`, `pickup.throwable`, Kenney's today) to be replaced.

**Looks (owner, 22 December, 23:20 UTC):** settled as the review has them (docs/reviews/g2-presentation.md on `claude/upbeat-wozniak-vx0rhp` c2719dca4); its lists of what is seen and heard are the picture cases. In short:
foam in eight cells that craze but never open, neutral, seen as soon as it stops shots, its charge display dim while jammed; the mine with three marks, a hand that runs backwards and three afterimages when it works, the
"rewind-safe" ring only in matches that hold the mine; the EMP with a draining broken ring on what is switched off and a steady JAMMED countdown, no static in either flashing mode. All three checked in a quarter view and without relying on colour.

### The owner's three models, opened (22 December, 23:45 UTC; read only, nothing taken into the game)
![Foam cannon, mine, EMP: side, front, three quarters, from above](2026-12-22-group2-models.jpg)

From the owner's Drive (audit lines 86, 139 and 141). Each is one mesh with one material, no skeleton, three 4096 px textures. The files have no true scale: the longest side is always 1.90, so the game sets the size. The picture is
a quick point drawing of mine: right for shape and place of colour, not for surface.

| Model | Triangles | Length : height : width | Fit |
|---|---|---|---|
| Barrier Foam Cannon | 796,826 | 1.90 : 0.82 : 0.32 | **Fits.** A stocked launcher with the wide soft-edged muzzle the review asks for, a clear pistol grip and an underslung canister for the other hand. The canister is two solid tanks (orange, cyan), with no window for four pucks: the charge display has to be drawn on or beside it |
| EMP Pulse Disruptor | 948,428 | 1.90 : 0.76 : 0.27 | **Fits as the gun, not as the shape.** A stocked coil gun, clear grip, dark metal with blue lines. Its muzzle is a small closed barrel, not a ring you can see through, so the broken ring has to be drawn in code before the muzzle. Same outline as the foam cannon from afar (stock, grip, box below): the ring and the wide muzzle must tell them apart |
| Temporal Rewind Mine | 4,549,718 | 1.90 : 1.53 : 0.79 high | **Doesn't fit on the ground.** Not a flat disc: a round machine on eight clamp feet, two fifths as high as it is long, with an open bowl of gears and a blue sphere. No dial, no hand, no iris. At 30 cm across it would stand 12 cm high and its gears would be a blur. Recommended: our own flat disc in the world, as the review says for this case; brass gears and the blue core are worth borrowing as an idea |

All three need the usual cutting down to the game's budgets; the mine's four and a half million triangles most of all. Our earlier models from the same source went through the same step.

**Where they come from, as recorded.** The files sit in the owner's own Drive, uploaded 27, 21 and 22 November; the names of the first two say Meshy, with a prompt-like title and a date, the third is only `Meshy_AI_model.glb`. The files
themselves carry no author, licence or link. The audit has no record for the foam cannon and "parked" for the other two, no licence for any. **Not recorded: whether the owner made them.** The owner's words "I made them in Meshy"
(14 December) are written down for group 1's models only. Until it is answered, CLAUDE.md's default holds: community CC0.

## Engineering, not the owner's
- Fire burning foam twice as fast waits for lane A's zone damage; the foam can ship without it.
- The rewind needs its own 3 s memory of places and health: today's shot history is 18 ticks (0.3 s) and stays as it is. A place that is gone or shut: the oldest of the 3 s that is still good (lead, 24 December; was: the newest), else no move.
- A repeated EMP: the time starts again, it doesn't add up (to be tested, GPT's check). Everything comes back at once when it ends.
- Bots walk into placed cover today, sandbags included. A way round it is its own piece of work.

# Cases to test, written before anything is built (22 December 2026)

On paper only, against main d9a44c17c. Nothing is built: all five choices are approved, and building still waits for the core gameplay work and the feature conditions, one feature at a time. Every case is **written, not played**. **Approved** means the case follows from the
owner's words; **proposed** means it's my reading, for the lead and GPT to agree or change.

**Settled by the owner at 21:49 UTC** ([MASTER](https://github.com/Dsoto1/splitters/blob/f12f38a941/docs/audits/gpt/MASTER.md), "Group 2 gameplay"): F12 (taking the dropped flag again), E18 (the big map), and rule 3's words: "Keep
the same flag after at least 3 s of continuous possession. A shorter carry drops it at the trigger. Never restore a lost flag." No question of these pages is open with the owner. "Proposed" rows stay proposed.

## Cases for choice 3: the flag

How time is counted. A second is 60 ticks, so 3 s is 180. In a tick, players move first, then mines act, then the flags are taken, returned and scored (`Match` step: `stepProjectiles`, later
`mode.step`). So the memory of 3 s ago is written at the end of each tick, after the flags. A flag taken in tick K is "held 3 s ago" for a mine that triggers in tick K + 180, and not in K + 179.

| # | Case | Expected | Basis |
|---|---|---|---|
| F1 | Taken 179 ticks before the mine triggers | It drops where the mine triggered; the player goes back without it | Approved |
| F2 | Taken exactly 180 ticks before | The player goes back with it | Approved ("at least 3 s") |
| F3 | Taken 181 ticks before, or long ago | The player goes back with it | Approved |
| F4 | Held for 3 s or more, lost since, not carrying now | The player goes back without it. The flag stays where it is: lying, home or with somebody else | Approved ("never restore") |
| F5 | Held 3 s ago, lost, taken again 1 s ago, even by the same player and the same flag | It drops. Losing it ends the carry; the new touch starts a new one from 0 | Approved ("continuous") |
| F6 | Passed to a teammate. There is no key for it: the carrier loses it and a teammate touches it | The teammate's own hold counts, from their own touch. The first carrier's time is never handed on | Approved ("continuous possession") |
| F7 | The first carrier steps on a mine while the teammate carries it | Only the first carrier moves; the teammate keeps the flag | Approved |
| F8 | Scored in between, then the mine | The point stays, the flag stays home, the player goes back without it | Approved |
| F9 | The mine at the scoring base, carrier for 3 s or more, stepped on before the touch that would score | Back with the flag, no point. The mine acts before scoring in the same tick | Proposed |
| F10 | The carrier's place 3 s ago is their own base and their own flag is home by now | It scores at once in the same tick, by today's rule | Proposed |
| F11 | The mine at the enemy flag's stand: taken and triggered at once | The flag drops there, lying (not home), with its usual return timer. A defender's touch sends it home, an attacker's takes it | Approved |
| F12 | As F11, but the rewind ends within 1.3 m of the dropped flag (the player hardly moved) | They don't get it in the same tick. Only they must leave the pickup radius once before they can take it again. No cooldown | Approved |
| F12a | They step out of the radius and straight back in | They take it on the first tick back inside | Approved |
| F12b | They stay inside, however long | They never get it that way | Approved |
| F12c | The rewind already ends outside the radius | Nothing more to leave: walking to it takes it at once | Approved |
| F12d | A teammate touches it, in the same tick too | Theirs at once, whatever the slot order | Approved |
| F12e | A defender touches it while the first carrier stands there | It goes home as today. Dropped at its stand, it then stands within that player's reach again: they must still leave once | The first part today's rule, the second proposed |
| F12f | A teammate took it and lost it again, right beside the first carrier, who hasn't left the radius since | They must still leave once; "left" is measured from wherever that flag now is | Proposed |
| F12g | They leave, take it again, and trigger a second mine 179 or 180 ticks after that touch | 179: it drops, and the radius counts again. 180: it goes back with them | Approved |
| F12h | They leave, take it again and score | It counts, with nothing left over for the next flag | Approved |
| F12i | They stand on the edge: 1.3 m level and 2 m in height, as a touch is measured today | Inside is inside for both: what lets you take it is what you must leave | Proposed |
| F13 | Dropped over the void or in lava | Home at once, as any drop today | Today's rule |
| F14 | No valid place to go back to, so no move | Nothing changes: position, health, ammunition and the flag stay as they are, on a short carry too. The flag isn't dropped and F12's rule doesn't start. A short cue and a sound say it failed; no trail | Approved, 22 December, 23:20 UTC |
| F15 | Died and came back within the 3 s | The memory begins again with each life: nobody goes back into a life that ended | Proposed |
| F16 | Two mines within 3 s | The second counts from the memory as it is. A carrier who kept the flag through the first is still carrying without a break; the rewind itself doesn't lengthen the carry | Proposed |
| F17 | Overtime's tie-break (time with the flag) | Time already counted stays | Proposed |
| F18 | Forts, which runs the same flags inside it | The same cases F1, F2 and F11 once more there | Proposed |
| F19 | The host leaves and another player's machine takes over | The checkpoint keeps scores and carry times, not flag places. The 3 s memory starts empty; with no memory there is no move (F14) | Proposed |

Each case with the slots both ways round, so the players' order never decides one.

## Cases for choice 5: the EMP's display

The match decides who is affected and until when, and tells only that player, as it does for the Counter-UAV today (`jm` in the player's own state). The screen only hides and shows.

| # | Case | Expected | Basis |
|---|---|---|---|
| E1 | An enemy is hit | Their minimap, hit markers and ammo count go; crosshair, health, armour, messages and score stay | Approved |
| E2 | A teammate, or the one who fired | Nothing on their screen changes | Approved ("only the affected enemy") |
| E3 | A gun without backup sights (Laser Rifle, Flak Cannon, Sawed-Off) and a scoped gun, aimed | Optic, scope and reticle exactly as without the EMP | Approved |
| E4 | A second EMP after 1 s | 3 s from the second: 4 s in all, not 6. No display comes back in between, not for one frame | Engineering (above) |
| E5 | Two EMPs in the same tick | 3 s | Engineering |
| E6 | The end: ticks 179, 180 and 181 | Hidden, then everything back in the same frame, the big map's markers too, never one by one | Approved |
| E7 | What comes back | The ammo count of now, after shots, a reload or a change of gun in between; no old hit marker; the minimap as the player had set it (off stays off, as in four-player split) | Proposed |
| E8 | Death during it | It ends with the life; the new life starts with all three | Proposed |
| E9 | The match or round ends | Ended | Proposed |
| E10 | Leaving, and joining another match or map | Nothing left over on the page or in the slot; whoever gets that slot next is not affected | Proposed |
| E11 | Split screen, one seat hit | Only that seat's part of the screen; the other seats unchanged | Approved ("only the affected") |
| E12 | A Counter-UAV at the same time | Each runs its own time; the EMP ending doesn't end the static, nor the other way round | Proposed |
| E13 | In a vehicle or on a turret | Its gun's rounds or heat use the same readout, so they go too | Proposed |
| E14 | An empty magazine meanwhile | Reloading, by itself or by key, works as always | Proposed |
| E15 | A bot is hit | Bots read no display, so nothing changes for them. To be said plainly on the weapon's page | Proposed |
| E16 | Reduce flashing on | The displays just go and return: no flicker, no static, no flash. A moment in the flicker check | CLAUDE.md |
| E17 | Someone watching the affected player | The watcher's own display stays whole | Proposed |
| E18 | The big map (M) opened meanwhile | It opens, with its fixed layout readable, and no live player markers | Approved |
| E18a | It is already open when the EMP hits | It stays open; the markers go in the same frame as the minimap | Approved |
| E18b | Closed and opened again half-way, several times | No marker at any opening, not for one frame. (Today the map draws again only when something on it changed: the hiding must count as a change) | Approved |
| E18c | Open when it ends | The markers come back in the same frame as the minimap, hit markers and ammo count | Approved |
| E18d | A teammate's big map, and the shooter's | Every marker as always, the affected player's too | Approved |
| E18e | Which markers are "live player markers" | Teammates, squadmates and the enemies a UAV shows. Also a ping that follows an enemy, and your own arrow, since it is a live marker as well | The first three approved, the last two proposed |
| E18f | Objectives, and pings on a place | They stay. An objective that a player carries (a flag) moves with them and so gives them away: its marker goes while it is carried | Proposed |
| E18g | Split screen's shared panel, one seat hit | It belongs to all seats: only the affected seat's own arrow goes | Proposed |
| E19 | Damage numbers, sights and scopes, the kill mark, the sound of a hit | Damage numbers, sights and scopes stay usable. The hit's sound stays. The kill mark is drawn by the hit marker itself, so it goes with it | Approved, the sound and the kill mark proposed |

## Cases for choice 1: Barrier Foam

Foam uses the sandbags' code (`deployCover`): a solid box, square to the shooter, which doesn't ask whose shot it is.

| # | Case | Expected | Basis |
|---|---|---|---|
| B1 | A shot from the owner's side, and the same from the enemy's; from the front and from behind | Stopped, and the foam loses the same health in all four | Approved |
| B2 | The owner shoots their own foam, a teammate's too | It stops the shot and takes the damage | Approved |
| B3 | 119 damage, then 1 more, from either side | Stands, then crumbles once, for everybody in the same tick | Approved, 120 is the starting value |
| B4 | Damage from both teams added up | One health for everybody | Approved |
| B5 | Every kind of shot: bullet, pellet, projectile, beam, blast, melee | None passes to whoever stands behind it, except where a gun goes through sandbags today | Proposed |
| B6 | A blast behind it | Hurts the foam as it hurts sandbags today (1.5 times); a player behind it as behind sandbags | Proposed |
| B7 | A teammate's only way out blocked (a corridor, a room with one door) | They can shoot it down with their own gun, or get over it if a 1 m sandbag wall can be got over there. To be tried on foot and with the slowest gun | Approved ("either team can destroy it"); the way over is to be measured |
| B8 | Two foams from one player, a third fired | The owner's oldest goes; nobody else's foam, sandbags or planted shield does | Engineering (above) |
| B9 | Many players' foam, sandbags and shields: more than 16 in all | The shared limit of 16 takes the oldest, as today | Today's rule |
| B10 | A doorway filled, open door | It may stand there, and both sides can break it. **As built (2026-12-23): a door that shuts by itself shuts through it, as it does through sandbags today;** left so (lead) | Built |
| B11 | A doorway with the door shut, foam against it | The door opens as it does against sandbags today; nobody is pushed into a wall | Proposed |
| B12 | A bomb site, a flag stand, the hill | It may stand there; flag, bomb and hill work with it beside or on the spot, or it doesn't set there. Which of the two: to be measured, nothing may become unreachable | Proposed |
| B13 | Foam on a start point | Nobody starts inside it. The start is put beside it or elsewhere, or the foam doesn't set there | Proposed |
| B14 | Foam right in front of a start point, enemy's or own | Whoever starts there can move and shoot at once and has another way or can break it | Proposed |
| B15 | It lands where somebody stands (friend, enemy, bot) | It doesn't set, and the charge comes back, as the sandbag does | Today's rule |
| B16 | It lands on a vehicle, a lift, a moving platform, over the void | Only where solid ground stands still under it, else the charge comes back | Proposed |
| B17 | The owner leaves or changes team | The foam stays as it is, for everybody | Proposed |
| B18 | A new round | All gone, as all placed cover today | Today's rule |
| B19 | Bots | They walk into it, as into sandbags today; the way round is separate work | Today's rule |

### B1 to B19 on the joined build (23 December 2026)

Main `d776f57f8` merged into the branch once (`8269be16a`). "Test" is a test in `packages/shared/test/barrierFoam.test.ts` (27, all pass) unless
another file is named; "page" is a real browser page of the built game, driven by a script and looked at: one player, two and four on one screen
(Rockfall Canyon), and three pages over a local hub (a host, a friend on each side of the wall).

| # | Result | How it was shown |
|---|---|---|
| B1 | Holds: 120 to 96 to 72, the same from either side, the same number on all three pages | Test "stops everybody's shots alike, from both sides, and loses the same"; page over the hub, a friend from behind, then from in front |
| B2 | Holds | The same test; page: one player shoots their own |
| B3 | Holds, gone on every page after the friend's last shot, one break sound on each | Test "stands with 1 health left and breaks with the next"; page over the hub |
| B4 | Holds | The same test |
| B5 | Holds: of 99 other weapons two reach somebody lying behind it, the same two as behind sandbags (Anti-Materiel Rifle, weakened as by sandbags; the Repulsion Cannon's push) | Test "no weapon in the game reaches somebody lying behind it" |
| B6 | Holds | Test "a blast hurts it one and a half times, as it does sandbags" |
| B7 | **Holds, with a limit that isn't the foam's.** Anybody gets over it with one jump. A knife breaks it in 1 s, every other main gun within 4 s at one pull of the trigger a second. Seven guns are stopped and take nothing off it: Crossbow, Flak Cannon, Nailgun, Flechette Launcher, Scorpio, Harpoon Bolter, Frost-Bore (the Oil Slicker and the Repulsion Cannon do no harm of this kind at all). Sandbags are the same today: what sticks to or bounces off a surface never damages it. Not changed; for the lead | Tests "can be climbed over by anybody" and "whoever is shut in behind it brings it down" |
| B8 | Holds; four players with three walls each: two of each are left | Test "a third takes away the shooter's oldest and nobody else's"; page: one, two and four players, and a friend over the hub |
| B9 | Holds | Test "one more than sixteen of everybody's cover" |
| B10 | As built: stands in an open doorway, shot down from either room; a door that shuts by itself shuts through it, as through sandbags | Test "in an open doorway it stands" |
| B11 | Holds | Test "against a shut door" |
| B12 | It may stand there: flag taken from either side, bomb planted and defused, hill held | Tests "on a flag's stand", "on a bomb site", "on a hill" |
| B13 | Doesn't set there, the charge comes back | Test "doesn't set on a start point" |
| B14 | Holds: twenty starts, each out within 4 s | Test "foam round the start points shuts nobody in" |
| B15 | Holds | Test "gives the charge back where somebody stands"; page: shot at a bot 4 m off, no wall, four charges |
| B16 | Holds. Beside a vehicle, or against its nose, it sets on the ground; neither is moved, and the vehicle drives off and over it as over sandbags | Tests "gives the charge back over the void and on what moves" and "coming up against a vehicle's nose"; page: three walls beside a parked buggy |
| B17 | Holds; after a change of team it still counts as one of its shooter's two | Tests "stays when its shooter leaves" and "stays when its shooter changes team" |
| B18 | Holds; nothing of it is drawn afterwards | Test "a new round"; pages over the hub: a match's end and the next map, the host's restart, the host's change of map |
| B19 | Holds | Test "a bot walks into it and is stopped" |

Pictures: `docs/verify/2026-12-23-barrier-foam/` (`screens.jpg` two and four players, `hub.jpg` host and friends, `person-vehicle.jpg`).

**Also shown on pages.** After 40 more walls the scene holds exactly the foam objects it held before. The pickup gives the cannon and its own
sound once. Each of the five sounds is asked for by its own id once for each thing that happens, one time for a shared screen (in one earlier hub run a
friend's page didn't ask for the shot's own sound, only for the wall's; not seen again in the last run). When the host leaves,
the friends play on: each cannon keeps its charges (1, 2 and 3 stayed 1, 2 and 3); walls that stood are gone, as sandbags are today, because
what a new host takes over from holds no placed cover. No page error in any of these runs.

**The flicker check** has a moment for it, `foam` in `flashing11`: three walls 2.3 m off in the dark, set as fast as one player can fire, each
crazed and shot to pieces within the same second. No flash at all, with Reduce flashing on or off; the whole flow passes.
`arsenal` (27 checks, the wall drawn and gone among them) and `warmvariants` pass too, each once with `CI=1`, on this machine.

**Seen, not changed.** When a new round on the same map clears a wall that stands, every page plays its break (sound and pieces) though nobody
shot it; sandbags break the same way.

**For the ear (GPT's note).** A shot striking the foam and the wall breaking must be easy to tell apart. The owner heard all five sounds and
accepted them as they are (23 December): nothing changes. Scripts can't judge this; if somebody mixes the two up in play, start here.

## Cases for the Rewind Mine and the bomb
Owner, 24 December 2026, 16:37 UTC (MASTER, REWIND-BOMB).

| # | Case | Expected | Basis |
|---|---|---|---|
| M1 | The bomb's carrier is sent back, even one who picked it up a tick ago | The bomb goes with them. The flag's 3 s don't apply | Approved |
| M2 | They lost the bomb within the 3 s | It isn't given back; it stays where it is | Approved |
| M3 | A bomb planted since | It and its timer stay as they are | Approved |
| M4 | Sent back while planting or defusing | It stops, also when they land on the same spot, or only higher or lower | Approved; the same-spot cases GPT's |
| M5 | Somebody else is defusing or planting | Theirs goes on | Follows from "that player's" |
| M6 | No free place, so no move | Bomb and progress stay as they were | Approved |
| M7 | A bot has taken over the player's place | As for the player: progress is kept until a rewind succeeds | GPT's test |

## Cases for choice 2: health and the place

| # | Case | Expected | Basis |
|---|---|---|---|
| R1 | 100 health 3 s ago, 40 now | Back there with 100 | Approved |
| R2 | An enemy wounded 1 s ago steps on it | Gets that health back | Approved, the known cost |
| R3 | 40 three seconds ago, healed to 100 since | Back there with 40 | Approved, the known cost |
| R4 | 1 health three seconds ago, 100 now | 1 health, alive: the mine itself never kills | Approved |
| R5 | The same health then and now | Only the place changes | Approved |
| R6 | Magazine, reserve and charges spent or picked up since | Exactly as now | Approved |
| R7 | A gun picked up, dropped or changed since; a reload under way | Weapons as now; the reload goes on | Proposed |
| R8 | Armour, shields, burning, slowing | As now. The owner's words name place and health only | Proposed |
| R9 | More health then than the player may have now | Up to today's most, not over it | Proposed |
| R10 | Whoever wounded them, and the player dies soon after | Kill and assist as the credit rules give them today; the rewind wipes nothing | Proposed |
| R11 | Its own layer, a teammate, an enemy | All three go back by the same rule | Approved (earlier) |
| R12 | Two players step on it in the same tick | Each back to their own place, whatever the slot order | Proposed |
| R13 | The place 3 s ago is now inside foam or sandbags | The oldest place in their 3 s that is still free, the one nearest to 3 s ago; the health is still that of 3 s ago. None: no move | Engineering (lead, 24 December; was: the newest) |
| R14 | A vehicle stands there now | The same | Engineering |
| R15 | A door has shut there since | The same: never inside the door. Behind it, on the other side, is allowed: they were there | Engineering, the last part proposed |
| R16 | Another player or a bot stands there now | The same: never one inside the other (a body is 0.8 m wide) | Engineering |
| R17 | The floor there has gone, or a lift has left | The same: never into the air | Engineering |
| R18 | No free place at all in their last 3 s | Nothing changes: position, health, ammunition and flag stay (a rewind happens whole or not at all). A short cue and a sound of its own, no trail | Approved, 22 December, 23:20 UTC |
| R19 | Alive for less than 3 s | Back to the start of this life, and its health | Proposed |
| R20 | In a vehicle, on a zipline, frozen in ice | It isn't triggered, as the Gravity Inverter isn't in a vehicle or in ice today; the zipline is mine | Proposed |
| R21 | In a vehicle 3 s ago, on foot now | The vehicle's place counts as not free while it stands there, then as R13; nobody is put back in a seat | Proposed |
| R22 | A place in a fire, or in a zone that hurts | Allowed: they stood there, and it burns them as it burns anyone | Proposed |

## Cases for choice 4: the EMP's targets

| # | Case | Expected | Basis |
|---|---|---|---|
| T1 | An enemy's, a teammate's and the shooter's own vehicle in reach | All three stop for 4 s | Approved |
| T2 | The same three turrets | All three off for 6 s | Approved |
| T3 | The same three mines: Proximity, Gravity Inverter, Rewind | Off, then arming again. None goes off or lifts anybody | Approved |
| T4 | Just inside and just outside the radius, 3 m uncharged and 6 m full | In: off. Out: nothing | Starting values |
| T5 | Vehicle: a second hit after 2 s, a third after 4 s | Off until 4 s after the last one (8 s in all, not 12), with no moment of running in between | Engineering (above) |
| T6 | Turret: the same | Off until 6 s after the last one | Engineering |
| T7 | A hit in the very tick the time ends | Off again without a tick of running or firing, whatever the order | Proposed |
| T8 | A teammate keeps their own team's tank off on purpose | It can be done, by the approved rule: 4 s for every charge spent. To be measured: how long one player can keep it up with a full gun | Approved, the known cost |
| T9 | A mine comes back | It arms again for its full arming time (1 s for the Rewind Mine), and only then can it go off | Approved ("rearm without detonating") |
| T10 | A second hit while it arms | The arming begins again; it doesn't add up | Engineering |
| T11 | Somebody stands on it while it is off | Nothing. If they still stand there when it is armed again, it goes off as any armed mine does today | Proposed |
| T12 | A Proximity Mine's own time runs out while it is off | Today that sets it off. Under an EMP it mustn't: its time waits | Follows from "without detonating"; how is proposed |
| T13 | A mine shot while it is off | It pops, as decided earlier for shot mines | Approved (earlier) |
| T14 | Whose mine it is afterwards | Still its layer's, with the same credit and side | Proposed |
| T15 | The driver gets out while it is off | They can get out at once; the vehicle stays off for the rest of its time | Proposed |
| T16 | Somebody gets in while it is off, friend or enemy | They can get in; it stays off for the rest, not from the start again | Proposed |
| T17 | The driver changes seats, or a gunner stays aboard | The time belongs to the vehicle, not to who sits in it. Its gun: off with it | Proposed |
| T18 | Hit while flying, in a jump or on a slope | It gets no drive, but moves on and falls as physics has it. Harm and credit as for a crash today | Proposed |
| T19 | A vehicle destroyed while off, then a new one | The new one runs | Proposed |
| T20 | An enemy driver in the reach | The vehicle 4 s; their own display 3 s (E1), each on its own time | Approved |
| T21 | A teammate driving | The vehicle stops, their display stays whole | Approved |
| T22 | A turret with a player at it, and an automatic one | Both off for 6 s; the player can let go | Approved, letting go proposed |
| T23 | The one who fired leaves meanwhile | The times run on | Proposed |
| T24 | A new round | Everything runs | Proposed |
