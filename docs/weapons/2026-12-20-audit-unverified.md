# The weapons audit's two unverified parts (2026-12-20)

Lane B weapons session, on the lead's 20:28 UTC ask. The line is QUEUE's owner 2026-11-28 line ("recs on all the
questions"); the stale-line audit, notes-b 52cc3b729, struck its heat-seeking RPG part. Checked on main 9b987c761:
the code, plus pictures from a temporary probe on its build. The probe is
[auditpics-probe.mjs.txt](2026-12-20-audit-unverified/auditpics-probe.mjs.txt) (Training Range, offline, High); it is
not committed as code.

## 1. "The plain ammo cache tinted per ammo type replaces the code-made typed ammo boxes"

**Done, by a different model: typed ammo uses the universal ammo boxes, not the plain cache.**
- **Code-made boxes:** gone.
- **Typed pickups:** each draws one GLB per type, `pickups/ammo_<type>_box.glb` (pickupVisuals.ts `ammoBoxModel`;
  owner 2026-11-28 "colour-code"). These are the Meshy community "Universal" ammo boxes from the owner's Drive
  (11-28), shaded in their ammo's colour: the tactical box for rifle, explosive, cells, fuel and chem, and the
  cardstock box for light, shells and sniper. In content/guns.json each has a `shade`; there are 8 files in
  public/models/pickups/.
- **The general Ammo Box:** the owner's textured ammo cache (`pickups/ammo_cache.glb`).
- **Unused:** `pickups/ammo_cache_plain.glb`, the cache's untextured copy built "for the game to tint" (guns.json,
  334 kB in public/). No code loads it.

Pictures:
- [typed-ammo-explosive.jpg](2026-12-20-audit-unverified/typed-ammo-explosive.jpg): the explosive-ammo pickup, an
  olive tactical box. The probe confirmed that `ammo_explosive_box` and `ammo_sniper_box` are among the drawn meshes.
- [ammo-cache-and-range.jpg](2026-12-20-audit-unverified/ammo-cache-and-range.jpg): the general Ammo Box, the
  textured cache, in the foreground.

**For the lead and owner:** either the line closes as done (code-made boxes replaced, colour per type), or the owner
wanted the plain cache shape tinted rather than the universal boxes. Recommendation: close it. The universal boxes
came from the owner's own 11-28 Drive set, and they read as distinct per type. The unused `ammo_cache_plain.glb` then
goes in a later content cleanup: remove the guns.json entry and the file. That needs `pnpm content:rebuild` and a
provenance check, not done here.

## 2. "Other players keep the grapple's loaded look"

**Done, in the code.** The fired look (`view.spent`: the grapple without its claw, `guns/grapple_fired*.glb`) is
built and shown only for your own viewmodel. `spentFor` is called only from `setViewmodel` and `sharpenViewmodel`
(view.ts ~3786, ~3998), and `spendViewmodel` (view.ts ~3807, "your own gun's fired look") only swaps under a kept viewmodel. Another player's gun is built from
`def.view.model` (the loaded `guns/grapple.glb`) and is never swapped.

Pictures:
- [grapple-own-before-firing-after.jpg](2026-12-20-audit-unverified/grapple-own-before-firing-after.jpg): your own
  grapple before, at the shot and after. The view reported `spentShown: core.grapple` from the shot on, so your own
  gun takes the spent look.
- **Another player holding the grapple: drawn, and still held after a shot** (corrected 21:35 UTC; the first
  reading was the probe's own mistake). A bot held the grapple 4 m ahead (sim: `bot: core.grapple, dist: 4`). The
  client's view of it: avatar `weaponSlot 41`, its animator holding `held_41`, visible, `d = 4`. The earlier "no
  weapon node" came from reading `a.weaponNode`, which stays empty when an animator holds the gun (the animator keeps
  it in its own `weapon`), and the bot "12 m off" was a misjudged distance. After the bot's fire input (held 400 ms),
  the animator still held `held_41` 1, 4, 12 and 30 frames on, the same animator throughout, and nothing called
  `hold()` (it was wrapped to log every call; none). So a remote grapple keeps its plain held look; the spent look
  is your own viewmodel's only, as above. No picture: the gun is dark against the dark creature at this size, so a
  picture would show nothing the numbers don't. The numbers above don't confirm the shot itself left the gun, only
  that the fire input was held.

## Not changed

No game code changed. The temporary probe was removed from the build worktree.

## Rechecked on main 6a977924c (2026-12-21 00:20 UTC, the lead's task 3)

Both conclusions stand, because the files they rest on are unchanged since 9b987c761. Between the two revisions,
nothing changed in pickupVisuals.ts, view.ts, content/guns.json, public/models/pickups or the avatar code. The only
client changes on main are session.ts, which disposes the Forts client on a new map (M01e), localMaps.ts, and tests.
- **Item 1** closes as done: typed ammo draws the colour-coded universal boxes. The unused `ammo_cache_plain.glb`
  is left for a later content cleanup.
- **Item 2** closes as done: the spent look is your own viewmodel's only.
- Nothing to reproduce, so no claim, test or branch.
