# Attachments of our own, drafts (ATTACH-3, step 1)

The work itself is the branch `wip/attachments-3` (commit fcb16dba3). Until that branch is pushed, `attachments-own.patch` here holds it
without the model files: apply it to main f6401ccbd and run `node tools/content/attachments-own.mjs` to make them.

27 December 2026, on main f6401ccbd. Two stocks, one compact scope and six charms, built in code by
`tools/content/attachments-own.mjs`. No slot, no unlock, no saved loadout, no menu: nothing in the game reads them.
Pictures: [sheet.jpg](sheet.jpg), drawn in software in this container, by the game's own model loading, first-person
arms and character hold (the sight and grip sheets).

## The pieces

| Piece | Triangles | File | Notes |
| --- | --- | --- | --- |
| Light stock | 1,608 | 44 KB | a tube, an open frame, a slim pad |
| Heavy stock | 2,022 | 54 KB | a solid body, a cheek riser, a deep pad |
| Compact scope | 1,952 | 45 KB | same eye point as the 2x optic, so its view and chevron reticle work as they are |
| Charms: split brass tile, red tower, jade idol, lucky die, paper lantern, brass bell | 562 to 2,028 | 16 to 61 KB | hang still from a brass stud |

Today's attachments, for comparison: 2,996 to 5,434 triangles, 133 to 304 KB, three pictures of 256 to 512 px.
Ours: one mesh, one material, two pictures of 32 px. Each has a `_plain` copy. Recorded in the content provenance as our
own (`content/attachments-own.lock.json`).

## Which guns can take a stock

All 80 hand-held guns, looked at from the side in their models.

**Takes it as it is: 4.** smg, machine_pistol, woodland_smg (all three tried), arena_disc (not tried; a launcher).

**Would need its own stock cut off: 22.** Their stock sits on a tube, a hinge or a clean joint. burst_rifle and
desert_carbine (both tried: one straight cut, hidden by the new stock's collar), rifle, battle_rifle, compact_carbine,
twin_rifle, marksman, amarillo, plasma, launcher, nova6, scorpion_evo, apc9, micro_uzi, jungle_carbine, lumen,
barrier_foam, emp, disc_launcher, bubble_blaster, oil_slicker, swarm. Only the two tried are proven; battle_rifle
(a tall joint, 11 cm) and rifle would also need a cover plate.

**Never: 54.**
- Handguns (14): pistol, pulse_pistol, hand_cannon, gilded_pistol, flare_gun, freeze_ray, revolver, flintlock_pistol,
  laser_blaster, hornet, heart_taser, covert_pistol, duty_pistol, dragon_pistol.
- Stock and grip are one piece (22): shotgun, sniper, sawed_off, auto_shotgun, lever_action, runebreaker, crossbow,
  m1_garand, squad_rifle, hunting_rifle, vector_ssg, anti_materiel, revolving_rifle, blunderbuss, net_scattergun,
  siege_culverin, scorpio_carbine, harpoon_bolter, volley_carbine, obsidian_rifle, bamboo_rockets, frost_bore.
- The body itself reaches the shoulder (12): laser_rifle, flak, railgun, goo_gun, nailgun, singularity, arc_caster,
  blaster_x42, p90, laser_cutter, flechette_launcher, stormvolt.
- Shoulder tubes (4): rockets, guided, blast_rockets, heat_rpg. No place for one (2): lmg, repulsion.

**What it means.** The first group is small. A stock slot is worth it only together with the cut: then 9 of the guns that
have attachment slots today could take one (smg, machine_pistol, woodland_smg, rifle, burst_rifle, battle_rifle,
desert_carbine, compact_carbine, marksman). The cut is about 50 lines, done once as a gun loads; no second gun model.

## Camos

- The plain copies cover only the attachments, the knife and the building tool. **No gun has one**, so they do not carry a
  camo for a gun.
- They are not needed for it. The trial recolours a gun as it is drawn: the gun's own picture gives light, dark, seams and
  wear, the tint gives the colour, and one shared pattern is laid on along the gun's axes, across the seams of its picture.
- Texture memory: one 128 px pattern for all guns, about 87 KB on the graphics card. Painting a new 512 px picture for each
  gun and tint would take about 1.3 MB each.
- Three tints on the burst rifle: sand (plain), forest and lacquer (with the pattern). The same way would tint the
  attachments too, so their plain copies could go. Attachments and sights stay in their own colours in the trial.

## Flaws I see

- In first person on the woodland_smg neither stock shows: it lies behind the eye. Aimed, the view cuts into the heavy
  one's front end; that gun needs a shorter seat or no stock.
- The two stocks and the scope are near-black on near-black guns; from a few metres only their outline tells them apart.
- Charms are small in play: about as tall as a thumb in first person, hidden by the arms from most sides on others.
- The die and the idol read best. The split tile hangs edge-on to the player's own eye, so its split shows only to others;
  it should be turned a quarter. The lantern and the tower lose their detail at playing size.
- On a dark gun a tint is much brighter than the metal it replaces; lacquer is loud beside red teams.
- The compact scope is seated on five guns at its own height. Of the 15 guns that take a 2x optic, 9 sit at that height
  and 6 need a riser of 2 to 15 mm, not built.

## Not proven

- Nothing was tried in a match: no recoil, reload, sprint, lying down, or stock in a wall.
- The tint's code is for WebGL only; the WebGPU version is not written. Its cost per frame was not measured.
- No lower level of detail: other players' copies would draw all triangles at any distance.
- Seats exist for the trial guns only (`content/attachments-draft.json`).
