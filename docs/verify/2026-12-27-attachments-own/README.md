# Attachments of our own, drafts (ATTACH-3, second pass)

The code is [attachments-own.patch](attachments-own.patch) (local commit 005d47595); the model files come from running
`node tools/content/attachments-own.mjs` and then `node tools/content/build.mjs` after it is applied.

27 December 2026, on main f6401ccbd. Two stocks, one compact scope and six charms, built in code by
`tools/content/attachments-own.mjs`, and five tints for guns. No slot, no unlock, no saved loadout, no menu: nothing in
the game reads them. **For the owner: [owner-sheet.jpg](owner-sheet.jpg)**, twelve pictures. Every piece on every trial gun:
[sheet.jpg](sheet.jpg). All pictures and times are drawn in software in this container, by the game's own model loading,
first-person arms and character hold (the sight and grip sheets).

## The pieces

| Piece | Triangles near | Past 12 m | File |
| --- | --- | --- | --- |
| Light stock (cool grey tube, open frame) | 1,608 | 220 | 52 KB |
| Heavy stock (warm brown-grey body, cheek riser) | 2,022 | 212 | 61 KB |
| Compact scope (the 2x optic's eye point, view and reticle) | 1,952 | 144 | 51 KB |
| Cover plate for a cut gun, scaled to its opening | 120 | 8 | 6 KB |
| Charms: tile 562, tower 684, lantern 1,036, die 1,172, bell 1,260, idol 1,942 | as named | not drawn | 16 to 56 KB |

Today's attachments, for comparison: 2,996 to 5,434 triangles, 133 to 304 KB, three pictures of 256 to 512 px. Ours: one
material, two small pictures. Recorded in the content provenance as our own (`content/attachments-own.lock.json`).

**24 players, each with the heavy stock, plate, scope and the heaviest charm:** about 145,000 triangles if all stand
within 12 m, about 8,700 if all stand further off. 12 m is where the guns change to their own lighter model.
The change was seen working: full at 10 m, light at 14 m, same size and outline through a strong zoom.

## The second pass

- **Charms** are 1.4 times larger on every gun, the tile faces the player, the tower has two roofs and the lantern four
  ribs. Larger, they did cut into fingers on four of the five guns (and one into a gun), which the pictures did not show. New hanging
  points: tested triangle by triangle in the first-person hold, none of the 30 pairs touches a hand or the gun.
- **Stocks and scope** are lighter, with worn edges; light is cool, heavy is warm.
- **The cut** works on all six guns that need it. rifle, battle_rifle and compact_carbine get the cover plate; marksman is cut
  along its slanted grip. Seen from the side, held, at the hip; and aimed with the heavy stock, sights free on all eight.
- **Tints**: lacquer is dark and dull now; slate and snow are new. The tint adds no light: with the light at 12% the brightest
  parts of the gun read 82 of 255 untinted, 66 to 87 in four tints, 94 in snow.
- **WebGPU**: the tint is written for both renderers, and looks the same in both here.
- **Cost, ten tinted rifles in view**, each figure from its own page load, three loads each: untinted 76 to 77 ms a frame,
  with a pattern 81 to 83 ms. A plain tint measured the same as none (before the last small shader change, not measured again).
  Software numbers at 960 x 600; they show the proportion, not what a player's card needs.

## Which guns can take a stock

All 80 hand-held guns, looked at from the side in their models.

**Takes it as it is: 4.** smg, machine_pistol, woodland_smg (all three tried), arena_disc (not tried; a launcher).

**Would need its own stock cut off: 22.** Their stock sits on a tube, a hinge or a clean joint. burst_rifle and
desert_carbine (both tried: one straight cut, hidden by the new stock's collar), rifle, battle_rifle, compact_carbine,
twin_rifle, marksman, amarillo, plasma, launcher, nova6, scorpion_evo, apc9, micro_uzi, jungle_carbine, lumen,
barrier_foam, emp, disc_launcher, bubble_blaster, oil_slicker, swarm. The six on the list below are proven; the other 16 are
not tried.

**Never: 54.**
- Handguns (14): pistol, pulse_pistol, hand_cannon, gilded_pistol, flare_gun, freeze_ray, revolver, flintlock_pistol,
  laser_blaster, hornet, heart_taser, covert_pistol, duty_pistol, dragon_pistol.
- Stock and grip are one piece (22): shotgun, sniper, sawed_off, auto_shotgun, lever_action, runebreaker, crossbow,
  m1_garand, squad_rifle, hunting_rifle, vector_ssg, anti_materiel, revolving_rifle, blunderbuss, net_scattergun,
  siege_culverin, scorpio_carbine, harpoon_bolter, volley_carbine, obsidian_rifle, bamboo_rockets, frost_bore.
- The body itself reaches the shoulder (12): laser_rifle, flak, railgun, goo_gun, nailgun, singularity, arc_caster,
  blaster_x42, p90, laser_cutter, flechette_launcher, stormvolt.
- Shoulder tubes (4): rockets, guided, blast_rockets, heat_rpg. No place for one (2): lmg, repulsion.

**The list: 8 guns.** smg, machine_pistol, rifle, burst_rifle, battle_rifle, desert_carbine, compact_carbine, marksman.
woodland_smg left it: its stock lies behind the player's eye.

## Camos

- The plain copies cover only the attachments, the knife and the building tool. **No gun has one**, so they do not carry a
  camo for a gun.
- They are not needed for it. The trial recolours a gun as it is drawn: the gun's own picture gives light, dark, seams and
  wear, the tint gives the colour, and one shared pattern is laid on along the gun's axes, across the seams of its picture.
- Texture memory: one 128 px pattern for all guns, about 87 KB on the graphics card. Painting a new 512 px picture for each
  gun and tint would take about 1.3 MB each.
- Five tints on the burst rifle: sand and slate (plain), forest, lacquer and snow (with the pattern). The same way would
  tint the attachments too, so their plain copies could go. In the trial they stay in their own colours.

## Flaws I see

- In first person a stock runs out of the picture at the lower right; its frame or panel shows mostly to others.
- The lantern hangs over the top of the trigger guard on some guns in the side view; it does not touch.
- On the pistol and the smg the charm hangs before the player's own hand and is partly lost against it.
- The pattern changes direction in a hard line where a surface turns from side to top; it reads as a paint edge.
- Snow is the brightest gun in the game; it hides a player on snow and shows them elsewhere.
- Of the 15 guns that take a 2x optic, 9 fit the scope's height; 6 need a riser of 2 to 15 mm, not built.

## Not proven

- Nothing was tried in a match: no recoil, reload, sprint, lying down, or stock in a wall. A hand that moves in a reload
  may still meet a charm. The test of hands and charms covers the first-person hold, not the hold others see.
- The cut works on the near gun only. A gun's own far model still has its old stock; the game must cut that too.
- The light levels hang on the drafts in the test page; the game's own attachments do not use such levels yet.
- WebGPU was seen on a software adapter only, on one gun.
- Seats exist for the trial guns only (`content/attachments-draft.json`).
