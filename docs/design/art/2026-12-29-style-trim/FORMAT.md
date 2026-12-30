# STYLE-TRIM: the format proposal (F1, F2a and F2b on one number)

29 December 2026, lane A's helper for campaign and MapMaker. **The owner approved the format on 30 December 2026; it is map format 83, built as this page proposes, `posts` and `upper` with it** (section 5 is what was asked). The work it is for: `docs/design/art/2026-12-22-cradle5-fixed-pieces/REVIEW.md`, section 4. F4 is out; F5 comes later and needs its own.

## 1. In short

- Two optional fields: `building` on a style of your own, and `wall` on a block of your own set piece. Both only draw. A map without them is, but for its number, the same file.
- One new map format number carries both. Two landings would need two numbers: a build that knows the number but not the second field drops it without a word.
- **The number guards maps only.** Your pieces and styles are also kept in the browser, in `.setpiece.json` files and on the clipboard, and none of those has a map number. There, today's build drops the new fields and can save the loss. Section 3 closes that.

## 2. The fields

**A style of your own (`lookDefs[]`, F2a and F2b)**

```
building?: {
  trim?: { <kind>: { role } | { material, tint? }, each with an optional shade }
}
```

- The same names and shape as a shipped style's `building.trim` (`content/styles/<id>.json`), so the drawing code is the one there is (`lookAsPack` passes it on). The ten kinds: `course`, `plinth`, `skirting`, `sills`, `lintels`, `cornice`, `pilasters`, `damp`, `salt`, `frieze`.
- F2a writes what is worn, all ten. F2b's controls make three of them: patterned band (`frieze`), damp base (`damp`), cornice (`cornice`). The others are kept and named, not edited.
- A material must be one the game has: an unknown one is an error on the map, as for a style's roles today.

**A block in a set piece of your own (`setPieceDefs[].parts[]`, F1)**

```
wall?: { faces: ("front" | "back" | "left" | "right")[] }     1 to 4, none twice
```

- Faces in the block's own frame, before any turn: `front` is its +z side, `back` -z, `right` +x, `left` -x. A mirrored copy swaps left and right as it is drawn; the stored piece stays the same.
- It says what the block is, not what it wears: the copy's style decides. **Never `trim`**, a word that already has five meanings here.
- Rules, not fields, so they can be put right later without a number:
  - A marked face takes `plinth`, `damp`, `salt`, `frieze` and `cornice`. It never takes `course`, `skirting`, `sills`, `lintels` or `pilasters`: those need a building's floors, rooms and openings.
  - The band stands at 3.0 to 3.5 m over the block's foot, as on a building; a block too low for it has none.
  - Left out: a block that is tilted, has openings, or is glass, a force field, breakable or hidden at the start. The mark stays on it and does nothing, and its card says why.
  - A copy draws 2,048 pieces at most, as a building does; the map's 16,384 stay the outer limit.
- Collision, the bots' ways and what stops shots: the block, unchanged. The test is that `buildMapGeometry` gives the same with and without the mark.
- Explode turns the piece into plain blocks and the mark goes, as a building's trim does; the dialog says so.

**One question on size.** A shipped style's `building` also holds `posts` (how posts look) and `upper` (other materials upstairs). "Save as my style…" loses both today and says so. They are not asked for. **Recommended: take them into the same object on this number.** They are two fields the game already draws, and later they would cost a number of their own. Without them the page above is complete; the note in the dialog then goes on naming them.

## 3. How an older build refuses, before it can save

Tried on main `54ccc0b0f` (reads up to 82), with the fields simply added and with what is proposed. The throwaway number was 9983. The test is `older-builds.test.ts.txt` here; copy it to `packages/client/test/` to run it: 5 of 5 pass.

| Where | Fields simply added, in today's build | Proposed | Today's build then |
|---|---|---|---|
| A map: opened, imported, from the browser's list, from a host | Number unchanged: opens, both fields gone, Save writes the loss | the new number | refuses: "map format v9983 is newer than this game supports (v82)" |
| My set pieces, My styles (browser) | read without the fields, and the next save of that piece writes the loss | an entry that uses a new field is wrapped: `{ "needs": <number>, "def": … }`, or `"look": …` | does not list it, and leaves it as it was through saves, renames and deletes of others, also of one with the same id |
| A `.setpiece.json` file | imports it without the fields | `{ "needs": <number>, "piece": …, "looks": … }` | "Import failed", nothing taken in |
| The clipboard | pastes without the fields | `version: 2` when the copy holds a new field | no copy to paste |

- **Only what uses a new field is wrapped.** Every other piece, style, file and copy stays readable by older builds, and nothing already stored is rewritten.
- **The weak spots, said plainly.** An older build cannot give a good reason for a wrapped file ("id: Invalid input"), and a wrapped piece is simply missing from its list. Its data is safe, and it is back in the newer build.
- The new build reads `needs`: more than it knows is refused by name ("made with a newer version of the game"), so the next number has this for nothing.
- An online guest with an older page is told to reload, as with every number.

## 4. Round trips to prove before it lands

| | What must hold |
|---|---|
| Undo, Redo | Mark, unmark, choose faces, save a style, edit its trim: one step each, and the file after Undo equals the file before, byte for byte |
| Save, reopen | Both fields the same after `serializeMap` and `loadMap`; the drawn pieces the same boxes |
| Export, Import | A map, a piece with its style, and a piece into a browser that has another style of that id |
| Copy, Paste | To another map, with the style. `pasteRefusal` and `keepLooksOf` compare `roles` only today: they must compare `building` too, or two different styles pass as one |
| Turned, mirrored | All four turns and the mirror: the chosen faces, seen from outside |
| Older maps | Every shipped map: the same drawn boxes and collision, no file changed. A released map keeps its version stamp |
| An older build | Section 3's table, on the build that is live that day |

The step from 82 to the new number changes nothing in a map; it only lets the fields in.

## 5. What the owner decides

1. **A map format number for this work** (the next free one when it lands): yes or no. Recommended: yes, once F1, F2a and F2b are all ready, in one landing.
2. **`posts` and `upper` with it** (section 2): recommended.
3. **The wrapping of pieces, styles and files** (section 3): recommended. Without it a number protects maps while a piece can lose its marks in an older page of the same browser.

| Instead | What follows |
|---|---|
| F2a alone on a number | The loss in "Save as my style…" ends sooner; F1 needs a second number |
| No number | None of the three can be kept in a file. "Save as my style…" goes on saying what is lost |

Not decided here, and not needed for it: which style gets look D (F3), and any change to a shipped style.
