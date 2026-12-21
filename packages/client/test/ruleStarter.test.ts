// UX01: "+ Add rule for this" either starts a real rule for the selected piece or isn't offered (never a silent no-op).
import { ACTION_INFO, EVENT_INFO, EVENT_TYPES, entityFitsTarget, MapEntity } from '@tiletrigger/shared';
import { describe, expect, it } from 'vitest';
import { ruleStarter } from '../src/editor/ruleStarter.ts';

const kinds = MapEntity.options.map((o) => o.shape.kind.value) as MapEntity['kind'][];
const piece = (kind: MapEntity['kind']) => ({ kind, id: `${kind}1` }) as unknown as MapEntity;

describe('ruleStarter', () => {
  it('starts every rule with a WHEN and DO that fit the piece', () => {
    for (const kind of kinds) {
      const s = ruleStarter(piece(kind), 'X');
      if (!s) continue;
      const when = EVENT_INFO[s.when.event].target;
      if (s.when.target !== null) expect(when && entityFitsTarget(kind, when), `${kind} WHEN ${s.when.event}`).toBe(true);
      for (const a of s.do) {
        const t = ACTION_INFO[a.type].target;
        expect(a.target).toBe(`${kind}1`);
        expect(t && entityFitsTarget(kind, t), `${kind} DO ${a.type}`).toBe(true);
      }
      expect(s.when.target === `${kind}1` || s.do.length > 0, `${kind} uses the piece`).toBe(true);
    }
  });

  it('offers a rule for every kind that fires an event', () => {
    // Variables, timers and objectives are the logic's own lists, not map pieces (an objective piece is Breakthrough's).
    const onPieces = EVENT_TYPES.map((e) => EVENT_INFO[e].target).filter((t) => t && t !== 'variable' && t !== 'timer' && t !== 'objective');
    const firing = kinds.filter((k) => onPieces.some((t) => entityFitsTarget(k, t!)));
    for (const kind of firing) expect(ruleStarter(piece(kind), 'X')?.when.target, kind).toBe(`${kind}1`);
  });

  it('the drawbridge case: a mover listens for "Mover arrives"', () => {
    expect(ruleStarter(piece('mover'), 'Drawbridge')).toEqual({ name: 'Mover arrives at a point: Drawbridge', when: { event: 'mover_arrived', target: 'mover1' }, do: [] });
  });

  it('lights and portals become the DO step; a breakable prop listens for "destroyed"', () => {
    expect(ruleStarter(piece('light'), 'Lamp')?.do).toEqual([{ type: 'light_toggle', target: 'light1' }]);
    expect(ruleStarter(piece('portal'), 'Gate')?.do).toEqual([{ type: 'enable', target: 'portal1' }]);
    expect(ruleStarter(piece('prop'), 'Crate')).toBeNull();
    expect(ruleStarter(piece('prop'), 'Crate', true)?.when).toEqual({ event: 'destroyed', target: 'prop1' });
  });

  it('offers no button for pieces no rule can use', () => {
    const none = kinds.filter((k) => !ruleStarter(piece(k), 'X'));
    expect(none.sort()).toEqual(['airplane', 'bombsite', 'figure', 'flag', 'hill', 'hostage', 'ladder', 'mount', 'objective', 'pad', 'prize', 'prop', 'rescue', 'sector', 'spawn', 'water', 'zipline'].sort());
  });
});
