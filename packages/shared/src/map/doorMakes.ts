/**
 * Doors made of parts (MODULAR-DOORS, docs/design/2026-12-28-modular-doors.md; map format v82): five looks of a door
 * (schema.ts DOOR_STYLES) whose leaves and hardware come from the kit (content/kitprops, `kit.door.leaf_*` and
 * `kit.hardware.*`), move as they are drawn and may have another finish, other hardware, another threshold or way of moving
 * than the look comes with (DoorEntity `parts`). The older looks aren't here: drawn
 * in code, two leaves that slide into the wall.
 */
import { DOOR_METALS, type DoorFinish, type DoorParts, type DoorStyle, type DoorwayStyle, type MapEntity } from './schema.ts';

export const MADE_DOORS = ['dorm', 'entrance', 'chapel', 'gym', 'utility'] as const satisfies readonly DoorStyle[];
export type MadeDoor = (typeof MADE_DOORS)[number];

export interface DoorMake {
  /** The doorway it is made for: it has no other size. */
  doorway: DoorwayStyle;
  leaves: 1 | 2;
  /** How thick the lining is that brings the doorway in at its sides and top, metres (0: the leaves fill it). */
  lining: number;
  /** A leaf's thickness, metres. */
  thick: number;
  /** How far a leaf turns until it stands open, radians. (Past a right angle it would cut into the frame beside it.) */
  turn: number;
  /** Seconds from shut to open. */
  seconds: number;
  /** The kit's leaf in each finish it comes in: the piece and which of its variants. */
  finishes: Readonly<Partial<Record<DoorFinish, readonly [model: string, variant: number]>>>;
  /** The other shape it comes in (`top: 'pointed'`): its doorway and its leaves. */
  pointed?: Pick<DoorMake, 'doorway' | 'finishes'>;
  /** What it comes with. */
  parts: Required<Pick<DoorParts, 'finish' | 'handle' | 'hinges' | 'metal' | 'threshold' | 'motion' | 'into'>>;
}

/** How wide and high the opening of each doorway a door hangs in is, metres (content/tiles/edges.json; the arched one at its crown). */
export const DOORWAY_SIZES: Readonly<Record<DoorwayStyle, { width: number; height: number }>> = { door: { width: 3, height: 3 }, door_arched: { width: 3, height: 3.6 }, door_room: { width: 2, height: 2.6 }, door_gothic: { width: 3, height: 3.2 }, door_round: { width: 3, height: 3.2 } };

const DEGREE = Math.PI / 180;
const LINING = 0.06;
const THICK = 0.08;
const kit = (leaf: string, variant: number) => [`kit.door.leaf_${leaf}`, variant] as const;
export const DOOR_MAKES: Readonly<Record<MadeDoor, DoorMake>> = {
  dorm: {
    // (`sand`: half-glazed, its panes sandblasted. Drawn on the leaf: it stops shots and hides who stands behind it like every other.)
    doorway: 'door_room', leaves: 1, lining: LINING, thick: THICK, turn: 90 * DEGREE, seconds: 0.5,
    finishes: { oak: kit('dorm', 0), walnut: kit('dorm', 1), light: kit('dorm', 2), sand: kit('dorm', 3), white: kit('panel', 0), navy: kit('panel', 1), green: kit('panel', 2), red: kit('panel', 3) },
    parts: { finish: 'oak', handle: 'knob', hinges: 'plain', metal: 'brass', threshold: 'wood', motion: 'swing', into: 'front' },
  },
  entrance: {
    doorway: 'door', leaves: 2, lining: LINING, thick: THICK, turn: 90 * DEGREE, seconds: 0.6,
    finishes: { oak: kit('entrance', 0), dark: kit('entrance', 1), weathered: kit('entrance', 2) },
    parts: { finish: 'oak', handle: 'ring', hinges: 'straps', metal: 'iron', threshold: 'stone', motion: 'swing', into: 'away' },
  },
  chapel: {
    doorway: 'door_round', leaves: 2, lining: 0, thick: THICK, turn: 90 * DEGREE, seconds: 0.8,
    finishes: { red: kit('chapel', 0), oak: kit('chapel', 1), green: kit('chapel', 2) },
    pointed: { doorway: 'door_gothic', finishes: { red: kit('gothic', 0), oak: kit('gothic', 1), green: kit('gothic', 2) } },
    parts: { finish: 'red', handle: 'ring', hinges: 'scrolls', metal: 'iron', threshold: 'stone', motion: 'swing', into: 'back' },
  },
  gym: {
    doorway: 'door', leaves: 2, lining: LINING, thick: THICK, turn: 90 * DEGREE, seconds: 0.4,
    finishes: { maroon: kit('gym', 0), navy: kit('gym', 1), grey: kit('gym', 2) },
    parts: { finish: 'maroon', handle: 'push_bar', hinges: 'plain', metal: 'steel', threshold: 'metal', motion: 'swing', into: 'away' },
  },
  utility: {
    doorway: 'door_room', leaves: 1, lining: LINING, thick: THICK, turn: 90 * DEGREE, seconds: 0.5,
    finishes: { grey: kit('utility', 0), green: kit('utility', 1), sand: kit('utility', 2) },
    parts: { finish: 'grey', handle: 'pull', hinges: 'plain', metal: 'steel', threshold: 'metal', motion: 'swing', into: 'back' },
  },
};

type Shape = Pick<Extract<MapEntity, { kind: 'door' }>, 'style' | 'parts'>;
/** The make of a door made of parts (null: an older look). */
export const doorMake = (style: DoorStyle | undefined): DoorMake | null => DOOR_MAKES[style as MadeDoor] ?? null;
/** What a door made of parts has, its own choices over what its look comes with (null: an older look). */
export function doorPartsOf(e: Shape): (DoorMake['parts'] & DoorParts) | null {
  const make = doorMake(e.style);
  return make && { ...make.parts, ...e.parts };
}

/** The shape a door made of parts comes in: its doorway and leaves. */
const doorShape = (make: DoorMake, parts: DoorParts | undefined): Pick<DoorMake, 'doorway' | 'finishes'> => (parts?.top === 'pointed' && make.pointed) || make;

/** The kit's leaf a door made of parts is drawn with, and which of its variants (null: an older look). A finish its look doesn't come in: the one it comes with. */
export function doorLeafModel(e: Shape): readonly [model: string, variant: number] | null {
  const make = doorMake(e.style);
  if (!make) return null;
  const { finishes } = doorShape(make, e.parts);
  return finishes[e.parts?.finish ?? make.parts.finish] ?? finishes[make.parts.finish]!;
}

/** (A pointed leaf is cut away at its hinge from 1 m up: it has straps of its own, low on it.) */
const STRAPS = { straps: 'kit.hardware.straps', scrolls: 'kit.hardware.straps_chapel' } as const;
/** The kit's hardware on a leaf, each piece with its edge: the one on the hinges starts at the leaf's hinge edge, a handle at its other one (both faces in one piece). */
export function doorHardware(e: Shape): { model: string; variant: number; edge: 'hinge' | 'latch' }[] {
  const parts = doorPartsOf(e);
  if (!parts) return [];
  const variant = DOOR_METALS.indexOf(parts.metal);
  return [
    ...(parts.hinges === 'plain' ? [] : [{ model: parts.top === 'pointed' ? 'kit.hardware.straps_gothic' : STRAPS[parts.hinges], variant, edge: 'hinge' as const }]),
    ...(parts.handle === 'none' ? [] : [{ model: `kit.hardware.${parts.handle}`, variant, edge: 'latch' as const }]),
  ];
}

/** The doorway a door is made for: the older looks' by size, but for the Arched door's; of those made of parts each has its own. */
export function doorwayOf(style: DoorStyle | undefined, size?: 'room', parts?: DoorParts): DoorwayStyle {
  const make = doorMake(style);
  if (make) return doorShape(make, parts).doorway;
  return style === 'arched' ? 'door_arched' : size === 'room' ? 'door_room' : 'door';
}
/** Whether a look comes in one size only (the others are 3 m by 3 m, or `room`). */
export const oneSize = (style: DoorStyle | undefined): boolean => style === 'arched' || !!doorMake(style);

/** A door's parts seen in a mirror: a single leaf hangs on the other side. (Which side of the wall it opens to stays: the door's yaw is mirrored with it.) */
export function partsMirrored(e: Shape): DoorParts | undefined {
  if (doorMake(e.style)?.leaves !== 1) return e.parts;
  const { hinge, ...rest } = e.parts ?? {};
  const out: DoorParts = hinge === 'left' ? rest : { ...rest, hinge: 'left' };
  return Object.keys(out).length ? out : undefined;
}
