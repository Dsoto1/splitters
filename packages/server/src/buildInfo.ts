import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * What the hub says about its own build in /lobby/health (GR-A2, the production drift check: tools/ci/drift.mjs and
 * .github/workflows/drift.yml read it). Everything comes from files the box already keeps, read-only:
 *   - commit, version: build.json beside the site the hub serves (SITE_DIR = <site root>/current/site, a link to
 *     releases/<sha>/site; tiletrigger-update copies CI's build.json to releases/<sha>/build.json),
 *   - hubCommit: <site root>/state/hub.sha (the code the hub was last started or switched to),
 *   - lastUpdate, lastCheck: <site root>/state/last-update.json and last-check (written by tiletrigger-update),
 *   - autoUpdate: the timer is enabled when systemd's timers.target.wants link exists (what `systemctl enable`
 *     makes), off when only the unit (or nothing) is installed, unknown without a systemd folder,
 *   - channel: AUTO_CHANNEL in /etc/tiletrigger-update.conf (main when the file names none).
 * Nothing here throws: a missing, unreadable or odd value is "unknown" (or null for times).
 */
export interface BuildInfo {
  commit: string;
  hubCommit: string;
  version: string;
  autoUpdate: 'on' | 'off' | 'unknown';
  channel: 'main' | 'stable' | 'unknown';
  lastUpdate: { result: 'ok' | 'failed' | 'error' | 'unknown'; at: string | null; commit: string | null };
  lastCheck: string | null;
}

export interface BuildPaths {
  /** The site the hub serves (SITE_DIR). */
  siteDir: string;
  /** systemd's unit folder (/etc/systemd/system). */
  systemdDir: string;
  /** The updater's settings (/etc/tiletrigger-update.conf). */
  updateConf: string;
}

export const UNKNOWN_BUILD: BuildInfo = Object.freeze({
  commit: 'unknown',
  hubCommit: 'unknown',
  version: 'unknown',
  autoUpdate: 'unknown',
  channel: 'unknown',
  lastUpdate: Object.freeze({ result: 'unknown', at: null, commit: null }),
  lastCheck: null,
}) as BuildInfo;

const SHA = /^[0-9a-f]{40}$/;
const VERSION = /^\d+\.\d+\.\d+(?:[-+.][0-9A-Za-z.-]+)?$/;
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/;
const TIMER = 'tiletrigger-update.timer';

const read = (path: string): string | null => {
  try {
    return readFileSync(path, 'utf8').slice(0, 64 * 1024);
  } catch {
    return null;
  }
};
const readJson = (path: string): Record<string, unknown> | null => {
  try {
    const v: unknown = JSON.parse(read(path) ?? '');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};
const pick = (v: unknown, re: RegExp): string | null => (typeof v === 'string' && re.test(v.trim()) ? v.trim() : null);

export function readBuildInfo(p: BuildPaths): BuildInfo {
  try {
    let release: string | null = null;
    try {
      release = dirname(realpathSync(p.siteDir)); // releases/<sha>
    } catch {
      /* no site */
    }
    const root = dirname(dirname(p.siteDir)); // <site root>, from <site root>/current/site
    const state = join(root, 'state');
    const build = release ? readJson(join(release, 'build.json')) : null;
    const last = readJson(join(state, 'last-update.json'));
    const result = typeof last?.result === 'string' && ['ok', 'failed', 'error'].includes(last.result) ? (last.result as BuildInfo['lastUpdate']['result']) : 'unknown';
    const lastUpdate =
      result === 'unknown' ? { ...UNKNOWN_BUILD.lastUpdate } : { result, at: pick(last?.at, TIME), commit: pick(last?.commit, SHA) };
    let autoUpdate: BuildInfo['autoUpdate'] = 'unknown';
    if (existsSync(join(p.systemdDir, 'timers.target.wants', TIMER))) autoUpdate = 'on';
    else if (existsSync(p.systemdDir)) autoUpdate = 'off';
    const conf = read(p.updateConf);
    let channel: BuildInfo['channel'] = 'unknown';
    if (conf !== null) {
      const m = /^\s*AUTO_CHANNEL=["']?([^"'\s]*)["']?\s*$/m.exec(conf);
      const c = m ? m[1] : 'main';
      channel = c === 'main' || c === 'stable' ? c : 'unknown';
    }
    return {
      commit: pick(build?.sha, SHA) ?? 'unknown',
      hubCommit: pick(read(join(state, 'hub.sha')), SHA) ?? 'unknown',
      version: pick(build?.version, VERSION) ?? 'unknown',
      autoUpdate,
      channel,
      lastUpdate,
      lastCheck: pick(read(join(state, 'last-check')), TIME),
    };
  } catch {
    return { ...UNKNOWN_BUILD, lastUpdate: { ...UNKNOWN_BUILD.lastUpdate } };
  }
}

/** readBuildInfo, read again at most every ttlMs (health checks are frequent; the files change on an update). */
export function buildInfoSource(p: BuildPaths, o: { ttlMs?: number; now?: () => number } = {}): () => BuildInfo {
  const ttl = o.ttlMs ?? 30_000;
  const now = o.now ?? Date.now;
  let at = -Infinity;
  let info = UNKNOWN_BUILD;
  return () => {
    if (now() - at >= ttl) {
      info = readBuildInfo(p);
      at = now();
    }
    return info;
  };
}
