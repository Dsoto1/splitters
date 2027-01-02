import { onlyBuilding, allCopies, applyCommand, needsAll, shapeWords, structureCopies, type EditCommand, type LevelEdges, type MapDocument, type Selection } from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button } from './editorDom.ts';
import { questionSpot, type ScreenRect } from './viewLabels.ts';
import { mapEdgeSegment } from './wallCardPanel.ts';

/** Where a change to a linked copy goes: to all copies of the structure, or to this one alone. */
export type CopyAnswer = 'all' | 'one';
type Made = { command: EditCommand } | { error: string };

/** A change to a building, as each answer makes it. */
export interface CopyChange {
  /** The undo step's name. */
  label: string;
  /** On the structure, so for all its copies (`doc`: the map to work on: after Make unique, the map with the copy cut loose). */
  all: (doc: MapDocument) => Made;
  /** On this copy alone; left out where the change is the structure's shape, which one copy can't have otherwise. */
  one?: (doc: MapDocument) => Made;
  /** The wall it is about: the question doesn't stand over it. */
  wall?: LevelEdges;
  /** After it was made. */
  done?: (to: CopyAnswer | 'unique') => void;
}

/** The control a change came from: the question stands under it, and it goes back to `was` where nothing was changed. */
export interface CopyControl {
  el: HTMLElement;
  was?: string | boolean;
}

/**
 * Linked copies: whom a change is for (docs/MAPMAKER_BLOCKS.md 1.2). The first change to a copy asks, in a strip by the
 * pointer: All 4 copies · Only this copy · Make unique. The answer holds while that copy stays picked, and its card shows it
 * and takes it beforehand ("Changes go to", copyCard.ts). What one copy can't have otherwise (its shape, a door) is asked
 * about again, with Only this copy greyed and the reason under it. A copy edited in place changes all of them, as it says.
 * Nothing is asked for the only copy of a structure, for a kit piece, or in the Structure Designer.
 */
export class CopyScope {
  constructor(readonly app: EditorApp) {}

  /** The answer that holds; `from`: the map as the question found it (none: given on the card). */
  private held: { map: string; id: string; to: CopyAnswer; from?: MapDocument } | null = null;
  private asking: { el: HTMLElement; id: string; change: CopyChange; control?: CopyControl; made: Record<CopyAnswer, Made>; doc: MapDocument; tool: string; shut: () => void } | null = null;

  /** How many linked copies there are of the structure `id` is a copy of; 0 where a change to it is nobody else's. */
  copies(id: string | null | undefined): number {
    const p = id && !this.app.designer.on ? this.app.placementOf(id) : undefined;
    if (!p || !this.app.pieceDef(p.piece)?.building) return 0;
    const n = structureCopies(this.app.oneDoc, p.piece).length;
    return n > 1 ? n : 0;
  }

  /** Where a change to this copy goes; null: the first one asks (or there is nothing to ask: `copies`). */
  to(id: string): CopyAnswer | null {
    if (!this.copies(id)) return null;
    if (this.app.inPlace === id) return 'all';
    return this.held?.id === id && this.held.map === this.app.doc.metadata.id ? this.held.to : null;
  }

  /** The answer given on the card, before a change or for the ones after. */
  set(id: string, to: CopyAnswer): void {
    this.held = { map: this.app.doc.metadata.id, id, to };
    this.shown();
  }

  /** In words, for a card or a hover line: "a change goes to all 4 copies"; '' where nothing is linked. */
  says(id: string | null | undefined): string {
    const n = this.copies(id);
    if (!n) return '';
    const to = this.to(id!);
    return to === 'all' ? `a change goes to ${allCopies(n)}` : to === 'one' ? 'a change goes to this copy only' : `${n} linked copies: the first change asks which`;
  }

  /** The selection changed: the answer goes with the copy it was given for. */
  picked(sel: Selection): void {
    const only = (!sel.tiles.length && !sel.entities.length && onlyBuilding(this.app.doc, sel.setPieces, this.app.placeLib)) || undefined;
    if (this.held && only !== this.held.id) this.held = null;
    if (this.asking && this.asking.id !== only) this.close();
  }

  /** An undo that took back the very change the question was about: the answer goes with it, and the next change asks again. */
  undone(): void {
    const from = this.held?.from;
    const { doc } = this.app;
    if (from && doc.setPieces === from.setPieces && doc.setPieceDefs === from.setPieceDefs) this.held = null;
  }

  /** What `run` does to the selection is no picking of something else (a part deleted: nothing stays selected). */
  keeping(run: () => void): void {
    const was = this.held;
    run();
    this.held = was;
  }

  /** Whether the question stands on the screen. */
  get open(): boolean {
    return !!this.asking;
  }

  /**
   * Make a change to building `id` (null: nobody's in particular) by the answer given, or ask first. True: made; false:
   * refused (said as every refusal is); null: asked.
   */
  change(id: string | null | undefined, change: CopyChange, control?: CopyControl): boolean | null {
    this.close();
    const doc = this.app.doc;
    const n = this.copies(id);
    const to = id && n ? this.to(id) : 'all';
    if (!id || to === 'all') return this.make(change, 'all', change.all(doc), control);
    const one: Made = change.one ? change.one(doc) : { error: shapeWords(n) };
    if (to === 'one' && !('error' in one && needsAll(one.error))) return this.make(change, 'one', one, control);
    const all = change.all(doc);
    if ('error' in all && 'error' in one) return this.make(change, 'all', all, control);
    this.ask(id, n, change, { all, one }, control);
    return null;
  }

  private make(change: CopyChange, to: CopyAnswer, r: Made, control?: CopyControl): boolean {
    const ok = this.app.run(change.label, 'error' in r ? r : r.command);
    if (ok) change.done?.(to);
    else putBack(control);
    return ok;
  }

  private ask(id: string, n: number, change: CopyChange, made: Record<CopyAnswer, Made>, control?: CopyControl): void {
    const el = document.createElement('div');
    el.id = 'ed-copies-ask';
    el.className = 'ed-copies-ask';
    el.setAttribute('role', 'dialog');
    el.tabIndex = -1;
    const p = this.app.placementOf(id)!;
    const name = this.app.pieceDef(p.piece)?.displayName ?? p.piece;
    const of = structureCopies(this.app.oneDoc, p.piece).findIndex((q) => q.id === id) + 1;
    const head = document.createElement('div');
    head.className = 'ed-copies-ask-head';
    head.textContent = `⛓ ${name}, copy ${of} of ${n}. Change:`;
    head.title = change.label;
    el.setAttribute('aria-label', head.textContent);
    const row = document.createElement('div');
    row.className = 'buttons';
    const choice = (key: CopyAnswer | 'unique', text: string, title: string, refused?: string) => {
      const b = button(text, () => this.answer(key));
      b.id = `ed-ask-${key}`;
      b.title = refused ?? title;
      b.disabled = !!refused;
      row.append(b);
    };
    const why = (r: Made) => ('error' in r ? r.error : undefined);
    choice('all', n === 2 ? 'Both copies' : `All ${n} copies`, 'The structure changes, so every linked copy shows it', why(made.all));
    choice('one', 'Only this copy', 'This copy has it otherwise from now on and stays linked: its card lists what differs, each with a Reset', why(made.one));
    choice('unique', 'Make unique', `A structure of its own for this copy, with this change: it is not linked any more, and the other ${n - 1} stay${n === 2 ? 's' : ''} as ${n === 2 ? 'it is' : 'they are'}`, why(made.all));
    el.append(head, row);
    const no = why(made.one) ?? why(made.all);
    if (no) {
      const line = document.createElement('small');
      line.id = 'ed-ask-why';
      line.textContent = no;
      el.append(line);
    }
    document.getElementById('editor')?.append(el);
    const { width: w, height: h } = el.getBoundingClientRect();
    const at = control?.el.getBoundingClientRect() ?? this.app.pointerAt ?? { x: innerWidth / 2, y: innerHeight / 2 };
    const spot = questionSpot({ w, h }, { w: innerWidth, h: innerHeight }, at, this.seen(change.wall));
    el.style.left = `${spot.left}px`;
    el.style.top = `${spot.top}px`;
    const outside = (e: PointerEvent) => {
      if (!el.contains(e.target as Node)) this.close();
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      this.close();
    };
    const early = { capture: true };
    window.addEventListener('pointerdown', outside, early);
    window.addEventListener('keydown', keys, early);
    const shut = () => {
      window.removeEventListener('pointerdown', outside, early);
      window.removeEventListener('keydown', keys, early);
      el.remove();
    };
    this.asking = { el, id, change, control, made, doc: this.app.doc, tool: this.app.tool.kind, shut };
    // (The strip has the focus, Tab goes to its answers: a key held to fly must not press one.)
    el.focus();
  }

  /** A wall as one sees it (px in the window); null: not in view. */
  private seen(wall: LevelEdges | undefined): ScreenRect | null {
    const h = this.app.doc.classicStructure.levelHeight;
    const at = (wall?.edges ?? []).flatMap((e) => {
      const [x0, z0, x1, z1] = mapEdgeSegment(e);
      return [[x0, z0], [x1, z1]].flatMap(([x, z]) => [0, h].flatMap((y) => this.app.view.projectInView({ x: x!, y: wall!.level * h + y, z: z! }) ?? []));
    });
    const [xs, ys] = [at.map((p) => p.x), at.map((p) => p.y)];
    const r = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    return at.length && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight ? r : null;
  }

  private answer(to: CopyAnswer | 'unique'): void {
    const a = this.asking;
    if (!a) return;
    this.asking = null;
    a.shut();
    // (The map changed under the question: it is asked again at the next change.)
    if (a.doc !== this.app.doc) return putBack(a.control);
    if (to === 'unique') {
      if (!this.app.pieces.makeUnique(a.id, a.change)) putBack(a.control);
      return this.app.build.update();
    }
    // (All copies, for something one copy can't have: only this once, where Only this copy was the answer.)
    if (!(to === 'all' && this.to(a.id) === 'one')) this.held = { map: a.doc.metadata.id, id: a.id, to, from: a.doc };
    // (Made: the edit draws the cards anew.)
    if (!this.make(a.change, to, a.made[to], a.control)) this.shown();
    else this.app.build.update();
  }

  /** Called off (Esc, a click beside it, another tool): nothing is changed, and the control shows what is. */
  close(): void {
    const a = this.asking;
    if (!a) return;
    this.asking = null;
    const focused = a.el.contains(document.activeElement);
    a.shut();
    putBack(a.control);
    if (focused) a.control?.el.focus();
    this.app.build.update();
  }

  /** Once a frame: a question about a map or a tool that isn't there any more goes. */
  frame(): void {
    const a = this.asking;
    if (a && (a.doc !== this.app.doc || a.tool !== this.app.tool.kind)) this.close();
  }

  /** The cards and lines that say where a change goes, drawn again. */
  private shown(): void {
    this.app.build.update();
    this.app.inspector.renderInspector();
    this.app.hover.updateHover();
  }
}

/** The control as it was before the change that wasn't made. */
function putBack(c: CopyControl | undefined): void {
  if (!c || c.was === undefined) return;
  if (typeof c.was === 'boolean') (c.el as HTMLInputElement).checked = c.was;
  else (c.el as HTMLSelectElement).value = c.was;
}

/** A change made on a map where its copy was just cut loose (`unique`), as one command with that. */
export function afterUnique(doc: MapDocument, unique: EditCommand, change: Pick<CopyChange, 'all'>): Made {
  const r = change.all(applyCommand(doc, unique));
  return 'error' in r ? r : { command: { kind: 'batch', commands: [unique, r.command] } };
}
