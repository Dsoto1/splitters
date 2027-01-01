import { el } from '../setupControls.ts';
import { openWindow, sheetFrom } from './parts.ts';

/**
 * The sheet behind the "i" of the one shown, on both tabs of the Collection (characterCard.ts, weaponCard.ts): all there is to know, over the words
 * where they stand. With a picture of its own (a character's painting) it is a wide window in the middle: the picture whole at the left, the rest beside
 * it, or on a narrow screen under it (collection.css).
 */
export function aboutSheet(o: {
  id: string;
  /** The words. */
  box: HTMLElement;
  /** The screen the sheet belongs to, and when it goes. */
  host(): HTMLElement;
  gone: AbortSignal;
}): (label: string, about: () => HTMLElement[], picture?: () => HTMLImageElement | null) => void {
  let sheet: HTMLDialogElement | null = null;
  /** Where these words stand, as wide (420 px where there is room: no window here is narrower, editor.css), inside the window and clear of a notch at its right, down to its lower edge at most. */
  const place = () => {
    if (!sheet) return;
    const r = o.box.getBoundingClientRect();
    const width = Math.max(r.width, Math.min(420, innerWidth - 28));
    sheet.style.left = `max(14px, min(${r.left}px, 100vw - ${width}px - max(14px, env(safe-area-inset-right))))`;
    sheet.style.width = `${width}px`;
    sheetFrom(sheet, Math.min(r.top, innerHeight * 0.18));
  };
  return (label, about, picture) => {
    // (By whether it is open now: the browser says that one shut only with the next picture it draws, a press may come before.)
    if (sheet?.open) return;
    sheet?.remove();
    const [name, ...rest] = about();
    const art = picture?.() ?? null;
    const body = el('div', { class: 'd-scroll' }, name!, ...(art ? [art, el('div', {}, ...rest)] : rest));
    if (!art) addEventListener('resize', place, { signal: o.gone });
    const own: HTMLDialogElement = openWindow({ id: o.id, cls: `c-about ${art ? 'c-painted' : 'd-sheet'}`, label, host: o.host(), closed: () => {
      if (sheet !== own) return;
      removeEventListener('resize', place);
      sheet = null;
    } }, body);
    sheet = own;
    if (!art) place();
    // (It didn't come: the sheet as it is without one.)
    art?.addEventListener('error', () => {
      if (sheet !== own) return;
      art.remove();
      own.classList.remove('c-painted');
      own.classList.add('d-sheet');
      addEventListener('resize', place, { signal: o.gone });
      place();
    });
    document.getElementById(`${o.id}-close`)?.focus({ preventScroll: true });
    body.scrollTop = 0;
  };
}
