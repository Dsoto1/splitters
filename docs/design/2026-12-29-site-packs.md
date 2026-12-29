# SITE-IN-PACKS: an update downloads only what changed

Lane A, helper 4, 29 Dec 2026. The owner approved the design and an isolated test ("Design the packs", 01:08 UTC). The
prototype is built and rehearsed on this branch, under a hub hold. Nothing here has changed the owner's server or
published anything. The owner has approved both, this after the updater (recorded by the lead and GPT, 02:32 UTC); its
landing still needs its own backup and same-day go ("The order to live", below).

## In short

- Today every update downloads the whole site: about 1 GB. Of the last 19 updates of `main-latest`, 13 changed no model,
  picture or sound at all.
- Cut into packs of about 8 MB, those 19 would have downloaded **12 MB in the usual case, 16 MB on average, 42 MB at
  most**. From one version to the next (0.12.0 → 0.13.0): 190 MB.
- One small signed list per commit (the manifest) proves every pack and every file. All today's guarantees stay.
- Three kept versions take 1.5 GB of disk instead of 4.3 GB.
- No new hosting cost.
- **For the owner nothing changes:** the same `sudo tiletrigger-update`, with one new line saying how much it downloads
  (`530 of 6425 files changed: downloading 3 of 156 packs, 18.10MiB`). Rollback and `--status` are as now. One command
  is new and optional: `sudo tiletrigger-update --verify` reads the kept builds again and names any damaged file.

## Rehearsed

`infra/test/update-packs-run.sh` (about two minutes, no network): **47 of 47**; `update-dry-run.sh` with this updater: **50 of 50**. The numbers below are from the two newest
builds published on 28 and 29 Dec (`1df666afe`, `fd0ea6319`), without the unworn arms, packed by the real packer and
installed by the real updater over local HTTP on one core:

| | Single archive | Packs, clean install | Packs, the real update between them |
|---|---|---|---|
| Downloaded | 1,074 MB as published | 989 MB | **19.0 MB** |
| Packs / requests | 4 requests | 156 / 158 | **3 / 5** |
| Whole run, no network delay | not measured | 13.6 s | **4.3 s** |
| Largest process | not measured (cosign 70 MiB) | 24 MiB | 25 MiB |
| Disk after it | | 1,351 MB | 1,385 MB for both versions |

The result was the published site, file for file. Rollback took 0.1 s and `--verify` of both versions 2.4 s.

The lead's points for step 2:

1. **Another gzip on GitHub's runner** renames every pack: the box still downloaded one pack, the code, since files
   decide and not pack names. It costs one full upload. `publish` sends 20 at a time and sends no packs that would take
   a release past 900 files. Checked with a stand-in for `gh`, on a small site.
2. **Same base name in several subfolders**, and **a folder's number raised**: a test each.
3. **A sudden stop at every step.** The updater and everything it started were killed (SIGKILL) at each of its 126
   outside commands in an update and each of 37 when it replaces the running build, and at 40 moments in between. Every
   time a whole version was being served, the next run finished, rollback worked and nothing was left over. This is a
   killed process, not a power cut: against that the build is synced to disk before it is moved into place, which
   wasn't tested. A version pruned while its files are shared leaves the others whole.
4. **A damaged shared file** is found at the next update, reported as the running build's own damage, and fetched afresh.
   `--rollback` reads the kept version first (a second or two here for the real site) and refuses a damaged one, saying which
   file and what to type; `--force` goes back all the same. The automatic rollback after a failed health check doesn't
   wait for that.
5. **What the owner sees**: above.
6. **One file:** the packs' code (about 130 lines of Python) sits inside the updater, in one block. In a file of its own it
   would need its own installing, checking and undoing in `self_update`, `host-setup.sh` and the refresh command.

The signature: a manifest without its attestation, and one with another build's real attestation, are refused before
any pack is asked for. A real attestation *of a manifest* can't exist before CI makes one. What was shown instead: a
second file under one real published attestation verifies by its digest, which is how the manifest will be signed.

## Why now

The single archive has three ceilings: 1 GiB (the updater on the box), 1.5 GiB (updater revision 2, waiting for its go)
and 2 GiB (GitHub, per file). It grew from 1,016 MB (0.12.0, 22 Dec) to 1,072 MB (0.13.0, 28 Dec), about 9 MB a day; in
November and early December it was faster (318 MB on 17 Nov, 1,013 MB on 15 Dec, about 25 MB a day). After
`wip/release-room-20261229` it is 987 MB. Two points make no forecast, but at those two rates:

| Ceiling | Room from 987 MB | At 9 MB a day | At 25 MB a day |
|---|---|---|---|
| 1 GiB | 87 MB | 9 days | 3 days |
| 1.5 GiB | 623 MB | 2 months | 25 days |
| 2 GiB | 1,160 MB | 4 months | 6 weeks |

Packs remove the per-file ceiling. They don't stop the site growing: a first visit and the disk still feel that.

## The design

### Packs

- **By folder, then by name.** Each media folder is a group (`characters`, `models/guns`, `kit`, `props`, `art`, …). A
  group is cut into a fixed number of packs, and a file's pack comes from the hash of its base name, so a character's
  or gun's files stay together and **adding a file touches one pack**. (Filling packs in order would shift every later
  file into another pack.) Small folders share one pack.
- **The built code is its own pack** (`assets/`, `index.html`): it changes on nearly every commit, and is 12 MB packed.
- **The number of packs per group is a table in the repository**, aimed at 8 MB each. Changing a group's number downloads
  that group again once, so it is raised only when its packs pass 24 MB.
- **The same content gives the same pack**: names sorted, owner root, fixed modes, `gzip -9 -n`, and file times set to a
  constant. (Today's archive uses the commit's time, which would rename every pack on every commit. The hub's ETags are
  content hashes and it sends no Last-Modified, so the browser's cache doesn't see the times.) A pack's name is its
  SHA-256: `tiletrigger-pack-<sha256>.tar.gz`. A published pack is never overwritten.

### The manifest

`tiletrigger-client-<sha>.manifest.json.gz`, one per commit: the commit, the version, each pack (SHA-256, size) and each
file (path, SHA-256, size, its pack). Measured for today's site: 718 KB, 336 KB packed. The build-provenance attestation
is made over the manifest only.

### On the box (updater revision 3)

1. Fetch the manifest and its attestation; verify the signature, repository, workflow, ref and commit **before
   downloading anything else** (cosign by digest, as revision 2 does). From here every size and hash is trusted.
2. Check the manifest: plain relative paths only, no path twice, every file in one listed pack.
3. A file is *at hand* if a kept version has it with the same hash. A pack is needed if any of its files isn't at hand.
   So there is **no pack cache to look after**: the kept versions are the store.
4. Check the disk for exactly what is needed: the missing packs, what they unpack to, and 512 MiB.
5. Download the missing packs into `state/packs-<sha>/`. Each is checked against its SHA-256 as it arrives; one that
   fails is deleted. **An interrupted update goes on from the packs already verified.** The folder goes after success,
   and when another commit is asked for.
6. Build the new version in a staging folder: unpack the packs (each must hold exactly its listed files, no links),
   check every file's hash, and hard-link the files at hand, **hashing each one again before it is linked**. The result
   must be the manifest's file list, nothing more or less.
7. From here as today: move into `releases/<sha>`, hub code, atomic switch, health check, automatic rollback, prune.

**Rollback uses no network and no packs**: a kept version is a complete folder. A hard link keeps the content as long as
any version has it, so removing an old version never takes a file from another.

**The one new risk is sharing.** Damage to a shared file reaches every version that has it. Today three separate copies
exist. Against it: the files are root's, set read-only, and never written after they are made; each is hashed again at
every update, and a damaged one is downloaded again into a new file rather than repaired in place; `--status --verify`
checks a version on demand. If a kept version turns out damaged, the updater says so.

### On GitHub

- **Packs are cut in the release job**, for `main` and version tags only, from the very archive whose sums were just
  checked, before the attestation is made over archive and manifest together. Check branches make and publish the
  archive alone, so check runs take as long as now and CI's stored package stays at 1 GB; `--branch` installs the
  archive.
- **The archive's way goes first and is whole by itself**: archive, sums, attestation, then the pointer (`build.json`).
  Only then the packs the release doesn't have yet, and the manifest last. If packing or uploading packs fails, hangs
  (it gets 5 minutes) or would hold too many files, the build is out as it is today, without a manifest, and the run
  shows the warning "Site packs not published". Boxes then download the archive. Running the release job again sends the
  packs. A box that updates in the minutes between pointer and manifest takes the archive too.
- **Old packs go** when no manifest in the release names them. A commit's manifest stays while it is among the kept
  commits (20 on `main-latest`, 8 on `check-builds`) **or younger than 48 hours**, longer than its single archive. An
  update under way therefore keeps its packs. If one is gone all the same, the update stops with a message and the site
  stays as it is. If any manifest can't be read, nothing is dropped.
- **Version releases (vX.Y.Z) carry all their packs**, since they must stay installable for good.
- **Limits:** GitHub's documentation gives 1,000 files a release and under 2 GiB a file, with no limit on a release's
  total size or its bandwidth. `main-latest` has 88 files today. With 8 MB packs it would hold about 156 for the current site,
  the older ones still named (17 packs changed over the 26 hours measured, some more than once) and 60 small files: under 300. At
  900 `publish` sends no more packs.
- **Time in the release job.** On main it took 6.5 to 8 minutes in five of the last six runs and 10.6 in the slowest. Unpacking
  and packing today's real archive takes 46 s on two cores here. With the slowest run and all 5 minutes for uploads that is 16.4 minutes
  of today's 20: 3.6 left. A version's release publishes a second time in the same job, up to 26.5 minutes at the
  slowest, so this branch raises the job's limit to 30.

### Changeover

1. Both are published: the single archive as today, and packs. Every updater keeps working.
2. The box takes updater revision 3 inside a normal update. It uses the packs, and the single archive if a commit has no
   manifest (older commits, rollback targets).
3. The single archive stops being made only after the owner's box shows revision 3, has done at least two updates by
   packs, and the owner says so.
4. **If the single archive outgrows its limit first**, its package step goes red on the check branch, as now. Nobody
   drops it silently: the choices are to ship less, take updater revision 2 (1.5 GiB), or finish the changeover.

After step 3 an old updater finds no archive for new commits. It says no build is published and leaves the site alone.
The refresh command (docs/HOSTING.md) is the way out.

## Measured

From git's file hashes for the 20 builds on `main-latest` (27 Dec 22:01 to 29 Dec 00:01), and the published archives
themselves for the versions. The 94 MB of unworn arms are left out on both sides. A pack's packed size is worked out
from its folder's measured ratio; the built code is counted at its full 12 MB every time.

**Bytes downloaded per update** (MB / packs):

| | Whole | 8 MB packs | 16 MB | 32 MB | 64 MB | Changed files alone |
|---|---|---|---|---|---|---|
| Usual landing (median of 19) | 987 | **12 / 1** | 12 / 1 | 12 / 1 | 12 / 1 | 12 |
| Average of 19 | 987 | **16** | 21 | 23 | 36 | |
| A character round (`e7aac62e4`) | 987 | **34 / 12** | 50 / 7 | 54 / 5 | 86 / 3 | 19 |
| The largest (`1df666afe`) | 987 | **42 / 13** | 58 / 8 | 62 / 6 | 87 / 3 | 28 |
| All 20 builds in one go | 987 | **60 / 17** | 89 / 10 | 98 / 8 | 185 / 5 | 33 |
| 0.11.0 → 0.12.0 | 987 | **50 / 7** | 70 / 6 | 110 / 6 | 216 / 5 | 9 |
| 0.12.0 → 0.13.0 | 987 | **190 / 38** | 217 / 22 | 339 / 17 | 424 / 10 | 70 |
| Clean install | 987 | 988 / 156 | 988 / 77 | 988 / 42 | 988 / 20 | |

I recommend 8 MB. It downloads least in every row, and its only price is more requests on a clean install.

**Requests**, besides the pointer: today 4. With packs 2 and one per pack: 3 for a usual landing, 158 for a clean install.

**Time and memory**, one core of this container, real files in 77 packs, no network:

| | Time | Peak memory |
|---|---|---|
| Unpack every pack (clean install) | 10.1 s | 17 MiB |
| Next version: 1 or 3 new packs, 6,400 files hashed again and linked | 1.8 s | 19 MiB |
| Pack the whole site in CI (3 at once) | 21 s | not measured |

cosign adds its 70 MB. The box's CPU and disk are slower and weren't measured. The download is what the owner would
notice: at an assumed 10 MB/s, 99 s today and about 1 s for a usual landing.

**Disk for three versions:**

| | Three whole | Shared |
|---|---|---|
| The last three builds | 4,291 MB | 1,542 MB |
| 0.11.0, 0.12.0 and 0.13.0 | 4,101 MB | 1,497 MB |

(Before the unworn arms went.) A clean install still needs the packs and the site at once, about 2.4 GB; packs can be
unpacked and dropped one by one if that ever matters.

## Hosting cost

None new. The release files are on GitHub, which doesn't limit a release's size or bandwidth in its documentation. The
box downloads less than now and its disk holds less.

## When something goes wrong

The running version is never touched before step 7. The rehearsal must show each of these.

| Case | What happens |
|---|---|
| A pack missing on GitHub | stops, naming the pack; verified packs stay for the next try |
| A pack cut short, or with a wrong hash | deleted, tried once more, then stops |
| A pack holding a file that isn't listed, a link, or a listed file missing | refused |
| Manifest unsigned, for another commit, or changed | refused before any pack is downloaded |
| A file of a kept version damaged | not linked; its pack is downloaded |
| Disk too full | stops before the download, with needed and free |
| Stopped half way (closed window, reboot) | the next run removes the staging folder and goes on from the verified packs |
| Two updates at once | the second is refused by the lock, as now |
| Health check fails | link and code go back, as now |
| Rollback with the network down and `state/packs-*` deleted | works: the folder is complete |
| A commit without a manifest | the single archive, as now |

## Other ways, and why not

- **Single files instead of packs:** 6,425 files; over GitHub's 1,000 a release, and thousands of requests.
- **A patch between two versions:** smallest download, but one for every pair of versions, and a full archive besides.
- **A store of files by hash on the box:** the same sharing, plus a second place that must be cleaned without breaking a
  version. The kept folders already are that store.
- **S3 or a CDN for the packs:** a new monthly cost and new credentials, for nothing the releases don't do.

## Not known yet

- The box's download, disk and CPU speed. `sudo tiletrigger-update --status` could print the last update's times.
- How GitHub behaves with 156 uploads in a row (the first time only). The rehearsal can't show this; the first real
  publication does, while the single archive is still there.
- The table's history is worked out from folder ratios. The real packer confirmed the last row it could: 3 packs and
  19.0 MB for `fd0ea6319`, where the estimate said 18.9.

## The order to live

Landing on `main` is the step that can change the box: `main` is what it installs, by the owner's command or by the
update timer if that is on. So the backup and the go come before landing, not only before the install.

1. Updater revision 2 (`wip/update-size-20261229`) lands on its own backup and go, and is on the box: `--status` says
   `updater:  revision 2`.
2. This branch merges the newest `main`, passes prepush and a check run, under its hold (no packs in a check run: only
   `main` and versions make them).
3. **The owner makes a new backup** (`sudo tiletrigger-backup`; the updater's backup doesn't count for this).
4. **The owner gives a go for that day, for landing this branch.** The lead writes it in place of the hold (`hubGo`: the
   branch, the commit, the window, the backup, the owner's words). Without it the tools refuse the landing.
5. It lands inside that window. CI publishes the archive, then the first real packs.
6. **Watching the first real publication**, before the owner installs. Nothing earlier shows GitHub's side. The lead looks
   at main's release job: `packs: 156 new`, `published the packs of <sha>`, no "Site packs not published"; how long it
   took; then, off the box, that the manifest's attestation verifies with the pinned cosign, and that an isolated updater
   installs that commit by packs. If the packs failed, the archive is out and nothing is urgent.
7. The owner installs, on their word for that step: `sudo tiletrigger-update`. Revision 2 takes the archive once more and
   brings revision 3. The next update is the first in packs.

If it has to come off: `sudo tiletrigger-update --rollback`, as now. The updater stays at revision 3, which takes single
archives too.

Sources: [About releases (GitHub Docs)](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases),
[About large files on GitHub (GitHub Docs)](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github).
