/**
 * Split screen (docs/SPLIT_SCREEN.md): each view's box on the page for its player's HUD (how many play: couchSeats.ts).
 */
import { viewRects } from './viewsProbe.ts';

/** The HUD as the page ships it, before any match wrote into it: each further seat's HUD starts as a copy. */
const pristine: HTMLElement | null = typeof document === 'undefined' ? null : ((document.getElementById('hud')?.cloneNode(true) as HTMLElement | undefined) ?? null);

/** Three players' fourth quarter: the map they share, and beside it the mode with its goal, over the kill feed. */
export interface CouchPanel {
  map: HTMLCanvasElement;
  goal: HTMLElement;
}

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
export function splitHud(n: number): { boxes: HTMLElement[]; panel: CouchPanel | null; undo: () => void } {
  const hud = document.getElementById('hud');
  if (!hud || !pristine || n <= 1) return { boxes: [], panel: null, undo: () => undefined };
  const was = hud.style.inset;
  hud.style.inset = boxInset(n, 0);
  hud.classList.add('hud-split');
  // The compact HUD (style.css, .hud-compact): the match's own numbers and news once, where the views meet. Three and
  // four are quarters (.hud-quads).
  hud.classList.add('hud-compact');
  hud.classList.toggle('hud-quads', n >= 3);
  hud.classList.toggle('hud-three', n === 3);
  hud.classList.toggle('hud-two', n === 2);
  hud.classList.toggle('hud-stacked', n === 2);
  // (What a map says to everyone, its countdowns and objectives: at the strip too, or in the shared quarter.)
  const lines = document.createElement('div');
  for (const [id, el] of [['four-strip', document.createElement('div')], ['four-alert', document.createElement('div')], ['four-lines', lines]] as const) {
    el.id = id;
    hud.append(el);
  }
  // As high as they are now, what stands beside them makes room (style.css, --lines).
  const tall = n === 3 || typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => document.documentElement.style.setProperty('--lines', `${lines.offsetHeight}px`));
  tall?.observe(lines);
  frame(hud, 0);
  const boxes: HTMLElement[] = [];
  let after: Element = hud;
  for (let i = 1; i < n; i++) {
    const box = pristine.cloneNode(true) as HTMLElement;
    box.classList.add('hud-seat', 'hud-split', 'hud-compact', ...(n === 2 ? ['hud-two', 'hud-stacked'] : ['hud-quads']));
    // (The page's HUD may have been copied with the loading screen already up: it is the first view's to show.)
    const loading = box.querySelector<HTMLElement>('#loading-screen');
    if (loading) loading.hidden = true;
    frame(box, i);
    box.dataset.seat = String(i);
    box.style.inset = boxInset(n, i);
    box.hidden = true;
    after.after(box);
    after = box;
    boxes.push(box);
  }
  // Three: the fourth quarter is the shared panel. The kill feed moves into it, and back.
  let panel: CouchPanel | null = null;
  let panelBox: HTMLElement | null = null;
  const feed = hud.querySelector<HTMLElement>('#feed');
  const feedNext = feed?.nextSibling ?? null;
  if (n === 3) {
    panelBox = document.createElement('div');
    panelBox.id = 'couch-panel';
    panelBox.style.inset = boxInset(4, 3);
    const map = document.createElement('canvas');
    map.id = 'couch-panel-map';
    const words = document.createElement('div');
    words.className = 'cp-words';
    const goal = document.createElement('div');
    goal.id = 'couch-panel-goal';
    const heading = document.createElement('h4');
    heading.textContent = 'Feed';
    words.append(goal, lines, heading);
    if (feed) words.append(feed);
    panelBox.append(map, words);
    after.after(panelBox);
    panel = { map, goal };
  }
  return {
    boxes,
    panel,
    undo: () => {
      for (const b of boxes) b.remove();
      tall?.disconnect();
      document.documentElement.style.removeProperty('--lines');
      lines.remove();
      if (panelBox && feed) hud.insertBefore(feed, feedNext);
      panelBox?.remove();
      hud.style.inset = was;
      hud.classList.remove('hud-split', 'hud-quads', 'hud-three', 'hud-compact', 'hud-two', 'hud-stacked', 'hud-side');
      for (const el of hud.querySelectorAll(':scope > :is(.seat-tag, .seat-role, #four-strip, #four-alert)')) el.remove();
      hud.style.removeProperty('--seat-color');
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

/** Seat `i`'s view framed in its colour, with its number and what they are now beside it (Hud.showRole; style.css, .hud-compact). */
function frame(box: HTMLElement, i: number): void {
  box.style.setProperty('--seat-color', SEAT_COLORS[i]!);
  const tag = document.createElement('span');
  tag.className = 'seat-tag';
  tag.textContent = String(i + 1);
  box.prepend(tag);
  const role = document.createElement('span');
  role.className = 'seat-role';
  tag.after(role);
}
