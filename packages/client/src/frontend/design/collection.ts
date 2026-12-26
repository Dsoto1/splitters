import type { MapDocument, MatchSetup } from '@tiletrigger/shared';
import { PAD } from '../../inputMode.ts';
import type { MenuScene } from '../menuScene.ts';
import { nextInDirection, type Dir } from '../padNav.ts';
import type { PortraitRenderer } from '../portraits.ts';
import { el } from '../setupControls.ts';
import { characterCard, type Lock } from './characterCard.ts';
import { CHARACTER_ART } from './characterArt.generated.ts';
import { characterList, tileOf, type CharacterSection } from './characterList.ts';
import { footer, header, kicker, lowBar, title, type HeaderOptions } from './parts.ts';
import { Stage, artUrl } from './stage.ts';
import './collection.css';

/**
 * Collection, the page of the characters, as the owner's pictures have it (docs/design/2026-12-24-collection-brief.md): the portraits at the left
 * (characterList.ts), beside them the one shown, live, before their painting (stage.ts), and who they are (characterCard.ts). Showing someone
 * changes nothing; only EQUIP, a double-click or a second Enter makes them yours. Its own chunk: who there is, whose look you have, what is
 * still locked and what a pick does are the front end's (frontEnd.ts, characters).
 */
export interface CollectionOptions extends Pick<HeaderOptions, 'home' | 'back' | 'player'> {
  scene: MenuScene;
  portraits: PortraitRenderer;
  /** The game's canvas into `host`; null: back over the window. */
  place(host: HTMLElement | null): void;
  sections: readonly CharacterSection[];
  /** Whose look you play in. */
  yours: string;
  /** Who was shown on this page before (its own redraw), else null: yours. */
  shown: string | null;
  /** The search and Favourites only: the page writes them, the front end keeps them. */
  kept: { query: string; favsOnly: boolean };
  name(look: string): string;
  /** Null: they can be played. */
  lock(look: string): Lock | null;
  /** Whether a variant can be played. */
  open(look: string): boolean;
  match: { setup: Pick<MatchSetup, 'mode' | 'weaponSet' | 'stats' | 'sizes'>; map: MapDocument | null };
  /** Someone is shown now. */
  looked(look: string): void;
  /** Play as them, and back to where this page was opened from (or say why not). */
  equip(look: string): void;
  armory(weapon?: string): void;
  /** Aborted as the page goes. */
  gone: AbortSignal;
}

export interface CollectionPage {
  root: HTMLElement;
  leave(): void;
  /** The next or previous section (Q and E, LB and RB). */
  step(dir: 1 | -1): void;
  /** A key, a controller's button, its right stick: whether the page took it. */
  key(e: KeyboardEvent): boolean;
  pad(button: number): boolean;
  scroll(px: number): boolean;
  /** Say who this is without showing them (the browser tests read every one's words). */
  tell(look: string): void;
}

const ARROWS: Readonly<Record<string, readonly [dx: number, dy: number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const PAD_WAYS = new Map<number, Dir>([[PAD.up, 'up'], [PAD.down, 'down'], [PAD.left, 'left'], [PAD.right, 'right']]);

export function collection(o: CollectionOptions): CollectionPage {
  const { scene } = o;
  let shown = o.shown ?? o.yours;
  /** Someone was picked to be looked at: Enter (or A) once more plays as them. */
  let picked = o.shown;
  const sectionOf = new Map(o.sections.flatMap((s) => s.looks.map((l) => [l.id, s.label] as const)));

  const show = (look: string) => {
    picked = look;
    if (look === shown) return void o.looked(look);
    shown = look;
    o.looked(look);
    scene.setLook(look);
    stage.show(look);
    list.show(look);
    tell(look);
  };
  const tell = (look: string) => {
    // (Rio's beak: his words begin lower, as drawn.)
    main.classList.toggle('c-lower', !!CHARACTER_ART[look]?.low);
    const play = card.show(look);
    if (play) bar.show(card.again(look, 'char-choose-again'), play);
    else bar.none();
  };

  /** On a phone's page the stage makes room while one types (collection.css): what is found stands over the keyboard, not under it. A portrait pressed, it is back. */
  const finding = (on: boolean) => {
    if (root.classList.contains('c-finding') === on) return;
    root.classList.toggle('c-finding', on);
    root.scrollTop = 0;
  };

  const stage = new Stage({ scene, place: o.place, closeUp: (look, wanted) => o.portraits.still(look, wanted) });
  const list = characterList({
    sections: o.sections,
    portraits: o.portraits,
    yours: o.yours,
    lock: o.lock,
    kept: o.kept,
    press(look, again) {
      finding(false);
      if (again && picked === look) o.equip(look);
      else show(look);
    },
    soon(look, near) {
      scene.prefetch(look, near);
      stage.warm(look);
    },
    finding,
    host: () => root,
    painted: () => stage.painted,
  });
  const card = characterCard({
    name: o.name,
    // (A variant is listed where its base is.)
    section: (look) => sectionOf.get(tileOf(look)) ?? '',
    yours: o.yours,
    lock: o.lock,
    open: o.open,
    match: o.match,
    look: show,
    equip: o.equip,
    armory: o.armory,
    host: () => root,
    gone: o.gone,
  });
  const bar = lowBar('char-bar');

  const armory = el('button', { type: 'button', class: 'c-tab', id: 'char-tab-armory', title: 'Every weapon, and your loadout' }, el('span', { textContent: 'Armory' }));
  armory.addEventListener('click', () => o.armory());
  const here = el('span', { class: 'c-tab on' }, el('span', { textContent: 'Characters' }));
  here.setAttribute('aria-current', 'page');
  // The loading bar under the figure's feet while they load (menuScene.ts places it and fills it).
  const loading = el('div', { class: 'char-loadbar', id: 'char-loadbar', ariaHidden: 'true' }, el('i'));
  const main = el(
    'main',
    { class: 'c-main d-inner' },
    el('div', { class: 'c-top' }, kicker('Collection'), title('Characters')),
    el('div', { class: 'c-tabs' }, el('nav', { ariaLabel: 'Collection' }, here, armory), ...list.find),
    stage.box,
    list.box,
    list.foot,
    card.box,
  );
  // (Someone painted is painted in the header too: the square the list shows them with.)
  const painted = CHARACTER_ART[o.yours];
  const you = painted ? { ...o.player, picture: Promise.resolve(artUrl(painted.tile)) } : o.player;
  const root = el(
    'div',
    { class: 'screen collection tt-design' },
    el('div', { class: 'd-page' }, header({ ...o, player: you }), main, footer(el('span', { textContent: 'Player profile' }), [['← →', '✛', 'Character'], [', .', 'LT RT', 'Turn'], ['ESC', 'B', 'Back']], 'star')),
    bar.el,
    loading,
  );
  scene.setLoadBar(loading);
  stage.show(shown);
  list.show(shown);
  tell(shown);

  // ---------------------------------------------------------------- a controller

  /** Everything here to press now, but the portraits. */
  const others = () => [...root.querySelectorAll<HTMLElement>('button, input')].filter((e) => !list.box.contains(e) && !(e as HTMLButtonElement).disabled && e.tabIndex >= 0 && e.getClientRects().length > 0);
  const ring = (e: HTMLElement | undefined): boolean => {
    e?.focus({ preventScroll: true });
    // (On a phone's page, which scrolls: into view.)
    e?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return !!e;
  };
  /**
   * The ring one step on: from portrait to portrait; off a row's right end to what plays as the one shown, off the first and last row to what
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
      if (dir === 'right' && list.atRowEnd() && ring(card.box.querySelector<HTMLElement>('.c-acts button') ?? undefined)) return;
      if (!list.move(dx, dy)) ring(nearest(others()));
      return;
    }
    // (Back to the portraits: over their foot line, under their tabs, left of who is shown.)
    const box = list.box.getBoundingClientRect();
    const other = nearest(others());
    const towards = nextInDirection(from!, [box], dir) !== null;
    const off = (e: DOMRect) => Math.abs(dir === 'left' || dir === 'right' ? e.left + e.width / 2 - (from!.left + from!.width / 2) : e.top + e.height / 2 - (from!.top + from!.height / 2));
    if (towards && (!other || off(box) < off(other.getBoundingClientRect()))) list.move(0, 0);
    else ring(other);
  };

  return {
    root,
    step: list.step,
    tell,
    leave() {
      stage.leave();
      list.leave();
      bar.none();
      o.portraits.rest();
    },
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const way = ARROWS[e.key];
      const f = document.activeElement;
      const onButton = e.target instanceof HTMLButtonElement;
      if (way) {
        if (f && f !== document.body && !list.box.contains(f)) return false;
        list.move(...way);
      } else if (e.key === ',' || e.key === '.') stage.turn(e.key === '.' ? 1 : -1);
      // (Enter held down is one press: never the second one, which plays as them.)
      else if (e.key === 'Enter' && e.repeat) void 0;
      else if (e.key === 'Enter' && picked && !onButton) o.equip(picked);
      else return false;
      e.preventDefault();
      return true;
    },
    pad(button) {
      const way = PAD_WAYS.get(button);
      if (way) walk(way);
      else if (button === PAD.lb || button === PAD.rb) list.step(button === PAD.rb ? 1 : -1);
      else if (button === PAD.lt || button === PAD.rt) stage.turn(button === PAD.rt ? 1 : -1);
      else if (button === PAD.x) list.openSections();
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
  };
}
