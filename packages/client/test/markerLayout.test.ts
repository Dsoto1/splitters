import { describe, expect, it } from 'vitest';
import { EDGE_MARKER_H, LABEL_CHAR_W, MARKER_H, layoutMarkers } from '../src/game/markerLayout.ts';
import type { ScreenMarker } from '../src/game/hud.ts';

const m = (id: string, x: number, y: number, label: string, dist?: number, edge?: number): ScreenMarker => ({ id, x, y, color: '#fff', icon: 'H', label, ...(dist !== undefined ? { dist } : {}), ...(edge !== undefined ? { edge } : {}) });

describe('objective markers laid out on the HUD (markerLayout.ts)', () => {
  it('keeps a marker below the status line: a target beside you no longer sits on its Use hint', () => {
    // Breakthrough at target B2: its marker projects to the top of the screen, where the status line is (bottom 96).
    const [b2] = layoutMarkers([m('bt_5', 640, 95, 'Plant', 2)], { below: 96 });
    expect(b2!.y - MARKER_H).toBeGreaterThanOrEqual(96);
    expect(b2!.x).toBe(640);
  });

  it('keeps an edge arrow at the top below the status line too, arrow and all (B2 beside you: its point above the view)', () => {
    const [up] = layoutMarkers([m('flag', 640, 70, 'Take', 80, 0)], { below: 96 });
    expect(up!.y - EDGE_MARKER_H / 2).toBeGreaterThanOrEqual(96);
  });

  it('leaves a marker lower down where it is', () => {
    const [low] = layoutMarkers([m('hill', 300, 400, 'Hill', 30)], { below: 96 });
    expect(low).toMatchObject({ x: 300, y: 400, label: 'Hill' });
  });

  it('shows the nearest label where markers would pile up (Hostage Rescue: four hostages in one room)', () => {
    // 45-57 m off: their "Rescue (F) · N m" labels land on each other.
    const list = [m('hostage_0', 920, 340, 'Rescue (F) · 53 m', 53), m('hostage_1', 1000, 336, 'Rescue (F) · 45 m', 45), m('hostage_2', 1018, 340, 'Rescue (F) · 50 m', 50), m('hostage_3', 1162, 336, 'Rescue (F) · 57 m', 57)];
    const out = layoutMarkers(list, { below: 96 });
    const byId = new Map(out.map((x) => [x.id, x]));
    expect(byId.get('hostage_1')!).toMatchObject({ label: 'Rescue (F) · 45 m', icon: 'H' });
    // Its label would meet the nearest's: drawn as its icon alone.
    expect(byId.get('hostage_0')!).toMatchObject({ label: '', icon: 'H' });
    // 18 px from the nearest: its icon would sit on that one's label, so the nearest stands for both.
    expect(byId.get('hostage_2')!).toMatchObject({ label: '', icon: '' });
    // Far enough along to have room: kept.
    expect(byId.get('hostage_3')!).toMatchObject({ label: 'Rescue (F) · 57 m', icon: 'H' });
    // Every marker is still in the list, in the order given.
    expect(out.map((x) => x.id)).toEqual(list.map((x) => x.id));
    // No two labels left overlap.
    const shown = out.filter((x) => x.label);
    for (const a of shown) for (const b of shown) if (a !== b) expect(Math.abs(a.x - b.x) >= (a.label.length + b.label.length) * LABEL_CHAR_W * 0.5 || Math.abs(a.y - b.y) >= 15).toBe(true);
  });

  it("gives a farther marker's label way to a nearer marker's icon", () => {
    // B's label would run through A's icon (A nearer, just right of B).
    const out = layoutMarkers([m('a', 700, 300, 'Take', 10), m('b', 660, 283, 'Rescue (F) · 40 m', 40)], { below: 96 });
    expect(out[0]).toMatchObject({ label: 'Take', icon: 'H' });
    expect(out[1]).toMatchObject({ label: '', icon: 'H' });
  });

  it("Capture the Flag, our flag's carrier running home in line with their flag: the farther flag's label goes, or the whole marker", () => {
    // (CI run 50331142426: split screen's CTF read the farther "Take" marker as one without its distance.)
    const flag = (id: string, x: number, y: number, label: string, dist: number): ScreenMarker => ({ ...m(id, x, y, label, dist), icon: '⚑' });
    const stop = flag('flag_ember', 640, 300, 'Stop them · 26 m', 26);
    // Its icon would sit on the carrier's label: not drawn, the nearer one stands for both.
    const hidden = layoutMarkers([flag('flag_tide', 650, 305, 'Take · 98 m', 98), stop], { below: 96 });
    expect(hidden[0]).toMatchObject({ icon: '', label: '' });
    expect(hidden[1]).toMatchObject({ icon: '⚑', label: 'Stop them · 26 m' });
    // A little higher on screen: its label would run through the carrier's icon, so its icon alone is drawn.
    const iconOnly = layoutMarkers([flag('flag_tide', 650, 270, 'Take · 98 m', 98), stop], { below: 96 });
    expect(iconOnly[0]).toMatchObject({ icon: '⚑', label: '' });
    expect(iconOnly[1]).toMatchObject({ icon: '⚑', label: 'Stop them · 26 m' });
  });

  it('leaves edge arrows drawn even where they bunch up (each points its own way)', () => {
    const out = layoutMarkers([m('a', 70, 360, 'Rescue (F) · 80 m', 80, -1.5), m('b', 70, 362, 'Rescue (F) · 90 m', 90, -1.6)], { below: 96 });
    expect(out.map((x) => x.icon)).toEqual(['H', 'H']);
    expect(out[1]!.label).toBe('');
  });

  it('keeps labels apart vertically: one above another does not hide it', () => {
    const out = layoutMarkers([m('a', 640, 300, 'Rescue (F) · 10 m', 10), m('b', 640, 400, 'Rescue (F) · 20 m', 20)], { below: 96 });
    expect(out.every((x) => x.label && x.icon)).toBe(true);
  });

  it('changes nothing it was given', () => {
    const list = [m('a', 640, 50, 'Plant', 2)];
    layoutMarkers(list, { below: 96 });
    expect(list[0]!.y).toBe(50);
  });
});
