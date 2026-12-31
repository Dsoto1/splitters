# Attachments that fit their guns

The owner, 2026-12-10: "the weapon attachments need a lot of work for the weapons they are being used for... the extended
magazine needs to be removed as a model, it can be left as a feature and maybe some other way of indicating that on the
magazine that exists on the weapon that's getting the upgrade. many sights are way too large or not properly aligned or
attached properly." Their answers: show an extended magazine by drawing the gun's own magazine 30-40 % longer where it can
be cut out cleanly; a gun whose magazine can't shows nothing extra.

## How it was checked

- **Pictures.** `node tools/content/attach-pictures.mjs http://127.0.0.1:<dev port> <out> [prefix]` (the client's dev
  server, `?mode=sights`) draws every gun bare and with every attachment it can take: each sight aimed and from the side,
  close side/top/rear views of the mount; each muzzle, grip, side-rail and magazine attachment from the side, top and front.
  Before: `docs/pictures/attach-audit-<gun>.jpg`; after: `docs/pictures/attach-fit-<gun>.jpg` (same rows, same views).
- **Measures.** `node tools/content/attach-audit.mjs [--json F]` measures each gun × attachment from the model (a 1 mm
  height map of the gun's top and bottom, `tools/content/gun-top.mjs`) and gives a verdict:
  - a sight: *too big* (its body wider than the gun's top under it: more than 1.9× for a red dot or a 2× tube, 2.4× for a
    holographic box, 2.2× for a scope model), *off-centre* (its middle over 1.5 mm off the middle of the top under it),
    *floating* (under a quarter of its foot within 1.5 mm of the gun), *sunk* (the gun over 3 mm into its body), *wrong
    place* (over a fifth of its foot over nothing);
  - a muzzle device: *off-centre* (over 2 mm off the barrel's middle measured at the muzzle; across only where the piece
    there isn't round, a pistol's slide or a front sight block), *too small* (narrower than a round barrel it ends), *too
    big* (over 3.2× it);
  - grips (top against the handguard's underside), side-rail light and laser, magazine: touching, not inside the gun.

## What was wrong (before), 177 gun × attachment pairs

82 not right: **44 of the 73 gun × sight pairs** (94 findings: too big 29, floating 20, wrong place 20, off-centre 22,
sunk 3) and **38 of the 56 gun × muzzle pairs** (off-centre 35, too small 12); grips (24), side rail (20) and magazines
(4) measured clean. The pictures add what the measure doesn't flag: the
Desert Carbine's (and other guns') rail light and laser stood clear of the handguard, ahead of it.

The causes, found in the pictures and the numbers:
- **One size for every gun.** A sight's size came from the gun's length (x0.85 for short guns up to x1.2), not from what it
  sits on: a 46-61 mm wide red dot or holographic box on 12-17 mm tops (APC9, Assault Rifle, pistols, Sawed-Off, Shotgun).
- **x = 0 is not the gun's middle** on several models: the Assault Rifle's receiver and barrel stand 9-10 mm left of it,
  the M1 Garand 13, Runebreaker 12, Squad Rifle 8, Acid Blaster 9, Jungle Carbine 7. The sights and muzzle devices sat at 0.
- **Seated on a point, not a footprint.** The fit found the highest point under the sight's middle line, so a sight could
  stand on the APC9's rear sight (floating 3 mm over its rail) or on a nub, its foot hanging off the side of a narrow top.
- **The holographic sight's foot was as wide as its body**, so on a narrow top most of it hung in the air.
- **Muzzle devices at the hand-set muzzle point**, which on the Burst Rifle stood 14.5 mm over the barrel and on others a
  few mm to the side.

## The fix, as a system

- **Sight size from the gun's top** (`tools/content/optics.mjs` `sightScale`): 1.5× the width of the top under the sight,
  over the 39 mm reference body, kept within its class (a handgun 0.55-0.75, a long gun 0.6-1.1). A long gun's sight then
  grows in steps only as far as the eye needs to come to it past the gun's rear and the window needs to be usable at full
  aim (`eyeSuits`: the eye at most 0.45 m off, the window at least 0.105 of the screen's height); a handgun's only for the
  window. That is why the narrowest tops (APC9 14 mm, Sawed-Off 12 mm) still carry a sight about 2× their width: smaller
  and its window is too small to aim through.
- **Seated on the top's middle** (`fitMount`, and `seatMount` for hand-set mounts): the sight's x is the middle of the top
  under its foot, its height the highest point under the whole footprint (not under one line), and a place only counts
  when at least 45 % of the foot touches the gun and at most 15 % of it is over nothing.
- **Low on the gun** (lead review, 2026-12-10: "handgun red dots stand on a tall mast", "a pole under a scope reads as
  broken"): a red dot's glass and a 2x tube come down from their kinds' heights to the lowest the gun allows
  (`lowestRise`, written as `mount.rise` per kind): the tube a plate's or a riser's height over the gun under it, and only
  as long as nothing of the gun ahead or behind stands in the window or in the line through it and the eye can still come
  to it; a long gun's lowered glasses come back up a millimetre at a time before its sight grows. Most red dots now sit at
  0.026 (was 0.034), most 2x tubes at 0.025 (was 0.04); the APC9's red dot and Laser Rifle's stay up (the gun's rear sight
  would stand in the window). Risers are solid blocks as wide as the clamp: under a red dot's tube along its length, under
  a 2x one block from ring to ring.
- **A handgun's red dot is a plate sight** (`mount.plate`, `opticHousing.ts` `plateParts`): a low base on the slide, the
  body behind the window, a hood with sides leaning in round the window, like an RMR, its window's middle 2.1 cm (scale 1)
  over the slide; the aim comes down with it (the eye is on the glass's middle).
- **The holographic sight stands on a rail clamp** (`opticHousing.ts` `FRAME_FOOT`, 26 mm wide, as long as the body) with
  its body above it, like a real one, so it reads as clamped on a narrow rail.
- **Muzzle devices on the barrel's middle** measured at the muzzle (`gun-top.mjs` `muzzleCentre`: the piece of the model
  nearest the muzzle point in a 12 mm slab; its middle across, and up and down where it is round), and a device narrower
  than a round barrel's end is drawn as wide (its length kept: `bore` in the muzzle slot), so a flash hider doesn't look
  like a pin stuck in the model's own brake.
- **Rail light and laser on the handguard**: 3 cm ahead of the support hand (never closer than 8 cm to the muzzle),
  against the handguard's side in a narrow band, so a wider part ahead of it doesn't hold it off.
- **The support hand on a front handle** (owner, 2026-12-30: the hand cupped the handguard behind a fitted foregrip, by
  the magazine). An underbarrel kind that is a handle says so in content/attachments.json: `hand` is the handle's middle,
  `foregrip` the knuckles' lean down it (degrees its foot stands back of its top; less than a steep one's own, or the wrist
  bends) and half its thickness (across, along). A gun with a front
  handle of its own says the same in its hold (`view.hold.foregrip`: the Submachine Gun, the Rocket and Swarm Launchers, the flak gun). The hand is then a fist from the
  gun's left, the knuckles down the handle, in first person, third person and for creatures (`fistHand`, `fistPalm`,
  `fistWrap` in characterAnimator.ts). It never slides off the handle: a short arm's shoulder comes forward, then the
  stock comes back into the shoulder. On a bare long gun the hand slides back only while all of it stays clear of the
  magazine (`Guard.clear`, guardUnderside.ts); past that only when the stock, pulled back as far as it goes, still leaves
  it out of reach. Pictures: `/?mode=grips`, `__grips.fit('foregrip')`.
  Where the forearm comes at the handle from the side or below, the fist turns round the handle and tips on it by what the
  wrist would bend past 49 degrees (`fistToward`, `fistArm`), at most 60 degrees round and 29 up; the turn is the arm's own, kept from pose to pose and
  eased (`easeTurn`), so the arm is solved once a pose and the hand doesn't twitch with each step; fingers a rig bends
  sideways are levelled round the handle (`levelFingers`). The whole roster, measured and listed: docs/verify/2026-12-31-grips-roster.
- **No hand corrections.** The hand-set scope mounts (Battle Rifle, Sniper Rifle) are kept: the Battle Rifle's scope stands
  4.5 mm right of its rail's middle (the model's barrel is 4.5 mm left of x = 0), but moving it moves the scope's eyepiece,
  which the weapon file's `view.optic` pins (content/weapons, left for a weapons change of its own).

After: 16 of 177 pairs still flagged (10 sight pairs, 6 muzzle pairs) (sights too big 6, sunk 6, wrong place 2, floating 1, off-centre 1; muzzles too
small 6). What they are:
- APC9 (red dot, holographic, 2×), Sawed-Off (red dot): *too big* against a 12-14 mm top, kept for the window (above).
- Holographic sight *sunk* 3.5-10 mm on the APC9, Acid Blaster, Freeze Ray, Laser Rifle, Shotgun: the gun's own rear sight
  or top detail stands inside the box's body behind its window (the clamp sits on the rail; the window stays clear, see
  the aimed pictures).
- Battle Rifle's and Sniper Rifle's scopes: a scope is wider than its rail (*too big*); the Sniper's measure finds no flat
  top under the scope's rings (its rail is two short ridges), so it reads *floating* and *wrong place*: the pictures show
  the rings on the receiver.
- Muzzles *too small* on the Desert Carbine and Sniper Rifle (0.96-0.97: rounding) and the Woodland SMG (its barrel
  measured 17 mm where the device is placed, 26 mm a few mm further back).

## The extended magazine

The separate magazine model (`guns/att_ext_mag.glb` and its `_plain` copy) is gone from the game, the content tables and
the provenance. The attachment stays as it was: the magazine slot, ×1.5 rounds, reload ×1.2, its unlock and its place in
the Armory and the loadout. It is shown on the gun's own magazine, drawn 45 % longer (`grow: 0.45` in; 35 % at first, too little to see at play
size, lead review 2026-12-10;
content/attachments.json):

- `tools/content/gun-top.mjs` `magazineCut` cuts the magazine out of the model: from the magazine anchor down, the highest
  height `y` under which the model's bottom profile has a clean gap (2 mm) ahead of and behind the magazine, the grip not
  in it, at most 20 cm long. The slot gets `stretch: { y, from, to, k }`.
- The client (`game/attachments.ts` `stretchMagazine`) moves every point of the gun's own meshes under `y` between `from`
  and `to` down, `y + (p - y) × k`, on its own copy of the geometry (other copies of the gun keep theirs), and puts them
  back when the attachments come off (the Armory's preview reuses the gun).
- **All four guns that take it can be cut cleanly**: Assault Rifle (×1.47 under y 0.014), Burst Rifle (×1.52), Battle
  Rifle (×1.54), Desert Carbine (×1.59): the magazine below the cut grows so the whole magazine is 45 % longer. No gun was
  left with nothing shown. The cut reaches into the clear gaps on either side (a magazine's edge between the 2 mm samples
  stayed behind at first and drew a spike). `docs/pictures/attach-fit-magazines.jpg`: each gun bare | with it, close on
  the magazine, whole from the side, and at the hip.

## The pictures' own distortion

The sight sheet drew the side, top and rear views of a gun in its aimed pose, with the sight picture still on: the gun
drawn up to twice as large across the view axis but not along it (and a 2x's view squashing it). From the side that
stretched everything upward: sights read as standing on tall masts and the 2x as a spool on a post. The sheet now draws
those views at the gun's own shape (`tools/sightSheet.ts` `inspect`). Both sets of sheets, before (`attach-audit-*.jpg`)
and after (`attach-fit-*.jpg`), are drawn without it; the measures above are from the models and never had it.

## The whole table, before and after

| Gun | Slot | Attachment | Before | After |
|---|---|---|---|---|
| APC9 | sight | holo | too big, floating | too big, sunk |
| APC9 | sight | reddot | too big, floating | too big |
| APC9 | sight | x2 | too big, floating | too big, sunk |
| Acid Blaster | sight | holo | off-centre | sunk |
| Acid Blaster | sight | reddot | off-centre | ok |
| Amarillo | sight | x2 | ok | ok |
| Arena Disc | sight | holo | too big | ok |
| Arena Disc | sight | reddot | too big | ok |
| Assault Rifle | sight | holo | too big, off-centre, wrong place | ok |
| Assault Rifle | sight | reddot | too big, off-centre, wrong place | ok |
| Assault Rifle | sight | x2 | too big, off-centre, wrong place | ok |
| Assault Rifle | muzzle | brake | off-centre | ok |
| Assault Rifle | muzzle | compensator | off-centre | ok |
| Assault Rifle | muzzle | flashhider | off-centre | ok |
| Assault Rifle | muzzle | shadowsupp | off-centre | ok |
| Assault Rifle | muzzle | suppressor | off-centre | ok |
| Assault Rifle | underbarrel | angledgrip | ok | ok |
| Assault Rifle | underbarrel | foregrip | ok | ok |
| Assault Rifle | underbarrel | titangrip | ok | ok |
| Assault Rifle | side | laser | ok | ok |
| Assault Rifle | side | raillight | ok | ok |
| Assault Rifle | magazine | extmag | ok | ok |
| Auto Shotgun | sight | holo | too big, wrong place | ok |
| Auto Shotgun | sight | reddot | too big | ok |
| Auto Shotgun | side | laser | ok | ok |
| Auto Shotgun | side | raillight | ok | ok |
| Battle Rifle | sight | rifle_scope | too big, off-centre, wrong place | too big, off-centre, wrong place |
| Battle Rifle | muzzle | brake | off-centre | ok |
| Battle Rifle | muzzle | compensator | off-centre | ok |
| Battle Rifle | muzzle | flashhider | off-centre | ok |
| Battle Rifle | muzzle | shadowsupp | off-centre | ok |
| Battle Rifle | muzzle | suppressor | off-centre | ok |
| Battle Rifle | underbarrel | angledgrip | ok | ok |
| Battle Rifle | underbarrel | bipod | ok | ok |
| Battle Rifle | underbarrel | foregrip | ok | ok |
| Battle Rifle | underbarrel | titangrip | ok | ok |
| Battle Rifle | side | laser | ok | ok |
| Battle Rifle | side | raillight | ok | ok |
| Battle Rifle | magazine | extmag | ok | ok |
| Burst Rifle | sight | holo | ok | ok |
| Burst Rifle | sight | reddot | ok | ok |
| Burst Rifle | sight | x2 | ok | ok |
| Burst Rifle | muzzle | brake | off-centre | ok |
| Burst Rifle | muzzle | compensator | too small, off-centre | ok |
| Burst Rifle | muzzle | flashhider | too small, off-centre | ok |
| Burst Rifle | muzzle | shadowsupp | off-centre | ok |
| Burst Rifle | muzzle | suppressor | off-centre | ok |
| Burst Rifle | underbarrel | angledgrip | ok | ok |
| Burst Rifle | underbarrel | foregrip | ok | ok |
| Burst Rifle | underbarrel | titangrip | ok | ok |
| Burst Rifle | side | laser | ok | ok |
| Burst Rifle | side | raillight | ok | ok |
| Burst Rifle | magazine | extmag | ok | ok |
| Compact Carbine | sight | holo | ok | ok |
| Compact Carbine | sight | reddot | ok | ok |
| Compact Carbine | sight | x2 | ok | ok |
| Compact Carbine | muzzle | brake | ok | ok |
| Compact Carbine | muzzle | compensator | ok | ok |
| Compact Carbine | muzzle | flashhider | ok | ok |
| Compact Carbine | muzzle | shadowsupp | ok | ok |
| Compact Carbine | muzzle | suppressor | ok | ok |
| Compact Carbine | underbarrel | angledgrip | ok | ok |
| Compact Carbine | underbarrel | foregrip | ok | ok |
| Compact Carbine | underbarrel | titangrip | ok | ok |
| Compact Carbine | side | laser | ok | ok |
| Compact Carbine | side | raillight | ok | ok |
| Covert Pistol | sight | reddot | ok | ok |
| Crossbow | sight | rifle_scope | ok | ok |
| Desert Carbine | muzzle | brake | off-centre | ok |
| Desert Carbine | muzzle | compensator | too small, off-centre | too small |
| Desert Carbine | muzzle | flashhider | too small, off-centre | too small |
| Desert Carbine | muzzle | shadowsupp | off-centre | ok |
| Desert Carbine | muzzle | suppressor | off-centre | ok |
| Desert Carbine | underbarrel | angledgrip | ok | ok |
| Desert Carbine | underbarrel | foregrip | ok | ok |
| Desert Carbine | underbarrel | titangrip | ok | ok |
| Desert Carbine | side | laser | ok | ok |
| Desert Carbine | side | raillight | ok | ok |
| Desert Carbine | magazine | extmag | ok | ok |
| Duty Pistol | sight | reddot | too big, wrong place | ok |
| Flak Cannon | sight | holo | ok | ok |
| Flak Cannon | sight | reddot | ok | ok |
| Freeze Ray | sight | holo | too big, floating | sunk |
| Freeze Ray | sight | reddot | too big, floating | ok |
| Gilded Pistol | sight | reddot | too big, floating | ok |
| Gilded Pistol | muzzle | shadowsupp | ok | ok |
| Gilded Pistol | muzzle | suppressor | ok | ok |
| Goo Gun | sight | holo | ok | ok |
| Goo Gun | sight | reddot | ok | ok |
| Hand Cannon | sight | reddot | floating | ok |
| Heavy Revolver | sight | reddot | ok | ok |
| Jungle Carbine | sight | holo | too big, off-centre, floating, wrong place | ok |
| Jungle Carbine | sight | reddot | off-centre, floating, wrong place | ok |
| Jungle Carbine | sight | x2 | off-centre, floating, wrong place | ok |
| Laser Blaster | sight | reddot | ok | ok |
| Laser Rifle | sight | holo | ok | sunk |
| Laser Rifle | sight | reddot | ok | ok |
| Laser Rifle | sight | x2 | ok | ok |
| Lever-Action | sight | rifle_scope | ok | ok |
| M1 Garand | sight | holo | off-centre, floating, wrong place | ok |
| M1 Garand | sight | reddot | off-centre, floating, wrong place | ok |
| M1 Garand | sight | x2 | off-centre, floating, wrong place | ok |
| Machine Pistol | sight | reddot | ok | ok |
| Machine Pistol | muzzle | brake | ok | ok |
| Machine Pistol | muzzle | compensator | ok | ok |
| Machine Pistol | muzzle | flashhider | ok | ok |
| Machine Pistol | muzzle | shadowsupp | ok | ok |
| Machine Pistol | muzzle | suppressor | ok | ok |
| Marksman Rifle | sight | rifle_scope | ok | ok |
| Marksman Rifle | muzzle | brake | too small | ok |
| Marksman Rifle | muzzle | compensator | too small | ok |
| Marksman Rifle | muzzle | flashhider | too small | ok |
| Marksman Rifle | muzzle | shadowsupp | ok | ok |
| Marksman Rifle | muzzle | suppressor | ok | ok |
| Marksman Rifle | underbarrel | angledgrip | ok | ok |
| Marksman Rifle | underbarrel | bipod | ok | ok |
| Marksman Rifle | underbarrel | foregrip | ok | ok |
| Marksman Rifle | underbarrel | titangrip | ok | ok |
| Marksman Rifle | side | laser | ok | ok |
| Marksman Rifle | side | raillight | ok | ok |
| Micro Uzi | sight | reddot | off-centre | ok |
| Nailgun | sight | holo | ok | ok |
| Nailgun | sight | reddot | ok | ok |
| P90 | sight | holo | too big, sunk | ok |
| P90 | sight | reddot | sunk | ok |
| P90 | sight | x2 | sunk | ok |
| Pistol | sight | reddot | too big, floating | ok |
| Pistol | muzzle | compensator | ok | ok |
| Pistol | muzzle | flashhider | ok | ok |
| Pistol | muzzle | shadowsupp | ok | ok |
| Pistol | muzzle | suppressor | ok | ok |
| Plasma Rifle | sight | holo | too big, off-centre | ok |
| Plasma Rifle | sight | reddot | too big, off-centre | ok |
| Pulse Pistol | sight | reddot | floating | ok |
| Railgun | sight | long_scope | ok | ok |
| Runebreaker | sight | holo | off-centre, floating, wrong place | ok |
| Runebreaker | sight | reddot | off-centre, floating | ok |
| Sawed-Off | sight | reddot | too big | too big |
| Scorpion EVO | sight | holo | ok | ok |
| Scorpion EVO | sight | reddot | ok | ok |
| Scorpion EVO | sight | x2 | ok | ok |
| Shotgun | sight | holo | too big, off-centre, floating, wrong place | sunk |
| Shotgun | sight | reddot | too big, off-centre, floating, wrong place | ok |
| Shotgun | side | laser | ok | ok |
| Shotgun | side | raillight | ok | ok |
| Singularity Cannon | sight | holo | ok | ok |
| Singularity Cannon | sight | reddot | ok | ok |
| Sniper Rifle | sight | long_scope | too big, floating, wrong place | too big, floating, wrong place |
| Sniper Rifle | muzzle | brake | off-centre | ok |
| Sniper Rifle | muzzle | compensator | too small, off-centre | too small |
| Sniper Rifle | muzzle | flashhider | too small, off-centre | too small |
| Sniper Rifle | muzzle | shadowsupp | off-centre | ok |
| Sniper Rifle | muzzle | suppressor | off-centre | ok |
| Sniper Rifle | underbarrel | bipod | ok | ok |
| Squad Rifle | sight | holo | too big, off-centre, wrong place | ok |
| Squad Rifle | sight | reddot | too big, off-centre | ok |
| Squad Rifle | sight | x2 | too big, off-centre, wrong place | ok |
| Submachine Gun | sight | holo | too big, wrong place | ok |
| Submachine Gun | sight | reddot | too big | ok |
| Submachine Gun | sight | x2 | wrong place | ok |
| Submachine Gun | muzzle | brake | off-centre | ok |
| Submachine Gun | muzzle | compensator | too small, off-centre | ok |
| Submachine Gun | muzzle | flashhider | too small, off-centre | ok |
| Submachine Gun | muzzle | shadowsupp | off-centre | ok |
| Submachine Gun | muzzle | suppressor | off-centre | ok |
| Submachine Gun | side | laser | ok | ok |
| Submachine Gun | side | raillight | ok | ok |
| Woodland SMG | muzzle | brake | off-centre | ok |
| Woodland SMG | muzzle | compensator | off-centre | too small |
| Woodland SMG | muzzle | flashhider | too small, off-centre | too small |
| Woodland SMG | muzzle | shadowsupp | off-centre | ok |
| Woodland SMG | muzzle | suppressor | off-centre | ok |
| Woodland SMG | underbarrel | angledgrip | ok | ok |
| Woodland SMG | underbarrel | foregrip | ok | ok |
| Woodland SMG | underbarrel | titangrip | ok | ok |
| Woodland SMG | side | laser | ok | ok |
| Woodland SMG | side | raillight | ok | ok |
