// Vinyl graphics: NORTHERN Lite nose lettering (raised-chrome-edged black),
// side logos + Limited Edition oval badge, black/charcoal swooshes, goose
// logos, vertical rear lettering, model/dealer text, warning stickers.
import * as THREE from 'three';
import { CAMPER, OPENINGS, xr, IN } from '../../layout.js';
import { onWall, labelPlane } from './util.js';

const C = CAMPER;
const SERIF = '"Bookman Old Style", "URW Bookman", "Georgia", "DejaVu Serif", serif';
const SCRIPT = '"Brush Script MT", "URW Chancery L", "Z003", "DejaVu Serif", cursive';

/** Draw the NORTHERN Lite wordmark into ctx box (x,y,w,h). */
export function drawWordmark(g, x, y, w, h, { fill = '#111', edge = '#c9ccd0', shadow = true } = {}) {
  g.save();
  const capH = h * 0.62;
  g.font = `900 ${capH}px ${SERIF}`;
  g.textBaseline = 'alphabetic';
  const word = 'NORTHERN';
  // letter-spaced caps
  const spacing = capH * 0.08;
  let tw = 0; const widths = [...word].map((ch) => { const m = g.measureText(ch).width; tw += m + spacing; return m; });
  const liteFont = `italic 700 ${h * 0.78}px ${SCRIPT}`;
  g.font = liteFont; const lw = g.measureText('Lite').width;
  const total = tw + capH * 0.25 + lw;
  const s = Math.min(1, w / total);
  g.translate(x + (w - total * s) / 2, y + h * 0.8);
  g.scale(s, s);
  const drawText = (dx, dy) => {
    g.font = `900 ${capH}px ${SERIF}`;
    let cx = 0;
    [...word].forEach((ch, i) => { g.fillText(ch, cx + dx, dy); g.strokeText(ch, cx + dx, dy); cx += widths[i] + spacing; });
    g.font = liteFont;
    g.fillText('Lite', cx + capH * 0.25 + dx, dy); g.strokeText('Lite', cx + capH * 0.25 + dx, dy);
    return cx;
  };
  if (shadow) { g.fillStyle = 'rgba(40,40,40,0.55)'; g.strokeStyle = 'rgba(40,40,40,0.55)'; g.lineWidth = capH * 0.05; drawText(capH * 0.035, capH * 0.04); }
  g.lineJoin = 'round';
  g.strokeStyle = edge; g.lineWidth = capH * 0.07; g.fillStyle = edge;
  const cx = drawText(0, 0);
  g.fillStyle = fill; g.strokeStyle = fill; g.lineWidth = capH * 0.012;
  drawText(0, 0);
  // quill/feather flourish rising from the L of "Lite"
  const fx = cx + capH * 0.38;
  g.strokeStyle = fill; g.fillStyle = fill; g.lineWidth = capH * 0.06; g.lineCap = 'round';
  g.beginPath(); g.moveTo(fx, -capH * 0.1); g.quadraticCurveTo(fx + capH * 0.25, -capH * 0.95, fx + capH * 0.62, -capH * 1.25); g.stroke();
  g.beginPath(); g.moveTo(fx + capH * 0.62, -capH * 1.25); g.quadraticCurveTo(fx + capH * 0.05, -capH * 1.05, fx + capH * 0.14, -capH * 0.45); g.quadraticCurveTo(fx + capH * 0.4, -capH * 0.9, fx + capH * 0.62, -capH * 1.25); g.fill();
  g.restore();
}

/** Flying goose silhouette centered in box. */
export function drawGoose(g, x, y, w, h, color = '#111') {
  g.save();
  g.translate(x, y); g.scale(w / 100, h / 100);
  g.fillStyle = color;
  g.beginPath();
  // body + neck + head (pointing right), wings raised
  g.moveTo(8, 72); g.quadraticCurveTo(30, 62, 52, 66); g.quadraticCurveTo(68, 60, 80, 48); g.quadraticCurveTo(86, 42, 92, 40);
  g.lineTo(98, 41); g.lineTo(92, 45); g.quadraticCurveTo(84, 50, 76, 62); g.quadraticCurveTo(66, 74, 48, 76);
  g.quadraticCurveTo(28, 80, 8, 72); g.closePath(); g.fill();
  g.beginPath(); // near wing
  g.moveTo(40, 68); g.quadraticCurveTo(36, 30, 22, 4); g.quadraticCurveTo(46, 26, 58, 66); g.closePath(); g.fill();
  g.beginPath(); // far wing
  g.moveTo(48, 66); g.quadraticCurveTo(54, 36, 66, 14); g.quadraticCurveTo(64, 40, 62, 64); g.closePath(); g.fill();
  g.restore();
}

/** Tapered blade from (x0,y0) tail to (x1,y1) head with max width wMax; bulge bends it. */
function blade(g, x0, y0, x1, y1, wMax, bulge = 0, headRound = 0.35) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
  const nx = -dy / L, ny = dx / L;
  const mx = x0 + dx * 0.62 + nx * bulge, my = y0 + dy * 0.62 + ny * bulge;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(mx + nx * wMax * 0.5, my + ny * wMax * 0.5, x1 + nx * wMax * 0.5, y1 + ny * wMax * 0.5);
  g.quadraticCurveTo(x1 + dx / L * wMax * headRound, y1 + dy / L * wMax * headRound, x1 - nx * wMax * 0.5, y1 - ny * wMax * 0.5);
  g.quadraticCurveTo(mx - nx * wMax * 0.5, my - ny * wMax * 0.5, x0, y0);
  g.closePath();
  g.fill();
}

/** Northern Lite style swoosh, head (hook) at the right, tails at the left. */
export function drawSwoosh(g, W, H, { variant = 'main' } = {}) {
  const black = '#121212', charcoal = '#34363a';
  const u = (f) => f * W, v = (f) => f * H;
  if (variant === 'main') {
    // thin charcoal pin-lines above
    g.fillStyle = charcoal;
    blade(g, u(0.18), v(0.36), u(0.86), v(0.16), v(0.035), -v(0.08));
    blade(g, u(0.30), v(0.30), u(0.80), v(0.12), v(0.025), -v(0.05));
    // main black blade with hook
    g.fillStyle = black;
    blade(g, u(0.0), v(0.52), u(0.84), v(0.30), v(0.17), -v(0.12));
    g.beginPath(); // hook curling down at the head
    g.moveTo(u(0.80), v(0.22)); g.quadraticCurveTo(u(0.98), v(0.20), u(1.0), v(0.46));
    g.quadraticCurveTo(u(0.93), v(0.36), u(0.78), v(0.42)); g.closePath(); g.fill();
    // lower blade pointing forward
    g.fillStyle = charcoal;
    blade(g, u(0.30), v(0.82), u(0.95), v(0.58), v(0.13), v(0.03));
    g.fillStyle = black;
    blade(g, u(0.44), v(0.94), u(0.90), v(0.72), v(0.06), v(0.02));
  } else { // cabover: slimmer single sweep
    g.fillStyle = charcoal;
    blade(g, u(0.05), v(0.45), u(0.92), v(0.28), v(0.06), -v(0.08));
    g.fillStyle = black;
    blade(g, u(0.0), v(0.70), u(0.88), v(0.40), v(0.26), -v(0.1));
    g.beginPath(); g.moveTo(u(0.84), v(0.30)); g.quadraticCurveTo(u(1.0), v(0.3), u(0.99), v(0.62)); g.quadraticCurveTo(u(0.93), v(0.48), u(0.80), v(0.55)); g.closePath(); g.fill();
  }
}

function flipX(draw) {
  return (g, W, H) => { g.save(); g.translate(W, 0); g.scale(-1, 1); draw(g, W, H); g.restore(); };
}

/** Place a decal plane on a wall (local frame). */
function wallDecal(group, wall, a, y, w, h, draw, opts) {
  const host = onWall(wall, a, y, 0.0025);
  const d = labelPlane(w, h, draw, opts);
  host.add(d);
  group.add(host);
  return d;
}

export function buildDecals(app, group) {
  const out = {};
  // ----- nose wordmark (on the sloped nose face) -----
  const N = C.noseProfile;
  const p7 = new THREE.Vector3(N.tip.x, N.tip.y, 0), p8 = new THREE.Vector3(N.upperFront.x, N.upperFront.y, 0);
  const Y = p8.clone().sub(p7).normalize();
  const Z = new THREE.Vector3(Y.y, -Y.x, 0);
  const X = new THREE.Vector3(0, 0, -1);
  const nose = new THREE.Group();
  nose.matrixAutoUpdate = false;
  const center = p7.clone().lerp(p8, 0.48).addScaledVector(Z, 0.003);
  nose.matrix.makeBasis(X, Y, Z).setPosition(center);
  const word = labelPlane(1.95, 0.42, (g, W, H) => drawWordmark(g, 0, 0, W, H), { pxPerM: 900 });
  nose.add(word);
  group.add(nose);
  out.noseFrame = { X, Y, Z, p7, p8 };

  // ----- side logos + Limited Edition badge -----
  const logoY = OPENINGS.windows.dinetteExit.y[0] + 0.30;
  for (const wall of ['right', 'left']) {
    const lx = xr(28);
    wallDecal(group, wall, lx, logoY, 0.78, 0.15, (g, W, H) => drawWordmark(g, 0, 0, W, H, { edge: '#9a9da2', shadow: false }), { pxPerM: 1100 });
    // LE oval badge: chrome ring + script
    const host = onWall(wall, lx + (wall === 'right' ? 0.02 : -0.02), logoY - 0.13, 0.006);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.006, 40), new THREE.MeshStandardMaterial({ color: 0xd9dcdf, metalness: 0.8, roughness: 0.3 }));
    badge.rotation.x = Math.PI / 2; badge.scale.set(0.11, 1, 0.035);
    host.add(badge);
    const face = labelPlane(0.2, 0.062, (g, W, H) => {
      g.fillStyle = '#2c2f33'; g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 4, H / 2 - 4, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e4e6e8'; g.font = `italic 700 ${H * 0.42}px ${SCRIPT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Limited', W / 2, H * 0.34); g.fillText('Edition', W / 2, H * 0.72);
    }, { pxPerM: 2400 });
    face.position.z = 0.0035;
    host.add(face);
    group.add(host);
  }

  // ----- swooshes (mirror-symmetric: hooks toward the front on both sides) -----
  const swY = C.seam.rearY + 0.08;
  for (const wall of ['right', 'left']) {
    const right = wall === 'right';
    const x0 = xr(14), x1 = xr(118);
    const draw = (g, W, H) => drawSwoosh(g, W, H, { variant: 'main' });
    wallDecal(group, wall, (x0 + x1) / 2, swY, x1 - x0, 0.42, right ? draw : flipX(draw), { pxPerM: 700 });
    // cabover swoosh + goose (below the front seam)
    const c0 = xr(128), c1 = C.noseTipX - 0.42;
    const yc = (C.caboverUndersideY + C.seam.frontY) / 2 + 0.03;
    const drawC = (g, W, H) => drawSwoosh(g, W, H, { variant: 'cab' });
    wallDecal(group, wall, (c0 + c1) / 2, yc, c1 - c0, 0.2, right ? drawC : flipX(drawC), { pxPerM: 700 });
    const gx = C.noseTipX - 0.26;
    const drawG = (g, W, H) => drawGoose(g, 0, 0, W, H);
    wallDecal(group, wall, gx, yc + 0.03, 0.16, 0.16, right ? drawG : flipX(drawG), { pxPerM: 1200 });
  }

  // ----- rear wall: swoosh across, vertical lettering, model text -----
  const D = OPENINGS.entryDoor;
  const rearSw = (g, W, H) => drawSwoosh(g, W, H, { variant: 'cab' });
  const rearSwoosh = { y: C.floorY + 0.98 };
  // left of door piece
  wallDecal(group, 'rear', (-0.62 + D.frameZ[0]) / 2, rearSwoosh.y, D.frameZ[0] + 0.62, 0.16, (g, W, H) => { g.fillStyle = '#121212'; blade(g, 0, H * 0.62, W, H * 0.5, H * 0.18, -H * 0.05, 0); }, { pxPerM: 700 });
  // right of door piece (main)
  wallDecal(group, 'rear', (D.frameZ[1] + 1.15) / 2, rearSwoosh.y - 0.02, 1.15 - D.frameZ[1], 0.24, rearSw, { pxPerM: 700 });
  out.rearSwooshY = rearSwoosh.y;
  // vertical NORTHERN + Lite
  wallDecal(group, 'rear', 0.74, C.floorY + 1.42, 0.16, 1.02, (g, W, H) => {
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const letters = 'NORTHERN'; const step = H * 0.098;
    g.font = `900 ${step * 0.98}px ${SERIF}`;
    [...letters].forEach((ch, i) => g.fillText(ch, W / 2, step * (i + 0.6)));
    g.font = `italic 700 ${step * 1.15}px ${SCRIPT}`;
    g.fillText('Lite', W / 2, step * 8.85);
    g.strokeStyle = '#111'; g.lineWidth = step * 0.08; g.beginPath(); g.moveTo(W * 0.62, step * 8.4); g.quadraticCurveTo(W * 0.85, step * 7.6, W * 0.95, step * 7.2); g.stroke();
  }, { pxPerM: 900 });
  // model / dealer text below the right tail light
  wallDecal(group, 'rear', 0.78, C.yB + 0.15, 0.42, 0.26, (g, W, H) => {
    g.fillStyle = '#111'; g.textAlign = 'center';
    g.font = `700 ${H * 0.15}px ${SERIF}`; g.fillText('10-2EXCD LE', W / 2, H * 0.17);
    g.font = `700 ${H * 0.15}px ${SERIF}`; g.fillText('WETBATH', W / 2, H * 0.35);
    g.font = `${H * 0.09}px ${SERIF}`; g.fillText('KELOWNA BC', W / 2, H * 0.48);
    // RV Center Montana sticker
    g.strokeStyle = '#111'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(W * 0.34, H * 0.56); g.lineTo(W * 0.66, H * 0.56); g.lineTo(W * 0.68, H * 0.62); g.lineTo(W * 0.64, H * 0.80); g.lineTo(W * 0.36, H * 0.80); g.lineTo(W * 0.34, H * 0.70); g.closePath(); g.stroke();
    g.font = `700 ${H * 0.07}px Arial`; g.fillText('RV CENTER', W / 2, H * 0.66); g.fillText('MONTANA', W / 2, H * 0.75);
    g.font = `${H * 0.05}px Arial`; g.fillText('rvcentermontana.com', W / 2, H * 0.87); g.fillText('BELGRADE, MT', W / 2, H * 0.94);
  }, { pxPerM: 1400 });

  // ----- warning / info stickers -----
  const sticker = (wall, a, y, w, h, head, body, headColor = '#c8161d') =>
    wallDecal(group, wall, a, y, w, h, (g, W, H) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.fillStyle = headColor; g.fillRect(0, 0, W, H * 0.3);
      g.fillStyle = '#fff'; g.font = `bold ${H * 0.2}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(head, W / 2, H * 0.16);
      g.fillStyle = '#222'; g.font = `${H * 0.085}px Arial`;
      body.forEach((t, i) => g.fillText(t, W / 2, H * (0.42 + i * 0.12)));
    }, { pxPerM: 2400 });
  const P = OPENINGS.compartments.propane;
  sticker('right', P.x[0] - 0.05, P.y[0] + 0.18, 0.045, 0.06, 'DANGER', ['LP GAS', 'CYLINDERS', 'SHUT OFF', 'WHEN', 'REFUELING']);
  sticker('right', P.x[0] - 0.05, P.y[0] + 0.1, 0.045, 0.06, 'DANGER', ['DO NOT', 'STORE', 'GASOLINE', 'IN THIS', 'COMPT.']);
  const WH = OPENINGS.compartments.waterHeater;
  sticker('left', WH.x[0] - 0.05, WH.y[0] + 0.12, 0.05, 0.08, 'WARNING', ['WATER HEATER', 'HOT SURFACES', 'TURN OFF', 'BEFORE', 'SERVICING'], '#e3a500');
  sticker('left', OPENINGS.utilities.freshFill.x, OPENINGS.utilities.freshFill.y + 0.075, 0.07, 0.03, 'POTABLE WATER', ['ONLY'], '#1d5fae');
  sticker('left', OPENINGS.utilities.cityWater.x, OPENINGS.utilities.cityWater.y + 0.07, 0.07, 0.03, 'CITY WATER', ['FILL'], '#1d5fae');
  sticker('rear', -0.55, C.floorY + 0.55, 0.07, 0.05, 'CAUTION', ['CHECK HITCH', 'AND TIE-DOWNS', 'BEFORE TRAVEL'], '#e3a500');
  return out;
}
