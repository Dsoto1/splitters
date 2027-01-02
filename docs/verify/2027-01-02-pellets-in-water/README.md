# PELLETS-IN-WATER

2 January 2027, `wip/pellets-in-water` off `wip/water-fight` 2ee64fb3b7. **Built and held for the owner's word.**

Until now only guns with a `ballistic` entry met the water. Shot, the mounted machine gun, sentries and the Gilded Pistol go the plain ray's way, which ignored it. They now follow the same sum as a round: 400 of energy a metre, spent at 60, damage falling with what is left.

## Damage a shot

Shooter and target 5 m apart and held still, aimed level, the given width of water between them, 12 shots a cell (sentry 86). The same rolls before and after.

| Gun | Energy, reach | Before, at any width | 0 m | 0.25 | 0.5 | 0.75 | 1 | 2 | 3 |
|---|---|---|---|---|---|---|---|---|---|
| Shotgun | 340, 0.70 m | 113.6 | 113.6 | 80 | 46.4 | 0 | 0 | 0 | 0 |
| Shotgun, second trigger | 340, 0.70 m | 164.2 | 164.2 | 115.5 | 66.8 | 0 | 0 | 0 | 0 |
| Sawed-Off | 340, 0.70 m | 128.4 | 128.4 | 90.4 | 52.4 | 0 | 0 | 0 | 0 |
| Auto Shotgun | 340, 0.70 m | 60.8 | 60.8 | 42.8 | 24.8 | 0 | 0 | 0 | 0 |
| Blunderbuss | 340, 0.70 m | 112.5 | 112.5 | 79.2 | 45.9 | 0 | 0 | 0 | 0 |
| Net Scattergun | 450, 0.98 m | 93.2 | 93.2 | 72.4 | 51.6 | 30.8 | 0 | 0 | 0 |
| Runebreaker | 340, 0.70 m | 93.6 | 93.6 | 65.9 | 38.2 | 0 | 0 | 0 | 0 |
| Volley Carbine | 340, 0.70 m | 66 | 66 | 46.5 | 27 | 0 | 0 | 0 | 0 |
| Volley Carbine, second trigger | 340, 0.70 m | 221.2 | 221.2 | 155.6 | 90 | 0 | 0 | 0 | 0 |
| Mounted machine gun | 1500, 3.60 m | 9.9 | 9.9 | 9.2 | 8.6 | 7.9 | 7.2 | 4.6 | 1.9 |
| Gilded Pistol | 450, 0.98 m | 999 | 999 | 775.9 | 552.8 | 329.7 | 0 | 0 | 0 |
| (Pistol, unchanged) | 450, 0.98 m | as today | 24 | 18.6 | 13.3 | 7.9 | 0 | 0 | 0 |
| (Rifle, unchanged) | 1200, 2.85 m | as today | 18 | 16.5 | 15 | 13.5 | 12 | 5.9 | 0 |
| Sentry | 400, 0.85 m | 7 | 7 | 5.2 | 3.5 | 1.7 | 0 | 0 | 0 |

Hits told of (so markers) go with the damage: as many as before up to the reach, none past it.

## Why these energies

- **Pellets 340:** a pellet is lighter than a pistol round (450) and round, so it gives out a little sooner: 0.70 m. One number for all shot; the guns differ on land, and damage here is a share of that.
- **Net Scattergun 450:** six heavy slugs, its own description; as far as a pistol round, 0.98 m.
- **Gilded Pistol 450:** a pocket pistol's cartridge. At the very end of its reach it still does 133: more than 100 health, though not full armour on top.
- **Sentry 400:** the submachine guns' number: 0.85 m.
- **Mounted machine gun 1500:** the LMG's: 3.6 m. The rifle's 1200 (2.85 m) would be the other choice.

## Left as they are

Beams, lightning, cold, force: Pulse Pistol, Laser Rifle, Railgun, Arc Caster, Freeze Ray, arc sentry, Nova 6, Laser Blaster, Laser Cutter, Lumen, Repulsion. Water takes nothing from them. A test fails if a new gun that hits at once is none of round, `waterEnergy` or named beam.

## Dry land

Everything the match says for 150 ticks, the whole arsenal (101 weapons, both triggers), at a body, a breakable box and a wall, at 4 and 14 m, on a map without water and on one with a pool elsewhere: **808 of 808 cases identical** to before.

## The shooter's own page

Every pellet ends within 5 cm of where the match has it: from the bank, under water, up out of it, and through 0.3 m of water onto a wall; ten triggers. Splash and marker come from the match's word as before.

## What it costs the host

Median time of one shot (microseconds), before to after, in separate runs:

| | Map without water | Water elsewhere | Through water |
|---|---|---|---|
| Shotgun, 10 pellets | 20.3 to 21.6 | 20 to 24.2 | 19.9 to 24.2 |
| Blunderbuss, 18 pellets | 32.6 to 33.4 | 32.2 to 39.3 | 32.1 to 38.7 |
| Mounted machine gun | 4.5 to 4.7 | 4.5 to 4.9 | 4.4 to 4.9 |

So up to 7 microseconds a blast on a map with one pool; the runs themselves differ by about 1. A map with many pools asks each of them.

## Bots

They still fire at someone they can't hurt: at a player held still with the head 1.5 m under, 4 m from the bank, one bot fired 102 blasts of the shotgun in 80 s for no damage. They already do so with the pistol (243 rounds, no damage). At 3.5 m under they hardly see them and didn't fire the shotgun. Nothing built; the fix would be to ask the same sum before firing.

## Not done

Not seen in a browser; no check run.
