TILE TRIGGER: TODAY OR B1
A private test on your own Mac. It runs without the internet and nothing in
it can be reached from another computer.


WHAT YOU NEED

  Node, version 18 or newer. To see whether you have it, open Terminal, type

      node --version

  and press Return. A number of v18 or higher: you have it. "command not
  found": get it from https://nodejs.org (the LTS version).

  A browser with a mouse, and a controller for Player 2. With one controller,
  Player 1 has the keyboard and mouse. With two, each player has one, and
  Player 1 the keyboard and mouse as well.

  The Mac plugged in: on battery a browser may slow itself to 30 frames a
  second.


START

  1. Double-click the zip. You get the folder tile-trigger-b1-evening.
  2. In Terminal, type cd and a space, drag the folder onto the window and
     press Return.
  3. Type this and press Return:

         node start.mjs

     If the Mac asks whether Terminal may open files there, allow it.
  4. Open http://127.0.0.1:5200 in your browser. Choose who shoots, the frame
     rate and the graphics, then press Today or B1.
  5. When the match comes up, press a button on Player 2's controller. A
     browser hides a controller from a page until you do, each time.

  If it says a port is already in use, start it on others:

      node start.mjs --port 5300


SWITCH

  Press Esc to free the mouse, then "Back to the start page" at the top. Your
  choices are still set: press the other button.

  Mouse speed, controller speed and aim assist, if you change them in the
  game's own settings, are kept for each build apart. Set them the same in
  both.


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

  For each build, frame rate and shooter the start page adds up:

  - Shots and hits.
  - On the body, counted: shots that were on the target's body as the
    shooter's screen showed it, and how many of them the match counted.
  - Hits after cover: hits on a target that had already reached cover.
  - Same shots: every shot judged twice, as Today would and as B1 would,
    whichever build was running.
  - The frames a second really drawn. If that is far from your choice of 30 or
    60, choose lower graphics.

  With few shots, two builds differ by chance alone.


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

  This kit holds one map and the files its match asks for. If the game asked
  for one that isn't here, the Terminal window says so and the file
  missing.log appears in this folder. Send that and results.json.
