# MV-B · mixed versions, v0.11.0 against main (the core-feel session, 2026-12-21)

Measurement only; nothing changed in the game. GPT's lane B item, after MV01-MV03 (docs/audits/gpt/MIXED-VERSIONS.md, docs/ADMISSION_COMPATIBILITY.md).

**Builds:**
- old: v0.11.0 16500426c (map format 78, protocol 5);
- new: main e29992f50 (map format 79, protocol 5, hello `mf`/`hv`).

Both clients were built for production and served side by side by `vite preview`, against main's hub, in headless Chromium (SwiftShader), one browser per page.

The harness is `proto/mixed-versions-b`, `tools/proto/mixed-versions.mjs` (never merges): `node tools/proto/mixed-versions.mjs <old root> <new root> <scenarios>`. Raw lines: one JSON per scenario.

## A v0.11.0 guest, main host: refused, clearly, at once

| Where | Mode | Result | After |
|---|---|---|---|
| browser host | Deathmatch (phase0_arena) | refused | 6.2 s |
| browser host | CTF (bunker_cross) | refused | 10 s |
| browser host | KOTH (bunker_cross) | refused | 9.7 s |
| browser host | Breakthrough (test_breakthrough) | refused | 6.2 s |
| dedicated server | default | refused | 1.1 s |

- The menu line: "Disconnected: map format v79 needs a newer game: this host runs a newer map format (v79; your game reads up to v78). Reload the page to update, or pick another game."
- It is final: the page stays at the menu, with no retry over the 60 s watched.
- The host's match has only its own player (no seat taken, nobody displaced).
- The host serves every map as v79 (its own MAP_FORMAT_VERSION), so under policy A a v0.11.0 tab can't join any main game, whatever the map uses.
- The wording works but says the same thing twice; no change proposed.

## A main guest, v0.11.0 host: plays

| Mode | In play | Moves, host sees it | Mode label / strip / score bar | KB/s | Page errors |
|---|---|---|---|---|---|
| Deathmatch | 7.2 s | 3.5 m, yes | same on both | 1.5 | none |
| CTF | 10.0 s | 6.6 m, yes | same (2 flags, each side's own view) | 4.4 | none |
| KOTH | 9.7 s | 5.0 m, yes | same ("Tide holding · moves in 12/13 s") | 4.2 | none |
| Breakthrough | 7.5 s | 5.0 m, yes | same (A1 0 %, A2 68 % contested) | 4.8 | none |
| TDM | 14.2 s | 6.4 m, yes | same; with no `tw` from the old host the bar adds up the players | 5.2 | none |

- A main client on a v0.11.0 dedicated server: in play at 32 s. Main on main: also 32 s (this machine's baseline).
- Binary snapshots aren't negotiated across versions (`snap` 10 against an encoder for 9): the old host sends objects, as designed.

## Handoff: a v0.11.0 host leaves

The host had a main guest (Nu) and a v0.11.0 guest (Ol); scores of 7 and 6 were set before leaving.

| Mode | Heir | Takes over | The heir serves | The other follows | Scores kept | Round state |
|---|---|---|---|---|---|---|
| Deathmatch | main | 4 s | v78 | 0.8 s | yes | — |
| CTF (real clock) | main | 9 s | v78 | 2.5 s | yes | flags and clock carry on |
| Breakthrough | main | 6 s | v78 | 1.8 s | yes | **restarts from sector A** |
| Breakthrough | v0.11.0 (main follower) | 7 s | v78 | 1.3 s | yes | **restarts from sector A** |
| Breakthrough, all main (control) | main | 6 s | v79 | 1.3 s | yes | carries on (The guns, 385 s left) |

- The main heir keeps the map as the old host sent it (v78), so the v0.11.0 guest is let back in.
- Breakthrough in a mixed game: before the handoff the host was at sector B ("The guns", 401-413 s left). After it, both pages read "The beach", 214-220 s, reinforcements 45-46.
  - The v0.11.0 checkpoint has no `bt` (handoff.ts: "the round starts again, as from an older host"), and a v0.11.0 heir ignores it.
  - All-v0.11.0 games behave that way already, so this is no regression, and it ends when the old tabs reload.
- The old host doesn't read `hv`; it named the main guest each time anyway (by ping).

## Not bugs (checked)

- **CTF "Overtime! The next capture wins" right after a handoff:** the harness's endless clock (phaseEndTick Infinity under a set time limit makes the checkpoint's timeLeft 0). It happens all-main and all-old too, and is gone with the real clock. A real no-time-limit game resumes with no clock (match.ts:9232). Players can't reach it.

## Not covered

- An old hub: only main's hub was used, as players meet it.
- LAN discovery.
- Main host to v0.11.0 heir: an old guest can't be in a main game.
- Vehicles and the Gravity Inverter's `float`/`fl` across versions: no mode changed for them.
