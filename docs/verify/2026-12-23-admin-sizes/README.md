# Sizes an admin sets on a dedicated server, over map changes (SERVER-SHRINK)

Lane B's lead, 23 Dec 2026, 09:48 to 09:50 UTC. GPT's wish: "Retest admin sizes." A real server in one process, our own
maps, an admin over a socket who sets the number of players and changes the map; no page, no hub.

- **The mode round:** `wip/lane-b-modes` 4c7020d24. **Main:** the shared and the server code of 04b5b43ac.
- Maps in Team Deathmatch hold: Diamond Park 72, Frost Basin 48, Pump Tower 14.
- The script: `cd <checkout>/packages/server && node --import tsx <admin-sizes.mts> <checkout>`, 40 seconds a side.

| What the admin does | The number of players, map by map | Main | The round |
|---|---|---|---|
| nothing, the server asks for 24 | Diamond Park 24, Pump Tower 14, Frost Basin 24, Diamond Park 24 | the same | the same |
| teams of 10 on the first map | 20, Pump Tower 14, Frost Basin 20, Diamond Park 20 | the same | the same |
| teams of 30 on the first map | 60, Frost Basin 48, Pump Tower 14, Diamond Park 60 | the same | the same |
| teams of 5 on the small map | 24, Pump Tower 10, Frost Basin 10, Diamond Park 10 | the same | the same |
| teams of 10 and 8 on the first map | 18 (10 v 8), Pump Tower 14, Diamond Park 18 (9 v 9) | the same | the same |
| only the bots' skill, on the small map | 24, 14, 24 | the same | the same |
| 30 in Deathmatch, then teams | 30, Pump Tower 14, Frost Basin 30 (15 v 15), Deathmatch 30 | the same | the same |
| bots off in Deathmatch, then teams | 1, Frost Basin 2 (1 v 1), Deathmatch 1 | the same | the same |
| nothing, the server asks for no bots | Diamond Park 1, Pump Tower, Deathmatch on Frost Basin, Diamond Park | **1, 14, 1, 2** | **1, 1, 1, 1** |

So whatever an admin sets goes on over smaller and larger maps as before, cut only by a map's own most, and the one
difference is the repair: a server without bots stays without them.

Two things that are the same on main and not changed by this round:
- Teams of different sizes (10 and 8) come back from a smaller map as equal ones with the same number of players (9 and 9).
- Bots turned off in Deathmatch: a team mode afterwards has one bot against the only player.
