import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

/**
 * A piece of main.ts as it stands there, for a test: main.ts starts the page, so no test can import it. `cut` takes the
 * piece out of its text as a statement that makes `name`; `uses` is what the piece needs from around it.
 */
export function mainPiece<T>(name: string, cut: (main: string) => string | undefined, uses: Record<string, unknown>): T {
  const piece = cut(readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'));
  if (!piece) throw new Error(`${name} is not in main.ts any more, or not in that form: import it from where it is now`);
  return (new Function(...Object.keys(uses), `${stripTypeScriptTypes(piece)}\nreturn ${name};`) as (...a: unknown[]) => T)(...Object.values(uses));
}

/** A function declared at main.ts's top level. */
export const mainFunction = (name: string) => (main: string): string | undefined => new RegExp(`^function ${name}\\([\\s\\S]*?^}$`, 'm').exec(main)?.[0];
