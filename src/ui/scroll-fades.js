// Scroll-edge fades, the same rule as pycatalog's webapp (js/scroll-fades.js + css/fades.css): a mask
// dissolves the content itself at an edge, only while there is more past that edge.
const SLACK_Y = 4, SLACK_X = 1;   // px: a sub-pixel remainder is not "more"

export function updateFades(el, axis = 'y') {
  el.classList.add('scroll-fades');
  const y = axis !== 'x', x = axis !== 'y';
  el.classList.toggle('fade-top', y && el.scrollTop > SLACK_Y);
  el.classList.toggle('fade-bottom', y && el.scrollTop + el.clientHeight < el.scrollHeight - SLACK_Y);
  el.classList.toggle('fade-left', x && el.scrollLeft > SLACK_X);
  el.classList.toggle('fade-right', x && el.scrollLeft + el.clientWidth < el.scrollWidth - SLACK_X);
}

/** Keep el's fades current: on scroll at once; at most once a frame when it or its content changes size. */
export function watchFades(el, axis = 'y') {
  const update = () => updateFades(el, axis);
  let queued = false;
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
  el.addEventListener('scroll', update, { passive: true });
  if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(soon); ro.observe(el); for (const kid of el.children) ro.observe(kid); }
  if (typeof MutationObserver !== 'undefined') new MutationObserver(soon).observe(el, { childList: true, subtree: true });
  soon();
  return update;
}
