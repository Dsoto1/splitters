# Split screen, phones and the TV

Design for QUEUE's plan item 4, "4-player split screen and online couch co-op" (Features: "4-player split screen, online too"). Owner: 2026-11-25 (the idea), 2026-12-05 (moved up), 2026-12-07 (after the core-feel pass), 2026-12-09 (phones on the home network join too; the TV can be a broadcast screen).

**Status: design only, approved.** No game code exists for any of this. The owner took every recommendation in section 12 (2026-12-10: "all recs ok"). Building starts after the core-feel pass (plan item 3b) lands. The clickable mock is `docs/map-briefs/splitscreen/mock.html`.

Step 0 measured what a view costs (section 8, "What step 0 measured", 2026-12-11): draw calls, triangles and the page's own work per view are measured; time on a real graphics card is not, because the build machines have none. The budgets in section 8 that the measurements don't cover are still starting numbers, and say so.

## The limits (owner, 2026-12-11)

Decided after step 0's numbers; where a section below says otherwise, this wins.

- **Two players on a screen: every map, and online.** The game is built and tuned around two (co-op and split screen); a screen with two players can host friends or join a server.
- **Three or four on a screen: local only, never online.** They can't join a server, and a match with three or four on its screen isn't hosted for friends (Host game is refused, or closed to joining, while more than two are seated): "more than two on a screen is local" is the whole rule.
- **With three or four on a screen the match holds 16 players at most:** the players on the screen plus at most 12 bots (8v8, 4v12 and so on), whatever the map's own cap.
- Still open: what three and four views give up on big maps (a reduced view or 30 fps), decided after the owner's `?views=4` run on their Mac (section 8).

## 1. What it is

One machine, one screen, up to four players. Each player has a **seat**: a view on the screen, a controller, a character in the match. Around that:

| Way to play | Who draws the view | Who it is for |
|---|---|---|
| **Seat on the TV, with a pad or the keyboard** | the TV's machine | the classic couch game |
| **Seat on the TV, with a phone as the controller** | the TV's machine | family without a pad; any phone |
| **Play on your own phone** | the phone | strong phones; more than four people |
| **Broadcast screen** | the TV's machine, with no seat | everyone plays on their own device, the TV shows the match |

A couch group plays a local match with bots, hosts an online match, or joins someone else's.

"The TV" in this document is the machine that draws the big screen: a computer on HDMI, or a console's browser. Question 12 asks which ones are supported first.

### Words

- **Seat**: one local player on the shared screen (1 to 4). Seat 1 is the person who started the game on that machine.
- **View**: a seat's part of the screen.
- **Couch group**: the seats on one machine. Online, the group travels together.
- **Controller phone**: a phone that drives a seat on the TV and draws no game view.
- **Own-screen phone**: a phone that plays as an ordinary player on its own screen. This already exists (a guest joining by code); only the QR code is new.

## 2. How the screen splits

| Seats | Layout | Each view's shape on a 16:9 screen |
|---|---|---|
| 1 | Full screen | 16:9 |
| 2 | **Top and bottom** (built); side by side as an option, automatic past 2:1 (built) | 32:9, or 8:9 |
| 3 | Quarters; the fourth quarter is the **shared panel** | 16:9 |
| 4 | Quarters | 16:9 |

- **Two seats.** Top and bottom keeps the wide view a shooter needs: threats come from the sides. Side by side is "Two players" in Options → Display (and in the pause menu while two play): Automatic (top and bottom, or side by side in a window more than twice as wide as it is high), Top and bottom, Side by side. `game/twoLayout.ts` holds the choice; a change of it, or of the window's shape, lays out a match under way at once (`viewRects(2, side)`, `GameView.setSideBySide`, `couch.ts` `layTwoHuds`: `hud-stacked` or `hud-side`). The strip stands at the top end of the divider, each feed under it on its own side, and Player 2's badge and minimap at the top right, mirrored.
  - **Its field of view:** the vertical angle is the player's own, as on a whole screen, so targets are as large as with one player; on a 16:9 screen a half shows 71° from side to side (top and bottom: 124°, a whole screen: 110°).
  - **Its cost** (two players, no bots, eight directions, 640 x 360, software renderer): less than top and bottom, as each view sees less to the sides. Draw calls a frame at Medium: Crossroads 520 → 430, Iron Compound 421 → 350, St. Jasper's 522 → 390; at High Crossroads 791 → 705. No frame rate was measured on a graphics card.
  On a phone played by touch (under 700 px high) Automatic is always side by side: one above the other leaves no room for the
  stick and the buttons. Whoever picks top and bottom there keeps it, and Options says what it costs. Clear of the buttons
  from 640 px wide (checked in `splitscreen4`); at 568 px some still lie over health and rounds.
- **Three seats.** All three views are the same size, so no one has an advantage. The fourth quarter is the shared panel ("Three players", below): the map with every local player on it, the goal and the kill feed. On a broadcast-capable machine it can show the director camera instead (section 6).
- **Field of view.** The camera's field of view is vertical and fixed (`DEFAULT_FOV`), so a wide view sees more to the sides and a narrow view sees less. Top and bottom views are held to the horizontal field of view of a 21:9 screen, by narrowing the vertical angle, so a 32:9 strip does not turn into a fisheye.
- **Seams.** A 2 px line between views. Each view has a thin frame in its seat's colour and its seat number in a corner, so players find their own view at a glance. Seat colours are the game's cyan, orange, pink and green; the number and corner position carry the same information for players who can't tell the colours apart.
- **Joining and leaving mid-match** works for the second player in a local match (COUCH-MIDMATCH step 1; the third and fourth, and a hosted match, are its next steps). The pause menu's Match tab has the line (`game/couchJoin.ts`): on the keyboard player 1 presses "Add a player" first, on a controller it listens at once, and A on a free controller sits the newcomer down in a bot's place on player 1's side, as the guest who played last. Player 1 lets them go or they leave, asked once, and a fresh bot has the place. Not in a range, MapMaker's TEST, the tutorial or a story mission.
  - **The change of picture** (`game/heldPicture.ts`): going from one view to two on High builds some 155 shader programs, and until they were ready the screen was flat light grey. The last drawn picture lies over the game and the HUDs, under the menu, until every new program is ready; only then is the place asked for (the match goes on: nobody is shot behind a picture), and once the newcomer stands in it the picture dissolves over 0.3 s, the same with Reduce flashing on or off. At most 20 s; gone at once if the graphics context is lost or another map loads. **Nobody plays blind:** Resume (or Respawn, Spectate) meanwhile keeps the menu up with "Getting both views ready…", and it closes by itself as the dissolve begins.
  - **One view again** keeps two views' anti-aliasing and ambient occlusion until the next map (`atmosphere.ts` `setCameras`, `keep`): changing them back builds a hundred programs in play. Player 1 keeps the device they had while the menu is open; once it is closed and nothing is held on it, the free controller plays them again, as before anybody joined.
  - Checks: `couchmid` (joining and leaving twice, a refusal, player 1 on a controller), `couchheld` (Resume while the picture is held, a new window size, the free controller, quick changes of mind), `couchheldmore` (the graphics context lost, player 1 dead or watching, the match's end), `flashingSplit6` (every frame of it on High), `packages/client/test/couchMidmatch.test.ts` (the flag, the bomb, a round's lives).
- **A dead seat's view** shows its kill cam, then the respawn countdown, in its own view. In modes where a player is out for the round, the view follows a teammate. The layout never changes because someone died.

### The HUD in a view

Per view: crosshair, hit markers, damage direction, health, ammo, the minimap, pickup and use prompts, that seat's objective marker, that seat's class and loadout picker, the kill cam.

Shared, drawn once:

- Two seats: the strip on the seam in the middle ("The compact HUD", below); each view keeps its own kill feed (short, three lines) and its own minimap.
- Three and four seats: the timer and scores sit where the four views meet; one kill feed in the shared panel (three seats) or along the centre seam (four seats); the scoreboard opens over the whole screen for whoever holds its button.

Sizes: the HUD scales with the view's height, not the window's. The minimap goes from 180 px to 120 px in a quarter view. Text never goes below the size it has on a phone today.

**The minimap in quarter views** (owner, 2026-12-14: "mini map should be off by default for 4 player split and be a toggle the user can press to bring it up"). With three or four players each view starts without its corner minimap, and the map button (M; a tap of View on a pad) steps through minimap, big map, nothing, each seat on its own; the line it shows names the next step ("Minimap (tap View for the big map)"). Nothing is drawn while it is hidden. With two (owner, 2026-12-23: "a round minimap each, on by default, own toggle") each player's starts shown and the button steps the same way: big map, nothing, minimap. One player is as before: the minimap stays up and the button shows and hides the big map. Built ahead of step 3 (`game/mapToggle.ts`, unit-tested in `mapToggle.test.ts`; `Session` and `SeatPlayer` ask `quarterView` of the seat count): it takes effect when three and four players open (`COUCH_MAX`), and step 3's flow checks it then.

**The compact HUD** (owner, 2026-12-23; the pages, with the table by mode: docs/design/2026-12-23-hud-four.md, 2026-12-23-hud-two.md and 2026-12-24-hud-three.md). `couch.ts` adds `hud-compact` with two or more, and `hud-two` or `hud-quads` (three and four) for what differs; one player keeps the HUD they had.

Since 2026-12-26 (`couchhuds`, `couchhudsmore`): a map's countdowns and objectives stand once for everyone (`#four-lines`, filled by `Hud.shareMapLines`): over the strip with two one above the other, under it side by side and with four (`--lines`, their height, moves what hangs there down), in the shared quarter with three. Each player's own lines (streak, minimap jammed, UAV, jetpack, power-ups: `Hud.setPowerups`; the power disc in their hand, and in Classes their class, its ability and the class to come: `statusLines.ts`) stand over their rounds, and are away while the box about their death or about whom they watch is up. Under the results card the strip, its news and these lines are hidden (`progress-on`, as under the final board). Dead, whom you watch stands at the foot of the view and the box about your death over it.

- **Two differ from four in this:** larger health and rounds, a minimap in each view as they start, its ring in the player's colour, a feed in each view (three lines), the strip on the divider. A window 520 px high or less (a phone on its side) gets four's sizes, a 74 px minimap and two lines of the feed.
- **Three players** have four's views and strip, without its objective. The fourth quarter (`#couch-panel`) says the goal once: the mode, how far it is, what wins ("First to 40", "Wave 3" and the leader stand there too, and not under the clock: `threeStrip`), then the one kill feed, three lines.
  - **Its map** (`game/sharedMap.ts`, `Minimap.drawShared`) is north up, with an arrow for each of the three. The three can be on both sides, so it shows only what a player of either side sees marked in their own view: waiting hostages, bomb sites and a planted bomb, flags, the hill, Breakthrough's objectives. Never teammates, bots, pings or contacts, nor a hostage being led or a bomb carried or dropped.
  - Arrows keep one size on every map and are moved apart where they would hide one another. The plan is the ground floor, drawn once, in the screen's own pixels up to twice the density. Floors aren't marked.
  - A low window drops the feed first, then the mode's name.

- **Once, where the views meet** (`#four-strip`, `game/fourStrip.ts`): both teams in the match's own order with score and how many are alive, the clock that decides the round with the round and the match's time under it, and the objective with how many of all and how many win ("0 of 4 rescued", "2 to win"). Without teams: this screen's players by number with their kills, and the leader; in Zombies and Horde the wave, what is left of it and how many are up. It never says more than each side may know, as they may be on both sides: "With the attackers", not who carries the bomb.
- **The match's news once, under it** (`#four-alert`, `Hud.matchAlert`): a `msg` event for nobody in particular, a round's start and end by the team's name, the hill, Breakthrough's rounds, the last round. With four the one kill feed hangs under that and ends at the seam.
- **In each view**: the number with what they are now (`ModeHud.role`: Rescue or Guard, Attack or Defend; else the team; else the name), and only their own or their side's lines ("2 following you", "You carry the bomb", "You are now guarding the hostages"), markers, prompts and notices. Health about half as wide, loaded rounds before the reserve, grenades and the second trigger's rounds small; the gun's name and fire mode for 2 s after a change; no row 1 to 8 (its keys and the wheel stay).
- The panels are angled, navy with a thin cyan edge (style.css, "--shape": two layers of one shape, the edge and the fill); a text keeps clear of the slant by its panel's padding. Fort Wars' list of pieces stands above the crosshair without its phase and clock, which the strip has.
- Health of 30 and below is red in the number as in the bar; few rounds are red too.
- The class screen (Classes), with two or more, stands under the badge and clear of the strip: all nine classes, three to a row, and what the one you are on does in one place under them.
- Nothing in it blinks, and no text is under 12 px. Checked in `splitfour` (`compactFour`), `splitscreen12` (three players and their quarter), `splitscreen4` (two players at 1600 × 900, 1280 × 720 and 844 × 390; both use `compactLook`), `splitscreen2` (the flags once on the strip), `mapToggle.test.ts`, `fourStrip.test.ts`, `sharedMap.test.ts` and `hudFireMode.test.ts`.

Today the HUD is one set of page elements with fixed ids, covering the window (`#hud`, `#crosshair`, `#minimap`, `#feed`, `#scoreboard`, `#pause` in `packages/client/index.html`; `Hud` in `game/hud.ts`). Each view needs its own HUD inside its own box; that is step 1 of the build.

### Menus and who controls what

- **Seat 1 owns the match**: map, mode, rules, bots, hosting, Start, End match. This is today's Match setup, unchanged, plus a **Players** tab (the couch lobby, section 3).
- **Each seat owns its own things**: name, character, class and loadout, team (where the mode allows a choice), its vote in the map vote, its options (section 9), leaving.
- Menus that belong to one seat open inside that seat's view. Menus that belong to the match open over the whole screen and only seat 1's controller moves them.
- **Pause.** In a local match (no online players) any seat's pause button pauses everyone; the screen says who paused, and that seat or seat 1 resumes. In an online match there is no pause: the button opens that seat's menu over its own view and the match goes on, as it does today for one player.
- **Sound.** There is one pair of speakers. Each seat's own sounds (its gun, its hits, its footsteps) play centred. The world's sounds are placed relative to the nearest seat that can hear them. The map's ambience beds, which play round everyone rather than from one place, take the average of every seat's indoor level (SS-BEDS, docs/AUDIO.md): a shared bed has no nearest seat, and the average is that rule's fair reading for it (lead B, 2026-12-21). The room echo is the first player's. A controller phone can play its seat's own sounds on its speaker (question 14).

## 3. Controllers and the couch lobby

### The lobby

Play → Match setup → **Players**. Four seat cards. An empty card says "Press A on a controller, Enter on the keyboard, or scan to join with a phone", next to the QR code and the join code.

- Pressing A on an unused pad takes the next free seat with that pad. Enter takes it with the keyboard and mouse.
- A phone that scans the code picks "Use my phone as the controller" and takes the next free seat (section 4).
- A seated player picks a name, a character and a class on their card, then holds A to be ready. Seat 1 starts when everyone is ready.
- B on a card's own controller leaves the seat. Seat 1 can free any seat.
- The same panel is in the pause menu, so someone can sit down mid-match (question 7).

### The couch screen (owner, 2026-12-13; slice 1 built 2026-12-14)

The owner: "the split screen sub menu instead of in custom match setup … a grid of 4 player seats, each selecting their own character and configurations/controller setup pre-launch. Guests that join the 1st player would get access to everything they have unlocked so far as their selection and we could save guests preferences with the main user."

**Owner's answers (2026-12-14: "show all 4 cards, use the play picker, no guest stats"):** all four cards are drawn (3 and 4 greyed while three and four players are parked); seat 1 picks the match on the Play picker once everyone is ready; guests keep no stats of their own (only seat 1's career counts).

**Slice 1, built (2026-12-14, `wip/split-screen-couch`; `frontend/couchScreen.ts`):** the main menu's Split screen opens the couch screen: four cards in a 2×2 grid (one column on a narrow screen). Card 1 is Player 1: their name, portrait and character, and their device (the keyboard and mouse, or the controller they opened the screen with). Card 2 says "Press A on your controller to join" while a controller is free; A on a controller other than Player 1's seats Player 2 there with a character nobody else has, from Player 1's unlocked ones (Character Select's order); LB / RB or the d-pad's left and right (or the card's ‹ › buttons) change it; B, or the card's Leave, leaves; a controller unplugged leaves too. Cards 3 and 4 are greyed: "Three and four players come later". Continue (Menu on any seated player's controller, Enter, or the button) sets the screen's players and opens the Play picker; any match there, or Pick map and rules…, plays with them, each on the controller and as the character the screen gave them (`couchSeats.ts` `couchLineup`, read by `session.ts` `sitCouch`; one gone keeps its seat, which waits for a controller: "Assignment rules"). Match setup's Players tab is gone; Match setup shows "2 players on this screen · Change" (the couch screen) instead. Opening the screen again keeps Player 2 while their controller is connected. The menu's own controller handling stays with Player 1's controller only (the others' presses are the screen's). Unit tests: `couchScreen.test.ts`; e2e: `splitscreen2` (the screen, joining, the picker, Match setup's line; picture `splitscreen-couch.png`), `splitscreen4` (into a match by it), `mobile` (the menu entry comes and goes with a controller on a phone). Not in slice 1: guest records and names, Ready, class and loadout, per-guest controls on the card.

**Slice 2, built (2026-12-14, `wip/split-screen-guests`; owner: "saved guests with editable names"; `couchGuests.ts`):** a guest joins as the newest of seat 1's saved guests nobody is playing, with their character if it's free, or as a new guest ("Guest 1", the next free number). Their card has two lines, who and character: the d-pad's up and down pick one (it is outlined), left and right change it (who: the saved guests nobody else is playing, then New guest; LB / RB always change the character); the card says "Saved guest" or "New guest". **Y** (or the card's Rename) opens their name's on-screen keyboard on the card: the d-pad moves, A types (a capital to start a word), B deletes, X is a space, Menu or Done finishes; a real keyboard types into it too (clicked open). At most 16 characters, through the chat's name filter ("That name isn't allowed", "Type a name"). A rename is kept at once (a new guest becomes a saved one); **Forget this guest** on the keyboard takes them off seat 1's list and the seat goes on as a new guest. Continue keeps the guests who play, newest first, eight at most. In the match their seat has their name (`couchSeats.ts` `seatName`: the scoreboard, "Paused by Sam"). Kept in this browser under the signed-in account (`tiletrigger.couchGuests.<account>`, or `tiletrigger.couchGuests` signed out) and, signed in, **on the account** (`wip/split-screen-guest-sync`, owner 2026-12-14: "sync them to the account next"): the hub's profile has an optional `guests` list (shared `net/profile.ts` `guestsShape`: at most 8, a longer list refused; each an id `g…`, a name of at most 16 through the chat's name filter, maybe a character id; `PUT /api/v1/profile { guests }` replaces it), in the same profiles file (no AWS change; the hub needs a redeploy). As you sign in (`careerStats.ts` → `couchGuests.ts` `syncGuests`, as key bindings sync) the account's guests become this browser's; an account with none takes this browser's; every change after (a rename, Forget, Continue) is saved on the account too. An older hub sends none and the browser keeps its own. Unit tests: `couchGuests.test.ts`, `couchScreen.test.ts`; e2e: `splitscreen2` (Y, B, typing, Menu; picture `splitscreen-couch-name.png`). Not yet: Ready, class and loadout, per-guest controls (their stick settings move to the guest's record then).

**Slice 3, built (2026-12-14, `wip/split-screen-ready`; owner: "start Ready, loadout and controls"):** **Ready**: a seated guest holds A (`READY_HOLD_MS`, 0.6 s; not the press that sat them down) and their card turns green, "Ready ✓"; B un-readies (a ready card's lines don't change). Continue, Enter and Menu wait until every guest is ready, saying who isn't ("Waiting for Player 2: hold A to be ready"); the line under the cards says the same as it goes. **Class**: a third card line, "Class: …", the classes then "pick in the match"; where classes are in play the guest starts as it (taken as they first sit down; the class screen comes again when they die, on it). **Controls**: X (or the card's Controls) opens their controls on the card: look speed, aim speed, dead zone, invert look, aim assist, vibration (d-pad up and down a line, left and right or A change it, B, X or Menu done). Class and controls are kept on the guest's record (and the account: `guestsShape` checks each in range), the match gives them to that guest's seat (`seatPlayer.ts`: over the seat's own stick settings; vibration off keeps their controller still), and a change in the guest's own pause menu (stick settings, aim assist) is kept on their record too (`couchGuests.ts` `rememberSeatControls`). Unit tests: `couchScreen.test.ts`, `couchGuests.test.ts`, server `profiles.test.ts`; e2e: `splitscreen2` (Continue waits, hold A), `splitscreen4` (a look speed set on the card is the guest's in the match, with their name). **Loadout** (each gun's optic pick, as Player 1's are on the account) is the next piece: the host takes only the page player's picks today (`match.setOptics(me.slot, …)`), so a seat's need a word in the `seat` message.

**Character picker, built (2026-12-14, `wip/split-screen-picker`; owner: "we have over 200 characters, how will they choose quickly?", picked "a character select in each seat's card"):** a tap of A on a guest's character line (let go before it readies; a hold still readies), or a click on the character's name, opens a portrait grid inside their card: **Recent** (their character, then those of seat 1's saved guests), then Character Select's sections with only the characters Player 1 has unlocked. The d-pad walks the tiles (`PICK_COLS`, 5 a row; past a section's end on into the next), LB / RB jump a section (the chips above the grid), A picks (a character another player has is greyed and can't be picked), B goes back. Every seat can have theirs open at once; Continue waits while one is. LB / RB on the closed card still step through characters one at a time. `couchScreen.ts` `pickSections`, `openPicker`, `couchTap`; unit tests `couchScreen.test.ts` ("the character picker"); e2e `splitscreen2` (tap, RB, the d-pad and A pick a character nobody has).

**Loadout (sights), built (2026-12-14, `wip/split-screen-loadout`; owner: "start loadout while waiting"):** a **Sights** line on each guest's card (under the class): each gun's own, Red dot, Holographic, 2× optic, Iron sights, or Player 1's picks. A card is too small for each gun's own pick, so one choice puts that optic on every gun that may carry it (`optics.ts` `sightPicks`, from the optics table; not where it is the gun's own). It is kept with the saved guest and the account (`guestsShape` takes `sight` only from `GUEST_SIGHTS`). In the match the `seat` message carries the picks (`op`), the host sets them for the seat's slot (`Match.setOptics`, checked as anyone's), and they reach the roster; the seat's own prediction (`LocalPlayer.picks`) and first-person gun (`view.ts` `pickSlot`) read their picks, not the page player's. Not yet: changing a seat's optic mid-match (the pause menu's Optic is the page player's), and per-gun picks for a guest. Tests: `couchScreen.test.ts` (the sights line), `optics.test.ts` (`sightPicks`), server `profiles.test.ts`; e2e `splitscreen4` (Holographic on the card: every pick in Player 2's match is the holo, Player 1's none).

**Sights per gun, built (2026-12-14, `wip/split-screen-gun-sights`; owner: "start per-gun sights for guests while waiting"):** a tap of A on a guest's Sights line (or a click on it) opens a list on their card of every gun that takes more than one sight (the Armory's, unlocked ones; the optics table loads with it), each with the sight it carries for them: d-pad up and down a gun (LB / RB five), left and right its sight, B, A or Menu done. A gun set by hand shows its sight in cyan (a gun's own sight is muted), and the card's line counts them ("Sights: Holographic · 1 by gun"). Their own picks (`picks`, weapon id → optic kind) sit over the Sights line: the match takes the line's picks with theirs over them, dropping any a gun can't carry or its own (`optics.ts` `seatPicks`). Kept on the saved guest at once and on the account (`guestsShape` checks them as an optic list). Tests: `couchScreen.test.ts` ("sights per gun"), `optics.test.ts` (`seatPicks`), server `profiles.test.ts`; e2e `splitscreen4` (one gun set by hand reaches the match over Holographic).

**A guest's sights mid-match, built (2026-12-14, `wip/split-screen-seat-sights`; owner: "start mid-match sight changes for guests while waiting"):** paused by a guest, Settings → Loadout… opens the Gunsmith for the gun in *their* hands, with their picks ("Kept for Player 2's loadout"): `gunsmithPanel.ts` takes a `PickStore` (yours, opticPrefs.ts, by default; `session.ts` `pickStore` for a guest). A pick (a sight or an attachment) goes to the host for their seat (the `optics` message's `seat`; `MatchHost.setOptics(op, seat)`), reaches the roster and so their own gun and prediction, and is kept on their saved guest as their own picks (`couchGuests.ts` `rememberSeatPicks`; the next match brings them back). The first player's picks stay. e2e `splitscreen` (paused by Player 2: Loadout… on their pistol, a red dot theirs in the match); unit `guestSync.test.ts`, `optics.test.ts` (an attachment's pick passes through `seatPicks`).
**The controller's name and its test, built (2026-12-15, `wip/split-screen-pad-test`; owner: "start the controller name and rumble test"):** each card's device line names the controller ("Controller 2 · Xbox Wireless Controller"): the browser's own name for it without the numbers and "STANDARD GAMEPAD" (Chromium's "… (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", Firefox's "045e-0b13-…"), the maker by its USB vendor id where the name says nothing ("Wireless Controller" from Sony: "PlayStation controller"), or just "Controller 2" (`seatPad.ts` `padName`). The guest's Controls panel shows it at the top, and **A on Vibration** (or the line's Test) rumbles that controller once, a quarter second of both motors at the player's strength (`rumble.ts` `testRumble`, `TEST_RUMBLE`), saying "Buzz! That is your controller", "Vibration is off" (their line, or "in Options → Accessibility" when everyone's is), or "This controller can't vibrate here" (a browser or controller without rumble); left and right still turn Vibration on and off. Tests: `seatPad.test.ts`, `combatPrefs.test.ts`, `couchScreen.test.ts`; e2e `splitscreen2` (an Xbox controller's name on the card; A on Vibration rumbles it once; picture `splitscreen-couch-test.png`).

This replaces "Play → Match setup → Players" above as the way in: the main menu's **Split screen** opens its own screen, not Match setup on its Players tab.

- **A 2×2 grid of seat cards**, one per seat, each run by its own controller (seat 1's by the keyboard and mouse or its pad). An empty card says "Press A to join"; B on a seated card leaves it.
- **Each card, top to bottom:** the player (seat 1: the account or profile name; seats 2–4: a saved guest picked with LB / RB, or "New guest"), the character (their portrait, LB / RB or the d-pad to change), class and loadout, then **Controls**: which controller (its name, A to test: a short rumble), stick look, stick aim, dead zone, invert, aim assist, vibration. Hold A: ready.
- **Guest names can be edited** (owner, 2026-12-13: "would also like to be able to edit the names for splitscreen guests"): on the card, Y on the name opens an on-screen keyboard driven by that card's controller (the d-pad or stick moves, A types, B deletes, Menu is done; a real keyboard types too), up to 16 characters, through the same name filter as a player's name. Renaming keeps the guest's saved choices; "Forget this guest" on the same panel removes them from seat 1's list.
- **What a guest may pick:** everything seat 1 has unlocked (characters, weapons, attachments), nothing more. Locked items show locked, as they do for seat 1.
- **Saved with seat 1:** each guest's name, character, loadout and controls are kept on seat 1's profile (the account's `prefs`, so they follow the account to another machine; not signed in: in this browser). The next time, picking the guest's name brings all of it back. Only seat 1's career counts (question 5).
- **Then the match:** when everyone seated is ready, seat 1 picks the match on the Play picker as one player does (Again, Team Deathmatch, Deathmatch, Capture the Flag, Pick map and rules…). Match setup keeps a line "2 players on this screen · Change" back to the couch screen; its Players tab goes.
- **3 and 4 players are parked** (owner, 2026-12-13), so for now cards 3 and 4 are drawn, greyed: "3 and 4 players: later".
- Built on what exists: Player 2's own stick settings (`wip/split-screen-seat-look`, kept per seat today under `tiletrigger.stick.seat2`; these move to the guest's record), the profile's unlocks (`isUnlocked`), the character and loadout pickers of the Armory, `padNav.ts` for each card's controller.

### Assignment rules

- **One device, one seat.** A pad, the keyboard and mouse together, or a controller phone.
- **One keyboard and mouse seat at most.** The browser gives the page one mouse pointer, so two mouse players are not possible. Two people sharing one keyboard is not supported: it plays badly in a shooter.
- A seat keeps its device until it leaves. Devices are remembered by seat for the session, so a pad that drops and comes back returns to its seat.
- **A controller goes away** (pad battery, phone asleep): its view dims and says "Controller lost", the character stands still for 10 s, then a bot plays it. The player takes back control the moment the controller returns (question 8).
- Pad layout is today's, per seat: each seat has its own sensitivity, invert, deadzone and aim assist (section 9).
- **Built (2026-12-15, `wip/fix-pad-lineup`; GPT audit I01 P0 and I03, from the lead): a controller is never handed to another seat by itself.** Each seat keeps the controller the couch screen gave it even if it is gone when the match starts (`couchSeats.ts` `lineupPads` returns every seat's choice and lists the missing ones; before, one missing controller dropped the whole lineup and the in-order fallback gave Player 1's controller to the guest). In the match each seat's controller is kept by index and name (`game/padOwners.ts` `PadOwners`, read each frame by `session.ts`): one unplugged, gone and back between two frames (the browser's `gamepaddisconnected`), its index taken by another, or another controller at its index, and only that seat is without one: the match pauses as Menu would, and every view says "Player 2's controller is disconnected: reconnect it and press A, or press A on a free controller" (again every 5 s). A press of A on a controller no seat has gives it to the waiting seat (the one that last had a controller of that name, else the first waiting); a controller another seat has is never taken. Identical controllers share a name, so the game never guesses: the press says whose it is. With no lineup chosen, the controllers still go in order. Held buttons go with the controller (`input.ts` `rebasePad`): what a pad held when it went is let go at once, and a controller read afresh starts from its buttons as they are, so a quick unplug or a replacement fires nothing (before, View held through a 100 ms unplug opened the map). On the couch screen a controller the browser said went, or another at its index, leaves its card even if one is back by the next poll, and the one there starts as a new player, never Ready (`couchScreen.ts` `padsGone`). Tests: `padLineup.test.ts` (every index pair, and the keyboard with each pad), `padOwners.test.ts`, `padInput.test.ts` (the map tap), `couchScreen.test.ts`; e2e `splitscreen` (Player 2's controller unplugged: only their seat waits, both views say so, A on it gives it back). The section's earlier plan (a dimmed view, a bot after 10 s) is not built: the pause stands in for it.

Today the game reads only the first connected pad (`pollPad` in `game/input.ts`, and the same pattern in `inputMode.ts`, `pauseMenu.ts`, `mapVoteHud.ts`, `session.ts`). Each seat needs its own input reader bound to one device.

## 4. Phones on the home network

### Finding the TV

The TV shows a **QR code and the 6-character join code** in the Players tab, in the pause menu, and in a corner of the broadcast screen. The QR code is the game's own address with the code in it. The phone's camera opens the game in its browser; no install, no app, no account needed. Typing the address and the code by hand does the same.

The phone then shows two buttons:

1. **Use my phone as the controller**: the TV draws my view. Works on any phone.
2. **Play on my phone**: my phone draws my view. Offered when the phone is on the tier list that can run a match (today's phone defaults: Low, up to 16 players).

### How the phone and the TV connect

The same way a guest joins a player-hosted match today: the hub passes the join code and the WebRTC handshake, then the two machines talk **directly over the home Wi-Fi**. Nothing of the game goes through AWS.

- The house needs the internet for the handshake only. A fully offline LAN mode is not part of this design: an `https` page cannot open plain connections to home addresses, so it would need a separate local server (docs/HOSTING.md, "LAN games").
- **Controller mode needs the direct link.** If the phone and the TV can only reach each other through the relay (TURN), controller mode is refused with a plain reason and "Play on my phone" is offered instead (question 10). A relayed controller would feel late, and relay traffic costs the owner money.
- No router settings, no opened ports, no DMZ (MULTIPLAYER_DIRECTION, section 11).

### What a controller phone shows

Landscape, full screen, screen kept awake.

- **Left**: the move stick. **Right**: drag to look, with Fire, Aim, Jump, Reload, Use, Melee, Dodge and Throw around the thumb. This is today's touch layout (`game/touchControls.ts`, `game/touchLayout.ts`) with the game view replaced by a dark panel.
- **Top strip**: the seat's colour and number, the player's name, health, ammo, and a small arrow for "you were hit from here". The player glances down and still knows their state; the TV's view can then show a smaller HUD.
- **Tilt aim**: the phone's motion sensors add fine aim on top of the look drag. On by default only while aiming down sights, with a switch on the phone (question 11). iPhones ask permission for motion on the first tap; the game explains why first.
- **Vibration** on taking damage and on a kill, where the phone supports it (Android browsers do; iPhones don't).
- **Between matches** the phone is the seat's private menu: name, character, class, loadout, map vote, team. Nobody has to pass a pad around or wait for the TV's menu.
- No game view, no flashing, no sound unless question 14 says so.

### Input from a controller phone

The phone is an input device, not a network player. It sends its stick, look and button state 60 times a second on a fast channel that never waits for lost packets (each packet repeats the last three states, so a lost one costs nothing). The TV treats it exactly like a pad: the seat's movement is predicted on the TV as for any local player. The TV sends back the few numbers the top strip needs, a few times a second.

Expected delay on home Wi-Fi is 5–15 ms on top of the TV's own. The lobby shows each phone's delay and warns above 40 ms.

### An own-screen phone

It joins as a guest does today, takes a bot's place, and counts toward the match's player limit and the host's guest limit (`BROWSER_HOST_MAX_GUESTS`, 10). It is not a seat and has no view on the TV. The only new part is that the QR code takes it straight into the lobby.

## 5. Playing online from the couch

A couch group is 2 to 4 seats on one machine. Online it can do two things.

**Host.** Seat 1 hosts from Match setup as today (the Instant Browser Host). The match fills with bots; online players join by code or from the list and take bots' places, exactly as now. The hosting machine draws 2–4 views *and* runs the match, so a split-screen host has a lower player limit (section 8).

**Join.** Seat 1 joins a match by code or from the server list; the whole group goes in together. If the match has fewer free places (bots or empty) than the group has seats, the game says so before joining and nobody is left behind without being asked.

Rules:

- **Teams**: the couch group is put on one team by default; seat 1 can split it in setup where the mode allows (question 6). Built (`wip/couch-sides`, 24 December 2026): in Match setup, under Split screen, player 1 picks the side each other player starts on; with random sides, with player 1 or against. The choice is kept counted from player 1's side while the same players sit there, over a change of map too, and a side without room passes its player on (`couchSeats.ts` `couchTeams`).
- **Names**: seat 1 plays under their account or saved name. Seats 2–4 are guests of seat 1 (question 5), shown to others as their chosen name with a small "guest of ‹seat 1›" tag on the scoreboard, so a host can tell who came with whom and a kick or mute of seat 1's machine is understood to cover the whole group.
- **Chat**: one chat for the machine, sent as seat 1. Mute works per machine.
- **Screen watching** (looking at a friend's view) is part of couch play and not policed.
- **The Persistent Host Service** (community servers) accepts couch groups the same way; it only needs the same protocol change.

## 6. The TV as a broadcast screen

With no seat taken, the TV is the **broadcast screen**: it hosts the match and shows it, and everybody plays on their own phone, tablet or laptop. Seat 1's role (map, mode, Start) goes to whoever opened the screen, from the TV's own controller or from the first phone that joins ("You're the organiser").

What it shows:

- **The director camera**, which picks by itself:
  - *Overview*: a high, slow orbit over the map, with name tags. Shown at the start of a round and when nothing is happening.
  - *Follow the leader*: third person behind the player in first place.
  - *Where the fight is*: cuts to the player who has dealt or taken the most damage in the last few seconds.
  - Cuts come at most once every 4 s and never during a fight the camera is already on.
- **Replays**: a 5 s replay of a multi-kill or the kill that ends a round or the match, full screen with a "Replay" label, while the scoreboard strip stays live (question 13). The first version replays characters' recorded positions and the effects, from a third-person camera. The TV keeps the last 8 s of what it has seen for this.
- **A scoreboard strip** down one side, always on.
- **The QR code and join code** in a corner, always on, so someone can walk in and join.
- **Between rounds**: the full scoreboard, awards, the map vote's tally.

The director builds on today's spectator camera (`game/spectatorCam.ts`: kill cam, follow, free camera). Overview, follow-the-leader, the automatic choice and replays are new.

**With three seats** the same director camera can run in the fourth quarter instead of the shared panel's map, on machines that have the frame time for a fourth view.

**Watching a match the TV doesn't host** (a broadcast screen for an online match elsewhere, taking no player's place) is a later step: it needs a spectator kind of connection.

## 7. Networking

Per docs/MULTIPLAYER_DIRECTION.md: AWS coordinates, players' machines compute; clients are untrusted and send intent only; direct WebRTC first, TURN only as a fallback; no player uploads; small recurring cost.

### What changes

Today one connection carries one player: `hello` is answered by `welcome` with a single `slot`, inputs arrive as `{t:'input', inputs}`, and each receiver's snapshot carries one private state `me` (`packages/shared/src/protocol.ts`; `PROTOCOL_VERSION` 5).

**One connection carries a couch group.** A protocol bump to 6:

- `hello` says how many seats (1–4) and each seat's name and look.
- `welcome` answers with one slot per seat, or refuses with the number of free places.
- Inputs name their seat.
- A snapshot carries the world once, plus one private state per seat. The interest area (past 32 players, `net/interest.ts`) is the union of the seats' areas.
- A seat can be added or dropped mid-match with a small message, without reconnecting.

Why not one connection per seat, which would need no protocol change: the host would send the whole world 2–4 times to the same machine. One connection keeps a couch group's bandwidth close to one player's, which matters for home upload speeds when a couch group joins a player-hosted match.

The authoritative match (`MatchHost`) already has many human players; what it lacks is more than one per connection. The same change serves the worker-hosted local match, the browser host and the headless Host Service, because they share the simulation.

### What does not change

- **The hub** does what it does now: join codes, the handshake, the lobby list, TURN credentials. A controller phone's link is one more handshake per phone. No new AWS service, no new recurring cost.
- **TURN**: own-screen phones and online guests fall back to it as today. Controller phones never use it.
- **Trust**: a controller phone sends buttons and sticks to its own TV. A couch group's inputs are checked by the host like any player's. A seat cannot claim another machine's slot.
- **Maps and content**: nothing. No uploads, nothing generated.
- **Privacy**: guest seats have a name and a look, kept on that machine. No account, no data on the hub beyond what a guest sends today.

### Cheating and fairness

Nothing new is trusted. A couch group can see each other's screens; online that is a small advantage for a group that chooses to be on one team, and is accepted: the game is for fun, with no ranked play.

## 8. The performance budget

### Where the cost goes

The match runs once whatever the number of views. Characters animate once. The page's total pixels stay the same: four quarter views are one screen's worth. What multiplies is **everything done per camera**: finding what is in view, the draw calls, the shadows that follow a camera, the post effects.

Draw calls are the cost to watch. A single view today draws about 330–610 calls on the measured maps (docs/MAP_BUDGETS.md); four views drawn the plain way would be four times that.

Today's renderer is built for one view: one camera (`GameView.camera`), shadows and post effects made for that camera (`game/atmosphere.ts`), the gun drawn as a child of the camera, and a session that holds a single view, HUD, input and local player (`GameSession`). Babylon can draw several cameras into parts of one canvas (`scene.activeCameras` with viewports); the game only uses that today for the photo camera.

### Targets

| Views | Target | Floor |
|---|---|---|
| 2 | 60 frames a second on a machine that runs Medium at 60 alone | 45 |
| 3–4 | 60 on a machine that runs High at 60 alone | 30, capped and steady |

Responsiveness comes before looks (docs/GUNPLAY_DIRECTION.md): detail is dropped to hold the frame rate, and 30 is a fallback, not a goal (question 4).

### What each view gives up

The player's chosen tier (Low, Medium, High) stays the ceiling. Split screen applies a **view budget** on top:

| | 1 view | 2 views | 3–4 views |
|---|---|---|---|
| Shadows | the tier's | one shadow map shared by the views: High loses its three cascades, each view gets half of the 2048 map round its player | a quarter of the shadow map each (1024), nearest characters only; off when the governor is cutting |
| SSAO | High | off | off |
| Bloom, anti-aliasing | High | bloom at half strength, FXAA | FXAA only |
| Heat haze, sky reflections | the tier's | reflections stay, haze off | both off |
| Terrain | the tier's | the tier's | Low's step (a terrain finer than 2 m at every other vertex) |
| Props' fade distance | the tier's | 75 % | 50 % |
| Glass (windows) | all | to 150 m | to 100 m |
| Characters casting shadows | 12 | 6 per view | 4 per view |
| First person | body or arms | arms only | arms only |
| Splats, small effects | the governor's | half the caps per view | a quarter per view; the whole screen shares one budget |
| Render scale | the setting | the setting | one step down ("performance") if the floor is missed |

Never cut, in any view: enemies and their animation within 8 m, hits and their feedback, the crosshair, pickups, objective markers, anything a player needs to win a fight. This is the governor's existing rule.

**Built 2026-12-15 (`wip/split-screen-budget`; owner: "start the split screen view budget while waiting"):** the table is `game/viewBudget.ts`, chosen by `laySeats` for the views there are (`GameView.budget`; `?perfoff=viewbudget` draws every view at one view's, to measure it). What it does today:
- **Props', plants' and models' reach.** A placed prop's level-of-detail edges and the plants' range go through main's split reach (`propLod.ts` `setPropLodReach`, `foliage.ts` `setReach`, `?perfoff=splitreach`), now at the budget's `propReach`: 75 % with two views, 50 % with three or four. The environment models' (trees, rocks) are times the same (`EnvironmentVisuals.setReach`). With `?perfoff=viewbudget`, props and plants keep main's 75 %.
- **Shadow casters by seat.** Each view casts its own nearest characters, 6 a view with two and 4 a view with three or four (`seatShadowCuts`). Before, the screen's nearest 12 cast, and a seat in a crowd could take every one, leaving the other seat's fight without shadows. Anyone within 10 m still casts. The frame governor still halves the count, never below 4.
- **Bloom.** Half with two views, off with three or four.
- **High's per-seat shadow maps.** 1024 px with three or four views, against 2048.
- **Effects.** Effects away from every seat share a smaller cap: half with two views, a quarter with three or four. Within 15 m of any seat the full cap stands. The "near" test now asks every seat's camera, where it asked only the first.
- **Terrain** (`wip/split-screen-terrain-far`; owner: "start the terrain far step while waiting"). With three or four views a terrain finer than 2 m is drawn at Low's step, every other vertex (`viewBudget.ts` `terrainStep`, `buildMap`'s `views` from the couch's seats); it collides at full, as on Low. Only Iron Coast has such a terrain (1.25 m): 155,648 triangles at full, 38,912 at the step, so up to 117 k fewer a view and 467 k fewer a four-view frame when the terrain fills each view; draws unchanged. The table said "past 60 m", but that would cost more than it saves: the level, terrain included, is merged into 128 m chunks the views share (`levelMerge.ts`), so each view's own near ring means a second merged level (twice the load-time merge and the level's memory) or terrain out of the merge (more draws, and four views are short of draws, not triangles). So the whole terrain takes the step; near it hardly shows, as Low's note says of a grid made finer from a coarser one. Pictures (Iron Coast, Medium, four seats on the beach, no bots, two loads with the clock frozen): `splitscreen-budget-4views-budget-ironcoast.png` against `…-perfoff-ironcoast.png`; 3.5 % of pixels differ (`…-ironcoast-diff.png`), the far hills' shading and faint lines in the near sand; side by side the two are hard to tell apart.
- **Render scale** (`wip/split-screen-render-step`; owner: "start the render scale step while waiting"). With three or four views, once the frame governor is at its most (everything it cuts is cut) and at least half the frames of two one-second windows in a row run slower than the floor (30 a second, with a tenth's grace), the screen draws at Performance's 75 % render scale for the rest of the match (`floorScale.ts` `FloorWatch`; `graphicsSettings.ts` `setRenderRatioCap`, applied through `main.ts` `applyRenderScale` as a changed setting is). Once, not back and forth: a sharpness that came and went with the load would show more than a softer picture that stays. The player's setting is the ceiling (one already at Performance is left alone), the cap goes when the couch does (the match ends, one view again), and the setting itself is never changed. Never with one or two views, and never while the governor still has cuts to make; tests' pages hold the governor at 0, so they never step unless they ask (`?govern=1`). `?perfoff=splitscale` never steps. Tests: `floorScale.test.ts`; e2e `splitfour` (four players: watched, not stepped with the governor at 0; made to step through the session's own frame (`__cs.floorStepNext`), the canvas draws at 75 %: 960 × 540 for a 1280 × 720 page, each view still its quarter). Pictures (Iron Compound, four seats, no bots, the governor at 0 as on any test page, the clock frozen once the scene's meshes stopped changing): one frame drawn twice, at render scale 1 and then at 75 % (the engine's scaling as `applyRenderScale` sets it with the cap), the same 1,635 meshes and 178 drawn in both: `splitscreen-renderstep-4views-full.png` (1280 × 720) against `…-stepped.png` (960 × 540); side by side with the step scaled up to 1280 × 720, `…-side.png`, and the bottom-right view three times, `…-crop.png`. 1.5 % of pixels differ: edges and fine detail come out softer (the buggy, the gun, the hazard stripes). Not measured on a real machine missing the floor: software rendering here runs four views at 1 to 3 frames a second, past the 250 ms the governor and this step leave out (as a hidden tab's frame), so neither acts on it.
- **Far glass** (`wip/split-screen-far-glass`; owner: "start the far-chunk distance while waiting", then "go with glass only"). Each view draws the windows' glass only to 150 m with two views and 100 m with three or four (`viewBudget.ts` `glassReach`): the glass is built in 32 m chunks a tint each (`glassVisuals.ts`), and before each view draws, `view.ts` `glassForView` shows the chunks with any of their square within reach of that view's camera and hides the rest; back to one view, all show. The walls, floors and roads stay at any distance: on St. Jasper's, four views at Medium, each view drew about 24 level chunks (17 past 100 m), 27 road chunks (17 past) and 18 glass chunks (16 past); the owner chose glass only, as a building with no far walls would show. Measured on St. Jasper's, four views at Medium, each seat on grass aimed at a glass chunk 150 to 170 m off: each view drew 2 to 9 of the map's 22 glass chunks; the rest were left out before the frustum test (before, all 22 went to it). Pictures, one frame with the clock frozen drawn twice, all glass and then the budget's (nothing else changes): `splitscreen-farglass-4views-all-jasper.png` against `…-budget-jasper.png`; 0.17 % of pixels differ (`…-diff-jasper.png`: the far windows in the top-left view, and leaves stirring between the two draws). Close up (`…-crop-jasper.png`, three times) the windows at about 150 m show the dark room behind them where the pale glass was; at full size it is hard to see.
- **Already there before this:** no ambient occlusion in split, FXAA, arms only in first person, heat haze held, High's height fog folded into the scene's.
- **Water at High** (`wip/fix-split-water-depth`, WS01). The water's mirror and its scene depth were both drawn once a frame from Player 1's camera, so every other view read Player 1's depth and reflection: its basins went white, or showed Player 1's view, most of all when Player 1 looked away. With two or more views the water now uses Medium's baked depth and reflects only the sky (`WaterVisuals.setCameras`, the shader's `oneEye`); the mirror and the water's depth pass stop. One view at High is unchanged. High's height fog had no such error: it is folded into the scene's fog in split. Measured in docs/perf/2026-12-20-split-mirror.md.
- **Measured** (before main's split reach landed, so props at full reach in the off run). Maple Court, Medium, four seats, 16 players, software rendering (`PERF_SEATS=4`, which `tools/perf/client-perf.mjs` now takes). The table, against `?perfoff=viewbudget` on the same build:
  - Draw calls: 650 against 838 a frame (−22 %).
  - Triangles: 2.2 M against 3.0 M (−27 %). **Pending T03:** the perf tool's per-view triangle counts add up across views (GPT `PERFORMANCE-CALIBRATION.md`, T03), so these totals may be overstated; to be remeasured once its fix lands. The draw calls above stand.
  - The median frame: 15 % shorter. In software this is a hint only.
- **Pictures** (Iron Compound, High, 8 bots, software rendering; 3D only, no HUD):
  - The same frame drawn twice, two views. The page's clock is frozen, and the frame is drawn with the budget, then with nothing given up: `docs/pictures/splitscreen-budget-2views-budget-close.png` and `…-perfoff-close.png`. 0.14 % of the pixels change: bloom's halo round the pickup rings and the far trees' coarser level of detail (`splitscreen-budget-2views-diff.png`, the difference times 8).
  - The same, four views: `splitscreen-budget-4views-budget-close.png` and `…-perfoff-close.png`. Bloom is off, so the burning barrel's glow is gone. The rest of the difference (2 %, on the hands and the flames) is motion between the two draws: the budget's frame drawn twice differs as much.
  - After main's split reach joined the budget (plants now follow it too), four views again: `splitscreen-budget-4views-{budget,perfoff}-fixed.png`, two page loads with the seats on the same fixed spots and the clock frozen (`?perfoff=viewbudget` now leaves main's 75 %). 1.1 % of the pixels change (`…-fixed-diff.png`): the far trees' edges, and things that differ between two loads (where a held bot stands, a smoke puff's age). Iron Compound has little ground foliage, so the plants' shorter reach barely shows here.
  - St. Jasper's, four views on open grass, no bots, two page loads on the same spots with the clock frozen: `splitscreen-budget-4views-{budget,perfoff}-jasper.png` and `…-jasper-diff.png`. Off is main's 75 % split reach. 12.9 % of pixels differ: with the budget there are fewer grass tufts at mid range, and trees and buildings drop to their coarser level sooner (the near building in the bottom-right view keeps its finer model with the budget off).
  - As played, budget on and `?perfoff=viewbudget`, two and four views: `splitscreen-budget-{2,4}views-{budget,perfoff}-wide.png`. The seats wander, so each pair shows a different spot.

### Using what exists

- **The tiers** (`game/graphicsSettings.ts`) stay as the player set them; the view budget is a multiplier table per view count, not a fourth tier.
- **The frame governor** (`game/frameGovernor.ts`, docs/perf/2026-12-07-big-battles.md) already watches the frame and cuts what can't be seen. It keeps one level for the whole frame. Its distance rules are asked per view and the nearest view wins: a character 5 m from seat 3 is full detail even if seats 1 and 2 are far away. It starts a split match at a quarter (two views) or a half (three or four) instead of 0, and eases down if the machine has room.
- **Animation by distance** (`game/animLod.ts`) uses a character's size in the view where it is biggest. A character animates once however many views see it.
- **The body pool** (`game/bodyPool.ts`) is unchanged: bodies are shared by all views.
- **Shadow caching, the prop batches, the atlases** (`perfSwitches.ts`: `shadowcache`, `propbatch`, `propmerge`, `propatlas`, `levelmerge`) cut the cost per view and matter more here than anywhere; none needs a change.
- **New switches**, each with a `?perfoff=` name so its saving can be measured like the others: `viewcull` (one walk over the scene shared by the views where their areas overlap), `viewshadow` (the shared shadow map), `viewbudget` (the table above).
- **Render scale and the frame cap** stay window-wide.

### Fewer players in a split match

Bots and online players cost every view. Starting limits (question 3; step 0 measured maps without players, so these are still to be set by a measurement with bots):

| Views | Players in the match (people and bots) |
|---|---|
| 1 | 64 (today) |
| 2 | 32 |
| 3–4 | 16 |

A split-screen machine that also hosts online takes at most 6 online guests with 2 views and 4 with 3–4 views, against 10 today.

### Each view's own things

- **The gun in the player's hands** is drawn only in its own view; another seat sees that player's full character instead. A player never sees their own head from inside.
- **Effects aimed at one player** (damage vignette, low-health pulse, scope overlay, flash from a flashbang) apply to that view only.

### Eye adaptation per view

Built 2026-12-13 (`wip/split-screen-eyes`; owner: "start per-seat eye adaptation"). Until then the eye's exposure (docs/LOOK.md, "Eye adaptation") followed only Player 1's camera: Player 2 in a dark room was brightened or dimmed by where Player 1 looked. Now each seat has its own eye (`GameView.seatEyes`; its rays from its own camera, two a frame, one on Low), and its lift goes on the world's exposure only while its view is drawn (`beforeSeatDrawn`, `EyeAdaptation.wear`); between frames the exposure is Player 1's, as one player has it. Only a uniform changes per view (the exposure is written quietly), so no material is made dirty and nothing is drawn twice. Reduce flashing's slower, capped eye holds for every view. Checked in `eyeAdaptation.test.ts` (two eyes on one exposure) and in `splitscreen6` (from the same eye, Player 2's lift held at its most and Player 1's off: the bottom view 68.7 → 83.4 on screen, the top 71.2 unchanged, the exposure between frames Player 1's).

### What step 0 measured (2026-12-11)

**How.** `?views=N` (2 to 4; `game/viewsProbe.ts`) is a measuring switch, not a feature: it draws the match's one camera N times a frame into split views (two: top and bottom with the side-to-side field of view held to a 21:9 screen's; three and four: quarters) and changes nothing else. Measured with `tools/perf/client-perf.mjs` in its still mode (`PERF_STILL=1 PERF_SPLIT=1 PERF_QUERY=views=N`, 1280×720): four fixed camera positions a map (two overviews, two at eye height), no other players, effects left out, each reading taken once the counts stop changing. The rows are the mean of the four positions.

**The maps.** St. Jasper's is `maps/st_johns.json` (named St. Jasper's Military Academy), and no map is called Courtyard, so the three are St. Jasper's, Norman Shores (a big outdoor map) and Maple Court (a small one).

**Draw calls a frame, Medium**

| Views | St. Jasper's | Norman Shores | Maple Court |
|---|---|---|---|
| 1 | 373 | 386 | 235 |
| 2 | 745 (2.00×) | 763 (1.98×) | 425 (1.81×) |
| 3 | 1,085 (2.91×) | 1,101 (2.85×) | 599 (2.55×) |
| 4 | 1,441 (3.86×) | 1,459 (3.78×) | 781 (3.32×) |

**Triangles a frame, Medium (millions)**

| Views | St. Jasper's | Norman Shores | Maple Court |
|---|---|---|---|
| 1 | 1.46 | 1.52 | 0.59 |
| 2 | 2.85 | 2.93 | 1.07 |
| 3 | 4.13 | 4.24 | 1.53 |
| 4 | 5.46 | 5.59 | 2.00 |

**High, St. Jasper's** (three of the four positions: the browser was lost at the fourth with two or more views, each time, in software rendering)

| Views | Draw calls | Triangles (M) |
|---|---|---|
| 1 | 530 | 2.56 |
| 2 | 992 (1.87×) | 4.38 |
| 3 | 1,349 (2.54×) | 5.83 |
| 4 | 1,758 (3.31×) | 7.47 |

**The page's own work a frame (ms on the build machine, Medium)**

| Views | Finding what is in view: St. Jasper's | Norman Shores | Maple Court | Game code (all three) |
|---|---|---|---|---|
| 1 | 1.9 | 2.4 | 1.6 | 2.6–4.0 |
| 2 | 3.6 | 3.6 | 2.5 | the same |
| 3 | 4.3 | 4.2 | 3.1 | the same |
| 4 | 4.8 | 5.7 | 3.8 | the same |

**The shadow pass** drew the same number of calls at every view count (16 a frame on St. Jasper's at Medium, 30 to 48 at High): the shadow map is made once a frame, not once a view.

**What was not measured**

- **Time on a graphics card.** The build machines render in software. There, one view of St. Jasper's at Medium took 12.3 ms to draw and four took 30.6 ms (2.5×) at the same total pixels; that ratio is a hint, not a frame rate. A real number needs `?views=2` and `?views=4` on the owner's machine with the performance overlay (F3).
- **Characters and effects.** The still mode has no other players and no effects, so these are the costs of the map alone. A match adds every character and effect in view to every view.
- **Some of the other runs' timings** were taken two at a time, so only the counts and the St. Jasper's Medium times above are quoted.

### What the numbers say

**Pending T03 (2026-12-15):** the triangle totals in items 1–4, and item 1's claim that triangles grow almost in step with the views, come from the perf tool's per-view counts, which add up across views (GPT `PERFORMANCE-CALIBRATION.md`, T03): they may be overstated and are to be remeasured once the perf session's fix lands. The draw calls stand, as do exact counts from a map's grid (Iron Coast's terrain, the budget block).

1. **A view costs a whole view.** Draw calls and triangles grow almost in step with the views (3.8–3.9× at four on the big maps, 3.3× on the small one, where shared work is a bigger share). Nothing is saved by the views being small; only the pixel count stays the same.
2. **Two views are affordable.** Two Medium views of a big map draw about 750 calls and 2.9 M triangles; one High view already draws 530 and 2.6 M. So two views at Medium cost about what one view at High costs plus 40 %. The two-view column of "What each view gives up" stands as written.
3. **Four views are not affordable as they are on the big maps.** 1,440–1,460 calls and 5.5 M triangles at Medium is 2.7× one High view, before a single character. For scale: one view of St. Jasper's with 51 players ran at 24 frames a second on an M1 Pro at High (docs/perf/2026-12-07-big-battles.md, before the governor). The three-and-four column's cuts (half the prop and far-chunk distance, Low's terrain step, effects at a quarter) are needed in full, and the numbers do not yet show they are enough: what they save is the next thing to measure.
4. **Small maps are a different case.** Maple Court at four views draws 781 calls and 2.0 M triangles, close to two views of a big map. Four players on small and medium maps is within reach with the table as written.
5. **Shadows: nothing to save, something to solve.** The shared shadow map is already what the engine does, so the table's shadow rows cost no more than today. The work is coverage: Medium's map follows one camera, and four players stand in four places.
6. **One walk of the scene would pay.** Finding what is in view goes from about 2 ms to 5–6 ms with four views. The `viewcull` switch (one shared walk) is worth building in step 3.
7. **The match's own code does not grow** with the views (about 3 ms at every count), as designed.

**So, the budgets the measurements support:** the two-view column as written; the three-and-four column as written on small and medium maps; on the big maps (St. Jasper's, Norman Shores and their like) four views need either more cuts than the table has, a 30 frames a second target, or a list of maps offered for three and four players. That choice is the owner's, and is better made with one run on a real graphics card.

## 9. Options per seat, and accessibility

### Per seat

Sensitivity, pad look speed, deadzone, invert Y, aim assist, crosshair, the touch layout on a controller phone, tilt aim, vibration. Seat 1's are today's saved options. A guest seat's are kept on the machine under the guest's name, so the same family member finds theirs next time.

**Built for two players (2026-12-13, `wip/split-screen-seat-look`):** Player 2 has their own stick look speed, stick aim speed, stick dead zone and invert look. They start as Player 1's and are kept under `tiletrigger.stick.seat2` once Player 2 changes them. The pause menu shows the settings of whoever paused ("Stick settings below are Player 2's own"); mouse settings stay Player 1's. Tests: seatStickPrefs.test.ts; the `splitscreen` flow changes Player 2's look speed and invert from their pause menu and checks Player 1's are untouched.

### Per screen

Graphics tier, render scale, frame cap, sound volumes, colour vision, text size, and **Reduce flashing**.

### Reduce flashing

Reduce flashing is a seizure-safety setting, on by default. Everyone on the couch sees every view, so it belongs to the **screen**, not to a seat:

- One switch for the screen, in Options → Accessibility and in every seat's pause menu. **Any seat can turn it on at any time; only seat 1 can turn it off.** (Built for two players, 2026-12-12: the pause menu is one menu for the screen; a press from another seat's controller on the switch while it is on does nothing and a line under it says "Only Player 1 can turn this off". The mouse and keyboard are Player 1's.) A controller phone's menu has the switch too.
- A broadcast screen and a screen with guests on it start with it on, whatever was saved.

Split screen also creates a risk a single view doesn't have: four views each within the limits can add up to a screen that is not. Four guns firing in four quarters can pass three flashes a second across the screen, and together cover more than a quarter of it. So:

- **The limits apply to the whole screen.** Brightness caps, the eased-in rise and the "at most once a second" blink rule are counted across all views. With Reduce flashing on, a bright moment starting in one view while another is already bright is held to the steady glow.
- **Even with Reduce flashing off**, three and four views use the calm versions of full-view effects (a flashbang's white-out, lightning, a big blast's bloom): no view-wide flash is ever drawn in a quarter view next to three others.
- **The flicker check gets a split flow** (`flashingSplit`, in three parts since 2026-12-12: `flashingSplit` to `flashingSplit3`; built for two views 2026-12-11, docs/LOOK.md "The flicker check": blasts, two machine guns, an arc fight, a firefight, low health and the two players hit in turn all measure 0 to 1 transitions a second over the whole screen with the setting on, limit 6; four views come with step 3): the existing bright moments staged in four views at once, checked on the whole picture (WCAG 2.3.1). A new kind of bright moment gets a moment there as well as in `flashing`–`flashing5`.
- **The broadcast screen**: camera cuts at most once every 4 s, replays fade in and out over 0.3 s, no white or red transition frames.
- **Layout changes** (a seat joins or leaves) slide; nothing blinks.
- **A controller phone** shows no flashing at all. Vibration can be turned off on the phone.

### Other access points

- Seat colours are backed by a number and a fixed corner, so colour is never the only cue.
- HUD text in a quarter view keeps a minimum size; on a small screen, four views are refused with a reason rather than drawn unreadable (below 1280×720 the limit is two).
- A controller phone can be held either way round, and its buttons moved, with today's touch layout editor.
- Seat cards, the QR code and the join code are readable from across a room: the code is drawn at least 5 % of the screen's height.

## 10. What this needs from the code

No code is changed by this document. For whoever builds it:

| Area | Today | Needed |
|---|---|---|
| Session | `GameSession` holds one view, HUD, input, slot and local player | a `Seat` holding those, and a session with 1–4 seats |
| Cameras | one `FreeCamera`; `activeCameras` only for photos | a camera per seat with a viewport; layer masks so a gun and a first-person body show only in their own view |
| Shadows, post | `Atmosphere` made for one camera | shared shadow map over the seats; post effects per view from the table |

**What is near any player is near (2026-12-31).** Burning patches and drifting smoke (`patchFire.ts`), prop flames, lasting
effects (`lastingFx.ts`), the lamps of shots and blasts and those of glowing surfaces measure from the nearest seat's eye
(`view.ts` `worldEyes`, `viewSeats.ts` `eyeDistance`). They measured from the first seat's, so past 70 m from player 1 nobody had
a fire that player 2 stood beside. How many are drawn at once hasn't changed: each seat's nearest gets a place in
turn, then its second nearest (`inTurn`), so one player among many fires doesn't leave another without. With fewer places than
seats (Low: 2 burning patches; Medium: 1 fire light) the nearest to anyone go first.
Checks: `worldEyes.test.ts`, and the last one in the e2e flow `spliteyes`.

**Shadows at High, two seats (`wip/split-screen-shadows`, 2026-12-13).** High's three cascades are fitted to one camera, so the second player's view had no shadows nearby (the owner's split-screen test on St. Jasper's). Now each further seat gets its own cascaded shadow map, fitted to its own camera (`Atmosphere.seatCascades`; Babylon picks a light's map by the camera being drawn). It draws the same casters as the first map, already sorted once a frame by the nearest seat, without the first map's static cache. Its own render list is a placeholder of one empty mesh, never drawn: Babylon gives a material its shadow code only from a map whose list isn't empty, so with no list a mesh first drawn in the second view went without shadows in both views (the first picture of the fix showed it). The cost is one more shadow pass, about 3 ms a frame on the owner's M1 Pro; Medium's one box map already covers every seat and is unchanged. Test: `packages/client/test/seatCascades.test.ts`.

**Lamps in a split view (`wip/split-screen-shadows`, 2026-12-13).** Babylon's clustered lamps find a pixel's tile of the lamp mask from where it sits on the whole canvas, but the mask is drawn for one camera's view. In the top view (WebGL counts rows up from the bottom of the canvas) pixels read the wrong rows of tiles: lamps lit the wrong rectangles of walls and floors, dark blocks with lit ones beside them that slid as the player looked up and down (the owner's St. Jasper's dorm pictures, every floor, High). Now, on WebGL 2, the lamps' tile scale comes from the viewport being drawn, and the view's corner in tiles goes in the fourth slot of the lamps' uniform (unused by the GLSL lamp functions); both GLSL lamp functions take it off the tile (`clusteredLights.ts`, `lampsPerView`). And the mask is drawn over its whole texture for each camera (`ignoreCameraViewport`, as Babylon's own depth renderer does): it kept the camera's half-screen viewport, so a view's mask went into half of a texture whose lamp layers are stacked one above another, and lamps read the wrong layers (the hard-edged blocks). A full-screen view sends 0 and lights exactly as before. Checked with both players at the same eye on Halcyon Station (lamps only, eight directions): the two halves light alike; before, the top half was dark or blocky. WebGPU (opt-in) uses that slot and is unchanged: its split view still has the fault. Tests: `packages/client/test/lampsPerView.test.ts` (it fails if a Babylon upgrade changes the line the patch replaces), and the e2e flow `splitlamps`: on Halcyon Station (two layers of the mask), bots held, only the lamps lighting, the first player put at the second's eye, each half of the screen must be as bright as the other in four directions. Before the fix the halves came out 48.7 and 5.6, 75.3 and 15.5 (0-255); with it within about 6. The flicker check can't stand in for it: a moment in its lit tunnel recorded the same numbers before and after the fix (the tunnel's lamps light it end to end, so lamps lighting where another lamp reaches look alike; the owner's dorm has separate rooms).

**The dark band along the bottom of a view (`wip/fix-dark-band`, 2026-12-14).** The owner saw a dark strip along the bottom of the view, deep in hallways, in one player full screen and in split screen. Cause: the fix above sends the view's corner in that fourth slot from the engine's record of the viewport, and fell back to Babylon's own call when the engine held none. Babylon wipes that record (0, 0, 0, 0), and a frame's first draws can bind the lamps before a viewport is set again: every bind of a full-screen frame in the St. Jasper's hallway did. Babylon's call puts the mask's layer count in that slot (8 there), so every tile moved 8 rows down, and the bottom 8 rows (a ninth of the view: 80 px of 720) read past the mask and got no lamp at all. The strip was square to the screen and stayed at the same height whatever the pitch, over the floor, walls and the player's own gun. Now the corner is always ours (`lampViewRect`): the viewport when the engine has one, else the render target being drawn (a view drawn into its own effect texture fills it), else the camera's viewport on the canvas. In the hallway, looking down, the bottom twelfth of the view read 70 (0-255) against 126 above it; with the fix it reads 125. Tests: `lampsPerView.test.ts` (a bind with no viewport sends corner 0 and the target's scale; the top half's camera gives its own corner), and `splitlamps` now also records the corner every lamp bind sends (0 or the mask's rows, never the layer count). Pictures: `docs/pictures/dark-band-*.jpg` (`node tools/perf/band-shots.mjs`).

While looking, a second, rarer fault in Babylon's lamp mask turned up and was fixed in the same branch: the light proxy found a lamp's rectangle of screen tiles from the lines through the camera touching its sphere of reach, and for a lamp behind and beside the camera (the camera just outside its reach) those point behind it and mark the wrong strip of the screen, so the edge of the view lost that lamp (4 of 1,880 random visible lamps). Each lamp's span is now exact: the touching points in front of the camera, and where the sphere crosses the plane just ahead of it (`lampSpan`, `exactLampBounds`; `test/lampBounds.test.ts` checks it against a brute-force span).
| HUD | fixed ids, covers the window | a HUD instance in a box per view; sizes from the box |
| Input | first pad only; one `InputState` | an input reader per seat, bound to a pad, the keyboard and mouse, or a remote phone |
| Match | one human per connection; `MatchHost.me` | several humans per connection |
| Protocol | v5, one slot per `welcome` | v6, seats (section 7) |
| Sound | one listener | own sounds centred, world sounds by nearest seat |
| Menus | Match setup tabs: match, bots, rules, presets | a Players tab; per-seat menus inside views |
| Phones | touch controls over the game view; no motion aim | a controller page (no game view), motion aim, the input link |
| Spectating | kill cam, follow, free camera | overview, follow the leader, the director, an 8 s replay buffer |
| Options | all per browser | per seat and per screen (section 9) |
| Tests | one view | seats driven in `?test=1` without real pads; layout baselines; `flashingSplit` |
| Menu size | the menu bundle budget | the QR drawer is our own small encoder, loaded with the Players tab, not in the menu bundle |

## 11. Build order

Each step is playable and lands by itself. Question 15 asks whether this order is right.

0. **Measure** (S): the same match drawn 2–4 times; the numbers for section 8.
1. **Seats inside the client** (M): the session, HUD and input split per seat, still one seat. Nothing a player notices.
2. **Two players, local** (L): protocol v6, two pads or pad and keyboard, top and bottom, two HUDs, the Players tab, pause.
   - **Built 2026-12-11 (first cut), `wip/split-screen-2`.** How: a screen's other players are players of the match held by the page's own host (`MatchHost.seatJoin`: a bot's place, the first player's team; since 2026-12-23 they sit down as the match starts, `couchOthers`, before any friend who is back after a change of map); their inputs go with a seat number and their acks and private state come back in a `seats` message after each snapshot. **No protocol version bump:** the two new server messages (`seat`, `seats`) are additive, as the repo's other additions are, and only a match on this machine uses them; the bump to v6 waits for step 4, when an online host must tell an old client it can't seat a couch. On the page, `game/seatPlayer.ts` is a seat after the first: its own controller-only input, prediction, view (`GameView.useSeat`) and HUD in its view's box (a copy of the page's HUD). Match setup → Players sets how many (1 or 2); `?seats=2` for tests; e2e flow `splitscreen`.
   - **What the second player has:** move, look, jump, crouch, sprint, fire, aim (sights and scopes), reload, switch weapons, throw, health and ammunition, hit markers, where a hit came from, the kill feed, team score, dying and coming back. Either player's Start opens the pause menu, which stops both.
   - **Added 2026-12-12 (`wip/split-screen-2g`):** the pause menu names who paused and takes any seated player's controller (Menu resumes from the one who paused or Player 1; only Player 1 turns Reduce flashing off), and the class screen (Classes) in each player's own view, picked with the d-pad and A.
   - **Added 2026-12-12 (`wip/split-screen-2h`):** the second player's own low-health warning, minimap, the mode's status and objective markers, the scenario's marker and damage numbers, each in their own view.
   - **Owner's play test, 2026-12-12:** split screen is its own main menu entry (Split screen, under Play), not only Match setup's Players tab; two on a screen online will be an entry in Online (step 4). What is the whole screen's (loading, the scoreboard, the countdown, the banner; after a match the card with the XP, the awards and the vote on the next map) is drawn over the whole screen; a player's wheels open in their own view.
   - **Added 2026-12-12 (`wip/split-screen-2i`; owner: "weapon wheel and the pause menu's Match tab"):** the second player's own weapon wheel (Y held, the right stick points, let go to switch; in their view's HUD, `SeatPlayer.updateWheel`, no key labels) and the pause menu's Match tab for whoever paused: Respawn, Switch team (their own switch waits, "Stay on …" calls it off) and Spectate / Join game act for that player (`Session.pauser()`; the host's `spectate` and `team` words take a `seat`, local matches only: two per screen online is step 4). A spectating second player leaves play (the bots keep the fill) and their view follows a player from behind, LB / RB to the next one (`SpectatorCam`'s follow camera; no kill cam or free camera for them yet).
   - **Added 2026-12-12 (`wip/split-screen-2j`; owner: "pings as screen markers and the squad HUD next"):** the second player's pings and squad panel. Their team's pings are markers in their own view (a marker on the spot with the distance, an arrow at the edge of their view when it is off it; dots on their minimap), and a tap of d-pad up pings from their own aim. Each player keeps their own list (`game/pings.ts`, `PingBoard`: the first player's and each seat's), so a ping from the other team never shows, and two players on one team both see each other's. In Fireteams each player has their own squad panel in their view (`SquadHud` on the seat's HUD: their squadmates, the order, the leader), from their own `fs` in the seat's snapshot. Markers are steady (no blink), so nothing new for Reduce flashing. Checked in the `splitscreen` flow (Sandgate, 8 a side, Fireteams).
   - **Added 2026-12-12 (`wip/split-screen-2k`; owner: "kill cam and free camera next"):** the second player's kill cam and free camera, in their own view (`SeatPlayer.watchCamera`, as the first player's `spectatorCamera`). Dying to someone turns their view to the killer with the "Killed by" banner in their view (LB or RB skips it); then they follow a player they may watch (LB / RB: next player) or, where the rule allows it (always on one machine; `spectateRule`), fly the free camera: Y switches, the sticks fly and look, RT / LT climb and sink, the left stick pressed goes faster. Spectating by choice uses the same camera. The first player's view, sound and controls are untouched meanwhile. Checked in the `splitscreen` flow.
   - **Added 2026-12-12 (`wip/split-screen-2l`; owner: "text chat and the whole map next"):** the second player's chat log and whole map. **Chat:** their own log in their view (`ChatBox` on the seat's HUD; lines appear and fade, no box): text chat from the others in the match and quick messages, a team line only when it is their team's (`chatHears`), nobody muted on this device. They read, they do not type: a controller has no keyboard, and the one keyboard is the first player's (their quick messages come with the chat wheel). The match's host hands this browser a line when anyone at its screen hears it (`matchHost.relayChat`), and the page shows it to those who do. **The whole map:** each player's own, sized to their view (under the score bar in the first player's). The second player opens theirs with a quick tap of View (`PAD_TAP_MS`, 200 ms); held, View is the scoreboard as before, which now waits out a tap's length. That holds for any controller, the first player's too (M on the keyboard as before). Checked in the `splitscreen` flow. The flow is three now (no flow may be over about six minutes): `splitscreen` (one match: the views, the HUDs, the pause menu, the wheels, the Match tab) `splitscreen2` (Classes, Fireteams and pings, Capture the Flag's HUD, the menu's entry, one seat) and `splitscreen3` (chat, the whole map, the kill cam and free camera).
   - **Added 2026-12-12 (`wip/split-screen-2m`; owner: "order, chat and ping wheels next"):** the second player's ping wheel, quick messages and order wheel, each in their own view (`SeatPlayer.updateSayWheels`, as the first player's three wheel updaters; three `WeaponWheel`s on the seat's HUD). **D-pad up:** a tap marks what they aim at, as before; held, it opens the ping wheel (Mark and the callouts; the right stick points, letting go sends), whose last slice opens the quick messages. Those stay up with no button held: the middle of the wheel says "A: send" and "D-pad up: close". **Leading a fireteam** (Fireteams makes each player on the screen the leader of their own squad), d-pad up held is the order wheel instead, as it is for the first player's controller: the squad's current order ringed, Defend the objective dimmed where the mode has none; they are told once ("You lead a fireteam of 4 · hold D-pad up for orders"), their team's orders and the squad's answers are in their feed, and a refusal ("Aim or ping where to go") is their own message. What is picked goes with their next input and the match checks it as it does anyone's; nothing new between the page and the match. Out of play their wheels shut (a watching player's d-pad isn't read), and the pause menu shuts them. Each wheel darkens only its own view, as their weapon wheel does (a steady dim, nothing new for Reduce flashing). The wheels' entries and the squad's callouts are one list for both players now (`game/sayWheels.ts`). **For any controller:** A no longer jumps (or stands you up) when it sends a quick message. Checked in `splitscreen2` (a tap still marks and opens no wheel; the order wheel) and `splitscreen3` (the ping wheel; the quick messages), and in `padInput.test.ts` and `sayWheels.test.ts`. Test notes: the Fireteams match holds its bots (the second player can be shot, and then their d-pad isn't read: the ping check's flake on CI), a controller's tap in these flows goes by the controller's own clock (`InputState.padClock`, 30 ms a frame while the button is down: a frame can outlast a tap), and the page's clock is left alone. The 2l flow stepped the page's clock for its taps of View; the game paces work spread over frames by that clock (pictures uploaded a few milliseconds a frame, effects, disposals), so with it held still a frame ran everything waiting, which is the likely cause of the whole-map check's minutes on CI (a slow start leaves much waiting; locally nothing waits and it took 11 s). The whole-map check also reads one row of pixels a few times instead of a whole canvas every frame, and its steps are timed in its line.
   - **Phones and tablets (owner, 2026-12-11; fix batch 2026-12-12):** split screen is for a TV or a computer with controllers, so a touch-only device (`touchDevice.ts` isTouchDevice: a phone or tablet) shows neither the menu's Split screen nor (until the couch screen replaced it, 2026-12-14) Match setup's Players tab unless a controller is connected (an iPad with a pad can use it; `seatPad.ts` splitScreenOffered). Both appear when a pad connects while the menu or Match setup is open (`gamepadconnected`) and go again when it is gone (`gamepaddisconnected`), and the screen goes back to one player. e2e: the `mobile` flow (a phone without a pad, then one connecting and going).
   - **Added 2026-12-12 (`wip/split-screen-2n`; the owner had not named the next piece, this was the lead's pick):** the second player's Use prompt and hold ring. **The prompt** under their crosshair is their own: get into a vehicle (the seat they would take: "Drive", "Man the gun on", "Ride in"; "is full" when it is), get out, grab or let go of a zipline, take back their planted shield, resupply at an Ammo Box or the Supply Buggy's back, open a parachute, press a button, open or close a door (a team's door only for that team), each from their own place, aim, team and seat, with their controller's button in it (RB; `Hud.useKey`). It is the first player's rule, moved out of `session.ts` into `game/usePrompt.ts` so there is one rule for every player on the screen. **A hold to use** (an Ammo Box, the Supply Buggy) fills its ring round their own crosshair, in place of the prompt; what they picked up, "Resupplied (9 left)" and why a hold stopped ("let go too soon") are their own messages. Nothing new between the page and the match: their seat and their hold were already in their part of each snapshot (`mo`, `hu`). **For the first player:** their key hints go by their own device. With the keyboard and mouse theirs and the controller another player's, that player's button presses turned the first player's hints into controller buttons ("RB" on the keyboard player's prompt) until they next touched a key; `hintKey` now asks `inputMode.ts hintMode()`, which the session tells whose pad is whose (`setFirstPad`). The menus still show what was used last: whoever opened one is reading it. Checked in `splitscreen5` (Iron Compound: beside the Gun Buggy their prompt offers the wheel on RB while the first player's view offers nothing; RB seats them and their prompt is the way out, the first player walking up is offered the gun on F; out again and both are offered the wheel, each with their own button; the gate's button and the gate, Open turning to Close in both views; the Ammo Box's hold, ring and messages in their view only), in `usePrompt.test.ts` (10 cases) and `hintKey.test.ts`. Test notes: a hold is over in a second and a frame of two views drawn in software can be as long, so the flow has the match give the second player's holds 20 s as they begin and ends each one itself; the first player's `classes` and `vehicles` flows fail some of their timed checks on a slow machine with or without this change (their prompt checks pass). **The flows, re-cut** (their times on 2m's check run, 49012471606): `splitscreen2` ran 491 s, so its Fireteams match (squad panels, pings, the order wheel) is `splitscreen4` now; `flashingSplit` ran 924 s (653 s the run before), so it is three flows, `flashingSplit` (blast, muzzle), `flashingSplit2` (arc, fight) and `flashingSplit3` (lowhealth, turns); the whole-map check went from 160-303 s to 79 s with the page's clock left alone, and `splitscreen3` from 419 s to 231 s.
   - **Added 2026-12-12 (`wip/split-screen-2o`; the second half of the lead's pick, as proposed to the owner):** the second player's seat in a turret or vehicle. Until now they got in, drove and got out, but saw from where they sat as if on foot: inside the vehicle's body, weapon up. **Their camera** is the seat's own (`VehicleCamera`, one a player): at the wheel the cockpit view, the vehicle's interior drawn for them alone (each view's interior is on its own layer); R3 switches to the chase camera and back, for them alone and not saved (the saved choice stays the first player's: `VehicleCamera({ remember: false })`), with a note of their own ("Chase camera (R3 for the cockpit)"); gunners and riders look out from where they sit or stand, and B ducks them at once, as in any vehicle. **Their hands**: at the wheel their weapon is away and their weapon panel reads "Driving"; on a mounted gun the gunner's reticle and the gun's name and heat take the place of their own weapon, and RT fires it; passengers keep their own. **Their HUD**: the ride's health panel, health bars over the damaged vehicles near them, no stance line while seated, the weapon wheel shut. **In the chase view their own character is drawn at the wheel**, in their own view too (`setSeatSlots`: a seat's slot of -1 draws its character for every view), its head turning with their look. **Driving is predicted** for them as it is for the first player (`VehiclePrediction`, a vehicle with a rigid body: the Troop Buggy today): the stick answers at once and the match's word corrects it. **A turret they man turns its gun with their own view**, about where they stand, and is left out while they duck behind it (`updateMounts(…, mannedBy)`). That placement is the gunner's own view's alone now: with more than one view it is put on as their view is drawn and taken off after it (`SeatView.ownTurret`, `beforeSeatDrawn`), so the other player on the screen sees the turret on its tripod, aimed as the match has it. (Before, the first player's own placement was the whole screen's: a second player looking on saw the gun off its tripod, and no turret at all while the first ducked.) The seat rules (which gun a seat has, where its eye is, what the camera may pass through, whose health bars show) moved out of `session.ts` into `game/rideSeat.ts`: one rule for every player on the screen. Nothing new between the page and the match: their seat (`mo`) and their vehicle's state for prediction (`vp`) were already in their part of each snapshot. **The chase camera in a wide view** (both players'): a view wider than 21:9 draws things nearer up and down (section 2: it keeps 21:9's side-to-side field of view), which put the vehicle's wheels under the bottom edge of a half-height view; the camera now stands further back by that much (`viewsProbe.ts viewZoom`, 32/21 for two views on a 16:9 screen: 12 m behind the Troop Buggy for 8), so the vehicle keeps the place in the frame it has on a whole screen. **A ride's health panel sits at the side in split views**, over the weapon panel: in the middle of a half-height view it lay on the vehicle itself. Checked in `splitscreen6` (Cedar Lane's Troop Buggy: the cockpit and its interior in their view alone, the first player's view their own; R3's chase camera with their own character at the wheel, the note theirs, the saved choice untouched; the stick drives it, predicted, their camera with it; stopped, it is drawn where the match has it; R3 back, RB out: their eyes, weapon and HUD back, nothing predicted), in `splitscreen7` (Iron Compound: the first player at the Gun Buggy's wheel on their own key, the second on its gun: reticle, name and heat, their camera where the gunner stands, RT fires it, B ducks and stands, RB out; with a teammate on the gun they ride as a passenger, their own weapon in hand and RT firing it, and R3 tells them a rider's view is the seat's; then the Heavy MG Turret in the yard: in their own view its gun turns with their look about where they stand while the first player sees it on its tripod, ducked it is left out of their view alone, and out again it is on its pivot in both), in `rideSeat.test.ts` (13 cases), `vehicleCamera.test.ts` and `viewSeats.test.ts` (`viewZoom`). Test notes: the Mounted MG's heat can't be the sign of a shot (it cools 0.008 a tick and gains 0.022 a shot every 4 ticks, so held fire never builds any: told to the lead as a tuning question, not this step's), so the flow asks the match for their last shot; Cedar Lane's street is blocked some 29 m ahead of the buggy for any driver, so the drive check asks only that it moved, was predicted and settled.
   - **Added 2026-12-12 (`wip/split-screen-2p`; the next of the pieces proposed to the owner):** the second player's own ears ("Sound", section 2: one pair of speakers). Until now everything was heard from the first player: across the map the second player's own gun was a faint, muffled shot off to one side, or nothing at all, and their hits, reloads and steps made no sound of their own. **Their own sounds play centred**, as the first player's always have: their gun (and a seat's gun), the click of an empty magazine and of the fire-mode selector, their steps, landings and zipline, their reloads and weapon changes, all from their own prediction, at once (`SessionAudio.seat`, the first player's own methods with that player's memory: `OwnSounds`); and from the match's events their hit marker (head, armour, shield), the armour-break crack, their kill confirmation (climbing on their own kills in a row), their pickups and resupplies, being hit, their death, their punch's swish, and their low-health heartbeat. The match's word of their shots and steps is no longer played a second time out in the world. A round whizzes by either local player's head, never by the head of whoever fired it. **The world's sounds are heard by the nearest local player** (`audio/ears.ts`; `AudioSystem.setEars`, told every frame after the listener's): the nearest ear's distance decides whether a sound plays at all, how loud and how muffled it is and which voices give way, and the sound is put where the listener hears it as that player does (as far, to the same side of the way they face), and kept there as either player moves or turns (one-shots each frame; loops as they are set). So a firefight round the second player is heard though the first is across the map, on the side it is on for the player who is in it. Loops go by the nearest local player too: fires, gas and flares (`ActiveSounds`), engines (every local rider's own vehicle is round them, the others' from the nearest local player: `EngineSounds`), and a blast's layers and the room a sound rings in are judged from the ear that hears it. A further player's own sounds ring in the room *they* stand in (`PlayOptions.heardAt`). **Still the first player's alone:** Sound captions (they tell what the first player hears; the second player's own gunfire and steps caption from where they stand, as before), the announcer's lines and the good-news / bad-news cues of team modes (by the first player's team), the indoor ambience bed, and the armour-break mark on the crosshair. One player: nothing changes (no further ears, every sound the listener's). Checks: `test/splitEars.test.ts` (the ear maths; the audio system with two ears over a stand-in Web Audio; the second player's own sounds; loops) and the e2e flow `splitscreen8` (a real match of two on Iron Compound: their gun, hits and steps are their own and not played twice, the first player's are as ever, a sound by the second player plays though the first is out of reach, 3 m ahead of the listener as it is of them, and goes to the listener's left and behind as they turn).
   - **Added 2026-12-12 (`wip/split-screen-2q`; the third of the pieces proposed to the owner):** the second player's third person on foot. **R3** (the button that is their vehicle camera at the wheel) puts their camera over their right shoulder, in their view alone (`thirdPersonCamera`, pulled in where a wall is in the way). Their own character is drawn there as everyone sees it, **where their prediction has them** (their camera follows the prediction; drawn from the snapshots the body trailed behind it), its gun turned onto what their crosshair is on; their gun and arms are put away and the sights' dot is off; their inputs carry `BUTTON_THIRD_PERSON`, so the match aims their rounds from their eyes at the crosshair's point, as it does the first player's. Squeezed in against a wall, their body is left out of their own view (the first player still sees it). The choice is theirs alone and stays while they hold the seat; at the wheel R3 is still the vehicle's camera. The rule for a local player's own drawn character is one for every player now: `ownBody.ts` (`ownPose`, `ownAim`, `ownPairDip`, moved out of `session.ts`). Their swing with a melee weapon plays on their character with the match's word (once), as their punches do. **A fix that came with it: where a local player's character is drawn for the others on the screen.** The first player's character was drawn where their prediction had them in every view, while the match judges the other players' rounds against the delayed copy they were sent (lag compensation by `viewTick`): the second player had to aim behind a running first player's body (about 0.6 m at a run at 60 frames a second; 1.3 m measured on a slow machine). Now a local player in first person is drawn for the others as the match's delayed copy (as the second player always was), and at their prediction only while they watch themselves in third person. **Posed once per view (SP01, 2026-12-20, `wip/fix-split-pose-per-view`):** a local player in third person is drawn at their prediction in their own view and, in every other view on the screen, moved back to the match's delayed copy for that view's drawing alone (`GameView.setBodyBack`, applied in `beforeSeatDrawn` and undone in `afterSeatDrawn`), so the screen's other players aim at the body the match judges their rounds against. **Its shadow:** Babylon draws every shadow map once a frame, before any view, from the frame's pose, without working world matrices out again; at High each seat has cascades of its own (and the main map is the first seat's), so each map is drawn with the player posed as its view draws them (`Atmosphere.shadowDraw`, matrices worked out again around the draw) and the shadow stays under the body. Medium's one map is shared by the views: it keeps each player where their own view has them, so in the other views their shadow runs up to half a metre ahead of the body at a run (no second map for it). Drawing only: the match, its hit judgement, lag compensation, tick pairing and the seats' coalescer are untouched. Measured before (docs/perf/2026-12-20-sp01-third-person-pose.md): drawn 0.5–0.8 m ahead at a run, and rounds at the drawn chest or head struck the arms. Checked by the e2e flow `splitpose` (Iron Compound, deathmatch: the second player's rounds at a running third-person first player's chest and head, as their view drew them, hit the chest and the head; in first person both views draw the delayed copy, as before). One player: nothing changes (your character stays at your prediction; full-body first person needs it). Checks: `test/ownBody.test.ts` (the pose from the prediction, a pair's reload dip, the gun's turn onto the crosshair's point) and the e2e flow `splitscreen9` (a real match of two on Iron Compound: in first person both players' characters are the delayed copy as they run; R3 puts the second player's camera 3 m behind, 0.6 m right of and 0.35 m above their eyes with their character in their own view, their gun away and the match aiming at the crosshair's point, the first player's view untouched; running, their character keeps to their prediction; the first player's own third person beside it; a wall behind brings the camera in and leaves their body out of their own view; R3 again gives their eyes back).
   - **Added 2026-12-13 (`wip/split-screen-2r`; the last of the pieces proposed to the owner):** the second player's own rounds, drawn as they fire. Until now their gun kicked, flashed and sounded at once, but the round itself, its streak and its hole waited for the match's word (a moment later, as a stranger's), and left their character's gun instead of the one in their hands. **Now one rule for every player on the screen** (`game/ownShot.ts`, the first player's code moved there): each round leaves the gun in their own hands as drawn (their character's in third person) at its real speed, lands where their prediction says, and is kept for the match's word in their own record (`OwnRounds` a player: one shot, one hole; the session's `shot` and `impact` events settle a further player's rounds with it, and draw no second streak and no second muzzle flash). **Their hits** show on their crosshair with the target's name and health (the first player's rule), and so do hits of a round that was still flying (the `impact` event: before, past about 15 m their hits had no marker). **Felt in their own view and hands:** a heavy single shot shakes their camera; a hit taken kicks their view toward where it came from; a blast or crash near them shakes their camera; and each player's rumble goes to **their own controller** (`rumble.ts rumblePads`: before, the first controller found rumbled whoever fired, and the second player's shots and hits rumbled nothing). **A fix on the way:** their prediction's size was set once, as they sat down, before their character was known; with a character of another size their eye was up to a third of a metre off, and their rounds drifted from where the match put them. It follows the match's word now, as the first player's does. Checked by `splitscreen10`.
   - **Added 2026-12-13 (`wip/split-screen-2s`; owner: "1", their own captions and announcer next):** the second player's own Sound captions and announcer lines. **Captions:** their own, in their view, with the first player's settings (Options → Accessibility: off, on, with direction), heard from where they stand and read from where they face (`SoundCaptions` takes whose captions they are: `CaptionEar`; `AudioSystem.seatHooks` tells every seat's captions each sound, whoever is nearest). A sound reaches a player's captions only within its reach from them. **Their own sounds are never captioned for them** (their gun, steps, reloads), and the first player's own sounds aren't captioned for the first player, as before; each player's gun is captioned for the other ("Friendly gunfire, ahead"). The heartbeat's caption is for whoever's health is low (`own` rules). In a split view the captions sit just under the Use prompt, a size smaller (`bottom: 96px` put them on it in a half-height box; the first player's view too). **Announcer:** each player on the screen has their own announcer (`Announcer` a player) for their own kills, streaks, multi-kills and deaths; the match's lines (countdown, the lead, the result) stay the first player's. **One voice for the screen:** the announcers share one voice (`AnnouncerVoice`), so their lines take turns and never talk over each other. Checked in `splitscreen8` (their steps to their right read "Footsteps, right" in their view and nothing in the first player's; their gun is captioned for the first player only; their two quick kills are their double kill, not the first player's) and the unit tests (`soundCaptions.test.ts`, `announcer.test.ts`).
   - **What the second player has the same as the first now:** every piece in section 2's list. The second player plays a controller only; two keyboards-and-mice is not a thing.
3. **Three and four** (M): quarters, the shared panel, the view budget, the sound rules, `flashingSplit`. Local only, 16 players at most with at most 12 bots ("The limits", above).
   - **Built 2026-12-15 (`wip/split-screen-four`; owner: "start 3 and 4 player split screen while waiting"):** three and four players on one screen.
     - **Joining.** The couch screen's cards 3 and 4 open like card 2 (`couchSeats.ts COUCH_MAX` = 4). Each waits for the card before it. A controller pressing A takes the next open card, with a character nobody else has.
     - **Layout.** Quarters for three and four. Each view gets a thin frame in its seat's colour (cyan, orange, pink, green; `couch.ts SEAT_COLORS`) and its number in its outer top corner. The score bar and timer sit where the views meet. There is one kill feed, three lines long, from the first view's HUD: in the shared panel with three, under the timer with four.
     - **Portraits.** Each view's HUD shows its own player's portrait, from the character they picked or Random characters' next body (`SeatPlayer.showLook`). Before, only the first player's HUD had one.
     - **The shared panel (three).** The fourth quarter shows the whole map, north up (`Minimap.drawArrows`). Each player is an arrow in their seat's colour with their number, and the objectives are labelled squares. Teammates' dots are left out because the three may be on different teams. There is no join code: three or four play here only.
     - **The limits.** With three or four seated, a match holds 16 players at most (`touchDevice.ts deviceMaxPlayers`, `COUCH_FOUR_MAX_PLAYERS`): four of you and 12 bots. Match setup names it "three or four on one screen". Hosting for friends is refused, with the reason given, in Match setup's foot and in the pause menu's Host tab (`session.ts manyHere`). A screen smaller than 1280 × 720 seats two (`couchMaxHere`; the display's size, since a smaller window can go full screen). Its cards 3 and 4 say so. `?seats=N` in tests skips the screen check.
     - **Calm effects.** With three or four views every effect takes its calm version whatever Reduce flashing says (`reduceFlashing.ts setCalmViews`). Options and the pause menu still show the player's own setting (`reduceFlashingSetting`). `flashingSplit4` stages the blast and the machine gun in four views and holds both runs, setting on and off, to the limit.
     - **Not yet, then (2026-12-15).** The view budget and the sound rules. **Since (2026-12-20):** the view budget is built for two to four views (section "What each view gives up"). The world's sounds go by the nearest local player for every seat, three and four included (`audio/ears.ts`, `AudioSystem.setEars` with every further seat); nothing else was added for three or four. Big maps at four views are still slow; Iron Compound plays.
     - **Pictures:** `docs/pictures/splitscreen-three.png`, `splitscreen-four.png`, `splitscreen-couch-four.png`. Each card heading takes its seat's colour too.
     - **Tests:** `couchScreen.test.ts` ("four on a screen"), `couchSeats.test.ts` (the screen's size, the 16), `reduceFlashing.test.ts` (calm views). The e2e is `splitscreen11` (the couch screen with four controllers through to Match setup's "4 players on this screen"; then three and four on Iron Compound: a player, a HUD quarter and a number each, the scores at the centre, the panel's map drawn with three), plus `splitscreen2` (cards 3 and 4 open) and `flashingSplit4`.
4. **The couch online** (M): hosting and joining as a group, the limits, guest tags. Two players per screen at most ("The limits", above); protocol v6 here.
5. **Phones scan to join on their own screen** (S): the QR code and the landing page. Small, and useful by itself.
6. **Controller phones** (L): the controller page, the input link, motion aim, the private menu.
7. **The broadcast screen** (L): the director, replays, the scoreboard strip.

## 12. Questions for the owner

★ marks the recommendation. **Owner, 2026-12-10: "all recs ok": the answer to each of the 16 is its ★ option (a).** The other options are kept for the record.

1. **Two players: how does the screen split?**
   - a. ★ Top and bottom by default; side by side as an option, and automatic on very wide screens.
   - b. Side by side by default.
   - c. Ask each time in the lobby.

2. **Three players: what fills the fourth quarter?**
   - a. ★ Three equal quarters, and a shared panel (map, scores, kill feed, join code).
   - b. One wide view on top and two below (the top player sees more).
   - c. Three equal quarters and the director camera in the fourth, where the machine can.

3. **How many players (people and bots) in a split match?**
   - a. ★ Start at 32 with two views and 16 with three or four, then set the real numbers from the measurements.
   - b. 16 whatever the views: simple to explain.
   - c. No limit; let the governor cope.

4. **When four views are too much for the machine:**
   - a. ★ Hold 60 frames a second and drop detail hard; 30 only as the floor.
   - b. Lock split screen to 30 and keep more detail.
   - c. Let the player choose in Options.

5. **Who are players 2 to 4?**
   - a. ★ Guests: a name, a character and their options kept on this machine. Only player 1's career counts. Signing in from a phone comes later.
   - b. Guests with nothing saved.
   - c. Everyone signs in with their own account from the start (their career counts; needs a phone or typing a password on the TV).

6. **A couch group in an online team match:**
   - a. ★ On one team by default; player 1 can split it up in setup.
   - b. Always on one team.
   - c. Wherever team balance puts each player.

7. **Joining in the middle of a match:**
   - a. ★ Any time: the new player takes a bot's place and the screen re-splits at once.
   - b. Only between rounds.
   - c. Only in the lobby.

8. **A controller goes away (pad battery, phone asleep):**
   - a. ★ The character stands still for 10 s, then a bot plays it; the player takes it back on return.
   - b. The character stands still until the player returns.
   - c. The seat leaves the match after 30 s.

9. **Pause in a local match (nobody online):**
   - a. ★ Any player pauses everyone; the screen says who.
   - b. Only player 1 can pause.
   - c. No pause; a player's menu covers only their own view.

10. **A phone that can't reach the TV directly (different network, or a router that blocks it):**
    - a. ★ No controller mode; offer "Play on my phone" instead. No relay cost, no late controls.
    - b. Allow it through the relay with a warning.

11. **Tilt aim on a controller phone:**
    - a. ★ Fine aim while aiming down sights; a switch on the phone.
    - b. Always on.
    - c. Off until the player turns it on.

12. **What is "the TV" at first?**
    - a. ★ A computer on HDMI, or a console's browser: it hosts and draws the split. A smart TV's own browser comes later, as a broadcast screen that only watches.
    - b. Smart TV browsers from the start (they are weak: broadcast only, and a phone or laptop would have to host).

13. **Replays on the broadcast screen:**
    - a. ★ Full screen, 5 s, for multi-kills and the kill that ends a round or the match.
    - b. In a corner, so the live match is never hidden.
    - c. No replays in the first version.

14. **Sound from a controller phone:**
    - a. ★ The player's own hits, reloads and pickups, quiet, with a mute on the phone.
    - b. None; all sound from the TV.

15. **Build order:**
    - a. ★ As in section 11: pads first, then the couch online, then phones, then the broadcast screen.
    - b. Phones before the couch goes online (the family game first).
    - c. The broadcast screen right after two-player split.

16. **Split screen in the story campaign (co-op):**
    - a. ★ Later, designed with the campaign (docs/STORY_CAMPAIGN.md already lists it as later).
    - b. Part of this work.
