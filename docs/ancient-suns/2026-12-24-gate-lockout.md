# Gate 9's lockout, built again by hand on a blank map (RUNWAY-COPY, "Recover and reuse", the editor's half)

Lane A's lead, 24 Dec 2026, 09:58 to 10:15 UTC, on main ff4c4b8e1 as CI built it, nothing changed in it. The example is the one GPT
recommended for the comparison (review of 09:24 UTC): Runway Nine's gate 9, where a button locks the jet bridge's door for 15 s and
works again after 30 s. **It is evidence for the editor, not a reward:** which examples are rewards is the owner's to choose. The
shipped map wasn't touched; the map made here is thrown away but for its file, kept beside this page.

**How.** A script moved the real pointer and pressed the page's own cards, lists and buttons (`2026-12-24-gate-lockout.mjs`); nothing
was written into the document past them. The rule was then compared with `rule_gate` in `maps/runway_nine.json`. In the matches the
player was set down at the button and at the door, walked up to the door and pressed F by itself, and both waits were read from the
match's own ticks (60 a second). **Device:** headless Chromium drawing in software in a container, 1440 x 810, mouse and keyboard.
Nothing here says anything about frame rate, phones, Safari or Firefox.

| Step | Seen | Evidence | Missing |
|---|---|---|---|
| MapMaker, New map, empty, 96 m | no structure, no rule, one start | the document | |
| Build, Room: dragged over the ground; the wall clicked, Door in its card; Sliding, opened by walking up | a room with the door hung in its wall; the card names it for rules | document, page | the original's door is a loose one in a terminal wall: the same kind, another place |
| A button and a second start from the palette; the button's words, pause, not single use | "Lock the jet bridge door", 2 s, on from the start, as in the original | document | |
| Its card, "+ Add rule for this", then nine actions from the panel's lists | **the same name, the same event, the same nine actions in the same order, the same words and waits**, aimed at the new button and door | compared field by field | unused words and numbers of a changed line stay behind in the file (not shown, not used) |
| The Paint tool on a wall: red brick; undo; redo | each step is the document before or after it, to the letter | document | |
| Saved as "Gate lockout", exported | `Gate_lockout.cmap.json`, 32 kB, format 79 | the file, `2026-12-24-gate-lockout.cmap.json` | |
| Opened from the file in a second, empty browser profile | the same map (only the export's own stamp is new); **the rule still aims at the button and at the door in the wall** | documents compared | |
| Play Test there, no bots | the door opens for whoever walks up and shuts behind them; at the button "F Lock the jet bridge door"; pressed, the message comes, the button says "Not working", the door is shut and says "Locked" to whoever stands before it | the match's own state, page | |
| **The two waits** | **the door unlocks 15.00 s after the press, the button works again after 30.00 s**; pressing it meanwhile does nothing; a second round begins like the first | ticks | |
| Back in MapMaker | the map as it was | document | |
| Match Setup, Custom Match, the map under Your maps, four bots (standing still) | the same, 15.00 s and 30.00 s again | ticks | it names no maker: a map from a blank page has none (MAP-MADE-BY) |

28 checks up to the Test's end and 14 in the Custom Match, none wrong; no page error. (The Custom Match was played in a second run,
from the exported file opened in a fresh profile: in the first the script stopped there through a mistake of its own, not the game's.) `2026-12-24-gate-lockout.jpg`: the rule, the
room, the wall before and after its paint, the button before and after the press, the door locked and open again.

**Not shown:** a phone, Safari, Firefox, a real graphics card, friends in the match, bots that press the button themselves, and a
player who opens the example as a reward (there is none yet).

## What was found

**MapMaker told map makers the wrong key** (USE-KEY-WORDS): since 23 November players use things with F, and E leans; the game's own
prompt says so, but nine texts in MapMaker (the door's, the hostage's, the zipline's and the vehicles' cards, "Opened by: Pressing E"
in the wall's card, and three more) and two vehicles' descriptions still said E. Mended on `wip/tools-batch`: they read the player's
own key now.
