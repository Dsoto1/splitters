# A bot in a closed upper room on Sandgate (BOT-UPSTAIRS): real when put there, never seen in play

Lane B's weapons session, 23 December 2026, on b96a99778. Tried only, nothing changed.

- **Put into one of the closed upper rooms, a bot doesn't come out:** 20 rooms and corners, 40 s each, 0 of 20 down on the ground.
  20 to 38 of the 40 seconds it is making the crossing the list of hops names (`NavWorld.escapes`): it hops at the window sill, 1.1 m up, and drops back, as core-feel read in the code.
- **In play no bot gets there:** Team Deathmatch and Deathmatch, two seeds each, 16 bots, 8 minutes: not one bot second on such ground.

So it is right as read, and nobody sees it on Sandgate: the zombies had *risen* in those rooms, and since SANDGATE-LOST they don't. I would close it here
and take the stricter rule for bots only if a map turns up where they get into such a place. Only Sandgate was tried.

[room.ts](2026-12-23-bot-upstairs/room.ts), [matches.ts](2026-12-23-bot-upstairs/matches.ts) (run from `tools/bots`).
