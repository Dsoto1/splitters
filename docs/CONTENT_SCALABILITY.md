# Content scalability plan (owner-approved picks, 2026-11-03)

Analysis from the claude/launcher-ui-map-cards session, asked for by the Project Control Center (Workbench).
The owner said "i like your picks": every ★ below is decided. Notes are not orders: each step is still
scoped, done on its own `wip/` branch, green on a `check/` branch, then fast-forwarded to `main`.

## Order of work

1. **Menu's first download** (do before the remaining style packs).
   - **Problem:** it is at about 798 of 800 KB gzip (`node tools/ci/bundle-budget.mjs packages/client/dist`).
     Pack tile geometry (`packTiles*.ts`), the full prop table (`props.generated.ts`, about 240 KB of source)
     and `STYLE_PACKS` reach it through `map/catalog.ts`, but the menu draws none of them.
   - **Fix:** load those content tables when a match or MapMaker opens, like maps already are
     (docs/LOADING.md; `virtual:map-index`). Also add top-level-side-effect hygiene: `/* @__PURE__ */`, and
     lazy maps as in `serverRules.ts`.
   - **Goal:** room for every future pack and prop.
2. **Generated files per pack, and one rebuild command** (do before the remaining style packs).
   - **Problem:** parallel branches and accounts collide in `content/props.json`, `props.generated.ts`,
     `thumbs/palette.json` and its atlases, `provenance.json` and the lock files. Whoever merges second
     rebuilds them by hand.
   - **Fix:**
     - split props into `content/props/<pack>.json`, as characters already are;
     - give each style pack its own palette atlas file;
     - add `pnpm content:rebuild`, which runs build → preview → atlas → `content:build` → `content:check`
       after a merge.
   - **Done** on `wip/per-pack-content` (2026-11-04; HANDOFF): props in `content/props/<pack>.json`, an atlas per
     content pack and per Style Pack's tiles, locks and provenance one sorted line per entry, `pnpm content:rebuild`.
3. **Weapons, throwables, classes and abilities as data:** see "Weapons as data" below. **Done** on
   `wip/weapons-data` (2026-11-04; not merged): all five steps, with one part of step 4 left as it was (below).
4. **Vehicles, turrets and NPC roles as data:**
   - vehicles and turrets (`sim/mounts.ts`): speed, health, seats, weapons;
   - NPC roles (`sim/npc.ts`): health, speed, damage, size.

   Same pattern as weapons: JSON → generator → `.generated.ts`, behaviour stays in code.
   **Done** on `wip/vehicles-npcs-data` (2026-11-04; not merged; HANDOFF): `content/vehicles/<id>.json` (17 placeable
   mounts and the 2 route crafts) and `content/npcs.json` (18 roles, explicit codes in `content/codes.lock.json`
   `npcRoles`), `tools/content/vehicles.mjs` and `npcs.mjs`, fixtures `vehicles-resolved.json` and
   `npc-roles-resolved.json` deep-equal. How to add one: docs/CONTENT_PIPELINE.md, "Vehicles, turrets and NPC roles".
5. **Pickups as data** (`sim/items.ts`): heal, armor and ammo amounts, respawn.
   **Done** on `wip/pickups-data` (2026-11-04; not merged; HANDOFF): `content/pickups.json` (73 pickups in palette
   order and the pickup `rules`), `tools/content/pickups.mjs`, fixture `pickups-resolved.json` deep-equal. Pickups have
   no network code (they travel as their id). How to add one: docs/CONTENT_PIPELINE.md, "Pickups".
6. **Library materials as data** (`map/materials.ts`): colour, pattern id and settings; the pattern painters
   stay in code (`client/materials/patterns.ts`).
   **Done** on `wip/materials-data` (2026-11-04; not merged; HANDOFF): `content/materials.json` (149 materials in palette
   order, 35 themes, 30 tint swatches), `tools/content/materials.mjs`, fixture `materials-resolved.json` deep-equal.
   Materials and themes have no network code (maps store their id). Left in code: the ballistic class (derived from the
   id and category, `sim/gunplay.ts`) and the terrain grounds (`map/terrain.ts`, stored by index in maps). How to add
   one: docs/CONTENT_PIPELINE.md, "Materials and themes".
7. **Tiles as data, as the base of the planned MapMaker overhaul** (HANDOFF "After the style packs").
   - **Today:** each pack is 400–900 lines of procedural TypeScript (`packTiles*.ts`).
   - **Target:** a tile is a list of parts from a shared kit (box, wall with opening, gable roof, stair, arch,
     column, pier on piles…) with sizes and materials, in `content/tiles/<pack>.json`. The pack entries
     (`STYLE_PACKS`) become JSON too.
   - **What it buys:** fixes such as upside-down roofs and floating trims happen once, in the shared parts.
     MapMaker can later let the owner make tiles. It fits "maps are declarative data".
   - **Before starting:** scope it with the owner.
   **Done for the core kit** (owner's scope "1a") on `wip/tiles-data` (2026-11-04; not merged; HANDOFF):
   `content/tiles/core.json` (the 71 tiles catalog.ts defined, palette order; each part names a kit builder and its
   numbers) and `content/tiles/edges.json` (the 17 edge styles: label, collision segments, trim, openings, glass,
   corner, facade and dressing flags), `tools/content/tiles.mjs`, fixture `tiles-resolved.json` deep-equal (the kit,
   every edge style at six sizes, and what all 88 maps build). Tiles and edge styles have no network code (maps store
   ids). Left in code: the part builders, the room options and facades, the auto/open rule, `TILE_DIMENSIONS`, and the
   Style Pack tiles drawn by code (`paint(box, …)` in `packTiles*.ts`, a later step). How to add one:
   docs/CONTENT_PIPELINE.md, "Tiles and edge styles".

Not worth moving: behaviour code (mine arming, abilities' mechanics, VFX), sounds and skies (already data), and
maps (already data).

## Weapons as data

**Problems today:**
- Families (`FAMILY_DEFAULTS` in `sim/gunplay.ts`, merged with per-weapon overrides in `gunplayOf`) are the
  right idea.
- Defaults are spread over three places:
  - the `weapon()` default block and the `sidearm()`/`longarm()` helpers in `sim/weapons.ts`;
  - the families in `gunplay.ts`;
  - stopping power by category in `sim/impact.ts`.
- Tuning is written as positional number lists (`acc(...)`, `kick(...)`).
- The exotic arsenal uses a legacy `recoil` + `spread` path.
- Design intent lives in comments.
- **Network codes come from object order** (`weaponCode`: "added last so every older weapon keeps its code").
  Class codes come from `CLASS_IDS` order (`classSay`).
- Ability numbers are constants inside `ClassPlay` (`CLOAK_SECONDS`, `OVERCHARGE_*`,
  `SENTRY_REBUILD_SECONDS`, `DISPENSER`).

**Decided (★):**
1. Families plus per-weapon overrides.
2. One file per weapon.
3. Ticks stored, the Workbench shows seconds and RPM.
4. Convert the legacy recoil to family-style kick, proven identical.
5. Holds are edited only in the grip tool.
6. Abilities: numbers in data, behaviour in code.
7. Start after the Snow pack and the Market Town/dropship branches are on main.

**Data:**
- `content/weapons/families.json`: global defaults (today's `weapon()` block) and the 10 families, with
  named fields.
- `content/weapons/<id>.json`: name, category, slot, family, model, only the values that differ, an explicit
  network `code`, and `notes` for design intent.
- `content/throwables.json`.
- `content/classes.json`: explicit codes.
- `content/abilities.json`: numbers per ability kind.

**Generator:** `tools/content/weapons.mjs`.
- It checks the schema.
- It cross-checks references:
  - ammo types, models and sounds exist;
  - slots are 0–9;
  - codes are unique and never reused;
  - classes name real weapons.
- It writes `weapons.generated.ts` (and `equipment.generated.ts`: throwables, abilities, classes). The runtime keeps `gunplayOf`.
- Behaviours (projectile kinds, alt fire, status, the ability handlers) stay in code. The data names a
  behaviour and gives its numbers.

**Proof of no change:**
- First commit a fixture of every weapon fully resolved: the definition, `gunplayOf`, and the code.
- Add the same for throwables and classes.
- A test then deep-equals the data-built tables against the fixture.
- Run the `arsenal` e2e as usual.

**Workbench fields** (`.control-center/workbench.json`; format in Dsoto1/dashboard docs/WORKBENCH.md):
- **Weapons:**
  - name, category, slot, family, model;
  - damage, pellets, range, falloff, head and leg multipliers;
  - fire rate shown as RPM, reload and raise shown in seconds;
  - magazine, reserve, pickup;
  - base and ADS accuracy, kick strength;
  - projectile speed, splash and fuse;
  - heat;
  - bot desirability and range.

  Each field shows "from family" or overridden, with a reset. Not editable: id, code, kind, holds.
- **Classes:** name, role, blurb, health, speed, weapons, ability and its numbers.
- **Throwables:** name, max, interval, splash, fuse.

**Steps** (all done on `wip/weapons-data`, 2026-11-04; how to add a weapon: docs/CONTENT_PIPELINE.md):
1. Fixture test. **Done:** `packages/shared/test/fixtures/weapons-resolved.json`, `weaponsData.test.ts`.
2. One-off extraction to JSON plus the generator, proven identical. **Done:** `content/weapons/`,
   `tools/content/weapons.mjs` (`pnpm content:weapons`), `content/codes.lock.json`.
3. Throwables, classes and abilities. **Done:** `content/throwables.json`, `content/classes.json`,
   `content/abilities.json`.
4. Fold the legacy recoil into kicks, proven identical. **Done for the camera kick** (Pulse Pistol, Gilded
   Pistol, Railgun now carry an explicit `kick`; on the family weapons `recoil.kick` was never read).
   **Not done for the legacy spread bloom** (`recoil.bloom` / `maxBloom` / `recover`), because it can't be made
   identical with the family spread model (`accuracy`):
   - bloom recovers by a fixed angle on every tick without a shot; spray recovers only once the trigger has been
     let go for a full fire interval;
   - `maxBloom` caps the bloom alone; `accuracy.max` caps the whole cone, movement and air included;
   - aiming down the sights is instant (×0.55, scoped ×0.35); `accuracy.ads` blends in over `adsTicks`;
   - an unscoped shot from a scoped weapon adds its penalty before the stance multiple; the accuracy path adds it
     after;
   - giving a weapon an `accuracy` also changes bots (burst discipline reads `accuracy.tight`).
   It stays on the old path for the Pulse Pistol, Gilded Pistol and Railgun (bloom 0 on the last two); on family
   weapons `recoil.maxBloom` only sets how long bots fire bursts. Moving them to `accuracy` is a feel change: the
   owner's call.
5. Workbench collections and a "how to add a weapon" section in docs/CONTENT_PIPELINE.md. **Done:**
   `.control-center/workbench.json` (weapons, weapon families, classes, class abilities, throwables).

**Risks:**
- network codes;
- the menu bundle (step 1 of the plan first);
- lost comments (hence `notes`).
