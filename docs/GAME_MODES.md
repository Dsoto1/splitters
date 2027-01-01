# Game modes

| Mode | ID | Teams | Score limit counts | Map needs |
| --- | --- | --- | --- | --- |
| Deathmatch | `core.deathmatch` | none | kills | spawns |
| Roulette | `core.roulette` | none (its Teams variant: 2) | kills and bonus points | spawns (any Deathmatch or TDM map) |
| Team Deathmatch | `core.tdm` | 2–8 | team kills | spawns (team spawns optional) |
| Capture the Flag | `core.ctf` | 2 | captures (default 3) | a **Flag Base** per team |
| King of the Hill | `core.koth` | 2–8 | seconds on the hill (default 120) | one or more **Hills** |
| Elimination | `core.elim` | 2–8 | rounds won (default 5) | what TDM needs |
| Last Man Standing | `core.lastman` | none | rounds won (default 2 up to 16 players, 1 above) | what Deathmatch needs |
| Co-op | `core.coop` | players vs NPCs | none (logic ends it) | NPC encounters |
| Fort Wars | `core.forts` | 2 | captures (default 3) | a **Flag Base** per team (any CTF map) |
| Disc Arena | `core.discs` | none | knock-offs (Match Setup suggests them by the players: 10 with 2, 20 with 6, 30 with 12) | listed in the map's modes (decks over a void) |
| Breakthrough | `core.breakthrough` | 2 (attackers, defenders) | sectors (the attack's reinforcements and the sector clock end it) | **Sectors**, their **objectives** and each side's **spawn groups** |

**Classes** isn't a mode but a match setting for any mode with weapons
(see below).

Teams, team sizes and team spawns work the same in every team mode (see
[TEAMS.md](TEAMS.md)). A team spawns on its own spawn points if the map has
any. Objective modes replace kill totals with their own team score on the
scorebar and scoreboard. The round ends at the score limit or the time limit,
and the higher team score wins.

**The final tick counts whole** (owner, 2026-12-15; audit ME01, ME03): when a
score reaches the limit, everything else that scores in the same simulation
tick still counts (falls credited to whoever knocked you off, burns and
poison, other kills and captures, whatever the players' slot order), and only
then is the result decided: the higher score wins, level is a draw
(`Match.scoreLimitReached`: the round ends at the end of that tick). Two
players finishing each other at the cap in the same tick both score (15-15,
40-40: a draw). Nothing scores after the result, so the board, the winner
banner and every player's career summary agree. In free-for-all, the most
kills wins and level at the top is a draw. Capture the Flag's captures and King
of the Hill's seconds wait for the tick's end the same way; Bomb and Hostage end
on a round won, which happens once a tick in the mode's own step, after the
tick's kills (nothing later in the tick can change it).

## Spawns, protection and awards

Every mode spawns people and bots by one rule (docs/BOTS.md, "Spawning"): each spawn point is scored for its
distance to the nearest enemy, enemy sight lines to it, fresh deaths near it and armed mines it stands on (team modes on shared spawns: living
teammates near it and each side's own end of the map, so the sides don't swap ends; spawning beside a teammate picks
one no enemy can see), and one is picked at random
among the safest few. A point nobody has looked at for enemies in sight is never given: where
the best few are in view, the next ones down are looked at too (`spawnChoice.test.ts`). **Everyone gets a point of their own** (owner, 2026-11-18: "not all clumped on one another"): a
point someone stands on (within 1.5 m) or one given out this tick is never picked while another is free; free-for-all
uses every spawn point on the map, team bases included, when the shared ones are fewer than the players; and once every
point is taken the player starts beside the chosen one, 3 m out (then 1.6 or 4.5 m, up to 6 m) on walkable floor, clear
of everyone (sim/spawns.ts `spawnTaken`, Match `besideSpot`; `packages/shared/test/dmSpawns.test.ts`). A server filled past
the map's team sizes gets extra points for the players who are there, in the play area only; when even those are full, a
less safe point is used before anyone starts inside a teammate (`spawnDouble.test.ts`; four small Capture the Flag bases
can still run out of room from 40 players on: Cinder Foundry, Diamond Park, Void Yard, Bunker Cross). Team modes keep to
their own sets the same way. Deathmatch and Team Deathmatch give every respawn 3 s of **spawn protection** (Roulette 2 s):
nobody else's damage gets through until it runs out or you fire, throw or strike. The numbers are data:
`content/match-play.json` (`node tools/content/match-play.mjs` checks them and writes
`packages/shared/src/content/matchPlay.generated.ts`).

**The respawn key** (K, down on the D-pad, Respawn in the pause menu; for whoever is stuck) does nothing for 5 s after an
enemy's last hit (owner, 2026-12-23), in every mode: pressed at 5 health it took the kill, the point and the assist from
the enemy. A hit on the vehicle or gun you are in counts as one on you (a tank's crew can't be hit itself). A hit of your
own, a teammate's or the surroundings' neither starts the five seconds nor makes them longer; a refused press isn't kept
for later. Who gets a kill or an assist is as before. The seconds left are sent to that player
alone (`PrivateState` `rw`); after a change of host they are forgotten (`RESPAWN_KEY_CALM_SECONDS`;
`packages/shared/test/respawnUnderFire.test.ts`).

**A new round** of Elimination, Bomb, Hostage Rescue or Breakthrough, and each Fort Wars phase, starts everyone at their
own spawns, last round's survivors too, as the match does: all leave the field before the first comes back
(sim/modes/roundStart.ts), so no squad spawn puts a player beside a teammate where the last round left them
(`packages/shared/test/roundStartSpawns.test.ts`). **After a change of host** Elimination, Bomb and Hostage Rescue play
the round in play, or the one a break led to, from its start with everyone in it, said as "Round N"; whoever was down
came over down before, so a side that had just lost a round lost the next on its first tick. The round's number is the
rounds won plus one, or the checkpoint's own (`ModeLogic.roundToPlay`, `Match.handedRound`), as an Elimination round can
end with no winner (`packages/shared/test/roundHandover.test.ts`).

**Joining while it plays** (`Match.comeIn`; `packages/shared/test/joinAgain.test.ts`, and played at random in
`joinRandom.test.ts`): joining never gives a side a life.

- **Elimination, Bomb, Hostage Rescue**, a round in play: whoever joins, person or bot, waits for the next round, unless
  somebody of that side who stands makes room in the same moment; a place is taken as it is, standing or fallen. For
  whoever fell in the round and joins again (Spectate, then Join game) a bot that is out makes room first; one that
  stands goes only when their side has no other, and leaves them its place.
- **Zombies, Horde:** the same in a wave, but a first join plays at once. Whoever fell in the wave and joins again waits
  for the next, and so does a bot in their place. Whoever left it standing left their life to the bot in their place:
  joining again they get the place of a bot that stands, or wait for the next wave when all of them have fallen. With no
  bot in their place it is still theirs, unless a fallen friend joined again in the very moment they left and has it.
- **Modes with respawns:** a person who left play and joins again in the same match waits the respawn delay, with no
  death counted; a first join, and the bot that fills a place, come in at once. Whoever has watched since before play
  began (Match setup, the countdown) hasn't played yet: theirs is a first join.
- **Breakthrough** besides: an attacker who joins again costs a reinforcement, but a respawn paid for before they left is
  theirs, unless a bot has used it or the sides have changed since. On an empty pool they get the place a bot that stands
  gives up for them, after the respawn delay (a newcomer to the attack at once); a bot that is out gives way first, and
  then, or when nobody makes room, they go behind the last of those who fell on it. Defenders wait their own, longer
  delay.
- **On a new connection** the same holds: whoever's link closed while they watched, or whose held place ran out, joins
  again under their key and is no newcomer (`Match.leavers`: the latest 64 to go, until the next match; a change of host
  takes them along). A place that ran out stays with the bot in it, with its score: the player starts a new one.
- **At once, as ever:** the first on an empty side, the warm-up, the break, between matches. (Not on Breakthrough's empty
  pool: an attack with nobody on it gets no life from whoever joins it, see its "Nobody on one side".) A change of host is
  no joining. Whoever waits without having had a body yet looks from their side's first spawn point.

**Awards** (sim/awards.ts), on the scoreboard at the end of every match (any mode), each to one player still in it
(ties to the lower slot; an award nobody earned isn't given):

| Award | For | Needs |
| --- | --- | --- |
| Most Accurate | the most rounds fired that hit an enemy, as a share (shots of bullets and pellets; launchers, grenades and melee don't count) | 25 rounds fired |
| Longest Streak | the most kills in one life | 3 kills |
| Nemesis | the most kills of one opponent ("downed X 6 times") | 3 kills of them |
| Most Revenge Kills | the most kills of whoever downed you last | 1 |

Roulette adds its own after them: Shapeshifter, Giant Slayer, Moonwalker (Lunar) and Unluckiest Roll. Fireteams adds
**Best Squad** (the squad with the most squad points) and a **Squad MVP** for every squad (its member with the most
points; on the scoreboard each squad's line names it, and the awards panel shows yours): docs/BOTS.md, "Fireteams Part
3". The thresholds are `content/match-play.json` `awards`.

**Assists** (every mode; owner, 2026-11-28, "player score only"): hurting an enemy (a player, a bot or an NPC) that
someone else downs within `ASSIST_SECONDS` (10 s) is an assist, Fireteams' rule for every mode (sim/squadScores.ts
`AssistTracker`, kept by the match: `Combatant.assists`). Nothing scores an assist on a team kill, a fall or an NPC's
kill; a hit on a teammate never counts; a player who leaves or changes sides takes their recent hits with them. Each
player's and bot's own score only: the scoreboard's **K / A / D**, the kill feed's assister (small after the killer,
"+N" for more), a quiet **Assist** note under the crosshair for you (eases in and out, no flash), rank points (an assist
is 5, content/ranks.ts) and the career (`assists`); Fireteams' squad points and Squad MVP count them as before (5).
**The team score never counts them** (it stays kills, captures, rounds). The wire: the score entry's `a`, the kill
event's `as` (the assisters, latest hit first), the checkpoint player's `a` and the chain carry's `assists`
(`packages/shared/test/assists.test.ts`).

**Callouts** (the `callout` event): downing whoever downed you last is **revenge** ("Revenge on X!"; "X got their
revenge" to them); the same player downing you `callouts.nemesis` times (3) in a row with none back becomes your
**nemesis** ("X is your nemesis: 3 in a row"; "You're Y's nemesis" to them). Only the two players involved see them.
Awards and callouts follow the person, not the slot: a player who leaves takes their tally with them (Match.remove →
MatchAwards.forget), so someone who joins in a bot's place starts fresh (no Longest Streak or Nemesis for the bot's
kills, no Revenge on them for the bot's); a person away whose place is held keeps theirs when they take it back
(audit BT04).

**A round in flight is its shooter's** (audit A3 / BT04; `Match.firedBy`, `Match.here`;
`packages/shared/test/roundsInFlight.test.ts`): a bullet still in the air when its shooter leaves the match keeps
flying by their rules, on the team they fired it for. It hits their enemies, passes their former teammates with
friendly fire off (hurts them as the setting says with it on), respects spawn protection, and does the damage it
would have done. Nobody is credited: the death has no killer in the feed, and there is no kill, team point, streak,
assist, award hit, hit marker or career entry for anyone, least of all for whoever has the shooter's slot by then
(the `impact` event names no shooter: `s` is -1, with no `q`). A shooter whose place is held and taken back, a body
a bot took over where it stood, and a shooter who died before it landed are still its shooter and get the kill. A
shooter who changed team before it landed: the round stays on the old side, credited to nobody. With friendly fire
on, who a round can hit is worked out for its own shooter (a teammate standing in the line of fire takes it whether
or not they have a round of their own in the air).

The same rule covers **projectiles** (BT04-P fix 1; `Projectile.by` and `side`; `packages/shared/test/bt04p*.test.ts`,
one file per source; docs/match/2026-12-20-bt04p-sources.md): rockets (a guided one flies on straight, steered by no
one, once its shooter has gone), grenades and other throwables, mines, a disc in the air, and what they spawn (cluster
bomblets, an airstrike's bombs, a split disc). A mine keeps the side it was laid for: it trips under that side's
enemies, never under its former teammates (friendly fire off), and under the one who laid it once they have left or
changed team; bots read it as that side's. A thrower who spectates and comes back is a new combatant: their earlier
mines and grenades are nobody's. Its events (`explode`, `land`, `bounce`, `float`, `knock`) name no shooter (`s` -1)
once they have gone, and nothing it hits (vehicles, ammo boxes, the map's destructibles) remembers whoever has the
slot. Fire, toxic and goo fields and the Singularity's collapse (BT04-P fix 2; `Zone.by` and `side`) are their
maker's the same way, and so are the burn, poison and ice they leave on someone (`statusBy`: `{ by, side }`): they go
on as lit, hurting whom the maker's side could hurt, credited to nobody once the maker has gone or changed team. A
splash on a field of the same kind tops it up only for the same side (and the field is then the newer thrower's);
another side's lays a field of its own. The credit for a fall after a disc's, Overdrive's or harpoon's shove (BT04-P
fix 3; `knockedBy`: `{ by, side }`) is the shover's on the side they shoved for, and nobody's once they have gone or
changed team. A sticky grenade rides on the person it struck (fix 4; `stuckTo` is the combatant): if they leave it goes
off where they were, as when they die, never on whoever takes their slot. A built sentry comes down when its builder
changes team (fix 5; `Classes.onTeamChange`), as when they leave or change class, for a bot moved to keep the teams
even too.

## One of each character

Every mode (owner, 2026-11-30 and 2026-12-30; `sim/oneOfEach.ts`): in a match nobody plays a character somebody else
plays, on either side, people and bots alike. An outfit counts as the character it dresses (`lookBase`). NPCs, the
soldiers and creatures a map places, don't count.

- **Automatic draws skip taken characters:** bots as they are added or refilled, Random characters at each spawn, and
  Roulette's next card, streak picks, rerolls and Swap on kill. Where the match deals the characters (Random
  characters, Roulette) those of the living are taken. Elsewhere everybody's are, down or not, and those of people who
  watch, are away or left and may be back.
- **Roulette:** a card on a player's hand (the next one, or on an offer not chosen from yet) that somebody else becomes
  is dealt again from the free ones, and its files load as soon as the player's private state names it. A chosen card is
  kept for whoever chose it.
- **A player's pick beats a bot's.** A bot with the character of a player who joins comes back as another at its next
  spawn (before play begins, at once), with a name for it. Until then the player has a free character that plays the
  same (size, health, speed), and a line says so. When a bot makes room for them it is that bot, among bots alike.
- **Two people with the same pick:** the first in the match keeps it (one screen: the lower seat). The later one has a
  free character that plays the same, is told, and has their own at the first spawn that finds it free. Their saved pick
  stays as it is.
- **Nobody has to give way in the middle of a life.** (Swap on kill, and a host who changes Bot characters during a
  match, still change a body at once.)
- **Casts:** the bots written into a map stay as they are written, two alike too, but for a player's pick. Before play
  begins the player has the character and that bot a free one that plays the same; its name, team, skill and style stay.
  Whoever joins later has a free character until that bot is down: it comes back as another, and the player has their pick
  at their own next spawn. The bot has its written character again at the first spawn that finds it free. The bots written
  into a co-op mission's map never change: there the player keeps the free character. In the host's own bot set the first
  of two alike keeps the character, and a player's pick beats both.
- **Another pick on coming back** to a held place (the `look` of the guest's hello) counts from the player's next life,
  by the same order; the body they left is theirs until then.
- **Names:** where every life brings another character (Roulette, Random characters) bots have general names, kept for
  the match, since a name after the first character would soon be on another one.
- **Too few characters** (a narrow Bot characters setting with many bots): some come twice, and a line says so once.
- **A new host** carries on with everyone as the character they are (the checkpoint's `look`), and a pick a player waits
  for comes back with their own hello. Where the match deals the characters `look` is the pick, and they are dealt anew. A bot that keeps its character
  has that character's size, speed and full health, in the life it is in and in every later one.

Who has what is read from the match's slots when a look is chosen, never per frame, and there is no message for it: a
spawn event, Roulette's private state and the roster carry the looks as before. The same seed deals the same
characters. Tests: shared `oneOfEach.test.ts`.

## Player caps

Each map has a **recommended** and a **most** player count for every mode it plays (free-for-all and team modes;
co-op squads keep their own sizes). MapMaker sets them in Map properties, **Players by mode** (empty
fields show the automatic caps; Auto goes back to them); they are `metadata.playerCaps` in the map file, by mode.
A mode without its own takes the **automatic caps** (`autoPlayerCaps`, sim/matchSetup.ts):

- **recommended:** free-for-all, the map's recommended most (Max players) as far as its spawn points go (one each;
  free-for-all counts the shared spawn points, or half of all of them when that's more); team modes, the map's team
  layout in all, else its recommended most;
- **most:** as many as its spawn points serve (3 each, as the match's spawn waves and made-up spawn points do), its
  fought-over area holds (80 m² a player: the ground its spawns, pickups and objectives span, up to twice that for
  maps that stack floors 16 m or more) and three times the recommended, never below the recommended; even in team
  modes.

For example Sandgate: Deathmatch 16 recommended, 48 at most; Team Deathmatch 16 / 48. Citadel Deathmatch 12 / 36;
Crossroads Deathmatch 11 / 33, TDM 16 / 48; Iron Coast TDM 48 / 128.

Match Setup's map picture says "Best with 16 · 64 max": the recommended, and the most the size controls take (this device's and
the mode's limit, not the map's most, which it was until 1 January 2027); a phone leaves the bots' skill out for it. The pause
menu shows the map's own as a chip ("16 best · up to 48") and in the fit check (more than the most is a problem with
a "Use 16" button; more than recommended is busy). Map changes and the rotation keep a match within the most: the
fill drops to it on a smaller map, and on a dedicated server the next bigger map fills up again to what the admin
asked for; the rotation skips a map whose most is below the people in the match.

## Between matches: the vote on the next map, and parties

**The flow** (`sim/mapVote.ts`; dedicated servers and Host Service `server.ts`, browser hosts and offline
`matchHost.ts` with the page's `session.ts`): the match ends → the scoreboard (and its awards) with the vote under
it → the winner on screen for 3 s → everyone travels there; the next match starts about 20 s after the last one
ended (12 s vote, 3 s winner, the map's load and the start countdown). Nobody is sent back to the menu.

- **The ballot:** 2 or 3 of our own maps (the suite; never community maps) that play the mode just played, whose
  player cap for it (above) holds the people in the match: the rotation's next map that fits first, then the rest of
  the rotation, then the suite in a random order. The map just played is left out unless nothing else fits. Fewer
  than two fit: no vote, the rotation goes on as before (an empty rotation replays). A rotation entry plays its own
  mode; suite maps play the mode just played.
- **Who votes:** people (players and spectators), one vote each, changed freely until it closes. **Bots don't vote**
  (chosen over random bot votes: a vote you can't explain isn't fun to lose); offline your vote is the vote.
- **The winner:** most votes; a **tie goes to the host's vote** when the host voted for one of the tied maps (a browser
  host is a player), else to the tied map that comes first on the ballot (a dedicated server has no player of its
  own); nobody voted: the first map (so a quiet match carries the rotation on). A winner in the rotation moves the
  rotation there (`MapRotation.moveTo`): it carries on after it.
- **The host's setting:** pause menu → Host → Rotation → **Vote on the next map** (on by default; a browser keeps it
  in `cs.mapVote`); off is plain rotation. Browser tests (`?test=1`) keep the old replay unless they ask (`&vote=1`;
  `&vote=0` turns it off anywhere); the perf tools measure one map with it off. Dedicated: `MAP_VOTE=0` (server and Host Service config `mapVote: false`),
  and admins switch it in game (`{ c: "rotation", vote }`), kept for the next start by the Host Service.
- **On screen** (`game/mapVoteHud.ts`, `#map-vote`): the scoreboard moves up, the awards sit between it and the vote;
  a card per map (its picture, name, mode, votes, a bar), the seconds left. **1-3** (keyboard), a click or a tap
  votes; your card is lit cyan, the winner orange. The mouse is free while it's up (the pause menu waits for Esc). The
  card with your XP stands above it too, for the last five seconds; where it has to scroll, its buttons stay in sight.
- Not for chains and playlists (a won co-op map goes where its "Next map" says), MapMaker TEST, or a Story match
  played alone (its card waits for your choice; docs/CAMPAIGN.md).

**Party presets** (Match setup, under the size presets; `PARTY_PRESETS`): Lunar Roulette, Spear Fight and **Fireteams**
(Team Deathmatch where every person leads a squad of bots, squads sized to the map's teams; on a map without Team
Deathmatch or under 8 a side it moves to one that suits: docs/FIRETEAMS_PLAN.md, "Part 3"). Host online and the invite
link below bring a party in, on one side while bots make room for them.

**Parties** (`net/party.ts`): a party is a random tag a tab keeps (sessionStorage). Invite links carry it
(`?join=CODE&party=TAG`: the host's in the Host tab, and anyone's who joined by code in the Match tab), so whoever
follows one is in your party. `hello` carries the tag; a host keeps it on the player (`Combatant.party`, the roster's
`py`), and **in team modes a joining member takes a bot's place on the team most of their party is on**
(`Match.takeOverBot`, `partyTeam`), while it has a bot to give way; **else the usual balance, and the party's team only
where no other is filled less, each against its own size** (`partySide`): four friends in a match without bots play two
against two, and in Breakthrough the first friend comes against the host, so the round begins. Random and fixed sides
(Match setup) are drawn as for anyone then. The players of one screen stand beside its first player as long as there
is a bot there to make room, or no bot at all (docs/SPLIT_SCREEN.md, question 6). Travelling (the vote, the rotation,
Change map) everyone rejoins the next match with the same tag, by the same rule; the host's own screen sits down first,
all its players together, however early the friends are back (`MatchHost.start`, `seats`). Bots fill and leave as people join and leave, as
before; **a join beyond the map's player cap for the mode is refused** ("match full: <map> takes N players"), a
player coming back to a kept place excepted. Online → Join a friend's game takes a code or a pasted invite link, and
offers **Rejoin your last friend's game** for six hours.

**Free-for-all parties** (Deathmatch, Roulette and every mode without teams; `game/ffaParty.ts`, `sim/spawns.ts`):
party members stay each other's opponents (**no damage or scoring change**: they can hurt each other, and a kill of
one counts like any other), but they see each other as friends:
- **Friendly names:** your party's people wear the friendly colour (Options' ally marker colour; the default cyan
  `#3ad1ff` when it is "team") in the kill feed, quick messages and the scoreboard (with its **PARTY** mark), and
  get the ally marker (a diamond) over their heads. Strangers keep their own colours and no marker.
- **Spawning near each other:** a member's spawn choice doesn't count the party as the danger it avoids (enemy
  distance and sight lines are the strangers'), and **safety is decided first**: among the checked points about as
  safe as the safest (within `partyMargin`, no enemy much nearer than the safest's nearest, none seen by more
  enemies), each living member out of a fight (not hurt in the last 4 s) within `partyRange` adds `partyBonus`, up
  to `partyMax`; one of the best few is picked at random as usual. The numbers are `content/match-play.json`
  `spawnChoice` (`partyRange` 30 m, `partyBonus` 10, `partyMax` 3, `partyMargin` 14). With an enemy beside the party,
  or a sight line on its spawns, the member spawns elsewhere. Tests: `shared/test/partySpawn.test.ts`.

**Host handoff** (a browser host leaves; docs/MULTIPLAYER_PROTOCOL.md §13-14): parties and an open vote carry over to
the successor. The checkpoint keeps each person's party tag (`py`) and side, and the vote as it stands: the ballot,
everyone's votes (by their place in the checkpoint, so they follow people to their new slots), the seconds left, or
the winner once it has closed (the old host's tie-break stands: the successor doesn't tally it again). The successor
holds the scoreboard, shows the same cards and counts, takes votes on (friends who reconnect see it at once and may
change theirs), and travels to the winner as the old host would have; a vote's votes reach the successor within a
second (each change refreshes its checkpoint). Not carried: spectators' votes (spectators aren't in a checkpoint) and
the old host's rotation and vote setting (the successor's own apply from the next match on).

## Capture the Flag

- Each of the two teams has a flag on its **flag base**. To pick up the enemy
  flag, touch it.
- The carrier moves at 85% speed and can't use a jetpack (the fuel is kept
  and handed back after) or get into a vehicle. Turrets are allowed. Everyone
  sees the flag on the carrier's back.
- To **capture**, bring the flag to your own base **while your own flag is
  home**. Each capture scores 1.
- **Same moment, fixed order** (owner, 2026-12-15; audit ME02): in a tick,
  every flag return and every theft (a flag taken) happens first, then the
  captures, then the clock and overtime's tie-break. So a teammate returning
  your flag as you reach base lets your capture count (on regulation's last
  tick that can force overtime), and an opponent taking your flag from its base
  as you arrive stops it, whichever player the game happens to look at first.
  A flag going home on its own that tick counts as a return; one due a tick
  later does not. Reaching the capture limit ends the match at the end of the
  tick (both sides reaching it then: a draw).
- If the carrier dies or leaves, the flag **drops** where they fell and stays
  on the ground. A defender who touches it sends it **home**. Otherwise it
  goes home on its own after 30 s (`MatchRules.flagReturnSeconds`). A flag
  lost over the void or a drop goes home at once.
- Defaults: 3 captures, 15 minutes, 3 s respawn.
- **Spawns off the flag** (owner, 2026-12-13): a team never spawns within
  20 m (flat) of its own flag base (`CTF_SPAWN_CLEAR`), neither at its spawn
  points nor beside a teammate (squad spawn, a fireteam's leader), so fresh
  respawns aren't half the flag's defence. A team whose spawn points are all
  that close uses the farther half of them. A rule of the mode on every map,
  not a map edit; MapMaker's checks list warns (`ctf.spawn_near_flag`, `ctfSpawnIssues`) on a CTF map
  with team spawns that close, naming them.
- **Overtime** (owner, 2026-12-13): when the clock runs out with the captures
  level, the match plays on and the **next capture wins**. Overtime lasts a
  fifth of the match's time, 2 to 3 minutes (`ctfOvertimeSeconds`), and the
  match clock counts it down. A mode tells the match through
  `ModeLogic.overtime`. The HUD says "Overtime! The next capture wins" (a
  `msg` event, with the message sound), and how overtime ended when it runs
  out. A host handoff in overtime stays in overtime (December 2026, audit
  HC01): the checkpoint says so (`ot`) with overtime's seconds left, and the
  successor carries it on (`CtfMode.resumeOvertime`): the next capture still
  wins and the tie-break still decides when it runs out, through any number
  of handoffs, with at least a second left however old the checkpoint. A
  handoff in tied regulation time goes to overtime once, as without one. (An
  older successor, which ignores `ot`, plays overtime's seconds as normal
  time, then a fresh overtime if still level: hosts name such a successor
  only when no newer one is in, MULTIPLAYER_PROTOCOL.md section 14.)
- **The tie-break** (owner, 2026-12-13): if nobody captures in overtime, the
  side whose players carried the enemy flag longest over the match wins
  (`CtfMode.carryTicks`, counted every tick a living carrier holds it; a flag
  lying out counts for nobody), then the side with more kills (`CtfMode.teamKills`:
  each kill counted for the scorer's side as it's scored, so a player leaving or a
  person taking a bot's place never takes the side's kills away, audit BT03; a new
  match starts them at 0; a host handoff carries them, the checkpoint's `kt`); a draw only if
  captures, flag time and kills are all level (`ctfTieBreak`). The message
  says which and the numbers ("Overtime over: Red win on flag time (83 s to
  58 s)"), and `round_end` carries `why` (`flag` or `kills`), so the result
  final board reads "Red wins the match on flag time" / "on kills". A host handoff
  keeps the carry times (the checkpoint's `carry`). (Before this, the side
  whose flag was away less won; that rule is gone.)
- **The carrier's armour** (owner, 2026-12-13): while carrying, the carrier
  takes `FLAG_CARRIER_ARMOUR` (50 %) less of the damage others
  deal them (`ModeLogic.damageTaken`, applied after the armour stat and before
  the armour pool); their own blasts, falls and hazards aren't cut. Shooters
  see it as armour hits (the existing armour hit marker and clank, as on an
  armoured player). Chosen by bot matches: docs/bots/2026-12-13-mode-fixes6-ctf.md.
  Fort Wars' flag phase doesn't have it.
- Events: `flag` with `a` = `take` / `drop` / `return` / `capture`. The HUD
  shows each flag as home, taken (blinking, with the carrier's name) or
  dropped (with its return countdown). Markers point to the enemy flag, to your
  flag when it's away, and to your base while you carry. The announcer says
  "Your flag has been taken!", "Flag captured!" and so on. Sounds use existing
  cues: alarm when your flag is taken, chime on a return, objective-complete
  on your capture, buzzer on theirs.
- Bots: `sim/modes/ctfBots.ts` handles CTF goals on its own. Bots take roles
  in slot order (attack, defend, attack, escort). Defenders and escorts, plus
  any bot within 22 m, chase an enemy carrier or return a dropped flag. The
  carrier runs home and only reacts to enemies within 4 m.

## Fort Wars

SourceForts-style: build a fort round your flag, then Capture the Flag over
the forts (`sim/modes/forts.ts`, pieces and placement rules in
`sim/forts.ts`). Plays on any map with a flag base for both teams.

- **Phases.** A build phase (default 2.5 min), then a combat phase of CTF
  (default 5 min); optionally several build/combat **cycles** (default 1).
  Captures carry over between cycles; the match ends after the last combat
  phase (or at the capture limit). Everyone respawns at each phase change.
- **Level after the last combat phase** (owner, 2026-12-23): Capture the
  Flag's overtime, over the same forts: the next capture wins, and if nobody
  captures its tie-break decides (flag time, then kills, else a draw). Its
  length goes by the combat phase, 2 to 3 minutes; the panel's clock shows it.
  Captures, flag time and kills count over every cycle; a tie after an earlier
  cycle just goes on to the next.
- **Build phase.** A force field (`FORT_BARRIER_HALF`, a tall thin wall
  through the midpoint between the flag bases, square to the line between
  them) splits the map; nobody can hurt anybody, flags can't be taken, and
  anyone on the wrong half is put back by their flag. Everyone holds only
  the **Builder** (`core.builder`).
- **The Builder.** Number keys 1-8 or the wheel pick a piece, **R** turns it
  a quarter, **LMB** places, **RMB** (aim / alt fire) picks up one of your
  team's pieces for a full refund. A ghost shows where it goes: green, or
  red with the reason. The input carries the pick as `build` (piece + 16 ×
  turns); the server works out the spot from your aim (`fortAimPlacement`).
- **Pieces** (cost, health): Block 1×1×1 (2, 160), Plank 2×0.25×1 (1, 90),
  Wall 2×2×0.5 (4, 320), Metal wall (8, 650), Ramp 2 wide rising 1 m over
  2 m (3, 220), Stairs 1 wide rising 2 m over 2 m (3, 220), Crate 1.5 m
  (3, 300, metal), Sandbags 2×1×0.5 (2, 300). Pieces turn in quarter turns
  and their edges sit on a **0.5 m grid**; ramps and stairs are built from
  low steps, so they walk like stairs. No team doors (yet).
- **Rules** (`fortPlacementProblem`, shared by server, client ghost and
  bots): on your own half and at least 1 m from the barrier, at least 3 m
  from either flag base and 1.2 m from spawn points, not into a player,
  another piece or the level (a little sinking into uneven ground is fine),
  something underneath, enough build points, and at most 200 pieces per team.
- **Build points** (default 420 per team): what your standing pieces cost
  comes off the budget, so picking up refunds and each new build phase lets
  you rebuild what was broken.
- **Combat.** The barrier drops and the Builder goes. Pieces take damage:
  bullets and blades chip them (×0.5 wood, ×0.15 metal, ×0.3 sandbags),
  explosions smash them (×2.5, ×1.3, ×1.6). Your own team's shots don't
  hurt your pieces (unless friendly fire is on). Pieces darken as they're
  hurt and burst into splinters when they break.
- **Networking.** Pieces ride in the mode snapshot: `md.fo` (phase, seconds
  left, cycle, cycles, points left and piece count per team, budget) every
  snapshot, and `md.fp` (every piece) only when pieces change (health at
  most twice a second) plus every 60th snapshot. The client puts every
  piece (and the barrier, during the build phase) into its prediction
  physics, so walking into a wall predicts exactly like on the server.
- **Bots** (`sim/modes/fortsBots.ts`). During the build phase each team's
  bots work through a template laid out round their flag (facing the enemy):
  a front wall with a gap, sandbags out in front, a metal wall inside, side
  walls, a two-high block tower with stairs up to it, a crate. Each bot
  claims the next piece, walks to it and places it through the same rules
  (skipping what doesn't fit). In combat they play CTF. On maps up to about
  150 × 150 m the navmesh is rebuilt with the forts in when combat starts,
  so they path round walls and through gaps; Recast rebuilds the whole mesh,
  which takes seconds on big terrain maps, so those keep their mesh. A bot
  whose way ahead is shut by an enemy piece (and isn't fighting, or has been
  stuck a second) shoots it down, picking an explosive weapon if it has one;
  one stuck on its own team's piece sidesteps.
- **Arcade:** Fort Wars appears on every map with flag bases. The panel
  sets the build and combat minutes, cycles and build points (the match
  time limit doesn't apply). Quick start:
  `?offline=fort_meadow&gamemode=core.forts`. Dedicated server:
  `MODE=core.forts MAP=maps/fort_meadow.json pnpm dev:server`.
- **HUD:** the Fort Wars panel above the weapon bar shows the phase and its
  clock, your build points, both teams' piece counts and, with the Builder
  out, the piece picker with costs, why the ghost can't go where it is, and
  the keys. The flags show as in CTF.
- **Maps.** **Fort Meadow** (`maps/fort_meadow.json`, built by
  `maps/fort_meadow.json`) is made for it: a wide,
  rolling meadow with the bases 84 m apart on flat greens, a low ridge with
  two saddles across the middle and knolls on the flanks. Of the other CTF
  maps, the open ones work well: in a 40 s build test bots put up most of
  their template on St Jasper's, Twin Spires, Canyon, Elm Grove and Ridge
  Camp. Bases indoors or on narrow ground leave little room (Temple, Step
  Temple, Void Yard), and the huge maps (Blood Gulch, Frost Basin)
  keep their bases on structures and are too big for the navmesh rebuild.

## King of the Hill

- The hill is one of the map's **Hill** spots, used in the order they were
  placed. It moves to the next spot every 60 s (`MatchRules.hillSeconds`).
  With only one spot it stays put.
- A team scores 1 point per second while it is the only team with living
  players inside: within the hill's radius, from just below its floor to
  3.5 m above. Two teams inside is **contested**, and nobody scores.
- The HUD shows who holds the hill and when it moves. The hill is drawn as a
  ring in the holder's colour (white when nobody holds it, amber when
  contested), with a marker that points to it.
- Bots head for the active hill and spread out on it.

## Elimination

- Round-based Team Deathmatch. The dead stay out until the next round starts.
  A round goes to the last team with anyone standing. A round that runs 120 s
  (150 s when the largest team has 12 or more) goes to the team with more
  players alive; a tie is a draw.
- There is a 3 s pause, then everyone respawns for the next round. The score
  limit counts rounds won.
- While only one team has players (warm-up), the dead respawn as normal.
- After 30 s in a round, bots stop roaming and hunt the nearest enemy.

## Last Man Standing

Everyone for themselves, one life a round (`packages/shared/src/sim/modes/lastMan.ts`; owner, 2026-12-28;
docs/plans/last-man-standing.md).

- The last player alive wins the round; 3 s later the next one starts everybody afresh. The fallen, and whoever joins
  during a round, watch until then. One round is the whole match from 17 players (the setting "rounds to win").
- A round runs 120 s, 150 s from 24 players. Out of time it goes to whoever has the most kills in it among the living;
  level, nobody wins it. When the match's own clock runs out, the round in play goes on to its end and is the last.
- Rounds won are the player's objective plays (`Combatant.objective`), so they stay with them when they leave and come
  back. After a change of host the round in play goes on: who is out stays out (the checkpoint's `ls`).
- Alone in the match, the dead respawn as ever.
- Every weapon set and Chaos play in it. No shrinking area, scavenging or teams.
- Bots begin to hunt after 30 s (the boldest) to 60 s (the most careful), and mind their one life
  (`BotWorldView.lastLife`): hurt counts sooner, they break off without a teammate to go to, and an aggressive one goes
  on after whom it wounded.
- On the HUD: how many are left, the round and its clock; on the list, rounds won, then kills. The announcer calls no lead.
  The death card goes after 6 s of watching; with several players on a screen the strip counts rounds won too.
- A page older than the mode is told so when it joins (`modeRefusal`).

## Bomb and Hostage Rescue

- Rounds like Elimination (no respawns within a round; a 4 s break between rounds). **Bomb:** the attackers carry a
  bomb to a site, plant it (E, then hold still 3 s) and keep it from being defused (5 s) until it blows (40 s fuse);
  the defenders win by the clock (115 s with no plant), by the defuse or by downing every attacker before a plant.
  One player defuses at a time; a person's press takes it over from a bot, with the time already done.
  **Hostage Rescue:** the rescuers lead hostages (E beside one) to a rescue zone, half of them (at least one) to win;
  the guards win by the clock (150 s) or by downing every rescuer. Every round has a winner. Match Setup suggests
  first to 4 rounds, the time by team size (docs/bots/2026-12-12-mode-fixes1.md); the modes' own standard (servers,
  hosts) is first to 7, 25 min.
- **Sides swap at half** (owner, 2026-12-13; sim/modes/sides.ts): the first team attacks (rescues) first. First to N
  takes at most 2N - 1 rounds, and nobody can reach N in N - 1: after round N - 1 (first to 4: after round 3 of a
  possible 7; first to 7: after round 6 of 13) the second team attacks for the rest of the match, so every match
  plays both sides, a 3-0 too. First to 1 and no score limit: no swap. At the swap:
  - the roles change and **each team keeps its rounds won**;
  - **spawns follow the role**: the attackers always start at the map's attackers' spawn points (the first team's),
    the defenders at the second team's (`ModeLogic.spawnTeam`; on shared spawns, each side takes the other's end);
  - **the bots follow the role**: their goals (plant, guard, fetch, lead) are by side, and the trips their team brain
    spreads them over are worked out again from the new ends (`ModeHost.retrip`);
  - everyone is told: "Sides swap: you are now attacking / defending" (Hostage: "rescuing / guarding the hostages"),
    a line like the mode's other lines (no sound or flash of its own), and the round line on the HUD shows your
    side (Attack / Defend, Rescue / Guard). The scoreboard shows rounds won by team, unchanged by the swap.
  - Wire: `ModeSnapshot.sd` (1 once swapped) and the `sides` event (docs/MULTIPLAYER_PROTOCOL.md, section 36).
  - Host handoff: a checkpoint carries the team scores; every round has a winner, so the round (and so the side) is
    the rounds won plus one, and the new host carries on on the right side. The round in play at the handoff starts
    afresh, with everyone in it.
- **The last round** (owner, 2026-12-23: "let the last Bomb or Hostage round finish"; `overtime()` in `bomb.ts` and
  `hostage.ts`): when the match clock runs out mid-round, everyone is told "Time's up: last round" and that round plays
  to its own end (a plant, a defuse, a rescue, its own clock), whatever the score; then the match ends on the rounds
  won, level a draw. At most 155 s more in Bomb (a plant at the last moment, then its fuse), 150 s in Hostage Rescue.
  Time up in the break between rounds, or with a side empty, ends the match at once. Host handoff: the checkpoint says
  0 s left; the new host starts that round afresh, says it again and plays no further one. Elimination still ends on
  the match clock.
- Measured: docs/bots/2026-12-13-mode-fixes5-swap.md.

## Zombies

Survival on any map: you and your bot squad hold out against endless waves
of zombies (`sim/zombies.ts`).

- **Waves.** An 8 s wait, then wave 1. Each wave raises more zombies
  (6 + 4 × wave, and half as many again for every player after the first; a
  Player Bot counts as half a player), with 15% more health and a little more speed each time. Only so
  many are up at once (10 + 3 × wave, 3 more for every player after the first,
  64 at the most); the rest wait
  their turn. A wave is beaten when every zombie in it is down, then there is
  a 12 s break, and everyone standing is **resupplied**: full health, full magazines, reserves topped up, grenades back
  to the start's.
- **The fallen** stay down until the next wave starts, then come back. When
  nobody is left standing the game is over ("Overrun on wave N") and a new
  one starts after the intermission. The HUD shows the wave, how many are
  left, the countdown between waves and your best wave this session.
- **Where they come from.** Out of sight, 16–70 m from the nearest player:
  the map's NPC spawners first (so a vent, hatch, burrow or breach spawner
  makes them climb out of it), then spawn points, then open floor; only places
  in play (`Match.inPlay`, strict: a way to the spawns, or a step or drop off with no floor in between; not the ground outside
  the walls or under the map, however large).
- **A wave can always be beaten.** One that comes no nearer to anybody for 30 s
  (`ZOMBIE_LOST_SECONDS`), out of everybody's sight and over 16 m away or on
  another floor, rises again elsewhere; closer by, after twice as long. Horde goes by both rules too.
- **Zombies** are an NPC kind on the soldiers' rig with Quaternius' zombie
  clips (UAL2): they shamble at the nearest living player and claw (no
  weapon). They always know where you are. They are also an encounter
  roster option in MapMaker and a skin in Character Select.
- **Your squad.** Player Bots stay with the humans and let the horde come;
  "Follow me!" / "Hold here!" orders work as in co-op. Quick start
  (`?offline=<map>&gamemode=core.zombies`) brings three bots.

## Horde

**Put away until it's reworked (owner, 2026-11-30)**: "practically unplayable … put that mode on backburner until we
can actually flesh it out". `HIDDEN_MODES` (shared `sim/rules.ts`) keeps it off every picker: `playableModes` leaves it
out (Match setup, Filter maps, hosting, rotations, votes), Quick Play offers Capture the Flag in its place, the host
console doesn't take it, and a saved setup, a playlist entry or an old link that asks for it gets Zombies
(`offeredMode`). The sim and its tests stay; docs/QUEUE.md "Parked"
holds the rework. What follows is how it plays when it comes back.

**It comes back as a choice of enemy, not as a mode** (Holdout; docs/design/2026-12-31-holdout.md, `sim/holdout.ts`).
Zombies' rules can say who comes, `MatchRules.enemies`: absent, zombies; `soldiers`, everything below; `mixed`, Zombies'
waves with soldiers among them from wave 2 (one in ten; up at once a twelfth of wave × headcount, 1 to 12; no heavies,
each as tough as its own kind is by then). Match Setup offers them only with `?holdout=1` in the address, for the owner to try (`frontend/waves.ts`: Enemies, When you fall; without it a setup that names one opens as Zombies), and only on a map whose own enemies don't stand from the start (`offersEnemies`); elsewhere a sentence says why, and a setup that names one plays as Zombies. Straight into a match: `?offline=<map>&gamemode=core.zombies&enemies=soldiers&test=1`
plays them. The choice goes along to the next map and the next host (`hv` 10; an older successor goes on with zombies).

Owner's request, 2026-11-29 (`shared/src/sim/horde.ts`, run by Zombies' wave director `sim/zombies.ts` with its own
numbers, `HORDE_TUNING`). You and your bot squadmates (one side, the players' faction, as in Co-op and Zombies) hold out
against **waves of armed soldiers**: the NPC roles' soldiers, each playing with its role's bot brain (`NPC_ROLE_BOTS`),
on the map's first faction.

- **Waves**: 3 soldiers for one player in wave 1, one at a time, two more each wave, more with a bigger squad (people
  count one, bot squadmates a half: `hordeInWave`); at most 24 up at once (`hordeCap`), arriving out of sight a second or two apart
  (faster as the waves go on), at the map's spawn points first. Each wave a little tougher (+10 % health a wave).
- **The mix** (`hordeRole`): troopers (rifles) to start; gunners (shotguns) from wave 2, snipers from wave 3, heavies
  (launchers) from wave 4, the heavier ones more often as it goes on.
- **The breather**: 10 s before the first wave, 15 s between waves. A cleared wave **resupplies everyone standing**
  (full health, full magazines, reserves topped up, grenades back to the start's); the fallen come back as the next
  wave starts (until then they watch).
- **The end**: when nobody on the side is left standing: "Overrun on wave N · K kills" over the final board (the side's
  kills), the round lost.
- **Maps**: data, not per-map code: `HORDE_MAPS` (Sandgate, Canyon, Crossroads, Halcyon Station, Frost Basin, Bunker
  Cross); `playableModes` adds Horde on those, so Match setup offers it there, and Quick Play's Horde picks among them.
- **Players**: a squad of 8 at the most (`HORDE_MAX_PLAYERS`); Quick Play starts you and three bot squadmates; Local's
  Match setup has the co-op squad sizes. No score or time limit.

## Classes

A match setting (`MatchRules.classes`, Arcade **More rules → Classes**) for
every mode with weapons: Deathmatch, TDM, CTF, KOTH, Elimination, Bomb and
Hostage (not co-op, Zombies, Fort Wars, or spears/discs only). Everyone plays one of
nine classes (`sim/classes.ts`), each with its own loadout of existing
weapons, health and speed. Classes replace character sizes' health and speed
(sizes still set the hitbox).

| # | Class | Role | HP | Speed | Loadout (held last) | G |
|---|---|---|---|---|---|---|
| 1 | Runner | Offence | 75 | 1.3 | Knife, Machine Pistol, Sawed-Off; **double jump** | — |
| 2 | Rocketeer | Offence | 130 | 0.86 | Knife, Shotgun, Blast Rockets (rocket-jump) | frag |
| 3 | Torch | Offence | 115 | 1.0 | Knife, Shotgun, Oil Slicker (the Flamethrower until 2026-12-09) | — |
| 4 | Breacher | Defence | 115 | 0.93 | Knife, Pistol, Grenade Launcher | 3 proximity mines |
| 5 | Bulwark | Defence | 200 | 0.77 | Knife, Shotgun, Spin Gun | — |
| 6 | Mechanic | Defence | 100 | 1.0 | Knife, Pistol, Shotgun | **build sentry** |
| 7 | Medic | Support | 100 | 1.07 | Knife, Nailgun, Medi-Beam | **overcharge** |
| 8 | Marksman | Support | 85 | 1.0 | Knife, SMG, Railgun (charged) | — |
| 9 | Shade | Support | 85 | 1.07 | Hand Cannon, Knife (backstab kills) | **cloak** |

- **Class screen.** Opens when you join and whenever you're down; **L** or
  **,** opens and closes it. Number keys 1–9 or a click pick a class. While
  you're still at your spawn point and unhurt (or in your first 8 s), the
  new class's loadout replaces yours at once; otherwise it starts at your
  next spawn. The pick travels as `PlayerInput.say = CLASS_SAY_BASE + index`,
  so it works over every transport.
- **Limits.** `MatchRules.classLimit` caps players per team in one class
  (Arcade: Max 1 / Max 2). Full classes are dimmed on the class screen.
- **Abilities (G, instead of a grenade).** These three carry no grenades or
  mines: they leave the pickups lying for teammates (bots don't walk to them),
  and a resupply gives them none. A kill streak's airstrike is theirs all the
  same: while they hold it G calls it in (the class line and the phone's button
  say so), then G is the ability again. Two presses never call it in: one while
  a Shade is cloaked (G ends the cloak, the next press calls it), and one made
  before it had been on the screen for a quarter of a second (that was meant for
  the ability). A class starts with its own throwables
  only: whatever the class before held is gone, an airstrike too.
  - Mechanic: builds the map's **sentry gun** mount on the floor ahead
    (one per Mechanic; kills are the Mechanic's). It is also a
    **dispenser**: teammates within 3.5 m get 10 HP/s and ammo each second.
    A destroyed sentry's kit comes back after 12 s. Built sentries go out in
    snapshots as `BUILT_MOUNT_BASE + slot`; the client draws them from the
    snapshot alone.
  - Medic: the Medi-Beam heals the teammate in your sights (30 HP/s, 9 m);
    300 HP of healing fills the **overcharge**: 6 s when neither you nor the
    teammate you last healed can be hurt.
  - Shade: **cloak** for up to 9 s (recharges in 10 s); firing breaks it.
    Cloaked Shades are almost invisible to enemies (`FX_CLOAK`), and bots
    treat them like players hidden in a bush. A knife hit from behind kills.
- **HUD.** Your class and its ability state sit over the vitals; the
  scoreboard shows everyone's class (`PlayerSnapshot.cl`); your own class
  and ability charge come in `PrivateState.cl` (which also lets the client
  predict the Runner's double jump and class speeds). By touch the Throw
  button is the ability's, as G is: it names it and shows its recharge, with or
  without a grenade in the hand.
- **Bots** take whatever their team has fewest of (Rocketeer, Medic,
  Bulwark, Mechanic, Runner, Torch, Breacher, Marksman, Shade), within the
  limit. Mechanics build at the objective (or wherever they are after 10 s,
  or in a fight); Medics follow the teammate who needs them most, beam them
  when they're hurt and overcharge in a fight; Shades cloak while moving in.
- Quick start: `?offline=twin_spires&gamemode=core.ctf&classes=1`
  (`classes=2`: at most two per class per team).

## Disc Arena

Ricochet-style free-for-all (`core.discs`, `sim/discs.ts`) on maps that list
it. Everyone holds the **Arena Disc** and starts with three discs that fly
straight and bounce off walls (up to six times). After 2.4 s, or when it hits
someone, a disc **drops where it is**, and anyone short of three picks it up by
walking over it, like ammo (not the player it just hit, for 0.4 s). One that
falls into the void goes back to its thrower, and so does one left lying 15 s. Discs do **no damage**: a hit shoves the player away (and a little
up). Fall into the void within 6 s of an enemy's hit and it's **their point**;
fall on your own and it is a death and nobody's point. Your own discs never hit you, and discs
glance off anyone who spawned (or started the round) in the last 2 s.

- **Power discs** (pickups, `core.disc_fast`/`triple`/`split`/`freeze`) are
  good for your next three throws: fast (1.7× speed, a harder shove), triple
  (three discs in a fan; only the middle one drops to be picked up), splitting (it
  becomes three at its first bounce) and freeze (freezes whoever it hits
  for a moment, with only a nudge). The HUD shows the power and throws left.
- No weapon, ammo or grenade pickups, no kill streaks. **Weapons: Discs
  only** in the Arcade plays any mode (TDM too) with the same discs.
- **Bots** lead their throws like any projectile, sidestep and hop discs
  about to hit them (never off the edge), stop at edges, leave jump pad
  flights alone, and steer back toward the deck when knocked out over the
  void. In 3 simulated minutes of 6 bots on Grid Rings about 40 knock-offs
  are credited and bots fall on their own about once.
- **Grid Rings** (`maps/grid_rings.json`, script
  `maps/grid_rings.json`) is the demo arena: a hub,
  four rings with bounce walls and four towers with the power discs, all
  dark circuit decks rimmed in light under a night sky, joined only by jump
  pads.
- MapMaker: **Map properties → Mode → Disc Arena**. A map listing only Disc
  Arena isn't asked for health pickups.

## Tracks and NPC traffic (Race mode removed)

Race mode was removed (owner, 2026-11-08: "steer away from racing and focus on battles and maps"). Tracks stay as
map spice for the battle modes: a path used as a track (MapMaker's Paths tool, Shift+G; `uses: ['race']` in the map
file, unchanged, no format bump) carries **NPC traffic**.

- **Ambient cars** (every mode): a track can carry up to 12 NPC-driven cars (`race.ambient`, `ambientVehicle`) that
  lap it, driven by the reusable `TrackDriver` (`sim/trackDriver.ts`: look-ahead steering in their own lane, braking
  for the bends they see coming, pulling out to pass slower cars, backing out when stuck). They belong to no team:
  they run anyone over (roadkill, credited to nobody), anyone can shoot them up or take the wheel (the AI lets go),
  and wrecked or stranded ones come back in the pit lane (`race.pit`, else just off the road by the start line).
- **Grip.** On any map with a track, wheeled vehicles grip the road 1.7× better and are 15% slower off it
  (`sim/road.ts`); hovercraft don't care.
- **Checkpoints** are still sampled along the track (track data: `TrackGeometry.gates`), and MapMaker still shows
  them; nothing scores them now. The track's other race settings (laps, grid, vehicle, combat) are gone: map format
  v39 drops them from older files (`migrate.ts` `dropRaceSettingsV39`) and MapMaker no longer writes them; a track
  keeps its curbs, NPC cars and pit lane. A map stamped for export before v39 keeps its version
  (`identity.ts` `carryReleaseOverRaceDrop`: its stamp is checked with the old settings put back).
- **Old maps.** A map whose modes still list `core.race` loads and simply doesn't offer it (`isGameMode` drops it;
  only Deathmatch is offered when it listed nothing else); the validator warns `race.removed` so MapMaker can drop it
  in Map properties. Saved setups, rotations, playlists and host commands that ask for race are refused or fall back.
- **Quick look:** `?offline=apex_ring&gamemode=core.tdm` (twelve karts lap the Grand Prix circuit while the teams
  fight). The e2e flow `traffic` checks it.

## Roulette

Free-for-all where everyone plays a new character every life (`sim/roulette.ts`; the plan, owner-approved:
docs/ROULETTE_MODE_PLAN.md). Plays wherever Deathmatch or Team Deathmatch does. The score counts kills and bonus
points.

- **The core (always on).** Each player draws from their own shuffled deck of the roster (`RANDOM_LOOK_POOL`: playable,
  never retired, never NPC skins), seeded by the match seed and the slot: every look once a round, and no look again
  within 6 deals across the end of one deck and the start of the next (`rouletteDeck`, `NO_REPEAT`). A card that is
  somebody else's character waits in the deck (One of each character, above). Character stats
  are on (`characterStats: true` in its rules): size class, hitbox, health, speed. A **spawn card** for 2 s: "You are
  Big Bab · Large: tougher, slower" and the weapon in hand. **Spawn protection**: 2 s where no other player's hit
  hurts, ended at once by firing, throwing or a melee strike (`FX_PROTECTED` in the snapshot).
- **Signature loadouts** (on unless switched off): each character spawns holding its signature weapon:
  `content/roulette.json` `characters` (103 of the roster), else its group's (`groups`: soldiers a rifle, legends a
  spear, folk a shotgun, horror a sawed-off, animals an SMG, creatures a laser rifle). A weapon outside the match's set
  falls back to the set's main gun (`inSetOr`); fixed weapons (spears, discs) give none.
- **Jackpot rolls** (on unless switched off): a life rolls a **jackpot** 1 in 20 (a steady gold glow at the screen's
  edges and on the character, an announcer line, the signature's better weapon from `jackpot` and 50 armour) or a
  **tiny** body 1 in 25 (0.65 of its size, 8 % quicker). **Giant Slayer**: a small character downing a large one
  scores +1.
- **Streak pick** (on unless switched off): 3 kills in one life earn a pick: at the next spawn the death screen offers
  three cards (the next card and the two after; each a jackpot 15 % of the time), 1-3 or a click chooses; a person's
  respawn waits up to 6 s for the choice (choosing spawns at the usual time), and the first card plays if they don't.
  A third kill that lands after their own death puts the offer up for the spawn they are waiting for.
  The pick is `PlayerInput.say` 180-182, checked by the match (only while down, only with an offer, once).
- **Variants** (Match Setup's chips, off by default): **Earned rerolls** (a token per 2 kills, 2 at most; R or the
  button on the death screen spends one for a new next card, or a new pick: `say` 185); **Swap on kill** (you become
  your victim's character at once, keeping your share of health and your weapons); **Variety bonus** (+1 each time the
  characters you have scored as reach another 3); **Teams** (Team Deathmatch over the players split in two, `rules.roulette` on
  `core.tdm`, every player outlined in their team's colour: `teamOutlines`); **Lunar** (offered in every mode; its
  gravity 0.4 and no fall damage, and wherever those hold its extras, `rules.lunar`: +1 for a kill off the ground,
  every blast throws players about (knockback 10 at least), floaty ragdolls, jump pads 1.3× stronger, and a **gravity
  storm** every minute: a 3-second warning, then gravity ×0.35, ×2.5, ×0.55 or ×3 in turn for 12 s).
- **Awards** at the end of the match (on the scoreboard): Shapeshifter (most different characters), Giant Slayer,
  Moonwalker (most air kills, with Lunar), Unluckiest Roll (the shortest life, and as whom).
- **Bots** pick and spend sensibly: the jackpot card first, else the body they play best (large for a pusher, small
  for a flanker); a token on a next card of the wrong size, or rather than waste one at the most. They play to their
  body (BotBrain.playAs, each life): small bodies roam wide as lone wolves (flank), large ones push (more aggressive,
  shorter range, keep after their target).
- **Client:** `game/rouletteHud.ts` (card, glow, pick, reroll, storm warning, awards; nothing flashes: the glow eases in
  over 0.45 s, 1.2 s and dimmer with Reduce flashing, and passes the `flashing` flow's `jackpot` moment). Each spawn
  event names the player's next 3 cards (`nx`), loaded at once; the loading gate warms the first ones and the outline
  and glow shaders (`GameView.auraWarm`).
- **Events:** `rl` with `a` = `jackpot` / `pick` / `token` / `chose` / `reroll` / `giant` / `air` / `variety` / `swap` /
  `storm` / `awards`; `spawn` carries `j` (1 jackpot, 2 tiny) and `nx`. Snapshots: `rl` (the storm), `me.rp` (your next
  card, tokens, the pick on offer).
- **Settings:** MatchSetup `rlSignature`, `rlJackpots`, `rlPick` (false: off), `rlRerolls`, `rlSwap`, `rlVariety`,
  `rlTeams`; MatchRules `rouletteSignature`, `rouletteJackpots`, `rouletteStreakPick`, `rouletteRerolls`,
  `rouletteSwapOnKill`, `rouletteVariety`, `roulette`, `teamOutlines`, `lunar`. The data: `content/roulette.json`
  (`node tools/content/roulette.mjs` writes `roulette.generated.ts`; `pnpm content:rebuild` runs it).
- **Quick start:** `?offline=sandgate&gamemode=core.roulette`. Headless: `pnpm bot-report sandgate citadel canyon
  --mode=core.roulette --seconds=240 [--roulette=lunar,rerolls,swap,variety]`.

## Breakthrough

Asymmetric and two teams (`sim/modes/breakthrough.ts`): the attackers push
through the map's **sectors** in order, the defenders hold each line in
turn. Made for Iron Coast (docs/map-briefs/MAP_21_Iron_Coast.md: the beach,
the guns, the village, the fort). Needs sectors with objectives (map format
v29).

- **Sectors.** A sector is a line across the map (MapMaker's **Sector**:
  its order, a name, its facing the way the attack pushes). Only the
  sector in play has live objectives; later ones wait. A sector falls when
  every **Capture Zone** in it is captured and enough of its **Destroy
  Targets** are destroyed: all of them, or its "N of M" (the sector's
  *Targets to destroy*, e.g. two of three).
- **Capture zones** (KOTH-like): attackers alone in the zone capture it,
  faster with more of them (one 1×, two 1.5×, three or more 2×; 20 s for
  one by default, the zone's *Capture time* overrides). A defender inside
  **contests** it (it holds); defenders alone push it back. Captured, it
  stays captured. Standing in it: within its radius, from 1 m below its
  floor to 3.5 m above.
- **Destroy targets** (Bomb-like): an attacker within reach presses **E**
  and holds still for 3 s to plant a charge; the fuse burns 20 s; a
  defender within reach defuses it the same way (5 s). Moving more than
  0.6 m cancels a plant or a defuse. A charge going off destroys the target
  and hurts whoever stands close (9 m).
- **The final hold** is a capture zone whose capture ends the round: the
  attackers win. Put it in the last sector (a final hold earlier plays as a
  plain zone; MapMaker warns).
- **When a sector falls** both sides' spawns move to the next sector's
  spawn groups (attackers just before its line, defenders beyond it), the
  next sector's objectives switch on and its time goes on the clock.
  Defenders left on the attackers' side of the new line get a 10 s
  **fall-back** warning (a countdown over the crosshair), then lose 20
  health a second until they cross it.
- **Reinforcements.** The attackers have a pool: *Reinforcements* (per
  attacker, 6 by default) times the attacking team, topped up by half as
  much per attacker for each sector taken. Each attacker death costs one;
  once it is spent the fallen stay down, and the defenders win when the
  last attacker standing falls. A sector taken while some are down brings
  them back after the respawn delay, the first to fall first, one new
  reinforcement each until the pool runs out (owner, 2026-12-23; a death
  the pool had already paid for isn't charged again). Defenders respawn without limit, 1.5×
  slower than the match's respawn delay.
- **The clock.** Each sector puts its time on the clock (its own *Time*,
  else the match's *Sector time*, 4 min by default). Out of time, the
  defenders win; a charge still burning plays on until it goes off or is
  defused (overtime).
- **Nobody on one side** (a match without bots; owner, 2026-12-23). A round
  warms up until both sides have had somebody in it: the clock waits, the
  pool fills to the attacking team, the fallen come back, and whoever left
  and is back takes no reinforcement. From then on a
  side with nobody on it stops the round as it stands: the clock, a burning
  fuse, a plant or defuse under way (as long as they hold still), the
  captures. Reinforcements, respawns paid for and the order of the fallen
  stay as they are: nobody's leaving ever refills the pool. A player whose
  link broke keeps their place for 60 s and is there as long, with the clock
  running. The defenders win an attack nobody is on after 10 s in a row with
  a defender there and nothing left to attack with: no attacker, no
  reinforcement, no respawn paid for (it counts for as long as its owner
  watches, and for a minute once they are gone from the match). The 10 s
  start again as soon as one of these changes. As long as such a respawn is
  waited for, an attack whose people are there but all out goes on too, its
  clock running. A spent attack that somebody joins in vain, or whose last
  one falls with no defender there, is over at once. A change of host
  changes none of this and starts neither the 10 s nor either minute again;
  as everybody has to find the new host first, whoever was still watching
  has a whole minute from it on, and whoever was playing keeps their place
  for two (`packages/shared/test/breakthrough.test.ts`, and at random in
  `joinRandom.test.ts`).
- **Second round** (optional): the sides swap after an 8 s break. Each
  team scores the sectors it took (a full breakthrough counts every
  sector); more sectors wins, then the team that took its last with more
  time left.
- **HUD.** The status line shows your side (Attack or Defend), the sector
  strip (taken, in play, to come, by letter, the sector's name), the round
  (with a second round), the pool (amber under 10, red at 0), each live
  objective with its state (a zone's capture %, contested, taking, held; a
  target standing, its charge's fuse, destroyed), "Targets: 1 of 2
  destroyed" when a sector needs N of M, your own plant or defuse, and the
  E prompt at a target. Objectives get world markers (Capture, Plant,
  Defend, Defuse, Hold, Guard) and labelled squares on the minimap (held at
  its rim when far). In the world, zones are labelled rings and targets a
  ring round a banded post with a lamp, coloured by kind (a planted charge
  blinks on it, faster as the fuse runs down). The announcer
  words each event for your side ("Zone A1 captured!" / "Zone A1 lost!",
  "Charge planted on B2! Defuse it", "The beach taken! Push on", "We broke
  through!", "The line held!", "Out of reinforcements: last stand!").
- **Bots** play it by Breakthrough's playbook (`bots/playbooks.ts`;
  docs/BOTS.md, "Breakthrough's playbook"), each by its place among its
  side's bots (in slot order; the teams alternate slots). The mode briefs
  the team brain once a second: the attackers' objective is the least
  defended in the sector still to take (the fewest defenders within 15 m;
  kept until taken or planted, looked at again every 20 s while no attacker
  is on it, when it moves to one with fewer defenders, two fewer if more
  than 60 m away), a group push while the defenders hold it; the bots' trips are
  each sector's spawn groups to each of its objectives, so the attackers
  spread over the sector's ways in groups on any length of trip and bound
  up cover to cover whatever their style (Arena's aside). They stand in a
  zone to capture it and plant at a target; one in three guards a burning
  charge, and all of them once enough are burning to take the sector. A bot
  within reach of a target to plant or a charge to defuse holds still,
  crouched, still shooting, until it's done (the mode's `botInput`: a bot
  plants or defuses by holding still within reach, and kept to their way
  they used to fight on the move instead). Attacking bots that move up
  cover to cover (all but Arena bots and berserkers) spawn carrying smoke
  grenades instead of their frags (the playbook's smoke): the moving half
  of a bound screens the open ground it crosses. The defenders take the playbook's shares of the
  sector's posts: what stands within 60 m of its objectives on their side
  of its line (a crest over a beach covers the zones at the cliff's foot).
  A quarter man its guns (turrets), 15 % snipe from its crest (high ground
  that sees an objective), and both stay there; 40 % hold its trenches and
  sandbags and the rest its objectives, and these answer the attack: all
  but one in three rush a burning charge to defuse it, two in three crowd
  a zone being taken. Once the sector is more than half taken, or half of
  them are down, 30 % of them (from the trenches' share) fall back early
  to the next line. A defender caught behind the line as it falls runs for
  it. Their goals move with the sector.
- **Settings** (Match Setup's "what wins", and the host panel):
  *Reinforcements* (1–40 per attacker), *Sector time* (1–15 min), *Second
  round* (one round, or swap sides). The first two follow the match's size
  until changed: up to 4 a side 6 and 3 min, up to 16 a side 6 and 4 min,
  bigger 5 and 5 min (small teams were suggested 8: bot attackers broke
  through in 7 of 8 matches; the owner, 2026-11-07: 6). `MatchRules.breakthroughPool`,
  `breakthroughSectorSeconds`, `breakthroughSwap`. Match Setup offers the
  mode only on maps with sectors (a map without says why).
- **Events:** `bt` with `a` = `capture` / `plant` / `defuse` / `destroy` /
  `sector` / `round` / `start` / `pool`. Snapshots carry `md.bt` (round,
  rounds, attackers, sector, pool, clock, break, outcome), `md.bo` (each
  objective's state, progress, presence or fuse, actor) and `md.bf` (the
  defenders being warned).
- **Quick start:** `?offline=test_breakthrough&gamemode=core.breakthrough`
  (the Breakthrough Range: an ordinary map since 2026-11-07, in every map list; its id kept). Headless: `pnpm bench 8 300
  maps/test_breakthrough.json --mode=core.breakthrough`.

**MapMaker** (Entities → Gameplay tab → Spawns & Objectives):

1. **Sector**: click where its line runs, facing the way the attackers push
   (R turns it). A new sector takes the next number; the inspector sets its
   order (1, 2, 3…), name, *Targets to destroy* (N of its M) and *Time*.
2. **Capture Zone**, **Destroy Target**, **Final Hold**: each goes into the
   latest sector, labelled by it (A1, A2 in sector 1, B1 in sector 2…; a
   final hold by its letter). The inspector sets its sector, label, radius
   (a target's reach) and a zone's capture time.
3. **Attackers' Spawn** and **Defenders' Spawn**: spawn points in the
   latest sector's group for that side (the spawn inspector's *Group*
   changes it). Attackers' before the sector's line, defenders' beyond it.
4. **Map properties → Mode: Breakthrough.** Validation: listing the mode
   with no sectors, a gap or repeat in the order, a sector without
   objectives or without a spawn group for each side, or an objective in a
   sector that isn't there is an **error** (a warning when the map only has
   the pieces); asking for more targets than a sector has, a final hold
   before the last sector, and a spawn with a side but no sector warn.

The Breakthrough Range (`maps/test_breakthrough.json`, made in MapMaker; a
test map until 2026-11-07, when the owner couldn't find it to try: now in
Play, Match Setup and rotations like any map, its id kept) is the practice
layout: three sectors on 160 m of sand, pushed north.
The beach (two capture zones, two landing craft and hedgehogs for cover),
the guns (three targets, two to destroy, behind sandbags, the gatehouse
stair as a lookout) and the fort (the Command Bunker, its command room the
final hold).

## A map's match defaults

(Map format v78, 2026-12-14; QUEUE "Custom match teams" part 3; shared `map/matchDefaults.ts`, client
`editor/matchDefaultsPanel.ts`.) MapMaker's Map settings → Modes and players → **Match defaults** sets what Custom match
starts from when the map is picked:

- **Mode**: one the map plays (the chips list only those), or "No default": the mode the player had where the
  map plays it, else the map's own (as before). A default mode wins over the one carried from the last map (owner,
  2026-12-15, decision 1a).
- **Bot skill** (or the player's; a new player's first matches stay against Easy bots whatever the map says, then the
  map's skill: owner, 2026-12-15, decision 3b), **Bots** in a free-for-all (blank: from the map's recommended players), **Score
  limit** and **Time limit** (blank: they follow the match's size). A score set here is for the default mode only (with
  no mode set, for whatever is played); set by hand, score and time stop following the size, as when a player types them.
- **Teams** (team modes): Match setup's team cards, each team's name, colour (the colour wheel with its closeness
  warning and Nudge) and identity (Random: one of the owner's 20 teams). A name or colour the same as the map's own team's
  is left to follow it. How many teams and players on each stays the map's Teams layout (`teamSetup`, the same section),
  which Custom match already used, not a separate default (owner, 2026-12-15, decision 2a); the cards' steppers change
  that layout.
- **Clear match defaults** removes them. Every change is one undo step.

`mapDefaultSetup` (client `frontend/quickPlay.ts`) builds the setup from the map's modes and bots as before and then
applies the defaults (`applyMatchDefaults`): the built-in maps carry them in the menu's map index, your own maps in the
library's list, so nothing has to load first. Players can change every setting in Match setup. A map without
defaults behaves exactly as before. MapMaker warns (validateMap, `match_defaults.mode`, `match_defaults.emblem`) about a
mode the map doesn't play and a team identity this build doesn't know. Nothing new crosses the network
(docs/MULTIPLAYER_PROTOCOL.md).

## Map requirements and MapMaker steps

Flag bases and hills are map entities (map format v11): `flag` has `team` and
`yaw`, and `hill` has `radius` (2–20 m). Other modes ignore them.

**Which modes a map offers:** its supported modes that it can run, plus
Capture the Flag when it has a flag base for both teams, King of the Hill
when it has a hill, and Elimination wherever Team Deathmatch is offered.
`playableModes(map)` decides this. A map without flag bases never offers CTF.

MapMaker:

1. **Entities** tab → **Flag Base**. Click to place it. A new base goes to
   the first team without one, and the inspector can change its team and
   facing. Place one per team, somewhere the team can defend and not right on
   its spawn points. 30–80 m apart works well.
2. **Entities** tab → **Hill** for King of the Hill. Place two or more and
   set each one's radius in the inspector. The hill moves through them in the
   order you placed them.
3. Give spawns a team (spawn inspector), as for Team Deathmatch.
4. **Map properties → Mode**: choose Capture the Flag, King of the Hill or
   Elimination. This is the mode TEST plays, and TEST fills the teams with
   bots. Flag bases and hills also make those modes appear in the Arcade
   whatever the main mode is.
5. Validation: listing CTF without a base for each team is an **error**, and
   so is listing KOTH with no hill. A base for a team that isn't one of the
   two is a warning, two bases for one team is a warning (only the first is
   used), and bases less than 16 m apart get a suggestion. Bases and hills
   that can't be reached on foot are warnings.

Flags and hills are placed in MapMaker (Entities → Game Modes & Objectives),
with the modes listed in the map's settings. Bunker Cross, Rail Stockyard and Twin Spires have both. Twin Spires is a
low-scoring CTF map: its bases are 108 m apart on a sniper causeway.

## Switching team

Team modes (not Zombies or Horde) let a player switch team from the pause menu, the Tab board or O (the protocol:
docs/MULTIPLAYER_PROTOCOL.md section 25), with a 10 s cooldown between asks, never for a team's leader, and only when
the teams stay even (a random bot on the team joined moves the other way, at the same moment as the player).

- **Team lock (owner's defaults, December 2026).** Voluntary switches close for the rest of the match at the earliest of
  **2 minutes of live play**, **25% of the time limit**, or **any team reaching 25% of the score limit** (fractions
  compared before rounding: 10 of 40 locks, 9 doesn't; a limit that is off doesn't count; with neither limit the two
  minutes still apply). Breakthrough locks at its first sector taken too. Round modes (Elimination, Bomb, Hostage
  Rescue) lock as the first round goes live: switch during the countdown, which moves you at once. Nothing reopens
  them in that match: not a score going down, overtime, a side swap, a pause, people joining or a host handoff (the
  checkpoint keeps the lock). A new match (the next one, a restart) opens them again. The host checks the lock when a
  request comes and again when the move would be made; a switch still waiting at the lock, or at the match's end,
  expires with a message, and nobody (player or bot) moves. The pause menu shows "Teams locked for this match".
- **A switch brings no side a life.** To a side with no reinforcements left (Breakthrough) it is made only for a bot of
  theirs that stands or is coming back (another one if the bot set aside for it has fallen since); with none it is
  called off: "Switch called off: Blue has no reinforcements left".
- **Points stay where they were earned.** Team Deathmatch's score is a ledger (`Match.teamScores`): each kill (and
  Roulette's bonus kills, the Leader variant's bounties) is credited to the killer's team as it happens. A switch,
  spectating, leaving, coming back or a bot taking a place never moves points between teams; a new match starts 0-0.
  Objective modes keep their own scores (captures, hill time, rounds, sectors).
- **Coming back keeps your side.** A spectator joining play again goes back to the team they left in that match (a
  bot there makes room; a team full of people keeps them watching until a place opens), with their own score. A
  dropped player reconnecting in time takes back their place; after the hold runs out, they join their old team again
  in that match, and so does a spectator whose connection closed, with their score. Mode-directed changes are
  unaffected: Bomb's and Hostage Rescue's side swap at half, Breakthrough's attack and defence roles, new players'
  team assignment and the bot fill.

## Big matches, taking over bots, team leaders

- **48 v 48.** Up to 96 players and bots (Arcade team sizes go to 48; presets
  16v16, 24v24, 48v48). See HOSTING.md (96 players) for what keeps it fast.
- **Joining running matches.** A player joining a running match (dedicated
  server, Host game, or a LAN game) makes room by removing a Player Bot: the
  worst-scoring one (fewest kills less deaths) on the team that most needs a
  person. They then spawn normally at a spawn point with a fresh loadout. The
  feed says "Ana joined, replacing Mildred".
  When a player leaves, their slot empties and a fresh bot spawns normally to
  keep the teams full (servers can have a bot take over where they were
  instead: `BOT_TAKEBACK=1`).
- **Team leaders** (Arcade → More rules → Team leaders; servers `LEADERS=on`).
  Each team's first person leads it (a bot leads a team without one; a
  person joining takes over from a bot leader). Leaders wear a gold star that
  both sides see. A leader's "Follow me!" / "Hold here!" (B, then 1 or 7)
  orders every bot on the team wherever they are; anyone else's reaches the
  bots within 30 m. **Leader hunt** (`vip`): in Team Deathmatch, downing an
  enemy leader scores 3 extra for your team (the feed calls it out).

- **Fireteams** (a variant of Team Deathmatch, CTF, King of the Hill, Bomb, Hostage and Breakthrough: Match setup's
  Variants row, its squad size 4/5/6 beside the score; servers `RULES.fireteams`; docs/FIRETEAMS_PLAN.md, BOTS.md
  "Fireteams"). Every person leads their own squad of bots, and bot-led squads of the same size fill each team;
  nobody joins another person's squad. A person joining mid-match takes over a bot-led squad (its leader steps down,
  nobody respawns); a person leaving hands theirs to a bot. **Hold B** for the order wheel (a tap is still the quick
  messages; a controller holds d-pad up, a phone has an Orders button): Follow me, Hold here, Go there (your ping or
  your aim), Attack that, Defend the objective, Regroup; a squadmate answers. **Squad spawns:** squadmates respawn
  beside their leader when it's safe there (no enemy within 20 m or in sight, no fresh deaths), else at the team's
  spawn. The HUD shows your squad's order.

## Scenario chains

Co-op maps can be played back to back:

- **Playlists** are JSON files in `maps/playlists/` (`format:
  "tiletrigger.playlist"`, `id`, `name`, `description`, `maps: [{ map, mode? }]`,
  `carry: { score, loadout }`, `loop`). Win a map and everyone goes on to the
  next; lose and the map restarts. `carry` keeps your score and your weapons
  (with their ammo) into the next map. The first one is **Night Shift**:
  Outpost Siege → Creature Lab → Blackout → Dead Reel. (These maps are retired, so the menu offers no playlist
  today; a server can still play it.)
  Play one from Arcade → a co-op map → Playlist, or on a server with
  `PLAYLIST=maps/playlists/night_shift.json`.
- **MapMaker "Next map"** (Logic → DO → "Next map (wins, then loads it)",
  text: a map ID such as `creature_lab`) wins the match and sends everyone on
  to that map, carrying score and weapons. Only maps of our own suite load:
  the ID must be a file in `maps/` (MapMaker warns about a malformed ID; the
  host and the dedicated server look it up and ignore anything else).
- On a dedicated server the map changes CS-style: clients get a `travel`
  message, reconnect by themselves, and get their score and weapons back.
  In Host game, friends get `travel` too and rejoin the same join code by
  themselves (the host's browser starts the next match on the same code).
- **The host can change map any time** (pause menu → Match → Change map):
  see HOSTING.md, Host controls. The same section changes the players or
  team size and bot skill and style live, and restarts or ends the match.

## Playing

- **Arcade:** pick a map. Its mode tabs include the new modes it supports.
  The CTF team rows set the size of the two teams; KOTH and Elimination take
  2–8 teams as in TDM.
- **Quick start:** `?offline=bunker_cross&gamemode=core.ctf` (or
  `core.koth`, `core.elim`).
- **Dedicated server:** `MODE=core.ctf MAP=maps/bunker_cross.json pnpm
  dev:server`. The server refuses a mode the map can't run.
- **Headless bots:** `pnpm bench 8 300 maps/bunker_cross.json --mode=core.ctf`
  prints flag takes, drops, returns and captures. In 5 simulated minutes of
  4v4 on Bunker Cross the bots score about 5 captures.

## On the HUD

The mode's status line sits under the scorebar, centred, and keeps clear of
the minimap on both sides: when it has more to say than fits (Breakthrough at
a target: the sector strip, reinforcements, three targets, the Use hint and
"2 of 3"), it wraps into rows instead of running off the screen
(`hud.ts` `fitModeStatus`, again when the view changes size).

Objective markers stay below the status line, so a target you stand beside
(its point above the view: an arrow at the top edge) never sits on the line or
its Use hint. Where labels would land on each other (Hostage Rescue's hostages
in one room), the nearest keeps its label ("Rescue (F) · 45 m") and the others
show their icon alone (`game/markerLayout.ts`).

## Code

- `sim/classes.ts` (class data, `ClassPlay`: spawn loadouts, abilities, damage
  rules, dispensers, class bots) and `sim/discs.ts` (power discs, throws,
  splitting, bots' dodging and edge sense); `match.ts` calls them at a few
  hook points.
- `packages/shared/src/sim/modes/`: `types.ts` (the `ModeLogic` hooks),
  `ctf.ts`, `ctfBots.ts`, `koth.ts`, `elim.ts`. `match.ts` calls them on
  step, kill, leave, round start, snapshot, team scores, vehicle entry and
  bot goals.
- Protocol: `flag`, `hill` and `elim` events, and an optional `md`
  (`ModeSnapshot`) in snapshots carrying team scores, flags, the hill and
  the round state.
- Client: `game/flagVisuals.ts` holds the flag, base and hill models, built
  from primitives and shared with MapMaker. `game/modeHud.ts` handles the
  status line, markers and announcer.
