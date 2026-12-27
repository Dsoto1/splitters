import type { Place } from './atlasData.ts';

/**
 * A sector's emblem: a small sign of our own for each class of them, in one ring of rays (docs/design/MENU_REDESIGN.md, "Story"). Drawn round its
 * middle, 81 across.
 */
const FULL = 'fill="currentColor" stroke="none"';
const INNER: Record<Place['kind'], string> = {
  // A step pyramid.
  historical: `<path ${FULL} d="M-5.2-16h10.4v6H-5.2zM-9.2-7.4H9.2v6H-9.2zM-15 .6h30v6h-30zM-20.4 8.9h40.8v6h-40.8z"/>`,
  // Towers.
  modern: `<path ${FULL} d="M-15.6-4h8.4v19h-8.4zM-4.4-17h8.8v32h-8.8zM7.2-9.4h8.4V15H7.2z"/>`,
  // Something with an orbit.
  future: `<circle ${FULL} r="6.2"/><ellipse rx="18" ry="6.6" transform="rotate(-32)" stroke-width="2.6"/>`,
  // Not known yet.
  unclassified: '<path stroke-width="3.6" d="M-6.6-6.4a6.8 6.8 0 1 1 9.9 6C.8 1 0 2.3 0 5.2M0 12.4v.2"/>',
  // Two that meet.
  convergence: '<circle cx="-6.4" r="10" stroke-width="2.8"/><circle cx="6.4" r="10" stroke-width="2.8"/>',
};
/** Eight long rays, eight short ones between them. */
const RAYS = Array.from({ length: 16 }, (_, i) => `<path ${FULL} transform="rotate(${i * 22.5})" d="${i % 2 ? 'M-2.4-28.4 0-34.6 2.4-28.4z' : 'M-2.9-28.6 0-40.4 2.9-28.6z'}"/>`).join('');

export function emblem(kind: Place['kind']): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 't-emblem');
  svg.setAttribute('viewBox', '-40.5 -40.5 81 81');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<circle r="35.4" stroke-width="0.9" opacity="0.65"/>${RAYS}<circle r="25" stroke-width="2.2" fill="#07131f"/>${INNER[kind]}`;
  return svg;
}
