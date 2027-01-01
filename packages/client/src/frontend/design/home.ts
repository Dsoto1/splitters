import { PAD } from '../../inputMode.ts';
import { isMenuKey } from '../../game/keyBindings.ts';
import { nextInDirection, type Dir } from '../padNav.ts';
import { el } from '../setupControls.ts';
import { asLink, counted, footer, link, note, openWindow, playerButton, sign, signButton, type FootKey, type PlayerOptions, type Sign } from './parts.ts';
import { wordmark } from './wordmark.ts';
import './home.css';

/**
 * Home, the menu's first page (docs/design/MENU_REDESIGN.md, "Home"): a character's painting from edge to edge, one list of where to go, Quick Match's
 * choices in the list's place, a match one press away, who plays. What an entry does, which maps there are and how a match starts is the front end's.
 */
export interface HomeEntry {
  id: string;
  label: string;
  sign: Sign;
  /** What it leads to: its tooltip. */
  tip: string;
  /** The ways to play, and the rest: Q and E go from one to the other. */
  group: 'play' | 'more';
  act(): void;
  shown?(): boolean;
}

/** One of Quick Match's choices: what is played, and on what. */
export interface QuickChoice {
  id: string;
  label: string;
  about: string;
  sign: SVGElement;
  /** What a test or a style finds it by (data-…). */
  data?: Readonly<Record<string, string>>;
  /** None: not to be had now. */
  act: (() => void) | null;
}

/** The match one press away: what was played last, or the featured map. */
export interface DirectMatch {
  id: string;
  tag: string;
  sign: Sign;
  map: string;
  picture: HTMLElement;
  /** What it starts: "Start Team Deathmatch". */
  start: string;
  /** Its size, and against whom. */
  about: string;
  tip: string;
  act(): void;
}

/** What is said once: what was set up for this device, the tutorial's offer. */
export interface HomeNote {
  label: string;
  text: string;
  /** Change in Options. */
  options?(): void;
  /** The tutorial, or not now. */
  offer?: { start(): void; later(): void };
  close(): void;
}

/** A painting Home can stand on: the file, whose it is, and where their face ends in it (% across; a narrow window shows it at least so far); `beside`: on an upright phone the face would be under the title, so it is moved beside it. `other`: the one it stands on where this one doesn't come. */
export interface HomeArt {
  src: string;
  name: string;
  face: number;
  beside?: boolean;
  other?: HomeArt;
}

export interface HomeOptions {
  entries: readonly HomeEntry[];
  /** Which one is lit, kept while the menu is open; `on`: Options or who plays, while the focus is there: Back from their pages comes to them again. */
  kept: { at: number; on?: string };
  /** The painting behind it all. */
  art: HomeArt;
  player(): PlayerOptions;
  /** Their account: in a word, where one plays ("Playing locally") and whether it still wants something from them. */
  account(): { text: string; place: string; wants: boolean };
  options(): void;
  /** What signs them in; none: they are, or there is nowhere to sign in to. */
  signIn(): (() => void) | null;
  direct: DirectMatch;
  quick: { open: boolean; choices(): readonly QuickChoice[]; /** What is said under them. */ note(): string; /** The one in focus as they open. */ first(): string; tutorial(): void; practice(): void; turn(open: boolean): void };
  /** The game's version, what is new in it, and where its page on your data is. */
  version: string;
  news: string;
  privacy: string;
  note: HomeNote | null;
}

export interface HomePage {
  root: HTMLElement;
  leave(): void;
  /** Q and E, LB and RB: the first entry of the next group. */
  step(dir: 1 | -1): void;
  /** A key, a controller's button, its right stick: whether the page took it. */
  key(e: KeyboardEvent): boolean;
  pad(button: number): boolean;
  scroll(px: number): boolean;
  /** Who plays has changed, or whether two can play here: drawn again, nothing else. */
  again(): void;
  /** Quick Match's choices, open or not. */
  quick(open: boolean): void;
  /** The light and the focus on the entry that has them. */
  focus(): void;
}

const PAD_WAYS = new Map<number, Dir>([[PAD.up, 'up'], [PAD.down, 'down'], [PAD.left, 'left'], [PAD.right, 'right']]);
const shows = (b: HTMLElement): boolean => !b.hidden && b.getClientRects().length > 0;
/** "8v8 · vs bots": the dot a part of its own, with the drawing's room around it (home.css). */
const dotted = (text: string): (string | HTMLElement)[] => text.split(' · ').flatMap((t, i) => (i ? [el('i', { textContent: ' · ' }), t] : [t]));

/** The painting, one element for as long as the page is open: Home drawn again shows it at once, never the empty ground first. (One that didn't come is asked for again then.) */
let painting: { src: string; img: HTMLImageElement; /** What the page that shows it does if it doesn't come. (The last page only: the painting outlives them all.) */ gone: () => void } | null = null;
const paint = (src: string, gone: () => void): HTMLImageElement => {
  if (painting?.src === src) {
    painting.gone = gone;
    return painting.img;
  }
  const img = el('img', { alt: '', src, decoding: 'async', fetchPriority: 'high' });
  const mine = (painting = { src, img, gone });
  img.addEventListener('error', () => {
    if (painting === mine) painting = null;
    mine.gone();
  }, { once: true });
  return img;
};
/** Paintings that didn't come: Home stands on their other one from then on, and asks for them again each time it is drawn, until they are there. */
const missing = new Set<string>();

export function home(o: HomeOptions): HomePage {
  const { kept } = o;
  const root = el('div', { class: 'screen home tt-design' });

  // ---------------------------------------------------------------- where to go

  const nav = el('nav', { class: 'nav h-nav', ariaLabel: 'Main menu' });
  const buttons = o.entries.map((x, i) => {
    const b = i
      ? el('button', { type: 'button', id: x.id, class: `h-entry ${x.group}`, title: x.tip }, sign(x.sign), el('b', { textContent: x.label }))
      : el('button', { type: 'button', id: x.id, class: 'h-go', title: x.tip }, sign(x.sign), el('span', {}, el('b', { textContent: x.label }), el('small', { textContent: 'Pick a mode against bots' })), sign('go'), sign('close'));
    // (The mouse takes the focus along with the light, so Enter opens what is lit; not out of a window, nor from the player's or the match's.)
    b.addEventListener('mouseenter', () => {
      light(i);
      if (nav.contains(document.activeElement)) b.focus({ preventScroll: true });
    });
    b.addEventListener('focus', () => light(i));
    b.addEventListener('click', () => {
      light(i);
      // (Quick Match pressed again puts its choices away.)
      if (!i && root.classList.contains('picking')) o.quick.turn(false);
      else x.act();
    });
    return b;
  });
  const offered = (i: number): boolean => o.entries[i]!.shown?.() ?? true;
  const light = (i: number) => {
    kept.at = i;
    kept.on = undefined;
    buttons.forEach((b, j) => b.classList.toggle('on', j === i));
  };
  /** To an entry, over those that aren't offered here, round at the ends. */
  const goTo = (i: number, dir: 1 | -1) => {
    const n = buttons.length;
    let k = ((i % n) + n) % n;
    for (let t = 0; t < n && !offered(k); t++) k = (k + dir + n) % n;
    light(k);
    buttons[k]!.focus({ preventScroll: true });
    buttons[k]!.scrollIntoView({ block: 'nearest' });
  };

  // ---------------------------------------------------------------- Quick Match's choices, in the entries' place

  const quick = el('div', { class: 'h-quick', id: 'quick-play', role: 'group', ariaLabel: `${o.entries[0]!.label}: the choices` });
  const choices = (): HTMLButtonElement[] => [...quick.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  const drawQuick = (open: boolean) => {
    root.classList.toggle('picking', open);
    buttons[0]!.setAttribute('aria-expanded', String(open));
    if (!open) return quick.remove();
    quick.replaceChildren(
      ...o.quick.choices().map((c) => {
        const b = el('button', { type: 'button', class: 'h-choice qp-mode', id: c.id, disabled: !c.act }, c.sign, el('span', {}, el('b', { textContent: c.label }), el('small', { textContent: c.about })));
        for (const [k, v] of Object.entries(c.data ?? {})) b.dataset[k] = v;
        b.addEventListener('click', () => c.act?.());
        return b;
      }),
      el('p', { class: 'h-more' }, link('Tutorial · 2 min', () => o.quick.tutorial(), { id: 'qp-tutorial' }), link('Practice range', () => o.quick.practice(), { id: 'qp-practice', tip: 'Every weapon on the racks, targets at marked distances, the scopes, slide and peek: alone, no bots, no score' })),
      Object.assign(note(o.quick.note()), { id: 'qp-sub' }),
    );
    if (!quick.isConnected) nav.after(quick);
  };
  const stepChoice = (dir: 1 | -1) => {
    const all = choices();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const to = all[at < 0 ? (dir > 0 ? 0 : all.length - 1) : (at + dir + all.length) % all.length];
    to?.focus({ preventScroll: true });
    to?.scrollIntoView({ block: 'nearest' });
  };

  // ---------------------------------------------------------------- who plays, the match one press away, what is said once

  const corner = (): HTMLElement => {
    const who = playerButton(o.player(), 'profile-badge');
    const account = o.account();
    who.title = `${who.title} (${account.text}). Controller Y`;
    who.setAttribute('aria-label', who.title);
    if (account.wants) who.querySelector('small')!.replaceWith(el('small', { class: 'h-wants', textContent: account.text }));
    const enter = o.signIn();
    const signin = enter ? [link('Sign in', enter, { id: 'sign-in' })] : [];
    if (signin[0]) signin[0].dataset.tip = 'Optional: a ToshiroPlay account (Google) gets you a username. Playing never needs one.';
    const options = signButton('cog', 'Options (O, controller Menu)', () => o.options(), 'nav-options');
    for (const b of [options, who]) b.addEventListener('focus', () => (kept.on = b.id));
    return el('div', { class: 'h-corner' }, ...signin, options, who);
  };

  const direct = el(
    'button',
    { type: 'button', class: 'h-card', id: o.direct.id, title: o.direct.tip },
    o.direct.picture,
    el('span', { class: 'h-tag' }, sign(o.direct.sign), el('span', { textContent: o.direct.tag })),
    el('b', { class: 'h-map', textContent: o.direct.map }),
    el('span', { class: 'h-start' }, el('b', { textContent: o.direct.start }), el('small', {}, ...dotted(o.direct.about)), sign('play')),
  );
  direct.setAttribute('aria-label', `${o.direct.tag}: ${o.direct.start}, ${o.direct.map}, ${o.direct.about}`);
  // (A long name is set smaller, on its one line: home.css.)
  direct.querySelector<HTMLElement>('.h-map')!.style.setProperty('--h-letters', String(o.direct.map.length));
  const whose = el('b');
  const star = el('p', { class: 'h-star' }, el('small', { textContent: 'Featured' }), whose);
  const behind = el('div', { class: 'h-art', ariaHidden: 'true' });
  const stand = (a: HomeArt): void => {
    if (a.other && missing.has(a.src)) {
      const again = new Image();
      again.addEventListener('load', () => missing.delete(a.src), { once: true });
      again.src = a.src;
      return stand(a.other);
    }
    const art = paint(a.src, () => {
      if (a.other) return (missing.add(a.src), stand(a.other));
      // (Nobody is there to be named; and a picture that failed draws a line round its empty place.)
      star.remove();
      art.remove();
    });
    whose.textContent = a.name;
    star.style.setProperty('--h-letters', String(a.name.length));
    behind.classList.toggle('h-beside', !!a.beside);
    behind.style.setProperty('--h-face', String(a.face));
    behind.replaceChildren(art);
  };
  stand(o.art);
  direct.addEventListener('click', () => o.direct.act());

  const noteOf = (n: HomeNote): HTMLElement => {
    const gone = () => {
      const had = box.contains(document.activeElement);
      box.remove();
      root.classList.remove('first-visit');
      n.close();
      if (had) page.focus();
    };
    const box = el('section', { class: 'h-note', id: 'setup-note', role: 'region', ariaLabel: n.label }, el('p', {}, ...counted(n.text)));
    const acts = el('div', { class: 'h-acts' });
    if (n.offer) {
      const start = el('button', { type: 'button', class: 'd-go', id: 'first-run-start', title: 'A two-minute tutorial on the Training Range: moving, shooting, grenades and a buggy. Skip it any time; Options → General has it later' }, el('span', { textContent: 'Tutorial · 2 min' }));
      start.addEventListener('click', () => n.offer!.start());
      acts.append(el('span', { class: 'first-run', id: 'first-run', role: 'group', ariaLabel: 'New here?' }, start, link('Not now', () => (n.offer!.later(), gone()), { id: 'first-run-dismiss', tip: 'Options → General has the tutorial any time' })));
    }
    if (n.options) acts.append(link('Change in Options', () => n.options!(), { id: 'setup-note-options' }));
    box.append(acts, ...(n.offer ? [] : [signButton('close', 'Close', gone, 'setup-note-close')]));
    return box;
  };

  // ---------------------------------------------------------------- the page

  const keys: FootKey[] = [['↑ ↓', '✛', 'Browse'], ['ENTER', 'A', 'Choose'], ['P', 'X', 'Collection']];
  const place = el('span', { textContent: o.account().place });
  const foot = footer(el('span', {}, place, el('small', { class: 'h-version', textContent: `v${o.version}` })), keys, 'globe');
  const privacy = asLink(el('a', { href: o.privacy, target: '_blank', rel: 'noopener', textContent: 'Privacy', title: 'How the game uses your data (opens a new tab)' }));
  const news = link('News', () => openWindow({ id: 'news-card', cls: 'h-news', label: 'News', host: root }, el('b', { class: 'd-name', textContent: 'News' }), el('div', { class: 'd-scroll' }, note(o.news))), { id: 'news', tip: o.news });
  foot.querySelector('.d-place')!.after(el('span', { class: 'h-links' }, news, privacy));
  nav.append(...buttons);
  root.append(
    el(
      'div',
      { class: 'd-page h-page' },
      behind,
      el('header', { class: 'd-head h-head' }, el('div', { class: 'd-inner' }, el('span', { class: 'd-mark' }, el('img', { src: `${import.meta.env.BASE_URL}icons/icon-192.png`, alt: '' })), corner())),
      el(
        'main',
        { class: 'h-main' },
        el(
          'div',
          { class: 'h-in d-inner' },
          el('h1', { class: 'h-logo', ariaLabel: 'Tile Trigger' }, wordmark()),
          el('p', { class: 'h-motto', textContent: 'Make. Play. Die. Repeat.' }),
          nav,
          star,
          ...(o.note ? [noteOf(o.note)] : []),
          direct,
        ),
      ),
      foot,
    ),
  );
  if (o.note) root.classList.add('first-visit');
  const again = () => {
    buttons.forEach((b, i) => (b.hidden = !offered(i)));
    const was = root.querySelector('.h-corner')!;
    const had = was.contains(document.activeElement) ? document.activeElement!.id : '';
    was.replaceWith(corner());
    if (had) (root.querySelector<HTMLElement>(`#${had}`) ?? buttons[kept.at])?.focus({ preventScroll: true });
    place.textContent = o.account().place;
    if (!offered(kept.at)) goTo(kept.at + 1, 1);
  };
  buttons.forEach((b, i) => (b.hidden = !offered(i)));
  const { on } = kept;
  light(kept.at);
  kept.on = on;
  drawQuick(o.quick.open);

  /** To what stands next in a direction, whatever it is (the controller's d-pad). */
  const walk = (dir: Dir) => {
    const at = root.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    // (Privacy is a link.)
    const can = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), a')].filter(shows);
    const from = at?.getBoundingClientRect();
    const i = from ? nextInDirection(from, can.map((b) => b.getBoundingClientRect()), dir) : null;
    const to = i === null ? null : can[i]!;
    to?.focus({ preventScroll: true });
    to?.scrollIntoView({ block: 'nearest' });
  };
  const page: HomePage = {
    root,
    leave: () => undefined,
    step(dir) {
      if (root.classList.contains('picking')) return;
      const groups = [...new Set(o.entries.map((x) => x.group))];
      const to = groups[(groups.indexOf(o.entries[kept.at]!.group) + dir + groups.length) % groups.length];
      goTo(o.entries.findIndex((x) => x.group === to), 1);
    },
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const dir = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (root.classList.contains('picking')) {
        // (Quick Match's choices take the arrows; Esc is the front end's, which closes one thing a press. The Enter that opened them, still held, starts none.)
        if (e.key.startsWith('Arrow')) stepChoice(e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1);
        else if (e.key !== 'Enter' || !e.repeat) return false;
      } else if (dir) goTo(kept.at + dir, dir);
      // (Enter on another button or a link, the player's, the match's, Privacy, is that one's; the one held since the page before does nothing.)
      else if (e.key === 'Enter' && (e.repeat || !/^(a|button)$/i.test((e.target as HTMLElement | null)?.tagName ?? ''))) {
        if (!e.repeat) o.entries[kept.at]!.act();
      }
      else if (e.key.toLowerCase() === 'p') o.entries.find((x) => x.id === 'nav-characters')?.act();
      else if (e.key.toLowerCase() === 'o') o.options();
      else if (isMenuKey('menuPrev', e.code) || isMenuKey('menuNext', e.code)) page.step(isMenuKey('menuNext', e.code) ? 1 : -1);
      else return false;
      e.preventDefault();
      return true;
    },
    pad(button) {
      const way = PAD_WAYS.get(button);
      const at = document.activeElement as HTMLElement | null;
      if (root.classList.contains('picking')) {
        if (way) stepChoice(way === 'down' || way === 'right' ? 1 : -1);
        else if (button === PAD.a) (quick.contains(at) ? at! : choices()[0])?.click();
        else if (button === PAD.b) o.quick.turn(false);
        return true;
      }
      if (way) {
        // (Up and down in the list go round at its ends; from there to the sides, and back.)
        if ((way === 'up' || way === 'down') && (!at || !root.contains(at) || nav.contains(at))) goTo(kept.at + (way === 'down' ? 1 : -1), way === 'down' ? 1 : -1);
        else walk(way);
      } else if (button === PAD.a) (at && at !== document.body && root.contains(at) ? at : buttons[kept.at]!).click();
      else if (button === PAD.x) o.entries.find((x) => x.id === 'nav-characters')?.act();
      else if (button === PAD.y) o.player().open();
      else if (button === PAD.start) o.options();
      else if (button === PAD.lb || button === PAD.rb) page.step(button === PAD.rb ? 1 : -1);
      else return false;
      return true;
    },
    scroll(px) {
      root.scrollTop += px;
      return true;
    },
    again,
    quick(open) {
      drawQuick(open);
      page.focus();
    },
    focus() {
      const to = root.classList.contains('picking') ? (choices().find((b) => b.id === o.quick.first()) ?? choices()[0]) : ((kept.on ? root.querySelector<HTMLElement>(`#${kept.on}`) : null) ?? buttons[kept.at]);
      to?.focus({ preventScroll: true });
    },
  };
  return page;
}
