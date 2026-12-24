// Small, fast, tileable gradient noise + helpers for procedural textures.

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/** Periodic 2D gradient noise in [-1,1]. period = lattice cells per tile (x,y). */
export function makeNoise(seed = 1) {
  const r = rng(seed);
  const N = 256;
  const perm = new Uint16Array(N * 2);
  const gx = new Float32Array(N), gy = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    perm[i] = i;
    const a = r() * Math.PI * 2;
    gx[i] = Math.cos(a); gy[i] = Math.sin(a);
  }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < N; i++) perm[N + i] = perm[i];
  return function noise(x, y, px = 256, py = 256) {      // written out: this runs ten million times while loading
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, xg = xf - 1, yg = yf - 1;
    const x0 = xi >= 0 && xi < px ? xi : ((xi % px) + px) % px, y0 = yi >= 0 && yi < py ? yi : ((yi % py) + py) % py;
    const x1 = x0 + 1 < px ? x0 + 1 : (x0 + 1) % px, y1 = y0 + 1 < py ? y0 + 1 : (y0 + 1) % py, p0 = perm[x0 & 255], p1 = perm[x1 & 255];
    const a = perm[(p0 + y0) & 511] & 255, b = perm[(p1 + y0) & 511] & 255, c = perm[(p0 + y1) & 511] & 255, d = perm[(p1 + y1) & 511] & 255;
    const n00 = gx[a] * xf + gy[a] * yf, n10 = gx[b] * xg + gy[b] * yf, n01 = gx[c] * xf + gy[c] * yg, n11 = gx[d] * xg + gy[d] * yg;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v;
  };
}

/** Tileable fBm built from a periodic noise function. (x,y) in [0,1). */
export function fbm(noise, x, y, { octaves = 4, freqX = 4, freqY = 4, gain = 0.5, lac = 2 } = {}) {
  let amp = 1, sum = 0, norm = 0, fx = freqX, fy = freqY;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(x * fx, y * fy, fx, fy);
    norm += amp; amp *= gain; fx *= lac; fy *= lac;
  }
  return sum / norm;
}

/** Convert a height field (Float32Array w*h, ~0..1) to a normal-map ImageData. */
export function heightToNormal(height, w, h, strength = 2) {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const row = y * w, up = ((y - 1 + h) % h) * w, down = ((y + 1) % h) * w;
    for (let x = 0; x < w; x++) {
      const xl = x ? x - 1 : w - 1, xr = x + 1 < w ? x + 1 : 0;
      const dx = (height[row + xr] - height[row + xl]) * strength;
      const dy = (height[down + x] - height[up + x]) * strength;
      let nx = -dx, ny = dy, nz = 1;
      const l = Math.sqrt(nx * nx + ny * ny + 1); nx /= l; ny /= l; nz /= l;
      const i = (row + x) * 4;
      out[i] = (nx * 0.5 + 0.5) * 255; out[i + 1] = (ny * 0.5 + 0.5) * 255; out[i + 2] = (nz * 0.5 + 0.5) * 255; out[i + 3] = 255;
    }
  }
  return out;
}

export function hexToRgb(hex) {
  const v = parseInt(hex.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * The pixels of a texture set: colour, normal and (if wanted) roughness, from fn(u, v, x, y) → [r, g, b, height, rough] (rgb 0..255, height and roughness 0..1).
 */
export function pixels(w, h, fn, { normalStrength = 2, roughness = true } = {}) {
  const col = new Uint8ClampedArray(w * h * 4);
  const hgt = new Float32Array(w * h);
  const rgh = roughness ? new Uint8ClampedArray(w * h * 4) : null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = fn(x / w, y / h, x, y);
      const i = y * w + x, j = i * 4;
      col[j] = o[0]; col[j + 1] = o[1]; col[j + 2] = o[2]; col[j + 3] = 255;
      hgt[i] = o[3] ?? 0.5;
      if (rgh) { const r = clamp01(o[4] ?? 0.5) * 255; rgh[j] = r; rgh[j + 1] = r; rgh[j + 2] = r; rgh[j + 3] = 255; }
    }
  }
  return { col, nor: heightToNormal(hgt, w, h, normalStrength), rgh };
}
