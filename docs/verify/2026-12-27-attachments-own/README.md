# Attachments of our own, drafts (ATTACH-3, second pass)

The code is [attachments-own.patch](attachments-own.patch) (local commit b51190dcb, on main 14f1d45cb; the far levels in it are step 3, still being tested); the model files come from running
`node tools/content/attachments-own.mjs` and then `node tools/content/build.mjs` after it is applied.

27 December 2026, on main f6401ccbd. Two stocks, one compact scope and six charms, built in code by
`tools/content/attachments-own.mjs`, and five tints for guns. No slot, no unlock, no saved loadout, no menu: nothing in
the game reads them. **For the owner: [owner-sheet.jpg](owner-sheet.jpg)**, twelve pictures. Every piece on every trial gun:
[sheet.jpg](sheet.jpg). All pictures and times are drawn in software in this container, by the game's own model loading,
first-person arms and character hold (the sight and grip sheets).

## In a match: the lantern and the snow tint (fit, step 1)

Strips: [burst rifle on High](motion-high.jpg), [on Low](motion-low-burst_rifle.jpg), [smg on Low](motion-low-smg.jpg).
Left to right, row by row: standing, walking, sprinting, jumping, firing, reloading, firing while aiming, then the player
seen from the left (a trial camera; the game's own is behind). The High strip has no third-person sprint: the trial camera
lost the player there.

- **The lantern did touch, and was moved.** The second pass had measured the hold of the test page. In a match the arms
  hold the gun differently, and on the burst rifle the lantern went through the left wrist in every frame. The charms' seats on
  all five trial guns are new, chosen from hands recorded in a match; they hang ahead of the hand or beside the receiver
  instead of at the trigger guard. Drawn at 1.1 (smg), 1.2 (pistol), 1.4 (shotgun), 1.65 (burst rifle, sniper) times their size.
- **Tested, on Low, every 33 ms**, lantern against arms and gun: no contact. Middle-sized character, five guns, all the moves
  above. The largest and smallest characters: pistol, sniper and shotgun, standing, firing and reloading in both
  views; smg the same but for the third-person reload; burst rifle not run with them (the search for seats had it clear).
  On High the test did not find the first-person arms, so there only the pictures speak.
- **The snow tint read wrong on dark guns, and was mended.** The smg and shotgun came out dark grey: the tint worked from one
  brightness for all guns, and bare metal swallowed the colour. Now each gun has its own measured middle brightness (a table for
  101 weapons in the drafts file) and paint counts as paint, not metal. All five tints looked at on the smg and the burst rifle
  on Low; snow on WebGPU too (software adapter, smg, standing).

## In a match: stocks, scope, the other charms (fit, step 2)

All on Low, in software, one middle-sized character unless named. "Touching" means triangles crossing, tested every 33 ms.

**Stocks** ([strip](step2-stocks.jpg): standing, sprinting, reloading, firing while aiming, from the right; heavy on burst rifle,
smg, battle rifle, then light on burst rifle, machine pistol, smg, battle rifle).

- First person, eight guns, both stocks. Clear of the hands: smg, burst rifle, battle rifle, desert carbine. Marksman touches the
  arm less than its own stock does today (heavy 5 to 13 triangles, light 2 to 4, its own 13 to 15).
- **Three seats moved.** On the machine pistol the hand went through the stock; rifle and compact carbine grazed it. They
  were tested again standing, sprinting and aiming: with the light stock rifle and compact carbine are clear, with the heavy one a
  graze stays in single sprint frames (rifle 2 frames of 30, compact carbine 4). On the machine pistol the forearm brushes
  the butt's far side, hidden behind the gun. Their firing and reloading were tested before the move only; the machine pistol's reload was
  tested after it (the same brush).
- **The machine pistol takes the light stock only.** The heavy one's cheek piece stood right under its sights and hid what is
  around the target. On the other seven the sight line is as free as with the plain gun.
- Third person: the butt meets the shoulder and goes a little into the shirt, as the guns' own stocks do. Heavy goes deeper than the gun's
  own on rifle (153 against 116 triangles) and compact carbine (177 against 90), less on burst rifle and marksman (before the seats
  moved). It doesn't show in the pictures.

**Compact scope** ([old above new, aimed; three guns larger below](step2-scope.jpg)). On all 15 guns that take a 2x optic its
eyepiece stands at the optic's eye point (within 0.001 mm by calculation), with the same field of view and the same opening.
Where a gun's 2x sight line is higher, a small block fills the gap (`scope_riser`, 64 triangles). Its ring is thinner and
plainer than today's. Spread doesn't depend on any optic (read in the code, not measured).

- The first version's opening was a visible polygon of 28 sides. The rim has 64 now and the outer ring 48; it reads as round at 1280 x 720.
- **Tested on all 15, nothing of the gun or the arms shows inside the opening:** the held gun and the arms drawn in one flat colour and
  counted, 0 pixels, the outermost 3 pixels of the opening left out; today's optic the same. The first strip showed a brown piece at the lower
  right on revolving rifle, scorpion and smg. It did not come back. By its place and because it grew from one picture to the next it was most
  likely one of the range's own guns, which turn on their stands there; that is a conclusion, not seen.

**Charms** ([strip](step2-charms.jpg): tile, tower, idol, die, bell on burst rifle and smg). All six on all five guns, in
first and third person: no contact. The lantern on the burst rifle with the largest and the smallest character: no contact.
Not testable: aiming the sniper, whose gun isn't drawn then. Charms hang still.

**The smg's lantern in a long burst** ([45 frames, 1.5 s](step2-lantern-burst.jpg)): the flash washes over its cap, the
body shows in every frame. It stays where it is.

**Snow map and night map** ([strip](step2-maps.jpg): snow and forest tint, lantern): nothing glows. At night snow is by far
the easiest gun to see. **Two views** ([picture](step2-two-views.jpg)): both players' guns carry all pieces.

**Frame cost**, burst rifle with a 2x optic, separate page loads, two rounds (before the scope got its rounder rim, and before
the pieces became one mesh; step 3 measures again):

| | Low | Medium | High |
| --- | --- | --- | --- |
| Plain gun: draws / triangles | 230 / 291,212 | 359 / 621,197 | 453 / 929,059 |
| Snow tint | the same | the same | the same |
| Heavy stock, lantern, scope and tint | 232 / 287,693 | 361 / 617,678 | 453 and 456 / about 926,850 |
| Middle frame time, plain | 319 and 304 ms | 506 and 445 ms | 1,045 and 1,038 ms |
| Middle frame time, all pieces | 307 and 287 ms | 440 and 448 ms | 1,037 and 1,036 ms |

Two more draws on Low and Medium, fewer triangles (the gun's own stock is cut off), no more time than the rounds differ by
themselves. The two draws are looked at in step 3.

**An old fault, not from these pieces:** the plain burst rifle's magazine pokes through the left forearm as a small grey
triangle while walking and sprinting.

## The pieces

| Piece | Triangles near | Past 12 m | File |
| --- | --- | --- | --- |
| Light stock (cool grey tube, open frame) | 1,608 | 220 | 52 KB |
| Heavy stock (warm brown-grey body, cheek riser) | 2,022 | 212 | 61 KB |
| Compact scope (the 2x optic's eye point, view and reticle) | 2,748 | 144 | 68 KB |
| Cover plate for a cut gun, scaled to its opening | 120 | 8 | 6 KB |
| Riser block under the scope | 64 | 16 | 5 KB |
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
  along its slanted grip. Seen from the side, held, at the hip; and aimed with the heavy stock (in a match the machine pistol's sights proved not free enough: step 2).
- **Tints**: lacquer is dark and dull now; slate and snow are new. The tint adds no light: with the light at 12% the brightest
  parts of the gun read 82 of 255 untinted, 66 to 87 in four tints, 94 in snow. (Burst rifle, measured before the change of step 1; not measured again.)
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
- On the smg the lantern is small and hangs close to the muzzle flash. While aiming the burst rifle, its edge shows left of
  the gun, below the sight.
- The older sheets show the charms at their old seats.
- The pattern changes direction in a hard line where a surface turns from side to top; it reads as a paint edge.
- Snow is the brightest gun in the game; it hides a player on snow and shows them elsewhere.

## Not proven

- Step 2 ran on Low only. Lying down and a gun in a wall were not tried; the stocks were tested with the middle-sized
  character only.
- The cut works on the near gun only. A gun's own far model still has its old stock; the game must cut that too.
- The light levels hang on the drafts in the test page; the game's own attachments do not use such levels yet.
- WebGPU was seen on a software adapter only, on one gun.
- Seats exist for the trial guns only (`content/attachments-draft.json`).
