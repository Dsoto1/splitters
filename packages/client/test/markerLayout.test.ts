import { describe, expect, it } from "vitest";
import {
  EDGE_MARKER_H,
  LABEL_CHAR_W,
  MARKER_H,
  layoutMarkers,
} from "../src/game/markerLayout.ts";
import type { ScreenMarker } from "../src/game/hud.ts";

const m = (
  id: string,
  x: number,
  y: number,
  label: string,
  dist?: number,
  edge?: number,
): ScreenMarker => ({
  id,
  x,
  y,
  color: "#fff",
  icon: "H",
  label,
  ...(dist !== undefined ? { dist } : {}),
  ...(edge !== undefined ? { edge } : {}),
});

describe("objective markers laid out on the HUD (markerLayout.ts)", () => {
  it("keeps a marker below the status line: a target beside you no longer sits on its Use hint", () => {
    // Breakthrough at target B2: its marker projects to the top of the screen, where the status line is (bottom 96).
    const [b2] = layoutMarkers([m("bt_5", 640, 95, "Plant", 2)], { below: 96 });
    expect(b2!.y - MARKER_H).toBeGreaterThanOrEqual(96);
    expect(b2!.x).toBe(640);
  });

  it("keeps an edge arrow at the top below the status line too, arrow and all (B2 beside you: its point above the view)", () => {
    const [up] = layoutMarkers([m("flag", 640, 70, "Take", 80, 0)], {
      below: 96,
    });
    expect(up!.y - EDGE_MARKER_H / 2).toBeGreaterThanOrEqual(96);
  });

  it("leaves a marker lower down where it is", () => {
    const [low] = layoutMarkers([m("hill", 300, 400, "Hill", 30)], {
      below: 96,
    });
    expect(low).toMatchObject({ x: 300, y: 400, label: "Hill" });
  });

  it("shows the nearest label where labels would pile up, the others as their icon alone (Hostage Rescue)", () => {
    // Four hostages in one room 45-57 m off: their "Rescue (F) · N m" labels land on each other.
    const list = [
      m("hostage_0", 920, 340, "Rescue (F) · 53 m", 53),
      m("hostage_1", 1000, 336, "Rescue (F) · 45 m", 45),
      m("hostage_2", 1018, 340, "Rescue (F) · 50 m", 50),
      m("hostage_3", 1162, 336, "Rescue (F) · 57 m", 57),
    ];
    const out = layoutMarkers(list, { below: 96 });
    const byId = new Map(out.map((x) => [x.id, x]));
    expect(byId.get("hostage_1")!.label).toBe("Rescue (F) · 45 m");
    expect(byId.get("hostage_0")!.label).toBe("");
    expect(byId.get("hostage_2")!.label).toBe("");
    // Far enough along to have room: kept.
    expect(byId.get("hostage_3")!.label).toBe("Rescue (F) · 57 m");
    // Every marker is still drawn (its icon), in the order given.
    expect(out.map((x) => x.id)).toEqual(list.map((x) => x.id));
    // No two labels left overlap.
    const shown = out.filter((x) => x.label);
    for (const a of shown)
      for (const b of shown)
        if (a !== b)
          expect(
            Math.abs(a.x - b.x) >=
              (a.label.length + b.label.length) * LABEL_CHAR_W * 0.5 ||
              Math.abs(a.y - b.y) >= 15,
          ).toBe(true);
  });

  it("keeps labels apart vertically: one above another does not hide it", () => {
    const out = layoutMarkers(
      [
        m("a", 640, 300, "Rescue (F) · 10 m", 10),
        m("b", 640, 400, "Rescue (F) · 20 m", 20),
      ],
      { below: 96 },
    );
    expect(out.every((x) => x.label)).toBe(true);
  });

  it("changes nothing it was given", () => {
    const list = [m("a", 640, 50, "Plant", 2)];
    layoutMarkers(list, { below: 96 });
    expect(list[0]!.y).toBe(50);
  });
});
