import { SECTOR_CLASS_LABELS, SECTOR_STATUS_LABELS, convergenceTiles, type CampaignData, type CampaignProgress, type SectorStatus } from '@tiletrigger/shared';
import { el } from '../setupControls.ts';
import type { Place } from './atlasData.ts';
import { counted, heading, kicker, openWindow, title } from './parts.ts';

/**
 * Behind the Atlas (atlas.ts): LIST VIEW, every sector with what it is, how far it is won and what two of them led to, and the Recovery log, a window
 * to read. What is said comes from atlasData.ts: of a sealed mission its number and no more, of a convergence not found that there is something.
 */
const MARK: Record<SectorStatus, string> = { available: '○', 'in-progress': '»', repaired: '✓' };

export interface AtlasListOptions {
  data: CampaignData;
  progress: CampaignProgress;
  all: readonly Place[];
  /** The one the Atlas shows. */
  at: string;
  name(map: string): string;
  /** A character's name. */
  someone(look: string): string;
  open(p: Place): void;
}

export function atlasList(o: AtlasListOptions): HTMLElement {
  const placeOf = (id: string) => o.all.find((p) => p.id === id);
  const repaired = o.data.sectors.filter((s) => o.progress.sectors.includes(s.id)).length;
  // (A convergence found stands beside each sector that led to it; the first of them has its id.)
  const found = new Set<string>();
  const rows = o.data.sectors.map((s) => {
    const p = placeOf(s.id)!;
    const next = p.missions.find((m) => m.state === 'next');
    const names = (ids: readonly string[]) => ids.map((id) => o.someone(id)).join(', ');
    const said = [
      ...(p.allies.length ? [['Local allies', names(p.allies)]] : []),
      ...(p.boss ? [['Boss encounter', names(p.boss.who)], ...(p.boss.rewards.length ? [[p.status === 'repaired' ? 'Joined you' : 'Repaired, it unlocks', names(p.boss.rewards)]] : [])] : []),
    ];
    const status = el('span', { class: `story-status ${p.status}` }, el('b', { textContent: MARK[p.status], ariaHidden: 'true' }), SECTOR_STATUS_LABELS[p.status]);
    const card = el(
      'button',
      { type: 'button', class: `t-card${p.id === o.at ? ' on' : ''}`, id: `story-sector-${s.id}`, title: `Open ${s.name}` },
      el('small', { class: 't-kind' }, `${SECTOR_CLASS_LABELS[s.classification]} · ${s.period}`, ...(s.provisional ? [el('i', { textContent: 'provisional' })] : [])),
      el('b', { class: 'd-name', textContent: s.name }),
      el('span', { class: 't-desc', textContent: s.description }),
      el('span', { class: 't-meta' }, status, el('span', { textContent: `${p.won} / ${p.missions.length} won` }), el('span', { textContent: next ? `Next: ${next.state === 'next' ? o.name(next.map) : ''}` : 'All missions won' })),
      ...said.map(([label, who]) => el('span', { class: 't-who' }, el('b', { textContent: `${label}: ` }), who!)),
    );
    card.addEventListener('click', () => o.open(p));
    const tiles = convergenceTiles(o.data, o.progress, s.id).map((t) => {
      if ('unknown' in t) return el('div', { class: 't-tile story-tile unknown', title: 'The database can’t see that logged event yet' }, el('b', { textContent: '?', ariaHidden: 'true' }), el('span', { textContent: 'Unknown' }), el('small', { textContent: 'Not logged yet' }));
      const c = placeOf(t.known.id)!;
      const id = found.has(c.id) ? {} : { id: `story-conv-${c.id}` };
      found.add(c.id);
      const b = el('button', { type: 'button', class: 't-tile story-tile known', ...id, title: `Open ${c.name}` }, el('span', { textContent: c.name }), el('small', { textContent: 'Convergence found' }));
      b.addEventListener('click', () => o.open(c));
      return b;
    });
    return el('div', { class: 't-row' }, card, ...tiles);
  });
  return el(
    'div',
    { class: 't-in t-list d-inner' },
    kicker('Story'),
    title('All sectors'),
    el('p', { class: 'd-note' }, ...counted(`${o.data.sectors.length} logged, ${repaired} repaired. Pick any sector: its missions open one at a time.`)),
    el('div', { class: 't-rows' }, ...rows),
  );
}

/** What the save holds: the missions won, the sectors repaired, who they unlocked. To read only. */
export function recoveryLog(host: HTMLElement, data: CampaignData, p: CampaignProgress, name: (map: string) => string, someone: (look: string) => string): void {
  const places = [...data.sectors, ...data.convergences.filter((c) => p.convergences.includes(c.id))];
  const won = places.flatMap((x) => (x.maps as readonly (string | { map: string })[]).map((m) => (typeof m === 'string' ? m : m.map)).filter((m) => p.maps.includes(`${x.id}/${m}`)).map((m) => `${name(m)} (${x.name})`));
  const repaired = data.sectors.filter((s) => p.sectors.includes(s.id)).map((s) => s.name);
  const part = (label: string, all: readonly string[], none: string) => [heading(label, String(all.length)), all.length ? el('ul', { class: 't-log' }, ...all.map((x) => el('li', { textContent: x }))) : el('p', { class: 'd-note', textContent: none })];
  openWindow(
    { id: 'story-log-window', cls: 't-window', label: 'Recovery log', host },
    el('b', { class: 'd-name', textContent: 'Recovery log' }),
    el('div', { class: 'd-scroll' }, ...part('Missions won', won, 'None yet.'), ...part('Sectors repaired', repaired, 'None yet.'), ...part('Characters unlocked', p.characters.map(someone), 'None yet.')),
  );
}
