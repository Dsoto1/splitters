import { EARLY_QUIT_MINUTES, MAX_REPORTED_PLAYERS, loadMap, mapIdentity, type MapDocument, type PlayReport } from '@tiletrigger/shared';

/**
 * Who played a hosted match, for the host's end-of-match report on a community map (docs/COMMUNITY_MAPS.md, "Play
 * statistics"; sent by communityMaps.ts sendPlayReport). Only signed-in players are kept: the account their ticket
 * proved to this host (localTransport.ts), from when it was checked to when their link closed. Bots and guests aren't
 * in it. The hub counts an account only if it gave that account a ticket for this game's code.
 */
export class PlayTracker {
  private readonly open = new Map<number, { sub: string; from: number }>();
  /** Finished stays by account: the time played, and whether any lasted past EARLY_QUIT_MINUTES. */
  private readonly done = new Map<string, { ms: number; stayed: boolean }>();

  constructor(private readonly now: () => number = () => Date.now()) {}

  /** A friend's link (`id`) proved this account. */
  joined(id: number, sub: string): void {
    this.open.set(id, { sub, from: this.now() });
  }

  /** Signed-in friends still in: their link, account and since when (ms; a host's vouch at a match's end, Phase 4 of player profiles). */
  stays(): { id: number; sub: string; from: number }[] {
    return [...this.open].map(([id, s]) => ({ id, sub: s.sub, from: s.from }));
  }

  /** A friend's link closed. */
  left(id: number): void {
    const s = this.open.get(id);
    if (!s) return;
    this.open.delete(id);
    this.add(s.sub, this.now() - s.from);
  }

  private add(sub: string, ms: number): void {
    const d = this.done.get(sub) ?? { ms: 0, stayed: false };
    d.ms += ms;
    d.stayed ||= ms >= EARLY_QUIT_MINUTES * 60_000;
    this.done.set(sub, d);
  }

  /**
   * The report as the match ends: everyone still in stops now. `host`: the host's own account (signed in) and when
   * the match started. Reading it closes every stay (a tracker reports once).
   */
  report(code: string, contentHash: string, host: { sub: string; since: number } | null): PlayReport {
    const t = this.now();
    for (const id of [...this.open.keys()]) this.left(id);
    if (host) this.add(host.sub, t - host.since);
    const players = [...this.done].slice(0, MAX_REPORTED_PLAYERS).map(([sub, d]) => ({ sub, minutes: Math.round((d.ms / 60_000) * 10) / 10, early: !d.stayed }));
    this.done.clear();
    return { code, contentHash, players };
  }
}

/**
 * The map's file for Community Picks: the text the hub will read as the very version that was listed (`contentHash`), or
 * null. First the file the map was read from. A map as played won't do where it has set pieces or basements: what its
 * parts were cut and trimmed by isn't in the map format, so the hub read another version and refused it each time. Where
 * there is no file (a match taken over from its host) or it isn't what was listed (a track's cars join as it starts), the
 * map as played, in one line: indented it was up to twice as long, and the hub takes 3 MiB (RESOURCE_BUDGETS.mapBytes).
 */
export function pickFile(contentHash: string, file: string | undefined, played: MapDocument): string | null {
  // As the hub looks (communityCheck.ts): the version as played, or as written.
  const reads = (text: string, forEditing: boolean): boolean => {
    const r = loadMap(text, undefined, { forEditing });
    return r.ok && mapIdentity(r.map).contentHash === contentHash;
  };
  for (const form of [() => file, () => JSON.stringify(played)]) {
    const text = form();
    if (text !== undefined && (reads(text, false) || reads(text, true))) return text;
  }
  return null;
}
