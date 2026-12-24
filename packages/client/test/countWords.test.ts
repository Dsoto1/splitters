// A count of one reads as one in what MapMaker says ("Settled 1 prop"; until 2026-12-23 "1 props"): editorDom.ts plural.
import { expect, it } from 'vitest';
import { newMapDocument, newTerrain, type MapEntity } from '@tiletrigger/shared';
import { SelectionEdits } from '../src/editor/selectionEdits.ts';

it('one prop settled is one prop', () => {
  const said = (props: number) => {
    const entities = Array.from({ length: props }, (_, i) => ({ id: `p${i}`, kind: 'prop', model: 'kit.drum.steel', position: [i * 3, 1, 0], yaw: 0, scale: 1, solid: true }) as MapEntity);
    const doc = { ...newMapDocument('Settle'), terrain: newTerrain(64, 2), entities };
    let toast = '';
    SelectionEdits.prototype.settleProps.call({ app: { doc, viewDoc: doc, run: () => true, toast: (t: string) => (toast = t) } } as never);
    return toast;
  };
  expect([said(1), said(2)]).toEqual(['Settled 1 prop', 'Settled 2 props']);
});
