// Live canvas screens: 12" digital cluster, 12" SYNC 4 touchscreen and the
// head-up display. They read engine state from app.devices.truck and camper
// systems from core/systems.js, redrawing ~10x/s when powered.
import * as THREE from 'three';
import { screenCanvas } from '../core/textures.js';
import { sys, level } from '../core/systems.js';

const ORANGE = '#ff7a1a', BLUE = '#2fa3ff', DIM = '#7b8794';

export function buildScreens(app) {
  const cl = screenCanvas(1024, 388);
  const sy = screenCanvas(1024, 640);
  const hu = screenCanvas(512, 180);
  const mk = (s) => new THREE.MeshBasicMaterial({ map: s.texture, toneMapped: false });
  const clusterMat = mk(cl), syncMat = mk(sy);
  const hudMat = new THREE.MeshBasicMaterial({ map: hu.texture, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const state = { page: 0, acc: 0, odo: 2660.3, tripMi: 0, boot: 0, needleRpm: 0, needleSpd: 0, lastPowered: null };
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

  function drawCluster() {
    const g = cl.ctx, W = 1024, H = 388;
    const t = truck();
    const rpm = t?.rpm?.() ?? 0, mph = t?.speed?.() ?? 0, gear = t?.gear?.() ?? 'P';
    state.needleRpm += (rpm - state.needleRpm) * 0.35;
    state.needleSpd += (mph - state.needleSpd) * 0.35;
    const bg = g.createRadialGradient(W / 2, H * 0.4, 40, W / 2, H / 2, W * 0.6); bg.addColorStop(0, '#0e1620'); bg.addColorStop(1, '#03060a');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const boot = Math.min(1, state.boot);
    g.globalAlpha = boot;
    // tach (left)
    const tcx = 170, tcy = 200, tr = 118;
    arcGauge(g, tcx, tcy, tr, state.needleRpm / 5000, BLUE);
    g.strokeStyle = '#e23a2e'; g.lineWidth = 7; g.beginPath(); g.arc(tcx, tcy, tr, Math.PI * 0.8 + Math.PI * 1.4 * 0.8, Math.PI * 2.2); g.stroke();
    g.fillStyle = '#dfe6ee'; g.font = '600 22px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i <= 5; i++) { const a = Math.PI * 0.8 + Math.PI * 1.4 * (i / 5); g.fillStyle = i >= 4 ? '#ff5a4a' : '#dfe6ee'; g.fillText(String(i), tcx + Math.cos(a) * (tr - 26), tcy + Math.sin(a) * (tr - 26)); }
    // needle
    const na = Math.PI * 0.8 + Math.PI * 1.4 * Math.min(1, state.needleRpm / 5000);
    g.strokeStyle = '#ff4a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(tcx + Math.cos(na) * 30, tcy + Math.sin(na) * 30); g.lineTo(tcx + Math.cos(na) * (tr - 6), tcy + Math.sin(na) * (tr - 6)); g.stroke();
    g.fillStyle = DIM; g.font = '14px Arial'; g.fillText('RPMx1000', tcx, tcy + 50);
    // speedo (right)
    const scx = W - 170, scy = 200;
    arcGauge(g, scx, scy, tr, state.needleSpd / 100, BLUE);
    g.fillStyle = '#f3f6fa'; g.font = '600 64px Arial'; g.fillText(String(Math.round(state.needleSpd)), scx, scy - 4);
    g.fillStyle = DIM; g.font = '16px Arial'; g.fillText('MPH', scx, scy + 40);
    g.font = '14px Arial'; g.fillText('0', scx - 75, scy + 92); g.fillText('100', scx + 75, scy + 92);
    // top gauge icons: coolant, oil, trans temps + fuel
    const icons = [['C', 'H', 0.5], ['L', 'H', 0.55], ['C', 'H', 0.45], ['E', 'F', 0.78]];
    icons.forEach(([a, b, f], i) => {
      const x = 395 + i * 78, y = 44;
      g.strokeStyle = '#2b3642'; g.lineWidth = 5; g.beginPath(); g.arc(x, y + 10, 22, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      g.strokeStyle = '#e8eef4'; g.beginPath(); g.arc(x, y + 10, 22, Math.PI * 1.15, Math.PI * (1.15 + 0.7 * (t?.ignitionOn?.() ? f : 0))); g.stroke();
      g.fillStyle = DIM; g.font = '11px Arial'; g.fillText(a, x - 22, y + 22); g.fillText(b, x + 22, y + 22);
    });
    // center panel: Diesel Measurements (photo 7664)
    const px = 360, py = 92, pw = 304, ph = 200;
    g.fillStyle = 'rgba(20,32,48,0.75)'; roundRect(g, px, py, pw, ph, 10); g.fill();
    g.fillStyle = '#1b5fb0'; roundRect(g, px + 10, py + 8, pw - 20, 30, 6); g.fill();
    g.fillStyle = '#fff'; g.font = '600 18px Arial'; g.fillText('Diesel Measurements', px + pw / 2, py + 23);
    const boost = t?.boost?.() ?? 0, eb = t?.engineBrake?.() ?? 0;
    const rows = [['Turbo Boost', `${Math.round(boost)} psi`], ['Engine Brake', `${Math.round(eb)}%`], ['Exhaust Filter', '65%'], ['DEF Level', '72%']];
    g.textAlign = 'left'; g.font = '17px Arial';
    rows.forEach(([k, v], i) => { const y = py + 66 + i * 34; g.fillStyle = '#cfd8e2'; g.fillText(k, px + 22, y); g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(v, px + pw - 22, y); g.textAlign = 'left'; });
    g.textAlign = 'center';
    // gear strip PRNDM12345678910
    const strip = ['P', 'R', 'N', 'D', 'M', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
    const cur = t?.currentGear?.() ?? 1;
    let x = 300; g.font = '600 20px Arial';
    for (const s of strip) {
      const active = s === gear || (gear === 'D' && s === String(cur));
      g.fillStyle = active ? ORANGE : '#d6dde4';
      if (active && s === gear) { g.font = '700 24px Arial'; }
      const w = g.measureText(s).width; g.fillText(s, x + w / 2, 352); x += w + 6; g.font = '600 20px Arial';
    }
    g.fillStyle = DIM; g.font = '16px Arial'; g.textAlign = 'right'; g.fillText(`${state.odo.toFixed(1)} mi`, W - 290, 352);
    g.textAlign = 'left'; g.fillText(`${Math.round(sys.outsideF)}°F`, 300 - 0, 20);
    g.globalAlpha = 1;
    cl.update();
  }

  function drawSync() {
    const g = sy.ctx, W = 1024, H = 640;
    const t = truck();
    const now = new Date(); const hh = ((now.getHours() + 11) % 12) + 1, mm = String(now.getMinutes()).padStart(2, '0');
    // background
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0b2238'); bg.addColorStop(1, '#17384f');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // left dock (CarPlay)
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, 120, H - 70);
    g.fillStyle = '#fff'; g.font = '600 30px Arial'; g.textAlign = 'center'; g.fillText(`${hh}:${mm}`, 60, 46);
    g.font = '16px Arial'; g.fillStyle = '#bbb'; g.fillText('LTE', 60, 72);
    const dock = ['#34c759', '#fc3c44', '#0a84ff'];
    dock.forEach((c, i) => { g.fillStyle = c; roundRect(g, 30, 110 + i * 86, 60, 60, 14); g.fill(); });
    if (state.page === 0) { // CarPlay home
      const apps = [['Phone', '#34c759'], ['Music', '#fc3c44'], ['Maps', '#0a84ff'], ['Messages', '#34c759'], ['Now Playing', '#ff375f'], ['Podcasts', '#9f5bd8'], ['Audiobooks', '#ff9500'], ['Settings', '#8e8e93']];
      apps.forEach(([n, c], i) => {
        const x = 200 + (i % 4) * 200, y = 90 + Math.floor(i / 4) * 220;
        g.fillStyle = c; roundRect(g, x, y, 120, 120, 28); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x + 60, y + 60, 26, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.font = '22px Arial'; g.textAlign = 'center'; g.fillText(n, x + 60, y + 155);
      });
    } else if (state.page === 1) { // navigation map
      g.fillStyle = '#2d3a2c'; g.fillRect(120, 0, W - 120, H - 70);
      for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(120,150,110,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(120 + ((i * 97) % 900), 0); g.bezierCurveTo(300 + i * 13, 200, 500 - i * 7, 380, 140 + ((i * 53) % 880), H - 70); g.stroke(); }
      g.strokeStyle = '#4b8bff'; g.lineWidth = 10; g.beginPath(); g.moveTo(560, H - 90); g.bezierCurveTo(600, 420, 520, 300, 690, 140); g.bezierCurveTo(760, 60, 860, 80, 930, 30); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(560, H - 130); g.lineTo(540, H - 90); g.lineTo(580, H - 90); g.fill();
      g.fillStyle = '#1f6f3a'; roundRect(g, 140, 20, 330, 80, 12); g.fill();
      g.fillStyle = '#fff'; g.font = '600 34px Arial'; g.textAlign = 'left'; g.fillText('3.7 mi', 160, 60); g.font = '22px Arial'; g.fillText('Skyland Road', 270, 60);
    } else { // Camper systems page (Northern Lite)
      g.fillStyle = '#0f1a24'; g.fillRect(120, 0, W - 120, H - 70);
      g.fillStyle = '#fff'; g.font = '600 30px Arial'; g.textAlign = 'left'; g.fillText('Northern Lite 10-2EXCD LE', 150, 52);
      const bars = [['Fresh', level('fresh'), `${sys.fresh.toFixed(1)} gal`], ['Grey', level('grey'), `${sys.grey.toFixed(1)} gal`], ['Black', level('black'), `${sys.black.toFixed(1)} gal`], ['Battery', sys.battery.soc, `${Math.round(sys.battery.soc * 100)}%  ${sys.battery.volts.toFixed(1)} V`], ['Propane', (sys.propane.a + sys.propane.b) / 2, `A ${Math.round(sys.propane.a * 100)}%  B ${Math.round(sys.propane.b * 100)}%`]];
      bars.forEach(([n, f, v], i) => {
        const y = 100 + i * 78;
        g.fillStyle = '#cfd8e2'; g.font = '24px Arial'; g.fillText(n, 150, y + 28);
        g.fillStyle = '#26323e'; roundRect(g, 300, y + 8, 480, 28, 14); g.fill();
        g.fillStyle = i === 1 || i === 2 ? '#f0b35a' : '#2fa3ff'; roundRect(g, 300, y + 8, Math.max(28, 480 * f), 28, 14); g.fill();
        g.fillStyle = '#fff'; g.font = '20px Arial'; g.fillText(v, 800, y + 30);
      });
    }
    // bottom Ford bar: climate
    g.fillStyle = '#0a0d10'; g.fillRect(0, H - 70, W, 70);
    g.fillStyle = '#fff'; g.font = '600 28px Arial'; g.textAlign = 'center';
    g.fillText('70°', 90, H - 25); g.fillText('70°', W - 90, H - 25);
    const tabs = ['CarPlay', 'Nav', 'Camper'];
    tabs.forEach((n, i) => { g.fillStyle = i === state.page ? BLUE : '#9aa6b2'; g.font = '22px Arial'; g.fillText(n, 340 + i * 170, H - 27); });
    if (!t?.isRunning?.()) { g.fillStyle = 'rgba(0,0,0,0.0)'; }
    sy.update();
  }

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

  drawOff(cl, 1024, 388); drawOff(sy, 1024, 640); drawHud();

  return {
    clusterMat, syncMat, hudMat,
    nextPage() { state.page = (state.page + 1) % 3; state.acc = 1; },
    update(dt) {
      const t = truck();
      const powered = t?.ignitionOn?.() ?? false;
      state.boot = powered ? state.boot + dt * 1.6 : 0;
      if (t?.speed) state.odo += (t.speed() / 3600) * dt;
      const running = t?.isRunning?.() ?? false;
      hudMat.opacity += ((running ? 0.85 : 0) - hudMat.opacity) * Math.min(1, dt * 4);
      state.acc += dt;
      if (powered !== state.lastPowered) { state.lastPowered = powered; state.acc = 1; if (!powered) { drawOff(cl, 1024, 388); drawOff(sy, 1024, 640); } }
      if (!powered) return;
      if (state.acc > 0.1) { state.acc = 0; drawCluster(); drawSync(); if (running) drawHud(); }
    },
  };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
