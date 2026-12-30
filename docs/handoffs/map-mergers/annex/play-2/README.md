# The Annex, second version, to play (private preview)

**The file: [the-annex-2.json](the-annex-2.json).** It plays in the game as it is today (map format 82). It has its own name and id, so it sits beside the first one and replaces nothing.

**New against the first:** the first shot comes after about 10 seconds instead of 19. Each team starts in two rooms, one on each side: Embers low (red, 01), Tide 12 m higher (blue, 05), each with lockers and a bench. A hatch with a yellow and black edge drops you from the top level to the one below.

![Start rooms and hatch](rooms-and-hatch.jpg)

1. Download the file.
2. On the main menu, click **MAPMAKER**.
3. Click **FILE**, then **Import file…**, and pick `the-annex-2.json`. The bar at the top then says "The Annex — Pump Works 2".
4. Click **FILE**, then **Save**. In the window "Save your map", click **SAVE**.
5. Click the small **▾** beside PLAY TEST and set Bots to **11 bots**.
6. Click **▶ PLAY TEST** (or press F5). When "Click to fight" shows, click.
7. To see the other team's start: **Esc**, **SWITCH TEAM**, **RESPAWN**.
8. To stop: **Esc**, then **BACK TO MAPMAKER**.
9. Another day: **MAPMAKER**, **FILE**, **Open…**, and click "The Annex — Pump Works 2".

All but step 7 were clicked through with this exact file on 30 December, on a build of the current game, without errors; step 7 was tried with the first version. Not tried on the public site.

## Checked on this exact file

- 0 issues, 0 warnings; all 36 places reached on foot; no start sees a start of the other team.
- **Team Deathmatch**, 12 bots, 4 minutes, 12 matches, teams swapped for half: first shot in the middle after 10.1 s (8.4 to 14.3, once 18.9; 9 of 12 within 8 to 12 s). 735 downs: Embers 357, Tide 378. East climb 39 %, west climb 30 %.
- One player in 12 matches was down within the first 10 s; 14 of 877 lives ended within 5 s of a start.
- **High:** at most 101 draws and 0.29 M triangles in any of the views tried.
- Low was not measured again since the start rooms were dressed.

## For the version with the pipes, later

- The walls' concrete looks like wind-worn rock close by; the board's is flat, with board marks.
- Floor darker than the walls.
- Lamps warmer, and more of them that look lit without giving light.
- Crates in the hangars less orange.

Made again through MapMaker's own commands:

```bash
PLAY2=1 BEND=0 packages/server/node_modules/.bin/tsx docs/handoffs/map-mergers/annex/play-2/annex.mts docs/handoffs/map-mergers/the-annex.json the-annex-2.json
```
