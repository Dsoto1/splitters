/**
 * Historical as the Collection shows it (owner, 2026-12-30): Icons of History, the real people by their real names, oldest first (by birth), and
 * Warriors of Time, everyone else there in the order they have. Only the pages split it: the group stays one for unlocks, bot types, Roulette and maps.
 */
export const ICONS_OF_HISTORY: readonly string[] = [
  'core.caesar', 'core.cleopatra', 'core.khan', 'core.wallace', 'core.joanofarc', 'core.davinci', 'core.nobunaga', 'core.franklin', 'core.washington', 'core.mozart',
  'core.abe', 'core.tesla', 'core.roosevelt', 'core.annieoakley', 'core.rasputin', 'core.houdini', 'core.churchill', 'core.einstein', 'core.patton', 'core.ameliaearhart',
];
export const ICONS_SECTION = 'icons';

export function splitHistorical<S extends { id: string; label: string; looks: { id: string }[] }>(sections: readonly S[]): S[] {
  return sections.flatMap((s) => {
    if (s.id !== 'historical') return [s];
    const icons = ICONS_OF_HISTORY.flatMap((id) => s.looks.filter((l) => l.id === id));
    const parts = [{ ...s, id: ICONS_SECTION, label: 'Icons of History', looks: icons }, { ...s, id: 'warriors', label: 'Warriors of Time', looks: s.looks.filter((l) => !icons.includes(l)) }];
    return parts.filter((p) => p.looks.length > 0);
  });
}
