// The dialog before a Structure theme change (editor/themeChangeDialog.ts), in words: the frames of doors and windows in
// built walls follow the theme's trim whatever the wall is painted, so they are named; "Keep current look" keeps them too.
import { applyCommand, builtInSetPieces, changeStyleCommand, newMapDocument, openingCommand, roomCommand, type EditCommand, type MapDocument } from '@tiletrigger/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { changeStructureTheme } from '../src/editor/themeChangeDialog.ts';

const lib = builtInSetPieces();
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, r.command);
};

/** A room of the Build tool in the Prototype theme, with a door or with whole walls. */
const house = (door: boolean): MapDocument => {
  const blank = newMapDocument('Frames');
  const doc: MapDocument = { ...blank, classicStructure: { ...blank.classicStructure, tiles: [], theme: 'core.prototype' }, terrain: null };
  const built = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
  return door ? run(built, openingCommand(built, { bay: [0, 0], side: 'S' }, 0, 'door')) : built;
};

/** The page: whatever dialog opened, and its buttons. */
let dialog: { innerHTML: string } | null;
let clicks: Record<string, () => void>;
beforeEach(() => {
  dialog = null;
  clicks = {};
  vi.stubGlobal('document', {
    getElementById: (id: string) => (id === 'editor' ? { append: () => {} } : null),
    createElement: () =>
      (dialog = {
        innerHTML: '',
        showModal: () => {},
        close: () => {},
        remove: () => {},
        addEventListener: () => {},
        querySelector: (sel: string) => ({ checked: false, focus: () => {}, addEventListener: (_: string, fn: () => void) => (clicks[sel] = fn) }),
      } as { innerHTML: string }),
  });
});
afterEach(() => vi.unstubAllGlobals());

/** MapMaker with `doc` open, asked for another Structure theme: the dialog's note, and what the toasts say after a click. */
function ask(doc: MapDocument, to: string): { note: string; lines: string; toasts: string[]; click: (button: string) => void } {
  const toasts: string[] = [];
  const app = { doc, setPieceLib: lib, drawnBoxes: () => undefined, run: () => true, toast: (t: string) => toasts.push(t) };
  changeStructureTheme(app as unknown as EditorApp, to);
  const note = /id="ed-theme-keep-note">([^<]*)</.exec(dialog?.innerHTML ?? '')?.[1] ?? '';
  return { note: note.replace(/&#39;/g, "'"), lines: (dialog?.innerHTML ?? '').replace(/<[^>]*>/g, ''), toasts, click: (b) => clicks[b]!() };
}

describe('the frames of doors and windows in built walls', () => {
  it('are named among what changes, and kept with "Keep current look"', () => {
    const { note, lines, toasts, click } = ask(house(true), 'core.tomb');
    expect(lines).toContain('The frames of doors and windows in 1 built wall follow the theme and will change.');
    expect(note).toContain("what is built now keeps today's look");
    expect(note).not.toMatch(/frame/i);
    expect(note).toMatch(/Either way it is one undo step\.$/);
    click('#ed-theme-keep');
    expect(toasts).toEqual(['Structure theme: Desert Tomb · what is built keeps its look']);
  });

  it('nothing about them where no wall has an opening', () => {
    const { note, lines, toasts, click } = ask(house(false), 'core.tomb');
    expect(note).toContain("what is built now keeps today's look");
    expect(lines).not.toMatch(/frames of doors/i);
    click('#ed-theme-keep');
    expect(toasts).toEqual(['Structure theme: Desert Tomb · what is built keeps its look']);
  });

  it('a map whose every building has a style of its own: the dialog comes for the frames alone', () => {
    const styled = (door: boolean): MapDocument => {
      const doc = house(door);
      return run(doc, changeStyleCommand(doc, doc.setPieces![0]!.id, 'medieval'));
    };
    const { lines, toasts, click } = ask(styled(true), 'core.tomb');
    expect(toasts).toEqual([]);
    expect(lines).toContain('The frames of doors and windows in 1 built wall follow the theme and will change.');
    click('#ed-theme-keep');
    expect(toasts).toEqual(['Structure theme: Desert Tomb · what is built keeps its look']);
    expect(ask(styled(false), 'core.tomb').toasts).toEqual(['Structure theme: Desert Tomb (nothing built follows it, so nothing else changed)']);
  });
});
