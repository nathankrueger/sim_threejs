// Drag a sideways strip with the mouse as you would with a finger: grab anywhere, also on its buttons, pull, and let it glide.
// A press that moves less than 6 px is still a click. Touch screens keep their own native scrolling.
export function dragScroll(el) {
  let from = null, moved = false, v = 0, last = 0, glide = 0;
  const stop = () => { cancelAnimationFrame(glide); glide = 0; };
  el.classList.add('drag-x');
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.button !== 0) return; stop(); from = { x: e.clientX, left: el.scrollLeft, id: e.pointerId }; moved = false; v = 0; last = e.timeStamp; });
  window.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.x; if (!moved && Math.abs(dx) < 6) return;
    if (!moved) { moved = true; el.classList.add('dragging'); }
    const to = from.left - dx, dt = Math.max(1, e.timeStamp - last); v = 0.7 * v + 0.3 * (to - el.scrollLeft) / dt; last = e.timeStamp; el.scrollLeft = to; e.preventDefault();
  });
  const end = (e) => {
    if (!from || (e.pointerId !== undefined && e.pointerId !== from.id)) return; from = null; el.classList.remove('dragging');
    if (!moved) return; if (e.timeStamp - last > 90) v = 0;                      // held still before letting go: no glide
    let t0 = performance.now(), pos = el.scrollLeft; const run = (t) => { const dt = Math.min(40, t - t0); t0 = t; pos += v * dt; v *= Math.exp(-dt / 260); el.scrollLeft = pos; if (Math.abs(v) > 0.02) glide = requestAnimationFrame(run); }; if (Math.abs(v) > 0.05) glide = requestAnimationFrame(run);
  };
  window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  el.addEventListener('click', (e) => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true);      // the release after a drag must not press a button
  el.addEventListener('dragstart', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => { stop(); if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { el.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
}
