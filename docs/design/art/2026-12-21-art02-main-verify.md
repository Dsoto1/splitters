# ART02 and AS-E1/E2 on integrated main: browser re-verification

2026-12-21, lane A (a helper of the lead). Branch `proto/art02-verify` (notes only, never merges) with `origin/main`
3dcd041de merged in (merge c108d7984; main carries ART02 `wip/art02-finishes` and AS-E1/E2 `wip/as-setpiece-roles`,
train check/train-20261221-121819). Fresh `pnpm build` of that merge, served with `vite preview` on 127.0.0.1:5492,
Playwright Chromium (SwiftShader), 1100 × 700, `?test=1`. No product code, maps or content changed.

Script: `tools/proto/art02-verify.mjs` (now takes `PICS` and `OUT`; run as
`CLIENT=http://127.0.0.1:5492 PICS=docs/design/art/2026-12-21-art02-main-verify OUT=tools/proto/art02-main-verify.result.json node tools/proto/art02-verify.mjs`).
Result: `tools/proto/art02-main-verify.result.json`. Run time about 14 min.

## Result: 31 / 31 passed, no page errors

- The first 21 checks (as in [2026-12-21-art02-verify.md](2026-12-21-art02-verify.md)) all pass on main: palette and
  set-piece role selects offer both, walls/blocks painted, Cage Block stone role, Undo ×4 / Redo ×4 byte-identical,
  save + reload + Open…, export + import, play test struck as stone, old dustwater (format 50) unchanged.
- The export check now also asserts the format number, read from `MAP_FORMAT_VERSION` in
  packages/shared/src/map/mapKeys.ts: **79** on main, the same as before (AS-E1/E2 changed no format).
- New checks (section 8, AS-E1/E2 with the two finishes), all PASS:
  1. two free blocks painted jade and lapis with Structure paint;
  2. Save selection as set piece… (UI dialog) keeps both as the piece's own literal materials;
  3. two copies placed (the set piece tool's `placeSetPiece`), the map carries the `local.*` definition;
  4. the copy's inspector shows "Edit the piece: every copy" with *Jade Stepped Band · 1 part* and *Lapis Fan Tile · 1 part*
     under Materials of its own;
  5. Use style role (role select + button): jade part → `{role: trim}`, lapis part → `{role: stone}` in the definition;
  6. copy 1's Materials role selects offer both and take trim = jade, stone = lapis (drawn on its parts); copy 2, no
     override, wears the style's default;
  7. Make option from ticked parts: the jade part under a "Band" option (`when: {band: 'on'}`);
  8. Undo ×5 returns the doc byte for byte to just after placing; Redo ×5 byte-identical to the edited doc
     (labels: Use style role (trim), Use style role (stone), Set piece trim, Set piece stone, Make option Band);
  9. Save, reload, Open…: definition roles, option and copy 1's overrides identical (key by key);
  10. after reopening, the copy's inspector role selects still read jade (trim) and lapis (stone).
- Layout (blocks placed, selection, placing at a cell) is done by code, as before; every material, role, option, save
  and open step goes through MapMaker's UI.

## Pictures (looked at)

In `docs/design/art/2026-12-21-art02-main-verify/` (same names as the branch run, plus three new):

- `setpiece-roles-copies.jpg`: both copies from 18 m. Copy 1: left block jade stepped band, right lapis fan tile; copy 2:
  both blocks plain grey tiled stone (the style's trim/stone), so the roles and the per-copy override both work.
- `setpiece-roles-copy1-near.jpg`: copy 1 at 7 m: jade pyramids between dark rules on ochre; seven-blade lapis fans on
  ivory, half-tile offset. Clean seams, no stretching, no black or missing texture.
- `inspector-edit-the-piece.jpg`: the inspector's part ticks, Materials of its own (both finishes, a role select and
  USE STYLE ROLE each) and Option from ticked parts.
- `editor-jade_band-near.jpg`, `play-lapis_fan-near.jpg` and the rest look as on the branch: patterns intact in editor
  and play.

## Not covered

One browser (software GL), High only; the "Band" option switched Off on a copy was not tried; no play test of the
set-piece copies.
