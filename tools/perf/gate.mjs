#!/usr/bin/env node
// A perf gate with one retry (the owner's pipeline project, 2026-12-12; docs/PROCESS.md, "Perf gates retry once"):
// the gates measure on shared CI runners, and a single noisy measurement (a collection inside a timed step, a runner
// losing its time slice) turned 31 of 200 check and train runs red on code that passed when run again. So a gate
// that fails is measured once more in the same job, and passes if the second measurement does.
//
//   node tools/perf/gate.mjs <name> <command> [args...]     (package.json's perf:budget, :mass, :stjaspers, :mapmaker)
//
// A retry is never silent: the log says `PERF GATE <name> FLAKY: <what failed the first time>`, and on GitHub the job
// carries a warning titled "perf passed on retry", which tools/ci/flakes.mjs counts (the row `perf <name>`, how:
// retry), so a gate that needs its retry often is seen and root-caused, and a change that sits on a limit shows up
// there rather than hiding behind the retry. The first attempt's own `::error` annotations become warnings (the
// job is not red yet); the last attempt's stay errors.
//   PERF_GATE_RETRIES=n   retries after a failed attempt (default 1; 0 = fail on the first, as before)
// A command stopped by a signal (tools/ci/stop-on-failure.sh ending the job) is not retried.
// Tested in tools/ci/test/perfGate.test.mjs.
import { spawn } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The title of the warning a gate leaves when it passed on its retry (read by tools/ci/flakes.mjs). */
export const RETRY_TITLE = 'perf passed on retry';

/** What an attempt's output says failed (perf96's and mapmaker-times' lines), each once; [] when it names nothing. */
export function failureReasons(output) {
  const out = [];
  const add = (t) => {
    const s = t.trim();
    if (s && !out.includes(s)) out.push(s);
  };
  for (const l of String(output).split('\n')) {
    let m = /^(?:OVER BUDGET|NOT MEASURED): (.*)$/.exec(l);
    if (m) add(m[1]);
    m = /^MAPMAKER_TIMES_FAILED (.*)$/.exec(l);
    if (m) m[1].split('; ').forEach(add);
    m = /^::error(?: [^:]*)?::(.*)$/.exec(l);
    if (m) add(m[1]);
  }
  return out;
}

/** A line of an attempt that will be retried: its `::error` annotation as a warning (the job hasn't failed yet). */
export const softened = (line) => line.replace(/^::error(?=[ :])/, '::warning');

/** One line for a workflow command's message (GitHub's escapes). */
const oneLine = (t) => String(t).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

/**
 * Runs the gate: `attempt(n, soften)` runs the command once and resolves { code, signal, output } (soften: this
 * attempt may be retried). Resolves { code, attempts, flaky, reasons }: `flaky` when it failed and then passed,
 * `reasons` what the first failed attempt said.
 */
export async function runGate({ name, attempt, retries = 1, say = console.log, github = !!process.env.GITHUB_ACTIONS, summary = process.env.GITHUB_STEP_SUMMARY }) {
  let reasons = null;
  for (let n = 1; ; n++) {
    const left = retries - (n - 1);
    const r = await attempt(n, left > 0);
    if (r.code === 0) {
      if (reasons) {
        const why = reasons.join(' | ') || 'failed without saying why';
        say(`PERF GATE ${name} FLAKY: ${why} (passed on attempt ${n})`);
        if (github) say(`::warning title=${RETRY_TITLE}::${oneLine(`${name}: ${why}`.slice(0, 600))}`);
        if (summary) {
          try {
            appendFileSync(summary, `**perf ${name} passed on its retry** (attempt ${n}); the first attempt: ${why}\n`);
          } catch {}
        }
      }
      return { code: 0, attempts: n, flaky: !!reasons, reasons: reasons ?? [] };
    }
    const said = failureReasons(r.output);
    reasons ??= said.length ? said : [r.signal ? `stopped by ${r.signal}` : `exit code ${r.code}`];
    if (r.signal || left <= 0) {
      if (n > 1) say(`PERF GATE ${name} FAIL: failed on each of ${n} attempts`);
      return { code: r.code || 1, attempts: n, flaky: false, reasons };
    }
    say(`PERF GATE ${name} RETRY (attempt ${n + 1}) after: ${(said.length ? said : reasons).join(' | ')}`);
  }
}

/** Runs `cmd args` once, its output passed on line by line (softened when asked) and kept for failureReasons. */
function spawnAttempt(cmd, args, soften) {
  return new Promise((done) => {
    const child = spawn(cmd, args, { stdio: ['inherit', 'pipe', 'inherit'] });
    let kept = '';
    let part = '';
    const write = (text) => {
      kept = (kept + text).slice(-200000);
      process.stdout.write(soften ? text.split('\n').map(softened).join('\n') : text);
    };
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      const text = part + chunk;
      const end = text.lastIndexOf('\n') + 1;
      part = text.slice(end);
      if (end) write(text.slice(0, end));
    });
    child.on('error', (e) => {
      console.error(`perf gate: ${cmd}: ${e.message}`);
      done({ code: 127, signal: null, output: kept });
    });
    child.on('close', (code, signal) => {
      if (part) write(part);
      done({ code: code ?? 1, signal, output: kept });
    });
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [name, cmd, ...args] = process.argv.slice(2);
  if (!name || !cmd) {
    console.error('usage: node tools/perf/gate.mjs <name> <command> [args...]');
    process.exit(2);
  }
  const asked = Number(process.env.PERF_GATE_RETRIES ?? 1);
  const retries = Number.isInteger(asked) && asked >= 0 ? asked : 1;
  // Ended from outside (stop-on-failure.sh signals the whole group): the command got the signal too; don't retry.
  let ended = false;
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => (ended = true));
  const r = await runGate({ name, retries, attempt: async (n, soften) => {
    if (ended) return { code: 1, signal: 'SIGTERM', output: '' };
    const a = await spawnAttempt(cmd, args, soften);
    return ended && !a.signal ? { ...a, code: a.code || 1, signal: 'SIGTERM' } : a;
  } });
  process.exit(r.code);
}
