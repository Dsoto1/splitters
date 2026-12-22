import type { EditorApp } from './editorApp.ts';
import { BAR_TOOLS } from './toolBarTools.ts';
import { matchScore, searchFields, type SearchFields } from './paletteSearch.ts';

/**
 * Ctrl+K command search (MapMaker phase 0): one box over every tool and action of the tool bar's table
 * (toolBarTools.ts BAR_TOOLS), the fields of Map settings, and the palette's pieces (the `/` search's own entries and
 * fuzzy match, paletteSearch.ts). Enter runs the first; arrows move; Esc closes. Nothing new to keep in step: a tool
 * added to the bar's table, a field to Map settings or a piece to the palette is found here.
 */

/** Map settings' fields, as their rows are labelled (mapProperties.ts, skyWeatherSection.ts). */
export const MAP_SETTING_FIELDS: readonly string[] = [
  'Name', 'Structure theme', 'Ground theme', 'Min players', 'Max players', 'Also offered', 'Everything breaks', 'Map ID', 'Test map',
  'Bots', 'Bot characters', 'Sky', 'Scenery', 'Haze', 'Ground mist', 'Time of day', 'Day cycle', 'Weather', 'Ambience', 'Indoors',
  'Reloads', 'Bullets through walls', 'Fall damage', 'Colour',
];

export interface CommandHit {
  kind: 'tool' | 'setting' | 'piece';
  label: string;
  /** What it is, shown after the label. */
  detail: string;
  key?: string;
  score: number;
  run: () => void;
}

const MAX_HITS = 30;

/** Ctrl+K's own commands (besides the bar's tools). */
const COMMANDS: readonly { label: string; detail: string; tags: string; run: (app: EditorApp) => void }[] = [
  { label: 'New structure', detail: 'Structure Designer', tags: 'structure designer building design new my structures', run: (app) => app.designer.open(null) },
];
/** Tools come first, then Map settings, then pieces (there are thousands of pieces, a few dozen tools). */
const TOOL_BONUS = 100;

/** Every command matching `query`, best first: tools a little ahead of settings, settings of pieces. */
export function commandHits(app: EditorApp, query: string): CommandHit[] {
  const out: CommandHit[] = [];
  const fields = new Map<string, SearchFields>();
  const score = (name: string, tags = '', pack = '') => {
    const k = `${name}|${tags}|${pack}`;
    let f = fields.get(k);
    if (!f) fields.set(k, (f = searchFields(name, tags, pack)));
    return matchScore(query, f);
  };
  for (const t of BAR_TOOLS) {
    const s = score(t.label, `${t.title} ${t.group}`);
    if (s > 0) out.push({ kind: 'tool', label: t.label, detail: t.group, key: t.key, score: s + TOOL_BONUS, run: () => t.run(app) });
  }
  // Commands that aren't tools on the bar: + New structure (the Structure Designer, docs/STRUCTURE_DESIGNER.md section 1).
  for (const c of COMMANDS) {
    const s = score(c.label, c.tags);
    if (s > 0) out.push({ kind: 'tool', label: c.label, detail: c.detail, score: s + TOOL_BONUS, run: () => c.run(app) });
  }
  // (Not in the Structure Designer: the map is put away there.)
  for (const f of app.designer.on ? [] : MAP_SETTING_FIELDS) {
    const s = score(f, 'map settings');
    if (s > 0) out.push({ kind: 'setting', label: f, detail: 'Map card', score: s + TOOL_BONUS / 2, run: () => openSettingField(app, f) });
  }
  for (const key of app.palette.find(query).slice(0, MAX_HITS)) {
    const name = app.palette.nameOf(key);
    if (!name) continue;
    out.push({ kind: 'piece', label: name, detail: 'Piece', score: score(name) || 1, run: () => app.palette.pick(key) });
  }
  // Cross-pack search: with a Style Pack picked, its pieces come first; the other packs' matches follow, marked.
  const pack = app.palette.packName;
  if (pack) {
    for (const key of app.palette.find(query, true).slice(0, MAX_HITS)) {
      const name = app.palette.nameOf(key);
      if (!name) continue;
      out.push({ kind: 'piece', label: name, detail: `Piece · outside ${pack}`, score: (score(name) || 1) / 4, run: () => app.palette.pick(key) });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, MAX_HITS);
}

/** Map settings opened at a field: its row scrolled to and its control focused. */
function openSettingField(app: EditorApp, label: string): void {
  app.mapSettings.open();
  const body = document.getElementById('ed-ms-body');
  if (!body) return;
  const rows = [...body.querySelectorAll<HTMLElement>('.row, .ed-sw-line, label')];
  const row = rows.find((r) => (r.firstElementChild?.textContent ?? r.textContent ?? '').trim() === label) ?? rows.find((r) => (r.textContent ?? '').trim().startsWith(label));
  if (!row) return;
  // Its Map card section opens (MapMaker 2a: the sections fold).
  const sec = row.closest('details');
  if (sec && !sec.open) sec.open = true;
  row.scrollIntoView({ block: 'center' });
  row.classList.add('ed-flash-row');
  setTimeout(() => row.classList.remove('ed-flash-row'), 1200);
  row.querySelector<HTMLElement>('input, select, button, textarea')?.focus();
}

export function openCommandSearch(app: EditorApp): void {
  document.getElementById('ed-cmdk')?.remove();
  const dialog = document.createElement('dialog');
  dialog.id = 'ed-cmdk';
  dialog.className = 'ed-cmdk';
  dialog.setAttribute('aria-label', 'Command search');
  dialog.innerHTML = `<input id="ed-cmdk-input" type="search" placeholder="Search tools, the Map card and pieces…" autocomplete="off" spellcheck="false" aria-label="Search tools, the Map card and pieces" /><ul id="ed-cmdk-list" role="listbox"></ul><p class="ed-note">Enter runs the first · ↑ ↓ choose · Esc closes</p>`;
  document.getElementById('editor')!.append(dialog);
  const input = dialog.querySelector<HTMLInputElement>('#ed-cmdk-input')!;
  const list = dialog.querySelector<HTMLUListElement>('#ed-cmdk-list')!;
  let hits: CommandHit[] = [];
  let at = 0;
  const close = () => {
    dialog.close();
    dialog.remove();
  };
  const run = (h: CommandHit | undefined) => {
    if (!h) return;
    close();
    h.run();
  };
  const draw = () => {
    list.replaceChildren(
      ...hits.map((h, i) => {
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        li.className = `ed-cmdk-hit ${h.kind}${i === at ? ' on' : ''}`;
        li.setAttribute('aria-selected', String(i === at));
        const name = document.createElement('span');
        name.textContent = h.label;
        const detail = document.createElement('small');
        detail.textContent = h.detail;
        li.append(name, detail);
        if (h.key) {
          const k = document.createElement('kbd');
          k.textContent = h.key;
          li.append(k);
        }
        li.addEventListener('click', () => run(h));
        return li;
      }),
    );
    if (!hits.length && input.value.trim()) {
      const li = document.createElement('li');
      li.className = 'none';
      li.textContent = `Nothing matches “${input.value.trim()}”`;
      list.append(li);
    }
  };
  input.addEventListener('input', () => {
    hits = input.value.trim() ? commandHits(app, input.value) : [];
    at = 0;
    draw();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (hits.length) at = (at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
      draw();
      list.children[at]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(hits[at]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
    e.stopPropagation();
  });
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  dialog.showModal();
  input.focus();
}
