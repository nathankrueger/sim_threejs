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
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return function noise(x, y, px = 256, py = 256) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py;
    const x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
    const h = (ix, iy) => perm[(perm[ix & 255] + iy) & 511] & 255;
    const d = (g, dx, dy) => gx[g] * dx + gy[g] * dy;
    const n00 = d(h(x0, y0), xf, yf), n10 = d(h(x1, y0), xf - 1, yf);
    const n01 = d(h(x0, y1), xf, yf - 1), n11 = d(h(x1, y1), xf - 1, yf - 1);
    const u = fade(xf), v = fade(yf);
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
    for (let x = 0; x < w; x++) {
      const xl = (x - 1 + w) % w, xr = (x + 1) % w, yu = (y - 1 + h) % h, yd = (y + 1) % h;
      const dx = (height[y * w + xr] - height[y * w + xl]) * strength;
      const dy = (height[yd * w + x] - height[yu * w + x]) * strength;
      let nx = -dx, ny = dy, nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (y * w + x) * 4;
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
