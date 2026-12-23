# An evening with both builds: today's game against B1

**Replaced, 22 December 2026: the owner has a ready kit** (both builds, a start page, `node start.mjs`; QUEUE, "LAGCOMP-ROUND"). One
person with a mouse is enough there, and no download or build is needed. What follows is the older way, by hand; its B1 commit
44b005598 has the same game files as the kit's b29237fb8.

One Mac, one screen, two players. Nothing leaves the machine: both builds answer at 127.0.0.1 only, and nothing here is
hosted, shared or merged. You need Git, Node 22 or newer, pnpm 10, Chrome, and a controller for player 2.

| | Version | Address |
|---|---|---|
| **Today's game** | 3dcd041de, the version B1 was built on | http://127.0.0.1:4601 |
| **B1** | 44b005598, the unchanged `proto/lagcomp-b1` | http://127.0.0.1:4602 |

They differ in one file of the game, `packages/client/src/game/session.ts`.

## 1. Get both (once)

About 6 GB of disk. On our Linux machine the download took 2 minutes and each build 6.

```bash
git clone --depth 1 --no-checkout --branch proto/lagcomp-b1 https://github.com/Dsoto1/splitters.git ~/b1-evening/b1
```

```bash
git -C ~/b1-evening/b1 fetch --depth 1 origin 3dcd041de75873126aa267b4d29577fa6709f719 44b005598be722934ee6886d20be06d5c55e11cc
```

```bash
git -C ~/b1-evening/b1 checkout --detach 44b005598be722934ee6886d20be06d5c55e11cc
```

```bash
git -C ~/b1-evening/b1 worktree add --detach ~/b1-evening/today 3dcd041de75873126aa267b4d29577fa6709f719
```

Build today's game:

```bash
cd ~/b1-evening/today && pnpm install --frozen-lockfile && pnpm build
```

Build B1:

```bash
cd ~/b1-evening/b1 && pnpm install --frozen-lockfile && pnpm build
```

Check they're the right way round. The first must print 0, the second 1 or more:

```bash
cat ~/b1-evening/today/packages/client/dist/assets/*.js | grep -c lagb1
```

```bash
cat ~/b1-evening/b1/packages/client/dist/assets/*.js | grep -c lagb1
```

## 2. Start both

Each in a Terminal window of its own, left open.

```bash
cd ~/b1-evening/today && pnpm --filter @tiletrigger/client exec vite preview --host 127.0.0.1 --port 4601 --strictPort
```

```bash
cd ~/b1-evening/b1 && pnpm --filter @tiletrigger/client exec vite preview --host 127.0.0.1 --port 4602 --strictPort
```

**To switch**, open the other address; close the first tab, so only one game runs. **To stop**, press Ctrl+C in both
windows.

Settings are kept for each address, so set these the same in both, under Options → Display:

- **Frame cap**: 30 fps or 60 fps, as the table asks.
- **Performance overlay**: on. It shows top left what you really get. If it can't hold 60, lower Graphics in both.

Leave everything else as it is, player 2's aim assist too.

## 3. What to play

Iron Compound, only the two of you, no bots. Connect the controller and press a button on it first. Reload the page to
start the match again.

- Today's: http://127.0.0.1:4601/?offline=iron_compound&gamemode=core.deathmatch&seats=2&bots=2&look=core.dale
- B1: http://127.0.0.1:4602/?offline=iron_compound&gamemode=core.deathmatch&seats=2&bots=2&look=core.dale

Find the map's one flatbed truck, white cab, in the corner by the camouflage tent.

![The spot: player 1, above, starts the run to the truck's far side; player 2, below, shoots from in front of the cab](try-it-spot.jpg)

- **The target** starts to the left of the truck (as the shooter sees it), runs straight behind the cab without
  stopping, and stays there.
- **The shooter** stands a few steps in front of the cab, aims **at the body, not ahead of it**, and fires with the
  pistol: single shots while the target runs, the last one just as they disappear.
- Ten runs, then the next row of the table. If someone goes down, walk back and go on.

**What to watch.** The shooter: when my crosshair was on them, did the hit marker come? The target: did I lose health
after I was already behind the cab on my own half of the screen?

If you can, let somebody else pick the address and keep it to themselves until the row is filled in.

## 4. Write down

| | Runs | Shots on the body | of those, counted | Target hit after they were behind the cab |
|---|---|---|---|---|
| Today, 60 fps, player 1 shoots | 10 | | | |
| B1, 60 fps, player 1 shoots | 10 | | | |
| Today, 60 fps, player 2 shoots | 10 | | | |
| B1, 60 fps, player 2 shoots | 10 | | | |
| Today, 30 fps, player 1 shoots | 10 | | | |
| B1, 30 fps, player 1 shoots | 10 | | | |
| Today, 30 fps, player 2 shoots | 10 | | | |
| B1, 30 fps, player 2 shoots | 10 | | | |

Which felt fairer to shoot with? Which felt fairer to run from?

**What our numbers say.** For the shooter: of 100 shots at the body as their screen showed it, 90 count with B1 instead
of 81 at 30 fps, and 91 instead of 88 at 60. For the target: of 100 shots at them while the shooter still saw them but
they were already behind cover, 83 count instead of 58 at 30 fps, and 85 instead of 70 at 60; the latest came 183 ms after full cover
with B1 (today 150) at 30 fps, and 167 ms with both at 60.

If the shooter's picture hitches for a tenth of a second or more, B1 gives them more hits behind cover than it would have in
a finished version. Don't count such a run.

So 60 fps should feel nearly the same in both, and 30 fps is where to look. Ten runs can tell you how it feels; they are too few to
prove a number either way. Player 1 and player 2 don't use the same aiming device, so compare the builds, not the players.

## 5. Clean up

```bash
rm -rf ~/b1-evening
```

Walked through from an empty folder on 2026-12-22, on Linux only, not on a Mac: every command but the last as written, both
builds up, a match started in each, neither reachable from outside the machine. The runs themselves were not played.
