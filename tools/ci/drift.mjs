#!/usr/bin/env node
// Production drift check (GR-A2; owner approved 2026-12-16: "Limit monitoring to status and deduplicated alerts").
// CI's Drift workflow (.github/workflows/drift.yml) runs this hourly; a session may run it with --dry-run.
//
//   node tools/ci/drift.mjs             read, compare, write the run summary, open/update/close the one issue
//   node tools/ci/drift.mjs --dry-run   read and compare only: print the summary and what it would do
//
// It reads production's public /lobby/health (the hub's build: packages/server/src/buildInfo.ts), the `main-latest`
// prerelease and the newest release (vX.Y.Z), and compares the commit production runs with its channel's target:
// `main-latest` when the box's auto-update follows main (the default), the newest release when it follows stable.
//
// The rules:
//   - current (production on its target), or ahead of it (a check build installed by hand): a summary line.
//   - behind with the timer on: a summary line while the first build production hasn't taken is under
//     BEHIND_LIMIT_MIN (90 min; the timer looks hourly with up to 15 min of jitter); past it, ONE issue labelled
//     LABEL: opened if none is open, else that issue's text is updated (never a second issue, never an hourly
//     comment). "Since when" is the publish time of the oldest main-latest build newer than production's commit
//     (the oldest build kept, when those were pruned: a lower bound); on stable, the newest release's publish time.
//   - timer off: an informational summary line only, however far behind; an open issue is closed with a comment
//     (turning the timer off is the owner's choice).
//   - unreachable (no answer, not 200, not JSON) or unknown (no commit, timer or channel in the answer, e.g. a hub
//     from before this change): a summary line; only when it has lasted PERSIST_LIMIT_MIN (6 h) in a row does it
//     open (or update) the same one issue. The start time is kept between runs in a small state file (the workflow
//     carries it in the Actions cache); an open issue is left as it is meanwhile.
//   - back to a known, timely state (current, ahead, behind under the limit, or timer off) with an issue open: a
//     comment saying so, and the issue is closed.
//
// Tokens: only the run's own GITHUB_TOKEN (issues: write); no secrets. Tested in tools/ci/test/drift.test.mjs.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BEHIND_LIMIT_MIN = 90;
export const PERSIST_LIMIT_MIN = 6 * 60;
export const LABEL = 'production-drift';
export const HEALTH_URL = 'https://trigger.toshiroplay.com/lobby/health';
const MARK = '<!-- production-drift -->';

const SHA = /^[0-9a-f]{40}$/;
const VERSION = /^\d+\.\d+\.\d+(?:[-+.][0-9A-Za-z.-]+)?$/;
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/;
const pick = (v, re) => (typeof v === 'string' && re.test(v) ? v : null);
const oneOf = (v, list) => (list.includes(v) ? v : 'unknown');
const short = (sha) => (SHA.test(String(sha)) ? sha.slice(0, 12) : String(sha));
const minutes = (from, now) => Math.floor((now.getTime() - new Date(from).getTime()) / 60000);
export const fmtMin = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);

/** /lobby/health's answer as the check reads it: anything missing or odd is "unknown" (or null). */
export function readHealth(body) {
  const b = body && typeof body === 'object' ? body : {};
  const lu = b.lastUpdate && typeof b.lastUpdate === 'object' ? b.lastUpdate : {};
  const result = oneOf(lu.result, ['ok', 'failed', 'error']);
  return {
    commit: pick(b.commit, SHA) ?? 'unknown',
    hubCommit: pick(b.hubCommit, SHA) ?? 'unknown',
    version: pick(b.version, VERSION) ?? 'unknown',
    autoUpdate: oneOf(b.autoUpdate, ['on', 'off']),
    channel: oneOf(b.channel, ['main', 'stable']),
    lastUpdate: result === 'unknown' ? { result, at: null, commit: null } : { result, at: pick(lu.at, TIME), commit: pick(lu.commit, SHA) },
    lastCheck: pick(b.lastCheck, TIME),
  };
}

/**
 * Since when production has been behind main-latest: the publish time of the oldest kept build among `newer` (the
 * commits main-latest has that production lacks), else of the oldest build kept (the newer ones were pruned: a lower
 * bound). `assets` are main-latest's release assets ({ name, created_at }). Null: nothing newer, or no builds.
 */
export function pendingSince({ newer, assets }) {
  if (newer && newer.length === 0) return null;
  const builds = (assets ?? [])
    .map((a) => ({ sha: /^tiletrigger-client-([0-9a-f]{40})\.json$/.exec(a.name)?.[1], at: a.created_at }))
    .filter((a) => a.sha && a.at)
    .sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
  if (!builds.length) return null;
  const want = new Set(newer ?? []);
  return (builds.find((b) => want.has(b.sha)) ?? builds[0]).at;
}

/**
 * The decision. Inputs: health (readHealth's result, or { error }), mainLatest { sha, version }, release { tag, sha,
 * publishedAt } (or null), pendingSince (ISO, for main), ahead (production is newer than main-latest), now, state
 * { troubleSince } (kept between runs), openIssue { number } or null.
 * Returns { status, target, lines (summary), action: none|open|update|close, issue, title, body, comment, labels, state }.
 */
export function driftVerdict({ health, mainLatest, release, pendingSince: since = null, ahead = false, now, state = {}, openIssue = null }) {
  const lines = [];
  const out = (status, extra = {}) => ({ status, lines, action: 'none', issue: openIssue?.number ?? null, labels: [LABEL], state: { troubleSince: null }, ...extra });
  const close = (comment) => (openIssue ? { action: 'close', comment } : {});
  const h = health ?? { error: 'no answer' };

  // Unreachable or unknown: a line; the one issue only once it has lasted PERSIST_LIMIT_MIN.
  const unknownFields = h.error ? [] : ['commit', 'autoUpdate'].filter((k) => h[k] === 'unknown').concat(h.autoUpdate === 'on' && h.channel === 'unknown' ? ['channel'] : []);
  if (h.error || unknownFields.length) {
    const status = h.error ? 'unreachable' : 'unknown';
    const troubleSince = state.troubleSince ?? now.toISOString();
    const lasted = minutes(troubleSince, now);
    const what = h.error ? `Production's /lobby/health could not be read (${h.error})` : `Production's /lobby/health doesn't say its ${unknownFields.join(', ')} (unknown)`;
    lines.push(`- ${what}, for ${fmtMin(lasted)} (an issue after ${fmtMin(PERSIST_LIMIT_MIN)} in a row).`);
    const v = out(status, { state: { troubleSince } });
    if (lasted < PERSIST_LIMIT_MIN) return v;
    v.action = openIssue ? 'update' : 'open';
    v.title = h.error ? 'Production drift: the hub\'s health could not be read' : 'Production drift: the hub\'s build is unknown';
    v.body = [MARK, `${what}, for ${fmtMin(lasted)} (since ${troubleSince}).`, '', 'The drift check cannot tell whether production is up to date.', ...advice(), '', `_Updated ${now.toISOString()} by the Drift workflow (tools/ci/drift.mjs)._`].join('\n');
    return v;
  }

  const lastLine = `last update: ${h.lastUpdate.result}${h.lastUpdate.at ? ` at ${h.lastUpdate.at}` : ''}${h.lastUpdate.commit ? ` (${short(h.lastUpdate.commit)})` : ''}; last timer look: ${h.lastCheck ?? 'unknown'}`;
  const relLine = release ? `newest release ${release.tag} (${short(release.sha)})${h.commit === release.sha ? ': production runs it' : ''}` : 'no release found';
  const stable = h.channel === 'stable';
  const target = stable ? 'release' : 'main-latest';
  const targetSha = stable ? release?.sha : mainLatest?.sha;
  const targetName = stable ? `release ${release?.tag ?? '?'}` : 'main-latest';
  lines.push(`- Production: ${short(h.commit)} (version ${h.version}), auto-update timer ${h.autoUpdate}, channel ${h.channel}; ${lastLine}.`);
  lines.push(`- main-latest: ${short(mainLatest?.sha ?? 'unknown')} (version ${mainLatest?.version ?? 'unknown'}); ${relLine}.`);

  if (h.autoUpdate === 'off') {
    const behind = targetSha && h.commit !== targetSha;
    lines.push(`- The auto-update timer is off: production ${behind ? `is not on ${targetName}` : `runs ${targetName}`} (informational; the owner deploys by hand).`);
    return out('disabled', { target, ...close('The box\'s auto-update timer is now off, so drift is informational only (the owner deploys by hand): closing.') });
  }
  const caughtUp = `Production caught up: it runs ${short(h.commit)} (${targetName}).`;
  if (targetSha && h.commit === targetSha) {
    lines.push(`- Current: production runs ${targetName}.`);
    return out('current', { target, ...close(caughtUp) });
  }
  if (!stable && ahead) {
    lines.push(`- Ahead: production runs a commit main-latest doesn't have (a build installed by hand); no alert.`);
    return out('ahead', { target, ...close(`Production runs ${short(h.commit)}, ahead of main-latest: closing.`) });
  }
  const from = stable ? release?.publishedAt ?? null : since;
  if (!from) {
    lines.push(`- Behind ${targetName}, for an unknown time (no build time found); no alert.`);
    return out('behind', { target });
  }
  const m = minutes(from, now);
  if (m <= BEHIND_LIMIT_MIN) {
    lines.push(`- Behind ${targetName} for ${fmtMin(m)}: within the ${BEHIND_LIMIT_MIN} min the timer needs; no alert.`);
    return out('behind', { target, ...close(`Production is updating again: on ${short(h.commit)}, the build it lacks is ${fmtMin(m)} old (under ${BEHIND_LIMIT_MIN} min). Closing.`) });
  }
  lines.push(`- **Behind ${targetName} for ${fmtMin(m)}** with the timer on (limit ${BEHIND_LIMIT_MIN} min): ${openIssue ? `issue #${openIssue.number} updated` : 'an issue is opened'}.`);
  return out('late', {
    target,
    action: openIssue ? 'update' : 'open',
    title: `Production drift: ${fmtMin(m)} behind ${targetName}`,
    body: [
      MARK,
      `Production has been behind **${targetName}** for **${fmtMin(m)}** (since ${from}) with the box's auto-update timer on.`,
      '',
      `- production: \`${short(h.commit)}\` (version ${h.version}, hub code ${short(h.hubCommit)}), channel ${h.channel}`,
      `- ${targetName}: \`${short(targetSha ?? 'unknown')}\`${stable ? '' : ` (version ${mainLatest?.version ?? 'unknown'})`}`,
      `- ${relLine}`,
      `- ${lastLine}`,
      '',
      ...advice(),
      '',
      `_Updated ${now.toISOString()} by the Drift workflow (tools/ci/drift.mjs). One issue at most: it is updated, not repeated, and closed when production catches up._`,
    ].join('\n'),
  });
}

function advice() {
  return [
    'On the box (the owner; docs/HOSTING.md): `sudo tiletrigger-update --status` shows the build, the timer and the last result;',
    '`journalctl -u tiletrigger-update -n 50` the timer\'s runs. A hub change on main waits for the owner\'s go ("deploys hub" hold).',
  ];
}

// ------------------------------------------------------------------ the run (network; not unit-tested)
async function main(argv) {
  const dry = argv.includes('--dry-run') || process.env.DRY_RUN === 'yes';
  const slug = process.env.GITHUB_REPOSITORY || 'Dsoto1/splitters';
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
  const statePath = process.env.DRIFT_STATE || '.drift-state/state.json';
  const healthUrl = process.env.DRIFT_HEALTH_URL || HEALTH_URL;
  const now = new Date();
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'drift-check', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const api = async (path, init = {}) => {
    const r = await fetch(`https://api.github.com/repos/${slug}${path}`, { ...init, headers: { ...headers, ...(init.body ? { 'Content-Type': 'application/json' } : {}) }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw Object.assign(new Error(`GitHub ${init.method ?? 'GET'} ${path}: HTTP ${r.status}`), { status: r.status });
    return r.status === 204 ? null : r.json();
  };
  const download = async (url) => {
    const r = await fetch(url, { headers: { 'User-Agent': 'drift-check' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.json();
  };
  const buildOf = async (rel) => {
    const a = rel.assets?.find((x) => x.name === 'build.json');
    return a ? download(a.browser_download_url) : null;
  };

  let health;
  try {
    const r = await fetch(healthUrl, { headers: { 'User-Agent': 'drift-check', 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) health = { error: `HTTP ${r.status}` };
    else {
      const body = await r.json().catch(() => undefined);
      health = body && typeof body === 'object' ? readHealth(body) : { error: 'not JSON' };
    }
  } catch (e) {
    health = { error: String(e?.cause?.code || e?.cause?.message || e?.message || e) };
  }

  const ml = await api('/releases/tags/main-latest');
  const mlBuild = await buildOf(ml);
  const mainLatest = { sha: pick(mlBuild?.sha, SHA), version: mlBuild?.version ?? 'unknown' };
  let release = null;
  try {
    const rel = await api('/releases/latest');
    const b = await buildOf(rel);
    release = { tag: rel.tag_name, sha: pick(b?.sha, SHA), publishedAt: rel.published_at };
  } catch (e) {
    if (e.status !== 404) throw e;
  }

  let since = null;
  let ahead = false;
  if (!health.error && SHA.test(health.commit) && mainLatest.sha && health.commit !== mainLatest.sha) {
    let newer = null;
    try {
      const c = await api(`/compare/${health.commit}...${mainLatest.sha}`);
      if (c.status === 'behind') ahead = true;
      else newer = (c.commits ?? []).map((x) => x.sha);
    } catch (e) {
      if (![404, 422].includes(e.status)) throw e; // a commit GitHub doesn't know: the oldest build kept
    }
    if (!ahead) since = pendingSince({ newer, assets: ml.assets });
  }

  let state = {};
  try {
    state = JSON.parse(readFileSync(statePath, 'utf8'));
  } catch {
    /* first run */
  }
  const open = (await api(`/issues?labels=${LABEL}&state=open&per_page=20&sort=created&direction=asc`)).filter((i) => !i.pull_request);
  const openIssue = open[0] ? { number: open[0].number } : null;
  const v = driftVerdict({ health, mainLatest, release, pendingSince: since, ahead, now, state, openIssue });

  const summary = [`### Production drift: ${v.status}`, '', ...v.lines, '', `Action: ${v.action}${v.issue ? ` (#${v.issue})` : ''}${dry ? ' (dry run: nothing written)' : ''}`, ''].join('\n');
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  if (dry) return;

  if (v.action === 'open') {
    try {
      await api('/labels', { method: 'POST', body: JSON.stringify({ name: LABEL, color: 'b60205', description: 'Production is behind its channel (tools/ci/drift.mjs)' }) });
    } catch (e) {
      if (e.status !== 422) throw e; // exists already
    }
    const i = await api('/issues', { method: 'POST', body: JSON.stringify({ title: v.title, body: v.body, labels: v.labels }) });
    console.log(`opened #${i.number}`);
  } else if (v.action === 'update') {
    await api(`/issues/${v.issue}`, { method: 'PATCH', body: JSON.stringify({ title: v.title, body: v.body }) });
  } else if (v.action === 'close') {
    await api(`/issues/${v.issue}/comments`, { method: 'POST', body: JSON.stringify({ body: v.comment }) });
    await api(`/issues/${v.issue}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed', state_reason: 'completed' }) });
  }
  mkdirSync(dirname(statePath), { recursive: true });
  writeFileSync(statePath, JSON.stringify(v.state));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`drift: ${e.message}`);
    process.exit(1);
  });
}
