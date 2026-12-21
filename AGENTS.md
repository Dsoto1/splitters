# Tile Trigger: notes for other AI agents (ChatGPT / Codex)

The owner added you to this repo on 2026-12-13. You make updates, but **the two lane leads decide and land**:
lane A and lane B (Claude sessions). The full rules are in `CLAUDE.md` (read it: they apply to you too, except
where this file says otherwise) and `docs/PROCESS.md`. Start with `docs/QUEUE.md` (the short list), then
`HANDOFF.md` (claims, current state).

## How you work here
- **Branches:** `wip/gpt-<topic>`, made from the latest `origin/main`. Never push to `main`, never to a `check/` or
  `landing-lock` branch, never force-push, never rewrite someone else's branch.
- **Claim first:** before you edit, add a claim to `HANDOFF.md` on your branch (what, which files, any map format
  number) and check no open claim already covers those files. Two agents on the same files is how landings break.
- **Hand over, don't land:** when your branch is done, merge `origin/main` into it, run `pnpm prepush --e2e`
  (in a cloud container: `CHROMIUM=/opt/pw-browsers/chromium pnpm prepush --e2e`), push it, and add a line to
  `docs/QUEUE.md` under In flight: `wip/gpt-<topic> · <sha> · ready for a check (prepush --e2e passed)`. A lane
  lead pushes its `check/` branch, reads the run, and lands it in a train (the landing lock, at most 4 check runs
  in flight, none while a train holds the lock: CLAUDE.md, "Landing").
- **One change per branch**, with its tests; one CHANGELOG line under Unreleased (what a player or map maker
  notices).
- **Tests:** `pnpm typecheck`, `pnpm test:changed`, `pnpm e2e:changed` while working; E2E waits on conditions
  (no new fixed sleeps); screenshot baselines only via `pnpm e2e:baselines`, and say so.

## Rules that are never yours to bend
- **Maps** are edited only through MapMaker's own tools (`maps/<id>.json`); no map build scripts.
- **Content:** no raw asset packs in the repo; every model, sound and texture recorded in content provenance;
  licences as in CLAUDE.md ("Content rules": CC0, credit-only, approved packs, Meshy rules). No Meshy API
  generation without the owner's approval for that one model. In-house first. Run `pnpm content:rebuild` after a
  content change or a merge that touches content.
- **Accessibility:** Reduce flashing is a seizure-safety setting; a new bright effect must pass the flicker check
  (CLAUDE.md, "Accessibility").
- **Gunplay** changes read `docs/GUNPLAY_SPEC.md` and `docs/GUNPLAY_DIRECTION.md` first; **networking/hosting**
  changes read `docs/MULTIPLAYER_DIRECTION.md` first.
- **No secrets** or personal information in commits, docs or logs.
- **Decisions are the owner's:** if a choice changes how the game plays or looks, write it as a question in
  `docs/QUEUE.md` ("Waiting on the owner": numbered options, your recommendation marked) instead of choosing.
