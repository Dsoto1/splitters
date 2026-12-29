import type { GameMode } from '@tiletrigger/shared';
import { modeIcon } from '../modeIcons.ts';

/**
 * A mode's sign as the menus' design draws it (docs/design/MENU_REDESIGN.md, "Change Mode"): line drawings of our own, 26 × 26, in the
 * text's colour, for lines 2.2 wide with square ends. A mode the design has none for keeps the sign it has everywhere else (modeIcons.ts).
 */
const SIGNS: Partial<Record<GameMode, string>> = {
  // A crosshair.
  'core.deathmatch': 'M22.3 12.6a9.3 9.3 0 1 1-18.6 0 9.3 9.3 0 0 1 18.6 0zM13 1.3v4.9M13 19v4.6M1.4 12.6h5.2M19.4 12.6H24M12.4 12.6h1.2',
  // Two swords crossed.
  'core.tdm': 'M3.2 3l4.9.7.7 4.5-5.1-.2zM22.8 3l-4.9.7-.7 4.5 5.1-.2zM3.2 3 23 23M22.8 3 3 23M3.9 13.8 13 21.9l9.1-8.1',
  // A flag in the wind.
  'core.ctf': 'M3.6 23.9V1.8c1.2-.6 2.6-.9 4-.9 3.8 0 6.6 2.6 10.7 2.6 1.9 0 3.6-.6 5.2-1.6V15c-1.6 1-3.3 1.6-5.2 1.6-4.1 0-6.9-2.7-10.7-2.7-1.4 0-2.8.3-4 1',
  // A crown.
  'core.koth': 'M4.5 18.7 1.7 7l4.8 2.7 6.1-6.3 6.1 6.3L23.5 7l-2.8 11.7zM6.2 23.5H19',
  // A tower.
  'core.forts': 'M3.3 23.7V10.3L1.2 8.4V2.1h4.2v3.6h4.9V2.1h4.4v3.6h4.8V2.1h4.9v6.3l-2.1 1.9v13.4zM9.2 23.7v-5.3a3.6 3.6 0 0 1 7.2 0v5.3',
  // A skull.
  'core.elim': 'M3.5 16.2v-5.3a9.4 9.4 0 0 1 18.8 0v5.3l-3.4 2.3v5.2H7.4v-5.2zM10.7 23.7v-3.6M15.4 23.7v-3.6M8.8 11l1.3 1.7M17.2 11l-1.3 1.7',
  // One person left, the others crossed out.
  'core.lastman': 'M16.8 5.6a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 0 1 7.6 0zM9.4 23.6v-6.8a3.6 3.6 0 0 1 7.2 0v6.8M.7 18l5.3 5.3M6 18 .7 23.3M20 18l5.3 5.3M25.3 18 20 23.3',
  // A bomb, its fuse lit.
  'core.bomb': 'M18.8 16.4a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM14.4 8l2.5-2.6L20.8 9l-2.6 2.7M17.9 1.4v.7M20 6.2l2.7-2.7M24.2 7.3h.6M6.7 16.2l1.8-2.8',
  // A shield with a cross.
  'core.hostage': 'M12.6 1.7l10.6 3v7.4c0 5.6-4.4 9.6-10.6 12.3C6.4 21.7 2 17.7 2 12.1V4.7zM12.6 7.8v7.6M8.5 11.6h8.2',
  // Two chevrons and a way through.
  'core.breakthrough': 'M2.8 9.9l9.7-8.2 9.7 8.2M2.8 17.9l9.7-8.2 9.7 8.2M12.5 9.7v14.6',
  // Two people.
  'core.coop': 'M11.9 8.4a4.75 4.75 0 1 1-9.5 0 4.75 4.75 0 0 1 9.5 0zM.3 22.4v-1.2c0-4.3 2.7-7.3 6.9-7.3s6.9 3 6.9 7.3v1.2M16.8 3.7a4.8 4.8 0 0 1 0 9.5M18 13.9c5 .5 8.1 3.1 8.1 7.6v.9',
  // A hand held up.
  'core.zombies': 'M7.4 24.3v-3.1L1.4 14c-.7-.9-.4-2 .5-2.7s2-.7 3 0l3.2 2.4M8.2 14.9 7.6 5.6c-.1-1.4.6-2.3 1.8-2.3 1.1 0 1.9.7 2 1.9M11.9 11.1V3.2c0-1.2.7-1.9 1.6-1.9 1 0 1.6.6 1.7 1.8l.2 8M16 6.9l.8-3c.3-1 1.1-1.5 2-1.3 1 .2 1.5 1 1.4 2l-1.1 7.5M20.1 9.4l1.6-1.7c.9-.9 2-1 2.9-.3s1 1.8.4 2.9l-5.8 10.9v3.1M8.6 16.6h6.3l2.1-2.4',
  // A die.
  'core.roulette': 'M1.3 6.4 16.9 2l7 17.8-16.2 4.8zM6.8 9.9h.1M15.5 7.2h.1M12.7 13.3h.1M17.9 16.8h.1M9.1 19.2h.1',
  // A disc in flight.
  'core.discs': 'M2.4 17A11.3 4.6-24 1 1 23 7.8 11.3 4.6-24 1 1 2.4 17zM2.4 17c.1 2.6 1.6 4.8 4.8 4.8 6 0 14.5-3.9 16.4-8.6.7-1.8.4-3.6-.6-5.4M11.7 12.3l1.2-.6M1.3 4.4l2.2-1.5M4.9 6.9l3.5-2.4',
};

/** The modes in the order every list of them has (Change Mode's: design/modeBrowser.ts MODES); one without a sign of its own comes last. */
const ORDER = Object.keys(SIGNS);
export const modeOrder = (mode: GameMode): number => (ORDER.includes(mode) ? ORDER.indexOf(mode) : ORDER.length);

export function modeSign(mode: GameMode): SVGSVGElement {
  const d = SIGNS[mode];
  if (!d) return modeIcon(mode);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 26 26');
  svg.setAttribute('class', 'd-sign');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}
