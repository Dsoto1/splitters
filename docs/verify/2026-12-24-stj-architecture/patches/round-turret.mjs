// Run at the top of the checkout: node docs/verify/2026-12-24-stj-architecture/patches/round-turret.mjs
// The Round Corner Turret (setpiece.corner_turret_round) with the same outline from fewer blocks, and slit windows as a
// choice. Its shaft was a ring of twelve blocks and its cornice another twelve; six blocks each, running right through the
// turret, show the same twelve faces: 19 blocks with battlements, not 31. "Slit windows" (none, as it is) adds three.
// No map in maps/ hides or paints a part of this piece, so its parts may be renumbered.
// It also corrects the piece's notes and the list in docs/SET_PIECES_PLAN.md, and writes a test that measures the outline.
// Afterwards: pnpm content:rebuild (the table, the palette pictures)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const file = 'content/setpieces/academy.json';
const plan = 'docs/SET_PIECES_PLAN.md';
const test = 'packages/shared/test/setPieceRoundTurret.test.ts';
const need = (ok, what) => { if (!ok) throw new Error(`${what} has changed: look at the piece before running this.`); };
/** `text` with what stands from `from` up to (not with) `to` replaced; both must stand there once. */
const between = (text, from, to, by) => { need(text.split(from).length === 2 && text.split(to).length === 2, 'The text'); return text.slice(0, text.indexOf(from)) + by + text.slice(text.indexOf(to)); };

const lines = readFileSync(file, 'utf8').split('\n');
const start = lines.findIndex((l) => l.includes('"id": "setpiece.corner_turret_round"'));
const options = lines.findIndex((l, i) => i > start && l.trim().startsWith('"options"'));
const first = lines.findIndex((l, i) => i > start && l.trim() === '"parts": [') + 1;
const end = lines.findIndex((l, i) => i > first && l.trim() === '],');
const old = lines.slice(first, end);
need(start > 0 && old.length === 33 && old.slice(0, 12).every((l) => l.includes('"Shaft"')) && old.slice(12, 24).every((l) => l.includes('"Cornice"')) && old[24].includes('"Cap"'), 'The Round Corner Turret');

const yaws = [0.261799, 0.785398, 1.308997, 1.832596, 2.356194, 2.879793];
const block = (name, y, size, material, yaw, when = '') => `        {"kind":"block","name":"${name}","position":[2.25,${y},-2.25],"size":[${size}],"material":${material},"yaw":${yaw}${when}},`;
const parts = [
  ...yaws.map((yaw) => block('Shaft', '0.0', '0.824,14.0,3.0', '{"role":"stone"}', yaw)),
  ...yaws.map((yaw) => block('Cornice', '13.9', '0.931,0.3,3.3', '{"role":"trim"}', yaw)),
  old[24].replace('[2.25,13.9,-2.25]', '[2.25,13.92,-2.25]'),
  ...old.slice(25).map((l) => l.replace(/,?\s*$/, ',')),
  ...[2.2, 6.2, 10.2].map((y) => block('Slit window', y, '0.36,1.4,3.04', '"core.pbr_marble_black"', 0.785398, ',"when":{"slits":"yes"}')),
];
parts[parts.length - 1] = parts[parts.length - 1].replace(/,$/, '');
lines.splice(first, old.length, ...parts);

const last = '"label":"Red shingle cone"}]}],';
need(lines[options].endsWith(last), 'The option "Top"');
lines[options] = lines[options].replace(/\],$/, ',{"name":"slits","label":"Slit windows","choices":[{"value":"none","label":"None"},{"value":"yes","label":"Up the outer corner","blurb":"Three narrow dark windows one over the other, one a storey, as if a stair wound up inside."}]}],');
const notes = lines.findIndex((l, i) => i > first && l.trim().startsWith('"notes"'));
lines[notes] = between(lines[notes], 'twelve wall faces', 'Top (an option)', "twelve wall faces of the look's stone made by six blocks, each running right through it and showing at both ends, a dressed cornice at 14 m made the same way, and a cap 2 cm over it where the six tops cross: 13 blocks and its top, kept few because every block counts towards a map's 3,000. Slit windows (an option): three blocks through the diagonal, so they show on the outer front corner at either end of a hall. ");
JSON.parse(lines.join('\n'));

const rows = readFileSync(plan, 'utf8').split('\n');
const row = rows.findIndex((l) => l.startsWith('| Round Corner Turret'));
const cut = row < 0 ? -1 : rows[row].indexOf('twelve turned blocks');
need(cut > 0, "The turret's row in the plan");
rows[row] = `${rows[row].slice(0, cut)}six turned blocks of the look's stone running right through it (twelve faces) to a dressed cornice at 14 m, a cap; options **Top**: merlons on every other face, or the Conical Turret Roof in slate or red shingle (\`kit.roof.cone\`, 4.6 m); **Slit windows**: none, or three up the outer corner. 14-22 parts in play. |`;

need(!existsSync(test), `${test} is there already. It`);
writeFileSync(file, lines.join('\n'));
writeFileSync(plan, rows.join('\n'));
writeFileSync(test, String.raw`// The Round Corner Turret (setpiece.corner_turret_round) is round from blocks that run right through it, each showing at
// both ends. This measures the outline, so that fewer blocks never mean another shape.
import { describe, expect, it } from 'vitest';
import { builtInSetPieces, setPieceParts } from '../src/index.ts';

const PIECE = 'setpiece.corner_turret_round';
const library = builtInSetPieces();
const blocks = (options: Record<string, string>) =>
  setPieceParts({ id: 'p', piece: PIECE, x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', overrides: { options } }, library.pieces.get(PIECE)!, 'core.castle', library).entities.flatMap((e) => (e.kind === 'block' ? [e] : []));
/** How far it reaches from its middle, 2.25 m east and south of the cell's, towards deg (0 north, 90 east), y m up. */
const reach = (list: ReturnType<typeof blocks>, deg: number, y: number) =>
  Math.max(
    ...list.filter((b) => y > b.position[1] && y < b.position[1] + b.size[1]).map((b) => {
      expect(b.position[0]).toBeCloseTo(2.25, 5);
      expect(b.position[2]).toBeCloseTo(-2.25, 5);
      const a = (deg * Math.PI) / 180 - (b.yaw ?? 0);
      return Math.min(b.size[0] / 2 / Math.max(1e-9, Math.abs(Math.sin(a))), b.size[2] / 2 / Math.max(1e-9, Math.abs(Math.cos(a))));
    }),
  );
const FACES = Array.from({ length: 12 }, (_, i) => 15 + i * 30);

describe('the Round Corner Turret', () => {
  it('has twelve faces 1.5 m out with no dent between them and a cornice 1.65 m out, from 13 blocks and its top', () => {
    const list = blocks({ top: 'slate' });
    expect(list).toHaveLength(13);
    expect(blocks({})).toHaveLength(19);
    for (const [y, r] of [[0.1, 1.5], [7, 1.5], [13.8, 1.5], [14.1, 1.65]] as const) {
      for (const deg of FACES) {
        expect(reach(list, deg, y), 'the face at ' + deg + ' degrees, ' + y + ' m up').toBeCloseTo(r, 3);
        expect(reach(list, deg + 15, y), 'the edge at ' + (deg + 15) + ' degrees, ' + y + ' m up').toBeCloseTo(r / Math.cos(Math.PI / 12), 3);
      }
    }
  });

  it('shows its slit windows, one a storey and 2 cm proud, at both ends of the diagonal: the outer front corner at either end of a hall', () => {
    const plain = blocks({});
    const slits = blocks({ slits: 'yes' });
    expect(slits).toHaveLength(plain.length + 3);
    for (const y of [3, 7, 11]) for (const deg of FACES) expect(reach(slits, deg, y) - reach(plain, deg, y), deg + ' degrees, ' + y + ' m up').toBeCloseTo(deg === 45 || deg === 225 ? 0.02 : 0, 3);
  });
});
`);
console.log('The Round Corner Turret: 19 blocks for 31, "Slit windows" added, its test written. Now run: pnpm content:rebuild');
