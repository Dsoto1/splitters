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

| Saturation | today, healthy | now, healthy | today, 5 health | now, 5 health |
|---|---|---|---|---|
| Running night, Low | -12, for 1.5 s of 5 s -37 | -12 | -57, for 1.5 s of 5 s -37 | -57 |
| Running night, Medium and High | -37 | -37 | **-37** | **-82** |
| A night that stands still, all levels | -12 | -12 | -57 | -57 |

## Pictures

All from the player's own eyes at a start of Riot Junction (24, 1.6, 104), a night.

- `running-night.jpg`: Low and High, today and now.
- `medium-and-two-seats.jpg`: Medium, today and now; and two seats on one screen.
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

"Before" is the old rule put back in the page. For Low it was measured in the first build of this branch, "after" in the final one.

## Two seats, a match's end and the next one (Medium, night running)

- The first player at 5 health: -82. The second at 5: -37. Only the first seat's health greys the shared picture, so a healthy
  second player sees grey with them (bottom left of `medium-and-two-seats.jpg`). That is how it already is on Low and with the day held
  still; with
  a running day on Medium and High, so in most matches there, it is new, as nobody saw the grey. The second player's own low health shows by their dark edge
  and pulse, as before.
- The match ended with the first player at 5 health. The next one began with full health and the grey easing away.
- In all of it the setting never moved more than 2.5 in a frame (of 50 ms).

## One step that stays

If the day is switched on or off within one session, the sky's light, tint and colour change together at once, as today. No match does
this while you play.

## Checks

Nine tests in `skyGradeView.test.ts`; five fail on main's code. With the neighbours (low health, day cycle, eye adaptation, sky
grades) 44 pass, and the type check does.
