# WARM-GUN-CLOUD: the first gun held built a shader in play (perf session, 2026-12-22)

`wip/fix-warm-gun-cloud`, from main 20dff45d2. **Software rendering**: program counts, no times. Tools:
`tools/perf/cloud-dupes.mjs` on `proto/cq01-baseline`, and a frame-by-frame trace of the warm-up's guns.

## Cause (traced on main 180c00e28, void_yard High)
1. A mesh new in the scene is drawn before `Atmosphere.sortPending` marks it to catch shadows, so a gun new in a hand needs
   a program "clouds, no shadow" for that frame.
2. The warm-up's gun copies have that same frame. But their materials got the cloud-shadow plugin a task after the first
   copy entered the scene (Babylon announces a material through `SetImmediate`), so they usually built "no clouds, no
   shadow" instead. By the time the plugin was on, the copies caught shadows.
3. So the program was missing from the warm-up in **5 of 7** loads, and the first gun held built it. The instanced gun's was
   missing in the same loads.

## Fix
`content/loadedMaterials.ts`: just before `ModelLibrary` makes a copy of a loaded model, its materials go to the cloud
shadows (`cloudShadows.ts` watchCloudShadows), which attach the plugin there and then. Guns, pickups and props. Characters
load another way and are as before. No view.ts line; no map, protocol, content or hub change.

## Results
| | main | fix |
|---|---|---|
| void_yard High: loads that missed the held gun's program | 5 of 7 (180c00e28) | 0 of 4 (first version), 0 of 3 with play |
| void_yard High: compiled twice, loading | 6-12 | 3, 7, 3 |
| Twin Spires CTF High, 16 bots: compiled twice, loading | 19, 20 | 5, 3 |
| St. Jasper's High: compiled twice, loading | 6, 6, 9 | 3 |
| St. Jasper's High: compiled twice, in play | the placeholder capsule | the same (WARM-CLOUD-2's) |
| control: `?perfoff=clouds` | 0 | 0 |

warmvariants, warmvariants2 and arsenal (which loses the graphics context twice) pass.

## The lead's questions
- **Plugin order: as on main.** Babylon sorts plugins by priority; the clouds' 300 is the highest of all ours (kit wear 160,
  rock 150, fades 190 and 195, wind 200, looks 210, back light 220). `loadedMaterials.test.ts` runs both ways of attaching
  with a plugin before and a prop's fade after: the same plugins and the same defines, in the same order, at every step.
- **A lost graphics context** (void_yard, once each): every lit material still has the plugin on both builds. After the
  return main still built a held gun's program in play; the fix built none for a gun.
- **Quality changed in a match**: the game can't. `Atmosphere` and the weather read it when the view is made. The case
  of clouds coming after a file has loaded is covered anyway, by a test.
- **A model loaded late in play** (a character no one wore): no double compile.
- The tests fail with the hook silenced (2 of 4) and pass with it.

## WARM-PBR-INST
Not reproduced: 0 programs after the warm-up in 2 Twin Spires loads on main (it was seen there once, 2026-12-21, its mesh
unnamed). void_yard's instanced gun is the same kind of program, and this fix warms it. Probably the same fault, not proven.

## Not covered
A real GPU, Safari, and the time saved.
