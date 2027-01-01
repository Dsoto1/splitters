import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { GAME_MODES, KeyedLimiter, MAX_PLAYER_SLOTS, isMapId, mapNow, parseRuleValue, ruleSpec } from '@tiletrigger/shared';
import { BOTSET_MAX_TEXT, ConfigError, parseConfig, type HostConfig } from './config.ts';
import type { BanList } from './bans.ts';
import type { Supervisor } from './supervisor.ts';
import { launcherCsp, launcherPage, type LauncherInfo, type LogBuffer } from './launcher.ts';

/**
 * The Host Service's control API, for the site's /host page: on 127.0.0.1
 * only (never a public interface: nothing on the internet can reach it, and
 * no port forwarding is involved), and only for the owner's own pages:
 *  - an Origin allow-list (https://trigger.toshiroplay.com, plus localhost
 *    pages for development); CORS answers name that origin, never "*";
 *  - the Host header must be the loopback address (no DNS rebinding);
 *  - every command needs the pairing token, a random secret made on first
 *    run and kept in this computer's user profile (state.ts). The service
 *    opens /host with it in the address's #fragment (never sent to any
 *    server), and the page keeps it in its own storage.
 * The command set is closed (MULTIPLAYER_SECURITY.md SEC-HOST-002): status,
 * start with a validated config, stop, restart, quit, and two live settings
 * of a running match (one match rule, the next-map vote). No paths, URLs or
 * shell text: a map is one of our suite's IDs, the hub is the service's own.
 *
 * It also serves the launcher (launcher.ts) at `/`: the service's own page,
 * with the console's log (`/api/log`) and command line (`/api/console`, the
 * console window's commands, parsed and checked the same way). Those two
 * answer only that page (its own origin on this port) with the pairing key,
 * never the site's /host page.
 */

export const DEFAULT_CONTROL_PORT = 7797;
export const SERVICE_ID = 'tiletrigger-host';
export const DEFAULT_ALLOWED_ORIGINS = ['https://trigger.toshiroplay.com'];
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;
const MAX_BODY = 8192;

export interface ControlOptions {
  port: number;
  token: string;
  supervisor: Supervisor;
  /** The service's settings: what a start request may change is applied on top (the hub never changes). */
  base: HostConfig;
  /** Our suite (map IDs a start request may name). */
  suite: ReadonlySet<string>;
  /** Extra page origins allowed (HOST_ALLOWED_ORIGINS), besides the official site and localhost. */
  origins?: readonly string[];
  version: string;
  /** Remember the settings and whether it runs (state.ts), so a relaunch restores it. */
  persist(config: HostConfig | null, running: boolean): void;
  quit(): void;
  log?: (line: string) => void;
  /** The ban list (shown on /host; unban from there). */
  bans?: BanList;
  /** The launcher page, its console log, and running a console line from it. */
  launcher?: LauncherInfo & { logs: LogBuffer; run(line: string): Promise<void> };
}

/** The longest console line the launcher may send. */
export const MAX_CONSOLE_LINE = 3000;

/** Whether a request comes from the launcher page itself (served from this port), or from no page at all. */
export function ownPage(origin: string | undefined, port: number): boolean {
  return origin === undefined || [`http://127.0.0.1:${port}`, `http://localhost:${port}`, `http://[::1]:${port}`].includes(origin);
}

/** Whether a page at `origin` may use the API (no Origin header: not a browser page, e.g. curl with the token). */
export function originAllowed(origin: string | undefined, extra: readonly string[] = []): boolean {
  if (origin === undefined) return true;
  return DEFAULT_ALLOWED_ORIGINS.includes(origin) || extra.includes(origin) || LOCAL_ORIGIN.test(origin);
}

const tokenMatches = (a: string, b: string) => {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
};

/** What a start request may set (all checked; anything else in the body is refused). */
const START_KEYS = new Set(['map', 'mode', 'botFill', 'maxPlayers', 'botDifficulty', 'name', 'hostName', 'visibility', 'adminToken', 'joinCode', 'leaders', 'botTakeBack', 'afkSeconds', 'idleKickMinutes', 'rotation', 'rotationShuffle', 'mapVote', 'botSet', 'rules', 'motd']);

/** A start request's settings on top of the service's own (throws ConfigError with a message for the page). */
export function startConfig(body: unknown, base: HostConfig, suite: ReadonlySet<string>): HostConfig {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new ConfigError('send the settings as a JSON object');
  const o = { ...(body as Record<string, unknown>) };
  for (const k of Object.keys(o)) if (!START_KEYS.has(k)) throw new ConfigError(`unknown setting "${k}"`);
  // Empty clears a setting: the map's own mode, a random join code. (An empty admin token keeps the current one.)
  const clear = ['mode', 'joinCode'].filter((k) => o[k] === '');
  for (const k of [...clear, ...(o.adminToken === '' ? ['adminToken'] : [])]) delete o[k];
  // A suite map by ID only: never a file path from a page. (An older page may name one whose place another took.)
  if (typeof o.map === 'string') o.map = mapNow(o.map);
  if (o.map !== undefined && !(typeof o.map === 'string' && isMapId(o.map) && suite.has(o.map))) throw new ConfigError('map must be one of the game\'s maps');
  if (o.mode !== undefined && !(typeof o.mode === 'string' && (GAME_MODES as readonly string[]).includes(o.mode))) throw new ConfigError('unknown mode');
  for (const k of ['name', 'hostName', 'adminToken', 'joinCode']) if (o[k] !== undefined && (typeof o[k] !== 'string' || (o[k] as string).length > 64)) throw new ConfigError(`${k} must be text (at most 64 characters)`);
  for (const k of ['botFill', 'maxPlayers', 'afkSeconds', 'idleKickMinutes']) if (o[k] !== undefined && typeof o[k] !== 'number') throw new ConfigError(`${k} must be a number`);
  // The rotation: a list of "map:mode" / "preset:<name>" items (parseConfig checks their form; the match, the maps).
  if (o.rotation !== undefined && !(Array.isArray(o.rotation) && o.rotation.length <= 40 && o.rotation.every((x) => typeof x === 'string' && x.length <= 70))) throw new ConfigError('rotation must be a list of map:mode items');
  if (o.rotationShuffle !== undefined && typeof o.rotationShuffle !== 'boolean') throw new ConfigError('rotationShuffle must be true or false');
  if (o.mapVote !== undefined && typeof o.mapVote !== 'boolean') throw new ConfigError('mapVote must be true or false');
  // The bot set: a built-in set's name or the text form ("Name, look, skill; …"); never a file from a page.
  if (o.botSet !== undefined && !(typeof o.botSet === 'string' && o.botSet.length <= BOTSET_MAX_TEXT && !o.botSet.trim().endsWith('.json'))) throw new ConfigError('botSet must be a bot set\'s name or a list of bots');
  if (o.botSet === '') o.botSet = undefined;
  // The match rules: an object of rules (parseConfig checks every one); the join message: text.
  if (o.rules !== undefined && (typeof o.rules !== 'object' || o.rules === null || Array.isArray(o.rules) || JSON.stringify(o.rules).length > 4000)) throw new ConfigError('rules must be an object of match rules');
  if (o.motd !== undefined && (typeof o.motd !== 'string' || o.motd.length > 200)) throw new ConfigError('motd must be text (at most 200 characters)');
  if (o.motd === '') o.motd = undefined;
  const merged: Record<string, unknown> = { ...base, playlist: undefined, ...o };
  for (const k of clear) delete merged[k];
  if (merged.leaders === true) merged.leaders = 'on';
  const c = parseConfig(merged);
  if (c.botFill > MAX_PLAYER_SLOTS) throw new ConfigError('too many players');
  return { ...c, hub: base.hub, map: (o.map as string | undefined) ?? (isMapId(base.map) ? mapNow(base.map) : 'frost_basin') };
}

/**
 * A live setting from the site's /host page as the console command it is (commands.ts): `rules [map] <rule> <value>`
 * or `rotation vote on|off`. Only a known rule with a valid value, never text the console would read otherwise.
 */
export function liveArgs(path: '/api/rules' | '/api/vote' | string, body: unknown): string[] {
  const b = (typeof body === 'object' && body !== null ? body : {}) as { key?: unknown; value?: unknown; map?: unknown; on?: unknown };
  if (path === '/api/vote') {
    if (typeof b.on !== 'boolean') throw new ConfigError('on must be true or false');
    return ['rotation', 'vote', b.on ? 'on' : 'off'];
  }
  const spec = typeof b.key === 'string' ? ruleSpec(b.key) : undefined;
  if (!spec) throw new ConfigError('key must be a match rule');
  if (b.map !== undefined && typeof b.map !== 'boolean') throw new ConfigError('map must be true or false');
  let word = 'default';
  if (b.value !== null && b.value !== undefined && b.value !== 'default') {
    const v = parseRuleValue(spec, b.value);
    if (!v.ok) throw new ConfigError(v.error);
    word = spec.type.kind === 'bool' ? (v.value ? 'on' : 'off') : Array.isArray(v.value) ? (v.value.join(', ') || 'default') : String(v.value);
  }
  return ['rules', ...(b.map ? ['map'] : []), spec.key, ...word.split(' ')];
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const parts: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new ConfigError('request too large'));
        req.destroy();
      } else parts.push(c);
    });
    req.on('end', () => {
      try {
        resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {});
      } catch {
        reject(new ConfigError('send JSON'));
      }
    });
    req.on('error', reject);
  });
}

export async function startControl(o: ControlOptions): Promise<{ port: number; server: Server; close(): Promise<void> }> {
  const limiter = new KeyedLimiter({ perMinute: 240, burst: 60 });
  const commands = new KeyedLimiter({ perMinute: 20, burst: 10 });
  const badTokens = new KeyedLimiter({ perMinute: 10, burst: 10 });
  const consoleLines = new KeyedLimiter({ perMinute: 120, burst: 30 });
  let port = o.port;
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const origin = req.headers.origin;
    const send = (status: number, body?: unknown) => {
      res.statusCode = status;
      res.setHeader('Cache-Control', 'no-store');
      if (body === undefined) return void res.end();
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(body));
    };
    // Only this computer's loopback name (a page on another site that resolves its own name to 127.0.0.1 is refused).
    const host = String(req.headers.host ?? '');
    if (!new RegExp(`^(127\\.0\\.0\\.1|localhost|\\[::1\\]):${port}$`).test(host)) return send(421, { error: 'wrong host' });
    if (!originAllowed(origin, o.origins)) return send(403, { error: 'this page may not control the Host Service' });
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      // Chrome asks before a public page reaches this computer (Private Network Access).
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') return send(204);
    const url = new URL(req.url ?? '/', 'http://local');
    const path = url.pathname;
    // The launcher page: static (the key arrives in the address's #fragment), never framed, its own script only.
    if (o.launcher && req.method === 'GET' && (path === '/' || path === '/index.html')) {
      const nonce = randomBytes(16).toString('base64');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Security-Policy', launcherCsp(nonce, o.launcher.site));
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      return void res.end(launcherPage(o.launcher, nonce));
    }
    if (path === '/api/log' && o.launcher && !limiter.allow('log')) return send(429, { error: 'slow down' });
    if (path !== '/api/log' && !limiter.allow('all')) return send(429, { error: 'slow down' });
    const auth = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
    const paired = !!auth && tokenMatches(auth, o.token);
    // Discovery: that the service runs, and whether this page holds the pairing token. Nothing else without it.
    if (path === '/api/ping' && req.method === 'GET') return send(200, { service: SERVICE_ID, version: o.version, paired });
    if (!paired) {
      if (auth && !badTokens.allow('all')) return send(429, { error: 'too many wrong tokens' });
      return send(401, { error: 'not paired: open /host from the link the Host Service shows (it carries the pairing token)' });
    }
    const sup = o.supervisor;
    if (path === '/api/status' && req.method === 'GET') {
      const s = sup.status();
      const { adminToken: _a, ...config } = s.config ?? ({} as HostConfig);
      return send(200, { ...s, config: s.config ? { ...config, adminTokenSet: !!s.config.adminToken } : null, version: o.version, bans: o.bans?.list().map((b) => ({ id: b.id, name: b.name, account: !!b.sub, until: b.until, reason: b.reason })) ?? [] });
    }
    // The launcher's own: the console log and command line (its page only, not the site's).
    if (path === '/api/log' || path === '/api/console') {
      if (!o.launcher || !ownPage(origin, port)) return send(403, { error: 'only the launcher page uses the console' });
      if (path === '/api/log' && req.method === 'GET') {
        const after = Number(url.searchParams.get('after') ?? 0);
        return send(200, o.launcher.logs.since(Number.isFinite(after) && after >= 0 ? Math.floor(after) : 0));
      }
      if (path === '/api/console' && req.method === 'POST') {
        if (!consoleLines.allow('all')) return send(429, { error: 'slow down' });
        const launcher = o.launcher;
        return void readJson(req).then(
          async (b) => {
            const line = (b as { line?: unknown }).line;
            if (typeof line !== 'string' || !line.trim() || line.length > MAX_CONSOLE_LINE) throw new ConfigError(`send a command line (at most ${MAX_CONSOLE_LINE} characters)`);
            await launcher.run(line.replace(/[\u0000-\u001f\u007f]/g, ' '));
            send(200, { ok: true });
          },
        ).catch((e: Error) => send(e instanceof ConfigError ? 400 : 500, { error: e.message.slice(0, 200) }));
      }
      return send(404, { error: 'not found' });
    }
    if (req.method !== 'POST') return send(404, { error: 'not found' });
    if (!commands.allow('all')) return send(429, { error: 'slow down' });
    void (async () => {
      try {
        if (path === '/api/start') {
          // On top of the settings it runs with now (the admin token stays unless a new one is given); the hub is the service's.
          const config = { ...startConfig(await readJson(req), sup.config ?? o.base, o.suite), hub: o.base.hub };
          await sup.start(config);
          o.persist(config, true);
          o.log?.(`start from /host: ${config.map}, ${config.botFill} players and bots`);
          return send(202, { ok: true });
        }
        if (path === '/api/stop') {
          await sup.stop();
          o.persist(sup.config, false);
          return send(200, { ok: true });
        }
        if (path === '/api/restart') {
          await sup.restart();
          o.persist(sup.config, true);
          return send(202, { ok: true });
        }
        if (path === '/api/kick' || path === '/api/ban') {
          const b = (await readJson(req)) as { slot?: unknown; minutes?: unknown; reason?: unknown };
          if (!(typeof b.slot === 'number' && Number.isInteger(b.slot) && b.slot >= 0 && b.slot < 1000)) throw new ConfigError('slot must be a player id');
          const minutes = typeof b.minutes === 'number' && Number.isInteger(b.minutes) && b.minutes > 0 && b.minutes <= 525_600 ? b.minutes : 0;
          const reason = typeof b.reason === 'string' ? b.reason.replace(/[\u0000-\u001f]/g, '').slice(0, 80) : '';
          const args = [`#${b.slot}`, ...(path === '/api/ban' && minutes ? [`${minutes}m`] : []), ...(reason ? [reason] : [])];
          const text = await sup.command(path === '/api/kick' ? 'kick' : 'ban', args, args.join(' '));
          o.log?.(`/host: ${text}`);
          return send(/^(kicked|banned)/.test(text) ? 200 : 400, { ok: /^(kicked|banned)/.test(text), text });
        }
        // A running match's settings, live (the launcher's Match rules and Rotation cards do the same through the console):
        // one rule (a known rule, its value checked; null: back to the default), or the next-map vote on or off.
        if (path === '/api/rules' || path === '/api/vote') {
          if (sup.state !== 'running') throw new ConfigError('the server is not running: these go with Start');
          const args = liveArgs(path, await readJson(req));
          const text = await sup.command(args[0]!, args.slice(1), args.slice(1).join(' '));
          const ok = !/^(refused|usage|no rule|the server is|no answer)/.test(text);
          o.log?.(`/host: ${text.split('\n')[0]}`);
          return send(ok ? 200 : 400, { ok, text });
        }
        if (path === '/api/unban') {
          const b = (await readJson(req)) as { id?: unknown };
          if (typeof b.id !== 'string' || !/^[a-f0-9]{6}$/.test(b.id)) throw new ConfigError('id must be a ban id');
          return send(200, { ok: true, removed: o.bans?.remove(b.id) ?? 0 });
        }
        if (path === '/api/quit') {
          send(200, { ok: true });
          return o.quit();
        }
        send(404, { error: 'not found' });
      } catch (e) {
        send(e instanceof ConfigError ? 400 : 500, { error: (e as Error).message.slice(0, 200) });
      }
    })();
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    // Loopback only, never 0.0.0.0.
    server.listen(o.port, '127.0.0.1', () => resolve());
  });
  port = (server.address() as AddressInfo).port;
  return { port, server, close: () => new Promise<void>((r) => server.close(() => r())) };
}
