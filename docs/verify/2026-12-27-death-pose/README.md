# DEATH-POSE: the measuring scripts

Two scripts for matches without a hub in a headless browser, on a built client (`packages/client/dist`).

- `node long.cjs <dist> <out> <map> <bots> <seconds> <preset> <kill every ms> <late ms> <query> <stay|fade> <gun>`: a long Team
  Deathmatch; kills runners, counts held guns by owner once a minute after a memory clean-up, and once more after leaving.
  Its `draws` is a running sum: divide by the frames. Counts are read after each picture.
- `node fall.cjs <dist> <out> <map> <kind>...`: one bot in each look falls; says whether its gun is still shown and how high.
