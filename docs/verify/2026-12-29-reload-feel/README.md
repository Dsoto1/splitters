# Reloads you can follow: panel and sounds (RELOAD-FEEL, 2026-12-29)

Branch `wip/reload-feel`, from 922d7c1b8. Reload speeds, balance numbers and what goes over the network are unchanged;
the rules are in docs/GUNPLAY_SPEC.md ("Reload stages") and docs/AUDIO.md ("A reload, stage by stage").

## Pictures, today beside new

The values were put into the panel by hand, so both versions show the same moment (the "empty" rows: a new magazine on
its way in). They come from a browser drawing without a graphics card.

- `sheet1.png`: one view and two. `sheet2.png`: three and four. `sheet3.png`: phone held sideways and upright.
- Upright, the game shows "Turn your phone sideways" over everything, before and after; the panel lies dimmed below it.
- `grey.png`: the small panel of four views, in colour and in grey.

A real reload was also followed in the browser (pistol, 6 of 12 fired, R): 6 / 24, then 1 / 29 with the magazine out,
then 12 / 18, the bar with it, and clear at the end.

## The recording

`reload-today-and-new.ogg`, 44 s, today's first and then the new one. It is mixed from the game's own sound files at the
moments the game's code asks for them, not recorded from the speakers: no room echo, no captions. Raised or lowered as a
whole only.

| Starts at | Scene | Which | What sounds (seconds from the key) |
|---|---|---|---|
| 0:00.0 | Rifle, rounds left | today | start 0.00, finish 1.40 |
| 0:04.3 | | new | start 0.00, magazine in 0.98, cloth 1.40 |
| 0:08.5 | Rifle, empty | today | start 0.00, finish 1.80 |
| 0:13.2 | | new | start 0.00, magazine in 1.27, bolt 1.42, finish 1.80 |
| 0:17.9 | Shotgun, four shells | today | start 0.00, finish 1.63 |
| 0:22.4 | | new | start 0.00, shells 0.53 / 0.83 / 1.13 / 1.43, finish 1.63 |
| 0:26.9 | A pair of pistols | today | both starts 0.00, finishes 1.13 and 2.27 |
| 0:32.0 | | new | first gun 0.00, in 0.73, cloth 1.13; second gun 1.13, in 1.87, cloth 2.27 |
| 0:37.1 | Rifle, broken off by a sprint | today | start 0.00, the finish at the break-off 0.75 |
| 0:40.8 | | new | start 0.00, nothing more |

Loudest 50 ms of each scene: today -18.8 to -18.9 dB; new -18.9 to -19.0 dB, the broken-off one -28.9 dB. There are new
sounds where there was silence, none louder than today's loudest. **Nobody has listened to it yet; that is the owner's.**

## By weapon

| Sounds | Weapons |
|---|---|
| Magazine, slide when empty | Pistol, Submachine Gun, Compact Carbine, Woodland SMG, Amarillo, Covert Pistol, Duty Pistol, Scorpion EVO, P90, APC9, Dragon Pistol |
| Magazine, bolt when empty | Assault Rifle, Sniper Rifle, Battle Rifle, Desert Carbine, Twin-Shot Rifle, Jungle Carbine, M1 Garand, Squad Rifle, Hunting Rifle, Vector SSG, Anti-Materiel Rifle |
| Shell by shell | Shotgun, Heavy Revolver, Battle Axe (its barrel), Lever-Action, Runebreaker, Revolving Rifle, Net-Slug Scattergun |
| As today: start and finish | Grenade Launcher, Rocket Launcher, Plasma Rifle, Pulse Pistol, Hand Cannon, Gilded Pistol, Flare Gun, Machine Pistol, Burst Rifle, Marksman Rifle, Sawed-Off, Auto Shotgun, Flak Cannon, Railgun, Disc Launcher, Acid Blaster, Goo Gun, Oil Slicker, Spin Gun, Nailgun, Swarm Launcher, Guided Rocket, Singularity Cannon, Blast Rockets, Nova 6, Flintlock Pistol, Crossbow, Blaster X-42, Hornet, Heart Seeker, Heat-Seeker, Micro Uzi, Flechette Launcher, Blunderbuss, Siege Culverin, Scorpio, Harpoon Bolter, Deck-Sweeper, Obsidian Rifle, Bamboo Rockets, Frost-Bore |

Hand Cannon, Machine Pistol, Burst Rifle, Marksman Rifle, Auto Shotgun and Micro Uzi do have magazines, but
no reload stages of their own in their data: they are ready the moment the load is in, so only the finish is left to sound.
Giving them stages would change when they can fire, which this work doesn't touch.
