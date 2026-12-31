import {
  DOORWAY_SIZES,
  DOOR_FINISHES,
  DOOR_HANDLES,
  DOOR_HINGES,
  DOOR_METALS,
  DOOR_MOTIONS,
  DOOR_STYLES,
  DOOR_STYLE_LABELS,
  DOOR_THRESHOLDS,
  MADE_DOORS,
  doorMake,
  doorPartsOf,
  doorwayOf,
  type DoorParts,
  type DoorStyle,
  type DoorwayStyle,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { row, small } from './editorDom.ts';

/**
 * A door on its card (MODULAR-DOORS, docs/design/2026-12-28-modular-doors.md, section 5), the same on a building's wall, a
 * tile's side and a door of its own: the doors made of parts as pictures, every kind in one list, and the parts of the one
 * that hangs there.
 */

const WORDS: Readonly<Record<string, string>> = {
  none: 'None', plain: 'Plain', straps: 'Iron straps', scrolls: 'Scrolls', knob: 'Knob', ring: 'Ring', pull: 'Pull', lever: 'Lever', push_bar: 'Push bar',
  iron: 'Iron', brass: 'Brass', steel: 'Steel', wood: 'Wood', stone: 'Stone', metal: 'Metal', swing: 'Swings', slide: 'Slides into the wall', rise: 'Goes up',
};
const word = (v: string): string => WORDS[v] ?? v[0]!.toUpperCase() + v.slice(1);

/** Every kind of door in a list, those made of parts first. */
export function doorKinds(sel: HTMLSelectElement, offered: (s: DoorStyle) => boolean = () => true): void {
  const made = MADE_DOORS as readonly DoorStyle[];
  for (const [label, styles] of [['Made of parts', made], ['Classic', DOOR_STYLES.filter((s) => !made.includes(s))]] as const) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const s of styles) if (offered(s)) group.append(new Option(DOOR_STYLE_LABELS[s], s));
    sel.append(group);
  }
  // (Every other door is opened by hand unless its card says otherwise: owner, 2026-12-30.)
  if (!offered('sliding')) return;
  const group = document.createElement('optgroup');
  group.label = 'Opens by itself';
  group.append(new Option('Sensor door (sliding steel)', SENSOR_DOOR));
  sel.append(group);
}

/** In the list of kinds: the sliding steel door that opens as one comes close. No kind of its own on the map: `sliding`, opened by walking up. */
export const SENSOR_DOOR = 'sensor';
/** What the list of kinds shows for a door. */
export const kindShown = (style: DoorStyle | undefined, near: boolean): DoorStyle | typeof SENSOR_DOOR | undefined => (style === 'sliding' && near ? SENSOR_DOOR : style);
/** A kind chosen in the list: the door's kind, and what opens it from then on where the choice settles that (a sensor door: itself; one that takes a sensor door's place: a hand). */
export function kindChosen(value: string, was: string, near: boolean): { kind: DoorStyle | undefined; opener: { kind: 'near' } | { kind: 'press' } | undefined } {
  if (value === SENSOR_DOOR) return { kind: 'sliding', opener: { kind: 'near' } };
  return { kind: (value || undefined) as DoorStyle | undefined, opener: was === SENSOR_DOOR && near ? { kind: 'press' } : undefined };
}

/** The doors made of parts as pictures, those that fit the doorway there is first; a click hangs one. */
export function doorPictures(app: EditorApp, now: DoorStyle | undefined, doorway: DoorwayStyle | null, pick: (s: DoorStyle) => void): HTMLElement {
  const box = document.createElement('div');
  box.className = 'ed-door-makes';
  const fits = (s: DoorStyle) => doorwayOf(s) === doorway || doorMake(s)?.pointed?.doorway === doorway;
  for (const s of [...MADE_DOORS].sort((a, b) => Number(fits(b)) - Number(fits(a)))) {
    const make = doorMake(s)!;
    const { width, height } = DOORWAY_SIZES[make.doorway];
    const b = document.createElement('button');
    b.dataset.door = s;
    b.setAttribute('aria-pressed', String(s === now));
    b.title = `${DOOR_STYLE_LABELS[s]}, ${width} × ${height} m${doorway && !fits(s) ? ': the wall is cut to fit' : ''}`;
    const img = document.createElement('img');
    img.alt = '';
    const [model] = make.finishes[make.parts.finish]!;
    void app.thumbFor(`prop:${model}`)?.then((url) => (img.src = url)).catch(() => undefined);
    const label = document.createElement('span');
    label.textContent = DOOR_STYLE_LABELS[s].replace(/ door$/, '').replace('Oak entrance', 'Entrance');
    b.append(img, label);
    b.addEventListener('click', () => s !== now && pick(s));
    box.append(b);
  }
  return box;
}

/** The parts a door keeps when another kind takes its place: its number (the rest belongs to the kind). */
export function partsKept(parts: DoorParts | undefined, kind: DoorStyle | undefined): DoorParts | undefined {
  return parts?.number && doorMake(kind) ? { number: parts.number } : undefined;
}

/** Which way a door faces, by its turn: a compass word, or null for one off the grid. */
function facing(yaw: number): { front: string; back: string } | null {
  const [x, z] = [Math.sin(yaw), Math.cos(yaw)];
  if (Math.abs(x) > 0.02 && Math.abs(z) > 0.02) return null;
  return z > 0.5 ? { front: 'north', back: 'south' } : z < -0.5 ? { front: 'south', back: 'north' } : x > 0 ? { front: 'east', back: 'west' } : { front: 'west', back: 'east' };
}

let opened = false;

/** The parts of a door made of parts, closed at first; `set` gets what differs from what its kind comes with (null: an older kind has none). */
export function doorPartsRows(door: { style?: DoorStyle; parts?: DoorParts }, yaw: number, set: (parts: DoorParts | undefined, el: HTMLSelectElement | HTMLInputElement, was: string) => void): HTMLElement | null {
  const make = doorMake(door.style);
  const now = doorPartsOf(door);
  if (!make || !now) return null;
  const box = document.createElement('details');
  box.className = 'ed-door-parts';
  box.id = 'ed-door-parts';
  box.open = opened;
  box.addEventListener('toggle', () => (opened = box.open));
  const summary = document.createElement('summary');
  summary.textContent = 'Parts';
  // (At once as well: 'toggle' comes a moment later, and a part changed before it would draw the card again with this closed.)
  summary.addEventListener('click', () => (opened = !box.open));
  box.append(summary);
  const change = (key: keyof DoorParts, value: string | undefined, el: HTMLSelectElement | HTMLInputElement, was: string) => {
    const next: Record<string, string | undefined> = { ...door.parts, [key]: value };
    // (What its kind comes with isn't written down.)
    if (key !== 'top' && next.top === 'round') delete next.top;
    for (const [k, v] of Object.entries(next)) if (v === undefined || v === (make.parts as Record<string, string>)[k]) delete next[k];
    set(Object.keys(next).length ? (next as DoorParts) : undefined, el, was);
  };
  const choice = (key: keyof DoorParts, label: string, values: readonly string[], value: string, words: (v: string) => string = word) => {
    const sel = document.createElement('select');
    sel.id = `ed-door-${key}`;
    for (const v of values) sel.append(new Option(words(v), v));
    sel.value = value;
    sel.addEventListener('change', () => change(key, sel.value, sel, value));
    box.append(row(label, sel));
  };
  const way = facing(yaw);
  choice('finish', 'Finish', DOOR_FINISHES.filter((f) => make.finishes[f]), make.finishes[now.finish] ? now.finish : make.parts.finish, (v) => (v === 'sand' && make.finishes.white ? 'Frosted glass' : word(v)));
  if (make.pointed) choice('top', 'Top', ['round', 'pointed'], now.top ?? 'round');
  choice('handle', 'Handle', DOOR_HANDLES, now.handle);
  choice('hinges', 'Hinges', DOOR_HINGES, now.hinges);
  choice('metal', 'Hardware in', DOOR_METALS, now.metal);
  choice('threshold', 'Threshold', DOOR_THRESHOLDS, now.threshold);
  choice('motion', 'Moves', DOOR_MOTIONS, now.motion);
  if (now.motion === 'swing') choice('into', 'Opens to', ['front', 'back', 'away'], now.into, (v) => (v === 'away' ? 'Away from who opens it' : way ? `The ${way[v as 'front' | 'back']}` : v === 'front' ? 'Its front' : 'Its back'));
  if (make.leaves === 1 && now.motion !== 'rise') {
    const sel = document.createElement('select');
    sel.id = 'ed-door-hinge';
    const seen = way ? `, from the ${way.back}` : ', from its back';
    sel.append(new Option(`Right${seen}`, ''), new Option(`Left${seen}`, 'left'));
    sel.value = now.hinge === 'left' ? 'left' : '';
    sel.addEventListener('change', () => change('hinge', sel.value || undefined, sel, now.hinge === 'left' ? 'left' : ''));
    box.append(row('Hinge', sel));
  }
  const number = document.createElement('input');
  number.type = 'text';
  number.id = 'ed-door-number';
  number.maxLength = 4;
  number.placeholder = 'None';
  number.value = now.number ?? '';
  number.addEventListener('change', () => {
    const v = number.value.trim().toUpperCase();
    if (v && !/^[0-9A-Z]{1,4}$/.test(v)) return void (number.value = now.number ?? '');
    change('number', v || undefined, number, now.number ?? '');
  });
  box.append(row('Number', number), small('Up to 4 letters and figures, on a brass plate.'));
  return box;
}
