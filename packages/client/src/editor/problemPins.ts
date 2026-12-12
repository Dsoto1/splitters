import type { ValidationIssue, Vec3 } from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { keepViewPref, readViewPrefs } from './viewPrefs.ts';

/** At most this many pins (a map with hundreds of problems shows its first ones; the list has them all). */
const MAX_PINS = 40;
/** A pin stands this high over its thing's foot (m), so it reads above the floor. */
const PIN_LIFT = 1.6;

/** Where problems are on the map, as a pin shows them: one pin a thing, however many problems it has. */
export interface PinPlace {
  /** The problems' numbers in the Problems list (1-based), in its order. */
  ns: number[];
  issues: ValidationIssue[];
  at: Vec3;
}

/**
 * Problems as pins (MapMaker 2a, docs/MAPMAKER_SHELL.md; docs/EXPERIENCE_REVIEW.md 3.7 and 7.1): each problem with a
 * place on the map (its tile, thing or structure) is a numbered pin over the view, the number it has in the Problems
 * list; a click (with Select in hand: other tools reach through them) selects and frames it, as the list's row does. Map-wide problems ("no health pickups") have no place
 * and stay in the list only. Steady pins over the view, editor-only, never in play; View → Problems as pins turns
 * them off (remembered in this browser).
 */
export class ProblemPins {
  private readonly layer: HTMLElement;
  private pins: HTMLButtonElement[] = [];
  private places: PinPlace[] = [];
  /** The issues the pins were last placed for (placed again only when they change). */
  private placedFor: readonly ValidationIssue[] | null = null;
  private placedDoc: unknown = null;
  /** The pins' widths (px), measured once a pin shows after its text changed. */
  private widths: number[] = [];
  on = readViewPrefs().pins !== false;

  constructor(readonly app: EditorApp) {
    this.layer = document.createElement('div');
    this.layer.id = 'ed-problem-pins';
    this.layer.className = 'ed-problem-pins';
    // First in the editor, so its panels and menus draw over the pins (a pin under the palette stays under it).
    document.getElementById('editor')!.prepend(this.layer);
  }

  setOn(on: boolean): void {
    this.on = on;
    keepViewPref({ pins: on });
    this.layer.hidden = !on;
    this.placedFor = null;
  }

  /** The pins now shown, for tests: the first number, all of them, the messages, where. */
  shown(): { n: number; ns: number[]; message: string; x: number; y: number; z: number; visible: boolean }[] {
    return this.places.map((p, i) => ({ n: p.ns[0]!, ns: p.ns, message: p.issues.map((x) => x.message).join(' / '), x: p.at.x, y: p.at.y, z: p.at.z, visible: !this.pins[i]?.hidden }));
  }

  /** Where an issue's target is: a tile's cell, a thing's spot, a structure's anchor (null: map-wide or gone). */
  placeOf(issue: ValidationIssue): Vec3 | null {
    const id = issue.targetId;
    if (!id) return null;
    const doc = this.app.doc;
    const { cellSize, levelHeight } = doc.classicStructure;
    const entity = doc.entities.find((e) => e.id === id);
    if (entity) return { x: entity.position[0], y: entity.position[1] + PIN_LIFT, z: entity.position[2] };
    const tile = doc.classicStructure.tiles.find((t) => t.id === id);
    if (tile) return { x: tile.x * cellSize, y: tile.z * levelHeight + PIN_LIFT, z: tile.y * cellSize };
    const piece = this.app.placementOf(this.app.expansion.partOf.get(id) ?? id);
    if (piece) {
      const cells = this.app.expansion.footprints.get(piece.id);
      if (cells?.length) {
        const mid = (i: 0 | 1) => (Math.min(...cells.map((c) => c[i])) + Math.max(...cells.map((c) => c[i]))) / 2;
        return { x: mid(0) * cellSize, y: piece.z * levelHeight + PIN_LIFT, z: mid(1) * cellSize };
      }
      return { x: piece.x * cellSize + (piece.bay?.[0] ?? 0) * 4, y: piece.z * levelHeight + PIN_LIFT, z: piece.y * cellSize + (piece.bay?.[1] ?? 0) * 4 };
    }
    return null;
  }

  /** The list's issues changed (mapChecks.renderIssues): the pins follow, numbered as the list is. */
  update(issues: readonly ValidationIssue[]): void {
    if (issues === this.placedFor && this.app.doc === this.placedDoc) return;
    this.placedFor = issues;
    this.placedDoc = this.app.doc;
    // One pin a thing: a thing with two problems shows "2, 3", not two pins on top of each other.
    const places: PinPlace[] = [];
    const byTarget = new Map<string, PinPlace>();
    issues.forEach((issue, i) => {
      const same = issue.targetId ? byTarget.get(issue.targetId) : undefined;
      if (same) {
        same.ns.push(i + 1);
        same.issues.push(issue);
        return;
      }
      if (places.length >= MAX_PINS) return;
      const at = this.placeOf(issue);
      if (!at) return;
      const place: PinPlace = { ns: [i + 1], issues: [issue], at };
      places.push(place);
      if (issue.targetId) byTarget.set(issue.targetId, place);
    });
    this.places = places;
    this.widths = [];
    while (this.pins.length > places.length) this.pins.pop()!.remove();
    places.forEach((p, i) => {
      let b = this.pins[i];
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'ed-problem-pin';
        b.addEventListener('click', () => {
          const place = this.places[this.pins.indexOf(b!)];
          if (place) this.app.checks.focusIssue(place.issues[0]!);
        });
        this.layer.append(b);
        this.pins.push(b);
      }
      // The worst of its problems colours it (an error before a warning before a suggestion).
      const worst = p.issues.find((x) => x.severity === 'error') ?? p.issues.find((x) => x.severity === 'warning') ?? p.issues[0]!;
      b.textContent = p.ns.join(', ');
      b.dataset.n = String(p.ns[0]);
      b.dataset.severity = worst.severity;
      b.title = `${p.issues.map((x, k) => `${p.ns[k]}. ${this.app.checks.say(x)}`).join('\n')}\n(click to go to it)`;
      b.setAttribute('aria-label', `${p.ns.length === 1 ? 'Problem' : 'Problems'} ${p.ns.join(', ')}: ${p.issues.map((x) => this.app.checks.say(x)).join('; ')}`);
    });
  }

  /** Each frame: the pins over their places (on the level being edited and below; off the open view, hidden). */
  frame(): void {
    if (!this.on || this.app.designer.on || this.app.plan.on) {
      if (!this.layer.hidden) this.layer.hidden = true;
      return;
    }
    if (this.layer.hidden) this.layer.hidden = false;
    // Clickable with Select in hand; with any other tool the pointer goes through them to what it builds or paints.
    const passive = this.app.tool.kind !== 'select';
    if (this.layer.classList.contains('passive') !== passive) this.layer.classList.toggle('passive', passive);
    const top = (this.app.level + 1) * this.app.doc.classicStructure.levelHeight + PIN_LIFT;
    // Pins never cover one another: in the list's order, one that would overlap a pin on show hides (the list keeps
    // it; coming closer spreads them apart). A pin's box: its point at the bottom left (the CSS margin), 24 px high.
    const shown: { l: number; t: number; r: number; b: number }[] = [];
    this.places.forEach((p, i) => {
      const el = this.pins[i];
      if (!el) return;
      const s = p.at.y <= top ? this.app.view.projectOnView(p.at, 12, 24) : null;
      let box = null;
      if (s) {
        if (el.hidden) el.hidden = false;
        const w = (this.widths[i] ||= el.offsetWidth) || 24;
        box = { l: s.x - 12 - 2, t: s.y - 24 - 2, r: s.x - 12 + w + 2, b: s.y + 2 };
        if (shown.some((q) => box!.l < q.r && box!.r > q.l && box!.t < q.b && box!.b > q.t)) box = null;
      }
      el.hidden = !box;
      if (!box) return;
      shown.push(box);
      el.style.transform = `translate(${Math.round(s!.x)}px, ${Math.round(s!.y)}px)`;
    });
  }
}
