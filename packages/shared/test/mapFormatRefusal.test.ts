import { describe, expect, it } from 'vitest';
import { MAP_FORMAT_VERSION, MF_INTRODUCED, PROTOCOL_VERSION, mapFormatRefusal, parseClientMessage } from '../src/index.ts';

// GPT audit MV01 (owner, 2026-12-15; docs/ADMISSION_COMPATIBILITY.md, policy A): who a host lets in by the map format
// it sends and the guest's hello `mf`.
describe('mapFormatRefusal', () => {
  it('a guest that reads the format sent (or newer) gets in', () => {
    expect(mapFormatRefusal(MAP_FORMAT_VERSION, MAP_FORMAT_VERSION)).toBeNull();
    expect(mapFormatRefusal(MAP_FORMAT_VERSION, MAP_FORMAT_VERSION + 3)).toBeNull();
  });
  it('a guest that reads an older format is refused, with an update message naming both formats', () => {
    expect(mapFormatRefusal(80, 78)).toBe('This game runs a newer map format (v80; yours reads up to v78). Reload the page to update, or pick another game.');
  });
  it('the refusal says it once (MV-WORDING, 2026-12-21): each format named once, "newer" once, one sentence before the advice', () => {
    const line = mapFormatRefusal(80, 78)!;
    expect(line.match(/v80/g)).toHaveLength(1);
    expect(line.match(/v78/g)).toHaveLength(1);
    expect(line.match(/newer/g)).toHaveLength(1);
    // The pages' own lines for the same case (client rejoinPolicy.ts leaveMessage, the lobby's tip) begin the same way,
    // and the dedicated server's tests read it by this pattern.
    expect(line).toMatch(/^This game runs a newer map format \(v80; yours reads up to v78\)\./);
    expect(line).toMatch(/newer map format.*Reload the page to update/);
  });
  it('no `mf` (an older build): refused above MF_INTRODUCED, let in at or below it', () => {
    expect(mapFormatRefusal(MF_INTRODUCED + 1, undefined)).toMatch(new RegExp(`reads up to v${MF_INTRODUCED}\\)`));
    expect(mapFormatRefusal(MF_INTRODUCED, undefined)).toBeNull();
    expect(mapFormatRefusal(MF_INTRODUCED - 5, undefined)).toBeNull();
  });
  it('MF_INTRODUCED is the format this build reads (it ships with the field: raise neither by hand)', () => {
    expect(MF_INTRODUCED).toBeLessThanOrEqual(MAP_FORMAT_VERSION);
  });
});

describe("the hello's `mf`", () => {
  const hello = (mf: unknown) => parseClientMessage(JSON.stringify({ t: 'hello', protocol: PROTOCOL_VERSION, name: 'A', mf }));
  it('is kept when it is a whole number from 1 to 9999', () => {
    expect(hello(78)).toMatchObject({ mf: 78 });
  });
  it('is dropped otherwise (the hello itself still parses)', () => {
    for (const bad of [0, -1, 1.5, '78', 10000, null]) {
      const m = hello(bad);
      expect(m).toMatchObject({ t: 'hello' });
      expect(m).not.toHaveProperty('mf');
    }
  });
});
