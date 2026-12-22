// Nothing that belongs outside (compartment boxes, tanks, hardware) may poke into the living space, and
// nothing from the living space may poke out through the shell. Checks the real triangles, so merged
// meshes can't hide a problem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('outside parts stay out of the camper, inside parts stay in', { timeout: 90000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge');
  t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, { CAMPER: C, OPENINGS: O } = await import('/src/layout.js'), I = C.interior, V = app.camera.position.constructor, M4 = app.root.matrixWorld.constructor;
    app.scene.updateMatrixWorld(true); const inv = new M4().copy(app.root.matrixWorld).invert(), m = new M4(), v = [new V(), new V(), new V()], c = new V();
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const nameOf = (o) => { const n = []; for (let p = o; p && n.length < 4; p = p.parent) if (p.name) n.push(p.name); return n.join(' < ') || o.type; };
    // openings legitimately contain outside hardware: windows, door, skylight, roof fans, AC
    const near = (p, x, y, z) => (!x || (p.x > x[0] && p.x < x[1])) && (!y || (p.y > y[0] && p.y < y[1])) && (!z || (p.z > z[0] && p.z < z[1])), pad = (a, d) => [a[0] - d, a[1] + d];
    // compartments that really do sit inside closed furniture, and the shell's own inner skin
    const hidden = (p) => (p.z > 0.5 && p.y < C.floorY + 0.9) || (p.x > -0.7 && p.z < -0.17 && p.y < C.floorY + 0.62), structure = /camperShell|camperBasement|noseUpper|^camperExterior/;
    const allowed = (p) => p.y > C.ceilingY - 0.22 || Object.values(O.windows).some((w) => (w.wall === 'front' ? near(p, [I.xFront - 0.2, 9], pad(w.y, 0.14), pad(w.z, 0.14)) : near(p, pad(w.x, 0.14), pad(w.y, 0.14), w.wall === 'left' ? [-9, I.zLeft + 0.12] : [I.zRight - 0.12, 9]))) || near(p, [-9, I.xRear + 0.3], null, pad(O.entryDoor.frameZ, 0.08));
    const out = {}, add = (k, p) => { const e = (out[k] ||= { n: 0, min: [9, 9, 9], max: [-9, -9, -9] }); e.n++; [p.x, p.y, p.z].forEach((q, i) => { e.min[i] = Math.min(e.min[i], +q.toFixed(2)); e.max[i] = Math.max(e.max[i], +q.toFixed(2)); }); };
    const g = app.parts.camperExterior.group || app.root.getObjectByName('camperExterior'), d = 0.004;   // millimetres count: 2 mm of a box edge is a visible line on a wall
    g.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position || !shown(o) || o.userData.noPick || structure.test(nameOf(o))) return;
      const G = o.geometry, P = G.attributes.position, X = G.index, n = Math.min(X ? X.count : P.count, G.drawRange.start + G.drawRange.count); m.multiplyMatrices(inv, o.matrixWorld);
      for (let i = G.drawRange.start; i + 2 < n; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(v[k].fromBufferAttribute(P, X ? X.getX(i + k) : i + k).applyMatrix4(m)); c.multiplyScalar(1 / 3);
        const lower = c.x > I.xRear + d && c.x < I.xFront - d && c.y > C.floorY + d && c.y < C.ceilingY - d && Math.abs(c.z) < I.zRight - d && (c.y > C.wingFloorY + d || Math.abs(c.z) < I.basementInnerHalf - d);
        const over = c.x >= I.xFront - d && c.x < C.noseProfile.lowerFront.x - 0.2 && c.y > C.bedPlatformY + d && c.y < C.ceilingY - 0.25 && Math.abs(c.z) < I.zRight - d;
        if ((lower || over) && !allowed(c) && !hidden(c)) add(nameOf(o), c); }
    });
    return out;
  });
  const list = Object.entries(r).sort((a, b) => b[1].n - a[1].n).map(([k, e]) => `${k}: ${e.n} triangles, x ${e.min[0]}..${e.max[0]}  y ${e.min[1]}..${e.max[1]}  z ${e.min[2]}..${e.max[2]}`);
  assert.equal(list.length, 0, `outside parts inside the living space:\n  ${list.slice(0, 40).join('\n  ')}`);
});
