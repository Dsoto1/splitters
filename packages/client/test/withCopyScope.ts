// The question whom a change to a linked copy is for (editor/copyScope.ts), on a test's stand-in for MapMaker: it asks nothing
// where a structure has one copy, but it is what makes the change. What the stand-in lacks of what it reads is put in.
import { piecesFor, type MapDocument, type SetPieceLibrary } from '@tiletrigger/shared';
import { CopyScope } from '../src/editor/copyScope.ts';
import type { EditorApp } from '../src/editor/editorApp.ts';

export function withCopyScope<T extends { doc: MapDocument; placeLib?: SetPieceLibrary }>(app: T, lib: SetPieceLibrary): T & { copyScope: CopyScope } {
  const has: Partial<Record<keyof EditorApp, unknown>> = {
    inPlace: null,
    pointerAt: null,
    designer: { on: false },
    build: { update: () => undefined },
    hover: { updateHover: () => undefined },
    inspector: { renderInspector: () => undefined },
    placementOf: (id: string) => app.doc.setPieces?.find((p) => p.id === id),
    sectionsOf: (id: string) => [id],
    selWhole: () => (app as { selection?: { setPieces?: string[] } }).selection?.setPieces ?? [],
    pieceDef: (id: string) => piecesFor(app.doc, lib).get(id),
  };
  for (const [k, v] of Object.entries(has)) if (!(k in app)) Object.defineProperty(app, k, { value: v, writable: true, configurable: true });
  if (!('oneDoc' in app)) Object.defineProperty(app, 'oneDoc', { get: () => app.doc, configurable: true });
  return Object.defineProperty(app, 'copyScope', { value: new CopyScope(app as unknown as EditorApp), configurable: true }) as T & { copyScope: CopyScope };
}
