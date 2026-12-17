# Mode HUD text overlaps (found 2026-12-17 verifying HU03-05 on main 4f129d351)

Evidence for the fix; this folder is removed before the branch lands.

- `btStrip.mjs`: Breakthrough sector B at 1280x720, standing at target B2. Exits 1 on main: the mode-status line is
  1431 px wide (left -76, right 1356) and B2's marker label ("B2 Plant · 2 m") sits on the Use hint.
  Run from a checkout (for `playwright`) against a `vite preview` of a build: `node btStrip.mjs http://127.0.0.1:<port>`.
- `hu05-breakthrough-target-*.png`: the cut-off line ("…(3 TO CHOO") and the label over the hint.
- `hu05-hostage-default.png`: Hostage on glasswork_office, "Rescue (F) · N m" labels overlapping.
