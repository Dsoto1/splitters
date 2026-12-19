# Measured bands for all 77 guns (2026-12-19)

The lane B weapons session, `wip/bot-weapon-bands`, from main 7a6df0c22. The lead split this out of `wip/bot-repulsion` on 2026-12-18 and picked it on 2026-12-19.

## What changed

Bots pick a gun partly by how fast it kills at the distance (`ttkEdge`, docs/BOTS.md "Weapon choice from the measurements"). The data is `packages/shared/src/bots/weaponBands.generated.ts`, written by `pnpm gun-report --json=docs/gunplay-audit.json --bands`. It was last made on 2026-12-10 and covered 34 of the 77 guns the sweep fires. The 43 guns added since then had none, so they scored 0, as if middling everywhere.

- **The sweep fires charge guns as bots do.** The Hyper Lumen fires as its trigger is let go. The lab held the trigger, so it never fired and measured null. It now holds the trigger as long as a bot charges at that distance (`botChargeTicks` in bots/aim.ts, the rule `AimModel.trigger` uses), then lets go.
- **A gun that kills at no distance is named, not tabled.** An all-null curve made `ttkEdge` -1 everywhere, so a bot never preferred the gun. The Oil Slicker was in the table like that. Such guns now go into `BOT_TTK_UNMEASURED` (Oil Slicker, Heart Taser, Repulsion Cannon; the Repulsion Cannon kills by shoving, which a flat lab can't show). Their hand-set `botRange` decides and their edge is 0.
- **One curve held: the Heavy Revolver** (below), in `HELD_BOT_CURVES` / `BOT_TTK_HELD`. A test pins that list to the one gun.
- **The result:** 74 guns measured, 3 named, 0 missing. Tests: `weaponBands.test.ts`, "measured bands for every gun". They failed on main.

No weapon stats, damage or player-facing rules changed.

## The Heavy Revolver (owner question)

Two owner directions meet here: the 2026-11-16 "clearer ranges" rule (pistols and revolvers keep their bots' band within 40 m) and G2a (0bba62d21, 2026-12-11: paced semi-automatic shots are true). Measured after G2a, the Revolver's band reaches 55 m, and its edge over the benchmark median is 22.5-55 m.

Body TTK (ms) at 5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 75, 100, 125, 150 m:

| | |
|---|---|
| 2026-12-10 (held) | 667, 667, 683, 700, 1050, 1400, 1417, 7833, 7867, null, null, null, null, null |
| measured now | 667, 667, 683, 700, 717, 733, 750, 767, 800, 1500, 1567, 1667, null, null |

At 40-50 m the Pistol takes 1.3-1.8 s and the Assault Rifle 0.6-0.75 s. Until the owner answers, the 12-10 curve is kept (lead, 2026-12-19, option (c)). HANDOFF and QUEUE "Waiting on the owner" carry the question.

## Other guns that measure off (for the lead; nothing tuned)

- **Lever-Action**, newly measured: 0.57-0.63 s from 5 to 75 m, 1.27 s at 125-150 m, about the Assault Rifle's pace and reach. Bots now carry it about twice as much (rounds 816 → 1344, kills 130 → 243 across the runs below), most in Sci-fi and Chaos, where it is one of the few long guns.
- **Bubble Blaster:** kills only out to 15 m and slowly (2.2-3.4 s), so `ttkEdge` scores it -1 at every distance. That is its measurement, not a gap. A bot uses it only when it has nothing else.
- **Blunderbuss:** one-shots at 5 m, nothing past it (0, then null).
- **Hyper Lumen:** 0.87 s up close, 0.62 s at 20-40 m, 1.02 s past 50 m. Bots charge only 20 % under 20 m, so a close kill takes two shots. That is the bots' charge rule (aim.ts), not the gun.

## Bots, before and after

`pnpm bot-report --check` (the scorecard: diamond_park and eagle_spires CTF, shingle_point KOTH, fernwood_moon TDM) held all 11 limits both times. Kills a minute 33.8 → 34.0; stuck a bot-minute 0.91 → 0.91; idle out of a fight 3.7 → 4.6 %; CTF captures 0.3 → 0.5 a match; scoped kills 4.8 → 2.0 (4 short matches, one seed: within the limits, not a trend).

Wider runs: TDM on shingle_point, cinder_foundry, halcyon_station and riot_junction, in the Standard, Military, Sci-fi and Chaos sets, seeds 1-2, 180 s (32 matches each side, `pnpm bot-report … --set=standard,military,scifi,chaos --seeds=1,2 --seconds=180`):

- kills 25.1 → 26.3 a minute; engagement distance 14.9 → 15.1 m; spawn deaths 0.1 → 0.1 %; between fights 14.9 → 14.7 s
- stuck 1.05 → 1.03 a bot-minute; idle out of a fight 6.4 → 5.9 %; failed searches 0 → 0
- weapon use spread 0.537 → 0.554 (more guns get used)

By set, kills 500 → 566 (Standard), 573 → 554 (Military), 539 → 557 (Sci-fi), 606 → 640 (Chaos).

Which guns bots fire, by set (bots' rounds and kills, before → after; guns under 40 rounds and 3 kills both ways left out):

| Set | gun | rounds before → after | kills before → after |
|---|---|---|---|
| standard | pistol | 4484 → 4869 | 152 → 168 |
| standard | rifle | 2149 → 2609 | 61 → 81 |
| standard | lmg | 1684 → 2009 | 7 → 23 |
| standard | smg | 1197 → 1318 | 48 → 52 |
| standard | burst_rifle | 1082 → 1312 | 18 → 37 |
| standard | lever_action | 309 → 403 | 53 → 56 |
| standard | marksman | 204 → 92 | 12 → 4 |
| standard | laser_blaster | 100 → 121 | 1 → 3 |
| standard | shotgun | 105 → 107 | 37 → 39 |
| standard | sniper | 71 → 107 | 22 → 28 |
| standard | revolver | 79 → 33 | 21 → 10 |
| standard | mount_mg | 46 → 12 | 1 → 1 |
| standard | auto_shotgun | 16 → 32 | 3 → 9 |
| standard | hand_cannon | 22 → 11 | 3 → 1 |
| standard | flintlock_pistol | 23 → 6 | 7 → 2 |
| standard | sawed_off | 2 → 8 | 2 → 3 |
| standard | frag | 0 → 0 | 19 → 30 |
| standard | rockets | 0 → 0 | 13 → 10 |
| standard | launcher | 0 → 0 | 5 → 2 |
| standard | plasma | 0 → 0 | 8 → 3 |
| standard | **all** | 11606 → 13050 | 500 → 566 |
| military | rifle | 12870 → 12772 | 474 → 410 |
| military | marksman | 638 → 703 | 44 → 56 |
| military | lmg | 241 → 133 | 0 → 2 |
| military | mount_mg | 152 → 134 | 1 → 0 |
| military | lever_action | 18 → 186 | 7 → 33 |
| military | squad_rifle | 43 → 158 | 4 → 4 |
| military | burst_rifle | 99 → 83 | 2 → 1 |
| military | pistol | 55 → 85 | 4 → 6 |
| military | desert_carbine | 51 → 57 | 5 → 4 |
| military | battle_rifle | 44 → 45 | 1 → 2 |
| military | scorpion_evo | 40 → 40 | 1 → 1 |
| military | jungle_carbine | 19 → 59 | 0 → 2 |
| military | m1_garand | 1 → 44 | 0 → 1 |
| military | shotgun | 16 → 7 | 9 → 5 |
| military | sawed_off | 0 → 8 | 0 → 4 |
| military | frag | 0 → 0 | 11 → 7 |
| military | heat_rpg | 0 → 0 | 0 → 6 |
| military | rockets | 0 → 0 | 4 → 0 |
| military | barrel | 0 → 0 | 0 → 4 |
| military | **all** | 14311 → 14560 | 573 → 554 |
| scifi | laser_rifle | 973 → 870 | 11 → 9 |
| scifi | pulse_pistol | 628 → 576 | 30 → 24 |
| scifi | nova6 | 488 → 402 | 12 → 12 |
| scifi | railgun | 439 → 419 | 93 → 78 |
| scifi | mount_mg | 278 → 380 | 1 → 2 |
| scifi | lever_action | 209 → 370 | 30 → 78 |
| scifi | arc_caster | 6 → 49 | 0 → 2 |
| scifi | revolver | 18 → 7 | 8 → 1 |
| scifi | flintlock_pistol | 5 → 0 | 4 → 0 |
| scifi | vortex | 0 → 0 | 12 → 12 |
| scifi | spear | 0 → 0 | 4 → 2 |
| scifi | knife | 0 → 0 | 16 → 13 |
| scifi | blaster_x42 | 0 → 0 | 9 → 15 |
| scifi | sticky | 0 → 0 | 18 → 18 |
| scifi | barrel | 0 → 0 | 3 → 1 |
| scifi | plasma | 0 → 0 | 284 → 288 |
| scifi | **all** | 3048 → 3090 | 539 → 557 |
| chaos | pistol | 5373 → 4917 | 212 → 160 |
| chaos | mount_mg | 445 → 329 | 6 → 1 |
| chaos | lever_action | 280 → 385 | 40 → 76 |
| chaos | freeze_ray | 301 → 352 | 1 → 0 |
| chaos | runebreaker | 138 → 233 | 50 → 76 |
| chaos | laser_blaster | 171 → 148 | 7 → 2 |
| chaos | gilded_pistol | 46 → 51 | 8 → 17 |
| chaos | revolver | 49 → 23 | 16 → 9 |
| chaos | oil_slicker | 8 → 62 | 3 → 25 |
| chaos | flintlock_pistol | 13 → 6 | 4 → 2 |
| chaos | singularity | 0 → 0 | 12 → 7 |
| chaos | sheep | 0 → 0 | 26 → 21 |
| chaos | nailgun | 0 → 0 | 54 → 52 |
| chaos | cluster | 0 → 0 | 5 → 10 |
| chaos | swarm | 0 → 0 | 109 → 135 |
| chaos | hornet | 0 → 0 | 3 → 0 |
| chaos | holy | 0 → 0 | 12 → 12 |
| chaos | blast_rockets | 0 → 0 | 21 → 20 |
| chaos | goo_gun | 0 → 0 | 0 → 3 |
| chaos | flak | 0 → 0 | 9 → 1 |
| chaos | barrel | 0 → 0 | 2 → 5 |
| chaos | **all** | 6825 → 6506 | 606 → 640 |
