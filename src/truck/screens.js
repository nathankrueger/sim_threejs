// Live canvas screens: 12" digital cluster, 12" SYNC 4 touchscreen and the
// head-up display. They read engine state from app.devices.truck and camper
// systems from core/systems.js, redrawing ~10x/s when powered.
import * as THREE from 'three';
import { screenCanvas } from '../core/textures.js';
import { sys, level } from '../core/systems.js';

const ORANGE = '#ff7a1a', BLUE = '#2fa3ff', DIM = '#7b8794';

export function buildScreens(app) {
  const CW = 1536, CH = 582, SW = 1440, SH = 810;
  const cl = screenCanvas(CW, CH);
  const sy = screenCanvas(SW, SH);
  const hu = screenCanvas(512, 180);
  const mk = (s) => new THREE.MeshBasicMaterial({ map: s.texture, toneMapped: false });
  const clusterMat = mk(cl), syncMat = mk(sy);
  const hudMat = new THREE.MeshBasicMaterial({ map: hu.texture, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const state = { page: 0, acc: 0, odo: 2660.3, tripMi: 0, boot: 0, needleRpm: 0, needleSpd: 0, lastPowered: null, clock: 47, page0: 0 };
  const truck = () => app.devices.truck;

  function drawOff(s, w, h) {
    const g = s.ctx;
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#050608'); grd.addColorStop(1, '#0d1014');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.025)'; g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.45, 0); g.lineTo(w * 0.2, h); g.lineTo(0, h); g.fill();
    s.update();
  }

  const F = (w, px) => `${w} ${px}px "Helvetica Neue", Arial, sans-serif`;
  function txt(g, s, x, y, font, color, align = 'center') { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }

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
    const GA = [['C', 'H', run ? 0.5 : 0.12, 'temp'], ['L', 'H', run ? 0.55 : 0.02, 'oil'], ['C', 'H', run ? 0.44 : 0.10, 'trans'], ['E', 'F', 0.78, 'fuel']];
    GA.forEach(([lo, hi, v, k], i) => {
      const x = 556 + i * 145, y = 84, r = 43, a0 = Math.PI * 0.98, a1 = Math.PI * 2.02, a = a0 + (a1 - a0) * v, ring = (p, q, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, p, q); g.stroke(); };
      ring(a0, a1, '#27506f', 4); ring(a0, a, '#4db4ff', 7); if (k === 'temp') ring(a1 - 0.42, a1, '#ff3040', 7); if (k === 'trans') { ring(a1 - 0.85, a1 - 0.36, '#ffd23c', 6); ring(a1 - 0.36, a1, '#ff3040', 6); } if (k === 'oil') ring(a0, a0 + 0.2, '#ff3040', 6);
      g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7)); g.lineTo(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10)); g.stroke();
      icon(g, k, x, y - 4, 1.12); txt(g, lo, x - 45, y + 32, F(600, 29), WHT); txt(g, hi, x + 45, y + 32, F(600, 29), WHT); if (k === 'fuel') { txt(g, '512', x, y + 32, F(600, 27), WHT); txt(g, 'mi to E', x, y + 58, F(500, 21), WHT); }
    });
    // measurements
    const px = 524, pw = 478, boost = t?.boost?.() ?? 0, eb = t?.engineBrake?.() ?? 0, amb = Math.round(sys.outsideF ?? 58);
    { const q = g.createLinearGradient(0, 166, 0, 220); q.addColorStop(0, '#2d74ab'); q.addColorStop(1, '#1d5688'); g.fillStyle = q; g.fillRect(px, 166, pw, 54); } txt(g, run ? 'Diesel Measurements' : 'General Measurements', px + pw / 2, 194, F(700, 33), '#ffffff');
    const rows = run ? [['turbo', 'Turbo Boost', `${Math.round(boost)}`, 'psi'], ['brake', 'Engine Brake', `${Math.round(eb)}`, '%'], ['filter', 'Exhaust Filter', '65', '%'], ['def', 'DEF Level', '72', '%']]
      : [['temp', 'Engine Coolant Temp', `${amb + 6}`, '°F'], ['trans', 'Transmission Temp', `${amb + 3}`, '°F'], ['temp', 'Engine Oil Temp', `${amb + 5}`, '°F'], ['batt', 'Battery Voltage', ign ? '12.6' : '12.5', 'v']];
    rows.forEach(([ic, k, v, u], i) => { const y = 256 + i * 60; icon(g, ic, px + 48, y, 0.98); txt(g, k, px + 78, y, F(600, 29), WHT, 'left'); g.font = F(600, 24); const uw = g.measureText(u).width; txt(g, u, px + pw - 8, y + 1, F(600, 24), WHT, 'right'); txt(g, v, px + pw - 10 - uw, y, F(600, 31), WHT, 'right'); });
    // speed
    const sx = 1262, sy2 = 322, R2 = 166; dial(g, sx, sy2, R2, A0, A1, state.needleSpd / 100, [[0, '#0a4df0'], [0.4, '#2f9bff'], [0.75, '#9fe4ff'], [1, '#e8fbff']]);
    txt(g, String(Math.round(state.needleSpd)), sx, sy2 - 8, F(600, 142), '#ffffff'); txt(g, 'MPH', sx, sy2 + 78, F(500, 25), WHT); txt(g, '0', sx - 76, sy2 + 146, F(500, 31), WHT); txt(g, '100', sx + 80, sy2 + 146, F(500, 31), WHT);
    for (let i = 1; i < 10; i++) { const a = A0 + ((A1 - A0) * i) / 10; g.fillStyle = '#6f8ba0'; g.beginPath(); g.arc(sx + Math.cos(a) * (R2 + 36), sy2 + Math.sin(a) * (R2 + 36), 2.2, 0, 7); g.fill(); }
    // speed-limit sign and telltales, lower right
    g.fillStyle = '#e8edf2'; roundRect(g, W - 82, 396, 54, 72, 5); g.fill(); txt(g, 'SPEED', W - 55, 408, F(700, 12), '#20262d'); txt(g, 'LIMIT', W - 55, 421, F(700, 12), '#20262d'); txt(g, '55', W - 55, 448, F(700, 34), '#20262d');
    // status bar with its chevron notch
    g.fillStyle = '#243240'; g.fillRect(0, 494, W, 72); g.fillStyle = '#3b4c5e'; g.fillRect(0, 494, W, 2.5); g.fillStyle = '#152029'; g.beginPath(); g.moveTo(488, 494); g.lineTo(1000, 494); g.lineTo(968, 566); g.lineTo(520, 566); g.closePath(); g.fill();
    const cur = t?.currentGear?.() ?? 1; let x = 78;
    for (const q of ['P', 'R', 'N', 'D', 'M', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']) { const n = +q > 0, on = q === gear || (gear === 'D' && q === String(cur)); g.font = F(700, on && !n ? 58 : n ? 32 : 44); const w = g.measureText(q).width; txt(g, q, x + w / 2, on && !n ? 526 : n ? 536 : 530, g.font, on ? ORANGE : WHT); x += w + (n ? 5 : 4); }
    txt(g, run || !ign ? '' : 'Accessory mode', 744, 531, F(500, 26), '#ffd08a'); if (!ign) txt(g, 'Press brake + ENGINE START', 744, 531, F(500, 29), '#ffd08a');
    txt(g, 'NW', 1052, 531, F(500, 30), WHT); txt(g, `${state.odo.toFixed(1)} mi`, 1262, 531, F(500, 31), WHT); txt(g, `${amb}°F`, 1440, 531, F(500, 27), WHT);
    if (!run) { txt(g, 'PARK', 92, 60, F(700, 26), '#ff4a3c'); g.strokeStyle = '#ff4a3c'; g.lineWidth = 3; roundRect(g, 50, 42, 84, 34, 6); g.stroke(); }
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

  /** 12" SYNC touchscreen: status bar, app rail, page, Ford climate bar. */
  function drawSync() {
    const g = sy.ctx, W = SW, H = SH, t = truck(), now = new Date(), hh = ((now.getHours() + 11) % 12) + 1, mm = String(now.getMinutes()).padStart(2, '0'), amb = Math.round(sys.outsideF ?? 58);
    const L = 104, T = 58, B = 92, pw = W - L, ph = H - T - B;
    g.fillStyle = '#0a0d11'; g.fillRect(0, 0, W, H);
    const card = (x, y, w, h, c = '#161c24') => { g.fillStyle = c; roundRect(g, x, y, w, h, 18); g.fill(); };
    g.save(); g.beginPath(); g.rect(L, T, pw, ph); g.clip();
    if (state.page < 2) {                                                       // home (map + cards) / full-screen map
      const full = state.page === 1, mw = full ? pw : 760;
      g.save(); roundRect(g, L + 8, T + 8, mw - 16, ph - 16, 18); g.clip(); g.drawImage(map(), L - 60, T - 40, 1100 * (full ? 1.25 : 1), 900 * (full ? 1.25 : 1));
      const k = full ? 1.25 : 1, ox = L - 60, oy = T - 40; for (const [c, w] of [['#0b3f9e', 20], ['#3f8cff', 13]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(ox + RT[0] * k, oy + RT[1] * k); for (let i = 2; i < RT.length; i += 6) g.bezierCurveTo(ox + RT[i] * k, oy + RT[i + 1] * k, ox + RT[i + 2] * k, oy + RT[i + 3] * k, ox + RT[i + 4] * k, oy + RT[i + 5] * k); g.stroke(); }
      const cx = ox + 498 * k, cy = oy + 560 * k; g.fillStyle = 'rgba(63,140,255,0.25)'; g.beginPath(); g.arc(cx, cy, 42, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 22, 0, 7); g.fill(); g.fillStyle = '#2f7dff'; g.beginPath(); g.moveTo(cx, cy - 15); g.lineTo(cx + 11, cy + 10); g.lineTo(cx, cy + 4); g.lineTo(cx - 11, cy + 10); g.fill();
      g.restore();
      card(L + 26, T + 26, 330, 104, '#0f6b52'); g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); g.moveTo(L + 66, T + 106); g.lineTo(L + 66, T + 70); g.quadraticCurveTo(L + 66, T + 56, L + 82, T + 56); g.lineTo(L + 100, T + 56); g.moveTo(L + 88, T + 44); g.lineTo(L + 101, T + 56); g.lineTo(L + 88, T + 68); g.stroke();
      txt(g, '3.7 mi', L + 128, T + 60, F(700, 38), '#fff', 'left'); txt(g, 'Forest Road', L + 128, T + 100, F(400, 26), '#d5f2e8', 'left');
      card(L + 26, T + ph - 92, 300, 66, 'rgba(12,17,23,0.92)'); txt(g, `${hh}:${mm}`, L + 60, T + ph - 58, F(600, 28), '#fff', 'left'); txt(g, '24 min · 11 mi', L + 150, T + ph - 58, F(400, 24), '#a9b6c4', 'left');
      if (!full) {
        const x = L + 760, w = pw - 768, h1 = (ph - 24) * 0.52;
        card(x, T + 8, w, h1); const art = g.createLinearGradient(x, T, x + 130, T + 150); art.addColorStop(0, '#e0853a'); art.addColorStop(0.5, '#a83a5a'); art.addColorStop(1, '#2c2f6e'); g.fillStyle = art; roundRect(g, x + 22, T + 30, 124, 124, 12); g.fill(); g.fillStyle = 'rgba(12,14,30,0.75)'; g.beginPath(); g.moveTo(x + 22, T + 142); g.lineTo(x + 60, T + 84); g.lineTo(x + 86, T + 118); g.lineTo(x + 108, T + 96); g.lineTo(x + 146, T + 142); g.lineTo(x + 146, T + 154); g.lineTo(x + 22, T + 154); g.fill();
        txt(g, 'Timberline', x + 166, T + 62, F(600, 30), '#fff', 'left'); txt(g, 'Campfire FM', x + 166, T + 102, F(400, 24), '#9fb0c1', 'left');
        g.fillStyle = '#2b3541'; roundRect(g, x + 22, T + 180, w - 44, 7, 3); g.fill(); g.fillStyle = '#e9eff5'; roundRect(g, x + 22, T + 180, (w - 44) * ((state.clock / 210) % 1), 7, 3); g.fill();
        const my = T + 8 + h1 - 46, mc = x + w / 2; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(mc - 12, my - 18); g.lineTo(mc - 12, my + 18); g.moveTo(mc + 12, my - 18); g.lineTo(mc + 12, my + 18); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(mc + s * 78, my - 15); g.lineTo(mc + s * 102, my); g.lineTo(mc + s * 78, my + 15); g.fill(); g.fillRect(mc + s * 104 - (s < 0 ? 4 : 0), my - 15, 4, 30); }
        const y2 = T + 16 + h1, h2 = ph - 24 - h1; card(x, y2, w, h2); txt(g, 'Camper', x + 24, y2 + 34, F(600, 27), '#fff', 'left');
        [['Fresh', level('fresh'), '#3f9bff'], ['Grey', level('grey'), '#e7a94c'], ['Battery', sys.battery.soc, '#45c97a'], ['Propane', (sys.propane.a + sys.propane.b) / 2, '#ff8a4a']].forEach(([n, f, c], i) => { const y = y2 + 78 + i * ((h2 - 96) / 4); txt(g, n, x + 24, y, F(400, 23), '#b9c7d5', 'left'); g.fillStyle = '#26303b'; roundRect(g, x + 126, y - 8, w - 226, 16, 8); g.fill(); g.fillStyle = c; roundRect(g, x + 126, y - 8, Math.max(16, (w - 226) * f), 16, 8); g.fill(); txt(g, `${Math.round(f * 100)}%`, x + w - 24, y, F(600, 22), '#fff', 'right'); });
      }
    } else {                                                                    // camper systems
      txt(g, 'Northern Lite 10-2EXCD LE', L + 40, T + 52, F(600, 36), '#fff', 'left');
      const R = [['Fresh water', level('fresh'), `${sys.fresh.toFixed(1)} gal`, '#3f9bff'], ['Grey tank', level('grey'), `${sys.grey.toFixed(1)} gal`, '#e7a94c'], ['Black tank', level('black'), `${sys.black.toFixed(1)} gal`, '#b98a5a'], ['Battery', sys.battery.soc, `${sys.battery.volts.toFixed(1)} V`, '#45c97a'], ['Propane A', sys.propane.a, `${Math.round(sys.propane.a * 100)}%`, '#ff8a4a'], ['Propane B', sys.propane.b, `${Math.round(sys.propane.b * 100)}%`, '#ff8a4a']];
      const cw = (pw - 80) / 3, chh = (ph - 120) / 2; R.forEach(([n, f, v, c], i) => { const x = L + 24 + (i % 3) * (cw + 16), y = T + 96 + Math.floor(i / 3) * (chh + 14); card(x, y, cw, chh); const cx = x + cw / 2, cy = y + chh * 0.46, r = Math.min(cw, chh) * 0.29; g.lineCap = 'round'; g.lineWidth = 16; g.strokeStyle = '#26303b'; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * Math.max(0.01, f))); g.stroke(); txt(g, `${Math.round(f * 100)}%`, cx, cy, F(700, 38), '#fff'); txt(g, n, cx, y + chh - 52, F(500, 25), '#d5dee8'); txt(g, v, cx, y + chh - 22, F(400, 21), '#93a1b0'); });
    }
    g.restore();
    // status bar + app rail
    txt(g, `${hh}:${mm}`, W / 2, T / 2 + 2, F(600, 30), '#fff'); txt(g, `${amb}°`, L + 14, T / 2 + 2, F(500, 26), '#dfe7ef', 'left');
    for (let i = 0; i < 4; i++) { g.fillStyle = i < 3 ? '#fff' : '#4c5865'; g.fillRect(W - 150 + i * 10, T / 2 + 10 - i * 5, 6, 8 + i * 5); } g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.strokeRect(W - 78, T / 2 - 9, 38, 20); g.fillStyle = '#fff'; g.fillRect(W - 74, T / 2 - 5, 24, 12); g.fillRect(W - 38, T / 2 - 3, 4, 8);
    const apps = [['#2f7dff', 'map'], ['#e2475a', 'music'], ['#2fb65d', 'phone'], ['#e08a2e', 'camper'], ['#5b6673', 'grid']];
    apps.forEach(([c, k], i) => {
      const x = 22, y = T + 22 + i * ((ph - 30) / 5), s = 62; const q = g.createLinearGradient(x, y, x, y + s); q.addColorStop(0, c); q.addColorStop(1, shade(c)); g.fillStyle = q; roundRect(g, x, y, s, s, 15); g.fill(); g.save(); g.translate(x + s / 2, y + s / 2); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath();
      if (k === 'map') { g.moveTo(0, -18); g.lineTo(13, 15); g.lineTo(0, 8); g.lineTo(-13, 15); g.closePath(); g.fill(); }
      if (k === 'music') { g.moveTo(-6, 12); g.lineTo(-6, -14); g.lineTo(12, -18); g.lineTo(12, 8); g.stroke(); g.beginPath(); g.arc(-10, 12, 5, 0, 7); g.arc(8, 8, 5, 0, 7); g.fill(); }
      if (k === 'phone') { g.lineWidth = 9; g.arc(8, -8, 20, Math.PI * 0.55, Math.PI * 0.98); g.stroke(); }
      if (k === 'camper') { g.moveTo(-18, 10); g.lineTo(-18, -8); g.lineTo(-12, -14); g.lineTo(18, -14); g.lineTo(18, 10); g.closePath(); g.stroke(); g.strokeRect(-8, -7, 10, 8); }
      if (k === 'grid') { for (const a of [-9, 9]) for (const b of [-9, 9]) g.fillRect(a - 6, b - 6, 12, 12); }
      g.restore();
    });
    // climate bar
    g.fillStyle = '#05070a'; g.fillRect(0, H - B, W, B); g.fillStyle = '#1c232b'; g.fillRect(0, H - B, W, 2);
    for (const [x, n] of [[120, 'Driver'], [W - 120, 'Passenger']]) { txt(g, '70°', x, H - B / 2 - 6, F(600, 40), '#fff'); txt(g, n, x, H - 18, F(400, 17), '#8391a0'); txt(g, '‹', x - 70, H - B / 2 - 8, F(400, 44), '#93a1b0'); txt(g, '›', x + 70, H - B / 2 - 8, F(400, 44), '#93a1b0'); }
    ['Home', 'Map', 'Camper'].forEach((n, i) => { const x = W / 2 + (i - 1) * 190, on = i === state.page; if (on) { g.fillStyle = '#16365e'; roundRect(g, x - 80, H - B + 18, 160, 54, 27); g.fill(); } txt(g, n, x, H - B + 46, F(on ? 600 : 400, 27), on ? '#9fd0ff' : '#93a1b0'); });
    if (state.boot < 1.2) { g.fillStyle = `rgba(0,0,0,${1 - Math.max(0, state.boot - 0.2)})`; g.fillRect(0, 0, W, H); }
    sy.update();
  }
  function shade(h) { const n = parseInt(h.slice(1), 16), f = (k) => Math.round(((n >> k) & 255) * 0.62); return `rgb(${f(16)},${f(8)},${f(0)})`; }

  function drawHud() {
    const g = hu.ctx, W = 512, H = 180;
    g.clearRect(0, 0, W, H);
    const t = truck();
    g.fillStyle = '#c8f5ff'; g.font = '600 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(Math.round(t?.speed?.() ?? 0)), W / 2, 80);
    g.font = '20px Arial'; g.fillText('MPH', W / 2, 130);
    g.strokeStyle = '#c8f5ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(70, 110); g.lineTo(70, 50); g.lineTo(55, 65); g.moveTo(70, 50); g.lineTo(85, 65); g.stroke();
    g.font = '18px Arial'; g.fillText('3.7 mi', 70, 140);
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(410, 40, 50, 64); g.fillStyle = '#fff'; g.font = '700 30px Arial'; g.fillText('55', 435, 82);
    hu.update();
  }

  drawOff(cl, CW, CH); drawOff(sy, SW, SH); drawHud();

  return {
    clusterMat, syncMat, hudMat,
    nextPage() { state.page = (state.page + 1) % 3; state.acc2 = 9; },
    update(dt) {
      const t = truck();
      const powered = t?.displaysOn?.() ?? t?.ignitionOn?.() ?? false;
      state.boot = powered ? state.boot + dt * 1.6 : 0;
      if (t?.speed) state.odo += (t.speed() / 3600) * dt;
      const running = t?.isRunning?.() ?? false;
      hudMat.opacity += ((running ? 0.85 : 0) - hudMat.opacity) * Math.min(1, dt * 4);
      state.acc += dt;
      if (powered !== state.lastPowered) { state.lastPowered = powered; state.acc = state.acc2 = 9; if (!powered) { drawOff(cl, CW, CH); drawOff(sy, SW, SH); } }
      // auto-dim like the real displays: constant apparent brightness as the camera's exposure adapts at night
      const dim = Math.min(1, 0.95 / Math.max(0.3, app.renderer.toneMappingExposure)); clusterMat.color.setScalar(dim); syncMat.color.setScalar(dim * 0.92);
      if (!powered) return;
      state.clock += dt;
      // canvas uploads cost real time: full rate only when the camera is in or near the cab
      const c = app.camera.position, near = Math.hypot(c.x - 3, c.y - 1.6, c.z) < 4.5, moving = running || state.boot < 1.6;
      state.acc2 = (state.acc2 || 0) + dt;
      if (state.acc > (near ? (moving ? 0.1 : 0.5) : 3)) { state.acc = 0; drawCluster(); if (running) drawHud(); }
      if (state.acc2 > (near ? (state.boot < 1.6 ? 0.1 : 1) : 5)) { state.acc2 = 0; drawSync(); }
    },
  };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
