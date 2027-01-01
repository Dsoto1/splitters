// The words about the picked Style Pack stand over its cards: two lines of them and a More, whose answer is kept from pack
// to pack (PACK-TEXT-LONG: in full they took ten lines and more, and the first card began half a window down).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STYLE_PACKS, coreThemes, newMapDocument } from '@tiletrigger/shared';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { El, pageDom } from './pageDom.ts';

vi.mock('virtual:map-index', () => ({ default: [] }));
pageDom();
const note = new El('div');
(document as unknown as { getElementById: unknown }).getElementById = (id: string) => (id === 'ed-pack-note' ? note : null);
const { PaletteBuilder } = await import('../src/editor/paletteBuilder.ts');

/** The note with a pack picked, as the page has it. */
function palette() {
  const it = new PaletteBuilder({ doc: newMapDocument('a map') } as unknown as EditorApp) as unknown as { stylePack: unknown; view: string; renderPackNote(): void };
  return {
    pick(id: string) {
      it.stylePack = STYLE_PACKS.find((p) => p.id === id) ?? null;
      it.view = it.stylePack ? id : '@themes';
      it.renderPackNote();
    },
    text: () => note.querySelector('.ed-pack-text'),
    more: () => note.querySelector('button'),
  };
}

describe("the picked Style Pack's words", () => {
  beforeEach(() => note.replaceChildren());

  it('are all there, folded to two lines until More is pressed, and Less folds them again', () => {
    const p = palette();
    for (const pack of STYLE_PACKS) {
      p.pick(pack.id);
      expect(note.hidden).toBe(false);
      expect(p.text()!.textContent).toContain(pack.blurb);
      expect([p.text()!.classList.contains('whole'), p.more()!.textContent, p.more()!.getAttribute('aria-expanded')], pack.id).toEqual([false, 'More', 'false']);
    }
    p.more()!.click();
    expect([p.text()!.classList.contains('whole'), p.more()!.textContent, p.more()!.getAttribute('aria-expanded')]).toEqual([true, 'Less', 'true']);
    p.more()!.click();
    expect([p.text()!.classList.contains('whole'), p.more()!.textContent, p.more()!.getAttribute('aria-expanded')]).toEqual([false, 'More', 'false']);
  });

  it('stay as they were left when another pack is picked', () => {
    const p = palette();
    p.pick('jungle');
    p.more()!.click();
    p.pick('harbor');
    expect([p.text()!.classList.contains('whole'), p.more()!.textContent]).toEqual([true, 'Less']);
  });

  it("This map's themes has its short line as before, without a More", () => {
    const p = palette();
    p.pick('jungle');
    p.pick('');
    expect(note.textContent).toContain(coreThemes.get(newMapDocument('a map').classicStructure.theme)!.displayName);
    expect(p.more()).toBeNull();
  });
});
