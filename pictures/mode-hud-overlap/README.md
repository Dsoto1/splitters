# Mode HUD overlaps: pictures (1280 x 720; never lands)

For lane B's lead before the check of `wip/fix-mode-hud-overlap` 88ce40d86.

- `before-breakthrough-b2.png` / `after-breakthrough-b2.png`: Breakthrough, sector B, standing at target B2. Before, the
  status line ran from -77 to 1357 px (off both edges, under the minimap) and B2's marker sat on it. After, two rows
  from 198 to 1082 px, B2's marker below them.
- `after-split-breakthrough-b2.png`: two seats; the top one at B2. Each view's line wraps beside its own (smaller)
  minimap; B2's marker below it. (Sector A's zones were marked captured through the sim for this picture.)
- `before-hostage.png` / `after-hostage.png`: Hostage Rescue on glasswork_office, four hostages 45-57 m off. After, the
  nearest two keep "Rescue (F) · N m", one shows its H alone, and the one 18 px from the nearest isn't drawn.

Noted (the lead, 2026-12-17; not new, not blocking): in the split-screen top view, B2's "Plant · 2 m" sits right under
the crosshair. Standing 2 m from a target, its marker's arrow at the top edge is pushed below the status line, which in
a 360 px tall view is near the middle.
