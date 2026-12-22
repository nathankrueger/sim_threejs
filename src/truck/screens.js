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

  function arcGauge(g, cx, cy, r, frac, color, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2) {
    g.lineWidth = 7; g.strokeStyle = '#1f262e'; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
    g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = 12;
    g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * Math.max(0.001, frac)); g.stroke(); g.shadowBlur = 0;
  }

  const F = (w, px) => `${w} ${px}px "Helvetica Neue", Arial, sans-serif`;
  function txt(g, s, x, y, font, color, align = 'center') { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }

  /** 12" cluster, laid out like photo 1524: tach, gauge row + measurements card, big digital speed. */
  function drawCluster() {
    const g = cl.ctx, W = CW, H = CH, t = truck();
    const rpm = t?.rpm?.() ?? 0, mph = t?.speed?.() ?? 0, gear = t?.gear?.() ?? 'P', run = t?.isRunning?.() ?? false, ign = t?.ignitionOn?.() ?? false;
    state.needleRpm += (rpm - state.needleRpm) * 0.35; state.needleSpd += (mph - state.needleSpd) * 0.35;
    g.globalAlpha = 1; g.fillStyle = '#020305'; g.fillRect(0, 0, W, H);
    g.globalAlpha = Math.min(1, state.boot);
    const glow = g.createRadialGradient(W / 2, H * 1.1, 20, W / 2, H * 1.1, W * 0.5); glow.addColorStop(0, 'rgba(28,66,110,0.55)'); glow.addColorStop(1, 'rgba(6,12,20,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    // tachometer: thin ring, glowing blue sweep, red band
    const tx = 222, ty = 262, R = 158, A0 = Math.PI * 0.78, A1 = Math.PI * 2.02, an = (f) => A0 + (A1 - A0) * Math.min(1, Math.max(0, f));
    const ring = (cx, cy, r, a0, a1, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke(); };
    ring(tx, ty, R, A0, A1, '#27313c', 4); ring(tx, ty, R - 4, an(4 / 5), A1, '#d8352b', 9);
    for (let i = 0; i <= 25; i++) { const a = an(i / 25), maj = i % 5 === 0, r0 = R - (maj ? 26 : 15); g.strokeStyle = i >= 20 ? '#ff5a4a' : maj ? '#eef3f8' : '#66727f'; g.lineWidth = maj ? 4 : 2; g.beginPath(); g.moveTo(tx + Math.cos(a) * r0, ty + Math.sin(a) * r0); g.lineTo(tx + Math.cos(a) * (R - 4), ty + Math.sin(a) * (R - 4)); g.stroke(); if (maj) txt(g, String(i / 5), tx + Math.cos(a) * (R - 48), ty + Math.sin(a) * (R - 48), F(500, 30), i >= 20 ? '#ff6a5a' : '#eef3f8'); }
    const f = state.needleRpm / 5000;
    if (f > 0.005) { const grd = g.createRadialGradient(tx, ty, R * 0.62, tx, ty, R); grd.addColorStop(0, 'rgba(47,163,255,0)'); grd.addColorStop(1, 'rgba(47,163,255,0.75)'); g.fillStyle = grd; g.beginPath(); g.arc(tx, ty, R - 6, A0, an(f)); g.arc(tx, ty, R * 0.6, an(f), A0, true); g.fill(); }
    { const a = an(f); g.strokeStyle = '#9fd4ff'; g.shadowColor = BLUE; g.shadowBlur = 16; g.lineWidth = 7; g.beginPath(); g.moveTo(tx + Math.cos(a) * R * 0.58, ty + Math.sin(a) * R * 0.58); g.lineTo(tx + Math.cos(a) * (R - 6), ty + Math.sin(a) * (R - 6)); g.stroke(); g.shadowBlur = 0; }
    txt(g, 'RPMx1000', tx, ty + 62, F(400, 20), '#93a1b0'); txt(g, run ? 'DIESEL' : ign ? 'READY' : 'OFF', tx, ty + 8, F(600, 26), run ? '#dfe8f1' : '#7e8b99');
    // four small gauges
    const GA = [['C', 'H', run ? 0.5 : 0.14, 'temp'], ['L', 'H', run ? 0.56 : 0, 'oil'], ['C', 'H', run ? 0.44 : 0.1, 'trans'], ['E', 'F', 0.78, 'fuel']];
    GA.forEach(([lo, hi, v, k], i) => {
      const x = 560 + i * 138, y = 78, r = 36, a0 = Math.PI * 1.12, a1 = Math.PI * 1.88;
      ring(x, y, r, a0, a1, '#2c3742', 7); ring(x, y, r, a0, a0 + (a1 - a0) * v, k === 'fuel' ? '#e9eff5' : '#4fb2ff', 7);
      txt(g, lo, x - r, y + 14, F(400, 17), '#8794a2'); txt(g, hi, x + r, y + 14, F(400, 17), '#8794a2');
      g.strokeStyle = g.fillStyle = '#e9eff5'; g.lineWidth = 3;
      if (k === 'fuel') { g.strokeRect(x - 9, y - 12, 13, 22); g.beginPath(); g.moveTo(x + 4, y - 6); g.lineTo(x + 11, y - 1); g.lineTo(x + 11, y + 8); g.stroke(); }
      else if (k === 'oil') { g.beginPath(); g.moveTo(x - 14, y - 2); g.lineTo(x + 6, y - 2); g.lineTo(x + 14, y - 9); g.moveTo(x - 11, y - 2); g.lineTo(x - 9, y + 9); g.lineTo(x + 7, y + 9); g.lineTo(x + 9, y - 2); g.stroke(); }
      else { g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x, y + 3); g.moveTo(x, y - 9); g.lineTo(x + 7, y - 9); g.moveTo(x, y - 3); g.lineTo(x + 7, y - 3); g.stroke(); g.beginPath(); g.arc(x, y + 7, 5, 0, 7); g.fill(); }
    });
    // measurements card
    const px = 508, py = 128, pw = 520, ph = 292;
    g.fillStyle = 'rgba(13,24,38,0.9)'; roundRect(g, px, py, pw, ph, 14); g.fill();
    const hd = g.createLinearGradient(px, 0, px + pw, 0); hd.addColorStop(0, 'rgba(30,99,184,0.15)'); hd.addColorStop(0.5, '#1f63b4'); hd.addColorStop(1, 'rgba(30,99,184,0.15)'); g.fillStyle = hd; g.fillRect(px + 6, py + 8, pw - 12, 46);
    const boost = t?.boost?.() ?? 0, eb = t?.engineBrake?.() ?? 0, amb = Math.round(sys.outsideF ?? 58);
    txt(g, run ? 'Diesel Measurements' : 'General Measurements', px + pw / 2, py + 32, F(600, 27), '#ffffff');
    const rows = run ? [['Turbo Boost', `${Math.round(boost)}`, 'psi'], ['Exhaust Brake', `${Math.round(eb)}`, '%'], ['Exhaust Filter', '65', '%'], ['DEF Level', '72', '%']]
      : [['Engine Coolant Temp', `${amb + 6}`, '°F'], ['Transmission Temp', `${amb + 3}`, '°F'], ['Engine Oil Temp', `${amb + 5}`, '°F'], ['Battery Voltage', ign ? '12.6' : '12.5', 'v']];
    rows.forEach(([k, v, u], i) => { const y = py + 92 + i * 52; if (i) { g.fillStyle = 'rgba(120,150,180,0.16)'; g.fillRect(px + 24, y - 27, pw - 48, 1.5); } g.fillStyle = '#4fb2ff'; g.beginPath(); g.arc(px + 38, y, 6, 0, 7); g.fill(); txt(g, k, px + 60, y, F(400, 27), '#d5dee8', 'left'); txt(g, v, px + pw - 62, y, F(600, 29), '#ffffff', 'right'); txt(g, u, px + pw - 54, y + 2, F(400, 19), '#9fb0c1', 'left'); });
    // speed (right)
    const sx = W - 222, sy2 = 262; ring(sx, sy2, R, A0 - 0.18, A1 + 0.5, '#27313c', 4); if (state.needleSpd > 0.3) ring(sx, sy2, R, A0 - 0.18, A0 - 0.18 + (A1 - A0 + 0.68) * Math.min(1, state.needleSpd / 100), BLUE, 8);
    txt(g, String(Math.round(state.needleSpd)), sx, sy2 - 10, F(600, 118), '#ffffff'); txt(g, 'MPH', sx, sy2 + 66, F(400, 24), '#93a1b0'); txt(g, '0', sx - 122, sy2 + 122, F(400, 19), '#93a1b0'); txt(g, '100', sx + 122, sy2 + 122, F(400, 19), '#93a1b0');
    // speed-limit sign, telltales
    g.strokeStyle = '#eef3f8'; g.lineWidth = 3; g.strokeRect(W - 74, 34, 46, 58); txt(g, 'LIMIT', W - 51, 48, F(600, 13), '#eef3f8'); txt(g, '55', W - 51, 72, F(700, 28), '#eef3f8');
    if (!run) { txt(g, '⚠', 52, 62, F(600, 34), '#ffb02e'); txt(g, 'PARK', 122, 62, F(700, 20), '#ff4a3c'); }
    // gear strip + info line
    const cur = t?.currentGear?.() ?? 1; let x = 470;
    for (const q of ['P', 'R', 'N', 'D', 'M', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']) { const on = q === gear || (gear === 'D' && q === String(cur)); g.font = F(on ? 700 : 500, on ? 38 : 27); const w = g.measureText(q).width; txt(g, q, x + w / 2, 466, g.font, on ? ORANGE : '#aab6c3'); x += w + (q === 'M' ? 22 : 12); }
    txt(g, `${amb}°F`, 60, 536, F(500, 26), '#dfe7ef', 'left'); txt(g, `${state.odo.toFixed(1)} mi`, W - 60, 536, F(500, 26), '#dfe7ef', 'right');
    txt(g, run ? 'Range 512 mi' : ign ? 'Accessory mode' : 'To start: press brake, push ENGINE START', W / 2, 536, F(400, 25), run ? '#b9c7d5' : '#ffd08a');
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
