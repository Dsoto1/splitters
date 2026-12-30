# The Annex, to play (private preview)

**The file: [the-annex.json](the-annex.json).** It plays in the game as it is today (map format 82).

1. Download the file.
2. On the main menu, click **MAPMAKER**.
3. Click **FILE**, then **Import file…**, and pick `the-annex.json`. The bar at the top then says "The Annex — Pump Works".
4. Click **FILE**, then **Save**. In the window "Save your map", click **SAVE**. It is now kept in this browser.
5. Click the small **▾** beside PLAY TEST and set Bots to **11 bots**. That makes twelve players, the size the map is made for.
6. Click **▶ PLAY TEST** (or press F5). It starts Team Deathmatch. When "Click to fight" shows, click.
7. To see the other team's start: **Esc**, then **SWITCH TEAM**, then **RESPAWN**. Embers start low in the pump room, Tide start high in control.
8. To stop: **Esc**, then **BACK TO MAPMAKER**.
9. Another day: **MAPMAKER**, **FILE**, **Open…**, and click "The Annex — Pump Works" at the top of the list.

These clicks were done one by one in a browser on 30 December, on a build of the current game, without errors. Between them and this file only lamps changed; the file itself was then imported and played once more. It has not been tried on the public site.

[the-annex-with-bend.json](the-annex-with-bend.json) is the same map with the smooth round pipes and hand wheels. It needs a build with the pipe pieces, so not today's.

How the files are made again, from the draft and through MapMaker's own commands:

```bash
packages/server/node_modules/.bin/tsx docs/handoffs/map-mergers/annex/play/annex.mts docs/handoffs/map-mergers/the-annex.json the-annex-with-bend.json
```

With `BEND=0` in front it writes today's file.
