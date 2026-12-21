// GitHub Actions annotations for a flow's retry and its final failure (docs/ci/2026-12-15-throughput-trial.md, CI02).
//
// e2e/run.mjs prints them as the flow ends an attempt, so they show on the run's page (Summary → Annotations) while
// the other shards are still running: the branch's owner can start reading the first failure about 12 minutes (the
// week's median, GPT's CI audit) before the run ends. A retry is a warning (provisional: it may still pass), a flow
// that failed every attempt an error. Each names the flow, its first failed check (trimmed), what it saw and what
// it wanted where the check's text says so, the shard and the commit.
//
// The checks' own convention (e2e/run.mjs `check(cond, message)`): the message says what should hold and ends with
// what was seen in parentheses: `the wall squeezes the camera (squeezed=false)`. A trailing part that states a
// bound (`(at most 600)`, `(want 3)`) is the expected value instead, and `expected X, got Y` reads as both.

/** Longest assertion text in an annotation (GitHub shows the first lines; the log has the rest). */
export const MAX_ASSERTION = 300;
/** Longest annotation message (GitHub cuts at about 4 KB; keep well under). */
export const MAX_MESSAGE = 1500;

const trim = (t, n) => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

/** The last balanced `( … )` at the end of a message: [before, inside], or null. */
function trailingParens(text) {
  const s = text.trimEnd();
  if (!s.endsWith(')')) return null;
  let depth = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] === ')') depth++;
    else if (s[i] === '(' && --depth === 0) return i === 0 ? null : [s.slice(0, i).trimEnd(), s.slice(i + 1, -1).trim()];
  }
  return null;
}

/**
 * A failed check's message read as { assertion, observed?, expected? } (observed and expected only where the text
 * gives them; nothing is guessed beyond the conventions above).
 */
export function readCheck(message) {
  const assertion = trim(message, MAX_ASSERTION);
  const text = String(message ?? '').replace(/\s+/g, ' ').trim();
  const explicit = /\bexpected:?\s+(.+?),?\s+(?:but\s+)?(?:got|saw|observed|was):?\s+(.+?)\)?$/i.exec(text);
  if (explicit) return { assertion, expected: trim(explicit[1], 200), observed: trim(explicit[2], 200) };
  const parts = trailingParens(text);
  if (!parts) return { assertion };
  const [before, inside] = parts;
  if (!inside) return { assertion };
  const bound = /^(?:at most|at least|under|over|below|above|want(?:ed)?|expected|limit|max(?:imum)?|min(?:imum)?|≤|≥|<=|>=|<|>)\b/i;
  if (bound.test(inside)) {
    // `took 684 ms (at most 600)`: the number just before the bound is what was seen.
    const seen = /(-?\d[\d.,]*\s*[%a-zA-Zµ²³]*)\s*$/.exec(before);
    return { assertion, expected: trim(inside, 200), ...(seen ? { observed: trim(seen[1], 200) } : {}) };
  }
  return { assertion, observed: trim(inside, 200), expected: trim(before, 200) };
}

/** A workflow command's message: GitHub's escapes (`%`, CR, LF). */
export const escapeData = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
/** A workflow command's property (title): those and `:` `,`. */
export const escapeProperty = (s) => escapeData(s).replace(/:/g, '%3A').replace(/,/g, '%2C');

/**
 * The annotation line for a flow's failed attempt.
 * - kind: 'retry' (a warning: the attempt failed and the flow runs again) or 'fail' (an error: every attempt failed);
 * - fails: the failed checks' messages, per failed attempt so far ([['a', 'b'], ['c']]);
 * - env: { shard, sha, attempts } (E2E_SHARD_LABEL, GITHUB_SHA; attempts allowed in all, E2E_RETRIES + 1).
 */
export function flowAnnotation(kind, flow, fails, { shard = '', sha = '', attempts = 1 } = {}) {
  const tries = fails.filter((t) => t.length);
  const latest = tries.at(-1) ?? [];
  const first = readCheck(latest[0] ?? '(no failed check recorded)');
  const where = [shard && `shard ${shard}`, sha && `sha ${String(sha).slice(0, 12)}`].filter(Boolean).join(' · ');
  const lines = [`First failed check: ${first.assertion}`];
  if (first.observed) lines.push(`Observed: ${first.observed}`);
  if (first.expected) lines.push(`Expected: ${first.expected}`);
  if (latest.length > 1) lines.push(`(+${latest.length - 1} more failed check${latest.length > 2 ? 's' : ''} in this attempt; the job log has them)`);
  if (kind === 'retry') {
    lines.push(`Attempt ${tries.length} of ${attempts} failed; retrying. Provisional: the retry may still pass (then the flow is FLAKY).`);
  } else {
    if (tries.length > 1) {
      const earlier = readCheck(tries[0][0] ?? '');
      lines.push(earlier.assertion === first.assertion ? `Same first failed check on all ${tries.length} attempts.` : `Attempt 1 failed first at: ${earlier.assertion}`);
    }
    lines.push(`Failed ${tries.length === 1 ? 'its only attempt' : `all ${tries.length} attempts`}.`);
  }
  if (where) lines.push(where);
  const title = `e2e ${flow} ${kind === 'retry' ? 'retrying' : 'FAILED'}${shard ? ` (shard ${shard})` : ''}`;
  let message = lines.join('\n');
  if (message.length > MAX_MESSAGE) message = `${message.slice(0, MAX_MESSAGE - 1)}…`;
  return `::${kind === 'retry' ? 'warning' : 'error'} title=${escapeProperty(title)}::${escapeData(message)}`;
}

/** The env values flowAnnotation needs, from the job's environment. */
export const annotationEnv = (env = process.env) => ({ shard: env.E2E_SHARD_LABEL ?? '', sha: env.GITHUB_SHA ?? '', attempts: Number(env.E2E_RETRIES ?? 0) + 1 });
