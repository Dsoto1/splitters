import { g as gunplayOf } from "./gunplay-Bd7fzsnJ.js";
const MAX_FIRE_MODES = 4;
const LABEL = { auto: "Auto", semi: "Single", burst: "Burst" };
const cache = /* @__PURE__ */ new WeakMap();
const fireModeCount = (def) => Math.min(MAX_FIRE_MODES, def.fireModes?.length ?? 1);
function clampFireMode(def, index) {
  const n = fireModeCount(def);
  return Number.isInteger(index) && index >= 0 && index < n ? index : 0;
}
const nextFireMode = (def, index) => (clampFireMode(def, index) + 1) % fireModeCount(def);
function firingOf(def, index = 0) {
  let list = cache.get(def);
  if (!list) {
    const own = def.fireModes?.[0] ?? { mode: def.fireMode ?? "auto", label: LABEL[def.fireMode ?? "auto"] };
    const base = gunplayOf(def).kick;
    const modes = def.fireModes?.slice(0, MAX_FIRE_MODES) ?? [own];
    list = modes.map((m, i) => {
      const burst = m.mode === "burst" ? m.burst ?? def.burst ?? null : null;
      return {
        index: i,
        mode: m.mode,
        label: m.label,
        interval: i === 0 ? def.fireIntervalTicks : m.fireIntervalTicks ?? def.fireIntervalTicks,
        burst: i === 0 ? m.mode === "burst" ? def.burst ?? null : null : burst,
        kick: i > 0 && m.kick && base ? { ...base, ...m.kick } : base
      };
    });
    cache.set(def, list);
  }
  return list[clampFireMode(def, index)];
}
export {
  firingOf as a,
  clampFireMode as c,
  fireModeCount as f,
  nextFireMode as n
};
