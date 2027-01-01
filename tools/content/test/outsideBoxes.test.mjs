// What a kit piece draws lies inside its collision boxes: a shot counts only on drawn faces inside them (packages/shared/src/sim/propShotShapes.ts), so a
// wall drawn outside lets every bullet through. Before this, a storage tank let 93 % of the shots past, and a tram's whole flank stood 2 cm outside its box.
import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { familiesOf, outsideParts, outsideShare, pieceWithBoxes } from '../outside-boxes.mjs';

/** A piece may leave this share of its surface outside (rods, wires, rungs, fittings a round may pass). */
const MOST = 0.08;

/**
 * Pieces that stay partly outside by design, in percent of their surface, and what stands out: nothing a player would take for a wall, or nothing that can
 * have a box without taking ground from people.
 */
const OPEN = {
  'kit.hall.bare_tree': 40, // its boughs, three metres up and higher: thin, and free of boxes as the old piece's were
  'kit.hall.banner_hung': 65, // cloth: only its middle half metre collides, as the old piece's did
  'kit.camp.hay_cart': 10, // the round of the hay and the hoops between the old piece's boxes, kept as they were: 9.3 % of its shots pass
  'kit.camp.water_wheel': 18.5, // the floats' ends beyond the rims: the old piece's boxes, kept as they were; 2.9 % of its shots pass
  'kit.station.dish_large': 11, // the dish's round edge between the old piece's boxes, kept as they were: 6.9 % of its shots pass
  'kit.hull.globe': 18, // a globe of light
  'kit.depot.water_tower': 16, // a ladder, two railings and crossed rods between the legs, 2 to 4 cm thick
  'kit.fence.chainlink': 40, // wire mesh
  'kit.fence.chainlink_gate': 36, // wire mesh
  'kit.fence.site_panel': 38, // wire mesh
  'kit.fence.tennis_court': 75, // wire mesh and net
  'kit.fence.iron_broken': 11, // bent bars
  'kit.lamp.post_banner': 37, // the banner: cloth
  'kit.manor.willow': 98, // hanging leaves: one walks, sees and shoots through them; its trunk alone collides
  'kit.monument.flagpole': 33, // the flag: cloth
  'kit.oddments.flag': 66, // the flag: cloth; only the pole and its foot collide, as the old piece's did
  'kit.monument.island_bed': 42, // flowers, and the round of a bed 0.4 m high: boxes to its rim sent bots another way round the drive
  'kit.supply.parasol_table': 88, // the table and the cloth over it: people walk through, as they did through the old piece (its pole and foot alone collide)
  'kit.table.mess': 49, // chairs, which one walks through
  'kit.table.mess_small': 44, // chairs
  'kit.table.school_desks': 28, // chairs
  'kit.table.school_desks_three_left': 28, // chairs
  'kit.table.school_desks_three_right': 28, // chairs
  'kit.school.table': 14, // stools and what lies on it
  'kit.school.pictures': 35, // the gilt and the paint, 2 cm proud: the wall behind stops the shot
  'kit.school.cabinet': 11, // papers and a drawer left open
  'kit.shelf.gondola': 12.5, // the open foot, goods
  'kit.stall.market': 18, // the crates of fruit on its table: they stop no round, as before
  'kit.shelf.gondola_snack': 14, // the open foot, goods
  'kit.street.bike_rack': 34, // thin hoops
  'kit.street.bus_stop': 28, // a thin pole and its plate
  'kit.door.leaf_gothic': 9, // the nailed border along the arch, 1 cm proud: the planks behind it stop the shot
  'kit.door.oak_open': 11.1, // the post at the latch: 7 cm that would come off the doorway (6.2 % of the shots pass)
  'kit.door.oak_slim_open': 13.4, // the post at the latch (8.0 % of the shots pass)
  'kit.door.painted_open': 8.7, // the post at the latch (6.1 % of the shots pass)
  'kit.door.oak_slim_open_pair': 21, // the frame of a double door: 7 cm off its width and its height
  'kit.door.oak_slim_open_pair_left': 21, // the same
  'kit.door.oak_ajar': 10, // the ring and its plate
  'kit.door.oak_slim_ajar': 9, // the ring and its plate
  'kit.window.great_front': 28, // the bands that lie in the wall round it
  'kit.library.globe': 11, // the ring and the feet, turned legs' heads under the ring
  'kit.seat.bleacher': 20, // undersides: 0.6 % of the shots pass
  'kit.table.altar': 20, // mouldings: 0.7 % of the shots pass
  'kit.seat.pew_rows': 10, // the kneeler, which one steps over
  'kit.seat.pew_pair': 10, // the kneeler
  'kit.seat.pew_pair_long': 10, // the kneeler
  'kit.pipe.glass': 18, // the glass
  'kit.pipe.coolant': 27, // brackets: 0.7 % of the shots pass
  'kit.pipe.junction': 33, // brackets: 3 % of the shots pass
};

/**
 * Pieces older than this check that still let shots by, in percent of their surface: domes no map uses, roofs out of reach. The list only gets shorter:
 * mend a piece and its line goes, and none may get worse. Never add one.
 */
const OLDER = {
  'kit.dome.cap': 38, 'kit.dome.panel_4_broken': 12, 'kit.dome.panel_6_broken': 16, 'kit.dome.panel_8_broken': 20,
  'kit.dome.panel_12_broken': 26, 'kit.dome.drum_arch': 26, 'kit.dome.drum_window': 16, 'kit.dome.drum_solid': 9,
  'kit.dome.arch_4way': 15, 'kit.dome.arch_3way': 10, 'kit.dome.whole_8': 17, 'kit.dome.whole_12': 15,
  'kit.dome.hall_8': 12, 'kit.dome.hall_12': 9, 'kit.dome.ruin_8': 21, 'kit.dome.ruin_12': 22,
  'kit.dome.hall_ruin_12': 14, 'kit.roof.cone': 9, 'kit.roof.spire_faceted': 39,
  'kit.roof.ridge_bay': 21, 'kit.roof.gable_swept': 21, 'kit.roof.spire_round': 26, 'kit.roof.hip_round': 24,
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
