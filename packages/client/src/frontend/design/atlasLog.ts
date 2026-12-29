import type { CampaignData, CampaignProgress } from '@tiletrigger/shared';
import { el } from '../setupControls.ts';
import { heading, openWindow } from './parts.ts';

/** Story's Recovery log (atlas.ts), a window to read: what the save holds, the missions won, the sectors repaired, who they unlocked. */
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
