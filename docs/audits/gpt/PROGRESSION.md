# Player saves · Career, rewards and account changes

[Master list](MASTER.md) · [Findings](FINDINGS.md) · [Main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) · 15 December 2026

**Protect account boundaries and signed-in saving first.** Opening Story on a shared device let one account’s reset erase a different account’s saved win and character ([SV10](#story-saves-across-accounts)). Starting with a healthy hub and an empty queue, a win appeared locally but generated zero match requests. By the 21st win, the client had discarded the first. Separately, retrying one accepted win after losing the reply awarded 450 XP for a 225 XP result, enough to unlock level 2.

These are independent recommendations. P0 means potential silent loss during ordinary supported use. P1 covers conditional loss, wrong credit or reset failures. P2 covers narrower compatibility and crash windows. Confidence is high in the reproduced sequences. Field frequency, production deployment and real player losses are unknown.

## Saving the right match once

### SV01 · P0 · An empty startup queue prevents later sends

Follow the [menu startup order](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/frontend/frontEnd.ts#L701-L705) on a clean signed-in page. Await `loadProfile()`, then `syncCareer()`. Record one win and wait for callbacks. The client counted 225 XP, the queue held one match and the hub had zero. Calling sync again did nothing. At 21 wins two minutes apart, **the hub still had zero and only matches 2–21 remained queued**. The career showed 4,500 of 4,725 XP. The [career reader](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L45-L50) includes unsent wins in account totals, so the [profile label](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/frontend/frontEnd.ts#L4178-L4187) says “Kept on your ToshiroPlay account.” The mirror supplies detail on older hubs and cannot replay lost summaries.

The [sender](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L88-L108) starts an async function inside `sending ??=`. With no work it reaches `finally` synchronously, clears the variable and returns. The outer assignment then stores the settled promise indefinitely. [New matches](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L137-L146) reuse it. The [20-item limit](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L71-L78) amplifies the failure.

**Controls.** Skipping the empty sync sent the first win. Reloading with one pending sent it and the next normally. Reloading with 20 pending sent five before HTTP 429, leaving 15. The [handler](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/profiles.ts#L316-L339) also limits writes by address. A retry loop needs backoff.

**Client acceptance.** Assign the running promise before cleanup can execute. On empty startup, save the first and 21st wins without a reload. Retry temporary failures with backoff and expose unsent count and capacity before evicting anything. Test this together with SV02–04.

### SV02 · P0 · An earlier response can erase a later match

Leave one win queued in tab A. Open tab B on the same account and hold its first match response after acceptance. Finish another match in A. The queue held two, A showed 450 XP and Roulette unlocked. Release B's response. The [sender writes the tail of its old snapshot](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L93-L102), emptying the queue. A fell to zero on its stale cache, B showed 225 and a fresh page confirmed just one win. Serial completion kept both. Two overlapping calls in one module also lost the second, a stress control only.

**Client acceptance.** Use a transaction per account to append and acknowledge individual records by stable ID. Refresh other tabs after a change. Repeat both response orders, including a new append during drain. Both wins and the unlock must survive reload.

### SV03 · P1 · A lost reply or two readers can double XP

Drop the reply to one successful match, flush the store, then reopen with the original queue. The [hub adds every valid delivery](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/profiles.ts#L209-L225). It recorded two identical history rows and **450 XP instead of 225**, unlocking [Roulette](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/unlocks.ts#L135-L138). Letting two tabs read the same pending win before either completion gave the same result. Failing before acceptance and retrying gave one win.

**Client and hub acceptance.** Generate one durable ID per match result. Persist the receipt with the account change and reconcile optimistic XP by that ID. Retries after reload or restart must return one credit. Two independent matches with identical statistics must still count twice.

## Ownership, transfers and resets

### SV04 · P0 · The next account can overwrite the first account's pending work and prizes

With two signed-in accounts sharing browser storage, A and B each queued a distinct win and collected the same prize independently. Initially B saw none of A's finds. After B wrote, A lost both its queued win and its prize, even on reload. Starting fresh on A then erased B's unsent win and prize too. The [pending list and mirror](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L55-L78) and [prizes](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L268-L296) each store a single owner. [Reset](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L118-L135) removes whole keys. Prizes have no hub backup.

**Client acceptance.** Partition all three stores by account, migrate existing records by their saved owner and isolate guest data. Interleave writes, resets and reloads for A and B. Only the targeted account may change.

### SV05 · P1 · Guest adoption can credit the wrong account

- Let A with an existing win begin a 110-second match with 120 seconds of session life. The [30-second expiry margin](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/account.ts#L73-L86) made A a guest by completion. [Recording checks the current identity](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L138-L145). A's next sign-in left the win in guest storage. Empty B then received it.
- Start with one guest win and one prize. Drop A's successful [guest import](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/profiles.ts#L228-L240) reply. On reload A had the win but no prize. The [client](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L152-L171) skipped a second transfer because A now had a career. Empty B acquired the same win and the prize. With a delivered response, only A received either.

**Client and hub acceptance.** Bind signed-in progress to the account at match entry and wait for that account on expiry. Give a guest transfer a persistent operation ID and intended recipient. Resolve uncertain transfers before offering them again. Test expiry, a lost reply and switching accounts without dropping genuine guest play.

### SV06 · P1 · Start fresh can reverse itself or report the wrong outcome

Hold a queued match before the handler, complete Start fresh in another tab, then deliver the old match. The hub returned from zero to 225 XP. Separately, a stored guest win and prize previously skipped by a nonempty account moved onto it on the next startup after reset. [The hub clears totals](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/profiles.ts#L243-L265) without recording a career reset generation. A blank account is again eligible for guest adoption.

Drop a successful reset reply and the [error](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L125-L134) promises nothing changed. The cache still showed 225 XP, while the hub and reopened store after flush showed zero. Clean reset stayed empty, and guest and account controls both retained a Story win.

**Client and hub acceptance.** Record a reset generation, reject older writes, distinguish fresh accounts from reset ones and reconcile uncertain reset outcomes before claiming success or failure. Leave unrelated guest data intact. Test a reply lost on either side of commitment.

## Storage, compatibility and persistence

| Finding | Reproduction and evidence | Acceptance |
|---|---|---|
| **SV07 · P1 · Writes can fail silently** | Make storage throw `QuotaExceededError` on writes while reads work. Even with a loaded profile and no prior empty sync, a 225 XP win made zero match requests, left no queue and saved zero XP. A guest lost the same win. [addFind](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L286-L296) returned true without keeping the prize. Failing only the account prize copy during adoption still deleted the guest copy. [Writes swallow errors](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/careerStats.ts#L33-L40). | Client should surface persistence failures, retain recoverable in-memory work and send online when safe. Remove a guest prize only after verifying its destination. Recheck selective and total write failure. |
| **SV08 · P2 · Legacy XP and unlocks disagree** | Start with one old win, 20 kills and no points field, worth 275 XP. Add a win with zero kills and [10 assists worth 50 points](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/content/ranks.ts#L17-L25). The [progress calculation](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/progression.ts#L80-L93) reached 400 XP and level 2. Both the guest career and the hub after import stored 350, still level 1 with Roulette locked. [Accumulated points](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/career.ts#L220-L230) compete with the [lifetime kill fallback](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/career.ts#L309-L312). A modern 200-point starting record reached 400 in both places. | Shared progression should preserve the pre-upgrade score baseline and add new earnings once. Match preview, persisted XP, level and unlocks must agree after reload. Check mixed old and new summaries. |
| **SV09 · P2 · The hub confirms before writing to disk** | Immediately after a successful response the queue was empty, the live store had 225 XP and a second store opened from the same directory had zero. After explicit flush it had 225. [The store batches writes for two seconds](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/profiles.ts#L271-L298). This measures an exposure window. No process crash was simulated. | Hub owner should decide the durability guarantee. If confirmed wins must survive abrupt restart, commit a recoverable record with the receipt before success. Test restart on each side of the reply and retain batching where safe. |

## Story saves across accounts

### SV10 · P0 · One account's Story reset can erase another account's hub progress

**What happened.** Account B had a completed stage and a character on its own device and the test hub. A different account A won a stage, used Reset Story and signed out on a second device. B then opened Story on that second device. The hub accepted a normal profile save from B that removed B's stage and character. **B never requested a reset.** The change survived a store flush and reopen. Opening Story on B's original device then removed its local copy as well.

| Sequence | B's original device, stages / characters | B's saved profile | Shared device |
|---|---|---|---|
| B wins the first Lockdown stage, then A resets on another device | 1 / 1 | 1 / 1 | 0 / 0 with A's reset time |
| B signs in there and opens Story | 1 / 1 | 0 / 0 with A's reset time | 0 / 0 |
| Flush and reopen the store, then sync B's original device | 0 / 0 | 0 / 0 | 0 / 0 |

**Why.** [Opening Story](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/frontend/frontEnd.ts#L1323-L1328) starts a sync. Every user and the guest share [one browser key](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/campaign/storyProgress.ts#L16-L47). [Sign-out](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/account.ts#L175-L182) clears the session. The Story copy stays. The [newest reset wins](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/campaign/progress.ts#L50-L71), even across unrelated users. The client sends the merged result with B's ordinary profile PUT. The [hub accepts the timestamp in that merge](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/profiles.ts#L191-L196). In the fixture the only reset POST was A's. B's GET and PUT each returned 200.

Without a reset, a separate run transferred A's `jade_empire/jungle_steps` win and `core.chimp_aztec` unlock to a fresh B profile. Device progress merging is intentional. The owner can choose how guest adoption should work. A reset silently propagating to a different account is the destructive case.

**Controls and acceptance.** Repeat with separate browser storage for A and B and B keeps both items. Reconnect an older device of A after A's reset and A's old wins correctly stay gone. Keep that protection. Scope local copies and reset generations to their owner, reserve advancing the account reset for the [hub reset operation](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/profiles.ts#L258-L268), and require an explicit decision before importing unowned legacy saves. Test a newer A reset against an older B save with and without offline wins. Neither B's account nor B's other device should change.

### SV11 · P1 · Story reset can report that nothing changed after success

Drop the reply after the hub commits [Reset Story](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/campaign/storyProgress.ts#L50-L68). The client claimed “Nothing was changed.” It still showed one stage and one unlock even after syncing again on the same page. The [profile read was cached](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/profile.ts#L55-L71). A fresh page showed zero, matching the hub. Disconnect before sending and both copies retain the win. Mark an ambiguous outcome as unconfirmed, fetch fresh state before advising the player, and avoid repeating a reset blindly.

### SV12 · P1 · A guest win can return an unlock that immediately disappears

Reject the guest's local write during [recordStoryWin](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/campaign/storyProgress.ts#L71-L80). The function returned one completion and one unlock, which the [result handler](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L768-L774) would log as earned. The immediately following progress read returned zero of each. The [write catch](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/campaign/storyProgress.ts#L26-L32) has no in-memory copy. With writes enabled the same case retained both. Keep a recoverable copy for this page, flag unsaved progress and recheck after retry and reload.

**Story controls.** A signed-in offline win survived locally and reached the hub on a fresh online sync. A legacy-shaped record containing only two copies of the same valid map key settled to one stage and one correct character. Settling again was stable. The migration control covers that input shape only. The Story cases used the same pinned client, [campaign data](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/content/campaign.json), real profile handler and synthetic sessions as the career tests, with a fixed clock and a separate local storage map per simulated device. Both runs agreed.

## How to reproduce and what this establishes

Use Node 24.22.3 with TypeScript transformation. Load the pinned client account, profile, career, Story and shared progression modules. Give each tab its own client modules and synthetic account session. Share one map-backed local storage instance. Start a fresh real [ProfileStore and profileHandler](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/profiles.ts#L47-L74) in a temporary directory per scenario. Route profile calls in memory through the handler with a fixed synthetic identity verifier, one address and normal request limits. Stub hub URL resolution and unrelated preference syncing. To delay a request, pause before invoking the handler or after it returns, then release it at the indicated step. For lost replies, discard the successful response and reject the client request.

Use distinct map labels for independent results and one 110-second TDM win per summary, with 15 kills, three deaths, 60 shots, 28 hits, one headshot, best streak five, 15 rifle kills and 150 points. The prize was `character:core.trex`. Unlocks were active. Compare the [post-match calculations](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L1170-L1179), browser queue, cached totals and hub state. Reload using a new client instance. Two full runs produced matching observations.

Additional controls passed. [CareerTally](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/careerTally.ts#L105-L118) ignored a 29-second match and counted a 30-second finish once across duplicate calls. Locked-item activity counted toward totals only until unlocked. A signed-in offline start showed guest totals and queued one match, then recovered it after profile sync. No game sessions, real logins, network requests or production data were used. These are module and persistence results. Actual browser scheduling, player incidence and a full migration across released versions require separate evidence.
