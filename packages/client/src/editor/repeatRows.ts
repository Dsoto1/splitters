/**
 * Repeat (docs/MAPMAKER_BLOCKS.md 1.2, landing 5; the commands: shared editor/repeat.ts). What stands once is made again,
 * once, as ordinary openings and copies, one undo step. On a wall's card its opening: a button for every way that has a
 * free place, with how many it fills. Beside Duplicate what is selected, so many times one way.
 */
import {
  EDGE_STYLE_LABELS,
  MOST_REPEATS,
  OPENING_REPEATS,
  OPENING_REPEAT_LABELS,
  coreCatalog,
  onlyThisCopy,
  openingRepeats,
  repeatOpeningCommand,
  repeatThingsCommand,
  type EdgeStyle,
  type MapDocument,
  type MapEdge,
  type OpeningRepeat,
  type Side,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button, plural, row } from './editorDom.ts';

const TITLES: Record<OpeningRepeat, string> = {
  every: 'The same into every bay of this wall that is plain wall',
  second: 'The same into every second bay of this wall, counted from this one',
  opposite: 'This one, and those like it along this wall, straight across on the other side',
  above: 'This one, and those like it along this wall, on every storey above that has a wall there',
};

/** A wall card's Repeat, on the building the wall is of (`copy`: its placement): null where the opening has nowhere to go (plain wall, or every place filled). */
export function openingRepeatRow(app: EditorApp, edge: MapEdge, level: number, style: string, copy: string): HTMLElement | null {
  const ways = openingRepeats(app.doc, edge, level, app.placeLib);
  const name = EDGE_STYLE_LABELS[style as EdgeStyle] ?? style;
  const box = document.createElement('div');
  box.className = 'ed-repeat-ways';
  box.id = 'ed-wall-repeat';
  for (const how of OPENING_REPEATS) {
    const n = ways[how];
    if (!n) continue;
    const b = button(`${OPENING_REPEAT_LABELS[how]} (${n.made})`, () => {
      const make = (d: MapDocument) => repeatOpeningCommand(d, edge, level, how, app.placeLib);
      const said = `${name} in ${plural(n.made, 'more place')}${n.kept ? ` · ${n.kept === 1 ? 'one place keeps what it has' : `${n.kept} places keep what they have`}` : ''}`;
      app.copyScope.change(copy, { label: `Repeat ${name}: ${OPENING_REPEAT_LABELS[how].toLowerCase()}`, all: make, one: (d) => onlyThisCopy(d, copy, make, app.placeLib, { edges: [edge], level }), wall: { edges: [edge], level }, done: () => app.toast(said) }, { el: b });
    });
    b.id = `ed-wall-repeat-${how}`;
    b.title = `${TITLES[how]}: ${plural(n.made, 'place')}${n.kept ? ` (${n.kept} more ${n.kept === 1 ? 'has' : 'have'} something there, which stays)` : ''}`;
    box.append(b);
  }
  if (!box.children.length) return null;
  const r = row('Repeat', box);
  r.classList.add('stack');
  return r;
}

/** How many copies the row makes: the number last used in this visit. */
let times = 3;

/** The selection's Repeat: a number and four directions. The first ones and their copies are selected after, so the row can go again another way. */
export function thingsRepeatRow(app: EditorApp): HTMLElement {
  const box = document.createElement('div');
  box.className = 'row stack';
  const n = document.createElement('input');
  n.type = 'number';
  n.id = 'ed-repeat-times';
  n.min = '1';
  n.max = String(MOST_REPEATS);
  n.value = String(times);
  n.title = `How many copies (1 to ${MOST_REPEATS})`;
  const read = (): number => {
    const v = Math.round(Number(n.value));
    times = Math.min(MOST_REPEATS, Math.max(1, Number.isFinite(v) ? v : 1));
    n.value = String(times);
    return times;
  };
  n.addEventListener('change', read);
  const ways = document.createElement('div');
  ways.className = 'ed-repeat-ways four';
  const NAMES: Record<Side, string> = { N: 'north', E: 'east', S: 'south', W: 'west' };
  for (const side of ['N', 'E', 'S', 'W'] as const) {
    const b = button(`${NAMES[side][0]!.toUpperCase()}${NAMES[side].slice(1)}`, () => {
      const r = repeatThingsCommand(app.doc, app.selection, side, read(), app.placeLib, coreCatalog);
      if ('error' in r) return void app.run('Repeat', r);
      if (!app.run(`Repeat ${plural(r.made, 'time')} to the ${NAMES[side]}`, r.command)) return;
      app.setSelection(r.selection);
      app.toast(`${plural(r.made, 'copy', 'copies')} to the ${NAMES[side]}${r.stopped ? ` · no room for more: ${r.stopped}` : ''}`);
    });
    b.id = `ed-repeat-${side}`;
    b.title = `Copies to the ${NAMES[side]}, side by side: each touches the one before it. Linked copies stay linked`;
    ways.append(b);
  }
  const line = document.createElement('span');
  line.append('Repeat ', n, ' times to the');
  box.append(line, ways);
  return box;
}
