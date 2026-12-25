// For ../drive.mjs --init: a store like the private page's own, kept in this browser under "kept/…", with the service's limit on a document's size.
// drive.mjs writes what it kept to <shots>/kept.txt, as results.mjs reads it.
if (window.top === window) window.claude = { use: async (what) => what !== 'db' ? null : { doc: (p) => ({ set: async (d) => { const t = JSON.stringify(d); if (t.length > 256 * 1024) throw Object.assign(new Error('too large'), { code: 'invalid_argument' }); localStorage.setItem('kept/' + p, t); } }) } };
