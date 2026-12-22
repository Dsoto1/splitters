TILE TRIGGER: TODAY OR B1
A private test on your own computer. It runs without the internet, and no
other computer can reach it.

There are two things to compare, each in eight runs: A, accuracy, about 20
minutes, and B, hits after cover, about 30. If the evening is short, A alone
is already worth it.


WHAT YOU NEED

  Node, version 18 or newer. To see whether you have it, open Terminal, type

      node --version

  and press Return. A number of v18 or higher: you have it. "command not
  found": get it from https://nodejs.org (the LTS version).

  A mouse, and one browser for the whole evening, Chrome or Safari. Don't mix
  two browsers in one evening's numbers.

  The Mac plugged in: on battery a browser may slow itself to 30 frames a
  second.


START

  1. Double-click the zip. You get the folder tile-trigger-b1-evening.
  2. In Terminal, type cd and a space, drag the folder onto the window and
     press Return.
  3. Type this and press Return:

         node start.mjs

     If the Mac asks whether Terminal may open files there, allow it.
  4. Open http://127.0.0.1:5200 in your browser. Choose A or B, who shoots,
     the frame rate and the graphics, then press Today or B1.

  If it says a port is already in use, start it on others and open the address
  it shows then:

      node start.mjs --port 5300


WHAT TO PLAY

  One person is enough. The mouse always shoots, whichever player's half of
  the screen you play: Player 1 has the upper half, Player 2 the lower one.
  The other player runs to cover and back by itself. Aim assist is off for
  both.

  A, ACCURACY. Shoot at the body as you see it, not ahead of it, all along the
  run. One run is {SHOTS} shots. Play Today and B1 with each of these: 30 and 60
  frames a second, Player 1 and Player 2. That is eight runs.

  B, HITS AFTER COVER. The same eight runs, but shoot only as the runner
  reaches the white truck, right up to the moment it disappears. Write down
  for yourself whether any of those hits felt unfair. B takes longer than A,
  because each pass leaves time for only one or two shots. Expect only a few
  hits after cover in a run: about 6 of 60 shots in our own trial. That is too
  few to compare Today with B1 by that number. Look at "Same shots", and at
  how it felt.

  The start page keeps A and B apart, each in its own table.


A RUN

  It opens in its own tab. Click in it once; from then on the mouse aims and
  fires. An empty pistol reloads by itself.

  The card on the right says what to do and counts your shots, which it calls
  rounds. After {SHOTS} the run is over: the card says "Saved." and the numbers are
  on the start page.

  Backspace ends a run early and saves what you have. If the card says "Not
  saved", see that start.mjs is still running and press Backspace again.

  A run you leave in the middle is not counted. If you close its tab, the
  browser asks first.

  If the picture hitches for a tenth of a second or more while you shoot, the
  run is spoilt: B1 then counts more hits after cover than a finished version
  would. Leave it before it ends, so that it isn't counted, and start it
  again. If it has ended already, take it out with "Take out the last run" on
  the start page, which names the run and asks first, and repeat it.


SWITCH

  Press "Back to the start page" on the card. (In the middle of a run, press
  Esc first to free the mouse.) Closing the tab works too: the start page is
  still open in the tab you began with. Either way your choices are still set:
  press the other button.

  Mouse speed, if you change it in the game's own settings, is kept for each
  build apart. Set it the same in both.


STOP

  Press Ctrl+C (Control, not Command) in that Terminal window. All three
  addresses close. Your results stay in results.json for the next start.


REMOVE

  Delete the folder and the zip. Your browser keeps a few game settings for
  these addresses; clearing its website data for 127.0.0.1 removes those too.


WHAT IS MEASURED

  When you shoot, the match looks back at where the target was when you saw
  it. Today it takes the picture about to be drawn, one frame after the one
  you aimed at. B1 takes the last picture you saw. That is the only difference
  between the builds: one file, session.ts, 18 lines added and 2 removed. How
  far the match may look back is the same in both: at most 18 ticks, 0.3
  seconds.

  The start page adds up, for A and for B, for each build, frame rate and
  shooter:

  - A, counted: of the shots with the crosshair on the target's body in the
    last picture before the click, how many the match counted.
  - B, hits: of the shots fired when the target was already fully behind
    cover, how many still hit.
  - Same shots: the shots just named, each judged twice, as Today would and as
    B1 would, whichever build was running.
  - All shots fired.
  - The frames a second really drawn. If that is far below your choice of 30
    or 60, choose lower graphics, and the same for both builds.

  With few shots, two builds differ by chance alone. In both builds the drill
  switches aim assist off for both players, keeps them healthy and the
  shooter's ammunition full, puts the shooter back in place each time the
  other player leaves cover, and lets neither score nor time end the match.

  results.json in this folder keeps every run, shot by shot.


THE TWO BUILDS

  Today   {TODAY}
  B1      {B1}

  start.mjs reads the revision inside each build and starts nothing if one is
  wrong or the two are swapped.


BUILD BOTH YOURSELF

  You need Git, Node 22, pnpm 10 and your own copy of the repository, with
  nothing unsaved in it. Each build takes a few minutes and 1.3 GB. In the
  repository's folder:

      git fetch origin main proto/lagcomp-b1

      git checkout --detach {TODAY}
      pnpm install
      pnpm build
      mv packages/client/dist ../dist-today

      git checkout --detach {B1}
      pnpm install
      pnpm build
      mv packages/client/dist ../dist-b1

      git checkout main

  Then in this folder, with your own paths to the two (you can drag the
  folders onto the window):

      node start.mjs --today /path/to/dist-today --b1 /path/to/dist-b1


IF SOMETHING LOOKS WRONG

  This kit was tried on Linux with the picture drawn in software: not on a
  Mac, not in Safari and not with a real graphics card. Runs were played at
  Low and Medium; High loads, but was too slow to play that way.

  It holds one map and the files its match asks for. If the game asked for one
  that isn't here, the Terminal window says so and the file missing.log
  appears in this folder. Send that and results.json.
