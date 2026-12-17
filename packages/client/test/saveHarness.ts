/**
 * A test bench for player saves (docs/SAVE_INTEGRITY.md): simulated devices (each its own map-backed localStorage,
 * with storage events between its tabs), tabs (each its own fresh copy of the client modules and a synthetic signed-in
 * account) and a real hub (packages/server ProfileStore + profileHandler in a temp dir, its profile calls routed in
 * memory, normal rate limits, one address). Requests can be held after the hub handled them, or fail before it.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, vi } from 'vitest';
import type { MatchSummary } from '@tiletrigger/shared';
import { ProfileStore, profileHandler } from '../../server/src/profiles.ts';

type Listener = (e: { key: string | null; newValue: string | null; oldValue: string | null }) => void;

export class Device {
  readonly data = new Map<string, string>();
  readonly listeners: { tab: Tab; fn: Listener }[] = [];
  /** Set to make writes throw (a full or blocked storage): every one, or those whose key it says. */
  failWrites: boolean | ((key: string) => boolean) = false;
  private changed(key: string | null, oldValue: string | null, newValue: string | null): void {
    // A storage event fires in the device's documents, later (a task). (A browser skips the one that wrote; these
    // tabs get their own too, which the code must take calmly.)
    for (const l of this.listeners) setTimeout(() => l.fn({ key, oldValue, newValue }), 0);
  }
  storage(): Storage {
    return {
      getItem: (k: string) => this.data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (this.failWrites === true || (typeof this.failWrites === 'function' && this.failWrites(k))) throw new DOMException('full', 'QuotaExceededError');
        const old = this.data.get(k) ?? null;
        this.data.set(k, String(v));
        this.changed(k, old, String(v));
      },
      removeItem: (k: string) => {
        const old = this.data.get(k) ?? null;
        this.data.delete(k);
        if (old !== null) this.changed(k, old, null);
      },
      clear: () => this.data.clear(),
      key: (i: number) => [...this.data.keys()][i] ?? null,
      get length() {
        return 0;
      },
    } as unknown as Storage;
  }
}

/**
 * The device whose storage the page sees now. Tabs on one device share it; a test moves between devices only once the
 * last one has settled (its requests answered).
 */
let device: Device | null = null;
Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => device?.storage() });
Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get: () => device?.storage() });
let importing: Tab | null = null;
(globalThis as unknown as { addEventListener: (t: string, fn: Listener) => void }).addEventListener = (t: string, fn: Listener) => {
  const tab = importing;
  if (t === 'storage' && tab)
    tab.device.listeners.push({
      tab,
      fn: (e) => {
        if (device === tab.device) fn(e);
      },
    });
};

type Mods = {
  career: typeof import('../src/careerStats.ts');
  story: typeof import('../src/campaign/storyProgress.ts');
  profile: typeof import('../src/profile.ts');
  guests: typeof import('../src/couchGuests.ts');
};

export class Tab {
  sub: string | null;
  mods!: Mods;
  constructor(
    readonly hub: Hub,
    readonly device: Device,
    sub: string | null,
    readonly id: string,
  ) {
    this.sub = sub;
  }
  /** Call into this tab's modules (its device's storage from now on). */
  async act<T>(fn: (m: Mods) => T | Promise<T>): Promise<T> {
    device = this.device;
    return await fn(this.mods);
  }
  /** Sync read as this tab. */
  now<T>(fn: (m: Mods) => T): T {
    device = this.device;
    return fn(this.mods);
  }
}

export interface Hub {
  store: ProfileStore;
  dir: string;
  /** Tabs whose requests fail as if offline. */
  down: Set<string>;
  /** Hold a response (after the hub handled it) until released, when this says so. */
  holdIf: ((r: { tab: string; method: string; path: string }) => boolean) | null;
  held: (() => void)[];
  /** Release every held response. */
  release(): void;
  requests: { tab: string; method: string; path: string; status: number }[];
  /** Hold a request before the hub sees it until released, when this says so. */
  holdBeforeIf: ((r: { tab: string; method: string; path: string }) => boolean) | null;
  /** Lose a request before the hub sees it (the client sees a network error), when this says so. */
  failBeforeIf: ((r: { tab: string; method: string; path: string }) => boolean) | null;
  /** Drop a reply after the hub handled it (the client sees a network error), when this says so. */
  dropIf: ((r: { tab: string; method: string; path: string }) => boolean) | null;
  /**
   * The hub process stops and starts again on the same directory: `crash` without writing what it holds (a killed
   * process), else as systemd stops it (SIGTERM: flushed). Fresh rate limits.
   */
  restart(o?: { crash?: boolean }): void;
  /** A store read from the same directory after a flush: what a restarted hub would have. */
  reopened(): ProfileStore;
}

let tabCount = 0;
const allTabs: Tab[] = [];

/** A fresh hub (temp dir, real store and handler, normal limits) and the fetch that reaches it. */
export function makeHub(): Hub {
  // The tabs of earlier tests are closed: signed out, so their timers do nothing.
  for (const t of allTabs.splice(0)) t.sub = null;
  const dir = mkdtempSync(join(tmpdir(), 'tt-saves-'));
  const open = (store: ProfileStore) => profileHandler(store, { verify: async (t) => ({ sub: t.split('.')[0]!, tokenUse: 'access', exp: Math.floor(Date.now() / 1000) + 3600 }), trustProxy: false });
  const store = new ProfileStore(dir);
  let handler = open(store);
  const hub: Hub = {
    store,
    dir,
    down: new Set(),
    holdIf: null,
    held: [],
    release: () => hub.held.splice(0).forEach((r) => r()),
    requests: [],
    dropIf: null,
    holdBeforeIf: null,
    failBeforeIf: null,
    restart: (o = {}) => {
      // (A killed process: what it held in memory and hadn't written is gone.)
      if (o.crash) clearTimeout((hub.store as unknown as { saveTimer: ReturnType<typeof setTimeout> | null }).saveTimer ?? undefined);
      else hub.store.flush();
      hub.store = new ProfileStore(dir);
      handler = open(hub.store);
    },
    reopened: () => (hub.store.flush(), new ProfileStore(dir)),
  };
  globalThis.fetch = (async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const auth = (init.headers as Record<string, string> | undefined)?.Authorization ?? '';
    const tab = auth.split('.')[1] ?? '';
    if (hub.down.has(tab)) throw new TypeError('fetch failed');
    const before = { tab, method: init.method ?? 'GET', path: url.pathname.replace('/api/v1/', '') };
    if (hub.failBeforeIf?.(before)) throw new TypeError('fetch failed');
    if (hub.holdBeforeIf?.(before)) await new Promise<void>((go) => hub.held.push(go));
    const body = init.body ? [Buffer.from(String(init.body))] : [];
    const req = Object.assign(
      (async function* () {
        yield* body;
      })(),
      { url: url.pathname + url.search, method: init.method ?? 'GET', headers: { authorization: auth }, socket: { remoteAddress: '203.0.113.7' } },
    );
    const out = await new Promise<{ status: number; text: string }>((resolve) => {
      const res = {
        statusCode: 200,
        setHeader: () => undefined,
        end: (text?: string) => resolve({ status: res.statusCode, text: text ?? '' }),
      };
      void handler(req as never, res as never, () => resolve({ status: 404, text: '{"error":"not found"}' }));
    });
    const r = { tab, method: init.method ?? 'GET', path: url.pathname.replace('/api/v1/', ''), status: out.status };
    hub.requests.push(r);
    if (hub.holdIf?.(r)) await new Promise<void>((go) => hub.held.push(go));
    if (hub.dropIf?.(r)) throw new TypeError('the reply was lost');
    return new Response(out.status === 204 ? null : out.text, { status: out.status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return hub;
}

/** A new page (fresh client modules) on `device`, signed in as `sub` (null: a guest). */
export async function openTab(hub: Hub, device: Device, sub: string | null): Promise<Tab> {
  const t = new Tab(hub, device, sub, `t${++tabCount}`);
  allTabs.push(t);
  vi.resetModules();
  vi.doMock('../src/account.ts', async (orig) => ({
    ...(await orig<typeof import('../src/account.ts')>()),
    currentAccount: () => (t.sub ? { sub: t.sub, name: 'Player' } : null),
    accessToken: () => (t.sub ? `${t.sub}.${t.id}` : null),
  }));
  vi.doMock('../src/publishedMaps.ts', async (orig) => ({ ...(await orig<typeof import('../src/publishedMaps.ts')>()), hubApi: (p: string) => `http://hub.test/api/v1/${p}` }));
  importing = t;
  device = t.device;
  try {
    t.mods = {
      career: await import('../src/careerStats.ts'),
      story: await import('../src/campaign/storyProgress.ts'),
      profile: await import('../src/profile.ts'),
      guests: await import('../src/couchGuests.ts'),
    };
  } finally {
    importing = null;
  }
  return t;
}

/** Let callbacks, timers of 0 and pending promises run. */
export async function settle(rounds = 20): Promise<void> {
  for (let i = 0; i < rounds; i++) await new Promise((r) => setTimeout(r, 0));
}

/** The audit's match: a 110-second TDM win (225 XP), with a distinct map label. */
export const win = (map: string): MatchSummary => ({ mode: 'core.tdm', result: 'win', kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, map });

export const careerOnHub = (hub: Hub, sub: string) => hub.store.get(sub).career;
export const matchPosts = (hub: Hub) => hub.requests.filter((r) => r.path === 'profile/match' && r.status === 200).length;
/** Until `get()` is `want`, letting callbacks and timers of 0 run (a couple of hundred rounds at most). */
export async function until<T>(get: () => T, want: T): Promise<void> {
  for (let i = 0; i < 200 && get() !== want; i++) await settle(1);
  expect(get()).toBe(want);
}
export const signIn = (t: Tab) => t.act((m) => m.career.syncCareer());

