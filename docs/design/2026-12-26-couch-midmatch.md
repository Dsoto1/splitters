# COUCH-MIDMATCH: sitting down and leaving during a match (split-screen session, 26 December 2026)

A reading and four measurements; nothing is built. Read on `wip/idle-count` d754e403e. The owner's answer 7a of
10 December: "Any time: the new player takes a bot's place and the screen re-splits at once" (docs/SPLIT_SCREEN.md).
For GPT's review before anybody builds.

## In short

- The match's side of it exists: `MatchHost.seatJoin` and `seatLeave` work in a running match, and `GameView.setSeats`
  changes the number of views at run time. With a throwaway call in the page, one to two, two to four and both ways back
  worked in a running match, without a page error.
- What is missing is the way in and out, a controller for the newcomer, and the change of picture.
- **The change of picture is the hard part, and only on High.** Going from one view to two there drew **five frames of
  flat light grey over the whole screen** while about 155 shader programs were built. That is a flash, which the design
  and the rule on Reduce flashing both forbid. Medium built 2 programs and showed no blank frame.
- First step proposed: **one other player joins and leaves a match that player 1 started alone**, from the pause menu,
  with the last picture held over the change. About half a day of my own work.

## What stands fixed when the match starts

| What | Where | Whose |
|---|---|---|
| How many sit there | `couchSeats.ts`: `couchSeats()`, read by `session.ts` `sitCouch` once after the welcome, and by `localTransport.ts` for the start message | ours |
| Everything of a further player: HUD copy, input, view, sounds | `session.ts` `sitCouch` / `dropCouch`: all or nothing. `dropCouch` never tells the host (`dropSeat` has no caller) | shared; claim first |
| Who has which controller | `game/padOwners.ts`: seats set in the constructor; a free controller's A only goes to a seat that lost its own | ours |
| Player 1's controller | alone, player 1 reads *any* first controller (`'first'`), so a second one pressed is player 1's too | ours (`input.ts`) |
| HUD layout | `game/couch.ts` `splitHud(n)`, with an undo that puts the page back | ours |
| Views, shadows, sharpness, bloom, ambient occlusion | `view.ts` `setSeats` / `laySeats`, `atmosphere.ts` `setCameras`: **already change at run time** | perf and this session; claim first |
| The terrain's far step (three and four views) | baked in `buildMap` from the number of seats; only Iron Coast has such a terrain | perf |
| Most players in a match (16 with three or four) | `touchDevice.ts` `deviceMaxPlayers`, sent with the start message | ours; its callers in `frontEnd.ts` are lane A's |
| The pause menu's rows | `index.html`, `session.ts`, `pauseMenu.ts` | shared; the menu's styles are lane A's |

`packages/server`, the map format and the network protocol stay as they are.

## In and out

**In.** The pause menu's Match tab gets a line, shown only where a place can be had:

    Players on this screen: 1          Add a player: press A on a free controller

- The line listens only while the menu is open on that tab. In play a press on a free controller does nothing, so a
  controller lying on the sofa can't split the screen.
- Whoever opened the menu keeps their device. Player 1 on keyboard and mouse: every controller is free. Player 1 on a
  controller: that one is fixed as theirs as the menu opens (today it is "any"), the others are free.
- With the keyboard: the line is a button that says "Waiting for a controller". Enter can't sit anybody down, because the
  page has one keyboard and mouse, and player 1 has it or may take it back at any time. If player 1 plays on a controller,
  "Give the keyboard and mouse to Player 2" is a later step.
- The newcomer is the newest saved guest nobody is playing, as on the couch screen (`couchGuests.ts`), with that guest's
  character, sights and stick settings. Changing guest in a match is a later step.

**Out.** The same tab, for whoever paused: "Leave this screen" for players 2 to 4; player 1 gets "Remove Player 2". Both ask
once. Player 1 can't leave without ending the match. If player 2 leaves while 3 and 4 stay, seats keep their number, colour
and controller, and the views close up. That needs seat numbers with gaps, which nothing has today: a later step.

**The match goes on while the menu is open.** The design says a local match stands still when paused, but I found nothing that
stops it. So the newcomer can be shot during the change. Proposed: ask the host for the place only when the new view is ready.

## Which bot, and what a leaver leaves

**In:** `Match.takeOverBot`, unchanged: a bot on player 1's side (or the side chosen in the setup), then the bot with the
lowest set rank, then the lowest score. The bot is removed with what it carried and the newcomer spawns as anybody who joins. Where a round is in
play and lives are fixed, they take the bot's life if it stood, or wait for the next round. A full match refuses with its reason.

**Out, as the host does it today** (`seatLeave`, the same as a friend who leaves): the place empties and a fresh bot spawns.

| | Today | If a bot took over the body (`takeBack`, today only on the dedicated server) |
|---|---|---|
| Place and body | gone; a new bot spawns | the bot plays on where they stood |
| Kills and score | gone from the table; the team's score stays | stay on the row |
| Flag | dropped where they stood | the bot carries on |
| Bomb | dropped where they stood | the bot carries on |
| A round with fixed lives | the bot takes the life in the same tick; no side gains one | the same life |
| Vehicle, built sentry | left; the sentry comes down | kept |

Proposed: keep today's for the first step, because it is tested and a friend who leaves already sees it. The second column reads
better on a couch, but `takeBack` is one switch for the whole match, so it would change friends' leaving too: **question 1**.

## Laying the screen out anew

Measured on Iron Compound, 1280 × 720, Team Deathmatch, software rendering, in one running match. The **counts** carry over
to a real graphics card; the **times** don't, and are given only against the frames before. Texture and buffer sizes are
counted from the WebGL calls (an estimate, not what the driver holds). One run each.

| | New programs | Textures (MB) | Page code for the change | Frame before → longest after | Blank frames |
|---|---|---|---|---|---|
| Medium, 1 → 2 | 2 | 288 → 288 | 12 ms | 1.9 s → 3.1 s | none |
| Medium, 2 → 4 | 2 | 306 → 306 | 36 ms | 3.0 s → 4.3 s | none |
| **High, 1 → 2** | **155** (156 in a second run) | 375 → 468 | 54 ms | 2.9 s → **11.9 s** | **5, light grey, whole screen** (both runs) |
| High, 1 → 2 again, same match | 1 | 408 → 468 | 47 ms | 2.7 s → 4.1 s | none |
| High, 2 → 4 | 1 | 426 → 405 | 110 ms | 4.2 s → 4.8 s | none |
| High, 2 → 1, match begun with two | 110 | 368 → 408 | 33 ms | 3.9 s → 7.9 s | none seen |

"Blank" is read at four points of each drawn frame; the five grey ones I also looked at as pictures: nothing but grey, then the
finished two views. The page's memory grew by up to 40 MB, within what it moves by itself.

**Why High.** Alone, a view has ambient occlusion and smoothing of its own (`samples`); two have neither. Each switched by
itself in a one-view match:
- ambient occlusion off: 56 new programs, and three frames much too bright at several of five points read;
- the change of smoothing: 1 program, and **three frames black** at all five points.

The other hundred or so programs come with the rest of the change; I haven't separated them (the second view's shadow maps are
the likely ones).

**So, for the change itself:**
1. Copy the last drawn picture over the canvas before anything changes. It stays until the new layout has drawn a whole frame
   with every material ready, at most a few seconds, with a small "Player 2 is joining" under the open menu.
2. Then it gives way to the new views in 0.3 s. No cut to black or to a light colour. The same with Reduce flashing on or off,
   as nothing brightens.
3. The design's "0.3 s slide" would draw the views at every size in between while the new programs are still being built. Proposed instead: the
   picture dissolves and the views stand still: **question 2**.
4. Going back to one view keeps two views' settings (no ambient occlusion) until the next map. That should save most of the 110
   programs for a small loss on High. To be measured in the build.

Building the programs for two views at the loading screen would remove the wait, but every High player would pay for it, also
those who never share a screen. Not proposed.

Three or four in a match that began with fewer: the terrain keeps its full step until the next map (Iron Coast only: up to
467,000 triangles more a frame). A match of more than 16 refuses the third player and says why.

## Online

By the limits of 11 December:
- **Hosting for friends, two on the screen:** allowed, also in the middle. Friends see "joined the game", as today.
- **Hosting, a third:** refused, with the reason. A match that already has three can't be opened to friends (today's `manyHere`).
- **On somebody else's match or a server:** no line at all; one connection carries one player. That is COUCH-JOIN.

**What it shares with COUCH-JOIN.** The way in from the menu, the choice of controller, the HUD and the change of picture are
the same page code and can serve both. COUCH-JOIN alone needs a second player over one connection: protocol, host and server.
So `sitCouch` should ask the transport for a place and wait for its answer, as `addSeat` does now. Nothing more for it here.

## The steps

Sizes are my own working time, builds and browser runs included, without review, GitHub checks or landing.

| Step | What | Size |
|---|---|---|
| **1** | **Player 2 joins and leaves a match player 1 started alone.** The pause line, the free controller, `dropSeat`, the held picture. Two views, all graphics settings | half a day |
| 2 | Players 3 and 4; the 16 limit; not while hosting | a quarter of a day |
| 3 | Player 2 leaves while 3 and 4 stay (seat numbers with gaps) | half a day |
| 4 | Pick the guest in the match; keyboard and mouse to player 2 | half a day |

Step 1 is of use by itself: a friend walks in and plays, and leaves, without the match ending. If the held picture turns out
harder than it looks, step 1 can go out with the line hidden on High while a match has one view.

**Files of step 1:** `session.ts` (`sitCouch` / `dropCouch` take a number; the pause row), `padOwners.ts` (add and remove a
seat), `couchSeats.ts`, a new small `game/heldPicture.ts`, `index.html` (one row), `atmosphere.ts` (point 4 above; perf's
word first). Nothing in `packages/shared` or `packages/server`.

## Tests

- `padOwners.test.ts`: a free controller joins; player 1's own never does; one that left is free again; two pressed in the same
  frame give one new player.
- A host test beside the match's own: join and leave in a running match, in Capture the Flag with the flag, in Bomb with the bomb, in
  Elimination in the middle of a round: people, bots and lives a side stay the same in number.
- `couchSeats.test.ts`: the count follows, and the next map starts with those who sit there.
- A new browser flow, `couchmid`: one player pauses, a second controller presses A, two views, two HUDs, each controller moves
  its own player; player 2 leaves, one view, a bot in the place. Twice in one match, to see that nothing is left behind. No
  waits by time.
- The flicker check: "Player 2 joins on High" as a new moment in `flashingSplit`, first red without the held picture. Software
  frames are seconds long, so I also read every drawn frame of the change and fail on a blank one: the check that found this.
- By hand, on a real graphics card: how long the picture is held on High. I can't measure that here.

## Questions for the review

1. **Who leaves:** a fresh bot, as when a friend leaves (proposed for step 1), or a bot that takes over the body with its score and
   flag? The second needs a line in the gameplay code and its own page.
2. **Dissolve instead of slide:** agreed? It departs from the design's words ("a 0.3 s slide").
3. **Should a local match stand still while the menu is open?** The design says so and it isn't built. Not needed for step 1,
   and its own item if wanted.
