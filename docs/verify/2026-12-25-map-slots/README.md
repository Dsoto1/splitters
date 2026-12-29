# Three official maps get the owner's own versions: the road into their place (25 Dec 2026)

`jungle_steps`, `vinefall_sanctum` and `step_temple` will be replaced by newer versions the owner made as maps of their
own (IDs `map_…`, format 79). This is what was tried without those files, on branch `wip/slot-publish`: changed copies of
today's three maps with private IDs and version lines as stand-ins, a hub of its own on one machine with a test owner,
MapMaker and the game in a browser. Nothing went to the real hub. How it works: docs/HOSTING.md, "A new version in an
official map's place".

**In short:** on main an export can only go out as a new map beside the old one, unless its Map ID is typed over by hand,
which changes the owner's own map. Now Publish has "In the place of an official map": the official ID and its version
line stay, so favourites, Story wins, unlocks and career stay with the slot, and nothing of the private map's identity
goes out.

## What the owner does

One map at a time, on the site once it has this branch:

1. MapMaker, signed in: open the map, or **File → Import file…** with the exported file.
2. **File → Publish…** → **In the place of an official map** → choose the map.
3. Read the list. **Would break** has to be empty, or ticked off with "Publish it anyway". The one to expect: a new map
   starts as Experimental, which would take the slot out of Quick Play and the votes. Cure: **Close**, then the map card
   (the gear beside the map's name) → **Saves and publishing → Tier → Core**, and Publish… again. MapMaker refuses Core
   while the map misses one of the gates of our own maps, and says which; the list names it too.
4. **Publish in the place of …**.
5. Reload the game's page and play it: the map's card, then its Story mission.
6. Not right? The same dialog, **Go back to the built-in version**. Every version published stays in the list with
   **Restore**.

## The road, step by step

| | main: "Publish as a new map" | main: the official ID typed into Map ID | this branch: in its place |
| --- | --- | --- | --- |
| Import, save | opens under its private ID | the same | the same |
| Publish | a second official map, `map_…`; the slot untouched | takes the slot; the owner's own map now has the official ID, and its private version line (`m_…`, revision 2) goes out; no word of what it breaks | takes the slot under its own line, the revision after its newest (`jungle_steps` 8 → 9); the owner's map untouched |
| Map list, page loaded after | 64 maps instead of 63 | 63, the new one on the slot's card | the same |
| A page open before | the version it had, also in a mission begun after | the same | the same |
| Story's mission | the old map | the new one, 6 v 6, won | the same; and the second and third slot's (10 v 12, 14 v 14), won in turn by a new player: sector and unlocks as ever |
| Favourite, Story win, unlock, career | stay, with the old map | stay with the slot | stay with the slot |
| A host, and a friend whose page knew of no publish | | both on the new one | both on the new one |
| A Host Service | adds the private map | takes the new one | the same |
| The daily workflow's script | writes `maps/map_….json` | writes the slot's file | writes the slot's file; run again, nothing |
| Going back | "Take this map down" | the old one everywhere | the same |
| Private IDs | in the hub's list, the file and the repository | the version line, in the file | none in the file, the players' storage or their profiles on the hub |

The career's history names each match by the map's name on that day, so after a new name both names stand there.

## The page loaded again, a press that fails, revisions, undone

Each has a test in `packages/client/test/publishDialog.test.ts`, with the hub's own publishing code and a browser that
keeps the hub's list for 30 s, as the hub allows. Each failed before the change made for it.

| | before | now |
| --- | --- | --- |
| The page loaded again right after a publish or an undo | the list from before, for up to 30 s | the new list; the place chosen, the version listed, the way back there |
| A publish that fails on the way (never sent, cut off half-way, or taken by the hub and the answer lost), pressed again there or on the page loaded again | after a lost answer: "Not published", then the same map once more as revision 10 | the hub has all of it or nothing, the dialog says that no answer came and lists what the hub has; one version, the revision and version ID of the first press |
| Revisions, with one undone | 8 (built in), 9, 10, undone, 9 again | 8, 9, 10, undone, 11; after an older one was put back, a higher one too |
| Undone | the built-in map in that page | also in a page loaded right after, and in another browser |

## The slot check

`slotCheck` (packages/shared/src/map/slot.ts) and `slotNavCheck` (sim/slotNav.ts, the bots' map), in the dialog and as
`tools/maps/slot-check.ts <file> --slot <id>`: **Would break**, **Look at**, **Changes**. All 90 maps against
themselves: nothing to say. Each of its 25 kinds of finding has a map with that one fault in slot.test.ts or
slotNav.test.ts; with the finding taken out of the code, a test failed, each time.

## Tests that leaned on what is on the three maps

| Test | What it read | Red with another map there | Now |
| --- | --- | --- | --- |
| shared `zipline` | where `vinefall_sanctum`'s ziplines go | yes | a map built in the test |
| shared `stylePacksJungle` | `vinefall_sanctum`'s tiles, starts and flags; `jungle_steps` by name | yes | a map built in the test; the pack's demo map only has to be one of ours that opens |
| shared `soundPass2` | the three's sound beds | yes | a bed the game has, or none |
| shared `paintLooks` | a hash of every surface | yes, by any change | they only have to open |
| shared `mapCategories` | their categories | with another category | listed, not counted |
| shared `setPiecePartIndex` | which parts of set pieces they hide | with another part hidden | left out |
| shared `octagonKit` | that no door of theirs is off the grid | with a door turned 45° | left out |
| e2e `story` | the maps' names | with another name | read from the page |

The freed maps are named in `packages/shared/test/ownerSlots.ts`. With three other maps of ours in their files, main's
tests fail at `zipline`, `stylePacksJungle`, `soundPass2` and `paintLooks`, and nowhere else in the 85 test files that
read these maps; with another category, a hidden part and a turned door besides, at the other three too; the `story` flow
on maps with other names. The changed ones pass there, and on today's maps. Tests that only ask that the slot is there
(campaign, rotations, playlists, quality gates) or use the ID as a name (Story's and the profiles' tests) stay as they
are. So do those that ask the same of every map (allMaps, savedMaps, headroom, pads…): a new map has to pass them too.

## After a publish

What follows by itself, and what we do (the card's picture, sound bed, category…): docs/HOSTING.md, the table at the end
of "A new version in an official map's place".

## Left

- **Not tried:** the owner's own files, the real hub and its sign-in, two machines, a phone, other browsers than
  Chromium, the packaged Host Service (only the code it takes maps with).
- **Before the first publish:** this branch on main, and the site and the hub on a build that has it. An older hub
  refuses format 79 (nothing changes then); without the freed tests the workflow's check is red.
- **After each publish** (GPT's answer, 25 Dec): lane A's lead follows that very revision of `check/published-maps`
  through the normal checks and the landing. The workflow only puts the maps there and starts CI. Until then the site
  plays the published version all the same.
- **Any other official map published again** turns that check red at `paintLooks.json`, and that stays so (GPT's answer):
  a changed look is looked at before it is written down (`tools/maps/paint-looks.ts --write`).
- **Once the three maps are settled:** empty `ownerSlots.ts` and write down their look, sound bed and category again.
- **Starts that hold a large character** (`tightStarts`) are found by a check that waits on `wip/fix-nav-escape-below`.
  They are looked at again once that is on main; the slot check tells them then, with nothing more to do.
