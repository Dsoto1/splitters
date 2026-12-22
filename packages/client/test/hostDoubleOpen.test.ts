import { beforeEach, describe, expect, it, vi } from 'vitest';

/** PeerJS as the host sees it: a broker that answers at once, and friends' connections driven by hand. */
const made = vi.hoisted(() => ({ peers: [] as { emit: (k: string, v?: unknown) => void }[] }));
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

describe("a friend's link to a browser host", () => {
  beforeEach(() => {
    made.peers.splice(0);
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('location', { search: '', hostname: 'localhost', protocol: 'http:', host: 'localhost' });
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  });

  const hosting = async () => {
    const { PeerHost } = await import('../src/game/peerLink.ts');
    const host = new PeerHost();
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
