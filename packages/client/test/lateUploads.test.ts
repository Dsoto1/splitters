import { describe, expect, it } from 'vitest';
import { UploadSpread } from '../src/game/charWarmup.ts';
import { spreadImageUploads } from '../src/game/lateUploads.ts';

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

const upload = (engine: { _prepareWebGLTexture: (...a: never[]) => void }, name: string, compressed = false) =>
  (engine._prepareWebGLTexture as unknown as (...a: unknown[]) => void).call(engine, { name }, '.jpg', null, {}, true, false, compressed);

describe('pictures uploaded in play', () => {
  it('go at once before the gate (the spreader off)', () => {
    const { engine, done } = fakeEngine();
    const spread = new UploadSpread(1);
    expect(spreadImageUploads(engine, spread)).toBe(true);
    upload(engine, 'a');
    upload(engine, 'b');
    expect(done).toEqual(['a@engine', 'b@engine']);
  });

  it('go one a frame in play, sharing the frame with characters\' maps, in the order they came', async () => {
    const { engine, done } = fakeEngine();
    const spread = new UploadSpread(1);
    spreadImageUploads(engine, spread);
    spread.setActive(true);
    spread.frame();
    // A character's map takes this frame's turn first.
    await spread.turn();
    upload(engine, 'gun1');
    upload(engine, 'gun2');
    upload(engine, 'gun3');
    await flush();
    expect(done).toEqual([]);
    spread.frame();
    await flush();
    expect(done).toEqual(['gun1@engine']);
    spread.frame();
    await flush();
    expect(done).toEqual(['gun1@engine', 'gun2@engine']);
    // The match ends: everything still waiting goes.
    spread.setActive(false);
    await flush();
    expect(done).toEqual(['gun1@engine', 'gun2@engine', 'gun3@engine']);
  });

  it('leaves compressed files alone', () => {
    const { engine, done } = fakeEngine();
    const spread = new UploadSpread(1);
    spreadImageUploads(engine, spread);
    spread.setActive(true);
    spread.frame();
    void spread.turn();
    upload(engine, 'dds', true);
    expect(done).toEqual(['dds(c)@engine']);
  });

  it('wraps an engine once, and nothing without the method', async () => {
    const { engine, done } = fakeEngine();
    const spread = new UploadSpread(1);
    spreadImageUploads(engine, spread);
    spreadImageUploads(engine, spread);
    spread.setActive(true);
    upload(engine, 'a');
    await flush();
    expect(done).toEqual(['a@engine']);
    expect(spreadImageUploads({}, spread)).toBe(false);
  });
});
