// What a kit piece draws lies inside its collision boxes: a shot counts only on drawn faces inside them (packages/shared/src/sim/propShotShapes.ts), so a
// wall drawn outside lets every bullet through. Before this, a storage tank let 93 % of the shots past, and a tram's whole flank stood 2 cm outside its box.
import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { familiesOf, outsideParts, outsideShare, pieceWithBoxes } from '../outside-boxes.mjs';

/** A piece may leave this share of its surface outside (rods, wires, rungs, fittings a round may pass). */
const MOST = 0.08;

/**
 * Pieces older than this check, in percent of their surface. Meshes, railings and open work are meant to let shots by; the solid ones are faults still to
 * mend (docs/QUEUE.md, SHOTS-PAST-PIECES). The list only gets shorter: mend a piece and its line goes, and none may get worse. Never add one.
 */
const OLDER = {
  'kit.barrier.jersey_hazard': 48, 'kit.bookcase.press': 10, 'kit.bookcase.press_tall': 10, 'kit.cabinet.sink_mirror': 21, 'kit.dome.cap': 38,
  'kit.dome.panel_4_broken': 12, 'kit.dome.panel_6_broken': 16, 'kit.dome.panel_8_broken': 20, 'kit.dome.panel_12_broken': 26,
  'kit.dome.drum_arch': 26, 'kit.dome.drum_window': 16, 'kit.dome.drum_solid': 9, 'kit.dome.arch_4way': 15, 'kit.dome.arch_3way': 10,
  'kit.dome.whole_8': 17, 'kit.dome.whole_12': 15, 'kit.dome.closed_8': 79, 'kit.dome.closed_12': 83, 'kit.dome.hall_8': 12, 'kit.dome.hall_12': 9,
  'kit.dome.ruin_8': 21, 'kit.dome.ruin_12': 22, 'kit.dome.hall_ruin_12': 14, 'kit.door.oak_ajar': 62, 'kit.door.oak_open': 33,
  'kit.door.oak_slim_ajar': 53, 'kit.door.oak_slim_open': 37, 'kit.door.oak_slim_open_pair': 30, 'kit.door.oak_slim_open_pair_left': 30,
  'kit.door.painted_open': 25, 'kit.fence.iron_broken': 11, 'kit.fence.chainlink': 40, 'kit.fence.chainlink_gate': 36, 'kit.fence.site_panel': 38,
  'kit.fence.tennis_court': 75, 'kit.hopper.round': 14, 'kit.hopper.tall': 11, 'kit.lamp.post_banner': 46, 'kit.lamp.post': 36,
  'kit.lamp.post_double': 52, 'kit.library.globe': 10, 'kit.machine.piston': 18, 'kit.machine.cog': 15, 'kit.monument.cairn': 77,
  'kit.monument.cairn_arch': 74, 'kit.monument.flagpole': 33, 'kit.monument.island_bed': 42, 'kit.monument.bird': 9, 'kit.monument.headstones': 20,
  'kit.monument.obelisk': 19, 'kit.pipe.glass': 18, 'kit.pipe.riser': 24, 'kit.pipe.coolant': 27, 'kit.pipe.junction': 33, 'kit.roof.cone': 9,
  'kit.roof.spire_faceted': 39, 'kit.roof.ridge_bay': 20, 'kit.roof.gable_swept': 21, 'kit.roof.spire_round': 26, 'kit.roof.hip_round': 24,
  'kit.school.table': 14, 'kit.school.cabinet': 11, 'kit.school.pictures': 35, 'kit.school.desk_group': 15, 'kit.seat.pew_rows': 10,
  'kit.seat.pew_pair': 10, 'kit.seat.pew_pair_long': 10, 'kit.seat.bleacher': 20, 'kit.shelf.gondola': 11, 'kit.shelf.gondola_snack': 13,
  'kit.stall.market': 15, 'kit.street.bike_rack': 34, 'kit.street.bus_stop': 28, 'kit.table.school_desks': 28,
  'kit.table.school_desks_three_left': 28, 'kit.table.school_desks_three_right': 28, 'kit.table.altar': 20, 'kit.table.mess': 48,
  'kit.table.mess_small': 44, 'kit.wall.stone_broken': 9, 'kit.window.great': 18, 'kit.window.great_front': 38,
};

/** Pieces that are open work by design, in percent, and what stands outside: nothing a player would take for a wall. */
const OPEN = {
  'kit.depot.water_tower': 16, // a ladder, two railings and crossed rods between the legs, 2 to 4 cm thick
};

const pieces = readdirSync(new URL('../../../content/kitprops/', import.meta.url))
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => familiesOf(f.slice(0, -5)))
  .map((p) => ({ id: p.id, mesh: pieceWithBoxes(p) }))
  .filter((p) => p.mesh);

test('a kit piece draws its walls inside its collision boxes, so shots strike what one sees', () => {
  expect(pieces.length).toBeGreaterThan(160);
  const wrong = [];
  for (const { id, mesh } of pieces) {
    const share = outsideShare(mesh);
    const most = id in OLDER ? OLDER[id] / 100 : id in OPEN ? OPEN[id] / 100 : MOST;
    if (share <= most) continue;
    const o = outsideParts(mesh)[0];
    const at = (p) => p.map((c) => c.toFixed(2)).join(', ');
    wrong.push(`${id}: ${(share * 100).toFixed(1)} % of what it draws lies outside its boxes (at most ${(most * 100).toFixed(0)} %), the largest part from ${at(o.lo)} to ${at(o.hi)}: a box has to hold it`);
  }
  expect(wrong).toEqual([]);
});

test('both lists hold only pieces that still need their line', () => {
  const now = new Map(pieces.map((p) => [p.id, outsideShare(p.mesh)]));
  expect([...Object.keys(OLDER), ...Object.keys(OPEN)].filter((id) => !((now.get(id) ?? 0) > MOST))).toEqual([]);
});
