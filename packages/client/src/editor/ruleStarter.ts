import { EVENT_INFO, type ActionType, type EventType, type LogicAction, type LogicRule, type MapEntity } from '@tiletrigger/shared';

/** Event a new rule listens for when created from a selected entity that fires one. */
const EVENT_FOR_KIND: Partial<Record<MapEntity['kind'], EventType>> = {
  button: 'button_pressed',
  zone: 'zone_enter',
  destructible: 'destroyed',
  door: 'door_opened',
  trap: 'trap_fired',
  pickup: 'pickup_taken',
  encounter: 'encounter_cleared',
  target: 'target_hit',
  mover: 'mover_arrived',
  // A block counts as a destructible: "Object destroyed" fires when it drops or crumbles.
  block: 'destroyed',
};

/** Kinds that fire nothing but that rules act on: a new rule's DO step aims at them (its WHEN is the maker's to pick). */
const ACTION_FOR_KIND: Partial<Record<MapEntity['kind'], { type: ActionType; label: string }>> = {
  light: { type: 'light_toggle', label: 'Toggle light' },
  portal: { type: 'enable', label: 'Open portal' },
};

/** The WHEN and DO a rule made from `entity` starts with ("+ Add rule for this"). */
export interface RuleStarter {
  name: string;
  when: LogicRule['when'];
  do: Pick<LogicAction, 'type' | 'target'>[];
}

/**
 * How "+ Add rule for this" starts a rule for `entity`, or null when no rule
 * can use it (the inspector then offers no button: never a silent no-op).
 * `breakable`: a prop that can be shot apart (it fires "Object destroyed").
 */
export function ruleStarter(entity: MapEntity, label: string, breakable = false): RuleStarter | null {
  const event = EVENT_FOR_KIND[entity.kind] ?? (entity.kind === 'prop' && breakable ? 'destroyed' : undefined);
  if (event) return { name: `${EVENT_INFO[event].label}: ${label}`, when: { event, target: entity.id }, do: [] };
  const act = ACTION_FOR_KIND[entity.kind];
  if (act) return { name: `${act.label}: ${label}`, when: { event: 'button_pressed', target: null }, do: [{ type: act.type, target: entity.id }] };
  return null;
}
