import { nextInDirection, type Box, type Dir } from '../padNav.ts';

/**
 * A controller's ring over Match Setup's panel: rows of a name at the left and its choices at the right end, as wide as they
 * need. Up and down go row by row, so none is passed over because it is narrower than the one before or stands elsewhere.
 */

/** Something the ring can stand on; `step`: it takes left and right itself (a stepper: its − and +). */
export interface Stop extends Box {
  step?: boolean;
}

const middle = (b: Box): number => b.top + b.height / 2;
const holds = (b: Box, y: number): boolean => y >= b.top && y <= b.top + b.height;
const beside = (a: Box, b: Box): boolean => holds(a, middle(b)) || holds(b, middle(a));
const least = <T>(list: readonly T[], by: (t: T) => number): T | undefined => list.reduce<T | undefined>((a, t) => (a === undefined || by(t) < by(a) ? t : a), undefined);

/**
 * Up or down from `from`: what to stand on in the next row, as an index into `stops` (null: no row that way). It is what
 * stands nearest across. A row with a stepper is walked from end to end instead, left to right going down, right to left
 * going up: from a stepper no left or right leads on.
 */
export function nextRow(from: Stop, stops: readonly Stop[], dir: 'up' | 'down'): number | null {
  const down = dir === 'down';
  const all = stops.map((b, i) => ({ b, i }));
  const on = from.step && least(all.filter(({ b }) => beside(from, b) && (down ? b.left > from.left : b.left < from.left)), ({ b }) => Math.abs(b.left - from.left));
  if (on) return on.i;
  const ahead = all.filter(({ b }) => (down ? middle(b) > from.top + from.height : middle(b) < from.top));
  const next = least(ahead, ({ b }) => Math.abs(middle(b) - middle(from)));
  if (!next) return null;
  const row = ahead.filter(({ b }) => beside(next.b, b));
  const x = from.left + from.width / 2;
  return least(row, row.some(({ b }) => b.step) ? ({ b }) => (down ? b.left : -b.left) : ({ b }) => Math.max(0, b.left - x, x - b.left - b.width))!.i;
}

const stepper = (e: Element): HTMLElement | null => e.closest<HTMLElement>('.stepper');
/** Where the ring stands in a stepper: on the button of its two that is nearer to where it came from. */
function standsOn(e: HTMLElement, all: readonly HTMLElement[], from: HTMLElement): HTMLElement {
  const step = stepper(e);
  const centre = (b: HTMLElement) => ((r) => r.left + r.width / 2)(b.getBoundingClientRect());
  return (step && least(all.filter((b) => b.tagName === 'BUTTON' && step.contains(b)), (b) => Math.abs(centre(b) - centre(from)))) ?? e;
}

/** What of `all` can be seen: what is scrolled out of `scrolls`, the panel's middle, isn't there for a ring outside it. */
export function shownOf(all: readonly HTMLElement[], scrolls: Element | null): HTMLElement[] {
  const box = scrolls?.getBoundingClientRect();
  return all.filter((e) => {
    if (!box || !scrolls!.contains(e)) return true;
    const r = e.getBoundingClientRect();
    return r.bottom > box.top + 1 && r.top < box.bottom - 1;
  });
}

/** One step of the ring from `from` over the panel's controls `all`; its middle, `scrolls`, is walked to the end before the foot. */
export function panelStep(from: HTMLElement, all: readonly HTMLElement[], scrolls: Element | null, dir: Dir): HTMLElement | null {
  const inside = (e: Element) => !!scrolls?.contains(e);
  const others = all.filter((e) => e !== from && (!stepper(from) || stepper(e) !== stepper(from)));
  /** Its box, a stepper's as one; from outside the middle, only the part of it that shows there. */
  const stop = (e: HTMLElement): Stop => {
    const step = stepper(e);
    const r = (step ?? e).getBoundingClientRect();
    const edge = !inside(from) && inside(e) ? scrolls!.getBoundingClientRect() : r;
    const top = Math.max(r.top, edge.top);
    return { left: r.left, width: r.width, top, height: Math.min(r.bottom, edge.bottom) - top, step: !!step };
  };
  const pick = (list: HTMLElement[]) => {
    const stops = list.map(stop);
    const i = dir === 'up' || dir === 'down' ? nextRow(stop(from), stops, dir) : nextInDirection(stop(from), stops, dir);
    return i === null ? null : standsOn(list[i]!, list, from);
  };
  return inside(from) ? (pick(others.filter(inside)) ?? pick(others.filter((e) => !inside(e)))) : pick(shownOf(others, scrolls));
}
