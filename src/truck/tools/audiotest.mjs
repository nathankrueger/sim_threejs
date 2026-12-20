// Headless check of the diesel voice (worklet or ?dieselFallback): levels per state.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
const qs = process.argv[2] || 'only=truck&dieselFallback';
const LAN = process.env.LAN;   // e.g. LAN=192.168.1.130 → plain-http insecure context (no AudioWorklet), like a phone/laptop on the LAN
const server = await createServer({ server: { port: 0, host: LAN ? '0.0.0.0' : '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('console', (m) => { const t = m.text(); if (t.includes('[diesel]') || m.type() === 'error') console.log(`[${m.type()}] ${t}`); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
const base = LAN ? `http://${LAN}:${server.httpServer.address().port}/` : server.resolvedUrls.local[0];
await page.goto(`${base}?nohud&q=low&noao&nobloom&${qs}`, { waitUntil: 'load' });
console.log('isSecureContext:', await page.evaluate(() => isSecureContext), ' audioWorklet API:', await page.evaluate(() => typeof AudioWorkletNode !== 'undefined'));
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
const extra = process.env.EVAL ? await page.evaluate(process.env.EVAL) : null; if (extra) console.log(extra);
console.log(await page.evaluate(async () => {
  const { resumeAudio, audioCtx } = await import('/src/core/audio.js'); resumeAudio();
  const d = window.__app.parts.truck.controls.diesel; await d.ensure();
  const ctx = audioCtx();
  const meas = async (label) => {
    const r = [];
    for (const src of [d.bay, d.ex]) {
      const an = ctx.createAnalyser(); an.fftSize = 4096; src.input.connect(an);
      // drive the engine state machine at 30 Hz regardless of how slowly the (software) renderer runs
      const C = window.__app.parts.truck.controls, end = performance.now() + +(window.__measWait || 800);
      while (performance.now() < end) { C.update(1 / 30); await new Promise((res) => setTimeout(res, 33)); }
      const b = new Float32Array(an.fftSize); an.getFloatTimeDomainData(b);
      let s = 0; for (const v of b) s += v * v; r.push(Math.sqrt(s / b.length).toFixed(4)); src.input.disconnect(an);
    }
    return `${label.padEnd(10)} bay ${r[0]}  exhaust ${r[1]}`;
  };
  const out = [`mode=${d.mode} ctx=${ctx.state} sr=${ctx.sampleRate}`];
  const E = window.__app.parts.truck.controls.engine;
  E.state = 'cranking'; E.t = 0; E.rpm = 200; out.push(await meas('crank'));
  E.state = 'running'; E.catchT = 5; E.rpm = 690; E.thrTarget = 0; out.push(await meas('idle'));
  E.rpm = 1700; E.throttle = 0.55; E.thrTarget = 0.55; E.boost = 0.4; out.push(await meas('1700rpm'));
  E.rpm = 3000; E.throttle = 0.9; E.thrTarget = 0.9; E.boost = 0.85; out.push(await meas('3000rpm'));
  E.state = 'off'; E.rpm = 0; E.thrTarget = 0; E.throttle = 0; out.push(await meas('off'));
  return out.join('\n');
}));
await browser.close(); await server.close();
