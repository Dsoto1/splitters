# Styles

One file a style (docs/MAPMAKER_DRESS.md section 5; before map format v69 these were the role packs of `content/setpieces/roles.json`, with the same ids: an id never changes, maps name them).

Set-piece role packs (docs/SET_PIECES_PLAN.md, docs/CONTENT_PIPELINE.md "Set pieces"): what each material role a set piece's parts name is in one look, so a piece re-themes. A placement names its pack (`pack`); one that names none takes the pack listing the map's theme under `themes` (a theme belongs to one pack at most), else the theme paints it (stone: walls, trim: trim, floor and paving: floor, roof: roof, wood and metal: solids). Roles: stone, trim, floor, paving, roof, wood, metal (a library material in content/materials.json and an optional tint), facade (a room facade: map/tileOptions.ts FACADES), door (a door style: map/schema.ts DOOR_STYLES), glass (breakable, reinforced or none). `stylePack`: the Style Pack (editor/stylePacks.ts) it goes with. Maps name a pack by its id, so an id never changes. Edit, then run `node tools/content/setpieces.mjs`.

`order`: its place in the list (the first style that lists a theme is that theme's). `building` (optional, look only): what a Build-tool building in this style takes besides materials. `posts`: the look of the posts that come where its walls meet (`square`, `round`, `quoin`, `timber`, `pillar`). `upper` (MapMaker 3.3): materials by role for the storeys above the ground storey (Medieval Village: stone below, timber and plaster above); a storey with a style of its own wears that instead.

After a change: `pnpm content:rebuild`.
