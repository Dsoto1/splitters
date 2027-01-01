# Lamps through walls: raw figures (page to follow)

The campus map from main e12330ed0, 1 January 2027, software drawing at 1280 x 720, seven rounds a view. The written page comes later.

- `res-medium.json`, `res-high.json`: every round and, per lamp, whether any seen point has a free line to it.
- `run.txt`: the run's own lines. **Each "pixels" line belongs to the view named on the line after it**, not before.
- `lamps2.mjs` (with `b.sh`, `v.json`) makes them, `diff.py` compares the pictures; `jd-run.mjs` holds the camera helpers. They are as run, with this machine's paths.
- "noeffect" is weak evidence in the entrance, green, gym and mess hall views: so many pixels move there that a small change would be missed.
