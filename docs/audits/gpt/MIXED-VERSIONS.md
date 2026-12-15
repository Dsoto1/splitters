# Mixed releases · Who can join after an update?

[Master list](MASTER.md) · [Findings](FINDINGS.md) · 15 December 2026 UTC · [Tested main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1)

**Two tabs both labelled 0.10.0 can disagree about whether a match is playable.** A guest running 14 December code could see, join and receive a seat from a 15 December host before learning it could not read the map. The other direction passed. The same browser could also lose its working connection in the process.

## MV01 · P1 · The lobby and host admit a guest that cannot load the map

Four documents per ordered pair. Read across from host to guest. Each cell gave the same result on the three-room control, `phase0_arena`, `maple_court` and `st_johns`. The three shipped documents came from the host revision. All six revisions are ancestors of tested main or main itself.

| Host revision | Protocol | Map format | Guest A | B | C | D | E | F |
|---|---|---|---|---|---|---|---|---|
| A · [v0.8.0](https://github.com/Dsoto1/splitters/tree/d952e69b8ff9ec4b1d59d477303ae2053de7c977) | 4 | 27 | Pass | Refuse | Refuse | Refuse | Refuse | Refuse |
| B · [v0.9.0](https://github.com/Dsoto1/splitters/tree/4d8f205611eaf18908af8526d95126a0aef23141) | 5 | 29 | Refuse | Pass | Pass | Pass | Pass | Pass |
| C · [v0.10.0 tag](https://github.com/Dsoto1/splitters/tree/5a7ce33360a3cc05168a39a341b1b5fdae80a5ec) | 5 | 45 | Refuse | Exit | Pass | Pass | Pass | Pass |
| D · [7e3b9901, 14 Dec](https://github.com/Dsoto1/splitters/tree/7e3b99018b8ad4ea1f92870a77dcfd5230f81ca9) | 5 | 73 | Refuse | Exit | Exit | Pass | Pass | Pass |
| E · [ff373bb4, 15 Dec](https://github.com/Dsoto1/splitters/tree/ff373bb4f15ae7b24efa9d4be0b23bce332defd5) | 5 | 76 | Refuse | Exit | Exit | Exit | Pass | Pass |
| F · [3a2b25e9, 15 Dec](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) | 5 | 76 | Refuse | Exit | Exit | Exit | Pass | Pass |

- **Pass, 68/144.** Guest validated the welcome map and reached local slot assignment. This is the end of the admission fixture. It does not certify later gameplay.
- **Refuse, 40/144.** Lobby hid the match. A direct attempt returned a protocol rejection before seat assignment. Both directions worked.
- **Exit, 36/144.** All 104 same-protocol cases were listed and received a welcome. In 36 the guest then exited. F → D gave `invalid map: map format v76 is newer than this game supports (v73)`. The result matches a reader limit on valid data. Counts describe the test matrix, not the likelihood of a player encountering this.

[Listing and search](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/hub.ts#L69-L75) use the [gameplay protocol](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/hub.ts#L109-L113), which the [hub compares](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/lobby.ts#L147-L155). Neither [guest hello](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/peerLink.ts#L353-L360) nor its [parser](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/clientMessages.ts#L44-L48) negotiates map reader support. The [host](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L886-L945) admits the guest first. The [older reader](https://github.com/Dsoto1/splitters/blob/7e3b99018b8ad4ea1f92870a77dcfd5230f81ca9/packages/shared/src/map/migrate.ts#L397-L405) correctly refuses a future format [on welcome](https://github.com/Dsoto1/splitters/blob/7e3b99018b8ad4ea1f92870a77dcfd5230f81ca9/packages/client/src/game/session.ts#L2965-L2981). Current main retains the [same ordering](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3013-L3029).

**Acceptance.** Compare the format actually sent with guest capabilities before assigning a seat. Cover public listings and direct codes. Agree a policy with the leads for older guests without capability fields. Offer a clear update or compatible-host message. Keep compatible newer readers working. The tag or menu version alone is insufficient. Coordinate with the map-format leads before the next format change. MR05 concerns storage writes and needs a separate test.

## MV02 · P1 · An incompatible replacement can displace a working guest

Start F with one admitted F guest, send `ready` and verify the host recorded it. Try D from a second tab with the same [stored browser key](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/playerKey.ts#L11-L18). The [host removed the first link and requested immediate close](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L911-L922). D then failed validation. Simulating the [failed link closing](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L987-L996) left zero connected guests. A compatible attempt could recover slot 1 with the fixture’s hold and reclaim implementation.

Controls on F kept the original connection for D with a different key and for A with the same key. E with the same key replaced F successfully. A newer F guest could also replace a D guest on D. This is a transient disconnect risk. No lasting loss of account progress or observed duration is claimed.

**Acceptance.** Reuse N07/N08 coverage. Keep the old connection until the replacement passes compatibility and admission checks. Confirm only one active owner after success. Exercise a changed build on tab reload and a rollback with an open tab.

## MV03 · P1 · Reconnection treats a format failure as temporary

Feed D’s [reload and map-follow paths](https://github.com/Dsoto1/splitters/blob/7e3b99018b8ad4ea1f92870a77dcfd5230f81ca9/packages/client/src/main.ts#L1049-L1112) the actual F welcome failure repeatedly. Use one in-memory host per sequence, fresh link IDs, zero network delay, a visible document and a virtual clock. Counts include the first attempt. The [policy](https://github.com/Dsoto1/splitters/blob/7e3b99018b8ad4ea1f92870a77dcfd5230f81ca9/packages/client/src/game/rejoinPolicy.ts#L24-L30) distinguishes explicit rejection from a generic exit. The format error takes the generic exit on [main as well](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3023-L3027).

| Entry path | Attempts | Virtual elapsed | Final message |
|---|---|---|---|
| First join | 1 | 0 | Map format v76 exceeds v73 |
| Reload and rejoin | 15 | 64 s | “your place there has gone” |
| Following host to next map | 27 | 121.2 s | “the host changed map (couldn't get back in)” |
| Reload, protocol 4 host | 1 | 0 | Protocol 5 unsupported |

**Acceptance.** Treat a confirmed unsupported format as terminal for that build and retain the specific reason. Keep retries for temporary transport failures. A real deployment could allow a client refresh or host change to resolve the mismatch sooner.

## Snapshot and release controls

Independent of map admission, **260/260** scripted snapshots round-tripped across the 26 matching-protocol pairs. Each ten-message trace used [JSON deltas](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/interest.ts#L68-L115), a common player field appearing and clearing, repeated scoreboard and pickup state, movement, departure and a fresh base on slot return. The host’s [compression](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/peerZip.ts#L17-L44) and guest decompression preserved each JSON string. The decoded messages matched the scripted state and acknowledgements. No newer optional content is certified.

Browser guests receive [per-connection JSON](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L420-L424), optionally compressed. The dedicated server also [checks protocol](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L615-L623), [sends the map](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L698-L710) and [uses JSON deltas](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L802-L809) for the [WebSocket reader](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/netTransport.ts#L54-L72). Dedicated networking was source review only. [Binary version 9](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/snapshotBinary.ts#L17-L21) is local to [worker and page](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L1325-L1354). Changing it alone would leave this admission problem in place.

**Reproduction boundary.** Node 24.22.3. Load each revision’s shared modules, test helper, browser MatchHost and extracted guest hello and session message handler. Use each host’s `loadMap` on the documents, current LobbyStore with synthetic suite entries, actual open and message handlers, JSON serialization and guest map validation. Substitute deterministic seat allocation, held-slot storage, scenario and roster callbacks. Stop at local slot assignment or session exit. Stub UI, links and timers for the separate controller checks. No production traffic, accounts, live deployments, actual game launch or WIP code. The directional matrix models upgrade and rollback. It does not establish a live connection breaking solely because assets changed on the website.
