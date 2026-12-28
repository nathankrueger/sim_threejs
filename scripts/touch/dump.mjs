// All finished shapes of the rig into one file, for scripts/touch.mjs and tests/touch.test.mjs: every mesh with its place, its shape stored once, and for every
// actuator what stands elsewhere, looks different or appears when it is at its other end. The counting is done in node on that file, so it can be repeated quickly.
import fs from 'node:fs';

/** page: the rig, opened with ?nomerge=all&nobatch (tests/rig.mjs). Writes `out`, returns its size in MB. */
export async function dumpRig(page, out, { poses = true } = {}) {
  const dl = page.waitForEvent('download', { timeout: 280000 }); dl.catch(() => {});
  const said = page.evaluate(async (poses) => {
    const app = window.__app, root = app.root, { allActuators } = await import('/src/core/anim.js'), M4 = root.matrixWorld.constructor, inv = new M4(), m = new M4(), mi = new M4(), parts = []; let at = 0;
    const put = (A) => { const e = [A.constructor.name, A.length, at]; parts.push(new Uint8Array(A.buffer.slice(A.byteOffset, A.byteOffset + A.byteLength))); at += A.byteLength; const pad = (4 - at % 4) % 4; if (pad) { parts.push(new Uint8Array(pad)); at += pad; } return e; };
    app.composer.render = () => {};      // the page goes on working, without a picture: much quicker
    const frame = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 400); });
    const settle = async () => { await frame(); root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert(); };
    const shown = (o) => { for (let p = o; p && p !== root.parent; p = p.parent) if (!p.visible && !p.userData.holds) return false; return true; };
    const geos = [], known = new Map(), shape = (g) => {      // a shape as it is right now; the same one is stored once
      const P = g.attributes.position, key = `${g.uuid}|${P.version}|${P.data?.version ?? 0}|${g.drawRange.start}|${g.drawRange.count}`; if (known.has(key)) return known.get(key);
      const pos = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); }
      const X = g.index, n = Math.min(X ? X.count : P.count, g.drawRange.start + g.drawRange.count), ix = new Uint32Array(Math.max(0, Math.floor((n - g.drawRange.start) / 3) * 3)); for (let i = 0; i < ix.length; i++) ix[i] = X ? X.getX(g.drawRange.start + i) : g.drawRange.start + i;
      const id = geos.push({ pos: put(pos), ix: put(ix) }) - 1; known.set(key, id); return id; };
    const copies = (o) => (o.isInstancedMesh ? Array.from({ length: o.count }, (_, c) => { o.getMatrixAt(c, mi); return mi.elements.slice(); }) : null), copy = (o) => { if (!o.isInstancedMesh) return 0; let h = o.count; const A = o.instanceMatrix.array; for (let i = 0; i < o.count * 16; i++) h = (Math.imul(h, 31) + Math.round(A[i] * 1e5)) | 0; return h; };      // copies of one shape move without the mesh itself moving: an awning's arms
    const place = (o) => m.multiplyMatrices(inv, o.matrixWorld).elements.slice(), pathOf = (o) => { const n = []; for (let p = o; p && p !== root; p = p.parent) n.push(p.name || ''); return n; };
    const controlOf = (o) => { for (let p = o; p && p !== root; p = p.parent) { if (p.userData.interactable) return p.userData.interactable.id; if (p.userData.entry) return p.userData.entry.id; } return null; };
    // several goes: some parts find their place only in the first pictures
    await settle(); await settle();
    const meshes = [], objs = [];
    root.traverse((o) => { if (!o.isMesh || !o.geometry?.attributes?.position || o.userData.twin) return; const mats = [o.material].flat(), a = mats[0]; if (!a) return;
      const inst = copies(o);
      objs.push(o); meshes.push({ path: pathOf(o), geo: shape(o.geometry), m: place(o), inst, shown: shown(o), control: controlOf(o), noPick: !!o.userData.noPick, why: o.userData.touch || null, kind: o.geometry.type,
        mat: { name: a.name || '', type: a.type, color: a.color?.getHexString?.() || '', visible: mats.some((q) => q.visible !== false && q.colorWrite !== false), transparent: !!a.transparent, opacity: a.opacity, add: a.blending === 2, transmission: a.transmission || 0, side: a.side, cut: !!a.userData?.cutMat, planes: a.clippingPlanes?.length || 0, depthWrite: a.depthWrite, map: !!a.map, offset: a.polygonOffset ? a.polygonOffsetFactor || a.polygonOffsetUnits : 0 } }); });
    // ---- every actuator at its other end, one after another
    const sums = new Map(), sum = (o) => { const P = o.geometry.attributes.position, A = P.data?.array || P.array, key = `${P.version}|${P.data?.version ?? 0}`, had = sums.get(P); if (had?.key === key) return had.h; let h = A.length; for (let i = 0; i < A.length; i++) h = (Math.imul(h, 31) + Math.round(A[i] * 1e6)) | 0; sums.set(P, { key, h }); return h; };      // the shape in one number: cloth is written anew and may be the same again
    const state = (o) => [sum(o), o.geometry.drawRange.start, o.geometry.drawRange.count, o.geometry.index?.count, shown(o), copy(o)], rest = objs.map((o, i) => [meshes[i].m, state(o)]), list = [];
    const changes = () => { const out = []; objs.forEach((o, i) => { const e = place(o), [r, s] = rest[i], t = state(o), moved = e.some((v, k) => Math.abs(v - r[k]) > 2e-6), other = t[0] !== s[0] || t[1] !== s[1] || t[2] !== s[2] || t[3] !== s[3], seen = t[4] !== s[4], other2 = t[5] !== s[5]; if (moved || other || seen || other2) out.push({ i, ...(other2 ? { inst: copies(o) } : {}), ...(moved ? { m: e } : {}), ...(other ? { geo: shape(o.geometry) } : {}), ...(seen ? { shown: t[4] } : {}) }); }); return out; };
    const idle = new Set(changes().map((c) => c.i));      // what moves by itself (needles, flames, a clock's hands)
    const again = new Set(); if (poses) for (const a of allActuators()) {
      const was = a.raw, to = was > 0.5 ? 0 : 1; try { a.set(to, { instant: true }); } catch (e) { list.push({ name: '?', error: e.message, ch: [] }); continue; }
      await settle(); const ch = changes().filter((c) => !idle.has(c.i)), n = {}; for (const c of ch) { const k = meshes[c.i].control || meshes[c.i].path.filter(Boolean).slice(-2, -1)[0] || '?'; n[k] = (n[k] || 0) + 1; }
      list.push({ name: Object.entries(n).sort((p, q) => q[1] - p[1])[0]?.[0] || '(nothing moves)', to, ch }); try { a.set(was, { instant: true }); } catch { /* reported above */ } await settle();
      for (const { i } of changes()) { rest[i] = [place(objs[i]), state(objs[i])]; if (again.has(i)) idle.add(i); again.add(i); }      // cloth does not come back to the bit
    }
    // openings cut into the shell while drawing (exterior/util.js)
    let cuts = []; try { cuts = (await import('/src/camper/exterior/util.js')).cutList.map(({ name, center, half, r, axis }) => ({ name, center, half, r, axis })); } catch { /* no camper */ }
    const h = new TextEncoder().encode(JSON.stringify({ geos, meshes, poses: list, cuts, idle: [...idle] })), n = new Uint32Array([h.length]), fill = new Uint8Array((4 - h.length % 4) % 4), u = document.createElement('a');
    u.href = URL.createObjectURL(new Blob([n, h, fill, ...parts])); u.download = 'touch.bin'; u.click(); return { meshes: meshes.length, geos: geos.length, poses: list.length };
  }, poses);
  await (await dl).saveAs(out); return { ...(await said), mb: +(fs.statSync(out).size / 1e6).toFixed(1) };
}

/** The file back again: { geos: [{pos, ix}], meshes, poses, cuts } */
export function readDump(file) {
  const b = fs.readFileSync(file), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), n = new Uint32Array(ab, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))), base = 4 + n + (4 - n % 4) % 4, T = { Float32Array, Uint32Array }, get = ([t, len, at]) => new T[t](ab, base + at, len);
  head.geos = head.geos.map((g) => ({ pos: get(g.pos), ix: get(g.ix) })); return head;
}
