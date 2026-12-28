import { beforeEach, vi } from 'vitest';
import { EditHistory, type MapDocument, type ScenarioLogic } from '@tiletrigger/shared';
import { freshBrowser, memoryIndexedDb } from './memoryIndexedDb.ts';
import { installFakeDom, type FakeElement } from './fakeDom.ts';

/**
 * MapMaker's Logic panel and saving on a stand-in editor (audit E01's tests: logicCaps, mapSaveGuard): the panel on a
 * fake DOM, a real history, MapSaving with recorded toasts, the library in a memory IndexedDB. The importing test
 * mocks ../src/mapIndex.ts and ../src/publishedMaps.ts (no built-in maps).
 */
export function useLogicEditorBrowser(): void {
  beforeEach(() => {
  freshBrowser(memoryIndexedDb());
  vi.stubGlobal('window', { setTimeout, clearTimeout, addEventListener: () => {} });
  vi.stubGlobal('sessionStorage', localStorage);
  });
}

export async function starter(): Promise<MapDocument> {
  const { starterMap } = await import('../src/editor/newMapSetup.ts');
  const m = starterMap(null);
  return { ...m, metadata: { ...m.metadata, id: 'map_caps', name: 'Caps' } };
}

/** The Logic panel and MapSaving on a stand-in editor: a real history, recorded toasts. */
export async function editor(doc?: MapDocument) {
  const root = installFakeDom();
  const { LogicPanel } = await import('../src/editor/logicPanel.ts');
  const { MapSaving } = await import('../src/editor/mapSaving.ts');
  const lib = await import('../src/localMaps.ts');
  await lib.initLocalMaps();
  const history = new EditHistory(doc ?? (await starter()));
  const toasts: [string, boolean][] = [];
  let panel: InstanceType<typeof LogicPanel>;
  const app = {
    history,
    get doc() {
      return history.doc;
    },
    toast: (t: string, bad = false) => void toasts.push([t, bad]),
    run: (label: string, cmd: Parameters<EditHistory['execute']>[1]) => (history.execute(label, cmd), true),
    topBar: { updateTopBar: () => {} },
    plan: { exit: () => {} },
    dress: { letGo: () => {} },
    adoptSelection: () => {},
    setLevel: () => {},
    view: { focus: () => {}, dropRetired: () => {} },
    refresh: () => {},
  };
  panel = new LogicPanel({
    doc: () => history.doc,
    commit: (label, after) => (history.execute(label, { kind: 'setLogic', before: history.doc.logic, after }), panel.render()),
    commitFactions: (label, after) => (history.execute(label, { kind: 'setFactions', before: history.doc.factions, after }), panel.render()),
    focusEntity: () => {},
    openChanged: () => {},
    refuse: (message: string) => void toasts.push([message, true]),
  });
  panel.open();
  const saving = new MapSaving(app as never);
  /** The panel's button with this label (the first, or the `n`th). */
  const button = (label: string, n = 0): FakeElement => {
    const all = root.all().filter((e) => e.tagName === 'button' && e.textContent === label);
    if (!all[n]) throw new Error(`no "${label}" button`);
    return all[n]!;
  };
  /** Save, then open the saved map as Open… does. */
  const saveAndReopen = async () => {
    const saved = await saving.save();
    const { openFromLibrary } = await import('../src/editor/storage.ts');
    return { saved, opened: await openFromLibrary(history.doc.metadata.id, true) };
  };
  return { root, panel, saving, history, toasts, button, saveAndReopen, lib };
}

export const logic = (h: EditHistory): ScenarioLogic => h.doc.logic;

