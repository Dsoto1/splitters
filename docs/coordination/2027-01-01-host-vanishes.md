# HOST-VANISHES: a host gone without a goodbye ends the match, always

**Built, 14:50 UTC: `wip/host-vanishes` 72c3656bbd (main 5ca2933558 merged in), accepted by the lead for the next round.** What follows below this part is the finding as first written; its suggestion (8 s and 45 s) was not built.

- From 6 s of silence the named next host asks the hub about the host's code, with a note that opens no connection. Two answers in a row, at least 3 s apart, are the proof; anything heard from the host clears them. Nobody takes over before the 20 s of today (60 s while the link is up), the copy's 30 s limit stays, and an answer older than 4 s at the takeover needs a fresh one.
- Built page, host silenced and killed: with one friend the match goes on 7 times of 7, 21.5 to 23.4 s after (before: 0 of 2). With a third player 3 of 3, the third in after 27 and 34 s where it was timed. Link reported broken: 17 s with one friend; with two, both were in one match when looked at after two minutes. With a goodbye 5 and 9 s, as before.
- A host silent for 15 s keeps its match (2 runs, one with the host on the page from before the change): the friends rejoin by themselves.
- Not cured: a computer that loses power or its network. Its line to the hub never closes, the hub keeps the code up to 90 s, and the match still ends. Not tried against the real hub.

Found while checking The Cul-de-sac; not that map's fault. For lane A (`packages/shared/src/net/handoff.ts`, theirs). Nothing built, no branch.

**What a player sees.** A friend hosts from their browser and their page or computer dies. The others see "Reconnecting to host…" for about a minute, then the final standings. Nobody takes over, though one of them was named for it and holds a copy of the match.

**When.** Only if the host's goodbye doesn't get out. With the goodbye the handover takes 6 to 12 s and works. Killing the host's page lost the goodbye in 9 of 16 tries here (software drawing, two pages on four cores; surely less often on a real computer). To be sure of it, two runs silenced the host's link first.

**Two limits, one behind the other:**

1. **The proof can't arrive.** The next host takes over only once the hub has said twice that the game is gone (HC03, rightly). The hub says so 5 to 6 s after it is asked (`peer`'s `expire_timeout` 5,000 ms, looked at once a second). The second question is given up after `HOST_GONE_CONFIRM_WITHIN_MS` = 5,000 ms. Seen in both runs: the first answer came after 5 to 6 s, then seven tries each closed after 4.9 s.
2. **The copy is then too old.** 20 s of silence before the link counts as gone (`HOST_SILENT_MS`; 22 to 27 s seen), then 5 to 6 s, 3 s and 5 to 6 s: 38 to 42 s. `CHECKPOINT_MAX_AGE_SECONDS` is 30.

**Tried in the built page**, the host's link silenced, then its page killed:

| Second question waits | Oldest copy taken | Taken over |
|---|---|---|
| 5 s | 30 s (today) | 0 of 2 |
| 8 s | 30 s | 0 of 2 (the proof came, the copy was 38 and 42 s old; a third try stopped with the browser) |
| 8 s | 45 s | **3 of 3**, 42 to 44 s after the host died |

**Suggested:** 8 s and 45 s. The price of the second: the match goes on from up to 45 s back. `hostTakeover.test.ts` passes today because its tries take 200 ms; it wants one case where the hub answers after 6 s and the link was silent for 20 s.

Not looked at: a link the browser itself reports as broken (then the 20 s fall away, and the first number alone may do), the real hub, other pages following to the new host on this path.
