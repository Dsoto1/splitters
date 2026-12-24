TILE TRIGGER: THE PHONE TEST
Your phone draws St. Jasper's in several versions of the map and measures by
itself how long each picture takes. It needs a few minutes of yours; the rest
runs alone. Nothing leaves your home network, and there is no account.


WHAT YOU NEED

  A computer with Node 18 or newer, and your phone, both in the same Wi-Fi.
  To see whether you have Node, open Terminal, type

      node --version

  and press Return. "command not found": get it from https://nodejs.org (LTS).


START

  1. Double-click the zip. You get the folder tile-trigger-phone.
  2. In Terminal, type node and a space, drag the file start.mjs from that
     folder onto the window and press Return.
     If the Mac asks whether node may accept incoming connections: Allow.
  3. It prints an address, for example http://192.168.1.23:5200. Open it on
     the phone. If the phone says the page is not secure: it is your own
     computer in your own Wi-Fi, go on. If it asks whether the browser may
     find devices in your network: Allow.
  4. Unplug the phone, switch Low Power Mode off, tap Start and put it down.

  You see dim pictures of the school pass by, sideways if you hold the phone
  upright. The page says how long it still takes, and when it is done. Then a
  small table stands on the phone and in Terminal.


THEN

  Send us the file results.json from the folder tile-trigger-phone. Everything
  is in it. Ctrl+C in Terminal ends the test.


IF SOMETHING IS IN THE WAY

  The page doesn't open. Are both in the same Wi-Fi, and not in the guest
  network? VPN off on both. If Terminal names a second address, try that one.

  The screen goes dark. Wake the phone: it goes on where it was. To keep that
  from happening: Settings, Display & Brightness, Auto-Lock, Never, and back
  again afterwards.

  The page loads again by itself. The phone ran out of memory. It goes on
  alone after a few seconds. The file notes it: that is a result, too. If the
  phone says instead that a problem occurred again and again, load the page
  yourself: after the third time that version is left out.

  It says Stopped. See that start.mjs still runs, then load the page again.

  You want to repeat it. Load the page again and tap Start. Let the phone cool
  down first. results.json keeps every run.


WHAT IS MEASURED

  The versions:
{ROWS}

  34 places on the map, the same in every version, at the graphics level the
  game picks for your phone. At each place the phone draws the same picture
  for half a second, again and again, and after each one asks for a pixel of
  it back, so it can't say "done" before the picture really is. That time is
  not held to 60 pictures a second, so you see how much room is left. It
  counts script and graphics chip one after the other; in play the two
  overlap, so a place a little over 16.7 ms can still run at 60. Then how many
  draw calls and triangles the picture has, and how long each version takes to
  load over your Wi-Fi.

  Every version comes twice, the second time in the opposite order, so that a
  phone that warms up slows them all alike.

  It is the picture alone: no other players, no fire and smoke. A match costs
  more. A tablet starts on a higher level than a phone, so there Low is
  measured as well, and it takes twice as long.

  results.json holds the numbers, small pictures of what the phone drew, and
  which phone and browser it was (as every web page sees it). Nothing else.


WHILE IT RUNS

  Any device in your home network can open the page. A Mac is kept from going
  to sleep until you press Ctrl+C.


REMOVE

  Delete the folder and the zip.


THE BUILD

  {COMMIT}
