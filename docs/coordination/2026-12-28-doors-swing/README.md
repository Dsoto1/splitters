# MODULAR-DOORS, core-feel's second part: leaves that swing

**Take `wip/doors-swing-2` 9af9865df**, not `wip/doors-swing` (that one holds the vehicles' rule the owner has yet to choose; taking it back there would have made git lose the rule later without a word). It holds lane A's d0ba9aeaf (table and map format 82, main 1df666afe in it) and `wip/doors-hand` 928a2095c, so it lands after both. The schema and the table are untouched. No map has such a door yet; the doors of today behave as they did.

**How a swinging leaf behaves**
- **Shut:** a wall like any other, for bodies, shots, sight and the third-person camera.
- **Once it moves, and standing open:** it stops shots and sight where it stands, never a body. Nobody is caught, pushed or shut in by it.
- **The doorway** stops bodies until the door is half open (`SWING_ROOM` 0.5; Dorm 0.25 s after the press). Shutting, it stops them again from half way; it never begins to on somebody standing in the doorway.
- **Each door takes its own time** from the table (0.4 to 0.8 s) in place of 0.6 s for all.
- **`away`:** to the other side from whoever opened it, by hand or by coming near. Pressed again while it shuts, it keeps its side; once shut, the next person decides. Opened by the map's logic with nobody behind it, it goes to the side it last had.

**The state.** `es` rows of doors stay `[index, open, locked]`. Only a door standing to its -z side has a fourth number, -1. An older page reads the three it knows and draws the door, to the wrong side at worst. Whoever joins later gets the same row.

**For lane A**
- The drawing (de5f16d30) does not ask for the side yet: `place(shown)` in `madeDoor` always goes to +z for `away`. `ScenarioState.doorSide(i)` has it. Until that line is in, an `away` door opened from +z is drawn on one side and stops shots on the other.
- `madeDoors.test.ts`: one line changed. It asked for the turning body with `raycastWorld`; it asks as a shot does now (`raycastHit`), since the leaf is no body on its way.
- `physics.ts` has one new method, `setShotsOnly`.
- The painted look and the five made of parts had no sounds once both branches were together. They have them now, from the clips already chosen for oak, arched and vault. No new file.

**Tests:** `doorsSwing.test.ts` (made-up leaves, and all five looks opened from both sides), `doorsSwingGuest.test.ts` (a page that joins with the door open). 59 door tests in 7 files pass; types clean. Wider run of 118 files on 9af9865df: 2628 of 2630 pass. The other two are not this branch's doing. `stylePacks.test.ts`: my slim checkout borrows model files from an older branch; the branch's own file has the fingerprint the lock asks for. `palette.test.ts`: **real, and lane A's**: `public/thumbs/palette.json` has no picture for the new door leaves, on d0ba9aeaf and still on 2bbf860d0, so their check would be red until the palette pictures are made again (`content:rebuild`). No prepush, no check.

**When the vehicles' rule comes:** it was tried on this code (6071a71e0) and passes for a swinging door too. `vehicleInDoor` must take `doorWidth(e)` in place of `DOOR.width`, or a room door waits for what stands beside it.

**Not done:** not seen or played in the page, as the drawing is on a later commit of lane A's; bots know nothing of the side; glazed doors stop sight like full ones.
