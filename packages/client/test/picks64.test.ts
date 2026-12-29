import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyCareer, opticShape, parseClientMessage } from '@tiletrigger/shared';
import { WEAPON_ATTACHMENTS, attachmentKey, type AttachmentSlot } from '@tiletrigger/shared/attachments';
import { WEAPON_OPTICS } from '@tiletrigger/shared/optics';
import { cleanOpticChoices } from '../../shared/src/sim/opticChoice.ts';
import { ProfileStore } from '../../server/src/profiles.ts';

/*
 * More than 64 picks (sights and attachments: 78 are possible). A host and the account refuse a longer list whole, so
 * a player with 65 lost every one there. Here: the account is the hub's own store, the host's door is the shared reader.
 */
const store = new Map<string, string>();
const storage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
Object.assign(globalThis, { localStorage: storage, sessionStorage: storage });

const dir = mkdtempSync(join(tmpdir(), 'tt-picks-'));
const hub = new ProfileStore(dir);
const who = { sub: 'a' as string | null };
const refused: string[] = [];
vi.mock('../src/account.ts', () => ({ currentAccount: () => (who.sub ? { sub: who.sub } : null) }));
vi.mock('../src/profile.ts', () => ({
  cachedProfile: () => (who.sub ? hub.get(who.sub) : null),
  loadProfile: async () => (who.sub ? hub.get(who.sub) : null),
  setCachedCareer: () => undefined,
  call: async () => {
    throw new Error('offline');
  },
  saveProfile: async (patch: { optics?: unknown }) => {
    try {
      return hub.update(who.sub!, patch);
    } catch (e) {
      refused.push((e as Error).message);
      throw e;
    }
  },
}));
const { syncOptics } = await import('../src/careerStats.ts');
const { myOptics, onOpticsChange, opticsHello, resetOpticPrefsCache, setMyOptic } = await import('../src/opticPrefs.ts');
const { gunPicks } = await import('../src/couchGuests.ts');
const { NetTransport } = await import('../src/game/netTransport.ts');

/** Every pick the game has, one a slot, three attachments a gun. */
const ALL: [string, string][] = [
  ...Object.entries(WEAPON_ATTACHMENTS).flatMap(([gun, slots]) =>
    Object.entries(slots)
      .slice(0, 3)
      .map(([slot, s]): [string, string] => [attachmentKey(gun, slot as AttachmentSlot), s!.allowed[0]!]),
  ),
  ...Object.entries(WEAPON_OPTICS).flatMap(([gun, w]): [string, string][] => {
    const other = (w.allowed as readonly string[]).find((k) => k !== w.default);
    return other ? [[gun, other]] : [];
  }),
];
const pick = (n: number, from = 0) => {
  for (const [k, v] of ALL.slice(from, n)) setMyOptic(k, v);
};
const first = (n: number) => Object.fromEntries(ALL.slice(0, n));
const size = (o: object | undefined | null) => Object.keys(o ?? {}).length;
/** The page loaded again: only what is in storage is left. */
const reload = () => resetOpticPrefsCache();
/** What a host keeps of a hello with your picks (the door's shape check, then the match's); `older`: one from before `op2`. */
const atHost = (older = false) => {
  const { op2, ...hello } = opticsHello();
  const m = parseClientMessage(JSON.stringify({ t: 'hello', protocol: 1, name: 'A', ...hello, ...(op2 && !older ? { op2 } : {}) }));
  return m?.t === 'hello' ? cleanOpticChoices(m.op) : undefined;
};
let n = 0;

describe('more than 64 picks', () => {
  beforeEach(() => {
    store.clear();
    refused.length = 0;
    who.sub = `s${++n}`;
    resetOpticPrefsCache();
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('are possible in the game', () => expect(ALL.length).toBeGreaterThan(64));

  for (const many of [64, 65, ALL.length]) {
    it(`${many}: a host takes them all, one from before the 64 newest, all of them stay in this browser, reloaded too`, () => {
      who.sub = null;
      pick(many);
      expect(myOptics()).toEqual(first(many));
      expect(atHost(true)).toEqual(Object.fromEntries(ALL.slice(Math.max(0, many - 64), many)));
      expect(atHost()).toEqual(first(many));
      reload();
      expect(myOptics()).toEqual(first(many));
      expect(size(atHost(true))).toBe(64);
    });

    it(`${many}: the account takes 64, and signing in again after a reload keeps every one`, () => {
      syncOptics();
      pick(many);
      expect(refused).toEqual([]);
      expect(size(hub.get(who.sub!).optics)).toBe(64);
      reload();
      syncOptics();
      expect(myOptics()).toEqual(first(many));
      expect(size(hub.get(who.sub!).optics)).toBe(64);
    });
  }

  it('a change in a match is sent as a list the host takes, the changed gun in it', () => {
    who.sub = null;
    pick(ALL.length);
    const sent: { t: string; op?: Record<string, string> }[] = [];
    const net = Object.create(NetTransport.prototype) as InstanceType<typeof NetTransport>;
    Object.assign(net, { send: (m: { t: string; op?: Record<string, string> }) => void sent.push(m) });
    const off = onOpticsChange((op) => net.sendOptics({ ...op }));
    const [oldest] = ALL[0]!;
    const w = WEAPON_ATTACHMENTS[oldest.slice(0, oldest.lastIndexOf('-'))]!;
    const other = Object.values(w)[0]!.allowed[1]!;
    setMyOptic(oldest, other);
    off();
    expect(opticShape(sent[0]!.op)).not.toBeNull();
    expect(sent[0]!.op![oldest]).toBe(other);
  });

  it('a browser from before, whose long list the account had refused, loses none of it on signing in', () => {
    hub.update(who.sub!, { optics: { ...first(60), 'core.rifle': 'holo' } });
    store.set('tiletrigger.optics', JSON.stringify({ ...first(65), 'core.rifle': 'x2' }));
    syncOptics();
    expect(myOptics()).toEqual({ ...first(65), 'core.rifle': 'holo' });
  });

  it("another account signing in here gets its own picks, not the last one's leftovers, and they come back with their owner", () => {
    const a = who.sub!;
    syncOptics();
    pick(ALL.length);
    const b = `${a}b`;
    hub.update(b, { optics: { 'core.rifle': 'holo' } });
    who.sub = b;
    reload();
    syncOptics();
    expect(myOptics()).toEqual({ 'core.rifle': 'holo' });
    who.sub = a;
    reload();
    syncOptics();
    expect(myOptics()).toEqual(first(ALL.length));
  });

  it('a pick put back to the default stays so, though it was one the account has no room for', () => {
    syncOptics();
    pick(ALL.length);
    setMyOptic(ALL[0]![0], null);
    reload();
    syncOptics();
    expect(myOptics()).toEqual(Object.fromEntries(ALL.slice(1)));
  });

  it("a split-screen guest's list over 64 keeps its newest, in a form the account takes", () => {
    const picks = gunPicks(first(65))!;
    expect(size(opticShape(picks))).toBe(64);
    expect(picks[ALL[64]![0]]).toBe(ALL[64]![1]);
  });

  it("an offline match has all of them (the page's own host is given the whole list)", () => {
    expect(cleanOpticChoices(first(ALL.length))).toEqual(first(ALL.length));
  });
});
