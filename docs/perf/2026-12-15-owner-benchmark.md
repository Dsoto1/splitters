# Two players on one screen: the owner's real-machine check (2026-12-15)

Everything in docs/perf/2026-12-13-split-baseline.md was measured on a cloud machine that draws in software: its
counts carry over to a real computer, its timings don't. This is the one measurement that decides what comes next:
how two-player split screen runs on a real machine, and what per-camera body culling (`?perfoff=bodycull` turns it
off) does there. About 30 minutes. Nothing is uploaded: the game downloads each recording as a file, and you send
the files on.

**When:** once the version with body culling is out (the lead says which). Before that the switch isn't there and
the two runs of a pair are the same.

## Before you start

- The computer and browser you'd normally play on (Chrome or Edge), plugged in if it's a laptop, other programs
  closed. Two controllers (split screen's second player needs one).
- Options as you'd normally play. Leave Graphics where it is (Medium unless you changed it), and don't change
  anything between the runs of a pair.
- Each run is the same steps; only the address changes:
  - **with** body culling: the game's page as you normally open it;
  - **without**: the same address with `?perfoff=bodycull` at the end (or `&perfoff=bodycull` if the address
    already has a `?`). Reload the page after changing it.

## The runs

Four recordings: St. Jasper's with and without, then Maple Court with and without.

For each:

1. Open the page (with or without, as above). Main menu → **Split screen**, both controllers joined.
2. Map **St. Jasper's** (then **Maple Court** for runs 3 and 4), Team Deathmatch, the bots at their default fill.
3. As the match starts, press **F3** and keep an eye on the overlay for the first minute: if **unacked input**
   climbs past about 60 and stays there, or the start takes more than a minute to become playable, write it down
   with how long it lasted (that is the start stall we saw on the cloud machine).
4. Once you're playing: **Esc → Settings → Advanced: performance** (open it) **→ Record performance: Start recording**, close the menu.
5. Play **5 minutes**: both players moving and fighting. About half the time close together, half on opposite
   sides of the map (that is where body culling should matter most: each view then sees different players).
6. **Esc → Settings → Advanced: performance → Stop and save**. The browser downloads `tiletrigger-perf-<map>-<time>.json`. Rename it
   with the run: `stjaspers-with.json`, `stjaspers-without.json`, `maple-with.json`, `maple-without.json`. (Each
   recording also says which it was: the file's settings list `perfOff`.)
7. Leave the match (back to the menu) before the next run.

Optional, if there's time: a second St. Jasper's pair, or the same pair on **Low** graphics (Options → Graphics).

Every run: keep the console open (F12 → Console) and note whether `[pose-check]` or `The page fell … behind its
match` appears, and roughly when. The 2026-12-15 recordings (0.10.0, before body culling) are the baseline these
are compared with.

## What to send

The four files and a line or two: the computer (or just its graphics card), whether the game felt smooth, anything
that stuttered and where, and what the overlay showed in the first minute (step 3).

## What we read from them

`node tools/perf/compare.mjs stjaspers-without.json stjaspers-with.json` (and the same for Maple Court): frames a
second, the slowest 5 % of frames, hitches, draw calls, and each system's share of a frame: culling, shadows,
characters, the scene's draw. Body culling should show as fewer draws and less scene time with the players apart.
What decides the next task:

- **60 fps or better with two players on both maps:** split screen holds the target here; the next work is the
  bigger cases (the backlog's research topics, docs/QUEUE.md).
- **Under 60, with culling or the scene's draw the largest share:** visibility work (the backlog's room and portal
  visibility, or the shelved still-mesh grid) comes first.
- **Under 60, with characters or shadows the largest share:** distant-character rendering or the shadow pass.
- **Hitches at the start, or unacked input stuck high:** spawn-time preparation and shader scheduling, or the
  start stall.
