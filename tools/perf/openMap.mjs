// MapMaker's File → Open for the measuring tools, in one place. The file buttons are the File menu's items (MapMaker 2a),
// hidden until the menu is open: a tool that clicked "Open…" straight away waited 30 s and stopped (GPT's audit, E07).

/**
 * Open the map the Open dialog lists as `name`, and wait until MapMaker has it. Resolves to the opened map's name and the
 * milliseconds from the click on its row. Throws, saying what it found, when the list has no such map or another opened:
 * a measurement of the wrong map must not look like one of the right one.
 */
export async function openInMapMaker(page, name, { listMs = 60000, openMs = 300000 } = {}) {
  if ((await page.getAttribute('#ed-file-btn', 'aria-expanded')) !== 'true') await page.click('#ed-file-btn');
  await page.click('#ed-open');
  const rows = page.locator('#ed-library li > button:first-of-type');
  await rows.first().waitFor({ timeout: listMs });
  // A row says the map's name, then what it is on a line of its own.
  const labels = await rows.evaluateAll((all) => all.map((b) => (b.firstChild?.textContent ?? '').trim()));
  const at = rowOf(labels, name);
  if (at < 0) throw new Error(`MapMaker's Open dialog lists no map "${name}". It has: ${labels.join(', ')}`);
  const before = await page.evaluate(() => window.__editor.doc.metadata.id);
  const t0 = Date.now();
  await rows.nth(at).click();
  await page.waitForFunction((id) => window.__editor.doc.metadata.id !== id, before, { timeout: openMs });
  const ms = Date.now() - t0;
  const opened = await page.evaluate(() => window.__editor.doc.metadata.name);
  if (!isMap(opened, labels[at])) throw new Error(`asked MapMaker for "${name}", and "${opened}" opened`);
  return { name: opened, ms };
}

const plain = (s) => s.trim().toLowerCase();

/** Which row of the dialog is the map `name`: the one called just that, else the only one with it in its name; -1 for none. */
export function rowOf(labels, name) {
  const want = plain(name);
  const same = labels.findIndex((l) => plain(l) === want);
  if (same >= 0) return same;
  const near = labels.flatMap((l, i) => (plain(l).includes(want) ? [i] : []));
  return near.length === 1 ? near[0] : -1;
}

/** Whether what opened is the map a row named: the map itself, or the remix everyone but the owner gets ("Canyon Remix" of Rockfall Canyon). */
export function isMap(opened, label) {
  const name = plain(opened).replace(/ remix$/, '');
  return !!name && plain(label).includes(name);
}
