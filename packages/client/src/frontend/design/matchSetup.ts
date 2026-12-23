import { MODE_LABELS } from '@tiletrigger/shared';
import type { ArcadeMap, FootParts, SetupParts, SetupTab } from '../frontEnd.ts';
import { mapThumbs, pictureSource, shippedCardPicture } from '../mapThumbs.ts';
import { el, inert } from '../setupControls.ts';
import { modeSign } from './modeSigns.ts';
import { asChips, asStep, box, chips, footer, header, heading, kicker, mainButton, note, onOff, portrait, row, sign, signButton, tabBar, title, type HeaderOptions } from './parts.ts';

/**
 * Match Setup as the owner's pictures draw it (docs/design/MENU_REDESIGN.md): the map picked and the maps to pick from at the
 * left, the setup in four tabs at the right, where the match runs and Start match under it. Layout only: what a setting is
 * called, does and why it can't be used comes from the front end (frontEnd.ts setupParts, footParts), which also fills the list
 * of maps; the pause menu's Host tab draws the same parts its own way.
 */

export interface MatchSetupOptions extends HeaderOptions {
  character: { name: string; picture: Promise<string>; open(): void };
  tabs: readonly { id: SetupTab; label: string; pane: string }[];
  /** The tab that is open, and opening another. */
  tab(): SetupTab;
  openTab(tab: SetupTab): void;
  /** How far the open tab is scrolled: kept by the front end, over redraws and visits. */
  scroll: { at(): number; to(y: number): void };
  /** What the maps are searched for (kept for the visit). */
  query: string;
}

/** What a tab holds besides what is drawn here, under its rows; `modes`: the modes to change to, while that is open. */
export type Undrawn = Record<SetupTab | 'modes', HTMLElement[]>;

export interface MatchSetupView {
  root: HTMLElement;
  /** The maps to pick from: the front end lists and filters them. `searchable`: whether a search finds anything in what is listed. */
  list: { search: HTMLInputElement; filter: HTMLButtonElement; count: HTMLElement; cards: HTMLElement; searchable(on: boolean): void };
  /** The setup's panel. */
  panel: HTMLElement;
  /** A map picked that is still on its way: its picture, name and creator at once, nothing left of the one before. */
  loading(map: ArcadeMap, shipped: boolean): void;
  /** The setup as it stands. */
  draw(p: SetupParts, shipped: boolean, foot: FootParts, rest: Undrawn): void;
}

/** Whose map it is, in a line. (Our own maps were signed with the game's old name once.) */
export const creatorLine = (author: string | undefined): string => (author?.trim() ? `Map by ${author.trim() === 'ChronoSplit' ? 'Tile Trigger' : author.trim()}` : '');

const many = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The match's size in a word: 8v8, 6 teams, 12 players, Squad of 4 (Solo). */
export const sizeWords = (p: Pick<SetupParts, 'team' | 'coop' | 'sizes' | 'players'>): string =>
  p.team ? (p.sizes.length <= 4 ? p.sizes.join('v') : many(p.sizes.length, 'team')) : !p.coop ? many(p.players, 'player') : p.players === 1 ? 'Solo' : `Squad of ${p.players}`;

const botsWords = (n: number): string => (n ? many(n, 'bot') : 'No bots');

/** The rules the Rules tab draws, in the pictures' order; the others stand under them. */
export const DRAWN_RULES = ['ff', 'respawn', 'leaders', 'squad', 'streaks', 'gravity', 'lethality', 'ballistics'] as const;

export function matchSetup(o: MatchSetupOptions): MatchSetupView {
  // ---- the map picked: its picture, name, who plays there, the size, whose map it is
  const name = el('h3', { id: 'setup-map-name' });
  const facts = el('p', { class: 'd-facts', id: 'setup-facts' });
  const size = el('b', { class: 'd-size', id: 'setup-size' });
  const by = el('p', { class: 'd-by', id: 'setup-map-by' });
  const map = el('div', { class: 'd-map', id: 'setup-map', role: 'group' }, el('span', { class: 'd-tag' }, sign('pin'), 'Selected map'), name, facts, size, by);
  map.setAttribute('aria-label', 'Selected map');
  let shown = '';
  /** Its picture, name and creator; what is known of the setup on it is cleared when it is another map than before. */
  const showMap = (m: ArcadeMap, shipped: boolean) => {
    const meta = m.map?.metadata ?? m.metadata;
    const line = creatorLine(meta.author);
    by.textContent = by.title = line;
    by.hidden = !line;
    name.textContent = name.title = meta.name;
    const src = pictureSource(m, shipped);
    if (shown === `${m.key} ${src}`) return;
    shown = `${m.key} ${src}`;
    facts.replaceChildren();
    size.textContent = '';
    map.querySelector('.d-shot')?.remove();
    // Until the large picture is in: the card's copy of it, which the list has already.
    map.style.backgroundImage = src && shipped && !meta.thumbnail ? `url("${shippedCardPicture(meta.id)}")` : '';
    const plan = () => {
      const t = mapThumbs(m, false);
      t.plan.classList.add('d-shot');
      map.prepend(t.plan);
      requestAnimationFrame(t.draw);
    };
    if (!src) return plan();
    const img = el('img', { class: 'd-shot', alt: '', decoding: 'sync' });
    img.addEventListener('error', () => img.isConnected && (img.remove(), plan()));
    img.src = src;
    map.prepend(img);
  };

  // ---- the maps to pick from: search and filter on the heading's line, how many are listed at its end
  const search = el('input', { type: 'search', class: 'd-search', id: 'map-search', placeholder: 'Search maps', maxLength: 40, autocomplete: 'off', value: o.query, hidden: !o.query });
  search.setAttribute('aria-label', 'Search maps');
  const find = signButton('search', 'Search maps', () => openSearch(search.hidden || !!search.value), 'map-find');
  const openSearch = (open: boolean) => {
    search.hidden = !open;
    find.setAttribute('aria-expanded', String(open));
    if (open) search.focus({ preventScroll: true });
  };
  find.setAttribute('aria-expanded', String(!search.hidden));
  find.classList.toggle('on', !!o.query);
  find.setAttribute('aria-controls', 'map-search');
  // (Pressed again it closes: the field has let go of the focus by then, and an empty one closes with that.)
  find.addEventListener('pointerdown', (e) => !search.hidden && e.preventDefault());
  search.addEventListener('blur', () => !search.value && openSearch(false));
  search.addEventListener('input', () => find.classList.toggle('on', !!search.value));
  // (What was searched for stays, for when the maps are listed again.)
  const searchable = (on: boolean) => {
    if (find.hidden === !on) return;
    find.hidden = !on;
    search.hidden = !on || !search.value;
    find.setAttribute('aria-expanded', String(!search.hidden));
  };
  const filter = signButton('filter', 'Filter maps', () => undefined, 'map-filter');
  filter.setAttribute('aria-haspopup', 'dialog');
  const count = el('small', { id: 'map-count', role: 'status' });
  const cards = el('div', { class: 'd-grid map-cards', id: 'map-cards' });
  const maps = el(
    'section',
    { class: 'd-left', id: 'map-browse' },
    kicker('Custom match'),
    el('div', { class: 'd-titlerow' }, title('Match setup'), character(o.character)),
    map,
    el('div', { class: 'd-sec s-maps map-bar', id: 'map-bar' }, el('h4', { textContent: 'Choose map' }), search, el('span', { class: 'd-find' }, find, filter), count),
    cards,
  );
  maps.setAttribute('aria-label', 'Maps');

  // ---- the setup: four tabs, the middle that scrolls, the foot that stays
  const body = el('div', { class: 'd-body setup-body' });
  const more = () => body.classList.toggle('more', body.scrollHeight - body.clientHeight - body.scrollTop > 2);
  body.addEventListener('scroll', () => (o.scroll.to(body.scrollTop), more()), { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(more).observe(body);
  const panel = el('section', { class: 'd-panel', id: 'match-setup' });
  panel.setAttribute('aria-label', 'Match setup');
  const tabs = (changed: number) =>
    tabBar(o.tabs.map((t) => ({ ...t, on: t.id === o.tab(), changed: t.id === 'rules' ? changed : 0, open: () => o.openTab(t.id) })), { id: 'setup-tabs', label: 'Match setup' });
  const place = el('span', { id: 'setup-place' });
  let foot: HTMLElement | null = null;

  const root = el(
    'div',
    { class: 'screen play tt-design' },
    el('div', { class: 'd-page' }, header(o), el('main', { class: 'd-cols d-inner' }, maps, panel), footer(place, [['TAB', '✛', 'Navigate'], ['ENTER', 'A', 'Choose'], ['ESC', 'B', 'Home']])),
  );

  return {
    root,
    list: { search, filter, count, cards, searchable },
    panel,
    loading(m, shipped) {
      showMap(m, shipped);
      facts.replaceChildren();
      size.textContent = '';
      body.replaceChildren(note(`Loading ${m.metadata.name}…`));
      // (Start match stays where it is, and waits for the map when it is pressed.)
      foot?.querySelector('.d-start span')?.replaceChildren(m.metadata.name);
      panel.replaceChildren(tabs(0), body, ...(foot ? [foot] : []));
    },
    draw(p, shipped, f, rest) {
      showMap(p.current, shipped);
      const words = sizeWords(p);
      const mode = MODE_LABELS[p.s.mode];
      const dot = () => el('span', { textContent: '·', ariaHidden: 'true' });
      facts.replaceChildren(...[botsWords(p.players - 1), p.bots.skillLabel, `${p.most} max`].flatMap((t, i) => [...(i ? [dot()] : []), el('span', { textContent: t })]));
      size.textContent = words;
      place.textContent = `${f.online ? 'Online' : 'Offline'} · ${mode}`;

      const panes: Record<SetupTab, HTMLElement[]> = { match: matchPane(p, rest.modes), bots: botsPane(p), rules: rulesPane(p), presets: presetsPane(p, words) };
      body.replaceChildren(
        ...o.tabs.map((t) => {
          const pane = el('div', { class: `setup-pane pane-${t.id}`, id: t.pane, role: 'tabpanel', hidden: t.id !== o.tab() }, ...panes[t.id], ...(rest[t.id].length ? [el('div', { class: 'd-old setup' }, ...rest[t.id])] : []));
          pane.setAttribute('aria-labelledby', `setup-tab-${t.id}`);
          return pane;
        }),
      );
      foot = setupFoot(f, words, p.map.metadata.name);
      panel.replaceChildren(tabs(p.changed.length), body, foot);
      const still = () => ((body.scrollTop = o.scroll.at()), more());
      if (panel.isConnected) still();
      else requestAnimationFrame(still);
    },
  };
}

/** A character's name breaks after a word that can stand alone ("Balam", never "Sgt."): the card shows its first line. */
const byWord = (name: string): string => name.replace(/^(?:(?:The|Ser|El|King|Count|Elder|Master|Madame|Coach|Old|\S+\.) )+/, (t) => t.replaceAll(' ', '\u00a0'));

/** Who you play as: a small card that opens Character Select. */
function character(c: MatchSetupOptions['character']): HTMLElement {
  const b = el('button', { type: 'button', class: 'd-char', id: 'setup-character', title: `Character: ${c.name}. Pick another` }, portrait(c.picture), el('span', {}, el('small', { textContent: 'Character' }), el('b', { textContent: byWord(c.name) })), sign('on'));
  b.setAttribute('aria-label', `Character: ${c.name}. Pick another`);
  b.addEventListener('click', () => c.open());
  return b;
}

/** A setting in one half of the panel's width beside another; a row over the whole width. */
const pair = (cls: string, ...rows: HTMLElement[]): HTMLElement => el('div', { class: `d-pair${cls}` }, ...rows);
const across = (cls: string, r: HTMLElement): HTMLElement => el('div', { class: cls }, r);

/** Match setup: the mode, what wins, who plays; then the mode's own numbers and its variants. */
function matchPane(p: SetupParts, modes: HTMLElement[]): HTMLElement[] {
  const mode = MODE_LABELS[p.s.mode];
  const change = el('button', { type: 'button', class: 'd-mode', id: 'change-mode' }, modeSign(p.s.mode), el('b', { textContent: mode }), el('span', {}, 'Change mode', sign('on')));
  change.setAttribute('aria-label', `Game mode: ${mode}. Change mode`);
  change.setAttribute('aria-expanded', String(modes.length > 0));
  change.addEventListener('click', p.changeMode);
  const wins = p.win.filter((w) => !w.own);
  const own = p.win.filter((w) => w.own);
  const rows = (list: typeof p.win) => list.map((w) => row(w.label, w.control, { tip: w.tip }));
  const pairs = (list: HTMLElement[]) => list.flatMap((r, i) => (i % 2 ? [] : [pair('', r, ...(list[i + 1] ? [list[i + 1]!] : []))]));
  const out = [change, ...modes, ...(wins.length ? pairs(rows(wins)) : [note(`${mode} ends through the mission, not a score or a clock.`)])];
  out.push(heading(p.team ? 'Teams & players' : p.coop ? 'Squad' : 'Players', many(p.players, 'slot'), 's-teams'));
  if (p.teams) {
    out.push(pair(' p-teams', row('Teams', asStep(p.teams.count()), { tip: p.teams.countTip }), row('Per team', p.teams.perTeam, { tip: "Players on each team, you among them. Bots fill every place; hosting online, friends who join take bots' places." })));
  } else if (p.solo) out.push(pair(' p-teams', el('div', { class: 'd-row' }, el('span', { class: 'd-label', textContent: p.solo.total })), row(p.solo.label, p.solo.control, { tip: p.solo.tip })));
  out.push(sizeRow(p));
  // Why the last change stopped short (a limit), beside what was pressed.
  if (p.stopped) out.push(el('p', { class: 'd-note d-say', id: p.team ? 'arcade-team-stopped' : 'arcade-bots-stopped', role: 'status', textContent: p.stopped }));
  if (p.teams) {
    const { assign } = p.teams;
    out.push(
      across('r-yours', row('Your team', chips(assign.options, assign.value, assign.set, 'arcade-assign'), { tip: assign.tip })),
      across('r-even', row('Even teams', onOff(p.teams.even, p.teams.setEven, 'arcade-even'), { tip: 'Keep every team the same size: a bot added or taken away changes every team alike.' })),
    );
  }
  if (own.length) out.push(heading(mode, undefined, 's-more'), ...pairs(rows(own)));
  if (p.playlist) out.push(across('', row('Playlist', p.playlist.control, { tip: p.playlist.tip, id: 'arcade-playlist' })));
  if (p.variants.length) {
    const box = el('div', { class: 'd-chips many', id: 'setup-variants', role: 'group' }, ...p.variants.map((v) => {
      const b = el('button', { type: 'button', class: `d-chip${v.on ? ' on' : ''}`, id: `setup-variant-${v.variant.id}`, textContent: v.variant.label });
      b.dataset.variant = v.variant.id;
      b.dataset.tip = v.variant.tip;
      b.setAttribute('aria-pressed', String(v.on));
      inert(b, v.disabled ? `${v.variant.tip}\n\n${v.disabled}` : null);
      b.addEventListener('click', v.press);
      return b;
    }));
    box.setAttribute('aria-label', 'Variants');
    out.push(heading('Variants', undefined, 's-more'), box);
  }
  return out;
}

/** The sizes in one press: six that fit this map and device, the map's own marked. */
function sizeRow(p: SetupParts): HTMLElement {
  const box = el(
    'div',
    { class: 'd-chips six', id: 'setup-sizes', role: 'group' },
    ...p.sixSizes.map((c) => {
      const b = el('button', { type: 'button', class: `d-chip size-chip${c.on ? ' on' : ''}${c.pick ? ' pick' : ''}`, id: `setup-size-${c.id}`, textContent: c.label });
      b.dataset.preset = c.id;
      b.dataset.tip = c.tip;
      b.setAttribute('aria-pressed', String(c.on));
      if (c.pick) b.setAttribute('aria-label', `${c.label}, the map's own size`);
      inert(b, c.off);
      b.addEventListener('click', c.press);
      return b;
    }),
  );
  box.setAttribute('aria-label', p.coop ? 'Squad sizes' : 'Team sizes');
  return box;
}

/** Bots & AI: how they play, then who plays where. */
function botsPane(p: SetupParts): HTMLElement[] {
  const style = p.botRules.find((x) => x.id === 'style')!;
  const { names } = p.bots.options;
  const bots = p.players - 1;
  return [
    el('div', { class: 'stack' }, row('Bot skill', p.bots.skill, { tip: p.bots.skillTip }), row(style.label, style.control, { tip: style.tip }), row(names.label, onOff(names.on, names.set, names.id), { tip: names.tip })),
    heading('Bot roster', botsWords(bots)),
    ...(p.teams
      ? [
          el('div', { class: 'd-teams' }, ...p.teams.sides.map((t) => {
            const bar = el('i');
            bar.style.background = t.color;
            const n = t.size - (t.you ? 1 : 0);
            return el('p', { class: 'd-team' }, bar, el('b', { textContent: t.name }), el('span', { textContent: `${many(n, 'bot')}${t.you ? ' + you' : ''}` }));
          })),
          note(`Bots fill the remaining slots.${p.teams.assign.value === 'random' ? ' One less wherever you land.' : ''}`),
        ]
      : [note(p.solo!.line)]),
  ];
}

/** Rules: the eight that matter most, then the others. */
function rulesPane(p: SetupParts): HTMLElement[] {
  const rows = (list: SetupParts['extras']) => el('div', { class: 'stack tight' }, ...list.map((x) => row(x.label, x.id === 'powerups' ? asChips(x.control) : x.control, { tip: x.tip, disabled: x.disabled, id: `setup-rule-${x.id}` })));
  const drawn = DRAWN_RULES.map((id) => p.extras.find((x) => x.id === id)!);
  return [rows(drawn), heading('More rules', undefined, 's-more'), rows(p.extras.filter((x) => !drawn.includes(x))), heading('Weapons, pickups & vehicles', undefined, 's-more'), rows(p.arsenal)];
}

/** Presets: what is set now, and keeping it. */
function presetsPane(p: SetupParts, words: string): HTMLElement[] {
  const save = el('button', { type: 'button', class: 'd-go', id: 'setup-keep' }, 'Save this setup', sign('copy'));
  save.addEventListener('click', () => document.getElementById('setup-save-name')?.focus());
  return [
    heading('Current setup', undefined, 's-current'),
    el('h3', { class: 'd-name', textContent: p.map.metadata.name }),
    note([MODE_LABELS[p.s.mode], words, botsWords(p.players - 1), p.bots.skillLabel, ...p.ends].join(' · ')),
    save,
  ];
}

/** Where the match runs, whether you watch it, a line when there is something to say, and Start match. */
function setupFoot(f: FootParts, words: string, on: string): HTMLElement {
  const where = chips([['offline', 'Offline'], ['online', 'Host online', f.where.off]], f.online ? 'online' : 'offline', (v) => f.where.set(v === 'online'), 'arcade-where');
  const [offline, online] = [...where.children] as HTMLElement[];
  offline!.id = 'arcade-offline';
  offline!.dataset.tip = f.where.tips.offline;
  online!.id = 'arcade-host';
  online!.dataset.tip = f.where.off ? `${f.where.tips.online}\n\n${f.where.off}` : f.where.tips.online;
  where.setAttribute('aria-label', 'Where the match runs');
  return el(
    'div',
    { class: 'd-foot' },
    el('div', { class: 'd-foot-row' }, where, box('Spectate', f.watch.on, f.watch.set, { id: 'arcade-spectate', tip: f.watch.tip, off: f.watch.off })),
    ...(f.note ? [el('p', { class: 'd-note d-say', id: 'arcade-online-note', textContent: f.note })] : []),
    mainButton('Start match', el('span', {}, words, el('i', { textContent: '/' }), on), f.start.press, { id: 'arcade-start', tip: f.start.tip }),
  );
}
