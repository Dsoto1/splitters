import type { EditCommand } from '@tiletrigger/shared';

/**
 * The issues list's one-click fix (MapMaker phase 0): a small button on the issue's row, beside click-to-locate (the
 * row itself). The fix is worked out on the click, from the map as it is then (shared editor/issueFixes.ts).
 */
export function issueFixButton(label: string, fix: () => { command: EditCommand; note: string } | { error: string }, run: (label: string, cmd: EditCommand, note: string) => unknown, refused: (why: string) => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ed-issue-fix';
  b.textContent = label;
  b.title = `${label} (one undo step)`;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    const r = fix();
    if ('error' in r) return refused(r.error);
    run(label, r.command, r.note);
  });
  return b;
}
