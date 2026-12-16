import { AUTO_BOTS, playTestBots, playTestWho } from './playTestBots.ts';
import { keepViewPref, readViewPrefs } from './viewPrefs.ts';
import {
  coreThemes,
  terrainGroundTheme,
  emptySelection
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { $ } from './editorDom.ts';
import { groundThemeLabel } from './editorParts.ts';
import { rememberedShowAll } from './showAllSetting.ts';

/** How many steps the undo history list shows. */
const HISTORY_SHOWN = 20;
/** Whether the level strip is folded (this browser only). */
const LEVELS_FOLD_KEY = 'tiletrigger.editor.levelsFolded';
import { importMapFile } from './storage.ts';

/** The top bar: file buttons, the title (it opens Map settings), workspace tabs, snap, the Structure theme's chip, the TEST bots and skill, the level strip's buttons (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5; the View menu, the tool bar and the status bar have modules of their own since UI Phase 1). */
export class TopBar {
  constructor(readonly app: EditorApp) {}

  /** The tool bar over the view: each tab's own tools and the ⋯ menu of every tool (toolBar.ts). */
  buildToolbar(): void {
    this.app.toolBar.build();
    this.syncToolbar();
  }

  /** Selection actions are only live with something selected. */
  syncToolbar(): void {
    this.app.toolBar.syncSelection();
    const save = document.getElementById('ed-sp-save') as HTMLButtonElement | null;
    if (save) save.disabled = !this.app.selCount();
  }

  /**
   * The top bar's mode tabs (editorModes.ts): each picks its own row of palette tabs and opens on its first pane; Logic
   * opens the rules panel. Test is a mode of its own (its pane plays the map), no longer a shortcut that plays at once.
   */
  setWorkspace(ws: string): void {
    if (ws === 'logic') {
      if (!this.app.logic.isOpen) this.app.logic.open();
      return;
    }
    if (this.app.logic.isOpen) this.app.logic.close();
    this.app.paletteWs = ws;
    // Back where this mode was left: its last pane, scrolled as it was (editorModes.ts PaneMemory).
    this.app.showPane(this.app.paneMemory.paneFor(ws));
    if (ws === 'environment' && this.app.selCount()) this.app.setSelection(emptySelection());
  }

  /** The mode the inspector last drew for (its part with nothing selected follows the mode: modeInspector.ts). */
  private shownWs = '';

  /** Light the top bar's workspace tab: Logic while its panel is open, else the palette's workspace. */
  syncWorkspaceTabs(): void {
    const on = this.app.logic?.isOpen ? 'logic' : this.app.paletteWs;
    for (const b of document.querySelectorAll<HTMLElement>('#ed-modes .tab')) {
      b.classList.toggle('on', b.dataset.ws === on);
      b.setAttribute('aria-pressed', String(b.dataset.ws === on));
    }
    this.app.toolBar.syncTab();
    if (this.shownWs !== this.app.modeKey) {
      const first = !this.shownWs;
      this.shownWs = this.app.modeKey;
      if (!first && this.app.history && this.app.selCount() === 0) this.app.inspector.renderInspector();
    }
  }

  bindUi(): void {
    $('ed-home').addEventListener('click', () => this.app.saving.quit());
    $('ed-undo').addEventListener('click', () => this.app.undo());
    $('ed-redo').addEventListener('click', () => this.app.redo());
    this.mountHistory();
    $<HTMLInputElement>('ed-import-file').addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      (e.target as HTMLInputElement).value = '';
      if (!file) return;
      const r = await importMapFile(file);
      if (!('map' in r)) return this.app.toast(`Import failed: ${r.issues[0]?.message ?? 'unknown error'}`, true);
      // (MR02) The map being edited goes only once its draft is stored. (MR03) An import has no saved base: if a map
      // with its id is saved, Save asks before replacing it.
      if (!(await this.app.saving.leaveCurrent())) return;
      this.app.saving.replaceDocument(r.map);
      const errors = r.issues.filter((i) => i.severity === 'error').length;
      this.app.toast(`Imported ${r.map.metadata.name}${errors ? ` (${errors} problem${errors === 1 ? '' : 's'} to fix before it plays: see the list)` : ''}`);
    });
    $('ed-test').addEventListener('click', () => this.app.test());
    this.mountPlayMenu();
    $('ed-test-here').addEventListener('click', () => this.app.playFromHere());
    // The level strip folds to the level being edited (MapMaker phase 0; remembered in this browser).
    const fold = $<HTMLButtonElement>('ed-levels-fold');
    const setFold = (folded: boolean) => {
      $('ed-levels').classList.toggle('folded', folded);
      fold.setAttribute('aria-expanded', String(!folded));
      fold.textContent = folded ? '▸' : '▾';
      try {
        if (folded) localStorage.setItem(LEVELS_FOLD_KEY, '1');
        else localStorage.removeItem(LEVELS_FOLD_KEY);
      } catch {
        // Not remembered (storage blocked).
      }
    };
    fold.addEventListener('click', () => setFold(!$('ed-levels').classList.contains('folded')));
    try {
      if (localStorage.getItem(LEVELS_FOLD_KEY)) setFold(true);
    } catch {
      // As built: open.
    }
    $('ed-level-plan').addEventListener('click', (e) => {
      this.app.plan.toggle();
      (e.currentTarget as HTMLElement).blur();
    });
    $('ed-level-up').addEventListener('click', () => this.app.setLevel(this.app.level + 1));
    $('ed-level-down').addEventListener('click', () => this.app.setLevel(this.app.level - 1));
    $('ed-showall').addEventListener('click', (e) => {
      this.app.setShowAll(!this.app.showAll);
      (e.currentTarget as HTMLElement).blur();
    });
    // As it was left last time (the level list's Show all levels, H).
    if (rememberedShowAll()) this.app.setShowAll(true, true);

    const bots = $<HTMLSelectElement>('ed-bots');
    // (Auto, the default: no bots while the map has one spawn point, three once it has two. playTestBots.ts.)
    bots.append(new Option('Auto', AUTO_BOTS, true, true));
    for (let i = 0; i <= 15; i++) bots.append(new Option(`${i} bot${i === 1 ? "" : "s"}`, String(i)));

    // Snap and View → Grid as they were left (UI Phase 5, viewPrefs.ts; never in the map).
    const snap = $<HTMLSelectElement>('ed-snap');
    snap.value = this.app.snapMode = readViewPrefs().snap;
    snap.addEventListener('change', () => {
      this.app.snapMode = snap.value as typeof this.app.snapMode;
      keepViewPref({ snap: this.app.snapMode });
    });
    this.app.viewMenu.applyKept();
    // The Structure theme's chip (painting Phase 3: the top bar's theme select went) and the Ground theme's (Phase 4):
    // each opens Map settings at its theme, so a theme is changed in one place, through the warning.
    $('ed-theme-chip').addEventListener('click', () => this.openSetting('ed-prop-theme'));
    $('ed-ground-chip').addEventListener('click', () => this.openGroundTheme());
  }

  /**
   * ▶ PLAY TEST's little menu (MapMaker 2a; the review's 7.1): the bots and their skill, off the top bar. Opens under
   * its ▾; Esc or a click elsewhere closes it; a change says what Play test will use.
   */
  private mountPlayMenu(): void {
    const btn = $<HTMLButtonElement>('ed-play-more');
    const menu = $('ed-play-menu');
    const line = () => {
      const bots = $<HTMLSelectElement>('ed-bots');
      const skill = $<HTMLSelectElement>('ed-skill');
      const spawns = this.app.doc.entities.filter((e) => e.kind === 'spawn').length;
      const who = playTestWho(bots.value, spawns);
      const level = (skill.selectedOptions[0]?.textContent ?? '').replace('Skill: ', '').toLowerCase();
      $('ed-play-line').textContent = `▶ Play test (F5): ${who}${playTestBots(bots.value, spawns) ? `, skill ${level}` : ''}`;
      btn.title = `Play test's bots: ${bots.selectedOptions[0]?.textContent ?? ''}, ${skill.selectedOptions[0]?.textContent ?? ''}`;
    };
    const outside = (e: PointerEvent) => {
      if (!menu.contains(e.target as Node) && !btn.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close();
      btn.focus();
    };
    const close = () => {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', onKey, true);
    };
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'ed-play-menu');
    btn.addEventListener('click', () => {
      if (!menu.hidden) return close();
      line();
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      menu.style.top = `${r.bottom + 4}px`;
      menu.style.left = `${Math.max(4, Math.min(innerWidth - menu.offsetWidth - 4, r.right - menu.offsetWidth))}px`;
      document.addEventListener('pointerdown', outside, true);
      document.addEventListener('keydown', onKey, true);
      $<HTMLSelectElement>('ed-bots').focus();
    });
    for (const id of ['ed-bots', 'ed-skill']) $(id).addEventListener('change', line);
  }

  /**
   * The undo history list (MapMaker phase 0): right-click Undo (or ⋯ → Undo history…, or Ctrl+K) for the last 20 steps
   * by name, newest first, dropped under the Undo button; a click undoes back to before that step (Redo brings them
   * back). It takes no room on the top bar, which is full at 1,440 px.
   */
  private mountHistory(): void {
    $('ed-undo').addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.openHistory();
    });
    $('ed-undo').title = 'Undo (Ctrl+Z) · right-click: the undo history';
  }

  openHistory(): void {
    document.getElementById('ed-history-menu')?.remove();
    const menu = document.createElement('div');
    menu.id = 'ed-history-menu';
    menu.className = 'ed-ctx';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Undo history');
    const close = () => {
      menu.remove();
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', onKey, true);
    };
    const outside = (ev: PointerEvent) => {
      if (!menu.contains(ev.target as Node)) close();
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.stopPropagation();
      close();
    };
    const labels = this.app.history.undoLabels(HISTORY_SHOWN);
    const head = document.createElement('div');
    head.className = 'ed-menu-head';
    head.textContent = labels.length ? 'Undo back to before…' : 'Nothing to undo';
    menu.append(head);
    labels.forEach((label, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = `ed-history-${i}`;
      b.setAttribute('role', 'menuitem');
      b.innerHTML = `<span></span><kbd>${i ? `${i + 1} steps` : '1 step'}</kbd>`;
      b.querySelector('span')!.textContent = label;
      b.title = `Undo ${i + 1} step${i ? 's' : ''}: back to before “${label}”`;
      b.addEventListener('click', () => {
        close();
        this.undoSteps(i + 1);
      });
      menu.append(b);
    });
    $('editor').append(menu);
    const r = $('ed-undo').getBoundingClientRect();
    menu.style.left = `${Math.max(4, r.left)}px`;
    menu.style.top = `${r.bottom + 4}px`;
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', onKey, true);
    (menu.querySelector('button') as HTMLButtonElement | null)?.focus();
  }

  /** Undo `n` steps at once (the history list). */
  undoSteps(n: number): void {
    let last: string | undefined;
    let done = 0;
    for (; done < n; done++) {
      const label = this.app.history.undo();
      if (!label) break;
      last = label;
    }
    this.app.toast(done ? `Undid ${done} step${done === 1 ? '' : 's'}: back to before “${last}” · Ctrl+Y redoes` : 'Nothing to undo');
  }

  /** Map settings, at its Ground theme row. */
  openGroundTheme(): void {
    this.openSetting('ed-prop-ground-theme');
  }

  private openSetting(id: string): void {
    this.app.mapSettings.open();
    const select = document.getElementById(id);
    // The Map card's section with it opens first (MapMaker 2a: its sections fold).
    const sec = select?.closest('details');
    if (sec && !sec.open) sec.open = true;
    select?.scrollIntoView({ block: 'center' });
    select?.focus();
  }

  updateTopBar(): void {
    const theme = coreThemes.get(this.app.doc.classicStructure.theme)?.displayName ?? this.app.doc.classicStructure.theme;
    const chip = $('ed-theme-chip-name');
    if (chip.textContent !== theme) chip.textContent = theme;
    $('ed-theme-chip').title = `Structure theme: ${theme}. The base look of every wall, floor and roof nothing paints: change it in the Map card (Look)`;
    // The Ground theme's chip: the base ground every unpainted cell shows (no terrain: none).
    const t = this.app.doc.terrain;
    const ground = t ? terrainGroundTheme(t) : null;
    const groundName = ground ? ground.displayName : 'No terrain';
    const gchip = $('ed-ground-chip-name');
    if (gchip.textContent !== groundName) gchip.textContent = groundName;
    $('ed-ground-chip').title = ground ? `Ground theme: ${groundThemeLabel(ground)}. The base ground every cell you haven't painted shows: change it in the Map card (Look)` : 'Ground theme: the map has no terrain (Environment → Terrain makes one)';
    // The palette and the paint lists follow the theme (painting Phase 3).
    this.app.palettes.syncTheme();
    // The title (it opens Map settings, where the name is edited).
    const name = this.app.doc.metadata.name;
    const title = $('ed-title-name');
    if (title.textContent !== name) title.textContent = name;
    $('ed-title').title = `${name} · the Map card: about, modes and players, rules, look, saves and publishing`;
    $('ed-dirty').classList.toggle('on', this.app.saving.isDirty());
    $<HTMLButtonElement>('ed-undo').disabled = !this.app.history.canUndo;
    $<HTMLButtonElement>('ed-redo').disabled = !this.app.history.canRedo;
    $('ed-undo').title = this.app.history.undoLabel ? `Undo ${this.app.history.undoLabel} (Ctrl+Z)` : 'Undo (Ctrl+Z)';
    $('ed-redo').title = this.app.history.redoLabel ? `Redo ${this.app.history.redoLabel} (Ctrl+Y)` : 'Redo (Ctrl+Y)';
  }

  updateCounts(): void {
    this.app.statusBar.updateCounts();
  }
}
