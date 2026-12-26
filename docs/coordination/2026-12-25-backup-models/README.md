# Backup models of weapons and vehicles: what the two old packs still do

25 December 2026, Architecture session, for lane B's lead. This page is the list from before the work; what was built since is in [BUILT.md](BUILT.md).
Read on main `811eeb23c` (content tables resolved by a script; loader read), and counted on a build of it: Iron Tide in software Chromium.

## In short

- **46 files** of the two old packs are left among weapons and vehicles: 32 guns, 3 turrets, 2 grenades, 9 vehicles; 4.88 MB on the site.
- **A normal match loads one of them: the Skyfighter**, on High and on Low. The other 45 (4.68 MB) are fetched by no match unless a file of ours fails.
- **Two old models are seen in every match all the same, as pictures:** a kill with the tank's cannon or the speeder's guns shows the old tank or the old speeder in the kill feed.
- **The stand-ins do harm as they work today.** Once one is in, the right model doesn't come back in that match, even when the line does. A vehicle without a stand-in does come back.
- **Proposal: no new models.** One small shape built in code for guns and one for vehicles, and the right model asked for again.

## When a stand-in is used

There is one rule, in `packages/client/src/content/models.ts`, `load()`; the match, MapMaker, the menu's hero and the portraits all go through it.

1. The file is asked for up to three times: at once, 1.5 s and 5 s later.
2. All three failed: the stand-in named in `content/weapons/*.json` (`view.fallback`), `content/vehicles/*.json` (`fallback`) or `content/throwables.json` is loaded **under the right model's name**, and kept there.
3. The stand-in fails too: whoever needs the model asks again after 10, 30 and 60 s (`madeLater`), then leaves it out until something asks afresh.

| Question | Answer |
|---|---|
| Low graphics | No difference: the same files (run below) |
| First frame, before our file is in | No stand-in: nothing is drawn until the file comes |
| MapMaker | Same loader, so only after a refusal. Read, not played |
| Armory | Its own list: the sharp copy, everyone's copy, then the stand-in (`frontend/armory.ts`). Read, not played |
| A sharper copy in your own hands | Falls back to everyone's copy of the same gun, then to the stand-in |
| An older page | Asks for the old name only after its own file failed. If the old file is gone by then, it goes on to step 3 |
| Attachments, optics | No stand-in, no old file. One that fails is left off |

## Counted on the build

Iron Tide, 14 vehicles and turrets standing; requests for files under `models/`. The refusals were made in the browser.

| Run | Files asked for | Old ones | What one sees |
|---|---|---|---|
| Normal, High | 66 | 1 (Skyfighter) | all right |
| Normal, Low | 63 | 1 (Skyfighter) | all right |
| Ours refused, High | 92 | 27 | all 14 mounts and the gun drawn, by stand-ins |
| Both refused, High | 91 | 27 | none of the 14 mounts, no gun in the hands |
| Ours and the Skyfighter refused, all let through again after 110 s | 92 | 27 | **about 60 s after the line was back: the Skyfighter had returned by itself; every gun, the tripod gun and the seven other vehicle models were still stand-ins** (by the code they stay so to the end of the match) |

In the pictures of the third and fifth run the rifle's stand-in is much larger than our rifle, nearly black, covers a good part of the right half of the view, and the hand doesn't hold it.

## The 46 files

"Ours" below means the model the game draws today: the owner's own Meshy models or community CC0 ones. Every row has one except the Skyfighter. **No stand-in made by us exists for any of them.**

### Vehicles (9)

| Old file | Triangles | Bytes | Stands in for | If it were gone |
|---|---|---|---|---|
| `skyfighter.glb` | 3,512 | 207,452 | **is the model itself**, no stand-in | no fighter; proposal in `docs/verify/2026-12-25-skyfighter/` |
| `tank.glb` | 6,544 | 474,332 | `tank_wwii.glb`; also named as the tank cannon's model (its picture) | nothing drawn, still solid |
| `speeder.glb` | 4,530 | 237,976 | `cyber_fang.glb`; also named as the speeder guns' model (its picture; the gunship and Skyfighter fire them too) | same |
| `armored_rover.glb` | 2,476 | 242,684 | `dust_runner.glb` | same |
| `dropship.glb` | 2,642 | 187,812 | `hover_carrier.glb` (two vehicle ids) | same |
| `gun_jeep.glb` | 2,082 | 179,028 | `recon_jeep.glb` | same |
| `hauler.glb` | 748 | 93,392 | `ironbound_hauler.glb` | same |
| `gunship.glb` | 380 | 25,544 | `sky_cruiser.glb` | same |
| `hover_bike.glb` | 280 | 19,708 | `tnr_hover_bike.glb` | same |

Already without any stand-in: airplane, snow sled, troop buggy, troop truck, supply buggy, and the turrets as placed things. Three turret models (tripod gun, arc cannon, sentry) get one all the same, because a weapon names the same model.

### Turrets (3) and grenades (2)

| Old file | Triangles | Bytes | Stands in for |
|---|---|---|---|
| `turrets/mg.glb` | 876 | 49,400 | mounted machine gun |
| `turrets/rocket.glb` | 576 | 37,160 | mounted rockets, arc sentry |
| `turrets/sentry.glb` | 576 | 37,156 | sentry gun |
| `projectiles/frag.glb` | 884 | 30,328 | the frag grenade's second stand-in (its first, `guns/frag.glb`, isn't from the old packs); written in `weaponTable.ts` |
| `projectiles/grenade.glb` | 884 | 30,328 | **nothing: no weapon, no code names it** |

The toxic grenade's stand-in isn't from the old packs; the other 13 throwables have none.

### Guns and blades (32 files, stand-ins for 89 weapons)

| Old file in `weapons/` | Triangles | Bytes | Stands in for |
|---|---|---|---|
| `knife` | 240 | 19,888 | knife, battle axe, katana, bat, gladius, scimitar, and four shields (riot, space, zulu, gladiator) |
| `marksman` | 1,722 | 127,160 | marksman, crossbow, lever action, harpoon bolter, revolving rifle, scorpio carbine, hunting rifle, nova6 |
| `rifle` | 1,256 | 93,032 | rifle, m1 garand, obsidian rifle, jungle and desert carbine, battle and squad rifle |
| `smg` | 1,164 | 86,372 | smg, compact carbine, scorpion evo, amarillo, woodland smg, p90, apc9 |
| `pistol` | 1,040 | 78,068 | pistol, covert, dragon and duty pistol |
| `pulse_pistol` | 1,689 | 54,280 | pulse pistol, heart taser, laser blaster, hornet |
| `rockets` | 3,334 | 94,920 | rockets, blast rockets, guided, heat rpg |
| `shotgun` | 1,270 | 94,052 | shotgun, runebreaker, net scattergun, volley carbine |
| `plasma` | 2,274 | 64,856 | plasma, repulsion, blaster x42 |
| `sniper` | 1,382 | 102,680 | sniper, vector ssg, anti-materiel |
| `arc_caster` | 3,537 | 96,760 | arc caster, stormvolt |
| `burst_rifle` | 2,782 | 202,304 | burst rifle, twin rifle |
| `disc_launcher` | 2,922 | 108,488 | disc launcher, arena disc |
| `flak` | 2,818 | 84,352 | flak, frost bore |
| `flare_gun` | 2,614 | 87,528 | flare gun, grapple |
| `gilded_pistol` | 1,320 | 97,068 | gilded pistol, flintlock pistol |
| `laser_rifle` | 3,187 | 102,872 | laser rifle, laser cutter |
| `launcher` | 1,979 | 70,096 | launcher, bamboo rockets |
| `machine_pistol` | 1,566 | 115,348 | machine pistol, micro uzi |
| `nailgun` | 1,978 | 71,400 | nailgun, flechette launcher |
| `railgun` | 2,530 | 82,616 | railgun, lumen |
| `revolver` | 1,046 | 77,344 | revolver, siege culverin |
| `sawed_off` | 956 | 72,012 | sawed-off, blunderbuss |
| `auto_shotgun` | 978 | 73,020 | itself only |
| `bubble_blaster` | 2,820 | 89,208 | itself only |
| `freeze_ray` | 2,348 | 69,984 | itself only |
| `goo_gun` | 2,706 | 82,128 | itself only |
| `hand_cannon` | 1,252 | 92,760 | itself only |
| `lmg` | 1,372 | 100,772 | itself only |
| `oil_slicker` | 4,093 | 103,956 | itself only |
| `singularity` | 4,901 | 141,136 | itself only |
| `swarm` | 4,898 | 194,948 | itself only |

Five weapons stand on boxes built in code already and need nothing: medkit, medi beam, spear, builder, foam cannon (`procedural/…` in `models.ts`).

## Proposed order

Sizes are estimates from reading, not from building. Weapons and perf own most of these files.

| | Step | Takes out | Cost |
|---|---|---|---|
| 1 | Delete `projectiles/grenade.glb` with its lines in the lists | 1 file | XS |
| 2 | Tank cannon and speeder guns name our tank and our speeder; their two small pictures taken again. **The only step a player sees in every match** | the two old pictures | XS: two JSON lines, two pictures, the generated tables |
| 3 | The Skyfighter, once the owner has chosen | 1 file | S, proposal stands |
| 4 | **Guns, turrets, frag:** one shape in code for all, laid out by the weapon's own `hold` (grip, support, shoulder), which every weapon has, so the hands fit; blades and shields a second one. No file, so it can't fail | 36 files, 3.19 MB | S to M: the shape, 93 weapon lines and one in `weaponTable.ts`, the content check, tests |
| 5 | **Vehicles:** one block hull from the vehicle's own boxes, in its team colour; it also serves the vehicles that have no stand-in today | 8 files, 1.46 MB (`tank`, `speeder` need step 2 first) | S to M |
| 6 | **The right model comes back:** after a stand-in the file is asked for again, as already happens for the Skyfighter, and the drawn copy is changed | nothing | S to M; before or with 4, since weapons and vehicles share the loader. This one mends a fault |

**What I'd not do:** build 40-odd models of our own that are seen only when a download has failed three times.
**The cheap alternative** to 4 to 6: take the stand-ins out and add nothing. The right model then returns by itself, but until then the hands are empty and a vehicle is invisible though solid, for at least 16 s after the first refusal.

**Tests that ask for a stand-in from the old list today:** `mechanics.test.ts` (every weapon), `dropshipCarrier.test.ts` (the dropship's by name). `weaponModels.test.ts` and `menuFirstLoad.test.ts` follow the tables; the two resolved fixtures (weapons, vehicles) have to be made again.

**Older pages:** nothing has to wait a release. An older page asks for these files only after its own file failed three times, and without them it tries again later. For the Skyfighter the name stays, only the content changes.

## Not proven

- MapMaker, the Armory and an older page: read in the code, not played.
- A half-loaded or damaged file; only refused ones were tried.
- One map, one kind of match. That no other map loads an old file follows from the tables: every weapon, throwable and vehicle was resolved.
- Characters, creatures, props, sounds and fonts of the old packs weren't looked at here.
