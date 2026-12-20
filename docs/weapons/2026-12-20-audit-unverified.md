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
- **Not obtained: a picture of another player holding the grapple.** The probe made a bot hold it 4 m ahead (sim:
  `bot: core.grapple, dist: 4`). The client view didn't show that bot where the sim put it, and its avatar reported
  no weapon node in the frames read. So the picture shows a bot about 12 m off, without the grapple visible. I
  stopped there rather than build a remote-view harness. A real two-player check (split screen: seat 1 fires the
  grapple while seat 2 watches) would settle it in pictures. The code path above settles it for the build.

## Not changed

No game code changed. The temporary probe was removed from the build worktree.
