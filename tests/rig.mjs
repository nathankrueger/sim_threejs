// Shared helper: the real rig (all three parts, real colliders) in headless Chrome, no rendering loop.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

/** qs: extra query (later wins); viewport for tests that look at pixels (dpr: pixels of the screen per pixel of the page); patience: how long to wait for the rig (ms; PATIENCE=120000 on a very busy computer);
 *  before, given: runs in the page before anything else, with `given`. The buttons and lists over the picture are left out unless qs has &hud */
export async function openRig(qs = '&nophoto&nogi&noprobe&nomirror&noao&q=low', viewport = { width: 320, height: 200 }, patience = +(process.env.PATIENCE || 110000), before = null, given = undefined) {
  const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'silent' });
  await server.listen();
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'] }).catch(async (e) => { await server.close(); throw e; });
  const { dpr = 1, ...size } = viewport, page = await browser.newPage({ viewport: size, deviceScaleFactor: dpr });
  const errors = [], logs = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
  if (before) await page.addInitScript(before, given); const bare = /&hud\b/.test(qs) ? '?hud' : '?nohud';
  try { await page.goto(server.resolvedUrls.local[0] + bare + qs, { waitUntil: 'load' }); await page.waitForFunction(() => window.__ready === true, null, { timeout: patience }); } catch (e) { await browser.close(); await server.close(); throw e; }      // or the suite hangs until it is stopped, with its browser
  const want = new URLSearchParams(qs).get('only')?.split(',') || ['truck', 'camperExterior', 'camperInterior'], parts = await page.evaluate((w) => w.filter((k) => !window.__app.parts[k]), want);
  if (parts.length) { await browser.close(); await server.close(); throw new Error(`these parts of the rig failed to build, so walking can't be tested: ${parts.join(', ')}\n${logs.join('\n')}`); }
  return { page, errors, close: async () => { await browser.close(); await server.close(); } };
}
