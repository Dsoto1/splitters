import type { GameMode } from '@tiletrigger/shared';
import { modeIcon } from '../modeIcons.ts';

/**
 * A mode's sign as the menus' design draws it (docs/design/MENU_REDESIGN.md): line drawings of our own, 26 × 26, in the text's
 * colour. A mode the design has none for keeps the sign it has everywhere else (modeIcons.ts).
 */
const SIGNS: Partial<Record<GameMode, string>> = {
  // A crosshair.
  'core.deathmatch': 'M21 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM13 1v8M13 17v8M1 13h8M17 13h8',
  // Two swords crossed.
  'core.tdm': 'M1.5 1.5l7.3 1.7L10 10 3.2 8.8zM24.5 1.5l-7.3 1.7L16 10l6.8-1.2zM1.5 1.5l22.8 22.8M24.5 1.5 1.7 24.3M3 14.2l9.4 9.4M23 14.2l-9.4 9.4M5.2 3.5l2.6.7.4 2.4M3.5 5.2l.7 2.6 2.4.4M20.8 3.5l-2.6.7-.4 2.4M22.5 5.2l-.7 2.6-2.4.4',
  // A flag in the wind.
  'core.ctf': 'M5 24V3c5-3 9 3 16 0v12c-7 3-11-3-16 0',
  // A crown.
  'core.koth': 'M3 21h20M4 18 2 7l6 4 5-7 5 7 6-4-2 11z',
  // A tower.
  'core.forts': 'M4 23V11L2 9V3h4v3h4V3h6v3h4V3h4v6l-2 2v12zM10 23v-6a3 3 0 0 1 6 0v6',
  // A skull.
  'core.elim': 'M7 19c-5-4-5-17 6-17s11 13 6 17v5H7zM10 24v-3M13 24v-3M16 24v-3M11 12.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM18 12.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
  // A bomb, its fuse lit.
  'core.bomb': 'M19 16a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM16 10l3-3M19 7l1-4M21 9l4-1M20 7l4-4',
  // A shield with a cross.
  'core.hostage': 'M13 2l9 3v8c0 6-4 9-9 11-5-2-9-5-9-11V5zM13 8v9M8.5 12.5h9',
  // Two chevrons and a way through.
  'core.breakthrough': 'M4 13l9-9 9 9M4 21l9-9 9 9M13 5v19',
  // Two people.
  'core.coop': 'M13.5 8a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0zM1 23c0-6 3-8 8-8s8 2 8 8M17 4a4.5 4.5 0 0 1 0 8.5M20 15c3 1 5 3 5 8',
  // A hand.
  'core.zombies': 'M6 15V7M10 13V3M14 13V3M18 14V6M6 15c-3-3-5-1-3 1 4 5 5 8 10 8s8-3 8-9V9',
  // A die.
  'core.roulette': 'M3 5l16-3 4 17-16 4zM9 9h.1M16 8h.1M13 13h.1M10 18h.1M18 16h.1',
  // A disc in flight.
  'core.discs': 'M6.54 16.08A9 5-20 1 1 23.46 9.92 9 5-20 1 1 6.54 16.08zM2 9l8-4M2 14l4-2M7 19c5 4 14 1 17-4',
};

export function modeSign(mode: GameMode): SVGSVGElement {
  const d = SIGNS[mode];
  if (!d) return modeIcon(mode);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 26 26');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}
