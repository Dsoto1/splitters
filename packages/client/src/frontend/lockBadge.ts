/**
 * A locked thing's badge on its picker card (net/unlocks.ts; owner, 2026-11-29: nothing hidden outright): a padlock and
 * how to earn it ("Reach level 5", "Win 5 matches (2/5)", "Find the prize bubble on …").
 */
const PADLOCK = '<svg class="padlock" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3" y="7" width="10" height="7" rx="1.2" fill="currentColor"/></svg>';

export function lockBadge(hint: string): HTMLElement {
  const b = document.createElement('span');
  b.className = 'lock-badge';
  b.innerHTML = PADLOCK;
  const t = document.createElement('span');
  t.className = 'lock-hint';
  t.textContent = hint;
  b.append(t);
  return b;
}
