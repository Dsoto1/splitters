# MapMaker step 3: Styles, as the Dress workspace (plan, 2026-12-12)

**Plan; steps 3.0 to 3.3 and 3b are built (section 0). The owner answered section 10 on 2026-12-12: "recs", every recommendation
taken, so the steps of section 7 go ahead in that order.** It answers three things the lead asked for (what Dress
holds; how a style applies to a building, a set piece and the whole map; whether it needs a map format number) and
ends with the questions the owner answered. It grows from the owner's plan (docs/QUEUE.md, "3 Styles, as the Dress workspace"), the four workspaces of
docs/EXPERIENCE_REVIEW.md, "Styles as data" in docs/MAPMAKER_PARTS.md, the three paint layers of
docs/MAPMAKER_PAINTING_PLAN.md, and docs/STRUCTURE_DESIGNER.md section 10 (one-copy styles are phase 4's). The rule
holds: build on the systems we have; nothing new beside an old one left derelict.

## 0. Built so far

- **3.0** (`wip/mapmaker-dress-30`, 2026-12-12): a door with no kind takes the style's door; the ends of a Gable or
  Lean-to roof are wall.
- **3.1** (`wip/mapmaker-dress-31`, map format v69, 2026-12-12): the building keeps its look.
  - **Stored with the building:** its style (`building.style`), Materials (`building.roles`), paint
    (`building.paint`) and parts left out (`building.hide`), the last two by the part's address; a storey's style
    (`storeys[].style`, read by the game; its picker is step 3.3's). Every linked copy wears them; the Structure
    Designer's Save keeps them (fault 5); a look put on a building is its style, kept on a map in another theme.
  - **Addresses** (`deriveBuilding` → `addresses`): `<storey>:<what>:<where>`, `#n` for the nth part made there.
    `1:wall:h3,2` is the wall on grid edge h3,2 of storey 1; `0:floor:2,1` the floor of bay 2,1. Walls are one bay side
    each; a floor or ceiling slab answers to one address a bay and splits only where its bays' paint differs. Paint is
    written into the parts as they are derived, so the game still reads parts only (`setPieceParts`).
    A part has the same address on every linked copy, also on one that leaves a wall to the building beside it (its
    parapet's other sides, a corner's stones: `numberAlone`). Its number (`sp_<copy>_<n>`) differs there: a tool given
    a number, or making a copy's parts, reads the copy as it stands (`pieceAsItStands`, `editor/buildingJoins.ts`).
  - **A roof's paint** (2026-12-22): its parts are numbered along the whole roof (`0:parapet:0#3` counts the sides of a
    parapet round the outline, `0:roof:0,0#8` a sloped roof's parts from its south-west bay), so after an edit that
    changes the roof the same numbers are other parts. Each edit puts the paint back by place (`roofsKept`,
    `editor/buildTool.ts`), and so the parts left out: a side of the parapet keeps its colour, goes on in it where the
    side goes on, and a new side has none; a sloped roof that gets longer or deeper keeps its colours part for part, also
    when its ridge turns. Where one goes on over several, it has the look of the one it covers most (of equals, the
    first). A side that is gone takes its paint with it. Another kind of roof moves nothing: what the first one had
    waits by its numbers for the way back, so bays changed in between do move it.
    The base under a plinth goes by place the same way: a slab of it is named by its south-west bay, `0:plinth:0,0`,
    which is another as soon as a room is drawn to its west or south.
  - **Old data:** a copy's own look (`pack`), Materials and paint by part number are read as before and stay on top.
    Paint and hidden parts held by number are held by address, on that copy, from the first time the building is edited
    (any Build-tool edit, its plinth, a look, Materials or paint), while the numbers still point at the right parts
    (`heldByAddress`; until map format v80 they moved to the building, so to every copy). A click with Paint or Reset takes
    the clicked copy's own off that part, and the same look off every other copy, so it shows at once
    (docs/MAPMAKER_BLOCKS.md 1.5). "Update to rev N" leaves them on their parts too.
  - **"Keep current look"** (a theme change) holds what it keeps on each copy the same way. A building in the theme's
    style keeps that style as the copy's own (`pack`), so its columns, ledges and skirting stay (section "3b"; until
    2026-12-22 only its materials were kept and the trim went, or the new theme's came). What still looks different is
    pinned part by part, by address: all of it where the old theme has no style (8 of our 36). A building with a storey in a style of its
    own, which a copy's `pack` would cover, has its Materials pinned on the copy instead, and its other storeys' trim is
    the new theme's.
  - **What every linked copy holds alike counts as the structure's:** a style, a storey's style, Materials or paint across
    the piece, put on one copy, goes to all that hold the same as it (`dressBuildingCommand`); a copy in another style of
    its own is let be. The Structure Designer opens a structure as its copies show it, with all of that as its own
    (`withCopyLook`), and Save takes it off the copies; what was changed there shows on every copy. "Save as set piece" of
    one building saves it in that copy's look.
  - **Posts follow the style** (fault 2): a style file names its post look (`building.posts`: Collegiate quoins,
    Medieval and Frontier timber), replacing the guess from the style's name. The card's Posts row still wins.
  - **One file a style:** `content/styles/<id>.json` (was `content/setpieces/roles.json`), the same ids and order.
  - **Left for later steps, on purpose:** a building with no style of its own follows the map's theme for its
    materials but has square posts (derivation is per building and does not know the map; give it a style or use the
    Posts row); "My styles" hold roles only (a `building` section for them comes with 3.2's style cards); the words
    on the cards are still "Look" and "Materials" (3.2); a storey's style has no picker yet (3.3).
  - **Proved by** `packages/shared/test/dressPaint.test.ts` (the hall of section 1 with its 15 walls painted, through
    a second door, an inner wall, a room added, a posts change, a roof change and a storey added; a floor painted a bay
    at a time; old paint by number; the ladder of section 3; Save in the designer; posts).

- **3.2** (`wip/mapmaker-dress-32`, no map format change, 2026-12-16): the Dress workspace.
  - **Dress** (was Props; the page id stays `props`) holds Props, Lights and **Styles**: the Styles and paint tab moved
    here from Ground. Paint (B) is on Dress's bar only, beside the new **Change style** (C).
  - **Styles tab:** first a line "Map theme: X · its style: Y" that opens the Map card at Structure theme (the theme
    and ground chips left the top bar; Ground → Cover still names the ground theme), then the panel (what you hold,
    This copy / Every copy of it on this map for kit set pieces, "Put the selected piece in X", the last change and
    "Clear its paint too"), then the style cards in three groups: This map's styles (the theme's style first), My
    styles (rename, delete, Save to my styles; was My looks on the Set pieces tab) and All styles. Each card is a
    picture of the sample house (`styleSampleBuilding`) in that style, made at runtime like other set piece pictures.
  - **Change style:** pick a card (or Alt-click a piece to pick its style up), point at a building or set piece (the
    status says "Change style: Bus Shelter (2 copies) → Brick yard (now …)"), click. A building's style is stored
    with the building, so every linked copy wears it; a kit set piece's is on the copy, or every copy with the scope.
    Paint and Materials stay on top (the ladder of section 3); "Clear its paint too" clears them and keeps the parts
    left out. One undo step, "Change style".
  - **Words:** "Look" is "Style" on the card's row, the paint layers, the hints, the dialogs ("Save as my style") and
    the keys list. The Map card's group keeps the name Look (it holds the themes); Materials keeps its name (ladder 2).
  - **Left for 3.3:** the Storey scope and a storey's style picker, the `upper` rule, My styles' `building` section
    (they still hold roles only), and the `editordress` flow of section 8.
  - **Proved by** `packages/shared/test/changeStyle.test.ts`, the editor mode and layout tests, and the editor e2e
    flows (Dress, C, the theme line, Change style on the shelter, My styles). Pictures:
    `docs/pictures/dress-32-*.jpg`.

- **3.3** (`wip/mapmaker-dress-33`, no map format change, 2026-12-17): storey styles.
  - **One storey:** Change style's scope has a third choice, **One storey of a building**: a click puts the storey under
    the pointer (the part it lands on; else the level being edited) in the style, stored on that storey
    (`storeys[].style`), so every linked copy wears it and a saved structure keeps it. The map theme's card puts the
    storey back in the building's style. The status says which storey ("Change style: House, storey 2 (3 copies) →
    Frontier Dust (now Medieval Village)"); one undo step, "Change style (storey 2)". On a kit set piece the scope is
    the copy. A building of two storeys or more has a **Storey styles** row a storey on its card ("The building's (X)",
    or a style). A storey in a style of your own carries it into the map's `lookDefs`.
  - **The `upper` rule:** a style file's `building.upper` gives materials by role to the storeys above the ground storey
    (Medieval Village: `stone` is Timber and Plaster above its castle stone). It reaches a building in that style, one
    following a map theme whose style has it, and a copy in a style of its own (old data); a storey with a style of its
    own wears that style's roles instead (its own upper rule is not used). The pipeline checks its materials.
  - **How the game knows:** the walls, floors and posts of every storey above the ground (and the parapet and walled
    gable ends over the top storey, which carry its walls up) now name their storey in their material (`{ role, storey }`, in the format since v69), whether or not it has a style; the ground storey's name one
    only when it has a style of its own, so a one-storey building derives exactly as before. A building saved before
    this step picks the upper rule up at its next edit. Kit set pieces and every shipped map are unchanged.
  - **Ladder** (section 3), proved level by level: paint, Materials, a storey's style, the structure's style with its
    upper rule, the theme's; a copy's own style (old data) stays on top of the building's storey styles, as in 3.1.
  - **Left out:** My styles' `building` section (posts, the upper rule; the trim too, since 3b) needs a field in the map's
    `lookDefs`, a format change (v80), so it waits for the lead's call; My styles still hold roles only. The building
    wears the style as it is saved, so what its style gives beyond the roles goes from it: since 2026-12-22 "Save as my
    style…" names it before you save (`lookLossNote`, shared editor/myLooks.ts: read off the building before and after,
    so the words go by themselves once My styles hold it). A storey's post look (timber,
    quoins) still follows the building's style (a storey's style changes its posts' materials, not their shape). The
    roof slab over the top storey stays the roof's (its edge shows as a band of the building's roof material between
    a restyled top storey's walls and its parapet or gable ends, as it does under any style): a storey's style is its
    walls, floor and posts (section 4), and that band is step 3b's cornice under roofs, like the band at each floor.
  - **Proved by** `packages/shared/test/storeyStyle.test.ts`, `storeyStyleChecks.test.ts` (GPT's UX01 checks: linked copies
    turned and mirrored, one Undo, paint kept, My styles saved before 3.3, the roof over a styled top storey) and the `editordress` e2e flow (section 8). Pictures:
    `docs/pictures/dress-33-*.jpg` (the storey mix in MapMaker from above and top-down, as played from the street near and far; the Styles tab with the scope on One storey; the workspace).

- **STYLE-TRIM F2a** (built apart, on a map format number still to be given; docs/design/art/2026-12-29-style-trim/FORMAT.md):
  "Save as my style…" keeps the trim that is worn, in the style (`lookDefs[].building.trim`), and the posts' look, with the
  building (its own `posts`). The upper storeys' own materials stay too (`building.upper`; the owner's call, a commit of its
  own), so nothing a shipped style gives is lost and the dialog's notice has nothing to say. A piece or a style that uses the new fields is wrapped where it is kept outside a map (`map/needs.ts`).

- **STYLE-TRIM F2b** (with F2a): **Trim…** beside Rename… in Dress → Styles → My styles sets a style's patterned band, damp
  base (light, medium, strong) and cornice, each in a material of the style or one from the library; what else its trim holds
  stays and is named. In My styles and in the map, one undo step (`editor/lookTrim.ts`, client `lookTrimDialog.ts`).
- **STYLE-TRIM F1**: **Mark as walls** on the card of a set piece of your own ("Edit the piece: every copy"); a step list's
  `{"op": "walls", "sides": "both"}`. The rules: `editor/wallTrim.ts`; pictures: docs/design/art/2026-12-29-style-trim/F1.md.

- **3b** (`wip/mapmaker-dress-3b`, no map format change, no protocol change, 2026-12-18): the Trim pass.
  - **In the style file:** `building.trim` (content/styles/<id>.json; README there) names the kinds a style gives, each
    in a material role (`{ "role": "trim" }`, through the building's ladder: Materials, a storey's style, the upper
    rule) or a material of its own (`{ "material": …, "tint": … }`): `course` (a string course at each floor above the
    ground, over the floor slab's edge: the band of floorboards round the walls is gone), `plinth` (round the ground
    storey's foot, stopping at doorways; down past a raised floor's base), `skirting` (inside, round every room, both
    faces of an inner wall), `sills` (under windows), `lintels` (over square windows and doorways), `cornice` (under the
    roof, a band and a cap over the roof slab's edge: the band 3.3 left out), `pilasters` (on outside walls three bays
    long or more, at the bay lines clear of openings and posts). A kind left out isn't made; a style without `trim`
    makes nothing. A storey in a style of its own wears that style's trim.
  - **Opted in (the owner kept each as pictured, 2026-12-19, with a lighter sill for Medieval Village):** Collegiate
    Gothic (course, plinth, sills, cornice and
    pilasters in its dressed stone; oak skirting), Imperial Arena (every kind, in white marble; walnut skirting), Urban &
    Civilian (course, sills, lintels and cornice in concrete; skirting), Medieval Village (an oak course where the
    timber storey meets the stone, a darker stone plinth, oak skirting, and sills in a lighter oak, `core.oak_planks`
    tinted `#9d95c2`, a step lighter than the frame's oak beam so they show against the dark lower wall: the owner's
    pick, 2026-12-19; before and after in `docs/pictures/mapmaker-trim-medieval-sill-compare.jpg`). Every other style is
    unchanged.
  - **Look only:** `editor/buildingTrim.ts` builds the boxes in the building's frame from what deriveBuilding made
    (walls by address, openings from their edge styles' pieces, posts); `map/setPieces.ts` `setPieceTrim` places them
    as a copy expands, each in its look's material, as `trim` boxes (drawn with the other trim by buildMapDecor; never
    in collision, the navmesh or a map file). The map as played carries them (`setPieceTrim`, beside `basementCuts`),
    so a joining player's welcome brings them, read back with checks (map/validate.ts). Old clients ignore the field
    and draw no trim; nothing else changes. No two boxes of one kind overlap with a face at one height (no flicker);
    an outline edge another building stands beyond gets no outside trim.
    The same list carries the ends of a gable's and a lean-to's barge boards (`boardEndTrim`, GABLE-FOOT, 2026-12-25), and
    those belong to the roof, not to a style: every such roof has them, also one saved before, each in its board's paint.
  - **Shipped maps draw the same:** they hold no building made of parts, and kit set pieces never take trim (the
    all-maps tests pass unchanged).
  - **Proved by** `packages/shared/test/buildingTrim.test.ts` (each kind where it belongs, counts on a 4 × 2 house;
    only the kinds named; opting out makes nothing, every style without trim and every kit piece; the parts and
    collision unchanged with trim on; no overlapping tops; a storey's style's trim; a copy turned and mirrored; the
    welcome round trip and a bad field ignored). Pictures: `docs/pictures/mapmaker-trim-*.jpg` (each opted-in style
    from the street, Suburban Chaos without trim beside them, inside three of them, the row from afar, MapMaker's view
    and top-down, Low and High graphics near and far).
  - **Cost:** the first check (run 50344306001) was red on perf (mapmaker) "Save with 10 copies" (878 and 782 ms of
    600; main 561). Not the trim's own working-out (a few ms) but the faces: the copies' trim took the Save's redo to
    1,144 of 4,563 drawn boxes to clip again, just past the quarter where `updateVisibleFaces` (map/facesUpdate.ts) fell
    back to a full pass (about 200 ms against 65 for the partial one). It now falls back past 40 % (partial stays
    cheaper to about half). Locally, branch against main on one machine: 222 against 231 ms, and at a 2.5x CPU throttle
    (CI-like) 564 against 549 ms (before: 374 against 206 ms).
  - **Left for later:** a building can't say that it has no trim: kept through a theme change ("Keep current look") from a
    theme without a style to one of the four whose style gives some (castle, temple, imperial, medieval), it gets the new
    style's (32 of the 1,260 changes from one theme to another; it needs a field in the map format). The sizes are fixed
    in code (`TRIM` in buildingTrim.ts), not per style; trim follows the
    building's outline, so a deck or a stair gets none, and a free-standing wall only its foot (counted 22 Dec: in
    Collegiate, Medieval Village and Imperial Arena the plinth on one face and the skirting on the other, in Urban City
    one of them; nothing on top of it); a hand-painted wall keeps its trim in the
    style's look (paint is one part's, the trim is the style's); the Styles cards' pictures don't show trim yet (they
    draw the sample house's parts only), and the card has no row per kind (the owner picks per style in the file, then
    a card row if wanted).

## 1. Where we are

**It mostly exists.** A building drawn with the Build tool already wears a look: its parts name five material roles
(stone, floor, roof, trim, wood), and the Look row on its card re-skins it in one pick. Step 3 is today's looks, grown
and given a home, not a new system.

![One house, six looks](pictures/mapmaker-dress-today.jpg)

*One house (5 × 4 bays, two storeys, a gable roof), the same shot in six of today's looks. MapMaker's own view, with
the upper storey drawn solid and the guides hidden for the picture.*

**Everything that decides how a thing looks today:**

| Word today | What it is | Stored | Where the player meets it |
| --- | --- | --- | --- |
| Structure theme (36), Ground theme (11) | the map's base | the map | two chips on the top bar, which open the Map card's Look |
| Style Pack (14) | the pieces that go with a look: tiles, props, gameplay pieces | nowhere (a palette filter) | the palette's picker ("This map's themes") |
| Look (15 shipped; "My looks", up to 32 a map) | materials by role, plus a door, a glass and a facade kind | on each placed copy (`pack`) | the card's Look row; Save as my look… |
| Materials | one role changed ("all its stone") | on the copy (`overrides.roles`) | the card's Materials rows |
| Paint | one surface or part, by hand | tiles and blocks; on a copy, by the part's number (`overrides.paint`) | Environment → Paint; the Paint tool (B) |
| Posts, a stair's "Made of", a door's kind | part looks | in the building | the building, stair and wall cards |

**What is wrong.** Each line was checked in the code, by a test or in the pictures.

1. **Five words for one idea** (theme, Style Pack, look, materials, paint), met in four places. Props is its own
   workspace and Paint sits under Environment.
2. **A look only swaps materials; the parts that should follow it don't.** The corner posts are plain square posts in
   every look: the card says "From its style", but that reads `building.style`, which is in the format since v60 and
   which nothing ever sets. The door is the same steel door in every look: the wall card says "From the building's
   look", but a building's door never asks the look for its kind. The gable ends wear the roof's material. Every
   floor's edge shows as a band of floorboards round a stone house.
3. **A look is all or nothing.** A stone ground storey under a timber upper storey means painting every upper wall by
   hand: 29 parts on this house (the second picture).
4. **Bug: that hand paint does not stay put.** Paint on one part of a building is stored by the part's number, and the
   numbers change when the building is edited. Test: a 4 × 4-bay hall, each of its 15 walls painted in turn ("This
   surface only"), then one edit. After a second door, 12 of 15 had their paint on a different part (one on the door
   itself); after an inner wall, 5; after a room added on one side, all 15 (one on a floor). "Parts left out"
   (`overrides.hide`) is stored the same way.
5. **A structure loses its look on Save.** The Structure Designer offers the Look row and the Paint tool, but Save
   keeps the shape only. Tried in the browser: a structure given Medieval Village in the designer, saved and placed,
   stands in the map theme's look. Each copy has to be dressed again by hand.
6. None of the 90 shipped maps holds a building made of parts yet (they hold 379 kit set pieces: 44 with their own
   look, 32 with Materials changes, 1 with painted parts), so what follows changes no shipped map's picture.

![What a style should bring](pictures/mapmaker-dress-target.jpg)

*Top: today, one pick of the look. Bottom: the same three dressed by hand with today's tools, as one click of Change
style should leave them.*

## 2. What Dress holds

Dress takes the Props workspace's place on the top bar (Build · **Dress** · Gameplay · Logic · Environment · Paths
until steps G and 5 fold the rest). Three tabs:

| Tab | Holds | Comes from |
| --- | --- | --- |
| **Props** | furniture, clutter and dressing, this map's theme first | the Props tab, as it is |
| **Lights** | lamps, neon, fire and liquids | the Lights tab, as it is |
| **Styles and paint** | the styles as cards with a picture each (This map's, My styles, All), then the materials and tints | new: the styles; moved: Environment's Paint tab |

- **Tools on Dress's bar:** Select, Place, Erase, **Paint (B)** and **Change style**. Paint leaves Build's and
  Environment's bars; B from anywhere opens Dress with Paint armed, so the key keeps working. (The mock gave Change
  style the Y key, which is Bot hints today; it gets a free key when built.)
- **Ground paint (Shift+B) stays with the ground tools** (Environment → Terrain today, Ground → Cover after step 5).
  The two painters are never mixed (painting plan, direction 1).
- **The theme chips leave the top bar.** The Structure theme and Ground theme stay where they are changed today, in
  the Map card's Look, with the warning and "Keep current look". The Styles tab's first line says what the map wears
  ("Map theme: Castle Keep · its style: Collegiate Gothic") and opens that card.
- **Room dressing:** "Dress room" (tile rooms) and More → Dress all bare rooms stay as they are; **Dress a room…** in Dress →
  Props furnishes any other room (28 Dec 2026, docs/MAPMAKER_BLOCKS.md 3.3); saved fit-outs are phase 4's and will live here.

## 3. One style system: three words, one ladder

| Word | Means | Was |
| --- | --- | --- |
| **Theme** | what the whole map wears where nothing else is said (plus its sky and ground) | Structure theme, Ground theme: unchanged |
| **Style** | what one structure wears: materials by role and the look of its parts | "Look", "My looks", the role packs; the Style Packs keep their job (which pieces the palette shows first) under the same names |
| **Paint** | what you put on by hand | Materials rows and Paint |

The more specific wins, as today (painting plan, "The layers"):

1. **Paint** on one part or surface.
2. **Materials**: one material across the structure ("all its stone").
3. **A storey's style** (buildings).
4. **The structure's style.**
5. **The map's theme**, through the style that goes with it (or the theme's own slots where it has none).

A theme change still only changes level 5, with the same warning and counts.

## 4. How a style applies

| To | How | What changes | Stored |
| --- | --- | --- | --- |
| **The whole map** | Map card → Look → Structure theme (as today) | everything that says "Map theme's"; loose tiles | the map's theme |
| **A building or saved structure** | Change style: pick a style card, click the building (or the Style row on its card) | its materials, and the parts that follow a style (below). Never a wall, an opening, a stair's shape or the roof's shape: **Change style never changes collision** (corner posts aside, below) | with the building, so every linked copy wears it and a saved structure keeps it |
| **One storey of a building** | Change style with the scope on Storey, or the storey's row on the card | that storey's walls, floor and posts | with the building, on that storey |
| **A kit set piece** | Change style, or the Style row (today's Look row) | its materials, door, glass and facade, as today | on that copy, as today; a scope adds "every copy of it on this map" |
| **Loose tiles** | nothing new | they wear the theme and your paint until converted to parts | as today |

- **Default: "Map theme's".** A building with no style of its own follows the map, as today. Giving it a style fixes
  it: a Medieval house stays medieval on a Frontier map.
- **Paint stays on top.** Change style keeps hand paint and Materials changes (as a Look change does today); the
  result line offers "Clear its paint too".
- **Hover says what a click does:** "Change style: Barracks (3 copies) → Medieval Village". Alt-click picks up the
  style under the pointer. One undo step.
- **One copy only** (a copy in another style, a paint job on one copy): built in phase 4 (docs/MAPMAKER_BLOCKS.md 1.6): the first
  change to a linked copy asks whom it is for. What maps hold on a copy (`pack`, `overrides`) is read as that copy's own
  and stays on top. After a change for all copies the result line says how many keep their own look, with Clear overrides too.

**The parts that follow a style** (look only; the posts, doors and gable ends are in the second picture, set by hand):

- **Corner posts:** the style names its post look (Collegiate: quoins; Medieval and Frontier: timber). This replaces
  today's guess from the style's name. The card's Posts row still overrides it. A post look moves a corner's inside
  faces by at most 0.2 m and never passes the outline, exactly as the Posts row does today: the one place a style
  touches collision.
- **Doors with no kind chosen:** the style's door (oak, blast, saloon, sliding), which the wall card already promises.
  Door kinds are looks only: every kind opens, locks and blocks the same way (schema, `DOOR_STYLES`).
- **A stair's "Made of"** where the player has not chosen one.
- **Gable ends** in the wall's material, not the roof's.
- With pictures (step 3b, built: section 0): the band at each floor, skirting, sills and lintels, a cornice, pilasters,
  from the style file's `building.trim`, look only.

## 5. What a style is (data)

Today's look file, grown. The 15 role packs move from one file (`content/setpieces/roles.json`) to one file a style
(`content/styles/<id>.json`, as docs/MAPMAKER_PARTS.md names it), **with the same ids**, so every map and saved look
keeps working, and roles.json goes. A style keeps its `roles` (stone, trim, floor, paving, roof, wood, metal, facade,
door, glass) and gains an optional `building` section, look only:

```json
{
  "id": "medieval", "displayName": "Medieval Village", "themes": ["core.medieval"], "stylePack": "medieval",
  "roles": { "stone": { "material": "core.pbr_castle_stone", "tint": "#c8c2b0" }, "door": "oak", "…": "…" },
  "building": { "posts": "timber", "stairs": "wood", "gable": "walls", "upper": { "stone": { "material": "core.timber_frame" } } }
}
```

`upper` is the one rule in the first version: materials for the storeys above the ground storey (stone below, timber
above, in one click; question 4). "My styles" are today's "My looks" (the map's `lookDefs`, still at most 32), and Save
as my style… also keeps the `building` section. Styles stay plain data: no uploads, nothing generated in the game.

## 6. Map format: v69

One number, taken when the first step below starts (the lead holds v69 for it). All new fields are optional and the
migration from v68 is the identity: old maps load and draw unchanged.

| Field | For |
| --- | --- |
| `building.style` | the structure's style. In the format since v60; this step starts writing it |
| `building.roles` | Materials across the structure |
| `building.storeys[].style` | a storey's style |
| `building.paint`, `building.hide` | paint on one part and parts left out, **by the part's address** (its storey, what it is, its bay or bay side: "storey 1, wall, south side of C4"), never its number |
| a part's role may name its storey | so the game resolves a storey's style without knowing how the building was derived |

- **Paint by bay.** A wall is painted one bay side at a time (the unit the grid already names), not one run of wall
  whose length depends on where the openings are. A run splits only where its paint differs.
- **Old data.** A copy's own look, Materials and paint keep being read where they are. Paint stored by part number is
  turned into addresses the first time its building is edited in MapMaker, while the numbers still point at the right
  parts.
- **The game reads it in one place** (`setPieceParts`, shared by the client, the host and the server): maps stay
  declarative data.
- **A style of your own goes where the building goes** (2026-12-22, shared `editor/mapLooks.ts`). A map draws only from
  its own `lookDefs`. A kit set piece names its style on the copy (`pack`), a building in its definition (`style`, and
  its storeys'), and everything that moves pieces about asks both: deleting and exploding (a style leaves the map only
  when nothing in it names it), copy and paste, placing from My structures, Update to a newer version, and the Structure
  Designer (it draws the styles of the map, then of your library, and Save brings them onto the map). Until then most of
  them asked the copy only: deleting any set piece took your style off every building that wore it. Coming into a map, a
  style never replaces the map's own of the same id; over 32 the step is refused, saying so. A map that has lost one
  names the building in its list of problems (`setpiece.style`, a warning): the style's card and a click on the building
  put it back.
- **And its file takes the style along** (2026-12-22, client `editor/storage.ts`). Export… writes the styles of your own
  a structure names beside its fields (`looks`, the map's own before your library's); Import… checks them like the
  piece and puts those of the pieces it saved into My styles. One of yours is never replaced: when it is another one
  under the same id, the toast says that yours stays. A build from before reads the piece and leaves the styles.
  Delete on a style's card names the structures of yours that wear it: a map keeps its own copy, they only name it.

## 7. Steps

Each is its own branch, check and pictures. Sizes as in QUEUE.

| Step | Size | What the player gets | Format |
| --- | --- | --- | --- |
| **3.0 What the cards already promise** | S | a door with no kind takes the look's door; gable ends in the wall's material. Could ride a daily fix batch | none |
| **3.1 The building keeps its look** | M | style, Materials and paint stored with the building, by address: paint stays put through any edit (bug 4), Save in the designer keeps the look (5), posts follow the style (2). Style files in `content/styles/` | v69 |
| **3.2 Dress** ✓ built | M | the workspace of section 2, Change style, the style cards with their pictures, the words of section 3 ("Look" becomes "Style"), the chips to the Map card | none |
| **3.3 Storey styles** ✓ built | S–M | a storey in another style; styles with an `upper` rule; the Storey scope | (in v69) |
| **3b Trim pass** ✓ built | M | the band at each floor as a string course, skirting or plinth, sills and lintels, a cornice under roofs, pilasters on long walls: look-only parts in the style file, never colliding. Pictures of each for the owner to pick, per style | none |

## 8. How it is proved

- **Shipped maps draw the same:** every map's set pieces expanded before and after each step, compared part for part
  (the all-maps test). No shipped map holds a building made of parts, and kit set pieces keep reading the fields they
  read today.
- **The bug's test:** the test of section 1 (15 painted walls, then a second door, an inner wall, a room added, plus a
  posts change, a roof change and a storey added) passes with every paint on the part it was put on.
- **Unit tests** for the ladder (each level wins over the ones below; a copy's own stays on top) and for Save in the
  designer keeping style, Materials and paint.
- **An e2e flow** (`editordress`): the workspace and its tabs, B and Change style, a storey style, paint that survives
  an edit, a saved structure placed in its style.
- **Pictures for the owner** at each step: the sample house in all 15 styles (before and after 3.0 and 3.1), the
  Dress workspace, a storey mix, and the trim choices.

## 9. Risks

- **Paint by bay makes more parts** where a wall is painted (a run splits at the painted bay). Only there; a
  building must still fit the parts one piece may have, so the step adds a check that says so before the limit.
- **Two places hold a look for a while** (the building's, and a copy's own from before v69). The ladder says which
  wins (the more specific; at the same level the copy's own), and the card shows a copy's own with a Reset.
- **Moving the role packs to `content/styles/`** touches the content tables and their checks; ids don't change, and the
  all-maps comparison catches a slip.
- **The renames** ("Look" to "Style") touch the tutorial text, the tooltips and the e2e flows that read them.

## 10. Questions for the owner

Numbered, multiple choice; ✓ marks the recommendation. "Recs ok" takes every ✓.

**Owner, 2026-12-12: "recs": recs ok, every ✓ taken (1a, 2a, 3a, 4a, 5a, 6a, 7a; relayed by the lead).** So: the
words are Theme, Style and Paint; a building's look lives with the building; a style also brings corner posts, doors
with no kind, a stair's material and gable ends; storey styles come in 3.3, and a style may give its upper storeys
their own rule; a theme keeps its slots for loose tiles until the Tiles tab retires; the order is 3.0, 3.1, 3.2, 3.3,
then the Trim pass; 3.0 goes into a daily fix batch and 3.1 lands on its own, ahead of the rest of step 3. Map format
v69 is taken when 3.1 starts (its claim goes in HANDOFF on that branch).

1. **The words:**
   a. Theme (the map), Style (a structure; today's "Look" and "My looks"), Paint (by hand) ✓ · b. keep "Look" ·
   c. one word, "Style", for the map's too
2. **Where a building's look lives:**
   a. with the building: every linked copy wears it and a saved structure keeps it; one-copy changes come with phase 4
   as planned ✓ · b. on each copy, as today (a structure placed again starts in the map theme's look)
3. **What follows a style besides materials:**
   a. corner posts, doors with no kind chosen, a stair's material, gable ends in the wall's material ✓ ·
   b. materials only (today)
4. **Storey styles:**
   a. in step 3 (3.3), and a style may say its upper storeys differ (Medieval: stone below, timber above) ✓ ·
   b. the player's choice only, no rule in the style · c. later
5. **Themes and styles in the data:**
   a. one ladder on screen now; a theme keeps its own slots for loose tiles until the Tiles tab retires in phase 4,
   then becomes the map's style ✓ · b. merge them in the data now (every shipped map re-proved, a larger step)
6. **Order:**
   a. 3.0, 3.1, 3.2, 3.3, then the Trim pass as 3b ✓ · b. Dress (3.2) first, the data after · c. the Trim pass
   before storey styles
7. **3.0 and the bug** (a door that follows its look, gable ends as walls, paint that stays put) **before the rest of
   step 3 has its turn:**
   a. yes: 3.0 in a daily fix batch and 3.1 as its own landing, since they fix what is wrong today ✓ ·
   b. wait for step 3's turn

## 11. Not in this step

- Glass in a building's windows, inside walls in another material than outside (a wall is one block, one material),
  painting single faces: candidates for the Trim pass's pictures, not promised here.
- Wall and opening kinds (railing, half wall, window, arch) and room ceilings: they are shapes, so they stay Build's
  choices; a style only gives them their look.
- St. Jasper's generator shapes (buttresses, battlements) and the harbour piles: they join Collegiate Gothic and
  Coastal Harbor as ornaments when those maps are rebuilt from parts (the map rework, plan item 5).
- One-copy styles and paint, Make unique, repeat rules (all built since: docs/MAPMAKER_BLOCKS.md), prop groups and room
  fit-outs: phase 4.
- New materials, player uploads, anything generated in the game (CLAUDE.md, Content rules).
