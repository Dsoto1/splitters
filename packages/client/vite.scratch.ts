import { mergeConfig } from 'vite';
import base from './vite.config.ts';
export default mergeConfig(base as object, { cacheDir: process.env.STUDIO + '/vite-cache', server: { host: '127.0.0.1', port: Number(process.env.PPORT), strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
