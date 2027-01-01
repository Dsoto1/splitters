/** The client version from package.json (vite.config.ts `define`). */
declare const __APP_VERSION__: string;
/** The build's asset version: the git commit it was built from (vite.config.ts `define`). */
declare const __ASSET_VERSION__: string;
/** What each folder of public/ holds, a name that changes only when something in it does (assetFolders.ts). */
declare const __ASSET_FOLDERS__: Readonly<Record<string, string>>;
/** What each gun's files hold, a name by gun (assetFolders.ts gunNames). */
declare const __GUN_NAMES__: Readonly<Record<string, string>>;
