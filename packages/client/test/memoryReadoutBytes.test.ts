import { describe, expect, it } from 'vitest';
import { textureBytes } from '../src/memoryReadout.ts';

describe('the memory readout counts compressed maps at their size (memoryReadout.ts)', () => {
  it('ETC2 RGB and BC1 at half a byte a texel, ASTC and BC7 at one, RGBA at four', () => {
    const side = { width: 1024, height: 1024 };
    expect(textureBytes({ ...side, format: 0x9274 })).toBe(512 * 1024); // ETC2 RGB (ETC1S colour on Macs and phones)
    expect(textureBytes({ ...side, format: 0x9275 })).toBe(512 * 1024); // its sRGB form
    expect(textureBytes({ ...side, format: 0x83f0 })).toBe(512 * 1024); // BC1 (ETC1S where only S3TC is offered)
    expect(textureBytes({ ...side, format: 0x83f3 })).toBe(1024 * 1024); // BC3
    expect(textureBytes({ ...side, format: 0x93b0 })).toBe(1024 * 1024); // ASTC 4x4
    expect(textureBytes({ ...side, format: 0x8e8c })).toBe(1024 * 1024); // BC7
    expect(textureBytes({ ...side, format: 5, type: 0 })).toBe(4 * 1024 * 1024);
  });
});
