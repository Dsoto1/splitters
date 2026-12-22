import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LINK_EVENTS, noteLink, watchBroker, watchLink, type WatchedLink } from '../src/game/linkLog.ts';
import { netProbe } from '../src/game/netProbe.ts';
import { textHandler } from '../src/game/peerLink.ts';

/** A connection like PeerJS's (its events, its channel, its peer connection), driven by hand. */
function fake() {
  const on = new Map<string, ((v?: unknown) => void)[]>();
  const target = () => {
    const l = new Map<string, ((e?: unknown) => void)[]>();
    return { addEventListener: (k: string, f: (e?: unknown) => void) => void l.set(k, [...(l.get(k) ?? []), f]), fire: (k: string, e?: unknown) => l.get(k)?.forEach((f) => f(e)) };
  };
  const dataChannel = target();
  const peerConnection = { ...target(), connectionState: 'new' };
  const conn = { on: (k: string, f: (v?: unknown) => void) => void on.set(k, [...(on.get(k) ?? []), f]), dataChannel, peerConnection };
  return { conn: conn as unknown as WatchedLink, emit: (k: string, v?: unknown) => on.get(k)?.forEach((f) => f(v)), dataChannel, peerConnection };
}
/** The events without their times. */
const said = () => netProbe.links.map((l) => l.replace(/^[\d.]+ s /, '').replace(/[\d.]+ s after/, 'N s after'));

describe("the record of a hosted match's links (window.__net.links)", () => {
  beforeEach(() => void netProbe.links.splice(0));

  it('a link the far page closed: its abort comes before PeerJS says closed', () => {
    const f = fake();
    watchLink('host', f.conn);
    f.peerConnection.connectionState = 'connected';
    f.peerConnection.fire('connectionstatechange');
    f.emit('open');
    f.dataChannel.fire('error', { error: { errorDetail: 'sctp-failure', sctpCauseCode: 12, message: 'User-Initiated Abort, reason=Close called' } });
    f.dataChannel.fire('close');
    f.emit('close');
    expect(said()).toEqual(['host: connection connected', 'host: open', 'host: channel error sctp-failure 12, the far page closed it', 'host: channel closed', 'host: closed, N s after it opened']);
  });

  it('a link whose network path failed says so, and one that never opened', () => {
    const f = fake();
    watchLink('friend 1', f.conn);
    f.emit('iceStateChanged', 'checking');
    f.emit('iceStateChanged', 'failed');
    f.emit('error', Object.assign(new Error('Negotiation of connection to tiletrigger-ABC123 failed.'), { type: 'negotiation-failed' }));
    f.emit('close');
    // (The library's own words name the game's code: only the error's type is kept.)
    expect(said()).toEqual(['friend 1: path failed', 'friend 1: error negotiation-failed', 'friend 1: closed before it opened']);
  });

  it("a channel error keeps its kind and number, never the browser's own words", () => {
    const f = fake();
    watchLink('friend 2', f.conn);
    f.emit('open');
    f.dataChannel.fire('error', { error: { errorDetail: 'data-channel-failure', sctpCauseCode: null, message: 'Failure from 192.0.2.7 for tiletrigger-ABC123' } });
    f.dataChannel.fire('error', { error: { message: 'something else' } });
    f.dataChannel.fire('error', {});
    expect(said()).toEqual(['friend 2: open', 'friend 2: channel error data-channel-failure', 'friend 2: channel error unknown', 'friend 2: channel error unknown']);
  });

  it("a message this page can't read closes the link, and neither the record nor the console quotes it", () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let open = true;
    const conn = { get open() { return open; }, close: () => void (open = false) } as unknown as Parameters<typeof textHandler>[0];
    const heard: unknown[] = [];
    const take = textHandler(conn, (text) => void heard.push(JSON.parse(text)), { limits: { maxBytes: 1000, maxChunks: 4, maxPartials: 2, timeoutMs: 1000 } });
    take('{"t":"hello"}');
    take('Sam wrote: meet me at ABC123');
    expect(heard).toEqual([{ t: 'hello' }]);
    expect(open).toBe(false);
    expect(said()).toEqual(["we close it: a message we couldn't read"]);
    expect(warned.mock.calls).toEqual([["closing a connection: a message we couldn't read"]]);
    warned.mockRestore();
  });

  it("a message the game stumbles over closes the link: the console has the error's words, the record doesn't", () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let open = true;
    const conn = { get open() { return open; }, close: () => void (open = false) } as unknown as Parameters<typeof textHandler>[0];
    const take = textHandler(conn, () => { throw new TypeError('no such slot'); }, { limits: { maxBytes: 1000, maxChunks: 4, maxPartials: 2, timeoutMs: 1000 } });
    take('{"t":"snapshot"}');
    expect(open).toBe(false);
    expect(said()).toEqual(["we close it: a message we couldn't read"]);
    expect(warned.mock.calls).toEqual([["closing a connection: a message we couldn't use: no such slot"]]);
    warned.mockRestore();
  });

  it('a link that breaks a limit is closed, and the record says which', () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let open = true;
    const conn = { get open() { return open; }, close: () => void (open = false) } as unknown as Parameters<typeof textHandler>[0];
    const take = textHandler(conn, () => undefined, { limits: { maxBytes: 10, maxChunks: 4, maxPartials: 2, timeoutMs: 1000 } });
    take(new Uint8Array([2, ...new TextEncoder().encode('far more than ten bytes')]));
    expect(open).toBe(false);
    expect(said()).toHaveLength(1);
    expect(said()[0]).toMatch(/^we close it: .*10 bytes$/);
    warned.mockRestore();
  });

  it("the broker's word that the other side left is noted, nothing else it says", () => {
    let heard: (m: { type?: string }) => void = () => undefined;
    watchBroker({ socket: { on: (_: string, f: (m: { type?: string }) => void) => void (heard = f) } });
    heard({ type: 'CANDIDATE' });
    heard({ type: 'LEAVE' });
    expect(said()).toEqual(['broker: the other side left']);
  });

  it('keeps the last events only, with the page time, and through a probe reset', () => {
    for (let i = 0; i < LINK_EVENTS + 5; i++) noteLink(`event ${i}`);
    netProbe.reset();
    expect(netProbe.links).toHaveLength(LINK_EVENTS);
    expect(netProbe.links[0]).toMatch(/^\d+\.\d s event 5$/);
  });
});
