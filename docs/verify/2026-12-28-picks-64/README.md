# More than 64 picks: the fix

28 December 2026. [picks-64.patch](picks-64.patch), one commit on main d9d3b17a5 (`git am`). No file under `packages/server` or `infra`.

**The fault.** 78 picks are possible (sights and attachments). A host and the account refuse a list over 64 whole, so with 65
none arrived. After a reload the browser itself had also cut the list to 64.

**Now.** A host and the account get the 64 newest picks. This browser keeps all of them; what the account has no room for is kept per
account and joined with its list at the next sign-in. A match in your own page gets the whole list.

**Tests.** `packages/client/test/picks64.test.ts`, 13 tests, with the hub's own profile store and the host's own reader:

- 64, 65 and 78 picks at a host, after a reload, and through saving to the account, reload and sign-in.
- A change during a match; another account in the same browser; a pick put back; a guest on a split screen; a browser whose long list was refused before.
- Without the fix 9 of the first 12 failed, the account with "bad optic picks". The guest test came later and was not run without it.
- Against the host and hub code of v0.12.0: 12 of 13 pass. The other one is the match in your own page, which has no older host.
- 49 related test files: 657 passed. Types clean.

**Limits.**

- With more than 64 picks, others in a hosted match see a gun's own sight for the oldest ones, and those attachments do nothing there. Your own
  screen still shows them. The second field in the plan (`op2`) ends that.
- A split-screen guest keeps 64 picks in all; the oldest go. More needs the larger account save.
- On another device you have the 64 the account holds.
- Not tried in a browser or against a running hub; the tests call the same code directly.
