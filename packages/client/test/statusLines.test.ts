import { CLASS_IDS, DISC_POWERS } from '@tiletrigger/shared';
import { describe, expect, it } from 'vitest';
import { statusLines } from '../src/game/statusLines.ts';

const cls = (id: string, next = id, pct = 0, active = 0) => [CLASS_IDS.indexOf(id as (typeof CLASS_IDS)[number]), CLASS_IDS.indexOf(next as (typeof CLASS_IDS)[number]), pct, active];
const says = (o: Partial<Parameters<typeof statusLines>[0]>) => statusLines({ disc: null, cls: null, sentryUp: false, key: () => 'LB', ...o }).map((l) => l.text);

describe('a power disc and a class on the status line (every player on the screen, their own)', () => {
  it('says nothing without either', () => {
    expect(says({})).toEqual([]);
  });

  it('names the disc and counts its throws', () => {
    expect(says({ disc: [DISC_POWERS.indexOf('freeze'), 2] })).toEqual(['FREEZE DISCS ×2']);
  });

  it('names the class, how far its ability is, and the button of the one who reads it', () => {
    expect(says({ cls: cls('runner') })).toEqual(['RUNNER']);
    expect(says({ cls: cls('mechanic', 'mechanic', 40) })).toEqual(['MECHANIC · SENTRY 40%']);
    expect(says({ cls: cls('mechanic', 'mechanic', 100) })).toEqual(['MECHANIC · SENTRY READY (LB)']);
    expect(says({ cls: cls('mechanic', 'mechanic', 100), key: () => 'G' })).toEqual(['MECHANIC · SENTRY READY (G)']);
    expect(says({ cls: cls('mechanic', 'mechanic', 100), sentryUp: true })).toEqual(['MECHANIC · SENTRY UP']);
    expect(says({ cls: cls('medic', 'medic', 100) })).toEqual(['MEDIC · OVERCHARGE READY (LB)']);
    expect(says({ cls: cls('medic', 'medic', 80, 1) })).toEqual(['MEDIC · OVERCHARGED']);
    expect(says({ cls: cls('shade', 'shade', 60) })).toEqual(['SHADE · CLOAK 60% (LB)']);
    expect(says({ cls: cls('shade', 'shade', 60, 1) })).toEqual(['SHADE · CLOAKED 60%']);
  });

  it('says which class comes next once another is asked for, and lights up while the ability runs', () => {
    expect(says({ cls: cls('runner', 'medic') })).toEqual(['RUNNER → MEDIC NEXT']);
    const color = (active: number) => statusLines({ disc: null, cls: cls('shade', 'shade', 60, active), sentryUp: false, key: () => '' })[0]!.color;
    expect(color(1)).not.toBe(color(0));
  });
});
