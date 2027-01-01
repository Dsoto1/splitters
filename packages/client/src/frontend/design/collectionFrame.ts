import { PAD } from '../../inputMode.ts';
import { nextInDirection, type Dir } from '../padNav.ts';
import { nextRow } from './padRows.ts';
import { el } from '../setupControls.ts';
import { footer, header, kicker, lowBar, setFootKeys, title, type FootKey, type HeaderOptions } from './parts.ts';
import type { PickList } from './pickList.ts';
import type { Turntable } from './turntable.ts';
import './collection.css';

/**
 * What the Collection's two tabs have in common (collection.ts: Characters; armoryPage.ts: the Armory): the page round the list, the stage and what is
 * said of the one shown (header, title, the tabs, footer, a phone's slim bar), and how the keys and a controller go through it.
 */
export interface FrameOptions extends Pick<HeaderOptions, 'home' | 'back' | 'player'> {
  tab: 'Characters' | 'Armory';
  /** The way to the other tab. */
  other: { id: string; tip: string; open(): void };
  /** What the arrows go through, in the footer ("Character"). */
  one: string;
  /** The slim bar's id. */
  bar: string;
  list: PickList;
  stage: Turntable;
  /** What is said of the one shown. */
  card: HTMLElement;
  /** Enter with no button in focus: take the one picked to be looked at. False: none was. */
  take(): boolean;
}

export interface CollectionFrame {
  root: HTMLElement;
  main: HTMLElement;
  bar: ReturnType<typeof lowBar>;
  /** Someone types into the search, or is done with it. */
  finding(on: boolean): void;
  /** What the footer says of the arrows (a controller's directions) while they go through something else than the list; null: the list again. */
  arrows(keys: readonly FootKey[] | null): void;
  /** A key, a controller's button, its right stick: whether the page took it. */
  key(e: KeyboardEvent): boolean;
  pad(button: number): boolean;
  scroll(px: number): boolean;
  leave(): void;
}

const ARROWS: Readonly<Record<string, readonly [dx: number, dy: number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const PAD_WAYS = new Map<number, Dir>([[PAD.up, 'up'], [PAD.down, 'down'], [PAD.left, 'left'], [PAD.right, 'right']]);

export function collectionFrame(o: FrameOptions): CollectionFrame {
  const { list, stage } = o;
  const bar = lowBar(o.bar);
  const there = el('button', { type: 'button', class: 'c-tab', id: o.other.id, title: o.other.tip }, el('span', { textContent: o.tab === 'Characters' ? 'Armory' : 'Characters' }));
  there.addEventListener('click', () => o.other.open());
  const here = el('span', { class: 'c-tab on' }, el('span', { textContent: o.tab }));
  here.setAttribute('aria-current', 'page');
  const main = el(
    'main',
    { class: 'c-main d-inner' },
    el('div', { class: 'c-top' }, kicker('Collection'), title(o.tab)),
    el('div', { class: 'c-tabs' }, el('nav', { ariaLabel: 'Collection' }, ...(o.tab === 'Characters' ? [here, there] : [there, here])), ...list.find),
    stage.box,
    list.box,
    list.foot,
    o.card,
  );
  const keysOf = (arrows: readonly FootKey[]): FootKey[] => [...arrows, [', .', 'LT RT', 'Turn'], ['ESC', 'B', 'Back']];
  const foot = footer(el('span', { textContent: 'Player profile' }), keysOf([['← →', '✛', o.one]]), 'star');
  const root = el('div', { class: 'screen collection tt-design' }, el('div', { class: 'd-page' }, header(o), main, foot), bar.el);

  // ---------------------------------------------------------------- a controller

  /** Everything here to press now, but the tiles. */
  const others = () => [...root.querySelectorAll<HTMLElement>('button, input')].filter((e) => !list.box.contains(e) && !(e as HTMLButtonElement).disabled && e.tabIndex >= 0 && e.getClientRects().length > 0);
  const ring = (e: HTMLElement | undefined): boolean => {
    e?.focus({ preventScroll: true });
    // (On a phone's page, which scrolls: into view.)
    e?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return !!e;
  };
  /**
   * The ring one step on: from tile to tile; off a row's right end to what takes the one shown, off the first and last row to what
   * stands there; from anywhere else to the nearest thing that way, and back onto the one shown.
   */
  const walk = (dir: Dir): void => {
    const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir] as [number, number];
    const at = root.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    const inList = !at || list.box.contains(at);
    const from = at?.getBoundingClientRect();
    const nearest = (all: HTMLElement[]) => {
      const i = from ? nextInDirection(from, all.map((e) => e.getBoundingClientRect()), dir) : null;
      return i === null ? undefined : all[i];
    };
    if (inList) {
      if (dir === 'right' && list.atRowEnd() && ring(o.card.querySelector<HTMLElement>('.c-acts button') ?? undefined)) return;
      if (!list.move(dx, dy)) ring(nearest(others()));
      return;
    }
    // Up and down in the card go row by row: the sheet's "i" beside the name stands over nothing else and was passed over.
    if (o.card.contains(at) && (dir === 'up' || dir === 'down')) {
      const card = others().filter((e) => o.card.contains(e));
      const i = nextRow(from!, card.map((e) => e.getBoundingClientRect()), dir);
      if (i !== null && ring(card[i])) return;
    }
    // (Back to the tiles: over their foot line, under their tabs, left of the one shown.)
    const box = list.box.getBoundingClientRect();
    const other = nearest(others());
    const towards = nextInDirection(from!, [box], dir) !== null;
    const off = (e: DOMRect) => Math.abs(dir === 'left' || dir === 'right' ? e.left + e.width / 2 - (from!.left + from!.width / 2) : e.top + e.height / 2 - (from!.top + from!.height / 2));
    // (With nobody in it the list is passed over.)
    if (towards && (!other || off(box) < off(other.getBoundingClientRect())) && list.move(0, 0)) return;
    ring(other);
  };

  return {
    root,
    main,
    bar,
    // On a phone's page the stage makes room while one types (collection.css): what is found stands over the keyboard, not under it. A tile pressed, it is back.
    finding(on) {
      if (root.classList.contains('c-finding') === on) return;
      root.classList.toggle('c-finding', on);
      root.scrollTop = 0;
    },
    arrows: (keys) => setFootKeys(foot, keysOf(keys ?? [['← →', '✛', o.one]])),
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const way = ARROWS[e.key];
      const f = document.activeElement;
      const onButton = e.target instanceof HTMLButtonElement;
      if (way) {
        if (f && f !== document.body && !list.box.contains(f)) return false;
        list.move(...way);
      } else if (e.key === ',' || e.key === '.') stage.turn(e.key === '.' ? 1 : -1);
      // (Enter held down is one press: never the second one, which takes the one shown.)
      else if (!(e.key === 'Enter' && (e.repeat || (!onButton && o.take())))) return false;
      e.preventDefault();
      return true;
    },
    pad(button) {
      const way = PAD_WAYS.get(button);
      if (way) walk(way);
      else if (button === PAD.lb || button === PAD.rb) list.step(button === PAD.rb ? 1 : -1);
      else if (button === PAD.lt || button === PAD.rt) stage.turn(button === PAD.rt ? 1 : -1);
      else if (button === PAD.y) list.star();
      // (Nothing in focus yet: the ring begins at the one shown. What is in focus is pressed as anywhere in the menus.)
      else if (button === PAD.a && !root.contains(document.activeElement)) list.move(0, 0);
      else return false;
      return true;
    },
    scroll(px) {
      const open = root.querySelector<HTMLElement>('dialog[open] .d-scroll');
      const box = open ?? (list.box.scrollHeight > list.box.clientHeight + 1 ? list.box : root);
      box.scrollTop += px;
      return true;
    },
    leave() {
      stage.leave();
      list.leave();
      bar.none();
    },
  };
}
