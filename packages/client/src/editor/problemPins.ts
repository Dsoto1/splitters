import type { ValidationIssue, Vec3 } from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { keepViewPref, readViewPrefs } from './viewPrefs.ts';

/** At most this many pins (a map with hundreds of problems shows its first ones; the list has them all). */
const MAX_PINS = 40;
/** A pin stands this high over its thing's foot (m), so it reads above the floor. */
const PIN_LIFT = 1.6;

/** Where a problem is on the map, as a pin shows it. */
export interface PinPlace {
  /** The problem's number in the Problems list (1-based). */
  n: number;
  issue: ValidationIssue;
  at: Vec3;
}

/**
 * Problems as pins (MapMaker 2a, docs/MAPMAKER_SHELL.md; docs/EXPERIENCE_REVIEW.md 3.7 and 7.1): each problem with a
 * place on the map (its tile, thing or structure) is a numbered pin over the view, the number it has in the Problems
 * list; a click selects and frames it, as the list's row does. Map-wide problems ("no health pickups") have no place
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
  on = readViewPrefs().pins !== false;

  constructor(readonly app: EditorApp) {
    this.layer = document.createElement('div');
    this.layer.id = 'ed-problem-pins';
    this.layer.className = 'ed-problem-pins';
    document.getElementById('editor')!.append(this.layer);
  }

  setOn(on: boolean): void {
    this.on = on;
    keepViewPref({ pins: on });
    this.layer.hidden = !on;
    this.placedFor = null;
  }

  /** The pins now shown, for tests: number, message, where. */
  shown(): { n: number; message: string; x: number; y: number; z: number; visible: boolean }[] {
    return this.places.map((p, i) => ({ n: p.n, message: p.issue.message, x: p.at.x, y: p.at.y, z: p.at.z, visible: !this.pins[i]?.hidden }));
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
    const places: PinPlace[] = [];
    issues.forEach((issue, i) => {
      if (places.length >= MAX_PINS) return;
      const at = this.placeOf(issue);
      if (at) places.push({ n: i + 1, issue, at });
    });
    this.places = places;
    while (this.pins.length > places.length) this.pins.pop()!.remove();
    places.forEach((p, i) => {
      let b = this.pins[i];
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'ed-problem-pin';
        b.addEventListener('click', () => {
          const place = this.places[this.pins.indexOf(b!)];
          if (place) this.app.checks.focusIssue(place.issue);
        });
        this.layer.append(b);
        this.pins.push(b);
      }
      b.textContent = String(p.n);
      b.dataset.n = String(p.n);
      b.dataset.severity = p.issue.severity;
      b.title = `${p.n}. ${p.issue.message} (click to go to it)`;
      b.setAttribute('aria-label', `Problem ${p.n}: ${p.issue.message}`);
    });
  }

  /** Each frame: the pins over their places (on the level being edited and below; off the open view, hidden). */
  frame(): void {
    if (!this.on || this.app.designer.on || this.app.plan.on) {
      if (!this.layer.hidden) this.layer.hidden = true;
      return;
    }
    if (this.layer.hidden) this.layer.hidden = false;
    const top = (this.app.level + 1) * this.app.doc.classicStructure.levelHeight + PIN_LIFT;
    this.places.forEach((p, i) => {
      const el = this.pins[i];
      if (!el) return;
      const s = p.at.y <= top ? this.app.view.projectOnView(p.at, 12, 24) : null;
      el.hidden = !s;
      if (s) el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`;
    });
  }
}
