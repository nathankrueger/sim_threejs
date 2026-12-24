// Pictures of findings, each from where a visitor would see it best, on one sheet (scripts/touch.mjs look): judging is done with the eyes, the numbers only say where to look.
import { openRig } from '../../tests/rig.mjs';

/** shots: [{ name, eye, at, size, hide: [mesh numbers], show: [mesh numbers] }] · js: run in the page before each picture (gets app) */
export async function sheet(shots, out, { cols = 4, side = 420, qs = '&q=high', js = '', mark = false } = {}) {
  const rig = await openRig(`${qs}&nomerge=all&nobatch&nosplit&nocull`, { width: side, height: side }, 300000), { page } = rig;
  try { await page.waitForFunction(() => window.__photoReady && window.__giReady, null, { timeout: 200000 });
    const cells = [];
    for (const s of shots) {
      const said = await page.evaluate(async ({ s, js, mark }) => {
        const app = window.__app, root = app.root, V = app.camera.position.constructor; if (!window.__list) { window.__list = []; root.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position && !o.userData.twin && [o.material].flat()[0]) window.__list.push(o); }); app.setTimeOfDay(0.5); window.__off = new Map(); }
        for (const [o, l] of window.__off) o.layers.mask = l; window.__off.clear(); for (const i of s.hide || []) { const o = window.__list[i]; if (o && !window.__off.has(o)) { window.__off.set(o, o.layers.mask); o.layers.mask = 0; } }      // not `visible`: that would take the parts along that hang on it
        if (js) await new Function('app', `return (async () => { ${js} })()`)(app);
        // from the same place, but through a lens that shows the part and a little of what is round it
        const eye = new V(...s.eye), t = new V(...s.at); app.setMode('seat', { pos: s.eye, target: s.at }); app.zoom = Math.max(0.7, Math.tan(27.5 * Math.PI / 180) / (Math.max(0.02, s.size) * 0.75 / eye.distanceTo(t))); app._applyFov(); return (window.__list[s.show?.[0]] || {}).name;
      }, { s, js, mark }); void said;
      await page.waitForTimeout(1300);
      cells.push((await page.screenshot({ type: 'jpeg', quality: 88 })).toString('base64'));
    }
    const html = `<body style="margin:0;background:#222;font:13px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},${side}px);gap:4px">${cells.map((c, i) => `<div><img src="data:image/jpeg;base64,${c}" width=${side}><div style="height:32px;overflow:hidden">${shots[i].name.replace(/</g, '&lt;')}</div></div>`).join('')}</div>`;
    await page.setViewportSize({ width: cols * (side + 4), height: Math.ceil(shots.length / cols) * (side + 40) }); await page.goto('about:blank'); await page.setContent(html); await page.screenshot({ path: out, type: 'jpeg', quality: 88 }); console.log(out, rig.errors.slice(0, 3));
  } finally { await rig.close(); }
}
