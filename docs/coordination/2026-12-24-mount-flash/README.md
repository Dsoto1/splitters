# A mounted gun's flash at its own barrel (MOUNT-FLASH)

`wip/fix-mount-flash` 654f2547f (measured on f7b0dc49e; since then only a test list and docs), from main ff4c4b8e1. Not checked, no prepush. Core-feel, 24 December 2026.

**Before:** others saw a mounted machine gun's flash, light and tracer leave the hand gun its gunner still holds. **Now** they leave
the barrel of the Heavy MG Turret, wherever it is turned, and of the Gun Buggy's roof gun. A seat names its barrel's end
(`muzzle` in `content/vehicles/*.json`); no map or model is named in code.

`main-and-branch.jpg`: main left, branch right of each pair; turret and buggy, by day from the side, in the dark from in front.
`the-mouth.jpg`: the turret's mouth, enlarged, by day above, in the dark below. The first build put the light at the mouth, which
burnt it to a hard white disc; it now sits 15 cm inside the barrel. A small white spot is left at the slot in the barrel's side.

**Stays:** hits, damage, sounds, your own view at the gun, every gun that isn't mounted.

**Flicker** (Heavy MG Turret, dark room, trigger held, the onlooker 2.5 m in front of the barrel; new moments `mountseen` in
`flashing11`, `mountsplit` in `flashingSplit5`; one run each, only these two moments):

| | main | branch |
|---|---|---|
| one player, Reduce flashing on: flashes a second | 0 | 0 |
| one player, off: flashes a second | 15 | 0 |
| one player, off: biggest one-frame change over a quarter of the screen | 0.139 | 0.048 |
| two players, on: flashes a second | 0 | 0 |
| two players, off: flashes a second | 0 | 0 |
| two players, off: biggest one-frame change over a quarter of the screen | 0.015 | 0.100 |

With the setting off, a 10 degree field straight at the flash counts 31 changes a second on both. So one player sees less, and the
second player in front of the barrel sees more change than on main with the setting off; with it on (the default) nothing flashes.
On main both moments fail "the flash is at the barrel", as they should.

**Tests:** `packages/client/test/mountFlash.test.ts`, 4 pass; 2 of them fail with the barrel ignored. Typecheck clean.

**What stays as it was, on purpose**
- Rover, tank roof, dropship and gunship guns: their models draw no machine-gun barrel, so the flash stays at the hands.
- The buggy's gun is part of its body and doesn't turn: its barrel is used when the gunner aims within 34 degrees of it, else
  the hands. Cutting the gun loose so it turns would be a model change.
- Gunners still hold their own gun at a mount.
- Not run: the two flicker flows with all their moments (the added time), the other flows, the buggy in the flicker check.
