import { bu as weaponIcon } from "./index-BeUfPjlg.js";
import "./babylon-ovio-Tqh.js";
import "./vendor-BdnktCrm.js";
const el = (tag, cls = "", text = "") => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
function showDeathRecap(root, v) {
  let box = document.getElementById("death-recap");
  if (!v) {
    if (box) box.hidden = true;
    return;
  }
  if (!box) {
    box = el("div");
    box.id = "death-recap";
    box.setAttribute("role", "status");
    root.append(box);
  }
  box.hidden = false;
  const head = el("div", "dr-head");
  if (v.killer) {
    const who = el("b", "", v.killer.name);
    who.style.color = v.killer.color;
    const icon = weaponIcon(v.killer.weapon, "dr-icon");
    head.append(el("small", "", "Downed by"), who, el("span", "dr-with", `with the ${v.killer.weaponName}`), ...icon ? [icon] : []);
    if (v.killer.hp !== null) head.append(el("span", "dr-hp", `${v.killer.hp} HP left`));
  } else head.append(el("small", "", "Down"), el("b", "", v.cause));
  const total = v.sources.reduce((n, s) => n + s.damage, 0);
  const rows = el("div", "dr-rows");
  for (const s of v.sources) {
    const row = el("div", `dr-row${s.killer ? " dr-killer" : ""}`);
    const name = el("span", "dr-name", s.name);
    name.style.color = s.color;
    const bar = el("span", "dr-bar");
    const fill = el("i");
    fill.style.width = `${Math.round(Math.max(0.04, total ? s.damage / total : 0) * 100)}%`;
    fill.style.background = s.color;
    bar.append(fill);
    row.append(name, el("span", "dr-weapon", s.weaponName), bar, el("b", "dr-dmg", String(s.damage)), el("small", "dr-hits", `${s.hits} hit${s.hits === 1 ? "" : "s"}${s.heads ? ` · ${s.heads} head` : ""}`));
    rows.append(row);
  }
  const foot = el("small", "dr-foot", v.sources.length ? `${total} damage taken in your last ${v.seconds} s` : "No damage recorded in your last seconds");
  box.replaceChildren(head, rows, foot);
  box.classList.remove("dr-in");
  void box.offsetWidth;
  box.classList.add("dr-in");
}
export {
  showDeathRecap
};
