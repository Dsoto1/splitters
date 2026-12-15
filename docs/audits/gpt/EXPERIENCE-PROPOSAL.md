# Tile Trigger · Home and MapMaker

[Master list](MASTER.md) · [Terrain transitions](WORLD-COHESION.md) · [Switchwater](SWITCHWATER.md)

**Proposal for owner review · 15 December 2026.** Source review of [main 43d6a48f](https://github.com/Dsoto1/splitters/commit/43d6a48fc7054d708ec0a5efc022886d4926d456). The examples below describe intended interactions. No game session, player study, assignment or implementation took place.

**Recommendation.** Start with two small improvements that can ship independently. Show exactly what each match button will do. Tell a creator when a style filter is hiding the piece they searched for. Both are useful before any workspace changes.

![Home study with a featured map, a mode picker and explicit direct start](design/home.png)

## Home · know what will start

Today [the first Play opens a picker](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/frontend/frontEnd.ts#L1196-L1220). [Play on the featured map](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/frontend/frontEnd.ts#L1252-L1285) can immediately launch a bot match or lead to setup. These controls make different promises under the same label.

Keep the wordmark, dark field, amber group headings and one cyan focus highlight. Give roughly a third of the width to navigation. Reserve the rest for a single preview with a short description and the action's consequence. Use the available thumbnail or plan with a text fallback. A preview change should require no additional 3D scene, model request or match preload. Keep Profile and Options in the header, version and input hints below. At narrow widths put the description under the active row and shrink the image first.

| Focus | Preview and action |
|---|---|
| Play → Quick match | “Choose a mode against bots.” Open the existing picker. Give the featured shortcut a specific label such as “Start Team Deathmatch vs bots” alongside the map name and effective size. If unsupported, offer “Set up this map” only. Keep Edit a copy available where permitted. |
| Story / Custom match | Show the next available chapter or the chosen map and rules. Preserve locked-map reasons. A change of map in Custom match continues to apply that map's defaults. |
| Split screen / Online | Keep separate, directly reachable destinations. Show local inputs needed before Continue. Online explains joining or hosting without implying that a populated lobby exists. |
| Make → MapMaker | Show the last available plan or a sample. Enter through the existing open and recovery flow. Never automatically resume an ambiguous draft. |
| Collect → Characters / Armory | Put the relevant character or collection here. Keep one destination for each editing task. |

**First visit.** Preserve the [one-time Tutorial · 2 min offer and Not now](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/frontend/frontEnd.ts#L1395-L1446). Leave practice and tutorial links in the picker. Show the current Easy bot guidance. Team Deathmatch, Deathmatch and Capture the Flag each name the actual offered map. Keep Pick map and rules as the escape to Custom match.

**Returning player.** [Again currently recalls the map and mode](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/frontend/frontEnd.ts#L1676-L1682). [Quick setup derives team size from the recommendation and device cap](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/frontend/quickPlay.ts#L56-L92). Show “Same map and mode” plus the resolved size on this baseline. [Lane A's T02 candidate](https://github.com/Dsoto1/splitters/blob/bc9f57ea4333f11d7a47772446410e9c44b7b97e/packages/client/src/frontend/frontEnd.ts#L1642-L1671) already handles sizes and custom replay on its branch. Reuse it after integration. Promise the same custom settings only when the restored setup actually matches. Hide stale choices. If size changes after a device or seat change, explain the difference and require a new confirmation. On load failure keep the existing selection with Retry and Back.

**Controls.** Keep Up/Down across groups, Q/E or LB/RB between groups. Right enters the preview actions, Left returns. Enter/A activates only the visibly focused control. A picker or dialog owns focus until closed. Esc/B closes one layer and restores its invoking control, or the nearest visible sibling if a pad change hid the row. On the [seat screen](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/frontend/frontEnd.ts#L1474-L1524) guests join and change their own seat. Only the host advances or launches. A disconnect should pause confirmation and identify the affected seat.

## MapMaker · find, change, return

[Main has five workspaces](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/editorModes.ts#L17-L26). Follow the [approved sequence](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/docs/QUEUE.md#L43-L62) as the owners of each tool move it.

| Workspace | Left browser | Right inspector |
|---|---|---|
| Build | Parts, structures, remaining legacy tiles until conversion | Bay, storey, opening, linked-copy scope |
| Dress | Props, lights, styles and structure paint | Material, extent of change and related pieces |
| Gameplay | Spawns, placed objectives, objects, bot routes | Selected object and its rules. Scripted objectives use “mission steps” |
| Ground | Shape, Cover, Roads and paths, Sky | Brush footprint, path or water settings and affected area |

Keep the 4 m bay grid, Play test and Here visible. Leave modes, global rules and time of day in the Map card. [Ground keeps its eleven tools](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/docs/MAPMAKER_TERRAIN.md#L154-L163). Reuse the [folding left rail](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/leftRail.ts#L4-L41) and [right dock](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/rightDock.ts#L23-L33). Respect compact and hidden states until the creator asks to inspect something.

**Coordinate with terrain.** [Ground work at 0bd925ea](https://github.com/Dsoto1/splitters/blob/0bd925eacc48dd62b812a230f388dcaa00a7014d/HANDOFF.md#L142-L143) already has Shape, Cover, Roads, Sky and Paint pending integration. Retain Paint there until Dress takes it. Its [Cover → Water shortcuts](https://github.com/Dsoto1/splitters/blob/0bd925eacc48dd62b812a230f388dcaa00a7014d/packages/client/src/editor/terrainTools.ts#L638-L648) lead to standing water under Props → Lights or a river path under Roads. Route Water through this same section. Update the destination when the liquid objects move.

### Try finding the drawbridge

The [search field says “Search all pieces”](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/index.html#L304-L318), yet [palette search excludes filtered entries](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/palette.ts#L432-L448) and [Ctrl+K uses that same lookup](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/commandSearch.ts#L58-L66). [Industrial Factory](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/editor/stylePacks.ts#L576-L597) omits the [Coastal Harbor drawbridge](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/editor/stylePacks.ts#L495-L525) under the [scenario filter](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/editor/stylePacks.ts#L691-L706).

1. With Industrial Factory selected, search “drawbridge”. Show local matches first, then **Show matches outside Industrial Factory** when others exist. Distinguish a true empty result. Use the same logic in both searches.
2. Reveal the Drawbridge card with its pack, Gameplay → Objects → Lifts & Movers and dimensions. Deduplicate shared pieces by key. Keep locks and unlock hints. Reveal leaves [Use theme](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/paletteBuilder.ts#L293-L343) untouched.
3. Select the card to preview placement. Offer up to three related existing pieces such as a ladder, quay steps or wall lamp, using catalogue tags and shared pack membership. Keep Favourites and Recent available. Cancel restores the original filter, query and position.

![A search across packs leaves the current theme in place while a bank adjustment is previewed](design/bank.png)

### Inspect the crossing without losing your place

Today [switching workspace opens the first pane and Ground clears selection](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/topBar.ts#L37-L50). Remember each workspace's last pane and scroll position for this document. A related action temporarily holds the selected ID, revision, focus, view and search. Back restores them only if still valid. Never apply a stale edit to a replacement object.

- **Deck** shows the existing [mover settings](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/entityInspector.ts#L748-L784). Label the whole assembly and distinguish editing a carried part.
- **Rules** keeps direct links to existing rules. Show what starts the motion separately from what happens on arrival. Keep the global rules drawer accessible without a selection.
- **Bank** frames one approach. Highlight terrain changes, affected props and blocked areas. Preview and Cancel leave history untouched. Apply creates one undo step. Until a safe [bank preview](WORLD-COHESION.md) exists, link to the current terrain tools. Never fit the riverbed to the moving deck.

**UX01 · P2 usability issue · source finding to verify.** In ordinary map editing, [the selected assembly displays the mover inspector](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/inspector.ts#L209-L215). It [offers “+ Add rule for this”](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/entityInspector.ts#L905-L918), but [the event table omits movers](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/logicPanel.ts#L44-L54) and [the handler returns silently](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/logicPanel.ts#L101-L109). Compare a new Drawbridge with a Button on a disposable map. Check panel visibility, rule count and undo depth after one press. Expect no change for the mover and one rule for the button on this revision. For the timed opening use [Logic → + Rule](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/logicPanel.ts#L224-L229) and target the bridge with [Send mover](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/logic.ts#L162-L165). Confidence is high in the missing mapping. Reachability through the live UI still needs confirmation. This looks like a small UI change if reproduced. Preserve the Button path and test existing links after any workspace move. Recommend replacing any unsupported shortcut with **Open rules**, retaining the existing direct rule links.

## Decision and checks

Choose **1. Keep direct featured launch with an explicit label** (recommended), or **2. Route every quick start through the picker** for a consistent extra confirmation. Under option 1 the featured pointer path remains one activation and choosing a listed mode from Home remains two. Revisiting Roads from Build after leaving Roads drops from Ground → Roads to Ground alone. These are source-based action counts excluding focus travel, load waits and first-run offers.

Before adoption, test keyboard, pointer and two pads through each Home path. Compare the displayed map, mode, local seats and team size to the host's actual setup. Check guest inputs, rapid double activation, Back during a load and reconnect. Test the editor with a restrictive pack, All, a locked result, no match, undo, a deleted selection and a reopened draft. Check 200% text, short windows, visible focus, accessible names, non-colour cues and Reduce flashing. Compare idle loading, search latency and live editor elements after repeated transitions against the same integrated build. Avoid persistent hidden panels and duplicate previews.

[Lane A's picker work and B's seat handling](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/HANDOFF.md#L39-L40) take precedence. Recheck behavior after those changes and [MapMaker recovery](MAP-RECOVERY.md). Keep the broader design in the existing Dress, Gameplay and Ground sequence. All proposed navigation state is local to the interface, with no new map format, save schema or protocol.


## Prototype checks

The illustrations are from a separate interaction study. [Mode choice](design/picker.png) and [two inputs](design/seats.png) show sample states. No game, production map or account is connected. The navigation samples stop at a preview and use fixed data. The bank preview changes the illustration only.

In headless Chromium 156 on Debian 13, tested the study at 320, 590, 736 and 982 CSS pixels, including light and dark at 320 and 736. Verified keyboard group travel, mode selection, Esc return, direct launch preview, two input choices, empty and cross-pack searches, related controls, cancel, apply and undo, and workspace return. The checks found no script errors, page overflow or measured horizontal overflow in the tested controls. Physical pads, assistive technology, runtime navigation, save behavior and usability with real players remain untested.
