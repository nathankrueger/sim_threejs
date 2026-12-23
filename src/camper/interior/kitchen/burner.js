// One burner of the Furrion cooktop from 3099 and 3100: cast cap with FURRION across it, aluminium flame ring, hot gas tube, igniter on its
// bracket. All three burners are the same size (caps 68 mm). Metres; the origin is on the pan under the burner.
import * as THREE from 'three';
import { normalTexture, grain } from './outline.js';

export const CAP_R = 0.034, HEAD_R = 0.0315, PORT_Y = 0.0195;               // flames leave the ring at PORT_Y, just under the edge of the cap
export const IGNITER = { x: 0.0425, y: 0.0262 };

let capN = null;
/** Raised letters, a pressed ring that stops at the letters, and cast grain, as one normal map (2 · CAP_R square). */
function capNormal() {
  if (capN) return capN;
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), k = N / 68; g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.translate(N / 2, N / 2); g.scale(k, k);
  g.lineCap = 'butt'; g.lineJoin = 'miter'; g.strokeStyle = '#303030'; g.lineWidth = 1.1; for (const s of [0, Math.PI]) { g.beginPath(); g.arc(0, 0, 27, s + 0.2, s + Math.PI - 0.2); g.stroke(); }
  g.fillStyle = 'rgba(160,160,160,0.6)'; g.beginPath(); g.arc(0, 0, 26.2, 0, 7); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 1.15; const T = -3.3, M = 0.1, B = 3.3, line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  line(-28.6, T, -22.2, T); line(-29.4, M - 0.6, -22.8, M - 0.6); line(-29.0, 1.6, -29.0, B + 0.4);                                                        // the F is two long strokes over a short stem
  g.beginPath(); g.moveTo(-20, T - 0.4); g.lineTo(-20, 1); g.quadraticCurveTo(-20, B, -17.6, B); g.lineTo(-15.8, B); g.quadraticCurveTo(-13.4, B, -13.4, 1); g.lineTo(-13.4, T - 0.4); g.stroke();
  for (const x of [-11, -1.3]) { line(x, T, x + 5.6, T); g.beginPath(); g.moveTo(x + 5.4, T); g.quadraticCurveTo(x + 7.2, T, x + 7.2, -1.6); g.quadraticCurveTo(x + 7.2, M + 0.2, x + 5.2, M + 0.2); g.lineTo(x, M + 0.2); g.stroke(); line(x + 0.5, M + 0.2, x + 0.5, B + 0.4); line(x + 4.2, M + 0.2, x + 7.2, B + 0.3); }
  line(8.6, T - 0.4, 8.6, B + 0.4); g.beginPath(); g.ellipse(15.6, 0, 4, 3.3, 0, 0, 7); g.stroke(); line(22.2, B + 0.4, 22.2, T, 28.6, B, 28.6, T - 0.4);
  const d = g.getImageData(0, 0, N, N).data, n = grain(N, 1, 5), n2 = grain(N, 4, 9); let h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = d[i * 4] / 255;
  for (let p = 0; p < 2; p++) { const o = new Float32Array(N * N); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { let a = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) a += h[(y + v) * N + x + u]; o[y * N + x] = a / 9; } h = o; }   // cast letters have soft shoulders
  for (let i = 0; i < h.length; i++) h[i] = h[i] * 5 + n[i] * 0.22 + n2[i] * 0.18;
  capN = normalTexture(h, N, 0.8); return capN;
}
const flat = (g) => { const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / (2 * CAP_R) + 0.5, 0.5 - P.getZ(i) / (2 * CAP_R)); return g; };
const lathe = (pts, n = 56) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000)), n);

const dim = () => { const t = new THREE.DataTexture(new Uint8Array([104, 104, 104, 255]), 1, 1); t.needsUpdate = true; return t; };   // under the grate a cap sees less than half of the room
let M = null;
function materials() {
  return (M ??= {
    cap: new THREE.MeshPhysicalMaterial({ name: 'burnerCap', color: 0x2c2b2b, roughness: 0.4, specularIntensity: 1, aoMap: dim(), normalMap: capNormal(), normalScale: new THREE.Vector2(0.9, 0.9) }),
    alu: new THREE.MeshStandardMaterial({ name: 'burnerAlu', color: 0xb9bcbe, metalness: 0.85, roughness: 0.4 }),
    body: new THREE.MeshStandardMaterial({ name: 'burnerBody', color: 0x101011, roughness: 0.6 }),
    plate: new THREE.MeshStandardMaterial({ name: 'igniterPlate', color: 0x6f6350, metalness: 0.7, roughness: 0.42 }),
    ceramic: new THREE.MeshPhysicalMaterial({ name: 'igniterCeramic', color: 0xb9b5aa, roughness: 0.28 }),
  });
}
export function burnerMeshes() {
  const m = materials(), out = [], put = (g, mt, cast = true) => { const o = new THREE.Mesh(g, mt); o.castShadow = cast; o.receiveShadow = true; out.push(o); return o; };
  put(flat(lathe([[29, 22.6], [33.2, 22.6], [33.9, 23.4], [34, 25.6], [33.6, 27.6], [32.4, 29.4], [30.6, 30.4], [28.4, 30.9], [0, 31.1]])), m.cap).name = 'burnerCap';
  { // flame ring: a crown of 28 teeth under the cap
    const n = 28, a = lathe([[24, 15.4], [30.6, 15.4], [31.5, 16.2], [31.5, 20.4], [30.4, 22.4], [24, 22.5]], n * 4), P = a.attributes.position; for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getZ(i)), y = P.getY(i), t = Math.atan2(P.getZ(i), P.getX(i)) / (2 * Math.PI) * n; if (r > 0.029 && y > 0.018 && ((t % 1) + 1) % 1 < 0.45) { const q = 0.0288 / r; P.setX(i, P.getX(i) * q); P.setZ(i, P.getZ(i) * q); } } a.computeVertexNormals(); put(a, m.alu, false).name = 'flameRing'; }
  put(lathe([[17, -24], [17, 6], [24, 11], [29.6, 15.5], [24, 15.6]], 32), m.body, false);
  { const t = new THREE.CylinderGeometry(0.0065, 0.0065, 0.044, 16).rotateX(Math.PI / 2); t.translate(0, -0.009, 0.033); put(t, m.body, false); }           // gas tube, seen running to the front under the pan (3099)
  { const s = new THREE.Shape(); s.moveTo(0.026, -0.0085); s.lineTo(0.034, -0.0085); s.lineTo(0.0445, -0.0052); s.absarc(IGNITER.x, 0, 0.0056, -1.2, 1.2, false); s.lineTo(0.034, 0.0085); s.lineTo(0.026, 0.0085); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0002, bevelSize: 0.0002, bevelSegments: 1, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, 0.0192, 0); put(g, m.plate); }
  { const g = lathe([[3.6, 12], [3.6, 19.6], [3.1, 20.4], [3.3, 21], [3.3, 25], [2.6, 26.2], [1.2, 26.7], [0, 26.7]], 20); g.translate(IGNITER.x, 0, 0); put(g, m.ceramic); }
  { const a = new THREE.CatmullRomCurve3([[IGNITER.x, 0.0262, 0], [IGNITER.x - 0.001, 0.0278, 0], [IGNITER.x - 0.0035, 0.0275, 0.0006], [0.0352, 0.0252, 0.0016]].map((p) => new THREE.Vector3(...p))); put(new THREE.TubeGeometry(a, 10, 0.0006, 6), m.plate, false); }
  return out;
}
