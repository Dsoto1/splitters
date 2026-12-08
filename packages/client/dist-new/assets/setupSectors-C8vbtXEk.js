import { b3 as discoveredSectors, G as convergenceTiles, b4 as stageKey, b5 as mapLock, b6 as myStoryProgress, b7 as mapLocksActive, b8 as CAMPAIGN, x as el, A as sectorStatus, E as SECTOR_CLASS_LABELS, I as SECTOR_STATUS_LABELS } from "./index-BeUfPjlg.js";
import "./babylon-ovio-Tqh.js";
import "./vendor-BdnktCrm.js";
function storySetupRows(data, p, locks = true) {
  return discoveredSectors(data).map((sector) => ({
    sector,
    maps: sector.maps.map(({ map }) => {
      if (p.maps.includes(stageKey(sector.id, map))) return { map, state: "won" };
      const lock = locks ? mapLock(data, p, map) : null;
      return { map, state: !lock ? "open" : lock.previousWon ? "next" : "locked" };
    }),
    tiles: convergenceTiles(data, p, sector.id)
  }));
}
const NOTES = { open: void 0, won: "Won ✓", next: "Next in Story", locked: "Locked: Story" };
function drawStoryRows(box, o) {
  const progress = myStoryProgress();
  const rows = storySetupRows(CAMPAIGN, progress, mapLocksActive());
  box.replaceChildren(
    el("p", { class: "sector-hint", textContent: "A row per Story sector. Win a map in Story to host the next one; you can always join a match on any map." }),
    ...rows.map(({ sector, maps, tiles }) => {
      const status = sectorStatus(sector, progress);
      const cards = maps.map(({ map, state }) => o.card(map, NOTES[state], state)).filter((c) => !!c);
      const extra = tiles.map((t) => {
        if ("unknown" in t) return el("div", { class: "sector-tile unknown panel", title: "The database can’t see that logged event yet" }, el("b", { textContent: "?" }), el("span", { textContent: "Unknown" }), el("small", { textContent: "Not logged yet" }));
        const c = t.known;
        const b = el("button", { type: "button", class: "sector-tile known panel", id: `setup-conv-${c.id}`, title: `${c.name}: ${c.maps.map(o.name).join(", ")}` }, el("b", { textContent: "⚡" }), el("span", { textContent: c.name }), el("small", { textContent: `Convergence · ${o.name(c.maps[0])}` }));
        b.addEventListener("click", () => o.pickConvergence(c));
        return b;
      });
      const row = el(
        "section",
        { class: "sector-row", id: `setup-sector-${sector.id}` },
        el(
          "header",
          { class: "sector-head" },
          el("b", { textContent: sector.name }),
          el("span", { class: "sector-kind", textContent: `${SECTOR_CLASS_LABELS[sector.classification]} · ${sector.period}` }),
          el("span", { class: `sector-status ${status}`, textContent: SECTOR_STATUS_LABELS[status] })
        ),
        el("div", { class: "sector-maps" }, ...cards, ...extra)
      );
      row.style.setProperty("--tiles", String(cards.length + extra.length));
      return row;
    })
  );
  if (!rows.length) box.append(el("p", { class: "map-empty", textContent: "No Story sectors yet." }));
}
export {
  drawStoryRows
};
