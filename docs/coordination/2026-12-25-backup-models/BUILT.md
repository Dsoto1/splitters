# Backup models: steps A to D built

26 December 2026, Architecture session, for lane B's lead. Four patches on main `811eeb23c`, to be laid in order: `A.patch`, `B.patch`, `C.patch`, `D.patch`. On main `ebd931bd0` A, B and C apply as they are; D stops at a line in CHANGELOG.md, and `git apply --3way` lays all four. No file is deleted. Nothing is landed. Why, and the list of the old files: [README.md](README.md).

## What each does

| | What a player notices |
|---|---|
| **A** | A kill with the tank's cannon or the speeder's guns shows our own tank and speeder in the kill feed |
| **B** | After a break in the line, the right gun or vehicle comes back in the same match. Before, the stand-in stayed to its end |
| **C** | A gun, blade or shield whose model didn't come is a plain dark one of its own kind and size, held right. Made in code, so it can't fail to load |
| **D** | A vehicle whose model didn't come is a plain hull the size of its box. Six had nothing at all before |

After D nothing the game runs on names an old weapon, turret or vehicle file, but for the Skyfighter's own model, which waits for the owner. The asset lists (`models.json`, `legacy-packs.json`, `provenance.json`) still list the files, because they are still there.

## Pictures

All on High unless said, software Chromium, our models refused in the browser.

- guns-10m.jpg (on `wip/stj-architecture`): ten weapons from 10 m, today, new, and our model.
- [guns-near.jpg](guns-near.jpg): the same from near.
- [hulls.jpg](hulls.jpg): fourteen vehicles and four turrets.

I looked at every one of them, and at the guns, the turrets and an earlier round of the hulls on Low: the same shapes there.

## What B found

- In the browser, with our files refused and then let through, no stand-in was left 12 to 36 s after the line was back, and the gun didn't jump in the hands.
- **Hands stay empty for 20 to 25 s when a file is refused**, on main and with these patches alike (software browser): the file is tried three times before a stand-in is shown. That wait made sense while the stand-in was a file too. Now it needs none, so it could show after the first failed try, with the retries going on behind it. My recommendation, as a step of its own; not built.

## Measured, nothing refused

Iron Tide, two runs each, main and new. Taken before the last change to C, which only alters the four turrets' stand-ins; no stand-in is made when nothing is refused.

| | High, main | High, new | Low, main | Low, new |
|---|---|---|---|---|
| Files | 161 | 161 | 158 | 158 |
| Draws a frame | 573 | 573 | 315 | 315 |
| Triangles | 1,805,211 | 1,805,211 | 832,839 | 832,839 |
| First picture (ms) | 6,662 / 6,157 | 6,355 / 7,452 | 7,201 / 6,171 | 6,577 / 6,700 |
| Until play (s) | 113.8 / 106.6 | 111.9 / 104.9 | 59.5 / 58.0 | 60.0 / 57.8 |

Files, draws and triangles are equal. The times differ no more between main and new than between two runs of the same build, and they are a software browser's.

Tests on all four together: 4,764 passed, 1 skipped (the whole client, and the shared tests of weapons and vehicles); content check OK. Patches laid on a clean `811eeb23c` give the very tree that was tested. On `ebd931bd0` they were only laid, not tested.

## Flaws I see

- The LMG's stand-in is thin beside ours, and the crossbow's has no limbs: it reads as a rifle.
- Katana, axe and bat are all the same straight blade.
- The hulls are plain boxes. Flyers read as barges with small fins, riders sit on top rather than inside, and the Skyfighter's is bulkier than the real one.
- The buggies' and the jeep's wheels stand up through the hull.
- The vehicles in the pictures belong to no team, so they are pale grey. That a team's vehicle is painted in its colour is tested, not pictured.

## Not proven

- A real graphics card, a real bad line, a half-loaded file; only refused files were tried.
- MapMaker and the Armory: same loader, not played.
- Ten of the weapons were looked at. The others are held to their own model's size, muzzle, grip and shoulder by a test.
