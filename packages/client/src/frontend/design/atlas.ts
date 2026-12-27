import { MODE_LABELS, type CampaignData, type CampaignProgress, type GameMode, type StageMatch } from '@tiletrigger/shared';
import { stageMode, stageSize } from '../../campaign/storyMatch.ts';
import { PAD } from '../../inputMode.ts';
import { keyFor } from '../../game/keyBindings.ts';
import { nextInDirection, type Dir } from '../padNav.ts';
import type { QuickMode } from '../quickPlay.ts';
import { el } from '../setupControls.ts';
import { missionToShow, objective, placeToOpen, places, sealedBy, sizeWord, timeWord, type Mission, type Place } from './atlasData.ts';
import { atlasList, recoveryLog } from './atlasList.ts';
import { emblem } from './atlasSigns.ts';
import { footer, header, kicker, link, lowBar, portrait, sign, title, type FootKey, type HeaderOptions } from './parts.ts';
import './atlas.css';

/**
 * Story, the Rift Atlas (docs/design/MENU_REDESIGN.md, "Story"): a sector's missions as stations on a path over the open one's map, what the chosen one
 * is and gives, how good its bots are, START MISSION; behind LIST VIEW every place there is. What is said comes from atlasData.ts; the front end has the
 * data, the player's progress and the start of a match.
 */
export type Skill = 'easy' | 'normal' | 'hard';

/** A map as its mission shows it, before it has loaded. */
export interface MissionMap {
  name: string;
  modes: readonly GameMode[];
  /** Its picture, or none. */
  picture: string | null;
  /** The same view, larger: our campaign's maps have one, which this page alone loads (storyScreen.ts `storyPicture`). */
  wide?: string | null;
  /** The hour a match on it begins at: undefined, unknown; null, no day there. */
  hour: number | null | undefined;
  recommended(mode: QuickMode): number;
}

/** Someone a mission unlocks. */
export interface Someone {
  name: string;
  picture: Promise<string>;
}

/** What stays as it was for as long as the menu is open: where one was, what one picked. */
export interface AtlasKept {
  place: string | null;
  mission: number | null;
  /** LIST VIEW is open. */
  list: boolean;
  /** Picked here; null: as many a match says (a new player's first are easy). */
  skill: Skill | null;
}
export const atlasKept = (): AtlasKept => ({ place: null, mission: null, list: false, skill: null });

export interface AtlasOptions extends Pick<HeaderOptions, 'home' | 'player'> {
  data: CampaignData;
  progress: CampaignProgress;
  kept: AtlasKept;
  map(key: string): MissionMap | null;
  someone(look: string): Someone;
  /** The most players this device runs. */
  most: number;
  /** The bots' skill while none is picked, and the line that says why, if there is one. */
  skill: { now: Skill; why: string };
  launch(owner: string, map: string, skill: Skill): Promise<void>;
}

export interface AtlasPage {
  root: HTMLElement;
  leave(): void;
  /** The next or previous place (Q and E, LB and RB). */
  step(dir: 1 | -1): void;
  /** A key, a controller's button, its right stick: whether the page took it. */
  key(e: KeyboardEvent): boolean;
  pad(button: number): boolean;
  scroll(px: number): boolean;
}

const SKILLS: readonly (readonly [Skill, string])[] = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
const WAYS: Readonly<Record<string, Dir>> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const PAD_WAYS = new Map<number, Dir>([[PAD.up, 'up'], [PAD.down, 'down'], [PAD.left, 'left'], [PAD.right, 'right']]);
const two = (n: number): string => String(n).padStart(2, '0');

/** Where the stations stand: `t` along the way (0, the first, to 1, the last), `d` how far off the first one's height (1: as far up as the drawn second one's). */
export function stations(n: number): { t: number; d: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n < 2 ? 0 : (i / (n - 1)) ** 1.152;
    return { t, d: (443 * t - 382 * t * t) / 122 };
  });
}

/** The way off the straight line between two stations, as drawn: under it from the first to the second, over it to the third, and so on in turns. */
const BENDS: readonly (readonly (readonly [along: number, off: number])[])[] = [
  [[0.076, 50], [0.208, 85], [0.383, 68], [0.515, 34], [0.803, 42], [0.913, 19]],
  [[0.071, -36], [0.198, -76], [0.341, -88], [0.486, -70], [0.594, -14], [0.703, 15], [0.811, 19.5], [0.917, 10]],
];
/** The path through the stations, in a box 1000 wide with the first one's height at 0 (122 up: the second one's). */
export function pathThrough(at: readonly { t: number; d: number }[]): string {
  const all: [number, number][] = [];
  at.forEach((b, i) => {
    const a = at[i - 1];
    if (a) {
      const wide = b.t - a.t;
      const bend = Math.min(1, wide / 0.45);
      for (const [along, off] of BENDS[(i - 1) % 2]!) all.push([(a.t + wide * along) * 1000, -122 * (a.d + (b.d - a.d) * along) + off * bend]);
    }
    all.push([b.t * 1000, -122 * b.d]);
  });
  const num = (v: number) => String(Math.round(v * 10) / 10);
  // (A smooth line through all of them: each piece's handles a sixth of the way between its neighbours.)
  return all.map(([x, y], i) => {
    if (!i) return `M${num(x)} ${num(y)}`;
    const [p, a, c] = [all[i - 2] ?? all[i - 1]!, all[i - 1]!, all[i + 1] ?? all[i]!];
    return `C${num(a[0] + (x - p[0]) / 6)} ${num(a[1] + (y - p[1]) / 6)} ${num(x - (c[0] - a[0]) / 6)} ${num(y - (c[1] - a[1]) / 6)} ${num(x)} ${num(y)}`;
  }).join('');
}

export function atlas(o: AtlasOptions): AtlasPage {
  const { kept } = o;
  const all = places(o.data, o.progress);
  let place = placeToOpen(all, kept.place);
  let mission = missionToShow(place, kept.place === place.id ? kept.mission : null);
  const skill = (): Skill => kept.skill ?? o.skill.now;
  /** A mission's map is on its way: one press starts it once. */
  let going = false;

  const bar = lowBar('story-bar');
  const root = el('div', { class: 'screen story tt-design' });
  const nameOf = (key: string): string => o.map(key)?.name ?? key;
  const byId = (id: string) => [...root.querySelectorAll<HTMLElement>('button')].find((b) => b.id === id);

  // ---------------------------------------------------------------- the open mission's map, behind it all

  const scene = el('div', { class: 't-scene', ariaHidden: 'true' });
  const lookAt = (m: Mission) => {
    const map = m.state === 'locked' ? null : o.map(m.map);
    const [src, small] = [map?.wide, map?.picture].filter((p) => p != null);
    if (scene.dataset.of === src) return;
    if (!src) {
      delete scene.dataset.of;
      return scene.replaceChildren();
    }
    scene.dataset.of = src;
    // (The one before stays until this one is there: never an empty moment between two.)
    const show = (from: string, otherwise?: string) => {
      const img = el('img', { alt: '', decoding: 'async', src: from });
      img.addEventListener('load', () => scene.dataset.of === src && scene.replaceChildren(img), { once: true });
      img.addEventListener('error', () => scene.dataset.of === src && (otherwise ? show(otherwise) : scene.replaceChildren()), { once: true });
    };
    show(src, small);
  };

  // ---------------------------------------------------------------- the map of a sector

  const main = el('main', { class: 't-main' });
  const route = el('div', { class: 't-route', role: 'group' });
  const panel = el('section', { class: 't-panel', ariaLabel: 'Mission' });
  const start = (m: Exclude<Mission, { state: 'locked' }>, id: string): HTMLButtonElement => {
    const b = el('button', { type: 'button', class: 'd-start t-start', id, title: `${m.state === 'done' ? 'Play' : 'Start'} ${nameOf(m.map)} (Enter, controller A)` }, el('b', { textContent: m.state === 'done' ? 'Replay mission' : 'Start mission' }), sign('play'));
    b.addEventListener('click', () => {
      if (going) return;
      going = true;
      void o.launch(place.id, m.map, skill()).finally(() => (going = false));
    });
    return b;
  };

  const drawRoute = () => {
    route.setAttribute('aria-label', `Missions: ${place.name}`);
    const at = stations(place.missions.length);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 't-path');
    svg.setAttribute('viewBox', '0 -200 1000 280');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    for (const cls of ['band', 'dash']) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('class', cls);
      line.setAttribute('d', pathThrough(at));
      svg.append(line);
    }
    const stops = place.missions.map((m, i) => {
      const locked = m.state === 'locked';
      const on = m === mission;
      const word = locked ? 'Sealed' : m.state === 'done' ? 'Won' : 'Current';
      const b = el(
        'button',
        { type: 'button', class: `t-stop ${m.state}${on ? ' on' : ''}`, id: `story-mission-${m.n}` },
        el('i', { class: 't-gem' }, sign(locked ? 'lock' : m.state === 'done' ? 'check' : 'compass')),
        el('span', { class: 't-plate' }, el('small', {}, el('span', { textContent: two(m.n) }), el('span', { textContent: word })), ...(locked ? [el('em', { textContent: sealedBy(m.n) })] : [el('b', { textContent: nameOf(m.map) })])),
      );
      b.style.setProperty('--t-t', String(Math.round(at[i]!.t * 1000) / 1000));
      b.style.setProperty('--t-d', String(Math.round(at[i]!.d * 1000) / 1000));
      b.setAttribute('aria-label', locked ? `Mission ${m.n}, sealed. ${sealedBy(m.n)}` : `Mission ${m.n}, ${word.toLowerCase()}: ${nameOf(m.map)}`);
      if (locked) b.setAttribute('aria-disabled', 'true');
      else {
        b.setAttribute('aria-pressed', String(on));
        b.addEventListener('click', () => choose(m));
      }
      return b;
    });
    route.replaceChildren(svg, ...stops);
  };

  const drawPanel = () => {
    if (mission.state === 'locked') return;
    const m = mission;
    const map = o.map(m.map);
    const mode = stageMode(m.match as StageMatch, map?.modes ?? ['core.tdm']);
    const size = stageSize(m.match as StageMatch, place.crew, mode, (x) => map?.recommended(x) ?? 12, o.most);
    const time = timeWord(map?.hour);
    const facts = [MODE_LABELS[mode], sizeWord(size), ...(time ? [time.word] : [])];
    const top = kicker(`Dispatch ${two(m.n)}`);
    if (m.last && place.kind !== 'convergence') top.append(el('span', { class: 't-boss', textContent: 'Boss map' }));
    const picks = SKILLS.map(([id, label]) => {
      const b = el('button', { type: 'button', class: `t-skill${skill() === id ? ' on' : ''}`, id: `story-skill-${id}`, textContent: label });
      b.setAttribute('aria-pressed', String(skill() === id));
      b.addEventListener('click', () => pick(id));
      return b;
    });
    const levels = el('div', { class: 't-skills', role: 'group', ariaLabel: 'Difficulty' }, ...picks);
    const why = kept.skill === null && o.skill.why ? [el('p', { class: 't-why', textContent: o.skill.why })] : [];
    const who = m.unlocks.map((id) => o.someone(id));
    const prize = who.length
      ? [el('div', { class: `t-prize${m.state === 'done' ? ' won' : ''}${who.length > 2 ? ' many' : ''}` }, el('span', { class: 't-faces' }, ...who.slice(0, 3).map((w) => portrait(w.picture))), el('span', {}, el('small', { textContent: m.state === 'done' ? 'Unlocked' : 'Win on any difficulty' }), el('b', { textContent: who.map((w) => w.name).join(', ') })))]
      : [];
    const real = start(m, `story-launch-${m.map}`);
    panel.replaceChildren(
      el(
        'div',
        { class: 't-what' },
        el('div', { class: 't-line' }, top, ...(time ? [sign(time.sun ? 'sun' : 'moon')] : [])),
        el('h3', { class: 't-name', textContent: nameOf(m.map) }),
        el('p', { class: 't-facts' }, ...facts.flatMap((f, i) => [...(i ? [el('i', { textContent: '/' })] : []), el('span', { textContent: f })])),
        el('h4', { class: 't-head', textContent: 'Objective' }),
        el('p', { class: 't-say', textContent: objective(mode, m, place.kind) }),
      ),
      el('div', { class: 't-do' }, el('h4', { class: 't-head', textContent: 'Difficulty' }), levels, ...why, ...prize, real),
    );
    bar.show(start(m, 'story-again'), real);
  };

  const drawAtlas = () => {
    const back = { label: 'Home', tip: 'Back to the main menu (Esc)', go: () => o.home() };
    const log = link('Recovery log', () => recoveryLog(root, o.data, o.progress, nameOf, (id) => o.someone(id).name), { id: 'story-log', sign: 'log', tip: 'What you have won, repaired and unlocked' });
    const list = link('List view', () => show(true), { id: 'story-back', sign: 'layers', tip: 'All sectors (controller X)' });
    main.id = `story-detail-${place.id}`;
    main.className = 't-main';
    main.replaceChildren(
      el(
        'div',
        { class: 't-in d-inner' },
        el(
          'div',
          { class: 't-top' },
          emblem(place.kind),
          el('div', {}, kicker(`Story   /   ${place.era}`), title('Rift Atlas')),
          el('p', { class: 't-place' }, el('b', { textContent: place.name }), el('i', {}), el('span', { class: 'story-status', textContent: `${place.won} / ${place.missions.length} repaired` })),
        ),
        route,
        el('div', { class: 't-links' }, log, list),
        panel,
      ),
    );
    drawRoute();
    drawPanel();
    lookAt(mission);
    frame(back, footKeys(), scene);
  };

  // ---------------------------------------------------------------- every place there is

  const drawList = () => {
    bar.none();
    main.removeAttribute('id');
    main.className = 't-main t-all';
    main.replaceChildren(
      atlasList({
        data: o.data,
        progress: o.progress,
        all,
        at: place.id,
        name: nameOf,
        someone: (id) => o.someone(id).name,
        open(p) {
          goTo(p);
          show(false);
        },
      }),
    );
    frame({ label: 'Rift Atlas', tip: 'Back to the Atlas (Esc)', go: () => show(false) }, [['ENTER', 'A', 'Open'], ['ESC', 'B', 'Rift Atlas']]);
  };

  // ---------------------------------------------------------------- the page round them

  const footKeys = (): FootKey[] => [...(all.length > 1 ? [[`${keyFor('menuPrev')} ${keyFor('menuNext')}`, 'LB RB', 'Sector'] as FootKey] : []), ['← →', 'LT RT', 'Difficulty'], ['ENTER', 'A', 'Mission'], ['ESC', 'B', 'Home']];
  const frame = (back: HeaderOptions['back'], keys: FootKey[], ...behind: HTMLElement[]) =>
    root.replaceChildren(el('div', { class: 'd-page' }, ...behind, header({ home: o.home, player: o.player, back }), main, footer(el('span', { textContent: 'Operations database' }), keys, 'compass')), bar.el);

  const show = (list: boolean) => {
    kept.list = list;
    if (list) drawList();
    else drawAtlas();
    root.scrollTop = 0;
    (list ? (byId(`story-sector-${place.id}`) ?? byId(`story-conv-${place.id}`)) : byId('story-back'))?.focus({ preventScroll: false });
  };
  const goTo = (p: Place) => {
    place = p;
    kept.place = p.id;
    mission = missionToShow(p);
    kept.mission = mission.n;
  };
  /** Another mission: its words, its map, its place on the path. The page stays, and so does what is in focus. */
  const choose = (m: Mission) => {
    if (m === mission || m.state === 'locked') return;
    mission = m;
    kept.place = place.id;
    kept.mission = m.n;
    again(() => {
      drawRoute();
      drawPanel();
    });
    lookAt(m);
  };
  const pick = (s: Skill) => {
    if (kept.skill === s) return;
    kept.skill = s;
    again(drawPanel);
  };
  /** Draw a part again; what was in focus in it is in focus still (START MISSION too, whatever mission it starts now). */
  const again = (draw: () => void) => {
    const f = root.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    const id = f?.id ?? '';
    const starts = !!f?.classList.contains('t-start');
    draw();
    if (id) (starts ? panel.querySelector<HTMLElement>('.t-start') : byId(id))?.focus({ preventScroll: true });
  };

  const step = (dir: 1 | -1) => {
    if (kept.list || all.length < 2) return;
    goTo(all[(all.indexOf(place) + dir + all.length) % all.length]!);
    again(drawAtlas);
  };
  const stepMission = (dir: 1 | -1) => {
    const open = place.missions.filter((m) => m.state !== 'locked');
    const to = open[open.indexOf(mission as (typeof open)[number]) + dir];
    if (!to) return;
    const onStop = document.activeElement?.classList.contains('t-stop');
    choose(to);
    if (onStop) route.querySelector<HTMLElement>(`#story-mission-${to.n}`)?.focus({ preventScroll: true });
  };
  const stepSkill = (dir: 1 | -1) => {
    const to = SKILLS[SKILLS.findIndex(([s]) => s === skill()) + dir];
    if (!to) return;
    const onSkill = document.activeElement?.classList.contains('t-skill');
    pick(to[0]);
    if (onSkill) panel.querySelector<HTMLElement>(`#story-skill-${to[0]}`)?.focus({ preventScroll: true });
  };

  /** The ring of a controller, one step on. */
  const walk = (dir: Dir) => {
    const at = root.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    const can = [...root.querySelectorAll<HTMLElement>('button')].filter((b) => b.tabIndex >= 0 && b.getClientRects().length > 0);
    const from = at?.getBoundingClientRect();
    const i = from ? nextInDirection(from, can.map((b) => b.getBoundingClientRect()), dir) : null;
    const to = from ? (i === null ? null : can[i]!) : (panel.querySelector<HTMLElement>('.t-start') ?? can[0] ?? null);
    to?.focus({ preventScroll: true });
    to?.scrollIntoView({ block: 'nearest' });
  };

  if (kept.list) drawList();
  else drawAtlas();

  return {
    root,
    leave: () => bar.none(),
    step,
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const way = WAYS[e.key];
      if (kept.list) {
        if (way) walk(way);
        else if (e.key === 'Escape' && !e.repeat) show(false);
        else return false;
      } else if (way) {
        if (way === 'left' || way === 'right') stepSkill(way === 'right' ? 1 : -1);
        else stepMission(way === 'down' ? 1 : -1);
      }
      // (Enter with no button in focus starts it; the one held down since the page before does nothing.)
      else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        if (!e.repeat) panel.querySelector<HTMLElement>('.t-start')?.click();
      } else if (!(e.key === 'Enter' && e.repeat)) return false;
      e.preventDefault();
      return true;
    },
    pad(button) {
      const way = PAD_WAYS.get(button);
      if (way) walk(way);
      else if (button === PAD.b && kept.list) show(false);
      else if (button === PAD.x) show(!kept.list);
      else if (kept.list) return false;
      else if (button === PAD.lb || button === PAD.rb) step(button === PAD.rb ? 1 : -1);
      else if (button === PAD.lt || button === PAD.rt) stepSkill(button === PAD.rt ? 1 : -1);
      else if (button === PAD.a && !root.contains(document.activeElement)) panel.querySelector<HTMLElement>('.t-start')?.click();
      else return false;
      return true;
    },
    scroll(px) {
      const box = root.querySelector<HTMLElement>('dialog[open] .d-scroll') ?? [main, panel].find((b) => b.scrollHeight > b.clientHeight + 1) ?? root;
      box.scrollTop += px;
      return true;
    },
  };
}
