import { MODE_LABELS, convergenceTiles, type CampaignData, type CampaignProgress, type GameMode } from '@tiletrigger/shared';
import { el } from '../setupControls.ts';
import type { MissionMap, Someone } from './atlas.ts';
import { sealedBy, type Mission, type Place } from './atlasData.ts';
import { emblem } from './atlasSigns.ts';
import { portrait, sign } from './parts.ts';

/**
 * Story's sectors as rows (atlas.ts): a sector a row, its missions as cards, at its end the convergence nobody has found yet; one found has a row of its
 * own between its two sectors. What is said comes from atlasData.ts: of a sealed mission its number and no more.
 */
export type Lane = { place: Place; /** Convergences of this sector still to find, or that it has none: one looks like the other. */ unknown: number; /** A convergence's two sectors. */ of: readonly string[] };

/** The rows in their order: the sectors' own, each convergence found directly over the later one of its two. */
export function lanes(data: CampaignData, progress: CampaignProgress, all: readonly Place[]): Lane[] {
  const placeOf = (id: string) => all.find((p) => p.id === id)!;
  const found = data.convergences.filter((c) => progress.convergences.includes(c.id));
  const lastOf = (ids: readonly string[]) => data.sectors.filter((s) => ids.includes(s.id)).at(-1)?.id;
  return data.sectors.flatMap((s) => [
    ...found.filter((c) => lastOf(c.sectors) === s.id).map((c): Lane => ({ place: placeOf(c.id), unknown: 0, of: c.sectors })),
    { place: placeOf(s.id), unknown: convergenceTiles(data, progress, s.id).filter((t) => 'unknown' in t).length, of: [] },
  ]);
}

/** Where the characters a win unlocks stand: each on its mission's own card (A), or all together at the row's end (B). */
export type UnlocksAt = 'cards' | 'end';
/** The page's: this line is the whole choice between the two. */
export const UNLOCKS_AT: UnlocksAt = 'cards';

export interface RowsOptions {
  data: CampaignData;
  progress: CampaignProgress;
  all: readonly Place[];
  at: { place: Place; mission: Mission };
  unlocks: UnlocksAt;
  map(key: string): MissionMap | null;
  mode(m: Exclude<Mission, { state: 'locked' }>): GameMode;
  someone(look: string): Someone;
  /** `again`: the chosen one, pressed once more by a key or the controller. */
  choose(p: Place, m: Exclude<Mission, { state: 'locked' }>, again: boolean): void;
}

const two = (n: number): string => String(n).padStart(2, '0');
export const cardId = (p: { id: string }, n: number): string => `story-mission-${p.id}-${n}`;

export function sectorRows(o: RowsOptions): HTMLElement {
  const rows = lanes(o.data, o.progress, o.all);
  const nameOf = (id: string) => o.all.find((p) => p.id === id)!.name;
  const joined = new Set(rows.flatMap((r) => r.of));
  const faces = (ids: readonly string[]) => ids.map((id) => o.someone(id)).map((w) => Object.assign(portrait(w.picture), { title: w.name }));

  /** (Of three and more one stands for all: the card's number and state are beside it.) */
  const shown = (ids: readonly string[]) => (ids.length > 2 ? ids.slice(0, 1) : ids);
  /** What the page says of a sector at the pointer: what it is, who fights at one's side; who waits at its end once that mission is open. */
  const about = (p: Place) => {
    const names = (ids: readonly string[]) => ids.map((id) => o.someone(id).name).join(', ');
    return [p.description, ...(p.allies.length ? [`Local allies: ${names(p.allies)}`] : []), ...(p.boss ? [`Boss encounter: ${names(p.boss.who)}`] : [])].join('\n');
  };

  const card = (p: Place, m: Mission) => {
    const on = p === o.at.place && m === o.at.mission;
    if (m.state === 'locked') {
      const b = el('button', { type: 'button', class: 't-mission locked', id: cardId(p, m.n), ariaLabel: `Mission ${m.n}, sealed. ${sealedBy(m.n)}` }, el('span', { class: 't-state' }, el('span', { textContent: two(m.n) }), el('span', { textContent: 'Sealed' })), sign('lock'), el('em', { textContent: sealedBy(m.n) }));
      b.setAttribute('aria-disabled', 'true');
      return b;
    }
    const map = o.map(m.map);
    const word = m.state === 'done' ? 'Won' : 'Current';
    const name = map?.name ?? m.map;
    const b = el(
      'button',
      { type: 'button', class: `t-mission ${m.state}${on ? ' on' : ''}`, id: cardId(p, m.n), ariaLabel: `${p.name}, mission ${m.n}, ${word.toLowerCase()}: ${name}` },
      ...(map?.picture ? [el('img', { class: 't-shot', alt: '', decoding: 'async', src: map.picture })] : []),
      el('span', { class: 't-state' }, el('span', { textContent: two(m.n) }), el('span', { textContent: word }), ...(m.state === 'done' ? [sign('check')] : [])),
      ...(o.unlocks === 'cards' && m.unlocks.length ? [el('span', { class: `t-faces${m.state === 'done' ? '' : ' to-come'}` }, ...faces(shown(m.unlocks)), ...(m.unlocks.length > 2 ? [el('i', { textContent: `+${m.unlocks.length - 1}` })] : []))] : []),
      el('span', { class: 't-plays' }, el('small', { textContent: MODE_LABELS[o.mode(m)] }), el('b', { textContent: name })),
    );
    b.setAttribute('aria-pressed', String(on));
    b.addEventListener('click', (e) => o.choose(p, m, on && e.detail === 0));
    return b;
  };

  const end = ({ place: p, unknown, of }: Lane) => {
    const unknowns = Array.from({ length: unknown }, () => el('div', { class: 't-unknown', title: 'The database can’t see that logged event yet' }, el('b', { textContent: '?', ariaHidden: 'true' }), el('span', { textContent: 'Unknown' }), el('small', { textContent: 'Not logged yet' })));
    const led = joined.has(p.id) ? [el('div', { class: 't-led' }, sign('check'), el('span', { textContent: 'Convergence found' }))] : [];
    const both = of.length ? [el('div', { class: 't-led of' }, el('span', { textContent: of.map(nameOf).join(' × ') }))] : [];
    if (o.unlocks === 'cards') return [...unknowns, ...led, ...both];
    // (Every mission unlocks somebody: a place for each still to win, and who they are only once their mission is open and won.)
    const won = p.missions.flatMap((m) => (m.state === 'done' ? m.unlocks : []));
    const open = p.missions.filter((m) => m.state !== 'done').length;
    return [...unknowns, ...led, ...both, el('div', { class: 't-earned' }, el('small', { textContent: won.length ? `Unlocked ${won.length}` : 'Unlocks' }), el('span', { class: 't-faces' }, ...faces(won), ...Array.from({ length: open }, () => el('i', { textContent: '?' }))))];
  };

  return el(
    'div',
    { class: `t-lanes by-${o.unlocks}` },
    ...rows.map((r, i) => {
      const p = r.place;
      // (A line at the left joins a convergence to those of its two that stand next to it.)
      const ties = r.of.length ? [i > 0 && r.of.includes(rows[i - 1]!.place.id) ? ' up' : '', r.of.includes(rows[i + 1]?.place.id ?? '') ? ' down' : ''].join('') : '';
      const lane = el(
        'section',
        { class: `t-lane${r.of.length ? ' conv' : ''}${ties}${p === o.at.place ? ' on' : ''}`, id: r.of.length ? `story-conv-${p.id}` : `story-sector-${p.id}`, ariaLabel: `${p.name}, ${p.won} of ${p.missions.length} won` },
        el('div', { class: 't-lane-head', title: about(p) }, emblem(p.kind), el('small', { textContent: p.era }), el('b', { textContent: p.name }), el('span', { class: 'story-status' }, `${p.won} / ${p.missions.length} `, el('i', { textContent: r.of.length ? 'won' : 'repaired' }))),
        el('div', { class: `t-cards${p.missions.length === 1 ? ' one' : ''}` }, ...p.missions.map((m) => card(p, m))),
        el('div', { class: 't-end' }, ...end(r)),
      );
      lane.dataset.place = p.id;
      return lane;
    }),
  );
}
