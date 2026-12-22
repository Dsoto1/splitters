import type { DataConnection } from 'peerjs';
import { netProbe } from './netProbe.ts';

/**
 * What happened to a hosted match's links, on the host's page and on each friend's: the last few events with the
 * page's own time, kept in `window.__net.links`. PeerJS closes a connection without a word in several cases (the
 * network path failed, the far page closed it, the browser refused a send, the broker said the other side left), and
 * the game then only knows "closed": a join that died in CI named no cause (docs/FLAKES.md, "The hosted-match
 * joins"). The order of the events tells them apart. Fixed words, states and numbers only: no names, join codes,
 * peer ids or addresses.
 */
export const LINK_EVENTS = 30;

export function noteLink(text: string): void {
  const list = netProbe.links;
  list.push(`${(performance.now() / 1000).toFixed(1)} s ${text}`);
  if (list.length > LINK_EVENTS) list.shift();
}

/** The parts of a PeerJS connection watchLink reads (a fake one in the tests). */
export type WatchedLink = Pick<DataConnection, 'on'> & {
  dataChannel?: Pick<RTCDataChannel, 'addEventListener'> | null;
  peerConnection?: Pick<RTCPeerConnection, 'addEventListener' | 'connectionState'> | null;
};

/**
 * Notes a link's life under `who` ("host", "friend 2"): its connection's states, its channel's opening, error and
 * close, and PeerJS's own close. A far page that closed it shows as a channel error ("the far page closed it") and a
 * closed channel before "closed"; a dead network path as "path failed". "closed" with neither before it was this
 * page's doing: peerLink.ts notes its own closes and a refused send, watchBroker the broker's word.
 */
export function watchLink(who: string, conn: WatchedLink): void {
  let openAt = 0;
  const pc = conn.peerConnection;
  pc?.addEventListener('connectionstatechange', () => noteLink(`${who}: connection ${pc.connectionState}`));
  conn.on('iceStateChanged', (state) => (state === 'failed' || state === 'disconnected') && noteLink(`${who}: path ${state}`));
  conn.on('error', (e) => noteLink(`${who}: error ${(e as { type?: string }).type ?? 'unknown'}`));
  conn.on('close', () => noteLink(`${who}: closed${openAt ? `, ${((performance.now() - openAt) / 1000).toFixed(1)} s after it opened` : ' before it opened'}`));
  const opened = () => {
    // (Its channel is listened to already.)
    if (openAt) return noteLink(`${who}: open again`);
    openAt = performance.now();
    noteLink(`${who}: open`);
    conn.dataChannel?.addEventListener('error', (ev) => {
      const e = (ev as RTCErrorEvent).error as RTCError | undefined;
      // (The browser's own message is free text: only whether it says the far page closed the link is kept.)
      const what = [e?.errorDetail, e?.sctpCauseCode].filter((v) => v !== undefined && v !== null).join(' ') || 'unknown';
      noteLink(`${who}: channel error ${what}${/User-Initiated Abort/i.test(e?.message ?? '') ? ', the far page closed it' : ''}`);
    }, { capture: true });
    // (Capturing: before PeerJS's own handler, which closes the connection.)
    conn.dataChannel?.addEventListener('close', () => noteLink(`${who}: channel closed`), { capture: true });
  };
  if ((conn as { open?: boolean }).open) opened();
  else conn.on('open', opened);
}

/** Notes it when the broker says the other side left: PeerJS then closes its connections to them, live or not. */
export function watchBroker(peer: { socket?: { on(event: string, cb: (m: { type?: string }) => void): unknown } }): void {
  peer.socket?.on('message', (m) => m?.type === 'LEAVE' && noteLink('broker: the other side left'));
}
