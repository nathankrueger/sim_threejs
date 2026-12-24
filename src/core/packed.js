// How the packed downloads are laid out. Shared by the page and by scripts/pack.mjs, so both always agree; no browser or three.js needed here.

/** the 8-bit forest photo holds 0…RANGE; anything brighter comes as exact HDR pixels in the .hi file */
export const RANGE = 6;

/** which light goes in which file: [volume, basis] pairs. "open" is the daylight, all that is needed to show the first picture */
export function giOrder(meta, part) {
  const out = []; meta.volumes.forEach((v, i) => v.bases.forEach((id, j) => { if ((id === 'day' || id === 'sky') === (part === 'open')) out.push([i, j]); })); return out;
}

/** Walks the 12 planes of one basis in the order they are stored and guesses each number from those before it: the middle one of the three
 *  neighbours (left, below, in front), red and blue moved along with green. Only the difference is stored; it is small, so it packs well. */
export function giPredict([nx, ny, nz], q, each) {
  const np = nx * ny * nz, Y = nx, Z = nx * ny;
  for (const c of [4, 5, 6, 7, 0, 1, 2, 3, 8, 9, 10, 11]) {
    const o = c * np, g = c >= 4 && c < 8 ? -1 : (4 + (c & 3)) * np;
    for (let n = 0; n < np; n++) {
      const p = o + n; let guess;
      if (!n) guess = 0x8000;
      else if (g < 0) {
        const a = q[p - 1]; if (n < Z) guess = a; else { const b = q[p - Y], d = q[p - Z]; guess = Math.max(Math.min(a, b), Math.min(Math.max(a, b), d)); }
      } else {
        const gi = q[g + n], a = q[p - 1] + gi - q[g + n - 1]; if (n < Z) guess = a; else { const b = q[p - Y] + gi - q[g + n - Y], d = q[p - Z] + gi - q[g + n - Z]; guess = Math.max(Math.min(a, b), Math.min(Math.max(a, b), d)); }
      }
      each(p, guess);
    }
  }
}

/** one file of the baked light → half floats per [volume, basis], 12 per probe, bit for bit what the bake wrote */
export function* giUnpack(meta, part, bytes) {
  let off = 0;
  for (const [i, j] of giOrder(meta, part)) {
    const dims = meta.volumes[i].dims, np = dims[0] * dims[1] * dims[2], n = np * 12, lo = off, hi = off + n, q = new Uint16Array(n), out = new Uint16Array(n); let k = 0; off += n * 2;
    giPredict(dims, q, (p, guess) => { const z = bytes[lo + k] | (bytes[hi + k] << 8); k++; q[p] = guess + ((z >> 1) ^ -(z & 1)); });
    for (let c = 0; c < 12; c++) for (let m = 0, p = c * np; m < np; m++, p++) { const x = q[p]; out[m * 12 + c] = x >= 0x8000 ? x - 0x8000 : 0x8000 | (0x8000 - x); }
    yield { volume: i, basis: j, half: out };
  }
}
