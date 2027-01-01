// Live canvas screens: 12" digital cluster, 12" SYNC 4 touchscreen and the
// head-up display. They read engine state from app.devices.truck. The cluster is redrawn up to
// ten times a second while the engine runs, the other two only when something on them changes.
import { near as creep } from '../core/anim.js';
import * as THREE from 'three';
import { screenCanvas } from '../core/textures.js';
import { sys } from '../core/systems.js';
import { degrees, DIM as STEPS, MODES } from './cabin-state.js';

const ORANGE = '#ff7a1a', BLUE = '#2fa3ff';

export function buildScreens(app) {
  const CW = 1536, CH = 582, SW = 1440, SH = 904;
  const cl = screenCanvas(CW, CH);
  const sy = screenCanvas(SW, SH);
  const hu = screenCanvas(1024, 256);
  const mk = (s) => new THREE.MeshBasicMaterial({ map: s.texture, toneMapped: false });
  const clusterMat = mk(cl), syncMat = mk(sy);
  const hudMat = new THREE.MeshBasicMaterial({ map: hu.texture, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const state = { page: 0, acc: 0, odo: 2660.3, tripMi: 0, boot: 0, warm: 0, needleRpm: 0, needleSpd: 0, lastPowered: null, clock: 47, page0: 0 };
  let hood = null; const truck = () => app.devices.truck, cabin = () => app.devices.cab;
  /** which list the cluster shows: Diesel Measurements while the engine runs, General ones otherwise (7664, 1527); the wheel's keys turn that round */
  const diesel = () => (truck()?.isRunning?.() ?? false) !== (cabin()?.page === 1);

  function drawOff(s, w, h) {
    const g = s.ctx;
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#050608'); grd.addColorStop(1, '#0d1014');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.025)'; g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.45, 0); g.lineTo(w * 0.2, h); g.lineTo(0, h); g.fill();
    s.update();
  }

  const F = (w, px) => `${w} ${px}px "Helvetica Neue", Arial, sans-serif`;
  /** Ford's lettering is narrower than Arial and lighter than its bold: squeezed, medium weights are the regular cut with a hairline round it */
  const SQ = 0.88;
  function txt(g, s, x, y, font, color, align = 'center') {
    const mid = /^[56]00/.test(font), px = +/(\d+)px/.exec(font)[1]; g.font = mid ? '400' + font.slice(3) : font; g.fillStyle = g.strokeStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    g.save(); g.translate(x, y); g.scale(SQ, 1); g.fillText(s, 0, 0); if (mid) { g.lineWidth = px * (font[0] === '6' ? 0.045 : 0.022); g.lineJoin = 'round'; g.strokeText(s, 0, 0); } g.restore();
  }

  // cluster icons, 40 px box centred on (x, y)
  const CI = {
    temp(g) { g.beginPath(); g.moveTo(0, -17); g.lineTo(0, 2); g.moveTo(0, -14); g.lineTo(9, -14); g.moveTo(0, -7); g.lineTo(9, -7); g.stroke(); g.beginPath(); g.arc(0, 6, 5, 0, 7); g.fill(); g.beginPath(); for (const x of [-15, 0]) { g.moveTo(x, 15); g.quadraticCurveTo(x + 4, 10, x + 8, 15); g.quadraticCurveTo(x + 12, 20, x + 15, 15); } g.stroke(); },
    oil(g) { g.beginPath(); g.moveTo(-18, -5); g.lineTo(-9, -1); g.lineTo(-9, 10); g.lineTo(9, 10); g.lineTo(19, -5); g.lineTo(6, 0); g.lineTo(-9, -1); g.moveTo(-3, -1); g.lineTo(-3, -7); g.moveTo(-8, -8); g.lineTo(2, -8); g.stroke(); g.beginPath(); g.arc(20, 5, 2.4, 0, 7); g.fill(); },
    trans(g) { for (const [x, y, r, n] of [[-4, -3, 9, 8], [9, 10, 5, 6]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4)); g.stroke(); } } g.beginPath(); g.moveTo(-4, -9); g.lineTo(-4, -1); g.stroke(); },
    fuel(g) { g.strokeRect(-10, -15, 16, 28); g.beginPath(); g.moveTo(-6, -9); g.lineTo(2, -9); g.moveTo(6, -8); g.lineTo(13, -2); g.lineTo(13, 9); g.moveTo(-14, 13); g.lineTo(10, 13); g.stroke(); },
    batt(g) { g.strokeRect(-15, -8, 30, 18); g.beginPath(); g.moveTo(-9, -8); g.lineTo(-9, -12); g.moveTo(9, -8); g.lineTo(9, -12); g.moveTo(-10, 1); g.lineTo(-3, 1); g.moveTo(3, 1); g.lineTo(11, 1); g.moveTo(7, -3); g.lineTo(7, 5); g.stroke(); },
    turbo(g) { g.beginPath(); g.arc(0, 0, 10, 0.5, 5.4); g.lineTo(18, -10); g.moveTo(18, -4); g.lineTo(8, -3); g.stroke(); g.beginPath(); g.arc(0, 0, 4, 0, 7); g.stroke(); },
    brake(g) { g.beginPath(); g.arc(0, 0, 10, 0, 7); g.stroke(); for (const s of [0, Math.PI]) { g.beginPath(); g.arc(0, 0, 17, s - 0.9, s + 0.9); g.stroke(); } g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 2); g.moveTo(0, 5); g.lineTo(0, 6); g.stroke(); },
    filter(g) { g.strokeRect(-9, -9, 18, 18); g.beginPath(); for (const y of [-4, 4]) { g.moveTo(-18, y); g.lineTo(18, y); } g.moveTo(0, -9); g.lineTo(0, 9); g.stroke(); },
    def(g) { g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(12, 2, 0, 6); g.quadraticCurveTo(-12, 2, 0, -14); g.moveTo(-16, 12); g.lineTo(16, 12); g.stroke(); },
  };
  const icon = (g, k, x, y, s = 1, col = '#e9f0f7') => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = col; g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; CI[k](g); g.restore(); };
  /** round gauge as in photo 1527: hairline ring, a ribbed band outside it that fills to the reading, end ticks */
  function dial(g, x, y, r, a0, a1, f, stops, red = 1) {
    const an = (t) => a0 + (a1 - a0) * Math.min(1, Math.max(0, t)), ring = (r1, p, q, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r1, p, q); g.stroke(); };
    ring(r, a0, an(red), '#3a7f9c', 3); if (red < 1) { ring(r, an(red), a1, '#d2222e', 4); ring(r + 13, an(red), a1, 'rgba(150,16,26,0.75)', 20); }
    if (f > 0.004) {
      const cg = g.createConicGradient ? g.createConicGradient(a0 - 0.2, x, y) : null; if (cg) { const k = (a1 - a0) / 6.283, o = 0.2 / 6.283; stops.forEach(([t, c]) => cg.addColorStop(Math.min(1, o + t * k), c)); }
      ring(r + 14, a0, an(f), cg || BLUE, 24); g.save(); g.beginPath(); g.arc(x, y, r + 26, a0, an(f)); g.arc(x, y, r + 2, an(f), a0, true); g.clip(); g.strokeStyle = 'rgba(2,8,18,0.42)'; g.lineWidth = 2; for (let a = a0; a < an(f); a += 0.030) { g.beginPath(); g.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2)); g.lineTo(x + Math.cos(a) * (r + 27), y + Math.sin(a) * (r + 27)); g.stroke(); } g.restore();
      const e = an(f); g.strokeStyle = '#eefaff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + Math.cos(e) * (r - 3), y + Math.sin(e) * (r - 3)); g.lineTo(x + Math.cos(e) * (r + 28), y + Math.sin(e) * (r + 28)); g.stroke();
    }
    for (const [a, c] of [[a0, '#dfe9f2'], [a1, red < 1 ? '#ff3b46' : '#dfe9f2']]) { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); g.lineTo(x + Math.cos(a) * (r + 24), y + Math.sin(a) * (r + 24)); g.stroke(); }
    return an;
  }

  /** 12" cluster, laid out like photos 1527 and 7664: rpm dial, four small gauges over the measurements list, speed dial, status bar. */
  function drawCluster() {
    const g = cl.ctx, W = CW, H = CH, t = truck();
    const rpm = t?.rpm?.() ?? 0, mph = t?.speed?.() ?? 0, gear = t?.gear?.() ?? 'P', run = t?.isRunning?.() ?? false, ign = t?.ignitionOn?.() ?? false;
    state.needleRpm += (rpm - state.needleRpm) * 0.35; state.needleSpd += (mph - state.needleSpd) * 0.35; const WHT = '#f1f6fb';
    g.globalAlpha = 1; g.fillStyle = '#04070d'; g.fillRect(0, 0, W, H); g.globalAlpha = Math.min(1, state.boot);
    { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#050910'); q.addColorStop(1, '#0a1626'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    // rpm
    const A0 = Math.PI * 0.72, A1 = Math.PI * 2.26, tx = 262, ty = 316, R = 160, an = dial(g, tx, ty, R, A0, A1, state.needleRpm / 5000, [[0, '#6fd3f2'], [0.35, '#bff2ff'], [1, '#e8fbff']], 0.8);
    for (let i = 0; i <= 5; i++) { const a = an(i / 5), red = i >= 4, rr = R - 27; txt(g, String(i), tx + Math.cos(a) * rr, ty + Math.sin(a) * rr, F(500, 35), red ? '#ff3b46' : WHT); if (i > 0 && i < 5) { g.strokeStyle = red ? '#ff3b46' : '#8fb9cd'; g.lineWidth = 3; g.beginPath(); g.moveTo(tx + Math.cos(a) * (R + 30), ty + Math.sin(a) * (R + 30)); g.lineTo(tx + Math.cos(a) * (R + 37), ty + Math.sin(a) * (R + 37)); g.stroke(); } }
    txt(g, 'RPMx1000', tx, ty + 72, F(500, 25), WHT);
    // four small gauges: arc over the icon, needle tick, hot end in red (yellow then red for the transmission)
    const GA = [['C', 'H', 0.12 + 0.38 * state.warm, 'temp'], ['L', 'H', run ? 0.55 : 0.02, 'oil'], ['C', 'H', 0.10 + 0.34 * state.warm, 'trans'], ['E', 'F', 0.78, 'fuel']];
    GA.forEach(([lo, hi, v, k], i) => {
      const x = 556 + i * 145, y = 84, r = 43, a0 = Math.PI * 0.98, a1 = Math.PI * 2.02, a = a0 + (a1 - a0) * v, ring = (p, q, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, p, q); g.stroke(); };
      ring(a0, a1, '#27506f', 4); ring(a0, a, '#4db4ff', 7); if (k === 'temp') ring(a1 - 0.42, a1, '#ff3040', 7); if (k === 'trans') { ring(a1 - 0.85, a1 - 0.36, '#ffd23c', 6); ring(a1 - 0.36, a1, '#ff3040', 6); } if (k === 'oil') ring(a0, a0 + 0.2, '#ff3040', 6);
      g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7)); g.lineTo(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10)); g.stroke();
      icon(g, k, x, y - 4, 1.12); txt(g, lo, x - 45, y + 32, F(600, 29), WHT); txt(g, hi, x + 45, y + 32, F(600, 29), WHT); if (k === 'fuel') { txt(g, '512', x, y + 32, F(600, 27), WHT); txt(g, 'mi to E', x, y + 58, F(500, 21), WHT); }
    });
    // measurements
    const px = 524, pw = 478, boost = t?.boost?.() ?? 0, eb = t?.engineBrake?.() ?? 0, amb = Math.round(sys.outsideF ?? 58);
    { const q = g.createLinearGradient(0, 166, 0, 220); q.addColorStop(0, '#2d74ab'); q.addColorStop(1, '#1d5688'); g.fillStyle = q; g.fillRect(px, 166, pw, 54); } txt(g, diesel() ? 'Diesel Measurements' : 'General Measurements', px + pw / 2, 194, F(700, 33), '#ffffff');
    const warm = (to) => `${Math.round(amb + (to - amb) * state.warm)}`, rows = diesel() ? [['turbo', 'Turbo Boost', `${Math.round(boost)}`, 'psi'], ['brake', 'Engine Brake', `${Math.round(eb)}`, '%'], ['filter', 'Exhaust Filter', '65', '%'], ['def', 'DEF Level', '72', '%']]
      : [['temp', 'Engine Coolant Temp', warm(192), '°F'], ['trans', 'Transmission Temp', warm(206), '°F'], ['temp', 'Engine Oil Temp', warm(201), '°F'], ['batt', 'Battery Voltage', run ? '14.5' : ign ? '12.6' : '12.5', 'v']];      // warm: the values of 1527
    rows.forEach(([ic, k, v, u], i) => { const y = 256 + i * 60; icon(g, ic, px + 48, y, 0.98); txt(g, k, px + 78, y, F(600, 29), WHT, 'left'); g.font = F(600, 24); const uw = g.measureText(u).width * SQ; txt(g, u, px + pw - 8, y + 1, F(600, 24), WHT, 'right'); txt(g, v, px + pw - 10 - uw, y, F(600, 31), WHT, 'right'); });
    // speed
    const sx = 1262, sy2 = 322, R2 = 166; dial(g, sx, sy2, R2, A0, A1, state.needleSpd / 100, [[0, '#0a4df0'], [0.4, '#2f9bff'], [0.75, '#9fe4ff'], [1, '#e8fbff']]);
    txt(g, String(Math.round(state.needleSpd)), sx, sy2 - 8, F(600, 142), '#ffffff'); txt(g, 'MPH', sx, sy2 + 78, F(500, 25), WHT); txt(g, '0', sx - 76, sy2 + 146, F(500, 31), WHT); txt(g, '100', sx + 80, sy2 + 146, F(500, 31), WHT);
    for (let i = 1; i < 10; i++) { const a = A0 + ((A1 - A0) * i) / 10; g.fillStyle = '#6f8ba0'; g.beginPath(); g.arc(sx + Math.cos(a) * (R2 + 36), sy2 + Math.sin(a) * (R2 + 36), 2.2, 0, 7); g.fill(); }
    // speed-limit sign and telltales, lower right
    g.fillStyle = '#e8edf2'; roundRect(g, W - 82, 396, 54, 72, 5); g.fill(); txt(g, 'SPEED', W - 55, 408, F(700, 12), '#20262d'); txt(g, 'LIMIT', W - 55, 421, F(700, 12), '#20262d'); txt(g, '25', W - 55, 448, F(700, 34), '#20262d');
    // what the dash's keys have changed: a message over the list for a few seconds (manual p. 235), and tell-tales beside the speed limit for as long as it lasts
    const cab = cabin(), tell = (s, x, y, c, w = 74) => { g.strokeStyle = c; g.lineWidth = 3; roundRect(g, x - w / 2, y - 17, w, 34, 7); g.stroke(); txt(g, s, x, y + 1, F(700, 22), c); };
    if (cab?.says) { g.fillStyle = 'rgba(8,16,28,0.94)'; g.fillRect(px, 224, pw, 246); g.strokeStyle = '#2d74ab'; g.lineWidth = 3; g.strokeRect(px + 1.5, 225.5, pw - 3, 243); txt(g, cab.says, px + pw / 2, 346, F(600, cab.says.length > 20 ? 34 : 42), WHT); }
    if (cab && cab.drive !== '2H') tell(cab.drive === '4L' ? '4x4 L' : '4x4 H', 1150, 60, '#ffa531', 92); if (cab && !cab.traction) tell('TC OFF', 1262, 60, '#ffa531', 96); if (cab?.parkBrake) tell('PARK', 1370, 60, '#ff4a3c', 84);
    // status bar with its chevron notch
    g.fillStyle = '#243240'; g.fillRect(0, 494, W, 72); g.fillStyle = '#3b4c5e'; g.fillRect(0, 494, W, 2.5); g.fillStyle = '#152029'; g.beginPath(); g.moveTo(488, 494); g.lineTo(1000, 494); g.lineTo(968, 566); g.lineTo(520, 566); g.closePath(); g.fill();
    const cur = t?.currentGear?.() ?? 1; let x = 78;
    for (const q of ['P', 'R', 'N', 'D', 'M', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']) { const n = +q > 0, on = q === gear || (gear === 'D' && q === String(cur)); g.font = F(700, on && !n ? 58 : n ? 32 : 44); const w = g.measureText(q).width * SQ; txt(g, q, x + w / 2, on && !n ? 526 : n ? 536 : 530, g.font, on ? ORANGE : WHT); x += w + (n ? 9 : 9); }
    txt(g, run ? (cab?.mode ? MODES[cab.mode] : '') : ign ? 'Accessory mode' : '', 744, 531, F(500, 26), run ? '#9fe4ff' : '#ffd08a'); if (!ign) txt(g, 'Press brake + ENGINE START', 744, 531, F(500, 29), '#ffd08a');
    txt(g, 'NW', 1052, 531, F(500, 30), WHT); txt(g, `${state.odo.toFixed(1)} mi`, 1262, 531, F(500, 31), WHT); txt(g, `${amb}°F`, 1440, 531, F(500, 27), WHT);
    if (!run && !cab?.parkBrake) { txt(g, 'PARK', 92, 60, F(700, 26), '#ff4a3c'); g.strokeStyle = '#ff4a3c'; g.lineWidth = 3; roundRect(g, 50, 42, 84, 34, 6); g.stroke(); }
    g.globalAlpha = 1; cl.update();
  }

  /** forest map tile, drawn once and reused */
  let mapTile = null;
  function map() {
    if (mapTile) return mapTile;
    const c = document.createElement('canvas'); c.width = 1100; c.height = 900; const g = c.getContext('2d'); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#23331f'; g.fillRect(0, 0, 1100, 900);
    for (let i = 0; i < 260; i++) { const x = rnd() * 1100, y = rnd() * 900, r = 30 + rnd() * 120; const q = g.createRadialGradient(x, y, 0, x, y, r); const k = rnd(); q.addColorStop(0, k > 0.55 ? 'rgba(66,92,48,0.34)' : k > 0.2 ? 'rgba(20,34,18,0.45)' : 'rgba(118,110,84,0.26)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.lineCap = 'round'; const road = (p, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 6) g.bezierCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); g.stroke(); };
    road([-20, 640, 180, 560, 260, 720, 460, 640, 700, 540, 860, 700, 1120, 600], '#2d5f82', 22);
    for (const p of [[0, 260, 240, 200, 420, 330, 700, 210, 860, 150, 960, 220, 1100, 160], [240, 900, 280, 700, 140, 500, 260, 260], [820, 900, 760, 640, 940, 500, 860, 170]]) { road(p, '#141a12', 13); road(p, '#8d8873', 8); }
    mapTile = c; return c;
  }
  const RT = [540, 900, 560, 700, 440, 560, 560, 430, 680, 300, 600, 190, 760, 40];

  // icons of the SYNC screen, centred on (0, 0), drawn in the current colour
  const SI = {
    note(g) { g.beginPath(); g.moveTo(-6, 13); g.lineTo(-6, -11); g.lineTo(13, -15); g.lineTo(13, 9); g.stroke(); g.fillRect(-6, -12, 19, 5); g.beginPath(); g.ellipse(-10, 13, 6, 4.6, -0.3, 0, 7); g.ellipse(9, 9, 6, 4.6, -0.3, 0, 7); g.fill(); },
    carplay(g) { g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 17, 0.75, 5.53); g.stroke(); g.beginPath(); g.moveTo(-5, -8); g.lineTo(10, 0); g.lineTo(-5, 8); g.fill(); },
    nav(g) { g.beginPath(); g.arc(0, 0, 18, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 10); g.lineTo(0, 5); g.lineTo(-8, 10); g.closePath(); g.stroke(); },
    star(g) { g.beginPath(); for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 7.5 : 18; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); },
    grid(g) { for (const a of [-14, 0, 14]) for (const b of [-12, 0, 12]) g.fillRect(a - 4.5, b - 4.5, 9, 9); },
    sliders(g) { for (const [x, y] of [[-13, 6], [0, -6], [13, 2]]) { g.beginPath(); g.moveTo(x, -15); g.lineTo(x, 15); g.stroke(); g.fillRect(x - 5, y - 3, 10, 7); } },
    car(g) { g.beginPath(); g.moveTo(-20, 7); g.lineTo(-20, 0); g.lineTo(-9, -2); g.lineTo(-3, -10); g.lineTo(9, -10); g.lineTo(13, -2); g.lineTo(20, 0); g.lineTo(20, 7); g.closePath(); g.stroke(); g.beginPath(); g.arc(-11, 8, 4.6, 0, 7); g.arc(11, 8, 4.6, 0, 7); g.fill(); },
    down(g) { g.beginPath(); g.moveTo(-18, -5); g.lineTo(0, 5); g.lineTo(18, -5); g.stroke(); }, up(g) { g.beginPath(); g.moveTo(-18, 5); g.lineTo(0, -5); g.lineTo(18, 5); g.stroke(); },
    cards(g) { g.strokeRect(-14, -8, 20, 24); g.beginPath(); g.moveTo(-6, -8); g.lineTo(-6, -16); g.lineTo(15, -16); g.lineTo(15, 8); g.lineTo(6, 8); g.stroke(); },
    phoneList(g) { roundRect(g, -13, -19, 20, 32, 4); g.stroke(); g.beginPath(); g.moveTo(-5, 19); g.lineTo(13, 19); g.lineTo(13, -8); g.stroke(); },
    belt(g) { g.beginPath(); g.arc(-7, -9, 4, 0, 7); g.moveTo(-14, 12); g.lineTo(-7, -2); g.lineTo(0, 12); g.moveTo(8, -12); g.lineTo(8, 2); g.moveTo(3, 11); g.lineTo(8, 3); g.lineTo(13, 11); g.stroke(); },
    cloud(g) { g.beginPath(); g.moveTo(-14, 10); g.arc(-12, 3, 7, 1.9, 4.6); g.arc(-3, -5, 8.5, 3.6, 6.0); g.arc(8, 3, 7, 5.2, 1.5); g.closePath(); g.stroke(); },
    phone(g) { g.save(); g.rotate(0.12); g.beginPath(); g.moveTo(-15, -16); g.quadraticCurveTo(-9, -21, -6, -12); g.quadraticCurveTo(-4, -8, -9, -4); g.quadraticCurveTo(-4, 6, 6, 10); g.quadraticCurveTo(9, 4, 13, 7); g.quadraticCurveTo(21, 11, 16, 16); g.quadraticCurveTo(8, 23, -6, 10); g.quadraticCurveTo(-20, -5, -15, -16); g.fill(); g.restore(); },
    pin(g) { for (const [c, a, b] of [['#4285f4', 3.5, 4.9], ['#ea4335', 2.6, 3.6], ['#1a73e8', 4.8, 6.4], ['#34a853', 0.1, 1.5], ['#fbbc04', 1.4, 2.7]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -4); g.arc(0, -5, 13, a, b); g.fill(); } g.fillStyle = '#34a853'; g.beginPath(); g.moveTo(-9, 5); g.lineTo(9, 5); g.lineTo(0, 21); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -5, 5, 0, 7); g.fill(); },
    playing(g) { [15, 12, 8, 4.5].forEach((h, i) => { g.beginPath(); g.moveTo(-14 + i * 8, -h); g.lineTo(-14 + i * 8, h); g.stroke(); }); g.beginPath(); g.arc(18, 0, 1.8, 0, 7); g.fill(); },
    podcasts(g) { for (const r of [18, 11.5]) { g.beginPath(); g.arc(0, -1, r, 2.3, 7.13); g.stroke(); } g.beginPath(); g.arc(0, -2, 4.6, 0, 7); g.fill(); roundRect(g, -4.6, 5, 9.2, 15, 4); g.fill(); },
    books(g) { g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(-9, -16, -18, -12); g.lineTo(-18, 12); g.quadraticCurveTo(-9, 8, 0, 13); g.quadraticCurveTo(9, 8, 18, 12); g.lineTo(18, -12); g.quadraticCurveTo(9, -16, 0, -11); g.lineTo(0, 13); g.stroke(); },
    news(g) { g.font = '700 38px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, 2); },
    zoom(g) { g.beginPath(); g.arc(-3, -3, 9, 0, 7); g.moveTo(4, 4); g.lineTo(13, 13); g.stroke(); }, four(g) { for (const [x, y] of [[0, -9], [9, 0], [0, 9], [-9, 0]]) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore(); } },
    warn(g) { g.beginPath(); g.moveTo(0, -14); g.lineTo(15, 12); g.lineTo(-15, 12); g.closePath(); g.stroke(); g.fillRect(-1.5, -5, 3, 9); g.fillRect(-1.5, 6, 3, 3); }, compass(g) { g.beginPath(); g.moveTo(0, -16); g.lineTo(6, 0); g.lineTo(-6, 0); g.fill(); g.globalAlpha = 0.5; g.beginPath(); g.moveTo(0, 16); g.lineTo(6, 0); g.lineTo(-6, 0); g.fill(); g.globalAlpha = 1; },
  };
  const sic = (g, k, x, y, s, col, lw = 3) => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = col; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; SI[k](g); g.restore(); };
  /** CarPlay app tile */
  const APPS = { phone: ['#5bf06a', '#0cc32c', '#fff'], note: ['#fb5c74', '#f5233b', '#fff'], pin: ['#ffffff', '#f4f4f6', '#fff'], news: ['#ffffff', '#f6e9ec', '#f0375a'], playing: ['#ffffff', '#f3eef0', '#e8486a'], podcasts: ['#c86af0', '#8a2be2', '#fff'], books: ['#ff9f2e', '#f86d0c', '#fff'] };
  const tile = (g, k, x, y, s) => { const [a, b, c] = APPS[k], q = g.createLinearGradient(0, y - s / 2, 0, y + s / 2); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; roundRect(g, x - s / 2, y - s / 2, s, s, s * 0.225); g.fill(); sic(g, k, x, y, s / 58, c, 3.4); };

  /** 12" SYNC 4 touchscreen as in 0119 (map, dark), 0111 (light by day) and 7664 (icon page): Ford's bar on top, the phone's CarPlay in the middle, the Off-Road panel at the right, Ford's tabs below. */
  function drawSync() {
    const g = sy.ctx, W = SW, H = SH, dark = app.isNight, now = new Date(), time = `${((now.getHours() + 11) % 12) + 1}:${String(now.getMinutes()).padStart(2, '0')}`, amb = Math.round(sys.outsideF ?? 58);
    const INK = dark ? '#eef1f8' : '#20242f', FAINT = dark ? '#7f88a3' : '#8b90a0', BAR = dark ? '#161d35' : '#d3d5e0', PANEL = dark ? '#1e2540' : '#e3e4ec', TAB = dark ? '#0e1226' : '#c6c8d5', BLUE2 = dark ? '#4c9dff' : '#1769d8';
    g.fillStyle = BAR; g.fillRect(0, 0, W, H);
    // Ford's bar: driver's temperature in a box, the clock; ring, two dim icons, phone list, passenger's temperature, weather
    const boxed = (x, y, w, h, s) => { g.strokeStyle = FAINT; g.lineWidth = 2.5; roundRect(g, x, y, w, h, 10); g.stroke(); txt(g, s, x + w / 2, y + h / 2 + 2, F(500, 32), INK); };
    const air = cabin()?.climate, box = (k) => (air && !air.on ? 'OFF' : degrees(air?.[k] ?? 67)); boxed(25, 30, 98, 54, box('left')); txt(g, time, 150, 58, F(600, 38), INK, 'left');
    g.strokeStyle = '#48b9ec'; g.lineWidth = 9; g.beginPath(); g.arc(707, 55, 16, 0, 7); g.stroke(); sic(g, 'belt', 770, 55, 1, FAINT, 2.6); sic(g, 'belt', 828, 55, 1, FAINT, 2.6); g.fillStyle = FAINT; g.fillRect(879, 34, 2.5, 42);
    sic(g, 'phoneList', 925, 55, 1, INK, 3); txt(g, 'Phone List', 953, 57, F(500, 31), INK, 'left'); boxed(1137, 28, 100, 54, box('right')); sic(g, 'cloud', 1303, 55, 1.15, INK, 3); txt(g, `${amb}°`, 1400, 57, F(500, 34), INK, 'right');
    // CarPlay
    const X = 5, Y = 102, CPW = 995, CPH = 668, DW = 100;
    g.save(); roundRect(g, X, Y, CPW, CPH, 30); g.clip();
    if (state.page === 0) {                                                     // the map
      g.save(); if (!dark) g.filter = 'brightness(1.7) saturate(1.1)'; g.drawImage(map(), X - 20, Y - 110, 1100, 900); g.restore();
      for (const [c, w] of [['#1a3fa8', 19], ['#3d78ff', 12]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(X - 20 + RT[0], Y - 110 + RT[1]); for (let i = 2; i < RT.length; i += 6) g.bezierCurveTo(...[0, 1, 2, 3, 4, 5].map((k) => (k % 2 ? Y - 110 : X - 20) + RT[i + k])); g.stroke(); }
      g.fillStyle = '#37b0ea'; g.beginPath(); g.ellipse(552, 686, 66, 41, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(552, 656); g.lineTo(586, 708); g.quadraticCurveTo(552, 698, 518, 708); g.fill();
      g.fillStyle = 'rgba(58,62,72,0.92)'; roundRect(g, 118, 124, 146, 60, 28); g.fill(); txt(g, 'Search', 191, 156, F(600, 32), '#fff');
      for (const [k, y, c] of [['compass', 151, '#fff'], ['warn', 538, '#f0a93c'], ['zoom', 630, '#fff'], ['four', 722, '#fff']]) { g.fillStyle = 'rgba(34,36,44,0.95)'; g.beginPath(); g.arc(951, y, 33, 0, 7); g.fill(); sic(g, k, 951, y, k === 'compass' ? 1.1 : 1, c, 3.2); }
      g.fillStyle = 'rgba(34,36,44,0.95)'; roundRect(g, 900, 214, 78, 50, 16); g.fill(); txt(g, String(Math.round(truck()?.speed?.() ?? 0)), 939, 240, F(600, 34), '#fff');
      g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 5; txt(g, 'Google Maps', 117, 741, F(600, 30), '#fff', 'left'); g.shadowBlur = 0;
    } else {                                                                    // the icon page over the phone's wallpaper
      const q = g.createLinearGradient(X, Y + CPH, X + CPW, Y); q.addColorStop(0, '#0d3a1c'); q.addColorStop(0.45, '#07140e'); q.addColorStop(1, '#0c1420'); g.fillStyle = q; g.fillRect(X, Y, CPW, CPH);
      for (const [x, y, r, c] of [[-160, 120, 720, 'rgba(40,130,52,0.55)'], [1040, -40, 520, 'rgba(52,150,150,0.5)'], [1180, 900, 560, 'rgba(24,60,120,0.4)']]) { const w = g.createRadialGradient(x, y, r * 0.55, x, y, r); w.addColorStop(0, 'rgba(0,0,0,0)'); w.addColorStop(0.985, c); w.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = w; g.fillRect(X, Y, CPW, CPH); }
      [['phone', 'Phone', 0, 0], ['note', 'Music', 1, 0], ['news', 'News', 2, 0], ['pin', 'Google Maps', 3, 0], ['playing', 'Now Playing', 0, 1], ['podcasts', 'Podcasts', 1, 1], ['books', 'Audiobooks', 2, 1]].forEach(([k, n, i, j]) => {
        const x = 240 + i * 218, y = 258 + j * 296; tile(g, k, x, y, 148); g.font = F(500, 27); const w = g.measureText(n).width * SQ + 18; g.fillStyle = 'rgba(70,80,84,0.6)'; roundRect(g, x - w / 2, y + 87, w, 44, 7); g.fill(); txt(g, n, x, y + 110, F(500, 29), '#fff'); });
      for (let i = 0; i < 5; i++) { g.fillStyle = i === 1 ? '#fff' : 'rgba(200,205,210,0.45)'; g.beginPath(); g.arc(480 + i * 41, 750, i === 1 ? 10 : 8, 0, 7); g.fill(); }
    }
    // its dock: resize, clock, signal, battery, three apps, home
    g.fillStyle = dark ? 'rgba(62,74,68,0.94)' : 'rgba(172,178,184,0.94)'; g.fillRect(X, Y, DW, CPH); const D1 = dark ? '#fff' : '#22262e'; g.fillStyle = dark ? 'rgba(130,138,134,0.8)' : 'rgba(120,126,132,0.75)'; roundRect(g, X + 7, Y + 12, 86, 40, 20); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(X + 38, Y + 33); g.lineTo(X + 38, Y + 23); g.lineTo(X + 48, Y + 23); g.moveTo(X + 62, Y + 31); g.lineTo(X + 62, Y + 41); g.lineTo(X + 52, Y + 41); g.moveTo(X + 38, Y + 23); g.lineTo(X + 62, Y + 41); g.stroke();
    g.fillStyle = '#f08a1c'; roundRect(g, X + 5, Y + 56, 90, 42, 21); g.fill(); txt(g, time, X + 50, Y + 78, F(500, 27), '#fff'); for (let i = 0; i < 4; i++) { g.fillStyle = i ? FAINT : D1; g.fillRect(X + 6 + i * 10, Y + 126 - i * 5, 7, 6 + i * 5); } txt(g, 'LTE', X + 71, Y + 121, F(500, 26), D1);
    g.fillStyle = D1; roundRect(g, X + 24, Y + 146, 48, 26, 6); g.fill(); g.fillRect(X + 74, Y + 154, 4, 10); g.fillStyle = '#2bd34a'; g.beginPath(); g.arc(X + 50, Y + 199, 6, 0, 7); g.fill();
    tile(g, 'pin', X + 52, Y + 258, 70); tile(g, 'note', X + 52, Y + 334, 70); tile(g, 'phone', X + 52, Y + 411, 70); g.strokeStyle = D1; g.lineWidth = 5; roundRect(g, X + 33, Y + 589, 38, 38, 10); g.stroke();
    g.restore();
    g.fillStyle = INK; roundRect(g, 1008, 443, 8, 38, 4); g.fill();
    // Off-Road: tilt of the truck, level here
    { g.fillStyle = PANEL; g.fillRect(1022, 102, 383, 698); txt(g, 'Off-Road', 1210, 137, F(500, 36), BLUE2); const cx = 1213, cy = 488, R = 154, arc = (a, b, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, R, a, b); g.stroke(); };
      arc(0, 7, dark ? '#aab6cf' : '#6f7687', 4); const L2 = dark ? '#9ed4f2' : '#3f86b8'; arc(-0.52, 0.52, L2, 9); arc(Math.PI - 0.52, Math.PI + 0.52, L2, 9); g.strokeStyle = dark ? '#aab6cf' : '#6f7687'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx - 58, cy); g.moveTo(cx + 58, cy); g.lineTo(cx + R, cy); g.stroke();
      txt(g, '0', cx - 26, 305, F(500, 42), INK); txt(g, '0', cx + 26, 305, F(500, 42), INK); g.fillStyle = INK; g.beginPath(); g.moveTo(cx - 9, 304); g.lineTo(cx + 9, 304); g.lineTo(cx, 320); g.fill(); g.fillRect(cx - 2, 326, 4, 16); for (const [x, y] of [[cx + 4, 365], [cx + 4, 614], [cx - 122, 487], [cx + 122, 487]]) { g.fillStyle = PANEL; g.fillRect(x - 21, y - 16, 40, 32); txt(g, '0°', x, y, F(500, 28), INK); }
      topView(g, cx, cy); for (let i = 0; i < 8; i++) { g.fillStyle = i === 5 ? '#2f86ff' : FAINT; g.fillRect(1417, 310 + i * 39, 10, 31); } }
    // tabs
    const tab = (x0, x1, s, k, on) => { g.fillStyle = on ? '#0a50e6' : TAB; g.fillRect(x0, 806, x1 - x0, 98); if (!on) { g.fillStyle = FAINT; g.fillRect(x1 - 1.5, 814, 2, 82); } const c = on ? '#fff' : INK; if (s) txt(g, s, (x0 + x1) / 2, 829, F(500, 27), c); sic(g, k, (x0 + x1) / 2, s ? 868 : 856, 1, c, 3); };
    [['Audio', 'note'], ['CarPlay', 'carplay'], ['Nav', 'nav'], ['Fav', 'star'], ['Apps', 'grid'], ['Settings', 'sliders'], ['Features', 'car']].forEach(([s, k], i) => tab(i * 146.4, (i + 1) * 146.4, s, k, i === 1)); tab(1025, 1156, '', 'down'); tab(1156, 1283, '', 'up'); tab(1283, 1405, '', 'cards');
    if (state.boot < 1.2) { g.fillStyle = `rgba(0,0,0,${1 - Math.max(0, state.boot - 0.2)})`; g.fillRect(0, 0, W, H); }
    sy.update();
  }
  /** a crew cab pickup seen from above, for the Off-Road page */
  function topView(g, x, y) {
    g.save(); g.translate(x, y); g.lineJoin = 'round'; const P = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill(); };
    P([[-38, -74], [-28, -84], [28, -84], [38, -74], [44, -34], [46, 40], [58, 52], [60, 92], [-60, 92], [-58, 52], [-46, 40], [-44, -34]], '#c9ccd3'); P([[-36, -72], [-26, -80], [26, -80], [36, -72], [40, -34], [-40, -34]], '#e8eaee'); P([[-40, -32], [40, -32], [34, -10], [-34, -10]], '#20242e');
    P([[-38, -8], [38, -8], [40, 30], [-40, 30]], '#3a404d'); P([[-42, 36], [42, 36], [44, 84], [-44, 84]], '#5c6270'); g.fillStyle = '#e8eaee'; g.fillRect(-2, -32, 4, 62); for (const s of [-1, 1]) { P([[s * 44, -30], [s * 62, -34], [s * 62, -20], [s * 45, -20]], '#9aa0ac'); g.fillStyle = '#d8dbe1'; g.fillRect(s * 34 - 18, 88, 36, 7); }
    g.restore();
  }

  /** head-up display (0111, 1524): one small row of clock, speed, framed speed limit and temperature, the lane with its flag over the speed; most of the picture stays empty */
  function drawHud() {
    const g = hu.ctx, now = new Date(), c = '#fffdf6'; g.clearRect(0, 0, 1024, 256);
    txt(g, `${((now.getHours() + 11) % 12) + 1}:${String(now.getMinutes()).padStart(2, '0')}`, 141, 220, F(600, 42), c); txt(g, String(Math.round(truck()?.speed?.() ?? 0)), 524, 158, F(600, 80), c); txt(g, 'MPH', 524, 213, F(600, 44), c);
    g.strokeStyle = c; g.lineWidth = 5; roundRect(g, 700, 130, 84, 98, 4); g.stroke(); txt(g, 'SPEED', 742, 148, F(600, 24), c); txt(g, 'LIMIT', 742, 171, F(600, 24), c); txt(g, '25', 742, 203, F(600, 42), c); txt(g, `${Math.round(sys.outsideF ?? 58)}°`, 894, 212, F(600, 42), c);
    const b = '#bdf1ff'; g.strokeStyle = b; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(505, 73); g.lineTo(485, 112); g.moveTo(547, 73); g.lineTo(567, 112); g.moveTo(526, 72); g.lineTo(526, 88); g.moveTo(526, 98); g.lineTo(526, 112); g.moveTo(526, 28); g.lineTo(526, 62); g.stroke();
    g.fillStyle = b; g.beginPath(); g.moveTo(526, 28); g.quadraticCurveTo(544, 22, 563, 29); g.lineTo(563, 58); g.quadraticCurveTo(544, 51, 526, 58); g.fill(); g.clearRect(535, 32, 9, 8); g.clearRect(550, 34, 8, 8); g.clearRect(543, 42, 8, 8);
    hu.update();
  }

  /** draw only when what is shown has changed: every drawing is a new picture for the graphics chip */
  const last = {}, minute = () => Math.floor(Date.now() / 60000), once = (k, key, f) => { if (last[k] !== key) { last[k] = key; f(); } };
  const air = () => { const c = cabin()?.climate; return c ? `${c.on} ${c.left} ${c.right}` : ''; };
  /** everything the cluster shows, in one line; while a needle is still on its way every drawing counts as new */
  const clusterShows = () => { const t = truck(), rpm = t?.rpm?.() ?? 0, mph = t?.speed?.() ?? 0; return Math.abs(rpm - state.needleRpm) > 2 || Math.abs(mph - state.needleSpd) > 0.05 ? state.clock : [Math.round(rpm / 4), Math.round(mph * 10), t?.gear?.(), t?.currentGear?.(), t?.isRunning?.(), t?.ignitionOn?.(), Math.round(t?.boost?.() ?? 0), Math.round(t?.engineBrake?.() ?? 0), Math.round(sys.outsideF ?? 58), Math.min(1, state.boot), state.odo.toFixed(1), Math.round(state.warm * 130), cabin()?.version].join(); };
  drawOff(cl, CW, CH); drawOff(sy, SW, SH); drawHud();

  return {
    clusterMat, syncMat, hudMat,
    get dim() { return state.dim ?? 1; },                     // brightness of everything lit in the dash, against the camera's exposure
    lit(m) { hood = m; },                                       // what stands round the cluster and is lit by it
    nextPage() { state.page = 1 - state.page; state.acc2 = 9; }, page: diesel,
    update(dt) {
      const t = truck();
      const powered = t?.displaysOn?.() ?? t?.ignitionOn?.() ?? false;
      state.boot = powered ? state.boot + dt * 1.6 : 0;
      if (t?.speed) state.odo += (t.speed() / 3600) * dt;
      const running = t?.isRunning?.() ?? false; state.warm = Math.min(1, Math.max(0, state.warm + dt * (running ? (1.02 - state.warm) / 100 : -state.warm / 1500)));      // the engine is warm after some five minutes and stays so for a good while
      hudMat.opacity = creep(hudMat.opacity, running ? 0.95 : 0, dt * 4); hudMat.visible = hudMat.opacity > 0.01;
      state.acc += dt;
      if (powered !== state.lastPowered) { state.lastPowered = powered; state.acc = state.acc2 = 9; last.sync = last.cluster = null; if (!powered) { drawOff(cl, CW, CH); drawOff(sy, SW, SH); app.cabLook = 'off'; } }
      // auto-dim like the real displays: constant apparent brightness as the camera's exposure adapts at night
      const dim = Math.min(1, 0.95 / Math.max(0.3, app.renderer.toneMappingExposure)) * (0.30 + 0.70 * (cabin()?.dim ?? STEPS) / STEPS); clusterMat.color.setScalar(dim); if (hood) hood.emissiveIntensity = Math.min(1, state.boot) * dim * (app.isNight ? 1 : 0.07); syncMat.color.setScalar(dim * (app.isNight ? 0.92 : 0.62)); state.dim = dim; hudMat.color.setScalar(app.isNight ? dim : 1.6 / Math.max(0.3, app.renderer.toneMappingExposure));
      if (!powered) return;
      state.clock += dt;
      // canvas uploads cost real time: full rate only when the camera is in or near the cab
      const c = app.camera.position, near = Math.hypot(c.x - 3, c.y - 1.6, c.z) < 4.5, moving = running || state.boot < 1.6;
      state.acc2 = (state.acc2 || 0) + dt;
      if (state.acc > (near ? (moving ? 0.1 : 0.5) : 3)) { state.acc = 0; once('cluster', clusterShows(), drawCluster); if (running) once('hud', `${Math.round(t?.speed?.() ?? 0)} ${minute()} ${sys.outsideF}`, drawHud); }
      if (state.acc2 > (near ? (state.boot < 1.6 ? 0.1 : (t?.speed?.() ?? 0) > 1 ? 2.5 : 1) : 5)) { state.acc2 = 0; once('sync', `${state.page} ${air()} ${minute()} ${Math.round(sys.outsideF ?? 58)} ${app.isNight} ${Math.round(t?.speed?.() ?? 0)} ${Math.min(1.6, state.boot)}`, drawSync); if (state.boot >= 1.6) app.cabLook = `${state.page}${app.isNight}`; }          // cabLook: what glass and gloss mirror (lightzones.js)
    },
  };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
