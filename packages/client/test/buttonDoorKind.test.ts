// A door a button opens (the card's "Opened by: a button": a rule and a lock) changed to a sensor door, on the card of a
// tile's wall and on the door's own: the button's rule stayed, so the card said the button opened it, and it opened by itself too.
import { EditHistory, applyCommand, builtInSetPieces, newMapDocument, newScenarioEntity, openerLogicCommand, type EditCommand, type MapDocument, type MapEntity } from '@tiletrigger/shared';
import { describe, expect, it, vi } from 'vitest';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { El, pageDom } from './pageDom.ts';

pageDom();
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string) {
    super('option');
    Object.assign(this, { textContent: label, value });
  }
});
vi.mock('virtual:map-index', () => ({ default: [] }));
const { wallCardSection } = await import('../src/editor/wallCardPanel.ts');
const { EntityInspector } = await import('../src/editor/entityInspector.ts');

type Door = Extract<MapEntity, { kind: 'door' }>;
/** A room whose south side is a doorway with an oak door in it, opened by a button. */
function map(): MapDocument {
  const doc = newMapDocument('Button', new Date(0));
  doc.classicStructure.tiles = [{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:S': 'door' } }];
  const door: Door = { ...(newScenarioEntity('door', [0, 0, -3.75], 0, doc) as Door), id: 'door_a', style: 'oak', auto: false, locked: true };
  doc.entities = [door, { ...newScenarioEntity('button', [12, 0, 12], 0, doc), id: 'button_a' } as MapEntity];
  return applyCommand(doc, openerLogicCommand(doc, 'door_a', 'button_a')!);
}
function opened() {
  const history = new EditHistory(map());
  const app = { get doc() { return history.doc; }, get viewDoc() { return history.doc; }, placeLib: builtInSetPieces(), run: (label: string, c: EditCommand) => (history.execute(label, c), true), fights: { wallRow: () => new El('div') }, inspector: { quickFacings: () => new El('div') }, thumbFor: () => null, toast: () => undefined };
  const door = () => history.doc.entities.find((e): e is Door => e.id === 'door_a')!;
  return { history, app: app as unknown as EditorApp, door };
}
const choose = (box: El, id: string, value: string) => {
  const sel = box.querySelector(`#${id}`)! as El & { value: string };
  sel.value = value;
  sel.dispatch('change');
};

describe('a button’s door made a sensor door', () => {
  const cards: Record<string, (app: EditorApp, door: Door) => void> = {
    'on the wall’s card': (app) => choose(wallCardSection(app, { kind: 'tile', tile: 'room', target: { cell: [0, 0, 0], side: 'S' } } as never) as unknown as El, 'ed-wall-door-kind', 'sensor'),
    'on the door’s own': (app, door) => {
      const box = new El('div');
      new EntityInspector(app).render(box as never, door);
      choose(box, 'ed-door-look', 'sensor');
    },
  };
  for (const [where, change] of Object.entries(cards)) {
    it(`${where}: it opens by itself and the button lets go of it, in one undo step`, () => {
      const o = opened();
      const before = JSON.stringify(o.history.doc);
      expect(o.history.doc.logic.rules).toHaveLength(1);
      change(o.app, o.door());
      expect([o.door().style, o.door().auto, o.door().locked, o.history.doc.logic.rules.length]).toEqual([undefined, true, false, 0]);
      o.history.undo();
      expect(JSON.stringify(o.history.doc)).toBe(before);
    });
  }
});
