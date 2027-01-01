import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHECKPOINT_MAX_AGE_SECONDS, HOST_GONE_FRESH_MS, mayTakeOver, rejoinDroppedHost, type JoinTry } from '@tiletrigger/shared';
import { HOST_ASK_MS, HostGoneAsk } from '../src/game/hostGoneAsk.ts';
import { HOST_SILENT_MS, HOST_STALLED_SILENT_MS } from '../src/game/hostSilence.ts';

/**
 * A browser host that vanishes without its goodbye (its page or browser died): the friend it named carries the match on.
 * PeerJS as two pages and the broker between them: a note to a code nobody hosts on is answered 5 to 6 s later
 * ('peer-unavailable'), one to a code that is open goes to its page, and the broker says nothing.
 */
const BROKER_MS = 6000;
const net = vi.hoisted(() => ({ hosting: true, brokerMs: 6000, notes: [] as Record<string, unknown>[], conns: 0, link: null as unknown, peers: [] as { emit: (k: string, v?: unknown) => void }[] }));
vi.mock('peerjs', () => {
  class Peer {
    open = true;
    disconnected = false;
    private readonly on_ = new Map<string, ((v?: unknown) => void)[]>();
    readonly socket = {
      on: () => undefined,
      send: (m: Record<string, unknown>) => {
        net.notes.push(m);
        if (!net.hosting) setTimeout(() => this.emit('error', Object.assign(new Error('gone'), { type: 'peer-unavailable' })), net.brokerMs);
      },
    };
    constructor(readonly id?: unknown) {
      net.peers.push(this);
      queueMicrotask(() => this.emit('open', id));
    }
    on(k: string, f: (v?: unknown) => void) {
      this.on_.set(k, [...(this.on_.get(k) ?? []), f]);
    }
    emit(k: string, v?: unknown) {
      if (!this.disconnected) this.on_.get(k)?.forEach((f) => f(v));
    }
    connect() {
      net.conns++;
      return net.link;
    }
    destroy() {
      this.disconnected = true;
    }
  }
  return { Peer };
});
vi.mock('../src/game/relay.ts', () => ({ baseIceServers: () => [], loadRelay: () => null, sessionIce: async () => ({ servers: [], relay: false, ttl: 0 }) }));

/** The link to the host, as the browser sees it. */
function hostLink() {
  const on = new Map<string, ((v?: unknown) => void)[]>();
  const conn = {
    peer: 'host',
    open: true,
    metadata: {},
    dataChannel: { addEventListener: () => undefined },
    peerConnection: { addEventListener: () => undefined, connectionState: 'connected' },
    sent: [] as { t: string; code?: string }[],
    on: (k: string, f: (v?: unknown) => void) => void on.set(k, [...(on.get(k) ?? []), f]),
    once: (k: string, f: (v?: unknown) => void) => void on.set(k, [...(on.get(k) ?? []), f]),
    send: (text: string) => void conn.sent.push(JSON.parse(text) as { t: string }),
    emit: (k: string, v?: unknown) => on.get(k)?.forEach((f) => f(v)),
    says: (m: object) => conn.emit('data', JSON.stringify(m)),
    close: () => {
      if (!conn.open) return;
      conn.open = false;
      conn.emit('close');
    },
  };
  return conn;
}

const cp = { v: 1, map: 'void_yard', rules: { mode: 'core.tdm' }, phase: 'playing', timeLeft: 300, fill: 6, skill: 'easy', teams: [], players: [] };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
  Object.assign(net, { hosting: true, brokerMs: BROKER_MS, notes: [], conns: 0, peers: [], link: null });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('location', { search: '', hostname: 'localhost', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** A friend in the match, named to take it over unless `named` is false, with the host's last checkpoint just in. */
async function inMatch(named = true) {
  const { PeerTransport } = await import('../src/game/peerLink.ts');
  const link = hostLink();
  net.link = link;
  const t = new PeerTransport('ABC234', 'Ann');
  const ended: string[] = [];
  t.start(() => undefined, (why) => void ended.push(why));
  await vi.advanceTimersByTimeAsync(10);
  link.emit('open');
  link.says({ t: 'standby' });
  await vi.advanceTimersByTimeAsync(10);
  const code = link.sent.find((m) => m.t === 'standby')!.code!;
  link.says({ t: 'successor', code: named ? code : 'ZZZ999', slot: 1, name: 'Ann' });
  link.says({ t: 'checkpoint', cp });
  return { t, link, ended, at: performance.now() };
}

/** What main.ts afterHost does once the link has gone: tries to get back in, then decides. */
async function decide(t: { hostGone: 'left' | 'dropped' | null; takeHandoff(): { standby: unknown; checkpoint: { at: number } | null; gone?: { answers: number; ago: number } } }) {
  const gone = t.hostGone!;
  const h = t.takeHandoff();
  const joins: number[] = [];
  const attempt = (within: number) =>
    new Promise<JoinTry>((done) => {
      joins.push(within);
      const limit = setTimeout(() => done({ ok: false, reason: 'no answer' }), within);
      if (!net.hosting) setTimeout(() => (clearTimeout(limit), done({ ok: false, reason: 'no game open with code ABC234' })), net.brokerMs);
      else setTimeout(() => (clearTimeout(limit), done({ ok: true })), 500);
    });
  const p = gone === 'dropped' ? rejoinDroppedHost(attempt, { until: Date.now() + 60_000, confirm: !!h.standby, ...(h.gone ? { seen: h.gone } : {}) }) : Promise.resolve(null);
  let settled = false;
  void p.then(() => (settled = true));
  while (!settled) await vi.advanceTimersByTimeAsync(100);
  const rejoin = await p;
  const age = (performance.now() - (h.checkpoint?.at ?? -Infinity)) / 1000;
  return { took: mayTakeOver({ gone, rejoin, checkpointAge: age, sameMap: true }), age, joins: joins.length, rejoin };
}

const passes = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('a browser host that vanishes without a goodbye', () => {
  it.each([5000, 5500, 6000])('silent for 20 s, the broker answering after %i ms: the friend it named takes over, on a fresh checkpoint', async (ms) => {
    net.brokerMs = ms;
    const { t, link, ended } = await inMatch();
    net.hosting = false;
    link.peerConnection.connectionState = 'disconnected';
    await passes(HOST_SILENT_MS - 500);
    expect(ended, 'not before the 20 s').toEqual([]);
    await passes(2000);
    expect(t.hostGone).toBe('dropped');
    const r = await decide(t);
    expect(r.took).toBe(true);
    expect(r.age).toBeLessThan(CHECKPOINT_MAX_AGE_SECONDS - 2);
  });

  it('asking opens no link to the host: a note that names no connection', async () => {
    const { link } = await inMatch();
    const before = net.conns;
    link.peerConnection.connectionState = 'disconnected';
    await passes(HOST_SILENT_MS - 1000);
    expect(net.notes.length).toBeGreaterThan(0);
    for (const n of net.notes) expect(n).toEqual({ type: 'CANDIDATE', dst: 'tiletrigger-ABC234', payload: {} });
    expect(net.conns).toBe(before);
  });

  it('a host that comes back after 15 s keeps its match, and the answers are forgotten', async () => {
    const { t, link, ended } = await inMatch();
    net.hosting = false;
    await passes(15_000);
    net.hosting = true;
    const notes = net.notes.length;
    expect(notes).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) {
      link.says({ t: 'pong', id: 0, ct: performance.now() });
      await passes(1000);
    }
    expect({ ended, notes: net.notes.length, gone: t.hostGone }).toEqual({ ended: [], notes, gone: null });
    link.close();
    expect((t as unknown as { takeHandoff(): { gone?: unknown } }).takeHandoff().gone).toBeUndefined();
  });

  it('a host the broker still knows (its network died, or only ours did): nobody takes over', async () => {
    const { t, link } = await inMatch();
    link.peerConnection.connectionState = 'disconnected';
    await passes(HOST_SILENT_MS + 1500);
    expect(t.hostGone).toBe('dropped');
    expect((await decide(t)).took).toBe(false);
  });

  it('the broker’s "nobody there" coming once the host is heard again: the guest stays in the match', async () => {
    const { t, link, ended } = await inMatch();
    net.hosting = false;
    await passes(7500);
    expect(net.notes).toHaveLength(1);
    link.says({ t: 'pong', id: 0, ct: performance.now() });
    // The answer to the note from before, and one nobody asked for.
    await passes(5000);
    net.peers[0]!.emit('error', Object.assign(new Error('gone'), { type: 'peer-unavailable' }));
    await passes(500);
    expect({ ended, gone: t.hostGone, open: link.open, joins: net.conns }).toEqual({ ended: [], gone: null, open: true, joins: 1 });
  });

  it('a host the broker lost for a while, slow but heard now and then: nobody takes over, and no answers are kept', async () => {
    const { t, link, ended } = await inMatch();
    net.hosting = false;
    for (let i = 0; i < 6; i++) {
      await passes(18_500);
      link.says({ t: 'pong', id: 0, ct: performance.now() });
    }
    expect({ ended, gone: t.hostGone }).toEqual({ ended: [], gone: null });
    link.close();
    expect((t as unknown as { takeHandoff(): { gone?: unknown } }).takeHandoff().gone).toBeUndefined();
  });

  it('a host back on the broker just before its link is given up on: the last answer is old, and the try gets back in', async () => {
    const { t, link } = await inMatch();
    net.hosting = false;
    link.peerConnection.connectionState = 'connected';
    // Two answers by 20 s, its page stalled with the link up; back on the broker, then the link breaks.
    await passes(20_000);
    net.hosting = true;
    await passes(HOST_GONE_FRESH_MS + 2500);
    link.close();
    const r = await decide(t);
    expect(r).toMatchObject({ took: false, joins: 1, rejoin: { ok: true } });
  });

  it('a host whose link is up but says nothing (its page stalled) has its 60 s', async () => {
    const { ended } = await inMatch();
    net.hosting = false;
    await passes(HOST_STALLED_SILENT_MS - 1000);
    expect(ended).toEqual([]);
    await passes(2500);
    expect(ended).toHaveLength(1);
  });

  it.each([1000, 8000, 14_000, 19_000])('the browser says the link broke after %i ms: a takeover in time', async (ms) => {
    const { t, link } = await inMatch();
    net.hosting = false;
    await passes(ms);
    link.close();
    expect(t.hostGone).toBe('dropped');
    const r = await decide(t);
    expect(r.took).toBe(true);
    expect(r.age).toBeLessThan(CHECKPOINT_MAX_AGE_SECONDS);
  });

  it('a friend who isn’t named never asks', async () => {
    const { link } = await inMatch(false);
    net.hosting = false;
    link.peerConnection.connectionState = 'disconnected';
    await passes(HOST_SILENT_MS + 1500);
    expect(net.notes).toEqual([]);
  });

  it('a goodbye goes on as before: no question, no proof, the match at once', async () => {
    const { t, link } = await inMatch();
    link.says({ t: 'bye' });
    net.hosting = false;
    await passes(2000);
    expect(t.hostGone).toBe('left');
    expect(net.notes).toEqual([]);
    expect(await decide(t)).toMatchObject({ took: true, joins: 0 });
  });
});

describe('the questions', () => {
  it('begin after six seconds of silence, one at a time', () => {
    const a = new HostGoneAsk();
    expect(a.tick(HOST_ASK_MS - 1, 0)).toBe(false);
    expect(a.tick(HOST_ASK_MS, 0)).toBe(true);
    expect(a.tick(HOST_ASK_MS + 1000, 0)).toBe(false);
  });

  it('left unanswered, break the row', () => {
    const a = new HostGoneAsk();
    a.tick(6000, 0);
    a.gone(11_000, 0);
    expect(a.soFar(11_500, 0)).toEqual({ answers: 1, ago: 500 });
    expect(a.tick(12_000, 0)).toBe(true);
    expect(a.tick(20_000, 0)).toBe(true);
    expect(a.soFar(20_000, 0)).toBeUndefined();
  });

  it('an answer that comes too soon after another, or after the host was heard again, counts for nothing', () => {
    const a = new HostGoneAsk();
    a.tick(6000, 0);
    a.gone(11_000, 0);
    a.tick(12_000, 0);
    a.gone(12_500, 0);
    expect(a.soFar(13_000, 0)?.answers).toBe(1);
    a.tick(13_000, 0);
    a.gone(18_000, 17_000);
    expect(a.soFar(18_000, 17_000)).toBeUndefined();
  });
});
