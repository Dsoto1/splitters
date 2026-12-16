// What /lobby/health says about the hub's own build (buildInfo.ts): read from the files the box's updater keeps
// (infra/tiletrigger-update.sh), anything missing or unreadable reported as "unknown", never an error.
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildInfoSource, readBuildInfo, UNKNOWN_BUILD } from '../src/buildInfo.ts';
import { LobbyStore, lobbyHandler } from '../src/lobby.ts';

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0)) f();
});

const SHA = 'a'.repeat(40);
const OLD = 'b'.repeat(40);

/** A box laid out as host-setup.sh and tiletrigger-update make it, under a temporary root. */
function box(o: { build?: string | null; hub?: string; last?: string; check?: string; timer?: 'on' | 'off' | 'none'; conf?: string } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tt-buildinfo-'));
  cleanup.push(() => rmSync(root, { recursive: true, force: true }));
  const site = join(root, 'site');
  mkdirSync(join(site, 'releases', SHA, 'site'), { recursive: true });
  mkdirSync(join(site, 'state'), { recursive: true });
  if (o.build !== null) writeFileSync(join(site, 'releases', SHA, 'build.json'), o.build ?? JSON.stringify({ name: 'tiletrigger-client', sha: SHA, version: '0.11.0' }));
  symlinkSync(join('releases', SHA), join(site, 'current.new'));
  renameSync(join(site, 'current.new'), join(site, 'current'));
  if (o.hub !== undefined) writeFileSync(join(site, 'state', 'hub.sha'), o.hub);
  if (o.last !== undefined) writeFileSync(join(site, 'state', 'last-update.json'), o.last);
  if (o.check !== undefined) writeFileSync(join(site, 'state', 'last-check'), o.check);
  const units = join(root, 'systemd');
  mkdirSync(join(units, 'timers.target.wants'), { recursive: true });
  if (o.timer !== 'none') writeFileSync(join(units, 'tiletrigger-update.timer'), '[Timer]\n');
  if (o.timer === 'on') symlinkSync(join(units, 'tiletrigger-update.timer'), join(units, 'timers.target.wants', 'tiletrigger-update.timer'));
  const conf = join(root, 'tiletrigger-update.conf');
  if (o.conf !== undefined) writeFileSync(conf, o.conf);
  return { siteDir: join(site, 'current', 'site'), systemdDir: units, updateConf: conf };
}

describe('the build the hub reports', () => {
  it('reads the commit, version, timer, channel and last update from the box', () => {
    const paths = box({
      hub: `${SHA}\n`,
      timer: 'on',
      conf: '# managed\nAPP=/opt/x\nAUTO_CHANNEL=stable\n',
      last: JSON.stringify({ result: 'ok', at: '2026-12-16T10:00:00Z', commit: SHA, source: 'main-latest' }),
      check: '2026-12-16T11:00:00Z\n',
    });
    expect(readBuildInfo(paths)).toEqual({
      commit: SHA,
      hubCommit: SHA,
      version: '0.11.0',
      autoUpdate: 'on',
      channel: 'stable',
      lastUpdate: { result: 'ok', at: '2026-12-16T10:00:00Z', commit: SHA },
      lastCheck: '2026-12-16T11:00:00Z',
    });
  });

  it('timer installed but not enabled is off, never installed is off, no systemd folder is unknown', () => {
    expect(readBuildInfo(box({ timer: 'off' })).autoUpdate).toBe('off');
    expect(readBuildInfo(box({ timer: 'none' })).autoUpdate).toBe('off');
    expect(readBuildInfo({ ...box(), systemdDir: '/nonexistent/systemd' }).autoUpdate).toBe('unknown');
  });

  it('the channel defaults to main (the updater\'s default) when the settings file names none', () => {
    expect(readBuildInfo(box({ conf: 'APP=/opt/x\n' })).channel).toBe('main');
    expect(readBuildInfo(box({ conf: 'AUTO_CHANNEL=nightly\n' })).channel).toBe('unknown');
    expect(readBuildInfo(box()).channel).toBe('unknown'); // no settings file: not a box we know
  });

  it('a failed last update is reported with its commit', () => {
    const info = readBuildInfo(box({ last: JSON.stringify({ result: 'failed', at: '2026-12-16T10:00:00Z', commit: OLD }) }));
    expect(info.lastUpdate).toEqual({ result: 'failed', at: '2026-12-16T10:00:00Z', commit: OLD });
  });

  it('anything missing, garbled or odd reads as unknown, never an error', () => {
    const info = readBuildInfo(box({ build: '{not json', hub: 'nonsense', last: '[1,2', check: 'yesterday' }));
    expect(info).toMatchObject({ commit: 'unknown', hubCommit: 'unknown', version: 'unknown', lastCheck: null, lastUpdate: { result: 'unknown', at: null, commit: null } });
    expect(readBuildInfo(box({ build: null })).commit).toBe('unknown');
    expect(readBuildInfo(box({ last: JSON.stringify({ result: 'rm -rf', at: 7, commit: 'x' }) })).lastUpdate).toEqual({ result: 'unknown', at: null, commit: null });
    expect(readBuildInfo({ siteDir: '/nonexistent/current/site', systemdDir: '/nonexistent', updateConf: '/nonexistent' })).toEqual(UNKNOWN_BUILD);
  });

  it('caches for a while, so health checks never touch the disk on every request', () => {
    const paths = box({ hub: SHA });
    let t = 0;
    const get = buildInfoSource(paths, { ttlMs: 30_000, now: () => t });
    expect(get().hubCommit).toBe(SHA);
    writeFileSync(join(paths.siteDir, '..', '..', '..', 'state', 'hub.sha'), OLD);
    t = 10_000;
    expect(get().hubCommit).toBe(SHA);
    t = 31_000;
    expect(get().hubCommit).toBe(OLD);
  });
});

describe('/lobby/health', () => {
  async function health(o: Parameters<typeof lobbyHandler>[1]): Promise<Record<string, unknown>> {
    const lobby = lobbyHandler(new LobbyStore(() => 0), o);
    const http: Server = createServer((req, res) => void lobby(req, res, () => res.end()));
    cleanup.push(() => http.close());
    await new Promise<void>((r) => http.listen(0, '127.0.0.1', () => r()));
    const port = (http.address() as AddressInfo).port;
    return new Promise((resolve, reject) => {
      request({ host: '127.0.0.1', port, path: '/lobby/health' }, (res) => {
        let body = '';
        res.on('data', (c: Buffer) => (body += c.toString()));
        res.on('end', () => resolve(JSON.parse(body) as Record<string, unknown>));
      })
        .on('error', reject)
        .end();
    });
  }

  it('keeps its old fields and adds the build', async () => {
    const body = await health({ build: () => readBuildInfo(box({ hub: SHA, timer: 'off', conf: 'AUTO_CHANNEL=main\n' })) });
    expect(body).toMatchObject({ ok: true, games: 0, relay: null, commit: SHA, version: '0.11.0', autoUpdate: 'off', channel: 'main' });
  });

  it('without a build source (a dev hub), or one that throws, every build field is unknown', async () => {
    expect(await health({})).toEqual({ ok: true, games: 0, relay: null, ...UNKNOWN_BUILD });
    expect(
      await health({
        build: () => {
          throw new Error('disk gone');
        },
      }),
    ).toEqual({ ok: true, games: 0, relay: null, ...UNKNOWN_BUILD });
  });
});
