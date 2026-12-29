/**
 * Contextual help: anything with `data-tip` (the (i) marks in menus) shows its
 * text in a floating card while hovered or focused. One card for the page, kept
 * on top of scrolling panels so it is never clipped. It stands beside what it is
 * about; over it where that asks for it (`data-tip-side="above"`: beside it lies
 * the screen's main button). A finger gets none for what stands close beside others
 * like it and does something at a tap (`data-tip-touch="none"`: the modes of a map):
 * the card would stay over its neighbours.
 */
let card: HTMLDivElement | null = null;

/** Where a card of `w` × `h` goes for what stands at `r`, in a window of `vw` × `vh`: its left and top edges. */
export function tipPlace(r: Pick<DOMRect, 'left' | 'right' | 'top' | 'width' | 'height'>, w: number, h: number, vw: number, vh: number, above = false): [x: number, y: number] {
  // Over it, where asked to and there is room for it.
  if (above && r.top - h - 10 >= 8) return [Math.max(8, Math.min(vw - w - 8, r.left + r.width / 2 - w / 2)), r.top - h - 10];
  // Beside the mark, preferring its left (the setup panel sits on the right), inside the window.
  let x = r.left - w - 10;
  if (x < 8) x = Math.min(vw - w - 8, r.right + 10);
  return [x, Math.max(8, Math.min(vh - h - 8, r.top + r.height / 2 - h / 2))];
}

export function installTooltips(root: HTMLElement = document.body): void {
  if (card) return;
  card = document.createElement('div');
  card.className = 'tip-card';
  card.hidden = true;
  document.body.append(card);
  const show = (target: EventTarget | null) => {
    const t = (target as HTMLElement | null)?.closest?.('[data-tip]') as HTMLElement | null;
    if (!t || !card) return hide();
    card.textContent = t.dataset.tip ?? '';
    card.hidden = false;
    const [x, y] = tipPlace(t.getBoundingClientRect(), card.offsetWidth, card.offsetHeight, window.innerWidth, window.innerHeight, t.dataset.tipSide === 'above');
    card.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };
  const hide = () => card && (card.hidden = true);
  // A finger has no hover: a tap on the (i) shows its card until the next tap anywhere. (Chrome gives what was tapped the focus too, a moment later.)
  let finger = false;
  const tapped = (target: EventTarget | null) => ((target as HTMLElement | null)?.closest?.<HTMLElement>('[data-tip]')?.dataset.tipTouch === 'none' ? hide() : show(target));
  root.addEventListener('pointerover', (e) => e.pointerType !== 'touch' && show(e.target));
  root.addEventListener('pointerout', (e) => e.pointerType !== 'touch' && !(e.relatedTarget as HTMLElement | null)?.closest?.('[data-tip]') && hide());
  root.addEventListener('pointerdown', (e) => {
    finger = e.pointerType === 'touch';
    if (finger) tapped(e.target);
  });
  root.addEventListener('keydown', () => (finger = false), true);
  root.addEventListener('focusin', (e) => (finger && document.documentElement.dataset.input !== 'pad' ? tapped(e.target) : show(e.target)));
  root.addEventListener('focusout', hide);
  window.addEventListener('scroll', hide, true);
}
