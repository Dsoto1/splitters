import {
  BAY,
  BUILD_OPENINGS,
  EDGE_STYLE_LABELS,
  edgeAt,
  gridEdgeOf,
  isOutline,
  levelName,
  mapBayCentre,
  mirroredWords,
  onlyThisCopy,
  openingCommand,
  parseBay,
  sideToMap,
  styleFits,
  supportsHere,
  supportsHereCommand,
  toMap,
  wallCommand,
  type BuildingData,
  type BuildingEdgeStyle,
  type MapDocument,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button, row, small } from './editorDom.ts';
import { copyOfWall } from './wallCardPanel.ts';

/** The bay picked in the bay inspector: the building's placement, its storey and the bay (building frame). */
export type BayPick = { id: string; z: number; bay: string };

const SIDE_NAMES = { N: 'North', E: 'East', S: 'South', W: 'West' } as const;

/**
 * The bay inspector (MapMaker phase 1; Tile View on a building since step 3, docs/MAPMAKER_BUILD_TOOL.md section 10):
 * a storey's bays as a plan, north up (a tab per storey); the bay picked shows its four sides, each a choice (a wall, no
 * wall, or an opening at the bay's middle) made with the Build tool's own commands, so each is one undo step. `pick`
 * and `setPick` keep the bay picked between draws; `redraw` draws it again after a pick or an edit. `b`: the building as
 * this copy has it (a linked copy's own walls and openings in it). A mirrored building says so instead: named as here, its
 * bays would be a neighbour's, or the ground's beside it.
 */
export function renderBayInspector(app: EditorApp, el: HTMLElement, id: string, b: BuildingData, pick: BayPick | null, setPick: (p: BayPick) => void, redraw: () => void): void {
  const p = app.doc.setPieces?.find((x) => x.id === id);
  const storeys = b.storeys.filter((s) => s.bays.length).sort((s, t) => s.z - t.z);
  if (!p || !storeys.length) return;
  if (p.mirror) {
    const why = small(`${mirroredWords(app.doc, app.pieceDef(p.piece)?.displayName ?? p.piece).replace('the', 'The')}.`);
    why.id = 'ed-bays-mirrored';
    return el.append(why);
  }
  const mine = pick?.id === id ? pick : null;
  const st = storeys.find((s) => s.z === mine?.z) ?? storeys[0]!;
  const bay = mine && st.bays.includes(mine.bay) ? mine.bay : [...st.bays].sort()[0]!;
  const go = (z: number, k: string) => {
    setPick({ id, z, bay: k });
    redraw();
  };
  const box = document.createElement('div');
  box.className = 'ed-bays';
  box.id = 'ed-bays';
  const tabs = document.createElement('div');
  tabs.className = 'buttons';
  tabs.setAttribute('role', 'tablist');
  for (const s of storeys) {
    const t = button(levelName(p.z + s.z), () => go(s.z, [...s.bays].sort()[0]!));
    t.id = `ed-bld-storey-${s.z}`;
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-selected', String(s.z === st.z));
    t.classList.toggle('on', s.z === st.z);
    tabs.append(t);
  }
  box.append(small('Bays: pick one to set its sides (north is up)'), tabs);
  const keys = st.bays.map(parseBay);
  const [x0, x1] = [Math.min(...keys.map((k) => k[0])), Math.max(...keys.map((k) => k[0]))];
  const [y0, y1] = [Math.min(...keys.map((k) => k[1])), Math.max(...keys.map((k) => k[1]))];
  const plan = document.createElement('div');
  plan.id = 'ed-bld-plan';
  plan.className = 'ed-bays-plan';
  plan.style.gridTemplateColumns = `repeat(${x1 - x0 + 1}, var(--bay, 26px))`;
  const set = new Set(st.bays);
  for (let y = y1; y >= y0; y--)
    for (let x = x0; x <= x1; x++) {
      const k = `${x},${y}`;
      const cell = document.createElement(set.has(k) ? 'button' : 'span');
      cell.className = 'ed-bay';
      if (set.has(k)) {
        const stair = (st.stairs ?? []).some((s) => s.bay === k);
        cell.dataset.bay = k;
        cell.classList.toggle('on', k === bay);
        cell.classList.toggle('stair', stair);
        cell.title = `Bay ${k}${stair ? ' (a stair)' : ''}`;
        cell.setAttribute('aria-pressed', String(k === bay));
        cell.addEventListener('click', () => go(st.z, k));
      }
      plan.append(cell);
    }
  box.append(plan);
  const [bx, by] = parseBay(bay);
  const level = p.z + st.z;
  const [mx, my] = toMap(p, bx, by);
  for (const side of ['N', 'E', 'S', 'W'] as const) {
    const g = gridEdgeOf(bx, by, side);
    const outline = isOutline(set, g);
    const now = edgeAt(st, set, g);
    const sel = document.createElement('select');
    sel.id = `ed-bld-side-${side}`;
    sel.append(new Option('Wall', 'wall'), new Option(outline ? 'Left open' : 'No wall', 'none'));
    for (const style of BUILD_OPENINGS) {
      if (style === 'open') continue;
      const o = new Option(EDGE_STYLE_LABELS[style], style);
      // Wider ones go on a bay corner (the Build tool's Opening near a corner).
      o.disabled = !styleFits(style, BAY / 2);
      sel.append(o);
    }
    if (now.corner && now.style !== 'none') sel.append(new Option(`${EDGE_STYLE_LABELS[now.style as BuildingEdgeStyle]} (on the corner)`, `corner:${now.style}`));
    sel.value = now.corner && now.style !== 'none' ? `corner:${now.style}` : now.style;
    const was = sel.value;
    sel.addEventListener('change', () => {
      const edge = { bay: [mx, my] as [number, number], side: sideToMap(p, side) };
      const v = sel.value;
      if (v.startsWith('corner:')) return;
      const make = (d: MapDocument) => (v === 'wall' || v === 'none' ? wallCommand(d, [edge], level, v, app.placeLib) : openingCommand(d, edge, level, v as BuildingEdgeStyle, false, app.placeLib));
      const r = make(app.doc);
      const copy = copyOfWall(app, 'error' in r ? { placement: id } : r, id);
      setPick({ id, z: st.z, bay });
      app.copyScope.change(copy, { label: `Bay side: ${sel.selectedOptions[0]?.text ?? v}`, all: make, one: (d) => onlyThisCopy(d, copy, make, app.placeLib, { edges: [edge], level }), wall: { edges: [edge], level }, done: redraw }, { el: sel, was });
    });
    box.append(row(SIDE_NAMES[side], sel));
  }
  // (v70) Supports here: a bay that hangs (no storey of the building under it) can go without its supports.
  const sup = supportsHere(app.doc, mx, my, level, app.placeLib);
  if (sup?.hangs) {
    const sel = document.createElement('select');
    sel.id = 'ed-bld-supports-here';
    sel.append(new Option('On', 'on'), new Option('Off', 'off'));
    sel.value = sup.on ? 'on' : 'off';
    sel.title = sup.rule
      ? 'Posts and a beam under this bay of the floor, down to the floor or roof under it, else the ground. Off: this bay hangs free; a post it shares with a bay still carried stays. Erase on a support post does the same.'
      : 'Supports are off for the whole building (Why this shape? on its card): this choice is kept and shows when they are on again.';
    sel.addEventListener('change', () => {
      const on = sel.value === 'on';
      setPick({ id, z: st.z, bay });
      app.copyScope.change(id, { label: `Supports here: ${sel.value}`, all: (d) => supportsHereCommand(d, [[mx, my]], level, on, app.placeLib), done: redraw }, { el: sel, was: sup.on ? 'on' : 'off' });
    });
    const all = button(sup.on ? 'Off for the whole floor' : 'On for the whole floor', () => {
      const bays = st.bays.map((k) => toMap(p, ...parseBay(k)));
      setPick({ id, z: st.z, bay });
      app.copyScope.change(id, { label: `Supports: ${sup.on ? 'off' : 'on'} for ${levelName(level)}`, all: (d) => supportsHereCommand(d, bays, level, !sup.on, app.placeLib), done: redraw }, { el: all });
    });
    all.id = 'ed-bld-supports-floor';
    all.title = `Every hanging bay of ${levelName(level)} in this building`;
    box.append(row(sup.rule ? 'Supports here' : 'Supports here (building: off)', sel), all);
  }
  el.append(box);
  // Dress room for the room this bay is in (dressTool.ts): this copy's alone, as props on the map.
  const { levelHeight } = app.doc.classicStructure;
  const [x, z] = mapBayCentre(mx, my);
  const room = app.dress.roomAt({ x, y: level * levelHeight, z });
  if ('room' in room) el.append(...app.dress.section([{ label: '', room: room.room }], { space: room.space, ids: 'ed-bay-dress', note: 'In this copy alone: they stand on the map, not in the building.' }));
}
