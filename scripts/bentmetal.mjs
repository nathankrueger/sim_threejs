// Does a crash show? Draws the same moment twice, with the chip bending the metal and without, from ahead of the truck, and counts the pixels that differ. Runs in the page, after a crash: tests/road.test.mjs and
// scripts/release-check.mjs. For two hours the shaders that bend were made without the line that lets them, every test was green, and one build went out in which crashes bent nothing (2026-12-31).
export function bentMetal() {
  const a = window.__app, W = a.drive.wreck, c = a.renderer.domElement, o = document.createElement('canvas'), V = a.camera.position.constructor; o.width = 400; o.height = Math.round(400 * c.height / c.width); const g = o.getContext('2d', { willReadFrequently: true });
  a.setView('exterior'); a.camera.position.copy(a.truck.localToWorld(new V(8.6, 2.3, 3.0))); a.orbit.target.copy(a.truck.localToWorld(new V(4.3, 1.0, 0))); a.orbit.update(); a.camera.updateMatrixWorld(true);
  const draw = () => { a.composer.render(0); g.drawImage(c, 0, 0, o.width, o.height); return g.getImageData(0, 0, o.width, o.height).data; }; a.beforeFrame?.(); draw(); const was = W.bent[0], with_ = draw().slice(); W.bent[0] = 0; const without = draw(); W.bent[0] = was;
  let n = 0; for (let i = 0; i < with_.length; i += 4) if (Math.abs(with_[i] - without[i]) + Math.abs(with_[i + 1] - without[i + 1]) + Math.abs(with_[i + 2] - without[i + 2]) > 40) n++; return { on: was, share: +(100 * n / (o.width * o.height)).toFixed(2) };
}
