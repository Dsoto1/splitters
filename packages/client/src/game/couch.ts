/**
 * Split screen (docs/SPLIT_SCREEN.md): each view's box on the page for its player's HUD (how many play: couchSeats.ts).
 */
import { viewRects } from './viewsProbe.ts';

/** The HUD as the page ships it, before any match wrote into it: each further seat's HUD starts as a copy. */
const pristine: HTMLElement | null = typeof document === 'undefined' ? null : ((document.getElementById('hud')?.cloneNode(true) as HTMLElement | undefined) ?? null);

/** A view's box on the page in CSS `inset` terms (top right bottom left, percent), from its viewport. */
export function boxInset(n: number, i: number): string {
  const r = viewRects(n)[i]!;
  const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
  return `${pct(1 - r.y - r.height)} ${pct(1 - r.x - r.width)} ${pct(r.y)} ${pct(r.x)}`;
}

/**
 * The HUD boxes for `n` seats: the page's own HUD drawn into the first view's box, and a copy of it for each further
 * seat in its view's. Returns the further seats' boxes (index 0 is seat 1's) and how to put the page back.
 */
export function splitHud(n: number): { boxes: HTMLElement[]; undo: () => void } {
  const hud = document.getElementById('hud');
  if (!hud || !pristine || n <= 1) return { boxes: [], undo: () => undefined };
  const was = hud.style.inset;
  hud.style.inset = boxInset(n, 0);
  hud.classList.add('hud-split');
  const boxes: HTMLElement[] = [];
  let after: Element = hud;
  for (let i = 1; i < n; i++) {
    const box = pristine.cloneNode(true) as HTMLElement;
    box.classList.add('hud-seat', 'hud-split');
    box.dataset.seat = String(i);
    box.style.inset = boxInset(n, i);
    box.hidden = true;
    after.after(box);
    after = box;
    boxes.push(box);
  }
  return {
    boxes,
    undo: () => {
      for (const b of boxes) b.remove();
      hud.style.inset = was;
      hud.classList.remove('hud-split');
    },
  };
}
