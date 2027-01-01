// Which sounds each kind of door opens and shuts with (MODULAR-DOORS), written out so that none changes unnoticed, and
// heard on the coverage map: every door there through the game's own events.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DOOR_STYLES, loadMap, type DoorStyle, type MapDocument } from '@tiletrigger/shared';
import { SOUNDS, type SoundId } from '../src/audio/audio.ts';
import { doorSound, doorSoundIds } from '../src/game/doorSounds.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';

const HEARD: Record<DoorStyle, [open: SoundId, close: SoundId]> = {
  sliding: ['door.open', 'door.close'],
  blast: ['door.open', 'door.close'],
  saloon: ['door.alt.7', 'door.alt.17'],
  vault: ['door.alt.27', 'door.close'],
  portcullis: ['door.alt.28', 'door.alt.28'],
  oak: ['door.alt.3', 'door.alt.2'],
  painted: ['door.alt.3', 'door.alt.2'],
  arched: ['door.alt.4', 'door.alt.26'],
  // Made of parts: wood, wood, tall heavy wood, steel, steel.
  dorm: ['door.alt.3', 'door.alt.2'],
  entrance: ['door.alt.3', 'door.alt.2'],
  chapel: ['door.alt.4', 'door.alt.26'],
  gym: ['door.alt.27', 'door.close'],
  utility: ['door.alt.27', 'door.close'],
};

describe('the sounds of each kind of door', () => {
  it('are these, and there', () => {
    expect(Object.fromEntries(DOOR_STYLES.map((s) => [s, [doorSound(s).open, doorSound(s).close]]))).toEqual(HEARD);
    for (const id of Object.values(HEARD).flat()) expect(SOUNDS[id], id).toBeDefined();
  });

  it('on the coverage map: every kind stands there, is loaded for, and is heard as it opens and as it shuts', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/test_coverage.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('the coverage map does not load');
    const map: MapDocument = r.map;
    const doors = map.entities.flatMap((e, i) => (e.kind === 'door' ? [{ i, style: e.style ?? 'sliding' }] : []));
    expect(new Set(doors.map((d) => d.style))).toEqual(new Set(DOOR_STYLES));
    expect(new Set(doorSoundIds(map))).toEqual(new Set(Object.values(HEARD).flat()));
    const played: string[] = [];
    const audio = new SessionAudio({ play: (id: string) => void played.push(id), want: () => {} } as never, () => 0);
    (audio as unknown as { entities: MapDocument['entities'] }).entities = map.entities;
    for (const { i, style } of doors) {
      played.length = 0;
      audio.event({ e: 'door', i, open: 1 } as never, () => [], 0, 0);
      audio.door(i, 'close');
      expect(played, `${style}, entity ${i}`).toEqual(HEARD[style]);
    }
  });
});
