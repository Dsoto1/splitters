import type { DoorStyle, MapDocument } from '@tiletrigger/shared';
import type { SoundId } from '../audio/audio.ts';

/** What a door sounds like by what it is made of: as it starts to open, and as it starts to shut. */
interface DoorSound {
  open: SoundId;
  close: SoundId;
}

const POWERED: DoorSound = { open: 'door.open', close: 'door.close' };

/** Planks on iron: a latch and its knock. */
const WOOD: DoorSound = { open: 'door.alt.3', close: 'door.alt.2' };
/** The same, tall and heavy. */
const HEAVY_WOOD: DoorSound = { open: 'door.alt.4', close: 'door.alt.26' };
/** Steel: its bolt drawn, then the weight of it. */
const STEEL: DoorSound = { open: 'door.alt.27', close: 'door.close' };

/** (The `door.alt.*` are content/sounds.json's own picks from the Sonniss bundles: a latch, planks, a bolt, a gate.) */
export const DOOR_SOUNDS: Readonly<Record<DoorStyle, DoorSound>> = {
  sliding: POWERED,
  blast: POWERED,
  // Light wood on a sprung hinge.
  saloon: { open: 'door.alt.7', close: 'door.alt.17' },
  oak: WOOD,
  painted: WOOD,
  arched: HEAVY_WOOD,
  vault: STEEL,
  // An iron grating in its grooves, both ways.
  portcullis: { open: 'door.alt.28', close: 'door.alt.28' },
  dorm: WOOD,
  entrance: WOOD,
  chapel: HEAVY_WOOD,
  gym: STEEL,
  utility: STEEL,
};

export const doorSound = (style: DoorStyle | undefined): DoorSound => DOOR_SOUNDS[style ?? 'sliding'];

/** The sounds a map's doors make (loaded with the match: the door's own ones load only when asked for). */
export function doorSoundIds(map: Pick<MapDocument, 'entities'>): SoundId[] {
  const ids = new Set<SoundId>();
  for (const e of map.entities) if (e.kind === 'door') for (const id of Object.values(doorSound(e.style))) ids.add(id);
  return [...ids];
}
