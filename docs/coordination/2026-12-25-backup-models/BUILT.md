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

- [guns-10m.jpg](guns-10m.jpg): ten weapons from 10 m, today, new, and our model.
- [guns-near.jpg](guns-near.jpg): the same from near.
- [hulls.jpg](hulls.jpg): fourteen vehicles and four turrets.

I looked at every one of them, and at the guns, the turrets and an earlier round of the hulls on Low: the same shapes there.

## What B found

- In the browser, with our files refused and then let through, no stand-in was left 12 to 36 s after the line was back, and the gun didn't jump in the hands.
- **Hands stay empty for 20 to 25 s when a file is refused**, on main and with these patches alike (software browser): the file is tried three times before a stand-in is shown. That wait made sense while the stand-in was a file too. Now it needs none, so it could show after the first failed try, with the retries going on behind it. Built since: step E below.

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
- Ten of the weapons were looked at. The others are held to their own model's size, muzzle, grip and shoulder by a test.

## Step E: the stand-in after the first failed try

`E.patch`, on `wip/backup-models` f9308bef9 (A to D on the drawing round). `F.patch` beside it mends one test there: `pickupsDealt.test.ts` had a fake model library without `whenRight`; its tests passed, but the run ended with 6,039 unhandled errors, so red.

- Once the loading screen is down, a gun or vehicle whose stand-in is made in code shows it after the file's first failed try. The other tries go on behind it, and the right model takes its place once. Nobody asks twice, nothing goes back to the box.
- While the loading screen is up, and for pieces whose stand-in is a file, all three tries come first, as before.
- **One try is up to four requests.** With the line down, Babylon repeats a request by itself after 0.5, 1 and 2 s. So a hiccup shorter than that never shows the box, and hands are empty for about 6 s here, not at once. An error the server answers with shows it within about a second.

A gun first asked for in play, St. Jasper's, Low, software browser, one run each:

| | Main 811eeb23c | With E |
|---|---|---|
| Line down for 12 requests | hands empty 26.8 s, then the right gun | empty 6.0 s, then the box; the right gun at 38.1 s |
| One server error | not run | empty 1.0 s, box, right gun at 5.9 s |

The right gun comes later in the first row because the file is asked for again only 10 s after its last try, as with any stand-in since B.

**With the drawing round's new parts** (the buggy's file refused while loading, let through while I sat in it): the hull became the buggy, one body, the cockpit cut again on the right model, on Low and High ([buggy-late.jpg](buggy-late.jpg)). Low had `kit_one` on. Shaders built in play by the buggy: none; main builds two on Low and four on High.

**One shader main doesn't build, and it isn't from these patches:** on High, the sight of a gun first taken up in play (`opticBody`, with `NONUNIFORMSCALING`). It comes with nothing refused too, and goes with `?perfoff=askdrawn` (SHADERS-LATE). One run each way.

**Armory and MapMaker** ([mapmaker-armory.jpg](mapmaker-armory.jpg)): the plain gun and hull while refused, the right ones after. The Armory has no vehicles, and there the gun has to be picked again to change. The palette's vehicle picture is a ready-made one and asks for no model.

**Tests:** five new cases, four of them red before. The whole client with E and F: 4,848 passed, 1 skipped, no unhandled error; types clean. Flows, all green: traffic, vehicles, firstperson, arsenal, weaponsets, warmvariants, warmvariants2, armory, splitdrive, offline, coverage. None of these flows refuses a file; the refusals are my own runs above.
