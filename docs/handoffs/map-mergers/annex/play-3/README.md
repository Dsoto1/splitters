# The Annex, third version, to play (private preview)

**The file: [the-annex-3.json](the-annex-3.json).** It needs the game's update of 30 December (commit 8ac7b1ab5e or newer), because it uses the new pipe pieces. It has its own name and id, so it sits beside the first two and replaces nothing.

![Board, play-2, now, High and Low](boards-before-now.jpg)

**New against the second:**

- **Real pipes:** smooth bends with bolted flanges at the pumps and in the tunnel, each with a valve's hand wheel, and a bend at the valve in each hangar.
- **Concrete** is flat, with the seams and stains of its form boards; frames and railing walls are plain and lighter. Floors are darker.
- **Lamps** are warmer, crates less orange, blue and red a little calmer.
- **A slit is closed:** in the second version seven walls hung 12 cm over the floor, and one could see out under them.

The open centre, the climbs, the starts, the pickups and the ways are the same as in the second version.

1. Download the file.
2. On the main menu, click **MAPMAKER**.
3. Click **FILE**, then **Import file…**, and pick `the-annex-3.json`. The bar at the top then says "The Annex — Pump Works 3".
4. Click **FILE**, then **Save**. In the window "Save your map", click **SAVE**.
5. Click the small **▾** beside PLAY TEST and set Bots to **11 bots**.
6. Click **▶ PLAY TEST** (or press F5). When "Click to fight" shows, click.
7. To play for the other team: **Esc**, **SWITCH TEAM**, **RESPAWN**. In the middle of a match you may come back in a hangar instead of the team's start.
8. To stop: **Esc**, then **BACK TO MAPMAKER**.
9. Another day: **MAPMAKER**, **FILE**, **Open…**, and click "The Annex — Pump Works 3".

## Checks

On this exact file, with main at 8ac7b1ab5e (30 December). Map format 83; 1,267 blocks, 79 lights, 52 props, 36 starts, 31 pickups, 3 hills. Built by [annex.mts](annex.mts).

- **Ways:** all 36 places reached; at least 3.45 m of headroom on the flights; no open line from start to start. The best view of both climbs at once shows 32 % and 36 % of them.
- **Matches** (Team Deathmatch, 12 bots, 4 minutes, no score limit):

| Seed | Sides | Downs | Embers | Tide | First shot | Downs in the first 10 s |
|---|---|---|---|---|---|---|
| 91 | as built | 60 | 34 | 26 | 10.5 s | 0 |
| 91 | swapped | 64 (one by their own doing) | 34 | 29 | 10.4 s | 0 |
| 92 | swapped | 71 | 28 | 43 | 13.1 s | 0 |

- **Team switch:** in the match engine, 6 of 6 switches put the player on the other team, 6 against 6. Two seconds into the match they came back at a start of their new team (3 of 3); after a minute, at one of theirs once and at a neutral place twice. The second version does the same. In the browser, SWITCH TEAM and RESPAWN were clicked and the menu showed the new team. RESPAWN waits a few seconds after an enemy's hit.
- **In the browser:** import, save, 11 bots, play test, back to MapMaker, reopen: all 1,468 objects, no map issue, no page error of the game's.
- **Cost** at the three wide cameras. (Drawn in software, so frame times say nothing about a real graphics card. Counted before the pipes' red was made deeper; nothing else changed after.)

| | High, draws | High, triangles | Low, draws | Low, triangles |
|---|---|---|---|---|
| Second version | 87 / 92 / 103 | 222k / 224k / 287k | 53 / 58 / 74 | 111k / 112k / 199k |
| This one | 80 / 89 / 99 | 209k / 214k / 278k | 51 / 57 / 73 | 112k / 114k / 201k |

**Still unlike the boards:** the shaft is dimmer and less golden, and there are no light shafts under the roof windows.
