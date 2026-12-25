# The Rail Light's part of the private test page

For the capacity session, which puts the page together (`docs/verify/2026-12-24-stj-capacity/phone/page/` on `wip/stj-capacity`, "Another part
later"). Two parts: the light, on a phone and on a computer with a graphics card (High), and Market Town's mixed forest before and after, on such a
computer.

## The light

One build, `wip/rail-light`. One map, `night-house.json`, in Breakyard's place or under its own name. Rows: `rows.json`, in the order they are
played; `query` goes into the game's address, `stage` is the scene. `"on": ["desk"]`: not on a phone.

| File | |
|---|---|
| `rows.json` | what is played, with the address and the scene for each |
| `places.json` | four places in the house |
| `lights.js` | a plain script for the game's own page: `LIGHTS.before()` before the game starts, `await LIGHTS.stage(row.stage)` once the match is loaded |

**Pairs to compare:** `own` against `dark` (your light on and off); `four` against `people` (four lights); `four` against `cone` (today's cone in the same
build); `views-lit` against `views` (four players on one screen); `dark` against `none` (what bringing a light costs while it is off: the lamps' shaders
carry it then).

**What `measure.js` has to do differently here:**

1. `people`, `four`, `cone`, `views` and `views-lit` need the others alive and drawn: no `alone()`, and `quiet()` without its part for the avatars.
   `lights.js` holds them in their places itself.
2. `views` and `views-lit` are drawn by the players' own cameras: no pose. One place instead of four; the time is for the whole screen.
3. The level: a phone as the game chooses it and Low; the computer High.

Reduce flashing stays as the player has it (on): the light is the same work either way. `stage` comes back when the last light is on.

In `four` a phone lights the room with two of the four, its limit; the others show their lens. The furniture can't be shot to pieces, so every row draws the
same room. `try-lights.mjs.txt` is what tried the rows here: how it opens a row, waits and stages it is how the page can.

## The mixed forest, High on a computer

Two builds of the same map, Market Town: `wip/fix-forest-mixed` 6e1a79ca0 and the commit it stands on, a704714fa (there is no switch for it in the
game). `gamemode=core.deathmatch`, 16 places in `market-town-places.json`, once with one player and once with `&seats=2` (the first player's map of shadows is
the one that gets lighter). What a page can't tell is how much memory the graphics card holds; the change adds 330 meshes and 11.5 MB by count.
