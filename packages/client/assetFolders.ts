import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

/**
 * What each folder of public/ holds, as git names it (the id of its tree): the same name for as long as nothing in the
 * folder changes. The build puts it into the files' addresses (src/assetUrl.ts), so an update makes players fetch the
 * folders it changed and nothing else. Empty without git, or with files there that aren't committed as they stand (git's
 * name wouldn't be theirs; ones .gitignore hides count too, since the build ships them): every file then has the
 * build's version, new with every build.
 */
export function assetFolders(publicDir: string): Record<string, string> {
  return fromGit(publicDir, (git) => {
    const out: Record<string, string> = {};
    for (const line of git('ls-tree', '-r', '-d', 'HEAD', '.').split('\n')) {
      // (Not the folder itself and those above it, which git lists too: `./`, `../`.)
      const m = /^\d+ tree ([0-9a-f]{40,64})\t([^.].*)$/.exec(line);
      if (m) out[m[2]!] = m[1]!.slice(0, 10);
    }
    return out;
  });
}

/**
 * The same for each gun in public/models/guns, by its file's name up to the first dot: all its levels of detail together
 * (`ak.glb`, `ak.high.glb`), so an update makes players fetch the guns it changed, not all in the folder (src/content/modelUrl.ts).
 */
export function gunNames(publicDir: string): Record<string, string> {
  return fromGit(publicDir, (git) => {
    const files = new Map<string, string[]>();
    for (const line of git('ls-tree', 'HEAD', 'models/guns/').split('\n')) {
      const m = /^\d+ blob ([0-9a-f]{40,64})\t(?:.*\/)?(([^./]+)\.[^/]*)$/.exec(line);
      if (m) files.set(m[3]!, [...(files.get(m[3]!) ?? []), `${m[2]} ${m[1]}`]);
    }
    return Object.fromEntries([...files].map(([gun, of]) => [gun, createHash('sha256').update(of.sort().join('\n')).digest('hex').slice(0, 6)]));
  });
}

/** What `read` finds with git in `publicDir`; nothing without git, or with files there that aren't committed as they stand. */
function fromGit(publicDir: string, read: (git: (...args: string[]) => string) => Record<string, string>): Record<string, string> {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: publicDir, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString();
  try {
    return git('status', '--porcelain', '--ignored', '--', '.').trim() ? {} : read(git);
  } catch {
    return {};
  }
}
