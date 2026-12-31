# NIGHT-COLOUR-JUMP: a running night keeps its colour, and low health greys it

**The fault.** The picture's saturation had two writers. The sky's grade wrote the world's -12 plus its own part (night: -25). The
low-health grey wrote -12 plus its own part, every frame. Each wiped out the other.

- **Low, day running:** the light eases for 1.5 s of every 5 s and the sky wrote only then. The picture went to -37 and back to -12 in
  one step: 4 jumps in 10 s.
- **Medium and High, day running:** the sky wrote last in every frame, so low health never greyed the picture.

**How often it happens: in nearly every match.** A map's day runs by default (24 minutes a day); of the repo's 90 maps only the 6 with
a space sky stand still. Test pages and automated runs hold the day still, which is why no picture or test showed it. So on Medium and
High the low-health grey was lost on 84 of 90 maps, at any hour. On Low the jump comes wherever the sky has a part of its own:
night, storm, sunset and dusk clearest, a clear noon not at all.

**The cure.** One place adds both parts (`skyGradeView.ts`). A match shows the sky's part only where the day runs smoothly, on Medium
and High. Everything else looks as it did, the lead's choice of 30 December: no sky that stands still changes on any level, and a
running night on Low keeps the look it has most of the time.

Two more rules, the lead's of 31 December:

- **Low health ends at -57 under every sky,** the grey the warning was designed to end in. A night no longer adds its own part on top.
- **With two or more seats on the screen nobody's health greys the shared picture,** on any level. Each seat keeps its own dark edge,
  pulse and heartbeat.

| Saturation | today, healthy | now, healthy | today, 5 health | now, 5 health |
|---|---|---|---|---|
| Running night, Low | -12, for 1.5 s of 5 s -37 | -12 | -57, for 1.5 s of 5 s -37 | -57 |
| Running night, Medium and High | -37 | -37 | **-37** | **-57** |
| Running clear noon, Medium and High | -12 | -12 | **-12** | **-57** |
| A night that stands still, all levels | -12 | -12 | -57 | -57 |

## Pictures

All from the player's own eyes at a start of Riot Junction (24, 1.6, 104), a night.

- `high.jpg` and `medium.jpg`: noon and night, healthy and at 5 health, today and now.
- `two-seats.jpg`: two seats at night, the first and then the second at 5 health.
- `running-night-low.jpg`: Low, today (in the 1.5 s of the jump) and now. Taken in the build before the two rules of 31 December, which
  change nothing for one player on Low.
- `standing-for-later.jpg`: **not built in.** What a standing night and a storm (Razor Edge, (-24, 1.6, -16)) would look like on High
  with the sky's part shown. In a match a sky stands still only if the host or the map turns the day cycle off, so this look is already
  what Medium and High show in most matches.

## Flicker check of the running night

Riot Junction, 30 frames a second, measured by the game's own check (`e2e/flicker.mjs`). Every run passes, with 0 flashes.

| | Reduce flashing | jumps before | after | biggest mean change in one frame, before | after (of 255) |
|---|---|---|---|---|---|
| Low, 10 s | on | 4 | 0 | 1.71 | 0.42 |
| Low, 10 s | off | 4 | 0 | 1.73 | 0.39 |
| High, 5.7 s | on | 0 | 0 | 0.43 | 0.44 |
| High, 5.7 s | off | 0 | 0 | 0.43 | 0.48 |

The picture greying and coming back (100 health, 5, 100 again), High, 4.5 s each, the final build:

| | Reduce flashing | saturation | biggest step in a frame | flashes |
|---|---|---|---|---|
| Night | on | -37 to -57 and back | 1.5 | 0 |
| Night | off | -37 to -57 and back | 2.5 | 0 |
| Noon | on | -12 to -57 and back | 1.5 | 0 |
| Noon | off | -12 to -57 and back | 2.5 | 0 |

All pass, and so do the same four with the old rule.

"Before" in the first table is the old rule put back in the page. For Low it was measured in the first build of this branch, "after" in the final one.

## Two seats, a match's end and the next one (Medium, night running)

- The first player at 5 health, the second at 5, the match's end with the first at 5, and the next match: the shared picture stays
  at -37 in every frame. The hurt player's own edge darkens.
- In the game a second seat comes and goes between matches. That joining and leaving at 5 health eases is shown by a test, on Low and on
  Medium and High (never more than 3 in a frame); it was not watched in the page.

## One step that stays

If the day is switched on or off within one session, the sky's light, tint and colour change together at once, as today. No match does
this while you play.

## Checks

Eleven tests in `skyGradeView.test.ts`. All client tests and the shared sky and day tests on the tree joined with main 573d828936:
743 files, 6,366 pass, 1 skipped. The type check passes.
