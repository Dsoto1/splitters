# The halls' end stairs on Low

25 December 2026, campus session. Found by the Athletics session on its walk through Harlan Pryce; lane B's lead asked for a cure (17:25 UTC). **Not on the map.** It goes with the third set of pieces: `patches/hall-steps.patch`, one of the ten in `docs/map-briefs/st_johns/scripts/pieces.sh`.

![Today and with the step stone, Low and High, 15:00](hall-steps.jpg)

**What was wrong.** On Low there are no sun shadows. Where the sun's side of a hall is lit through, the pale stone of the steps (`#d8d3c6`) comes out as white as it can get, on the tread as on the riser, and the stair looks like a smooth slope. At the hall's other end the same steps were clear.

**The cure.** The steps take the darker step stone the campus already uses at the clock tower (`core.stone_trim`, `#b9b4a6`). Now the risers stay below white, and every step shows, from below and from above, at both ends. On High the stairs are a shade darker and as clear as before.

- It is a colour in the halls' own pieces (33 stair parts in `content/setpieces/academy.json`), so every hall with these stairs shows it at once, in the third set's landing. No block, prop or part more.
- The stair tile itself (`core.stairwell`) stays as it is: 30 maps use it.

Tried and left: a still darker stone (`#a39e92`; clearer yet on Low, but gloomy at the shaded end) and the floors' terrazzo (its speckles hide the steps from above).

Software pictures, no real graphics card or phone. The landings between the flights are the same stone. A thin dark line on the half landing, from the stair's own joint, is there today too.

**Checked** (25 December, 18:20 UTC) on main `75f2e3057a` with all ten patches of the third set, made by the one command `scripts/pieces.sh`: the whole content check, the map's 54 test files and the pieces' own, 1,297 tests, none failed; no two faces in one plane anywhere on the map.
