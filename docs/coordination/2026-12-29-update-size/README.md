# UPDATE-SIZE: the box's updater and packages over 1 GiB

**Claim (29 Dec 2026, lane A, helper 4):** `infra/tiletrigger-update.sh`, `infra/test/update-dry-run.sh`,
`tools/ci/client-release.sh` and its test, docs/HOSTING.md "Updates". Owner's highest priority: public updates are
blocked. Nothing here touches production; every step on the box waits for the owner's own approval for that day.

## Two branches

| Branch | What | Hub hold |
|---|---|---|
| `wip/release-room-20261229` (A) | The site without 94 MB of files nothing asks for; an oversized package refused in `package` and again in `publish` | none: no `infra/`, no `packages/server` |
| `wip/update-size-20261229` (B, on top of A) | The updater (below), its rehearsal, the owner's refresh command | yes, in docs/ci/holds.json |

## Which route: land A first

A's package is 987,236,721 bytes, which the updater on the box today takes unchanged. The page now serving (`1df666afe`)
came from a 1,073,720,291-byte archive, so the box has already installed a larger one. When B lands later, installing
any commit that has it brings the new updater by itself. The one-time refresh is then only needed if a package over
1 GiB must be installed before that.

## What B changes in the updater (revision 2)

- **1.5 GiB (1,610,612,736 bytes)** for the archive, 1 MiB for each small file.
- **cosign gets the archive's SHA-256, not the file.** The owner asked for cosign's own limit to go to 1.5 GiB. That
  number alone would let cosign start, but on more memory than the box has; by digest the same check needs almost none,
  and no limit has to be raised. The digest is worked out on the box from the downloaded file. cosign
  v3.0.2 reads a file it is given whole into memory. Measured here on fd0ea6319's real archive and real attestation:

  | | Peak memory | Result |
  |---|---|---|
  | the file, 1.0 GiB | 2.0 GB | verified |
  | a file of 1.5 GiB (zeros) | 3.4 GB | refused, wrong digest |
  | by digest | 70 MB | verified |
  | by digest, one digit off | 72 MB | refused |
  | by digest, another commit | 71 MB | refused |

  The box has 2 GB. The check is the same (cosign compares the same digest with the signed statement), and its own
  file limit no longer applies, so there is one limit to keep, not two.
- **Disk space** is checked before the download (archive + 1.5 times it for the site + 512 MiB) and again before
  unpacking, from the verified archive's own list. build.json's size is only a hint: curl's limit holds whatever it says.
  Kept builds are never deleted for room.
- **A failed transfer stops there** with its reason (too large, disk full, stalled, HTTP status, broken, network) and
  "the site keeps running". Partial files go, also when the run is stopped or was killed.
- **An older commit no longer brings an older updater back** (`UPDATER_REV`).
- **Time:** the old 900 s needed 1.8 MB/s for 1.5 GiB. Now 45 minutes (0.6 MB/s), with stalls (under 50 kB/s for a
  minute, four tries) ending it sooner. The box's real download speed was not measured.

Unchanged: SHA-256 sums, Sigstore provenance (repository, workflow, ref, commit), the commit match, links and paths
refused, health check, automatic rollback, the lock, the atomic switch.

### Bugs found on the way, in the old updater, fixed here

1. The check for links in the archive piped into `grep -q` under `pipefail`. With a long list it could miss a link:
   116 of 200 tries with 40,000 entries, 0 of 200 with today's 6,425. The signature check comes first, so only a
   signed archive could have used it.
2. Errors inside the download step didn't stop it (it runs under `||`, which switches `set -e` off). That is where the
   misleading SHA-256 message came from; an unpacking that failed half-way would have gone on too.
3. An updater stopped during a download left its curl running, and that kept the update lock.

## Evidence

`infra/test/update-dry-run.sh` (throwaway origin, local web server, temporary folders, the real hub), 29 Dec 2026:

| Run | Result |
|---|---|
| New updater (final bytes, `d00ce53d`), fd0ea6319's **real published archive** (1,073,957,396 bytes) and its real signature, pinned cosign | 51 of 51 |
| New updater (before the last fix, which only touched `--status`), a generated 1.15 GB archive (its signature check off) | 49 of 49 |
| The updater on the box today (`TT_TEST_UPDATER`) | fails 17 (every new refusal, the links check with a long list, and what follows from those); stopped by hand while still waiting in the stalled transfer, which it gives 15 minutes a try |

In the first run: the owner's failure reproduced (curl 63, then the SHA-256 message); the refresh block as printed in
docs/HOSTING.md refused with nothing filled in, on a wrong digest, a missing file, a broken script and while an update
ran, then put the new updater in place with the site and the hub's process unchanged; undo; refresh again; the same
archive installed with its signature verified; the next normal update; rollback; an older target.

### Where the rehearsal differs from the box, and what follows

| | In the rehearsal | On the box | So |
|---|---|---|---|
| Sigstore's trust root | sigstore-go v1.1.3's published copy, given as a file | cosign fetches it from Sigstore and keeps it under `state/sigstore`, as today | fetching it isn't rehearsed; nothing in B changes it, and a failure there refuses the update |
| Service control | a stand-in for `systemctl` that runs the real hub | systemd | restarts are counted and the hub answers; systemd's own behaviour isn't shown. B doesn't change those lines |
| Downloads | a local web server over HTTP | GitHub over HTTPS, with redirects | limits, messages and clean-up are shown; the box's speed isn't. If it were under 0.6 MB/s, 1.5 GiB would run out of time, and the site would stay as it is. The refresh block alone was also run against the real HTTPS address (at `d00ce53d`, only its local paths substituted) |
| Memory | 16 GB | 2 GB | cosign's peak was measured (70 MB); the whole update was not run in 2 GB |

## Left to do

- A: its check, then landing (the lead). Then the owner's backup and go for that day, and `sudo tiletrigger-update`.
- B: its check on the latest main, after A. Lands only when the hold comes off with the owner's go.
- The refresh (docs/HOSTING.md) is needed **only if a package over 1 GiB must go on first**: a normal signed update under
  today's limit to a commit with B brings the new updater by itself. The owner asked for the command, so it is there.
- After B lands: the lead fills `SHA` and `WANT` into the refresh block (docs/HOSTING.md) from the commit on main.
- `BOX_LIMIT` goes to 1.5 GiB in a commit of its own, only when the live box's `--status` shows updater revision 2.
- A later option for more room (lane B's measurement): libdeflate level 12 instead of `gzip -9` packs about 1.3 % smaller
  (14 MB) and still reads as plain gzip. Not in A or B.
