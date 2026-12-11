/**
 * Scroll arrows for a strip that scrolls sideways with its scrollbar hidden (the player's menus, front-end polish (1)
 * and (4), 2026-12-10): Character Select's and the Armory's category strip, Options' tabs on a phone. A ‹ or › shows at
 * an end only while there is more past it, with a soft fade there; each moves the strip most of its width.
 * `strip` is wrapped in place: the wrapper takes its spot in the parent.
 */
export function withStripArrows(strip: HTMLElement): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'strip-arrows';
  const arrow = (dir: -1 | 1) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `strip-arrow ${dir < 0 ? 'prev' : 'next'}`;
    b.tabIndex = -1;
    b.textContent = dir < 0 ? '‹' : '›';
    b.setAttribute('aria-label', dir < 0 ? 'Scroll back' : 'Scroll on');
    b.addEventListener('click', () => strip.scrollBy({ left: dir * Math.max(80, strip.clientWidth * 0.7), behavior: 'smooth' }));
    return b;
  };
  const prev = arrow(-1);
  const next = arrow(1);
  const sync = () => {
    const more = strip.scrollWidth - strip.clientWidth > 2;
    const before = more && strip.scrollLeft > 2;
    const after = more && strip.scrollLeft < strip.scrollWidth - strip.clientWidth - 2;
    prev.hidden = !before;
    next.hidden = !after;
    wrap.classList.toggle('more-before', before);
    wrap.classList.toggle('more-after', after);
  };
  strip.parentNode?.replaceChild(wrap, strip);
  wrap.append(prev, strip, next);
  strip.addEventListener('scroll', sync, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(sync).observe(strip);
  requestAnimationFrame(sync);
  return wrap;
}
