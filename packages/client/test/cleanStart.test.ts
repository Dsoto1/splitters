import { describe, expect, it, vi } from 'vitest';
import { CLEAN_FROM_BYTES, cleanStart, ROOM_BYTES } from '../src/game/cleanStart.ts';

const page = (over: object = {}) => ({ used: 3.1e9 as number | null, deviceGB: 8 as number | undefined, touch: false, room: vi.fn(), ...over });

describe("the browser's big clean-up, behind the loading screen (cleanStart.ts)", () => {
  it('asks for one room where there is something to clean', () => {
    const p = page();
    expect(cleanStart(p)).toBe(true);
    expect(p.room.mock.calls).toEqual([[ROOM_BYTES]]);
  });

  it('leaves alone: little in use, a phone, a small computer, a browser that tells nothing', () => {
    for (const p of [page({ used: CLEAN_FROM_BYTES - 1 }), page({ touch: true }), page({ deviceGB: 4 }), page({ deviceGB: undefined }), page({ used: null })]) {
      expect(cleanStart(p)).toBe(false);
      expect(p.room).not.toHaveBeenCalled();
    }
  });

  it('goes on with the start when the browser refuses the room', () => {
    expect(cleanStart(page({ room: () => { throw new RangeError('Array buffer allocation failed'); } }))).toBe(false);
  });
});
