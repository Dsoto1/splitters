// Runs first in the game's own page (game/play.html): the game asks for its models and pictures by their usual addresses, and gets them
// from what the page around it has already loaded (run.js keeps them under the same names). Everything else is asked for as always.
(() => {
  const { files, asks } = parent.phone;
  const home = new URL('.', location.href);
  /** One of the game's own files under this address: { blob, url }; 'none' for a sound (there are none here); null for anything else. */
  const mine = (address) => {
    let u;
    try { u = new URL(address, document.baseURI); } catch { return null; }
    if (u.origin !== home.origin || !u.pathname.startsWith(home.pathname)) return null;
    const name = decodeURIComponent(u.pathname.slice(home.pathname.length));
    asks.count++;
    const f = files.get(name);
    if (f) return f;
    if (/\.(ogg|mp3|m4a|wav)$/.test(name)) return 'none';
    if (files.size) asks.missing.add(name);
    return null;
  };

  const realFetch = window.fetch.bind(window);
  window.fetch = (what, how) => {
    const f = mine(typeof what === 'string' ? what : what?.url ?? String(what));
    if (!f) return realFetch(what, how);
    return Promise.resolve(f === 'none' ? new Response(null, { status: 404 }) : new Response(f.blob, { headers: { 'Content-Type': f.blob.type, 'Content-Length': String(f.blob.size) } }));
  };

  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, address, ...rest) {
    const f = mine(address);
    return open.call(this, method, f?.url ?? address, ...rest);
  };

  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    ...src,
    set(address) {
      const f = mine(address);
      // (An address of this page's own needs no permission from another host, and some browsers trip over being asked for one.)
      if (f?.url) this.removeAttribute('crossorigin');
      src.set.call(this, f?.url ?? address);
    },
  });
  window.PHONE = parent.phone.step;
})();
