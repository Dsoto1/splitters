import { describe, expect, it } from 'vitest';
import { CLEAN_FROM_BYTES, cleanStart, lastCleanStart, ROOM_BYTES } from '../src/game/cleanStart.ts';

/** A page whose memory falls to `clean` at the `at`-th room asked for (0: never). */
function page(over: { used?: number | null; clean?: number; at?: number; deviceGB?: number; touch?: boolean; refuse?: boolean } = {}) {
  let used = over.used === undefined ? 3.1e9 : over.used;
  const asked: number[] = [];
  return {
    asked,
    used: () => used,
    deviceGB: 'deviceGB' in over ? over.deviceGB : 8,
    touch: over.touch ?? false,
    room: (bytes: number) => {
      asked.push(bytes);
      if (over.refuse) throw new RangeError('Array buffer allocation failed');
      if (asked.length === (over.at ?? 1)) used = over.clean ?? 1.2e9;
    },
    wait: async () => {},
    now: () => 0,
  };
}

describe("the browser's big clean-up, behind the loading screen (cleanStart.ts)", () => {
  it('asks for one room and stops once memory has fallen', async () => {
    const p = page();
    await cleanStart(p);
    expect(p.asked).toEqual([ROOM_BYTES]);
    expect(lastCleanStart).toMatchObject({ beforeMB: 3100, afterMB: 1200, tries: 1 });
  });

  it('asks again while nothing has fallen, three times at most', async () => {
    const second = page({ at: 2 });
    await cleanStart(second);
    expect(second.asked).toHaveLength(2);
    const never = page({ at: 0 });
    await cleanStart(never);
    expect(never.asked).toHaveLength(3);
  });

  it('leaves alone: little in use, a phone, a small computer, a browser that tells nothing', async () => {
    for (const p of [page({ used: CLEAN_FROM_BYTES - 1 }), page({ touch: true }), page({ deviceGB: 4 }), page({ deviceGB: undefined }), page({ used: null })]) {
      await cleanStart(p);
      expect(p.asked).toEqual([]);
      expect(lastCleanStart).toBeNull();
    }
  });

  it('goes on with the start when the browser refuses the room', async () => {
    const p = page({ refuse: true });
    await expect(cleanStart(p)).resolves.toBeUndefined();
    expect(p.asked).toHaveLength(1);
  });
});
