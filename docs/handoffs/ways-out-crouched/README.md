# ways-out.ts: a start too low to stand in

`ways-out-crouched.patch` holds one commit on main 7a5b487d1 (`git am`), for the branch the lead wanted as `wip/ways-out-crouched`; I may only push to this branch.

- **Fault:** a place found crouched was set off from standing. The body began inside what was over it and walked through, and the tool reported a way out that isn't one.
- **Fix:** from such a place it sets off crouched.
- **Test:** a walled yard whose gap is closed by a leaning slab. Without the fix it fails (590 squares "outside"); with it, all three tests in `waysOut.test.ts` pass. I ran that test file only, not the whole suite or the typecheck.
