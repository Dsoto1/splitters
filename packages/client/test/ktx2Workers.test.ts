/**
 * A texture worker that doesn't start (content/ktx2Workers.ts): its script asked for while the connection was away. With Babylon's own pool the
 * texture waited for ever, and after as many of them as there are workers no character showed any more until the page was loaded anew.
 * Asked for here as the texture loader does it: Babylon's KhronosTextureContainer2, a worker's end of it played by the test.
 */
import { KhronosTextureContainer2 } from '@babylonjs/core/Misc/khronosTextureContainer2';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decoderPool } from '../src/content/ktx2Workers.ts';

/** A worker that starts at once and decodes at once; `bad`: how many textures the next worker made fails at. */
class FakeWorker extends EventTarget {
  static made: FakeWorker[] = [];
  static bad = 0;
  ended = false;
  private bad = FakeWorker.bad;
  constructor(readonly url: string) {
    super();
    FakeWorker.bad = 0;
    FakeWorker.made.push(this);
  }
  postMessage(m: { action: string }): void {
    if (this.ended) return;
    const say = (data: unknown) => queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data })));
    if (m.action === 'init') say({ action: 'init' });
    if (m.action === 'decode') say(this.bad-- > 0 ? { action: 'decoded', success: false, msg: 'no transcoder' } : { action: 'decoded', success: true, decodedData: 'pixels' });
  }
  terminate(): void {
    this.ended = true;
  }
}

const SIZE = 2;
type Decoder = { _decodeAsync(data: Uint8Array): Promise<unknown> };
const decode = (): Promise<unknown> => (new KhronosTextureContainer2({ getCaps: () => ({}) } as never) as unknown as Decoder)._decodeAsync(new Uint8Array(4));
/** How a texture ended, without failing the test: what it decoded to, why it didn't, or that it still waits. */
const ended = (p: Promise<unknown>) => {
  const seen = { how: 'still waiting' };
  p.then((v) => (seen.how = String(v)), (e: { message: string }) => (seen.how = `failed: ${e.message}`));
  return seen;
};

describe('the texture workers start from memory, and one that failed is no loss (ktx2Workers.ts)', () => {
  /** The connection is there. */
  let line = true;
  const ask = vi.fn(async () => {
    if (!line) throw new Error('no line');
    return 'var KTX2DECODER={};';
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('location', { href: 'https://play.example/' });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    FakeWorker.made = [];
    line = true;
    ask.mockClear();
    KhronosTextureContainer2.WorkerPool = decoderPool({ jsDecoderModule: 'ktx2/decoder.js', wasmZSTDDecoder: null }, SIZE, ask);
  });
  afterEach(() => {
    KhronosTextureContainer2.WorkerPool = undefined;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('asks for the script once: later workers start without the network', async () => {
    const first = ended(decode());
    await vi.advanceTimersByTimeAsync(10);
    expect(first.how).toBe('pixels');
    expect(ask).toHaveBeenCalledWith('https://play.example/ktx2/decoder.js');
    // A second without work: the worker is ended. The next texture's starts with the line away.
    await vi.advanceTimersByTimeAsync(3000);
    expect(FakeWorker.made.map((w) => w.ended)).toEqual([true]);
    line = false;
    const second = ended(decode());
    await vi.advanceTimersByTimeAsync(10);
    expect(second.how).toBe('pixels');
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('the line away for a moment as the first ones start: the textures wait for it and come', async () => {
    line = false;
    const all = [decode(), decode(), decode()].map(ended);
    await vi.advanceTimersByTimeAsync(1000);
    expect(all.map((x) => x.how)).toEqual(['still waiting', 'still waiting', 'still waiting']);
    line = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(all.map((x) => x.how)).toEqual(['pixels', 'pixels', 'pixels']);
  });

  it('away for long: every texture is told so, more of them than there are workers, and with the line back the next one comes', async () => {
    line = false;
    const all = [decode(), decode(), decode(), decode(), decode()].map(ended);
    await vi.advanceTimersByTimeAsync(30_000);
    for (const x of all) expect(x.how).toMatch(/^failed: the texture decoder didn't start \(no line\)/);
    expect(FakeWorker.made).toHaveLength(0);
    line = true;
    const next = ended(decode());
    await vi.advanceTimersByTimeAsync(10);
    expect(next.how).toBe('pixels');
  });

  it("a worker that failed at a texture is ended, and what waited for it goes to another", async () => {
    FakeWorker.bad = 9; // (its transcoder never came: it fails at everything, for as long as it lives)
    const all = [decode(), decode(), decode(), decode()].map(ended);
    await vi.advanceTimersByTimeAsync(10);
    expect(all.map((x) => x.how)).toEqual(['failed: no transcoder', 'pixels', 'pixels', 'pixels']);
    expect(FakeWorker.made[0]!.ended).toBe(true);
    const next = ended(decode());
    await vi.advanceTimersByTimeAsync(10);
    expect(next.how).toBe('pixels');
  });
});
