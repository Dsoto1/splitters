import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHECKPOINT_STREAM_READS, SNAPSHOT_INTERVAL_TICKS, SnapshotStream, encodeSnapshots, initPhysics, loadMap, parseCheckpoint, rulesForMode, type GameEvent } from '@tiletrigger/shared';
import { BotFiller, Match, clumpArea, clumpInto, initNavigation } from '@tiletrigger/shared/match';
import { MAX_INFLATED_MESSAGE, Unzipper, Zipper, plainPiece } from '@tiletrigger/shared/peerZip';
import { MatchHost, sinkTo, type FromSimHost } from '../src/game/matchHost.ts';

/** The checkpoints for the friend who would take the match over, in a compressed stream of their own (HOST96-OVER; net/peerZip.ts). */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const bytes = (list: Uint8Array[]) => list.reduce((n, p) => n + p.length, 0);
/** A long text deflate can't make small, the same for the same seed. */
function noise(seed: number, length: number): string {
  let s = '';
  for (let x = seed; s.length < length; ) s += (x = (x * 1103515245 + 12345) & 0x7fffffff).toString(36);
  return s.slice(0, length);
}

describe("a link's second stream", () => {
  it('both streams come back whole, taking turns with each other and with the plain messages of the page', () => {
    const [a, b, un] = [new Zipper(), new Zipper(undefined, true), new Unzipper()];
    const read = (pieces: Uint8Array[]) => pieces.map((p) => un.piece(p)).at(-1);
    const big = noise(3, 200_000);
    for (let i = 0; i < 30; i++) {
      expect(read(a.pieces(`snapshot ${i} ${noise(i, 5000)}`))).toBe(`snapshot ${i} ${noise(i, 5000)}`);
      // (Pieces of 60,000 bytes: this one goes in several.)
      expect(read(b.pieces(`${big}${i}`))).toBe(`${big}${i}`);
      expect(read([plainPiece(`page ${i}`)])).toBe(`page ${i}`);
    }
    expect(b.pieces(big).length).toBeGreaterThan(1);
  });

  it("refuses a message of one stream inside the other's, and one that inflates past the cap", () => {
    const half = (second: boolean) => new Zipper(undefined, second).pieces(noise(7, 200_000))[0]!;
    for (const second of [false, true]) {
      const un = new Unzipper();
      expect(un.piece(half(second))).toBeNull();
      expect(() => un.piece(new Zipper(undefined, !second).pieces('x')[0]!)).toThrow('inside');
      const plain = new Unzipper();
      plain.piece(half(second));
      expect(() => plain.piece(plainPiece('x'))).toThrow('inside');
      const bomb = new Zipper(undefined, second).pieces('a'.repeat(MAX_INFLATED_MESSAGE + 1));
      const capped = new Unzipper();
      expect(() => bomb.forEach((p) => capped.piece(p))).toThrow('past');
    }
  });

  it('a new link under the same number starts both streams anew', () => {
    const out: FromSimHost[] = [];
    const sink = sinkTo((m) => out.push(m));
    for (let link = 0; link < 2; link++) {
      sink.compress!(1);
      out.length = 0;
      sink.send(1, 'first');
      sink.send(1, 'second', true);
      const un = new Unzipper();
      expect(out.map((m) => (m.k === 'bytes' ? un.piece(m.pieces[0]!) : null))).toEqual(['first', 'second']);
      sink.close(1, 0);
    }
  });
});

describe('what the checkpoints cost the friend who gets them', () => {
  /** A crowd of 96 on Frost Basin: `seconds` of what a friend standing by is sent, five checkpoints a second as at the crowd's thickest. */
  function crowd(hv: number, seconds: number) {
    const loaded = loadMap(readFileSync(fileURLToPath(new URL('../../../maps/frost_basin.json', import.meta.url)), 'utf8'));
    if (!loaded.ok) throw new Error('Frost Basin failed to load');
    const map = loaded.map;
    const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), teamSizes: [48, 48], scoreLimit: 0, timeLimitSeconds: 0 }, 42);
    const bots = new BotFiller(m);
    const me = bots.join('Host', undefined, 96)!;
    const friend = bots.join('Friend', undefined, 96)!;
    const out: FromSimHost[] = [];
    const sink = sinkTo((x) => out.push(x));
    sink.compress!(1);
    const host = new MatchHost(map, { name: 'Host', botFill: 96, difficulty: 'normal', selfKey: 'pk:host' } as ConstructorParameters<typeof MatchHost>[1], sink);
    const stream = new SnapshotStream();
    const remotes = new Map([[1, { id: 1, slot: friend.slot, early: null, stream, heardAt: Date.now(), rtt: 40, pk: 'friend', hv }]]);
    Object.assign(host as unknown as Record<string, unknown>, { match: m, control: { fill: 96, state: () => ({}) }, bots, me, remotes, successor: { id: 1, code: 'ABC234', askedAt: 0, since: 0 } });
    m.watchers.add(friend.slot);
    for (let i = 0; i < 120; i++) m.step();
    clumpInto(m, clumpArea(m, 20), undefined, 7);
    const un = new Unzipper();
    const sent = { snapshots: 0, checkpoints: 0, count: 0, chars: 0 };
    let pending: GameEvent[] = [];
    for (let i = 1; i <= seconds * 60; i++) {
      pending.push(...m.step());
      const kinds: ('snapshots' | 'checkpoints')[] = [];
      if (m.tick % SNAPSHOT_INTERVAL_TICKS === 0) {
        sink.send(1, encodeSnapshots(m.snapshot(pending), [{ slot: friend.slot, ack: 0, me: m.privateState(friend.slot), stream }])[0]!);
        pending = [];
        kinds.push('snapshots');
      }
      if (i % 12 === 0) {
        (host as unknown as { sendCheckpoint(): void }).sendCheckpoint();
        kinds.push('checkpoints');
      }
      const got = out.splice(0).filter((x) => x.k === 'bytes');
      expect(got.length).toBe(kinds.length);
      got.forEach((x, k) => {
        sent[kinds[k]!] += bytes(x.pieces);
        const text = x.pieces.map((p) => un.piece(p)).at(-1)!;
        if (kinds[k] !== 'checkpoints') return;
        sent.count++;
        sent.chars += text.length;
        expect(parseCheckpoint(JSON.stringify((JSON.parse(text) as { cp: unknown }).cp))).not.toBeNull();
      });
    }
    m.destroy();
    return sent;
  }

  it('in a crowd of 96 a checkpoint costs a tenth of its size; a build that reads only one stream still gets it whole', () => {
    const own = crowd(CHECKPOINT_STREAM_READS, 4);
    const shared = crowd(CHECKPOINT_STREAM_READS - 1, 4);
    const each = (s: typeof own) => s.checkpoints / s.count;
    console.log(`checkpoints of a crowd of 96 (${(own.chars / own.count / 1024).toFixed(0)} KB each): ${each(own).toFixed(0)} bytes in their own stream, ${each(shared).toFixed(0)} among the snapshots; snapshots ${(own.snapshots / 4096).toFixed(1)} and ${(shared.snapshots / 4096).toFixed(1)} KB/s`);
    expect(own.count).toBe(20);
    expect(own.chars / own.count).toBeGreaterThan(15_000);
    // (The first one, with nothing before it, is in the average.)
    expect(each(own)).toBeLessThan(own.chars / own.count / 10);
    expect(each(own)).toBeLessThan(each(shared) * 0.75);
  }, 180_000);
});
