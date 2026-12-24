/**
 * Split screen (docs/SPLIT_SCREEN.md): each view's box on the page for its player's HUD (how many play: couchSeats.ts).
 */
import { seatName } from '../couchSeats.ts';
import { viewRects } from './viewsProbe.ts';

/** The HUD as the page ships it, before any match wrote into it: each further seat's HUD starts as a copy. */
const pristine: HTMLElement | null = typeof document === 'undefined' ? null : ((document.getElementById('hud')?.cloneNode(true) as HTMLElement | undefined) ?? null);

/** A view's box on the page in CSS `inset` terms (top right bottom left, percent), from its viewport (`side`: two side by side). */
export function boxInset(n: number, i: number, side = false): string {
  const r = viewRects(n, side)[i]!;
  const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
  return `${pct(1 - r.y - r.height)} ${pct(1 - r.x - r.width)} ${pct(r.y)} ${pct(r.x)}`;
}

/**
 * The HUD boxes for `n` seats: the page's own HUD drawn into the first view's box, and a copy of it for each further
 * seat in its view's. Returns the further seats' boxes (index 0 is seat 1's) and how to put the page back.
 */
export function splitHud(n: number): { boxes: HTMLElement[]; panel: HTMLCanvasElement | null; undo: () => void } {
  const hud = document.getElementById('hud');
  if (!hud || !pristine || n <= 1) return { boxes: [], panel: null, undo: () => undefined };
  const was = hud.style.inset;
  hud.style.inset = boxInset(n, 0);
  hud.classList.add('hud-split');
  // Three and four (quarters): the scores where the views meet, one kill feed (style.css, .hud-quads).
  hud.classList.toggle('hud-quads', n >= 3);
  hud.classList.toggle('hud-three', n === 3);
  // Two and four: the compact HUD (style.css, .hud-compact): the match's own numbers and news once, where the views meet.
  const compact = n === 2 || n === 4;
  hud.classList.toggle('hud-compact', compact);
  hud.classList.toggle('hud-two', n === 2);
  hud.classList.toggle('hud-stacked', n === 2);
  hud.classList.toggle('hud-four', n === 4);
  if (compact) {
    for (const id of ['four-strip', 'four-alert']) {
      const el = document.createElement('div');
      el.id = id;
      hud.append(el);
    }
  }
  frame(hud, 0, n);
  const boxes: HTMLElement[] = [];
  let after: Element = hud;
  for (let i = 1; i < n; i++) {
    const box = pristine.cloneNode(true) as HTMLElement;
    box.classList.add('hud-seat', 'hud-split');
    if (n >= 3) box.classList.add('hud-quads');
    if (compact) box.classList.add('hud-compact', ...(n === 2 ? ['hud-two', 'hud-stacked'] : ['hud-four']));
    // (The page's HUD may have been copied with the loading screen already up: it is the first view's to show.)
    const loading = box.querySelector<HTMLElement>('#loading-screen');
    if (loading) loading.hidden = true;
    frame(box, i, n);
    box.dataset.seat = String(i);
    box.style.inset = boxInset(n, i);
    box.hidden = true;
    after.after(box);
    after = box;
    boxes.push(box);
  }
  // Three: the fourth quarter is the shared panel, the map with each of you on it (and the kill feed, moved there).
  let panel: HTMLCanvasElement | null = null;
  let panelBox: HTMLElement | null = null;
  if (n === 3) {
    panelBox = document.createElement('div');
    panelBox.id = 'couch-panel';
    panelBox.style.inset = boxInset(4, 3);
    panel = document.createElement('canvas');
    panel.id = 'couch-panel-map';
    panel.width = 400;
    panel.height = 300;
    const key = document.createElement('div');
    key.className = 'couch-panel-key';
    for (let i = 0; i < n; i++) {
      const line = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = `${i + 1}`;
      b.style.color = SEAT_COLORS[i]!;
      line.append(b, seatName(i));
      key.append(line);
    }
    panelBox.append(panel, key);
    after.after(panelBox);
  }
  return {
    boxes,
    panel,
    undo: () => {
      for (const b of boxes) b.remove();
      panelBox?.remove();
      hud.style.inset = was;
      hud.classList.remove('hud-split', 'hud-quads', 'hud-three', 'hud-compact', 'hud-two', 'hud-stacked', 'hud-side', 'hud-four');
      for (const el of hud.querySelectorAll(':scope > :is(.seat-tag, .seat-role, #four-strip, #four-alert)')) el.remove();
      hud.style.removeProperty('--seat-color');
      delete hud.dataset.side;
    },
  };
}

/** Two players' HUD boxes laid out again: side by side, or one above the other (as splitHud leaves them). */
export function layTwoHuds(side: boolean): void {
  document.querySelectorAll<HTMLElement>('#hud.hud-two').forEach((box, i) => {
    box.style.inset = boxInset(2, i, side);
    box.classList.toggle('hud-side', side);
    box.classList.toggle('hud-stacked', !side);
  });
}

/** Each seat's colour (docs/SPLIT_SCREEN.md, "Seams"): cyan, orange, pink, green. */
export const SEAT_COLORS = ['#00d1ff', '#ff9f1c', '#ff5fa2', '#5be37d'] as const;

/** Seat `i`'s view framed in its colour, with its number in its outer top corner (style.css, .hud-quads and .hud-compact). */
function frame(box: HTMLElement, i: number, n: number): void {
  if (n < 2) return;
  box.style.setProperty('--seat-color', SEAT_COLORS[i]!);
  box.dataset.side = i % 2 ? 'right' : 'left';
  const tag = document.createElement('span');
  tag.className = 'seat-tag';
  tag.textContent = String(i + 1);
  box.prepend(tag);
  if (n === 3) return;
  // Two and four: what they are now stands beside the number (Hud.showRole).
  const role = document.createElement('span');
  role.className = 'seat-role';
  tag.after(role);
}
