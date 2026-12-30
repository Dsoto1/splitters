/**
 * What each gun's files hold, a name by gun (assetFolders.ts gunNames), as the build found them: 160 guns, 4 kB. Only
 * modelUrl.ts and what is itself fetched on demand may import this, so that it isn't in the menu's first download.
 */
export const GUN_NAMES: Readonly<Record<string, string>> = typeof __GUN_NAMES__ === 'object' ? __GUN_NAMES__ : {};
