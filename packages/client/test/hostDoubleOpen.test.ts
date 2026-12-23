import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { netProbe } from '../src/game/netProbe.ts';

/** PeerJS as a page sees it: a broker that answers at once, and connections driven by hand. */
const made = vi.hoisted(() => ({ peers: [] as { emit: (k: string, v?: unknown) => void }[], toHost: null as unknown }));
vi.mock('peerjs', () => {
  class Peer {
    destroyed = false;
    disconnected = false;
    private readonly on_ = new Map<string, ((v?: unknown) => void)[]>();
    constructor(readonly id: string) {
      made.peers.push(this);
      queueMicrotask(() => this.emit('open', id));
    }
    on(k: string, f: (v?: unknown) => void) {
      this.on_.set(k, [...(this.on_.get(k) ?? []), f]);
    }
    emit(k: string, v?: unknown) {
      this.on_.get(k)?.forEach((f) => f(v));
    }
    connect() {
      return made.toHost;
    }
    destroy() {
      this.destroyed = true;
    }
  }
  return { Peer };
});
vi.mock('../src/game/relay.ts', () => ({ baseIceServers: () => [], loadRelay: async () => undefined, sessionIce: async () => ({ servers: [], relay: false, ttl: 0 }) }));

/** One friend's connection: open until someone closes it, and closed once. */
function friend(peer: string) {
  const on = new Map<string, ((v?: unknown) => void)[]>();
  const conn = {
    peer,
    open: false,
    metadata: { z: 1 },
    dataChannel: { addEventListener: () => undefined },
    peerConnection: { addEventListener: () => undefined, connectionState: 'connected' },
    closes: 0,
    on: (k: string, f: (v?: unknown) => void) => void on.set(k, [...(on.get(k) ?? []), f]),
    once: (k: string, f: (v?: unknown) => void) => void on.set(k, [...(on.get(k) ?? []), f]),
    emit: (k: string, v?: unknown) => on.get(k)?.forEach((f) => f(v)),
    close: () => {
      if (!conn.open) return;
      conn.open = false;
      conn.closes++;
      conn.emit('close');
    },
    opens: () => {
      conn.open = true;
      conn.emit('open');
    },
  };
  return conn;
}

beforeEach(() => {
  made.peers.splice(0);
  netProbe.links.splice(0);
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('location', { search: '', hostname: 'localhost', protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
});
afterEach(() => void vi.useRealTimers());

/** The record of the links, without the times. */
const said = () => netProbe.links.map((l) => l.replace(/^[\d.]+ s /, ''));

describe("a friend's link to a browser host", () => {
  const hosting = async () => {
    const { PeerHost } = await import('../src/game/peerLink.ts');
    const host = new PeerHost(null);
    const admitted: unknown[] = [];
    host.admit = (link) => void admitted.push(link);
    await host.start();
    return { peer: made.peers[0]!, admitted };
  };

  it('that says "open" twice stays up, and its player is let in once', async () => {
    const { peer, admitted } = await hosting();
    const conn = friend('friend-a');
    peer.emit('connection', conn);
    conn.opens();
    conn.opens();
    expect({ closes: conn.closes, open: conn.open, admitted: admitted.length }).toEqual({ closes: 0, open: true, admitted: 1 });
    expect(said()).toEqual(['friend 1: open', 'friend 1: open again']);
  });

  it('that says "open" twice is still replaced by a real second link from the same browser', async () => {
    const { peer, admitted } = await hosting();
    const [first, second] = [friend('friend-a'), friend('friend-a')];
    for (const conn of [first, second]) {
      peer.emit('connection', conn);
      conn.opens();
      conn.opens();
    }
    expect({ first: first.closes, second: second.closes, open: second.open, admitted: admitted.length }).toEqual({ first: 1, second: 0, open: true, admitted: 2 });
  });

  it('control: a second link from the same browser replaces the first', async () => {
    const { peer, admitted } = await hosting();
    const [first, second] = [friend('friend-a'), friend('friend-a')];
    peer.emit('connection', first);
    first.opens();
    peer.emit('connection', second);
    second.opens();
    expect({ first: first.closes, second: second.closes, open: second.open, admitted: admitted.length }).toEqual({ first: 1, second: 0, open: true, admitted: 2 });
  });
});

describe("a friend's own end of the link", () => {
  it('that says "open" twice says hello once and pings once a second, and leaves no timer behind', async () => {
    vi.useFakeTimers();
    const { PeerTransport } = await import('../src/game/peerLink.ts');
    const sent: string[] = [];
    const conn = Object.assign(friend('host'), { send: (text: string) => void sent.push((JSON.parse(text) as { t: string }).t) });
    made.toHost = conn;
    const link = new PeerTransport('ABC234', 'Sam');
    const ended: string[] = [];
    link.start(() => undefined, (why) => void ended.push(why));
    await vi.advanceTimersByTimeAsync(10);
    conn.opens();
    conn.opens();
    expect(sent).toEqual(['hello']);
    await vi.advanceTimersByTimeAsync(3000);
    expect(sent).toEqual(['hello', 'ping', 'ping', 'ping']);
    link.close();
    expect({ timers: vi.getTimerCount(), ended }).toEqual({ timers: 0, ended: [] });
  });
});
