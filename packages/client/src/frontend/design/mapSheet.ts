import type { SetupParts } from '../frontEnd.ts';
import { mapThumbs } from '../mapThumbs.ts';
import { el, FIT_TOPICS } from '../setupControls.ts';
import { asLink, counted, heading, note, openWindow, row, sign } from './parts.ts';

/**
 * About the map picked: a small sheet over its picture, from the "i" there (or from the fit's own sign, when the setup
 * doesn't fit the map well): what it is, whose it is, what plays on it as set up now, a copy of it for MapMaker, and the
 * fit check's findings with what helps. It follows the setup while it is open.
 */

/** What the front end adds to the setup's own parts. */
export interface AboutMap {
  /** What it pays homage to, in a line. */
  inspired: string | null;
  /** A player's map: who made it, and the way to report it. */
  community: { by: string | null; report: HTMLElement } | null;
  /** Edit (a copy of) it in MapMaker. */
  edit: HTMLElement[];
}

export interface MapSheet {
  /** Open it; `at`: from the fit check's part. */
  open(at?: 'fit'): void;
  /** The setup changed: what it says follows. */
  refresh(p: SetupParts, about: AboutMap): void;
}

/** `over`: the big picture it lies on; `host`: the screen it belongs to; `gone`: ends as that goes, even with the sheet open (then nothing says it closes). */
export function mapSheet(host: () => HTMLElement, over: HTMLElement, gone: AbortSignal): MapSheet {
  let sheet: HTMLDialogElement | null = null;
  let now: { p: SetupParts; about: AboutMap } | null = null;
  const box = el('div', { class: 'd-scroll' });
  const fill = () => box.replaceChildren(...content(now!.p, now!.about));
  /** Over the picture, as wide as it, down to the window's edge at most. */
  const place = () => {
    if (!sheet) return;
    const r = over.getBoundingClientRect();
    const top = Math.max(8, Math.min(r.top, innerHeight * 0.4));
    sheet.style.left = `${r.left}px`;
    sheet.style.top = `${top}px`;
    sheet.style.width = `${r.width}px`;
    sheet.style.maxHeight = `${innerHeight - top - 8}px`;
  };
  return {
    open(at) {
      // (By whether it is open now: the browser says that one shut only with the next picture it draws, a slow computer's press may
      // come before. What is said of the one before then is none of the new one's.)
      if (sheet?.open || !now) return;
      sheet?.remove();
      fill();
      addEventListener('resize', place, { signal: gone });
      const own: HTMLDialogElement = openWindow({ id: 'map-about', cls: 'd-sheet', label: `About ${now.p.map.metadata.name}`, host: host(), closed: () => {
        if (sheet !== own) return;
        removeEventListener('resize', place);
        sheet = null;
      } }, box);
      sheet = own;
      place();
      // (Not on the first thing in it: Enter twice would edit a copy, or report the map.)
      document.getElementById('map-about-close')?.focus({ preventScroll: true });
      box.scrollTop = 0;
      if (at === 'fit') document.getElementById('setup-fit-list')?.scrollIntoView({ block: 'nearest' });
    },
    refresh(p, about) {
      now = { p, about };
      if (!sheet) return;
      const id = document.activeElement?.id;
      fill();
      // (What was pressed may be gone, once it has helped.)
      (id ? document.getElementById(id) : null)?.focus({ preventScroll: true });
      if (!sheet.contains(document.activeElement)) document.getElementById('map-about-close')?.focus({ preventScroll: true });
    },
  };
}

function content(p: SetupParts, about: AboutMap): HTMLElement[] {
  const { plan, draw } = mapThumbs(p.current, false);
  plan.classList.add('d-plan');
  requestAnimationFrame(draw);
  const words = [...(p.description ? [note(p.description)] : []), note(p.made)];
  if (about.community) words.push(note(`A player's map${about.community.by ? ` by ${about.community.by}` : ''}.`));
  p.facts.className = 'd-known';
  for (const b of about.edit) {
    b.className = 'd-chip';
    b.prepend(sign('copy'));
  }
  const links = [...about.edit, ...(about.community ? [asLink(about.community.report)] : [])];
  const list = el('ul', { class: 'd-fit', id: 'setup-fit-list' }, ...p.fit.items.map((it) => {
    const li = el('li', {}, el('b', { textContent: FIT_TOPICS[it.topic] }), el('span', {}, ...counted(it.text)));
    li.dataset.topic = it.topic;
    li.dataset.level = it.level;
    if (it.fix) {
      const fix = it.fix;
      const b = el('button', { type: 'button', class: 'd-chip', id: `setup-fit-fix-${it.topic}`, textContent: fix.label });
      b.addEventListener('click', () => p.fixFit(fix));
      li.append(b);
    }
    return li;
  }));
  return [
    el('h3', { class: 'd-name', textContent: p.map.metadata.name }),
    ...(about.inspired ? [el('p', { class: 'd-homage', textContent: about.inspired })] : []),
    el('div', { class: 'd-about' }, el('div', {}, ...words), plan),
    p.facts,
    ...(links.length ? [el('div', { class: 'd-links' }, ...links)] : []),
    heading('Fit', p.fit.label),
    list,
    // (A big match: how it is drawn, which matters most to how it runs. Its tip stands under it: tooltips lie under a window.)
    ...(p.graphics ? [row(p.graphics.label, p.graphics.control), note(p.graphics.tip)] : []),
  ];
}
