# Runway Nine in MapMaker, in Custom Match and from the Atlas (RUNWAY-COPY)

Lane A's lead, 24 Dec 2026, 05:21 to 07:02 UTC. The showcase's checklist, *Build and launch · A*, on the build both lanes agreed on:
main 9f8429ea4 as CI built it, nothing changed in it. The map is Lockdown's first mission, the shipped `runway_nine`. The other half,
playing it to its own end and coming back, is lane B's: [2026-12-24-one-mission.md](2026-12-24-one-mission.md).

**How.** One browser profile from beginning to end, a guest who had never played. A script pressed the page's own buttons
(`2026-12-24-runway-copy.mjs`). **Where the score of a match is set by hand, it says so;** all after it is the game's. **Device:** headless
Chromium drawing in software in a container, 1280 x 720, mouse. Nothing here says anything about frame rate, phones, Safari or Firefox.
The page ran with `?test=1&maplocks=1&vote=1&unlocks=1`: the locks, the vote and the unlocks on, as players have them.

## First pass: a fresh guest

| Step | Seen | Evidence | Missing |
|---|---|---|---|
| MapMaker, File, Open…: Runway Nine | opens as "Runway Nine Remix", a copy with an id of its own, `parentId` `runway_nine` | the document | |
| Saved as "Runway Nine, my copy" | the toast says so; first in the list of 70 | page | its row and its card have no picture until its maker takes one |
| The browser closed and opened, the copy opened | **the same map to the last field but for its card** (id, name, time, `parentId`), as copied, as saved and as opened again | the documents compared field by field (`2026-12-24-runway-copy-same.mts`) | |
| Its list of problems | four notes, none of them an error: the export's version, starts close to each side's flag that Capture the Flag leaves out by itself, and 27 places where faces of two looks lie in one plane; the original has the same three about the map | page | |
| Play Test | plays after 39 s: Hostage Rescue, 10 against 10, 35 starts, 14 goals, 40 pickups | the match's own state | |
| Back from the Test | the same document, nothing to save | the document | |
| Custom Match, the original | title Runway Nine; eight modes played, each in its mode with its sides, starts, goals and pickups: Hostage Rescue, Bomb, Team Deathmatch, Deathmatch, Capture the Flag, King of the Hill, Elimination, Zombies | the match's own state | Roulette and Fort Wars are locked for a new player and say how they open; **this build doesn't show who made the map** (the new Match Setup does; to be seen there) |
| Custom Match, the copy | under Your maps; the same eight modes with the same sides, starts, goals, pickups and limits | the match's own state, compared | in Deathmatch and Zombies it suggests 4 bots where the original suggests 11: 1 below |
| A Custom match won on the original and one on the copy (9:3, set by hand) | the career counts both (2 matches, 2 wins); **Story has nothing** | the browser's saves, before and after | |
| The Atlas | Lockdown Available, Runway Nine Next with Launch, the other two locked | text of the page | |
| Launch | Runway Nine by Story's own rules: Team Deathmatch, 10 against 10, first to 150, 15 min; Normal bots (this guest had started more than three matches) | the match's own state | |
| Lost (3:9, set by hand) | the career counts it, Story has nothing, the card gives nothing | saves, card | |
| Play again, won (9:3, set by hand) | the card shows Pvt. Hank Dowling; saved: the mission, the character; no vote on ordinary maps | card, saves | |
| The browser closed and opened | the same; Runway Nine Won with Replay, Midnight Keel Next with Launch, In Progress | saves, Atlas | |

No page error. `2026-12-24-runway-copy.jpg`: the copy opened again and after its Test, both maps in Match Setup, the Atlas before and after.

## Second pass

With the guest lane B's ride leaves after its first win (`2026-12-24-guest-after-first-win.json`): to come. And the title and the
maker at the selection on the new Match Setup, once it is on main.

## What was found

1. **A map of one's own suggests 4 bots in every mode without teams, whatever its size** (OWN-MAP-BOTS): the list of own maps says 4
   for all (`main.ts` 275) where ours take the number from the map's recommended players. The match itself takes any number.
2. **A changed copy keeps the original's maker** (MAP-MADE-BY): a map begun from a template names nobody, a copy made through Open… goes on
   saying "Tile Trigger", and MapMaker has no place to enter a maker at all. This build doesn't show it, the new Match Setup will.
