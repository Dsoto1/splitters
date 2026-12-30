import { versioned } from '../assetUrl.ts';

/** Where the models lie that a path is given for from there (guns, vehicles, pickups, …). */
export const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

/**
 * The address of the model at `path` under MODEL_BASE. A gun's carries what that gun's files hold (gunNames.ts): the guns lie in one
 * folder, and with the folder's version, as everything else has it (assetUrl.ts), an update that changed one gun made a player
 * fetch all the guns of their match again, 31 MB. A gun without a name (a build with uncommitted files) has the folder's.
 */
export function gunUrl(path: string, names: Readonly<Record<string, string>>): string {
  const gun = /^guns\/([^./]+)\.[^/]*$/.exec(path)?.[1];
  const url = `${MODEL_BASE}${path}`;
  // (With a `t`, as a folder's: nobody takes it for a commit.)
  return gun && Object.hasOwn(names, gun) ? `${url}?v=t${names[gun]}` : versioned(url);
}

let names: Readonly<Record<string, string>> | null = null;
let asking: Promise<Readonly<Record<string, string>>> | null = null;

/**
 * The same for whoever is in the menu's first download: the names come with the first gun asked for. An old page left open
 * over an update may find them gone from the site: its guns then have the folder's version, as they had before there were names.
 */
export function modelUrl(path: string): string | Promise<string> {
  if (names || !path.startsWith('guns/')) return gunUrl(path, names ?? {});
  asking ??= import('./gunNames.ts').then(
    (m) => (names = m.GUN_NAMES),
    () => (names = {}),
  );
  return asking.then((n) => gunUrl(path, n));
}
