import { spawn, type ChildProcess } from 'node:child_process';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

/**
 * The real hub process (src/hub.ts, as `pnpm hub` and the box's service run it), not its handlers in this process:
 * started on a throwaway profiles directory with sign-in on against a fake key set (test/fixtures/fakeJwks.mjs, a
 * preload that answers the pool's JWKS URL), sent a match and a host's standings over HTTP, stopped with SIGTERM
 * (systemd's stop on an update) and started again on the same directory. The match must still be on the profile,
 * and the standings too: their write waits ~2 s (profiles.ts save(soon)), so only the SIGTERM handler's flush can
 * have written them before the process exited.
 */

const HUB = fileURLToPath(new URL('../src/hub.ts', import.meta.url));
const PRELOAD = pathToFileURL(fileURLToPath(new URL('./fixtures/fakeJwks.mjs', import.meta.url))).href;
const SERVER_DIR = fileURLToPath(new URL('..', import.meta.url));
const POOL = 'us-east-1_TestPool1';
const CLIENT = 'client123';
const ISS = `https://cognito-idp.us-east-1.amazonaws.com/${POOL}`;

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const JWKS = JSON.stringify({ keys: [{ ...(publicKey.export({ format: 'jwk' }) as object), kid: 'k1', alg: 'RS256', use: 'sig' }] });
/** An ID token for `sub`, signed with the fake pool's key. */
function token(sub: string): string {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const h = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'k1' })).toString('base64url');
  const p = Buffer.from(JSON.stringify({ sub, iss: ISS, aud: CLIENT, token_use: 'id', exp, iat: exp - 3600 })).toString('base64url');
  return `${h}.${p}.${createSign('RSA-SHA256').update(`${h}.${p}`).sign(privateKey).toString('base64url')}`;
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => resolve(port));
    });
  });

interface Hub {
  child: ChildProcess;
  base: string;
  exited: Promise<{ code: number | null; signal: NodeJS.Signals | null; at: number }>;
  output: () => string;
}
const started: Hub[] = [];
const dirs: string[] = [];

/** Starts src/hub.ts on `profiles` and waits for it to say it's listening. */
async function startHub(profiles: string): Promise<Hub> {
  const port = await freePort();
  const child = spawn(process.execPath, ['--import', 'tsx', '--import', PRELOAD, HUB], {
    cwd: SERVER_DIR,
    env: {
      PATH: process.env.PATH ?? '',
      HOME: process.env.HOME ?? '',
      PORT: String(port),
      HOST: '127.0.0.1',
      LAN_DISCOVERY: '0',
      PROFILES_DIR: profiles,
      SITE_DIR: join(profiles, '..', 'site'),
      COGNITO_USER_POOL_ID: POOL,
      COGNITO_APP_CLIENT_ID: CLIENT,
      FAKE_JWKS_URL: `${ISS}/.well-known/jwks.json`,
      FAKE_JWKS: JWKS,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout!.on('data', (d: Buffer) => (out += d.toString()));
  child.stderr!.on('data', (d: Buffer) => (out += d.toString()));
  const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null; at: number }>((resolve) => child.once('exit', (code, signal) => resolve({ code, signal, at: Date.now() })));
  const hub = { child, base: `http://127.0.0.1:${port}`, exited, output: () => out };
  started.push(hub);
  // Listening: its start line, then a health check answers.
  const deadline = Date.now() + 60_000;
  while (!out.includes('Tile Trigger hub on')) {
    if (child.exitCode !== null || Date.now() > deadline) throw new Error(`the hub did not start:\n${out}`);
    await Promise.race([new Promise((r) => child.stdout!.once('data', r)), exited]);
  }
  const health = await fetch(`${hub.base}/api/v1/health`);
  expect(await health.json()).toEqual({ ok: true, auth: true });
  return hub;
}

/** Stops a hub as systemd does (SIGTERM) and waits for it to exit. */
async function stopHub(hub: Hub) {
  hub.child.kill('SIGTERM');
  return hub.exited;
}

afterEach(async () => {
  for (const h of started.splice(0)) {
    if (h.child.exitCode === null && h.child.signalCode === null) {
      h.child.kill('SIGKILL');
      await h.exited;
    }
  }
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const call = async (hub: Hub, path: string, sub: string, body?: unknown) => {
  const res = await fetch(`${hub.base}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token(sub)}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};

describe('the hub process (src/hub.ts): a stop and a start keep what players sent', () => {
  it('a match and a host\'s standings sent just before SIGTERM are on the profile after a restart (the stop flushes)', async () => {
    const root = mkdtempSync(join(tmpdir(), 'tt-hub-process-'));
    dirs.push(root);
    const profiles = join(root, 'profiles');
    const first = await startHub(profiles);
    // A ticket for a game (the player joins Hana's game ABCD23): the hub notes it, so Hana's standings may vouch for them.
    const ticket = await call(first, '/api/v1/ticket?code=ABCD23', 'player-1');
    expect(ticket.status).toBe(200);
    // The player's own match summary (answered once on disk: SV09).
    const summary = { id: 'm-hub-process-1', mode: 'core.tdm', result: 'win', kills: 12, deaths: 5, shots: 300, hits: 90, headshots: 3, bestStreak: 4, seconds: 600, weaponKills: { 'core.rifle': 9 } };
    const match = await call(first, '/api/v1/profile/match', 'player-1', summary);
    expect(match.status).toBe(200);
    expect(match.body.career).toMatchObject({ matches: 1, wins: 1, kills: 12 });
    // The host's end-of-match standings: counted now, written ~2 s later (or by the stop's flush).
    const vouch = await call(first, '/api/v1/profile/vouch', 'host-1', { code: 'ABCD23', mode: 'core.tdm', lines: [{ sub: 'player-1', result: 'win', kills: 7, deaths: 3, seconds: 45 }] });
    expect(vouch).toEqual({ status: 200, body: { counted: 1 } });
    const sentAt = Date.now();
    const stop = await stopHub(first);
    // It stopped cleanly through its handler (exit 0, not killed by the signal), before the 2 s write was due.
    expect(stop, first.output()).toMatchObject({ code: 0, signal: null });
    expect(stop.at - sentAt).toBeLessThan(2000);
    const onDisk = JSON.parse(readFileSync(join(profiles, 'profiles.json'), 'utf8')) as Record<string, { career?: { matches?: number }; vouched?: { matches?: number }; receipts?: string[] }>;
    expect(onDisk['player-1']?.career?.matches).toBe(1);
    expect(onDisk['player-1']?.vouched?.matches).toBe(1);
    // Started again on the same directory: the profile kept the match and the standings, and the match isn't taken twice.
    const second = await startHub(profiles);
    const profile = await call(second, '/api/v1/profile', 'player-1');
    expect(profile.status).toBe(200);
    expect(profile.body.career).toMatchObject({ matches: 1, wins: 1, kills: 12, deaths: 5 });
    expect(profile.body.vouched).toEqual({ matches: 1, wins: 1, kills: 7, deaths: 3, seconds: 45 });
    const again = await call(second, '/api/v1/profile/match', 'player-1', summary);
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ duplicate: true, career: expect.objectContaining({ matches: 1 }) });
    const end = await stopHub(second);
    expect(end).toMatchObject({ code: 0, signal: null });
  }, 120_000);
});
