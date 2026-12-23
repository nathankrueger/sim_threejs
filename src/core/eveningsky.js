// Sky for low sun, twilight and night (by day the forest photo has its own). Colours follow the sun's height through a
// palette taken from an evening like IMG_1518: warm band at the horizon on the sun's side, violet above it, deep blue
// overhead, broken clouds lit from below. three's Sky goes green at the horizon when the sun is low.
import * as THREE from 'three';
import { lzOutGain } from './outgain.js';
import { makeNoise, fbm, clamp01 } from './noise.js';

//        sun height°  overhead               middle                 horizon                glow at the sun         light on the forest
const KEYS = [
  [40,  [.16, .33, .75],     [.35, .55, .90],      [.75, .85, .95],      [.30, .25, .20],      [.60, .58, .52]],
  [15,  [.17, .31, .62],     [.42, .53, .74],      [.95, .84, .70],      [1.3, .85, .45],      [.42, .38, .32]],
  [4,   [.100, .175, .37],   [.33, .33, .43],      [.92, .56, .36],      [2.0, .85, .30],      [.200, .180, .175]],
  [0,   [.046, .085, .20],   [.18, .165, .26],     [.62, .31, .21],      [1.25, .43, .14],     [.100, .100, .125]],
  [-4,  [.014, .029, .080],  [.045, .054, .12],    [.23, .115, .115],    [.42, .14, .065],     [.036, .043, .066]],
  [-8,  [.0050, .0105, .030], [.012, .0185, .047], [.045, .032, .048],   [.065, .028, .024],   [.0190, .0250, .042]],
  [-14, [.0030, .0060, .0150], [.0050, .0088, .0195], [.0085, .0110, .0195], [0, 0, 0],         [.0125, .0172, .0300]],
];
const NIGHT_EV = 2.4;       // at night the camera opens up this much more, so lamps and lit windows glow; sky and forest are dimmed to match
export const dayness = (elev) => THREE.MathUtils.smoothstep(elev, -6, 10);
export const eveningExposure = (elev) => THREE.MathUtils.lerp(1.5 * NIGHT_EV, 0.5, dayness(elev));
/** palette at a sun height in degrees: { zenith, mid, horizon, glow, forest } */
export function eveningPalette(elev) {
  let i = 0; while (i < KEYS.length - 2 && elev < KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = clamp01((a[0] - elev) / (a[0] - b[0])), dim = THREE.MathUtils.lerp(1.5, 0.5, dayness(elev)) / eveningExposure(elev), mixK = (k) => a[k].map((v, c) => dim * Math.exp(Math.log(v + 1e-5) * (1 - t) + Math.log(b[k][c] + 1e-5) * t));
  return { zenith: mixK(1), mid: mixK(2), horizon: mixK(3), glow: mixK(4), forest: mixK(5) };
}

let noiseTex = null;
function clouds() {
  if (noiseTex) return noiseTex; const N = 256, d = new Uint8Array(N * N * 4), n = [makeNoise(301), makeNoise(302)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = 4 * (y * N + x), u = x / N, v = y / N; d[o] = 255 * clamp01(0.5 + 0.95 * fbm(n[0], u, v, { freqX: 4, freqY: 4, octaves: 6, gain: 0.55 })); d[o + 1] = 255 * clamp01(0.5 + 0.95 * fbm(n[1], u, v, { freqX: 9, freqY: 9, octaves: 5, gain: 0.6 })); d[o + 2] = 0; d[o + 3] = 255; }
  noiseTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true; return noiseTex;
}

export class EveningSky extends THREE.Mesh {
  constructor() {
    super(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
      name: 'EveningSky', side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { lzOutGain, sunDir: { value: new THREE.Vector3(0, 1, 0) }, zenith: { value: new THREE.Vector3() }, mid: { value: new THREE.Vector3() }, horizon: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector3() }, cloudMap: { value: clouds() }, night: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main() { vD = normalize( position ); vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position = p; }',
      fragmentShader: `varying vec3 vD; uniform vec3 sunDir, zenith, mid, horizon, glow; uniform sampler2D cloudMap; uniform float night, lzOutGain;
        void main() {
          vec3 d = normalize( vD ); float h = max( d.y, 0.0 );
          float side = clamp( 0.5 + 0.5 * dot( normalize( d.xz + 1e-5 ), normalize( sunDir.xz + 1e-5 ) ), 0.0, 1.0 );   // clamped: pow() of −1e-8 is NaN
                   // 1 toward the sun, 0 away
          vec3 low = mix( mix( mid, horizon, 0.30 ), horizon, side );
          vec3 c = mix( mix( low, mid, 1.0 - exp( - h * 7.0 ) ), zenith, 1.0 - exp( - h * 1.9 ) );
          float g = pow( side, 5.0 ) * exp( - h * 8.0 );
          c += glow * g;
          // broken clouds on a flat layer, thinning out toward the horizon; undersides catch the last light on the sun's side
          vec2 q = d.xz / ( d.y + 0.16 );
          float a = texture2D( cloudMap, q * 0.085 + 0.13 ).r, b = texture2D( cloudMap, q * 0.21 + a * 0.05 ).g, m = a * 0.72 + b * 0.28;
          float cov = smoothstep( 0.52, 0.72, m ) * smoothstep( 0.015, 0.14, d.y ), thick = smoothstep( 0.55, 0.85, m );
          vec3 lit = mix( mid * 1.15, horizon * 1.25 + glow * 0.30, pow( side, 1.6 ) * exp( - h * 1.4 ) ), shade = mix( mid, zenith, 0.55 ) * 0.62;
          c = mix( c, mix( lit, shade, thick * 0.75 + 0.1 ), cov * ( 0.82 - 0.35 * night ) );
          gl_FragColor = vec4( c * lzOutGain, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.frustumCulled = false; this.name = 'eveningSky'; this.raycast = () => {};
  }
  /** elev in degrees, dir = unit vector to the sun */
  set(elev, dir) {
    const p = eveningPalette(elev), u = this.material.uniforms; u.sunDir.value.copy(dir); for (const k of ['zenith', 'mid', 'horizon', 'glow']) u[k].value.fromArray(p[k]); u.night.value = 1 - clamp01((elev + 12) / 10);
    return p;
  }
}
