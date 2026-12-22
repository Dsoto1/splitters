# The full bot scorecard on main 4032b904c (lane B core-feel, 22 Dec 2026)

**All 20 limits held.** 368 matches on 75 maps, seeds 1 and 2, 180 s each, no local changes.

- Run: `pnpm bot-report --suite=all --seeds=1,2 --seconds=180 --shard=k/4 --quiet --json=sk.json` (k = 0 to 3), then `--judge` on the four.
- Raw rows, as bot-report writes them: branch `proto/scorecard-4032b904c`, `docs/core-feel/2026-12-22-scorecard/s0..s3.json.gz`
  (1.5 MB, so kept off main; the branch never merges). Match rows by map, mode, set and seed; tickMs, tickP95 and thinkMs measure the
  machine.
- Main has since changed `maps/st_johns.json` (ec1602666, 60af06c91): St. Jasper's rows here are the older map's.
- King of the hill's "idle out of a fight" (limit 8.00%), the nightly's trouble last week, is 5.6% here.

## Bot scorecard (nightly): 368 matches, 75 maps

| Mode | matches | failed searches | no-route idle | idle out of a fight | frozen | stuck a bot-min | going to the goal | coverage /min | spawn deaths | kills /min | two routes | busiest route | two ways | busiest way | cover in fights | scoped kills (from spots) | think ms | objective |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| all | 368 | 0.22% | 0.12% | 7.2% | 1.2% | 1.38 | 31.2% | 26.5% | 1.3% | 29.8 | 85% | 60% | 76% | 66% | 19.1% | 6.0 (0.1) | 1.00 | captures 0.3, takes 1.2, returns 0.6 a match; hill held 67.7%, contested 6.3%; plants 0.0, defuses 0.0 a match; rescues 0.0 a match; pieces built 1 a match |
| core.ctf | 76 | 0.00% | 0.00% | 4.3% | 0.7% | 1.48 | 30.7% | 25.3% | 1.2% | 36.0 | 90% | 54% | 91% | 57% | 21.4% | 6.3 (0.1) | 1.26 | captures 1.4, takes 5.9, returns 2.8 a match |
| core.koth | 94 | 0.02% | 0.03% | 5.6% | 1.2% | 1.82 | 31.2% | 24.9% | 1.2% | 42.5 | 81% | 64% | 66% | 71% | 4.7% | 8.5 (0.0) | 1.07 | hill held 67.7%, contested 6.3% |
| core.bomb | 22 | 0.00% | 0.00% | 13.0% | 1.9% | 0.73 | 36.3% | 17.0% | 1.0% | 10.2 | 80% | 63% | 77% | 68% | 37.8% | 2.6 (0.1) | 1.69 | plants 0.7, defuses 0.1 a match; rounds 1.5 a match, 86 s each |
| core.hostage | 10 | 0.00% | 0.00% | 11.4% | 2.0% | 0.76 | 29.5% | 19.0% | 0.0% | 9.5 | 56% | 70% | 60% | 74% | 44.1% | 2.2 (0.0) | 0.92 | rescues 1.7 a match; rounds 2.0 a match, 73 s each |
| core.elim | 16 | 0.32% | 0.00% | 7.4% | 1.5% | 0.65 | - | 28.5% | 16.1% | 18.9 | 100% | 43% | 95% | 51% | 25.2% | 3.2 (0.3) | 0.75 | rounds 3.5 a match, 37 s each |
| core.forts | 4 | 0.00% | 0.00% | 39.5% | 3.6% | 2.16 | 18.3% | 12.4% | 0.0% | 1.9 | 100% | 51% | 20% | 88% | 17.0% | 0.0 (0.0) | 0.73 | captures 0.0, takes 0.3, returns 0.3 a match; pieces built 77 a match |
| core.tdm | 146 | 1.11% | 0.28% | 7.6% | 1.3% | 1.22 | - | 30.2% | 0.3% | 24.8 | 90% | 57% | 86% | 62% | 26.3% | 5.4 (0.1) | 0.75 | - |

### Kills by weapon, per weapon set

| Weapon set | matches | kills | kills by weapon (bots, most first) | set weapons and grenades without a kill |
|---|---|---|---|---|
| Standard | 192 | 15915 | Pistol 7581, Assault Rifle 1448, Lever-Action 1231, Submachine Gun 918, Shotgun 795, Burst Rifle 604, Frag Grenade 478, Sniper Rifle 381, Heavy Revolver 299, Sawed-Off 268, Laser Blaster 263, Rocket Launcher 215, Marksman Rifle 213, Knife 205, Spin Gun 196, Auto Shotgun 120, Railgun 108, Flintlock Pistol 94, Gilded Pistol 85, Spear 80, Plasma Rifle 61, Grenade Launcher 60, Hand Cannon 46, Mounted Rockets 40, Mounted MG 29, Katana 13, roadkill 12, Nailgun 11, barrel 10, Dynamite 6, wreck 6, Airstrike Flare 5, Ammo Box Kit 5, Pulse Pistol 5, Tank Cannon 5, Laser Rifle 4, Machine Pistol 4, Zulu Shield 4, Flare Gun 3, Battle Axe 2, Disc Launcher 1, Speeder Blasters 1 | as placed |
| Military | 78 | 6612 | Assault Rifle 5258, Marksman Rifle 645, Lever-Action 354, Shotgun 58, Pistol 57, Frag Grenade 49, Squad Rifle 35, Sawed-Off 22, Rocket Launcher 19, Jungle Carbine 15, Auto Shotgun 10, barrel 10, Heat-Seeker 10, Burst Rifle 9, Spin Gun 6, Mounted MG 6, roadkill 6, Sniper Rifle 6, Desert Carbine 5, M1 Garand 4, Knife 3, Submachine Gun 3, Twin-Shot Rifle 3, wreck 3, Ammo Box Kit 2, Battle Axe 2, Battle Rifle 2, Speeder Blasters 2, Airstrike Flare 1, APC9 1, Compact Carbine 1, Katana 1, P90 1, Heavy Revolver 1, Scimitar 1, Scorpion EVO 1 | Machine Pistol, Woodland SMG, Amarillo, Grenade Launcher, Hand Cannon, Covert Pistol, Duty Pistol, Micro Uzi, Riot Shield, Proximity Mine |
| Sci-fi | 50 | 4115 | Plasma Rifle 2247, Railgun 754, Lever-Action 279, Pulse Pistol 207, Knife 161, Blaster X-42 100, Nova 6 87, Laser Rifle 66, Sticky Grenade 42, Gravity Grenade 40, Mounted MG 32, Spear 22, Heavy Revolver 14, Katana 11, roadkill 10, Flintlock Pistol 9, Guided Rocket 7, Laser Blaster 6, Mounted Rockets 6, wreck 4, Arc Caster 3, Pistol 3, barrel 1, Scimitar 1, Speeder Blasters 1, Tank Cannon 1, Zulu Shield 1 | Disc Launcher, Singularity Cannon |
| Medieval | 12 | 2048 | Spear 1390, Lever-Action 214, Knife 198, Heavy Revolver 63, Crossbow 56, Flintlock Pistol 33, Laser Blaster 27, Holy Bomb 22, Incendiary 18, Katana 9, Battle Axe 7, Scimitar 5, Zulu Shield 3, Gladius 2, Gladiator Shield 1 | every one got kills |
| Chaos | 18 | 1330 | Pistol 431, Swarm Launcher 241, Runebreaker 177, Nailgun 126, Lever-Action 97, Blast Rockets 48, Oil Slicker 44, Gilded Pistol 39, Laser Blaster 18, Singularity Cannon 12, Spear 12, Flak Cannon 10, Heavy Revolver 10, Sheep 10, Cluster Bomb 9, barrel 8, Goo Gun 6, Holy Bomb 6, Katana 6, Knife 6, Flintlock Pistol 4, Freeze Ray 4, Acid Blaster 2, Flare Gun 2, Hornet 2 | Baseball Bat, Heart Seeker |
| Mixed bag | 18 | 1589 | Lever-Action 177, Pistol 149, Flechette Launcher 74, Vector SSG 71, Anti-Materiel Rifle 66, Stormvolt Blaster 57, Sniper Rifle 54, Squad Rifle 52, Twin-Shot Rifle 48, Desert Carbine 47, Nova 6 43, Blaster X-42 37, Compact Carbine 36, Heat-Seeker 33, Hyper Lumen Rifle X 32, Net-Slug Scattergun 30, Hunting Rifle 29, Railgun 28, Spin Gun 27, P90 27, Obsidian Rifle 26, Rocket Launcher 26, Laser Cutter 25, Battle Rifle 23, Sawed-Off 21, Runebreaker 20, APC9 19, Crossbow 19, M1 Garand 19, Plasma Rifle 19, Scorpion EVO 18, Jungle Carbine 17, Submachine Gun 17, Revolving Rifle 14, Burst Rifle 13, Scorpio 12, Siege Culverin 12, Arc Caster 10, Blast Rockets 10, Disc Launcher 9, Nailgun 9, Amarillo 7, Guided Rocket 7, Heavy Revolver 7, Swarm Launcher 7, Auto Shotgun 6, Laser Blaster 6, Marksman Rifle 5, Shotgun 5, Singularity Cannon 5, Deck-Sweeper 5, Flintlock Pistol 4, Sheep 4, Sticky Grenade 4, Woodland SMG 4, Blunderbuss 3, Cluster Bomb 3, Flak Cannon 3, Knife 3, Oil Slicker 3, Bamboo Rockets 2, Dynamite 2, Holy Bomb 2, Grenade Launcher 2, Repulsion Cannon 2, Assault Rifle 2, roadkill 2, Airstrike Flare 1, Acid Blaster 1, Dragon Pistol 1, Duty Pistol 1, Freeze Ray 1, Frost-Bore 1, Incendiary 1, Gas Grenade 1, Gravity Grenade 1 | Pulse Pistol, Hand Cannon, Gilded Pistol, Flare Gun, Machine Pistol, Laser Rifle, Goo Gun, Spear, Battle Axe, Hornet, Katana, Scimitar, Baseball Bat, Heart Seeker, Gladiator Shield, Riot Shield, Zulu Shield, Gladius, Covert Pistol, Micro Uzi, Harpoon Bolter, Frag Grenade, Proximity Mine |

Every limit held (20 measures, bot-limits.json).
