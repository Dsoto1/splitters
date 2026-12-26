import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyCareer } from '@tiletrigger/shared';

/**
 * A setting is written by its own file only (COLOUR-NEXT, 2026-12-26). Options wrote Colour vision's key into storage by
 * itself while the game kept the value it had read once a page: a player who had played a match, then changed it in
 * Options, saw the old team colours until the page was reloaded.
 */
const SRC = join(import.meta.dirname, '../src');
const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts')).map((f) => ({ f, code: readFileSync(join(SRC, f), 'utf8') }));

describe('settings a file keeps in memory', () => {
  // (Options itself, frontEnd.ts, shows them and keeps none.) Their file reads the key once and answers from memory after that (`current`, `frameCap`, …).
  const kept = files.filter((x) => x.f !== 'frontend/frontEnd.ts').flatMap(({ f, code }) => (/^let \w+: [^=\n]*\| null = null;$/m.test(code) ? [...code.matchAll(/'(tiletrigger\.\w+)'/g)].map((m) => ({ f, key: m[1]! })) : []));

  it('are found', () => {
    expect(kept.map((k) => k.key)).toEqual(expect.arrayContaining(['tiletrigger.colourVision', 'tiletrigger.reduceFlashing', 'tiletrigger.frameCap', 'tiletrigger.combat', 'tiletrigger.keys', 'tiletrigger.ranks', 'tiletrigger.roomLights', 'tiletrigger.touchLayout', 'tiletrigger.optics']));
  });

  it('are written to storage by no other file', () => {
    const wrong: string[] = [];
    for (const { f, key } of kept) {
      for (const o of files) {
        if (o.f === f || !o.code.includes(`'${key}'`)) continue;
        // The key itself, or the constant this file holds it in, handed to a write.
        const names = [`'${key}'`, ...[...o.code.matchAll(new RegExp(`const (\\w+) = '${key}'`, 'g'))].map((m) => m[1]!)];
        if (names.some((n) => o.code.includes(`setItem(${n},`) || o.code.includes(`storage(${n}, `))) wrong.push(`${o.f} writes ${key} (${f} keeps it)`);
      }
    }
    // (firstLaunch.ts writes this device's first settings before anything has read them: main.ts, at boot.)
    expect(wrong.filter((w) => !w.startsWith('firstLaunch.ts'))).toEqual([]);
  });
});

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }, window: new EventTarget() });
vi.mock('../src/account.ts', () => ({ currentAccount: () => ({ sub: 's1' }), accessToken: () => 'token' }));
vi.mock('../src/publishedMaps.ts', async (real) => ({ ...(await real<object>()), hubApi: (p: string) => `http://hub/${p}` }));

describe('signed in: a setting changed just before a match', () => {
  const account = (prefs: Record<string, string>) => new Response(JSON.stringify({ username: 'Toshi_92', career: emptyCareer(), prefs }));
  beforeEach(() => {
    store.clear();
    vi.resetModules();
  });

  for (const [how, put] of [['not yet answered', () => new Promise<Response>(() => undefined)], ['failed', () => Promise.reject(new Error('offline'))]] as const) {
    it(`holds in the match though its save to the account has ${how}`, async () => {
      vi.stubGlobal('fetch', vi.fn(async (_url: string, o?: RequestInit) => (o?.method === 'PUT' ? put() : account({ colourVision: 'default', captions: 'off' }))));
      const { loadProfile, savePref } = await import('../src/profile.ts');
      const { colourVision, saveColourVision } = await import('../src/game/colourVision.ts');
      const { captionMode, saveCaptionMode } = await import('../src/game/captionPrefs.ts');
      const { syncPrefs } = await import('../src/game/prefSync.ts');
      await loadProfile();
      saveColourVision('tritan');
      savePref('colourVision', 'tritan');
      saveCaptionMode('dir');
      savePref('captions', 'dir');
      await new Promise((r) => setTimeout(r, 0));
      syncPrefs();
      expect([colourVision(), captionMode()]).toEqual(['tritan', 'dir']);
      // And the second save carries the first one's choice, not the account's old one.
      const puts = vi.mocked(fetch).mock.calls.filter((c) => c[1]?.method === 'PUT').map((c) => JSON.parse(String(c[1]!.body)));
      expect(puts.at(-1)).toEqual({ prefs: { colourVision: 'tritan', captions: 'dir' } });
      vi.unstubAllGlobals();
    });
  }

  // The hub takes `prefs` as a whole: a choice sent alone wipes the account's others.
  const puts = () => vi.mocked(fetch).mock.calls.filter((c) => c[1]?.method === 'PUT').map((c) => JSON.parse(String(c[1]!.body)));
  const turn = () => new Promise((r) => setTimeout(r, 0));

  it("chosen before the account's profile has answered: waits for it and keeps the account's other settings", async () => {
    let answer: (r: Response) => void = () => undefined;
    const first = new Promise<Response>((r) => (answer = r));
    vi.stubGlobal('fetch', vi.fn(async (_url: string, o?: RequestInit) => (o?.method === 'PUT' ? account(JSON.parse(String(o.body)).prefs) : first.then((r) => r.clone()))));
    const { cachedProfile, loadProfile, savePref } = await import('../src/profile.ts');
    const asked = loadProfile();
    savePref('colourVision', 'tritan');
    await turn();
    expect(puts()).toEqual([]);
    answer(account({ colourVision: 'default', captions: 'dir' }));
    // What the page holds has the choice from the first moment it holds a profile.
    expect((await asked)?.prefs).toEqual({ colourVision: 'tritan', captions: 'dir' });
    await turn();
    expect(puts()).toEqual([{ prefs: { colourVision: 'tritan', captions: 'dir' } }]);
    expect(cachedProfile()?.prefs).toEqual({ colourVision: 'tritan', captions: 'dir' });
    vi.unstubAllGlobals();
  });

  it("the account's profile can't be had: nothing is sent, the choice stays in this browser", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    const { savePref } = await import('../src/profile.ts');
    savePref('colourVision', 'tritan');
    await turn();
    expect(puts()).toEqual([]);
    vi.unstubAllGlobals();
  });
});
