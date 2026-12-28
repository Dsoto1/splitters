import { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { describe, expect, it, vi } from 'vitest';
import { UploadSpread } from '../src/game/charWarmup.ts';
import { IMAGE_BUDGET_MS, IMAGE_EVERY_MAX, IMAGE_LATE_PER_FRAME, IMAGE_MAX_WAIT_MS, LateImages, imageBudget, imageEvery, decodeBeside, spreadImageUploads } from '../src/game/lateUploads.ts';

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

/**
 * A stand-in engine: records which textures reached the card, and on which `this`; each upload takes `cost` ms of the
 * test's clock (a texture's name `big…` takes 20).
 */
function setup(level = 0) {
  const clock = { t: 0 };
  const done: string[] = [];
  const engine = {
    self: 'engine',
    _contextWasLost: false,
    _prepareWebGLTexture(this: { self: string }, tex: { name: string }, _ext: string, _scene: unknown, _img: unknown, _invertY: unknown, _noMip: unknown, isCompressed: boolean) {
      clock.t += tex.name.startsWith('big') ? 20 : 1;
      done.push(`${tex.name}${isCompressed ? '(c)' : ''}@${this.self}`);
    },
  };
  const spread = new UploadSpread(1);
  const lvl = { v: level };
  const late = new LateImages(spread, () => lvl.v, () => clock.t);
  expect(spreadImageUploads(engine, late)).toBe(true);
  const upload = (name: string, compressed = false) => (engine._prepareWebGLTexture as unknown as (...a: unknown[]) => void).call(engine, { name }, '.jpg', null, {}, true, false, compressed);
  /** A frame as the view runs it: the spreader's turn first, then the pictures'; 16 ms later than the last. */
  const frame = async () => {
    clock.t += 16;
    spread.frame();
    late.frame();
    await flush();
  };
  return { engine, done, spread, late, lvl, upload, frame, clock };
}

describe('pictures uploaded in play', () => {
  it('go at once before the gate (the spreader off)', () => {
    const { done, upload } = setup();
    upload('a');
    upload('b');
    expect(done).toEqual(['a@engine', 'b@engine']);
  });

  it('go within a frame\'s budget in play, in the order they came: small ones together, a big one alone', async () => {
    const { done, spread, upload, frame, late } = setup();
    spread.setActive(true);
    for (const n of ['big1', 'big2', 'a', 'b', 'c']) upload(n);
    expect(done).toEqual([]);
    await frame();
    expect(done).toEqual(['big1@engine']);
    await frame();
    expect(done).toEqual(['big1@engine', 'big2@engine']);
    await frame();
    expect(done).toEqual(['big1@engine', 'big2@engine', 'a@engine', 'b@engine', 'c@engine']);
    expect(late.pending).toBe(0);
  });

  it('let everything waiting go when the match ends', async () => {
    const { done, spread, upload, late } = setup();
    spread.setActive(true);
    upload('a');
    upload('b');
    spread.setActive(false);
    late.flush();
    expect(done).toEqual(['a@engine', 'b@engine']);
    // (And off, a frame lets anything left go too.)
    spread.setActive(true);
    upload('c');
    spread.setActive(false);
    late.frame();
    expect(done).toEqual(['a@engine', 'b@engine', 'c@engine']);
  });

  it("wait while a character's map waits: characters first", async () => {
    const { done, spread, upload, frame } = setup();
    spread.setActive(true);
    const chars: string[] = [];
    // This frame's turn taken by a character's map, and two more characters' maps waiting.
    spread.frame();
    void spread.turn().then(() => chars.push('c1'));
    void spread.turn().then(() => chars.push('c2'));
    void spread.turn().then(() => chars.push('c3'));
    upload('gun');
    await frame();
    await flush();
    expect(chars).toEqual(['c1', 'c2']);
    expect(done).toEqual([]);
    // The last character's map goes this frame (none left waiting when the pictures' turn comes): the gun's goes too.
    await frame();
    expect(chars).toEqual(['c1', 'c2', 'c3']);
    expect(done).toEqual(['gun@engine']);
  });

  it('go less often and one at a time while the frame governor cuts', async () => {
    const { done, spread, upload, frame } = setup(1);
    spread.setActive(true);
    for (const n of ['a', 'b', 'c']) upload(n);
    for (let i = 0; i < IMAGE_EVERY_MAX * 2; i++) await frame();
    expect(done).toEqual(['a@engine', 'b@engine']);
  });

  it('never wait longer than IMAGE_MAX_WAIT_MS, characters or not', async () => {
    const { done, spread, upload, frame, clock, late } = setup();
    spread.setActive(true);
    // A character's map waiting all along (its turn never given), and a picture behind it.
    spread.frame();
    void spread.turn();
    void spread.turn();
    upload('gun');
    late.frame();
    expect(done).toEqual([]);
    clock.t += IMAGE_MAX_WAIT_MS;
    late.frame();
    expect(done).toEqual(['gun@engine']);
    expect(late.stats.late).toBe(1);
    void frame;
  });

  it('let only a couple of overdue pictures through a frame beyond its budget, so a slow machine\'s backlog doesn\'t stack', () => {
    const { done, spread, upload, clock, late } = setup();
    spread.setActive(true);
    spread.frame();
    void spread.turn();
    void spread.turn();
    for (const n of ['a', 'b', 'c', 'd', 'e']) upload(n);
    clock.t += IMAGE_MAX_WAIT_MS;
    // A character's map waiting: no budget for pictures, only the overdue ones, IMAGE_LATE_PER_FRAME a frame.
    late.frame();
    expect(done).toHaveLength(IMAGE_LATE_PER_FRAME);
    late.frame();
    expect(done).toHaveLength(IMAGE_LATE_PER_FRAME * 2);
  });

  it('leave compressed files and a lost context\'s rebuild alone, and wrap an engine once', async () => {
    const { engine, done, spread, upload, frame, late } = setup();
    spread.setActive(true);
    spreadImageUploads(engine, late);
    upload('dds', true);
    expect(done).toEqual(['dds(c)@engine']);
    engine._contextWasLost = true;
    upload('rebuilt');
    expect(done).toEqual(['dds(c)@engine', 'rebuilt@engine']);
    engine._contextWasLost = false;
    upload('a');
    await frame();
    expect(done).toEqual(['dds(c)@engine', 'rebuilt@engine', 'a@engine']);
    expect(spreadImageUploads({}, late)).toBe(false);
  });
});

describe('the frame governor', () => {
  it('spaces pictures every frame at rest and every IMAGE_EVERY_MAX at its most', () => {
    expect(imageEvery(0)).toBe(1);
    expect(imageEvery(1)).toBe(IMAGE_EVERY_MAX);
    expect(imageEvery(0.5)).toBe(3);
    expect(imageEvery(-1)).toBe(1);
    expect(imageEvery(9)).toBe(IMAGE_EVERY_MAX);
  });

  it('shrinks the frame\'s budget to the first picture alone', () => {
    expect(imageBudget(0)).toBe(IMAGE_BUDGET_MS);
    expect(imageBudget(0.5)).toBe(IMAGE_BUDGET_MS / 2);
    expect(imageBudget(1)).toBe(0);
  });
});

describe("a model's JPEG in play", () => {
  it('is decoded beside the page, sent in its turn and let go; everything else goes the way it always went', async () => {
    const asked: string[] = [];
    let fails = false;
    const closed: string[] = [];
    const made = vi.fn(async (_blob: Blob, _options: ImageBitmapOptions) => {
      if (fails) throw new Error('not here');
      return { bitmap: true, close: () => closed.push('closed') } as unknown as ImageBitmap;
    });
    vi.stubGlobal('createImageBitmap', made);
    const was = AbstractEngine._FileToolsLoadImage;
    AbstractEngine._FileToolsLoadImage = ((_input: unknown, onLoad: (img: unknown) => void, _e: unknown, _o: unknown, mime: string) => (asked.push(mime), onLoad({ img: true }), null)) as unknown as typeof was;
    try {
      const { engine, done, spread, late, frame } = setup();
      const texture = { name: 'gun', invertY: false };
      const e = Object.assign(engine, { _features: { forceBitmapOverHTMLImageElement: false }, getLoadedTexturesCache: () => [texture] });
      decodeBeside(spread);
      const got: unknown[] = [];
      /** As the engine asks for a picture, and hands what comes to the card. */
      const load = async (input: unknown = new Uint8Array(4), mime = 'image/jpeg') => {
        AbstractEngine._FileToolsLoadImage(input as Uint8Array, (img) => {
          got.push(img);
          (e._prepareWebGLTexture as unknown as (...a: unknown[]) => void).call(e, texture, '.jpg', null, img, false, false, false);
        }, () => {}, null, mime, undefined, e as unknown as AbstractEngine);
        await flush();
      };
      await load();
      expect([made.mock.calls.length, asked.length, done.length], 'on the loading screen: as before').toEqual([0, 1, 1]);
      spread.setActive(true);
      await load();
      expect(got.at(-1)).toMatchObject({ bitmap: true });
      expect(made.mock.calls[0]![0].type).toBe('image/jpeg');
      expect(made.mock.calls[0]![1], 'the pixels an <img> gives').toEqual({ premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      expect([done.length, closed.length], 'it waits for its frame').toEqual([1, 0]);
      await frame();
      expect([done.length, closed.length, late.pending]).toEqual([2, 1, 0]);
      // Not a JPEG, a file by its address, one stored upside down, a context being rebuilt: the way they always went.
      const before = made.mock.calls.length;
      await load(new Uint8Array(4), 'image/png');
      await load('textures/wall.jpg');
      texture.invertY = true;
      await load();
      texture.invertY = false;
      e._contextWasLost = true;
      await load();
      e._contextWasLost = false;
      expect([made.mock.calls.length - before, asked.length]).toEqual([0, 5]);
      // A browser that can't decode it so.
      fails = true;
      await load();
      expect(asked.length).toBe(6);
      expect(got.at(-1)).toEqual({ img: true });
    } finally {
      AbstractEngine._FileToolsLoadImage = was;
      vi.unstubAllGlobals();
    }
  });
});
