// The inspector's group card and the outliner's rows for groups in groups (NEXT-FORMAT 3; docs/MAPMAKER_BLOCKS.md 3.2).
import { describe, expect, it } from 'vitest';
import { newMapDocument, type MapDocument, type MapGroup } from '@tiletrigger/shared';
import { groupWords } from '../src/editor/groupPanel.ts';

const doc: MapDocument = {
  ...newMapDocument('Groups'),
  groups: [
    { id: 'sinks', name: 'Sinks', members: ['a', 'b'], in: 'room' },
    { id: 'room', members: ['c'], from: { room: 'bathroom', at: [0, 0, 0], yaw: 0, size: [4, 4] }, own: true },
  ],
};
const words = (id: string) => groupWords(doc, doc.groups!.find((g) => g.id === id) as MapGroup);

describe('what the group card says', () => {
  it('how much it holds, the groups in it too, and what furnished it', () => {
    expect(words('room')).toBe('Bathroom by Dress room, changed by hand since. 3 things kept together, 1 group among them: a click on any picks them all (Alt-click: just that one). Move, turn, mirror (M), duplicate and copy it as one.');
  });
  it('what a click picks from inside another', () => {
    expect(words('sinks')).toMatch(/^2 things kept together: a click on any picks all of the outermost group it lies in/);
  });
});
