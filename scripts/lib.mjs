// What nearly every script here begins with: Chrome on the real graphics chip, and the page to look at, from the sources or as a finished build. (release-check.mjs keeps its own: it decides what goes
// live, and nothing done for the others may change it.)
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const GPU = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl'];
/** for measuring: pictures as quick as they come, not sixty a second */
export const UNHURRIED = ['--disable-frame-rate-limit', '--disable-gpu-vsync'];
export const chrome = (...more) => chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: [...GPU, ...more] });

/** the sources, as `npm run dev` serves them: { url, close() } */
export async function fromSources({ logLevel = 'error' } = {}) {
  const { createServer } = await import('vite'), server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel }); await server.listen();
  return { url: server.resolvedUrls.local[0], close: () => server.close() };
}

/** a finished build, served like the real thing (serve.py): { url, port, close() }. Waits until the server says that it stands. (Scripts slept for 0.6 s and took any port: was it taken, the server
 *  ended without a word, and what was measured was whatever build stood there) */
export async function fromBuild(dir) {
  for (let tries = 0; tries < 5; tries++) {
    const port = 20000 + Math.floor(Math.random() * 20000), p = spawn('python3', [new URL('serve.py', import.meta.url).pathname, String(port), path.resolve(dir), '--bind', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'ignore'] });
    const stands = await new Promise((ok) => { p.stdout.once('data', () => ok(true)); p.once('exit', () => ok(false)); }); if (stands) return { url: `http://127.0.0.1:${port}/`, port, close: () => p.kill() };
  }
  throw new Error('no server for ' + dir);
}
