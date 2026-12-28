# Attachments of our own, drafts (ATTACH-3, second pass)

The code is [attachments-own.patch](attachments-own.patch) (local commit 16f322e5f, on main fdd842334); the model files come from running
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

## Far models, characters, lying down, walls (fit, step 3)

28 December 2026. Everything here ran in software in this container.

**The far model.** On another player's gun the attachments are now one mesh with a far version of their own (heavy stock,
scope and charm: 5,806 triangles near, 356 far, the charm left out). The gun's far model is cut like its near one
(burst rifle: 9,751 near, 2,000 far). Both change in the same frame: at 14 m going away, at 10.2 m coming back. The burst
rifle was stepped from 9 to 16 m and back in 142 steps, and gun and attachments never stood at different levels.

[step3-near-far.jpg](step3-near-far.jpg): near left, far right, both at 12.2 m through a long lens. Burst rifle, rifle /
marksman rifle, compact carbine / battle rifle, desert carbine / submachine gun, machine pistol (light stock). Size and
colour hold; the charm goes. The figures lean differently because their animation ran on between the two pictures. **The
stock itself shows only on the burst rifle and the submachine gun; the body hides it on the other six.**

**The game does not do this by itself yet.** Outside crowds of 24 and more it draws every held gun at full detail at any
distance. Two small changes in `game/view.ts` and `game/attachments.ts` turn it on. They are not in the patch, but beside
it as the trial used them: [far-levels-wiring.diff](far-levels-wiring.diff).

**Cost.** Burst rifle, seven bots in a row, a fresh page each. Today: the plain gun as the game draws it. Kit: heavy
stock, compact scope, lantern, snow tint, far models on. More than one number: one per run.

| | today, draws | kit, draws | today, triangles | kit, triangles |
|---|---|---|---|---|
| Low, own gun | 230 | 230 | 291,212 | 288,489 |
| Medium, own gun | 359 | 359 | 621,197 | 618,474 |
| High, own gun | 453 | 453 | 929,059 | 926,336 |
| Low, row at 6 m | 248 / 248 | 248 / 251 / 253 | 436,113 / 436,183 | 435,880 / 435,888 / 456,131 |
| Low, row at 20 m | 245 / 245 | 245 / 248 / 247 | 374,243 / 374,313 | 281,603 / 281,611 / 303,630 |
| Medium, row at 6 m | 391 / 390 | 385 / 390 | 903,643 / 903,661 | 882,557 / 887,545 |
| Medium, row at 20 m | 386 / 385 | 385 / 385 | 781,597 / 781,619 | 618,101 / 618,833 |
| High, row at 6 m | 504 / 507 | 497 / 500 | 1,398,362 / 1,381,157 | 1,345,221 / 1,331,403 |
| High, row at 20 m | 508 / 509 | 499 / 501 | 1,238,563 / 1,235,000 | 980,671 / 980,731 |

- Scaled back on the way: the attachments cast a shadow of their own, 7 more draws and about 40,000 more triangles in the
  Medium row at 6 m. They cast none now. The Medium and High rows above are after that; the own-gun rows and Low are
  from before it.
- Low stands up to 5 draws above today in some runs, and one run at each distance has about 20,000 triangles more than
  the others. The plain gun with only its far model on did the same at 6 m, so I take it for the scene (a body at another
  level), but I did not trace it.
- In the Medium 6 m run with 385 draws one bot held another gun, so the 390 run is the fairer one.
- Times lie within the scatter between runs.
- Without any attachment, the far model alone saves about 45,000 triangles on Low, 109,000 on Medium and 210,000 on High
  in the row at 20 m (one run each on Medium and High, two on Low). See High in the row at 6 m:
  [step3-row-high.jpg](step3-row-high.jpg), kit left, today right.

**Largest and smallest character** ([step3-characters.jpg](step3-characters.jpg)): large armoured one and small otter from
the side. In reading order, armoured then otter: heavy stock on rifle, battle rifle, compact carbine, submachine gun and
marksman rifle, then light stock on rifle, submachine gun and machine pistol. The butt sits at the shoulder on both; it
ends inside the armour's shoulder plates and a little inside the otter's shirt. In first person the marksman rifle's
stock touches the arm: up to 25 triangles on the armoured one, 17 on the otter. On the armoured one the heavy stock also touches on
the compact carbine (7) and, while sprinting, on the battle rifle (20). The other combinations touch nothing.

**Lying down and crouched** ([step3-lying-down.jpg](step3-lying-down.jpg)): each row own view lying, heavy lying, light
lying, heavy crouched; rifle, marksman rifle, battle rifle, submachine gun. No gun sits lower than without a stock (28 to
75 mm over the floor). In first person the marksman rifle touches the arm in up to 7 triangles, the compact carbine
crouched in 2, the rifle and machine pistol in the first frames only (up to 4).

**Near a wall.** Measured, not tried at a wall. A body keeps 400 mm from a wall. The furthest a butt reaches behind the
body's middle is 205 mm (submachine gun, heavy stock, standing armoured one), so a wall behind is not reached. In front nothing
changes: the muzzle is where it was, and the game does not pull a gun back at a wall, with or without attachments.

**Tests.** On main fdd842334: 40 unit test files that name the changed code, 302 passed and 1 skipped; client types,
`build.mjs --check` and `attachments-own.mjs --check` clean. The pictures and costs were taken before that merge.

## For step 4: slots, unlocks, saved loadouts (a proposal, nothing built)

A player's picks for optics and attachments are already one list, which is sent, shown to others and kept with the
account. New slots are new entries in it, and today's picks stay as they are. Files it would touch:

- `content/attachments.json`, `tools/content/attachments.mjs`: slots stock, charm and finish, their pieces and guns.
- `content/optics.json`: the compact scope as one more optic.
- `packages/shared/src/sim/attachments.ts`, `sim/opticChoice.ts`, `net/clientMessages.ts`, and the generated tables.
- `packages/client/src/game/attachments.ts`, `game/opticHousing.ts`, `game/view.ts`, and the draft code moved out of
  `tools/draftPieces.ts`.
- Tests: `packages/shared/test/attachments`, `opticChoice`; `packages/client/test/optics`, `gunsmithData`.

To settle first:

- A gun holds three attachments today. Stock, charm and finish should not use those up; I propose a count of their own.
- The list holds 64 entries and a longer one is refused whole. With three more slots a full collection can pass that.
- A host that does not know the new slots drops them, so they show only once the host runs the new version.
- Unlocks: I have not looked at how these would be earned.
- The Armory and Gunsmith pages (lane A) need to show the new slots, the finish swatches and which guns take which stock.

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

- Real graphics hardware: every picture and time is software. WebGPU was seen on a software adapter only, on one gun.
- Costs were measured on the burst rifle only. The change between near and far was stepped through on that gun only; the
  others were seen once near and once far.
- The stock's far version is hidden by the body in six of the eight pairs.
- The missing shadow was looked at in the row at 6 m on High, not close up.
- Nobody stood at a wall with a stock; the numbers above are measured from the body's middle.
- The far-model wiring is a trial, not in the patch, and was not run on the main the patch now stands on.
- Seats exist for the trial guns only (`content/attachments-draft.json`).
