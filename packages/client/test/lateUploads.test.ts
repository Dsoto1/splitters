import { describe, expect, it } from 'vitest';
import { UploadSpread } from '../src/game/charWarmup.ts';
import { IMAGE_EVERY_MAX, LateImages, imageEvery, spreadImageUploads } from '../src/game/lateUploads.ts';

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

/** A stand-in engine: records which textures reached the card, and on which `this`. */
function fakeEngine() {
  const done: string[] = [];
  const engine = {
    self: 'engine',
    _prepareWebGLTexture(this: { self: string }, tex: { name: string }, _ext: string, _scene: unknown, _img: unknown, _invertY: unknown, _noMip: unknown, isCompressed: boolean) {
      done.push(`${tex.name}${isCompressed ? '(c)' : ''}@${this.self}`);
    },
  };
  return { engine, done };
}

const upload = (engine: object, name: string, compressed = false) =>
  ((engine as { _prepareWebGLTexture: (...a: unknown[]) => void })._prepareWebGLTexture).call(engine, { name }, '.jpg', null, {}, true, false, compressed);

/** A frame as the view runs it: the spreader's turn first, then the pictures'. */
const frame = async (spread: UploadSpread, late: LateImages) => {
  spread.frame();
  late.frame();
  await flush();
};

function setup(level = 0) {
  const { engine, done } = fakeEngine();
  const spread = new UploadSpread(1);
  const lvl = { v: level };
  const late = new LateImages(spread, () => lvl.v);
  expect(spreadImageUploads(engine, late)).toBe(true);
  return { engine, done, spread, late, lvl };
}

describe('pictures uploaded in play', () => {
  it('go at once before the gate (the spreader off)', () => {
    const { engine, done } = setup();
    upload(engine, 'a');
    upload(engine, 'b');
    expect(done).toEqual(['a@engine', 'b@engine']);
  });

  it('go one a frame in play, in the order they came', async () => {
    const { engine, done, spread, late } = setup();
    spread.setActive(true);
    upload(engine, 'gun1');
    upload(engine, 'gun2');
    upload(engine, 'gun3');
    expect(done).toEqual([]);
    await frame(spread, late);
    expect(done).toEqual(['gun1@engine']);
    await frame(spread, late);
    expect(done).toEqual(['gun1@engine', 'gun2@engine']);
    // The match ends: everything still waiting goes.
    spread.setActive(false);
    late.flush();
    await flush();
    expect(done).toEqual(['gun1@engine', 'gun2@engine', 'gun3@engine']);
  });

  it("wait while a character's map waits: characters first", async () => {
    const { engine, done, spread, late } = setup();
    spread.setActive(true);
    const chars: string[] = [];
    // This frame's turn taken by a character's map, and two more characters' maps waiting.
    spread.frame();
    void spread.turn().then(() => chars.push('c1'));
    void spread.turn().then(() => chars.push('c2'));
    void spread.turn().then(() => chars.push('c3'));
    upload(engine, 'gun');
    late.frame();
    await flush();
    expect(chars).toEqual(['c1']);
    expect(done).toEqual([]);
    await frame(spread, late);
    await frame(spread, late);
    expect(chars).toEqual(['c1', 'c2', 'c3']);
    expect(done).toEqual([]);
    // No character left waiting: the gun's map has its turn.
    await frame(spread, late);
    expect(done).toEqual(['gun@engine']);
  });

  it('go less often while the frame governor cuts', async () => {
    const { engine, done, spread, late } = setup(1);
    spread.setActive(true);
    for (const n of ['a', 'b', 'c']) upload(engine, n);
    for (let i = 0; i < IMAGE_EVERY_MAX * 2; i++) await frame(spread, late);
    expect(done).toEqual(['a@engine', 'b@engine']);
  });

  it('leaves compressed files alone, and wraps an engine once', async () => {
    const { engine, done, spread, late } = setup();
    spread.setActive(true);
    spreadImageUploads(engine, late);
    upload(engine, 'dds', true);
    expect(done).toEqual(['dds(c)@engine']);
    upload(engine, 'a');
    await frame(spread, late);
    expect(done).toEqual(['dds(c)@engine', 'a@engine']);
    expect(spreadImageUploads({}, late)).toBe(false);
  });
});

describe('imageEvery', () => {
  it('is every frame with the governor at rest and every IMAGE_EVERY_MAX at its most', () => {
    expect(imageEvery(0)).toBe(1);
    expect(imageEvery(1)).toBe(IMAGE_EVERY_MAX);
    expect(imageEvery(0.5)).toBe(3);
    expect(imageEvery(-1)).toBe(1);
    expect(imageEvery(9)).toBe(IMAGE_EVERY_MAX);
  });
});
