// The Kind list of a door's card (editor/doorCard.ts): the sensor door is the sliding one that opens by itself.
import { describe, expect, it } from 'vitest';
import { SENSOR_DOOR, kindChosen, kindShown } from '../src/editor/doorCard.ts';

describe('the sensor door in the list of kinds', () => {
  it('is shown for a sliding door that opens by itself, and for no other', () => {
    expect(kindShown('sliding', true)).toBe(SENSOR_DOOR);
    expect([kindShown('sliding', false), kindShown('oak', true), kindShown(undefined, true)]).toEqual(['sliding', 'oak', undefined]);
  });

  it('chosen, the door opens by itself; a door that takes its place is opened by hand; any other choice leaves what opens it', () => {
    expect(kindChosen(SENSOR_DOOR, 'oak', false)).toEqual({ kind: 'sliding', opener: { kind: 'near' } });
    expect(kindChosen('oak', SENSOR_DOOR, true)).toEqual({ kind: 'oak', opener: { kind: 'press' } });
    expect(kindChosen('oak', 'blast', true)).toEqual({ kind: 'oak', opener: undefined });
    expect(kindChosen('', 'oak', false)).toEqual({ kind: undefined, opener: undefined });
  });
});
