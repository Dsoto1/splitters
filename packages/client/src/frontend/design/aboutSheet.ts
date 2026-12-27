import { el } from '../setupControls.ts';
import { openWindow } from './parts.ts';

/**
 * The sheet behind the "i" of the one shown, on both tabs of the Collection (characterCard.ts, weaponCard.ts): all there is to know, over the words
 * where they stand.
 */
export function aboutSheet(o: {
  id: string;
  /** The words. */
  box: HTMLElement;
  /** The screen the sheet belongs to, and when it goes. */
  host(): HTMLElement;
  gone: AbortSignal;
}): (label: string, about: () => HTMLElement[]) => void {
  let sheet: HTMLDialogElement | null = null;
  /** Where these words stand, as wide (420 px where there is room: no window here is narrower, editor.css), inside the window and clear of a notch at its right, down to its lower edge at most. */
  const place = () => {
    if (!sheet) return;
    const r = o.box.getBoundingClientRect();
    const width = Math.max(r.width, Math.min(420, innerWidth - 28));
    const top = Math.max(8, Math.min(r.top, innerHeight * 0.18));
    sheet.style.left = `max(14px, min(${r.left}px, 100vw - ${width}px - max(14px, env(safe-area-inset-right))))`;
    sheet.style.top = `${top}px`;
    sheet.style.width = `${width}px`;
    sheet.style.maxHeight = `${innerHeight - top - 8}px`;
  };
  return (label, about) => {
    // (By whether it is open now: the browser says that one shut only with the next picture it draws, a press may come before.)
    if (sheet?.open) return;
    sheet?.remove();
    const body = el('div', { class: 'd-scroll' }, ...about());
    addEventListener('resize', place, { signal: o.gone });
    const own: HTMLDialogElement = openWindow({ id: o.id, cls: 'd-sheet c-about', label, host: o.host(), closed: () => {
      if (sheet !== own) return;
      removeEventListener('resize', place);
      sheet = null;
    } }, body);
    sheet = own;
    place();
    document.getElementById(`${o.id}-close`)?.focus({ preventScroll: true });
    body.scrollTop = 0;
  };
}
