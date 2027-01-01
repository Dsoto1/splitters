# Lamps through walls: raw figures

The campus map from main e12330ed0, 1 January 2027, software drawing at 1280 x 720, seven rounds a view. The page is `../2027-01-01-lamps-through-walls.md`.

- `res-medium.json`, `res-high.json`: every round and, per lamp, whether any seen point has a free line to it.
- `run.txt`: the run's own lines. **Each "pixels" line belongs to the view named on the line after it**, not before.
- `lamps2.mjs` (with `b.sh`, `v.json`) makes them, `diff.py` compares the pictures; `jd-run.mjs` holds the camera helpers. They are as run, with this machine's paths.
- `still-<view>.json`, `still.mjs`: the four outdoor views again with everything stopped.
- "noeffect" means nothing in the entrance, green, chapel and north road views: the picture drifted and the limit (`lim`) rose with it, so no lamp could fail. See the page, `../2027-01-01-lamps-through-walls.md`.
