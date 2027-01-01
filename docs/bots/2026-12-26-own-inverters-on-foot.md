# Their own side's Gravity Inverters, set off on foot (finding, nothing built)

Weapons session, 26 December 2026, the lead's order of 01:24 UTC. `wip/bots-slide-mine` d391662ac (the slide fix in), the
scorecard's 368 matches of 3 minutes: 14 times a bot set off an Inverter of its own side without a slide. Each match was
played again with a recorder (it came out the same) and the last 0.8 s before each one read, tick by tick.

| How it came there | How often | Where (map, mode, tick) |
|---|---|---|
| Pulled or flung, pressing little or nothing | 4 | Flatpack Depot KotH 1083 and 2250 (a Singularity Cannon's pull), 10358 (dragged at growing speed, by what not traced); Serene City CTF 2141 (flung at 17 m/s, by what not traced) |
| Came down on it from a jump or a drop | 3 | Pantry Raid TDM 7778 and Twin Spires TDM 5318 (a parkour link's end), Serene City CTF 410 (a jump in a fight) |
| It armed while they were in its reach | 2 | Halcyon Station KotH 1043 (a mate's, at its feet; it stood there and fought on), Flatpack Depot KotH 8724 (its own, over the ladder it was climbing) |
| Spawned on it | 2 | Fernwood Moon KotH 10073, Twin Spires KotH 8613 (alive for less than four ticks) |
| Stopped too late, still carried on | 2 | Flatpack Depot TDM 4664 (coasting out of a slide begun about 8 m from the mine), Cinder Foundry CTF 7567 (leftover speed after a fight's step back) |
| Climbing out of a hole (`escape`) | 1 | Express Lobby KotH 10476 |

**What the rules want:** none of the 14 is a bot that crossed a friendly mine because it was let to, and none waited its 4 s
out and stepped on. One (Flatpack Depot 2250) had been waiting for less than a second when the pull took it.

**What is left over** once the pulled and flung are set aside (nothing a bot could do): 10 in 368 matches.

Proposals, smallest first, each only on the lead's word:

1. **The slide fix looks 6 m ahead, a slide with its coasting goes further.** Flatpack Depot 4664: about 7 m gone and still
   moving. `SLIDE_FAR` 6 to 8 m, with a test; one line in the branch about to land, or a later round. 1 of 14.
2. **Spawns that look at mines.** I found nothing in the choice of a spawn that asks about planted mines, for any of the
   three. 2 of 14 here; with everybody carrying two Rewind Mines (13 matches, 21 caught) 7 had nowhere to go back to;
   the 4 of them I traced had just spawned on it (no past yet: the mine is used up and nothing happens to them). It would hold for people too, and touches spawning
   (`match.ts`), so it wants its own item and its own 368.
3. **Parkour links that end on a known mine** (`mineAhead` isn't asked about where a link comes down). 2 of 14.
4. The rest (a mine under the feet, the escape, a jump in a fight): leave them. One or two each in 368 matches.

Recommendation: 1 now if it can still ride, 2 as an item, 3 and 4 not.
