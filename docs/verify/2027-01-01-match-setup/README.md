# Match Setup on the map's own picture (1 January 2027)

## Final (2e92f2172a, the build the browser checks ran on)

- `final-desktop.jpg` (1440 × 900): the reference, the page, both at half opacity, Team size opened, Find map, a map with a wide name and no painting.
- `final-phone.jpg`: upright (390 × 844) the same six; under them a phone on its side (844 × 390) with the page and a row opened, and a tablet held
  upright (820 × 1180) with the page and Find map.

What it costs, before and now: docs/design/MENU_REDESIGN.md on the work's own branch, "Match Setup since 1 January 2027".

Known: a phone on its side shows four of the five rows, Presets is a short scroll down. A map without a painting shows its 640 × 360 picture, soft on a desktop.
Drawn in software, in Chromium only; no real phone, tablet or controller was tried.

## First pictures

The first step, before polish. Local commits; nothing of it is on a check branch.

- `desktop.jpg` (1440 × 900): the reference, the page, both at half opacity, and Find map open.
- `phone.jpg` (390 × 844): the reference, the page, both at half opacity, a row opened, and a map without a painting of its own.
- `sandgate.jpg`: a map without a painting, on the desktop. It uses the map's own 640 × 360 picture, so it is soft at this size.

Different from the reference on purpose: every word is live (the map's full name, its category over it, the mode's own name);
Offline, Host online and Spectate stand under the rows; "Best with 24 · 64 max" and the map's maker stand under its name; the
"i" and the fit warning stand beside Find map. The chosen map keeps its place in the list's order.

## After the three mends, and a second visit (4efe938657)

`after-mends.jpg`: St. Jasper's on an upright tablet, an upright phone and a phone on its side; Sandgate, a map without a painting, upright; below, a second visit on a slow line (100 KB/s, 0.4 s delay).

Measured frame by frame on the built site, headless, software renderer:

| | Desktop 1440 × 900 | Phone 390 × 844 |
|---|---|---|
| First visit, slow line: dark backing until the small picture | about 1.7 s | about 1.0 s |
| Second visit: dark backing | none seen | none seen |
| Second visit: full picture in place of the small one | 0.13 s | 0.06 s |
| Another map and back: picture | at once | at once |
| Fetched again on the second visit | nothing | nothing |

On the second visit the small cards in the line of maps are empty in the first drawn frame and there in the next one (about 0.1 s).

Controller (a stubbed pad): coming in by A on Custom Match, and again after B, nothing has the focus until the first press; that press goes to Start match, whether it is a direction or A. B leads back to Custom Match on Home, both times.
Not tried: a real phone, a real controller, a real slow line.
