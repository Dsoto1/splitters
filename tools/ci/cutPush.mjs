#!/usr/bin/env node
// The Cut version workflow's last step (.github/workflows/cut-version.yml): commits the version it is given (staged)
// and pushes it, its check branch only when a check may start now. On 2026-12-21 the weekly cut began with the landing
// lock free and pushed its check into a train's run (CLAUDE.md, "Landing", item 7: no new check while one holds it).
//
//   node tools/ci/cutPush.mjs --version 0.13.0 --from <main's commit it was cut from> [--remote land]
//
// It asks right before it pushes, as every session does (tools/ci/canCheck.mjs):
//   GO            wip/release-X.Y.Z and check/release-X.Y.Z together: CI checks the version
//   WAIT, or main has moved since the cut (that check would be of a commit that can't land)
//                 wip/release-X.Y.Z alone, the reason in the commit's message and the run's summary; the lead brings
//                 main in and pushes the check between trains
//   CAN'T TELL    nothing is committed or pushed, and it fails (exit 2): Run workflow cuts again
// New branches only, never forced: a branch of that name already there stops it (exit 1), nothing replaced. It tries
// nothing again by itself. Tested in tools/ci/test/cutPush.test.mjs.
import { appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const short = (sha) => String(sha).slice(0, 9);

/**
 * What to push: 'both' branches, the 'wip' one alone, or null (nothing), and why. `code`, `said`: canCheck's exit code
 * and what it printed; `from`: the main commit the version was cut from; `main`: main's commit now (null: not read).
 */
export function cutVerdict({ code, said = '', from, main }) {
  const line = String(said).split('\n').filter((l) => /^(GO|WAIT|CAN'T TELL): /.test(l)).pop() ?? '';
  const why = line.replace(/^(GO|WAIT|CAN'T TELL): /, '').replace(/\.$/, '');
  if (!line || (code !== 0 && code !== 1)) return { push: null, why: why || 'canCheck gave no answer' };
  if (!main) return { push: null, why: "main's commit could not be read" };
  if (main !== from) return { push: 'wip', why: `main has moved since the cut (${short(from)} to ${short(main)})` };
  return { push: code === 0 ? 'both' : 'wip', why };
}

/** The commit's message: what it holds, and whether its check was started. */
export function cutMessage(version, { push, why }) {
  const title = `Version ${version}: the menu version, CHANGELOG's Unreleased as ${version}, the menu baseline (Cut version workflow)`;
  return push === 'both' ? `${title}\n` : `${title}\n\nIts check was not started: ${why}.\n`;
}

/** The run's summary, in markdown. */
export function cutSummary(version, tip, { push, why }) {
  const wip = `wip/release-${version}`;
  const check = `check/release-${version}`;
  const lines =
    push === 'both'
      ? [
          `### Version ${version} is cut`,
          '',
          `- Branch \`${wip}\` (${short(tip)}), being checked on \`${check}\`.`,
          `- When its run is green it lands like any branch: on QUEUE's Ready to land list for the next train, or alone (\`node tools/ci/train.mjs --lock --branch ${check} --holder "<session>"\`).`,
        ]
      : [
          `### Version ${version} is cut; its check was not started`,
          '',
          `- Branch \`${wip}\` (${short(tip)}). No check: ${why}.`,
          `- The lead, between trains: bring main in (what landed since goes under Unreleased), \`pnpm prepush\`, then \`node tools/ci/canCheck.mjs --branch ${check}\` and on GO push \`${check}\`.`,
        ];
  return [...lines, `- When main reaches it, CI releases v${version} by itself.`, ''].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2);
  const opt = (name, def = null) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : def;
  };
  const root = process.env.TRAIN_ROOT || fileURLToPath(new URL('../../', import.meta.url));
  const say = (text) => {
    console.log(text);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  };
  const git = (...x) => {
    const r = spawnSync('git', x, { cwd: root, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`git ${x[0]} failed: ${(r.stderr || r.error?.message || '').trim()}`);
    return r.stdout.trim();
  };
  const version = opt('--version', '');
  const from = opt('--from', '');
  const remote = opt('--remote', 'land');
  try {
    if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a version: ${version || '(none)'}`);
    if (!/^[0-9a-f]{40}$/.test(from)) throw new Error('--from takes the full main commit the version was cut from');
    const asked = spawnSync('node', [fileURLToPath(new URL('canCheck.mjs', import.meta.url)), '--branch', `check/release-${version}`], { cwd: root, encoding: 'utf8' });
    const verdict = cutVerdict({ code: asked.status, said: asked.stdout, from, main: git('ls-remote', 'origin', 'refs/heads/main').split(/\s/)[0] || null });
    if (!verdict.push) {
      say(`Nothing pushed: whether a check may start now is not known (${verdict.why}). Run this workflow again.`);
      process.exit(2);
    }
    git('checkout', '-q', '-b', `wip/release-${version}`);
    git('commit', '-q', '-m', cutMessage(version, verdict));
    const names = verdict.push === 'both' ? ['wip', 'check'] : ['wip'];
    git('push', '-q', '--atomic', remote, ...names.map((n) => `HEAD:refs/heads/${n}/release-${version}`));
    say(cutSummary(version, git('rev-parse', 'HEAD'), verdict));
  } catch (e) {
    console.error(`cut-push: ${e.message}`);
    process.exit(1);
  }
}
