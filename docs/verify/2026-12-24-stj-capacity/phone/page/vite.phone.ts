// The game's build for the phone test's private page (docs/verify/2026-12-24-stj-capacity/phone): the same code and the same order of
// loading, with every address relative (the page doesn't lie at the top of its host), one style sheet with its fonts inside.
import { mergeConfig } from 'vite';
import base from './vite.config.ts';

export default mergeConfig(base, { base: './', build: { modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 4_000_000 } });
