/**
 * Chromium's own log of everything it asked for (--log-net-log), workers included. Kept outside the kit.
 * `byPages`: what a page or worker asked for (or a page opened by hand). `own`: what the browser asked for by itself, as
 * it does at every start (its account list, a spelling dictionary); a page has no part in that.
 */
import fs from 'node:fs';
export function readNetlog(file) {
  const byPages = new Set();
  const own = new Set();
  let requests = 0;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    // One event a line; a log cut off mid-line loses only that line.
    if (!line.includes('"initiator"')) continue;
    let p;
    try {
      p = JSON.parse(line.trim().replace(/,$/, '')).params;
    } catch {
      continue;
    }
    if (typeof p?.url !== 'string' || !/^(https?|wss?):/.test(p.url)) continue;
    requests++;
    const local = new URL(p.url).hostname === '127.0.0.1';
    (p.initiator === 'not an origin' && !local ? own : byPages).add(p.url);
  }
  return { requests, byPages, own };
}
/** The paths asked of each of three ports in a row (start page, today, b1), and whatever pages asked of anywhere else. */
export function sorted(log, port) {
  const out = { today: new Set(), b1: new Set(), start: new Set(), elsewhere: new Set() };
  for (const url of log.byPages) {
    const u = new URL(url);
    const at = u.hostname === '127.0.0.1' ? ['start', 'today', 'b1'][+u.port - port] : undefined;
    if (at) out[at].add(u.pathname);
    else out.elsewhere.add(url);
  }
  return { ...Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v].sort()])), browserOwn: [...log.own] };
}
