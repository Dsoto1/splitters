const TIP_KEY = "tiletrigger.homeScreenTip";
const DOUBLE_TAP_MS = 350;
function iPhoneInBrowser(ua, standalone2) {
  return /iPhone|iPod/.test(ua) && !standalone2;
}
function standalone() {
  const nav = navigator;
  return nav.standalone === true || typeof matchMedia === "function" && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches);
}
function blockPageZoom(doc = document) {
  const stop = (e) => {
    if (e.cancelable) e.preventDefault();
  };
  const active = { passive: false };
  for (const t of ["gesturestart", "gesturechange", "gestureend"]) doc.addEventListener(t, stop, active);
  doc.addEventListener("dblclick", stop, active);
  doc.addEventListener("touchmove", (e) => e.touches.length > 1 ? stop(e) : void 0, active);
  let last = -1e9;
  doc.addEventListener(
    "touchend",
    (e) => {
      const quick = e.timeStamp - last < DOUBLE_TAP_MS;
      last = e.timeStamp;
      if (!quick || e.touches.length) return;
      const t = e.target;
      if (t?.closest?.("input, textarea, select, [contenteditable]")) return;
      const play = doc.getElementById("touch-ui");
      if (play && !play.hidden) stop(e);
    },
    active
  );
}
function homeScreenTip() {
  try {
    if (localStorage.getItem(TIP_KEY)) return null;
  } catch {
    return null;
  }
  if (!iPhoneInBrowser(navigator.userAgent, standalone())) return null;
  const el = document.createElement("div");
  el.id = "home-tip";
  el.setAttribute("role", "note");
  const text = document.createElement("span");
  text.innerHTML = "For full screen: <b>Share</b> → <b>Add to Home Screen</b>";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "×";
  close.setAttribute("aria-label", "Dismiss");
  close.addEventListener("click", () => {
    try {
      localStorage.setItem(TIP_KEY, "1");
    } catch {
    }
    el.classList.add("gone");
    window.setTimeout(() => el.remove(), 300);
  });
  el.append(text, close);
  document.body.append(el);
  return el;
}
function installPhone() {
  blockPageZoom();
  homeScreenTip();
}
export {
  blockPageZoom,
  homeScreenTip,
  iPhoneInBrowser,
  installPhone
};
