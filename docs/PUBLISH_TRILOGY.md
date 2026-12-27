# Publishing the first trilogy, click by click

**The maps come into the game built in: for that nobody publishes anything.** They were made from your exports with
MapMaker's own tools (docs/HOSTING.md, "Building a map of yours in without publishing it") and reach players with the
site's build, once you have said yes to them. This page is the live way, for later: a newer version of one of them goes
out at once, without waiting for a build. Your publish counts up from the map the game has, so it is the newer one.

| | The file | Its place in the list | In the game | Before you publish the file yourself |
| --- | --- | --- | --- | --- |
| 1 | `COI01-V-Review.json` | Cradle of Idols (jungle_steps) | built in as revision 11 | Name "Cradle of Idols", Category "Historic" |
| 2 | `Vinefall.json` | Vinefall Sanctum (vinefall_sanctum) | built in as revision 5 | Name "Vinefall Sanctum" |
| 3 | the ready Step Temple file you were sent | Step Temple (step_temple) | built in as revision 7 | Name "Step Temple". Only from the older `StepTemple.json`: the three changes below first |

The maps in the game differ from your files in the props of the old packs (your rule of 22 December: nothing new from
them): 18 vessels on Vinefall and 2 on Cradle are in-house ones, in the same places and nowhere larger, and Cradle's 3
coin piles, for which there is no in-house piece, are gone. On Cradle one bot is exchanged, as you approved.

For the owner, with the site open. Only the owner can do this. One map at a time. Each takes the place of the official map
of today; Story, wins, unlocks and favourites stay with the place. The screen writes most buttons in capitals. The
pictures show a made-up map, "My New Map".

For a change to a map that is built in already, take that map instead of a file: **File → Open…**, click it in the list
("Official map"), change it, then **File → Publish…** and **Publish the new version**. It asks for no place: it is the
official map itself.

## First: may your account publish?

1. Main menu, top right: your name (**Profile**). Sign in there if you aren't.
2. Press **Back**, then **MapMaker**, then **File**. Is **Publish…** the last line, in orange? Then go on below.
3. No **Publish…**? **Stop here and tell us.** Nothing is wrong with your maps, and they can wait. Your account isn't on
   the server's list yet, and nothing on this page puts it there.

> **What is missing then, for information; not a step to take now.** An account gets onto the list by a whole deployment,
> which also brings the site and the server to the newest build of `main`. Nobody runs it without both: **a fresh backup**,
> made just before, and **your go for that same day**. It needs the ID that **Profile → Copy my account ID** copies
> (copying changes nothing; the ID never goes on GitHub). It is needed only once. Described in docs/HOSTING.md,
> "Publishing maps", "Once".

## The clicks, for each map

1. Main menu: **MapMaker**. If the quick tour shows, press **Skip tour**.
2. **File → Import file…** and choose the file. The map opens; a line says "Imported …".

   ![The File menu, Publish… last](publish-trilogy/file-menu.jpg)
3. (Step Temple from the older file only: its three changes first, see below.) Open the **Map card** on the right: click the
   map's name beside the logo, with the gear. (Still open from the map before? Leave it: another click closes it.)
   - Under **About**: **Name** is what players will read. For Cradle type `Cradle of Idols` and press Enter.
   - Under **About**, **Category**: for Cradle press **Historic**. The other two need nothing here.
4. **File → Save**, so that this browser keeps the map as you publish it. The first time it asks the name: press **Save**.
5. **File → Publish…**. The dialog asks one thing, **Publish it**:
   - **As a new map**: not this one. It would put a second map beside the old one, outside Story.
   - **In the place of an official map**: this one. Choose the place from the table above in the list beside it.
6. Wait for the check (some seconds). It lists up to three things:
   - **Would break**: must not be there. If it is, press **Close** and mend what it says. Don't tick **Publish it
     anyway**.
   - **Look at**: worth knowing, stops nothing. Expected: a few old props and set pieces of the map's own; on Vinefall one
     prop a little above the ground; on Step Temple that Story plays 14 v 14 on a map made for 12, and a soldier in the
     plain body.
   - **Changes**: what will be different (name, description, players, modes, format 79). All of it is meant.

   ![The dialog after its check](publish-trilogy/check.jpg)
7. Press **Publish in the place of …**. It is done when the line says "Published … in the place of …" and the list under
   **Published versions** has your map with "(published now)".

   ![Published](publish-trilogy/published.jpg)

If it says "No answer from the hub", look at that list, then press again: nothing goes out twice.

## Step Temple: the ready file, or three changes in the older one

The map in the game has these three changes, and so has the ready file: your own `StepTemple.json` with them made. **Go on
from one of those two and skip this part.**
The check in step 6 tells the two apart: with the older file it says **Would break**, because Capture the Flag and Fort
Wars would go and the map is still Experimental.

Starting from the older file, make them in MapMaker as soon as the map is imported:

1. **A flag stand for each side.** Press **Gameplay**, then **Flag Base**, and click anywhere on the ground. Press
   **Flag Base** and click once more for the second. Then press Esc.
   In the **Outliner** on the right type `flag` into "Search the map…" and click each of the two. Under **Properties** type,
   with Enter after each number:

   | | Team | X | Height | Z |
   | --- | --- | --- | --- | --- |
   | Flag Base 1 | Embers | 0 | 0 | -31.5 |
   | Flag Base 2 | Tide | 0 | 0 | 31.5 |
2. **The two small shrines turned round.** Type `shrine` into the same search. There are two lines, "Summit Shrine", at
   (32, -24) and (-32, 24). Click one, press **Rotate (R)** under **Properties** twice (180°), then the same with the other. Empty
   the search again.
3. **Tier.** Open the Map card (click the map's name), there open **Saves and publishing**, and press **Core** beside
   **Tier**.

Leave the card open and go on with the Name in step 3 above.

## See that it worked

1. Load the game's page again. (Another browser may show the old map for half a minute.)
2. **Story → The Jade Empire**: the map has the name you gave it, its mission starts it, and what you had won is still won.
3. The picture on its card is still the old one. That is right for now.

## Go back

**File → Publish…** with the same map open (the place is remembered in this browser), then **Go back to the built-in
version** and OK. Every version you published stays in the list, each with **Restore**. No win is lost either way.

This works until the new version is built into the game (below). After that, ask us: the old map is kept, and we put it back.

## What comes by itself afterwards

- At once: the map, its name, description, players and modes, for everyone who loads the page; also Story and new matches.
- Every morning (05:41 UTC): a job takes the published maps to the branch `check/published-maps` and tests them. We land it.
- With the site's next build after that: the map is the built-in one, with its tier and category in the lists.
- We take the new picture for its card. "Set thumbnail" does nothing for an official place.

More on how it works: docs/HOSTING.md, "Publishing maps".
