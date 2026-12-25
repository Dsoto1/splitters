import { execFileSync } from 'node:child_process';

/**
 * What each folder of public/ holds, as git names it (the id of its tree): the same name for as long as nothing in the
 * folder changes. The build puts it into the files' addresses (src/assetUrl.ts), so an update makes players fetch the
 * folders it changed and nothing else. Empty without git, or with files there that aren't committed as they stand (git's
 * name wouldn't be theirs; ones .gitignore hides count too, since the build ships them): every file then has the
 * build's version, new with every build.
 */
export function assetFolders(publicDir: string): Record<string, string> {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: publicDir, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString();
  try {
    if (git('status', '--porcelain', '--ignored', '--', '.').trim()) return {};
    const out: Record<string, string> = {};
    for (const line of git('ls-tree', '-r', '-d', 'HEAD', '.').split('\n')) {
      // (Not the folder itself and those above it, which git lists too: `./`, `../`.)
      const m = /^\d+ tree ([0-9a-f]{40,64})\t([^.].*)$/.exec(line);
      if (m) out[m[2]!] = m[1]!.slice(0, 10);
    }
    return out;
  } catch {
    return {};
  }
}
