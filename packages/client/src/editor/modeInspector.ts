import type { EditorApp } from './editorApp.ts';
import { h2, small } from './editorDom.ts';
import { pathLabel } from './pathTool.ts';

/**
 * Each mode's own part of the side panel (MapMaker overhaul Phase 2 item 1; the modes: editorModes.ts). With nothing
 * selected the inspector opens on the mode's own section (what the mode works on in this map, and its actions), then
 * Map properties as before; the Test mode's palette pane is here too. Picking something shows its inspector, as in
 * every mode.
 */

/** The Test mode's palette pane: play, play from here, the bot test and the plan view, with what each does. */
/** The inspector with nothing selected (MapMaker UI spec Phase 1): "Nothing selected · Map settings…", the link opening Map settings. */
export function emptyLine(openSettings: () => void): HTMLElement {
  const p = document.createElement('p');
  p.className = 'ed-insp-empty';
  p.id = 'ed-insp-empty';
  p.append(document.createTextNode('Nothing selected · '));
  const link = document.createElement('button');
  link.type = 'button';
  link.className = 'ed-link';
  link.id = 'ed-insp-map-settings';
  link.textContent = 'Map card…';
  link.title = "The Map card: the map's name and picture, modes and players, rules, look, saves and publishing";
  link.addEventListener('click', openSettings);
  p.append(link);
  return p;
}

/** The mode's own section for the inspector with nothing selected, or null (Build, Props, Logic, Environment: the empty line alone). */
export function modeSection(app: EditorApp): HTMLElement | null {
  const ws = app.paletteWs;
  const doc = app.doc;
  const box = document.createElement('div');
  box.className = 'ed-mode-section';
  box.id = 'ed-mode-section';
  box.dataset.ws = ws;
  if (ws === 'paths') {
    box.append(h2('Paths in this map'));
    const paths = doc.paths ?? [];
    if (!paths.length) box.append(small('None yet. Pick Paths, Route or Track in the palette, then click points on the map.'));
    const list = document.createElement('ul');
    list.className = 'ed-mode-list';
    paths.forEach((p, i) => {
      const li = document.createElement('li');
      li.textContent = pathLabel(p, i);
      list.append(li);
    });
    box.append(list, small('Click a path on the map with the Paths tool to edit it: its points, uses, width and look are in the palette pane.'));
    return box;
  }
  if (ws === 'entities') {
    box.append(h2('Gameplay in this map'));
    const count = (kinds: readonly string[]) => doc.entities.filter((e) => kinds.includes(e.kind)).length;
    const parts = [
      [count(['spawn']), 'spawn points'],
      [count(['flag', 'hill', 'bombsite', 'hostage', 'rescue', 'sector', 'objective']), 'objectives'],
      [count(['pickup']), 'pickups'],
      [count(['encounter']), 'NPC squads'],
      [count(['mount']), 'vehicles'],
    ] as const;
    box.append(small(parts.map(([n, what]) => `${n} ${what}`).join(' · ')));
    return box;
  }
  return null;
}
