// Engine bay visible when the hood is up: 6.7L Power Stroke with its big
// black engine cover, intake, air box, dual batteries, degas bottles, fuse
// box, radiator/fan shroud.
import * as THREE from 'three';
import { TM, decalMat } from './mats.js';
import { rbox } from '../core/geom.js';
import { hoodTopY } from './dims.js';

export function buildEngineBay(root) {
  const g = new THREE.Group(); g.name = 'engineBay'; root.add(g);
  // authored for a longer hood; compress into the 62" bay (cowl → grille)
  g.scale.x = 0.8; g.position.x = 4.62 - 4.3 * 0.8; g.position.y = 0.08;
  const dark = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6, metalness: 0.2 });
  const plastic = new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.45 });
  const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // floor of bay / block mass
  add(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.5, 1.3), dark), 4.2, 0.95, 0);
  // engine cover (sculpted)
  const cover = add(rbox(0.95, 0.12, 0.7, plastic, { r: 0.05 }), 4.15, 1.27, 0);
  cover.rotation.z = -0.03;
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.1), decalMat('eng', 1024, 200, (c, w, h) => {
    c.font = 'italic 900 88px "Arial Black", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#8a8d92'; c.fillText('POWER STROKE', w / 2, h / 2 - 10);
    c.font = 'bold 44px Arial'; c.fillStyle = '#d4171e'; c.fillText('6.7L  HIGH OUTPUT', w / 2, h / 2 + 62);
  }, { metal: 0.5, rough: 0.3 }));
  lbl.rotation.x = -Math.PI / 2; lbl.rotation.z = -Math.PI / 2; lbl.position.set(4.15, 1.333, 0); g.add(lbl);
  // valley intake / turbo inlet tube + air box (driver side)
  const intake = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 12, 24, Math.PI), plastic);
  intake.rotation.y = Math.PI / 2; add(intake, 3.75, 1.25, -0.2);
  add(rbox(0.42, 0.26, 0.32, plastic, { r: 0.03 }), 4.85, 1.22, -0.5);
  // dual batteries (front corners)
  for (const s of [1, -1]) {
    add(rbox(0.32, 0.22, 0.2, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 }), { r: 0.015 }), 4.85, 1.2, s * 0.58);
    const term = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), new THREE.MeshStandardMaterial({ color: 0xc4171e, roughness: 0.4 }));
    add(term, 4.95, 1.32, s * 0.62);
  }
  // degas bottles (coolant) — translucent with coolant
  const coolant = new THREE.MeshPhysicalMaterial({ color: 0xf2d27a, roughness: 0.2, transmission: 0.0, transparent: true, opacity: 0.85 });
  add(rbox(0.22, 0.14, 0.16, coolant, { r: 0.03 }), 3.6, 1.28, 0.6);
  add(rbox(0.18, 0.12, 0.14, coolant, { r: 0.03 }), 3.6, 1.28, -0.62);
  // fuse box
  add(rbox(0.26, 0.1, 0.18, plastic, { r: 0.02 }), 4.35, 1.28, 0.5);
  // radiator / fan shroud
  add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 1.25), dark), 5.08, 1.05, 0);
  const fan = add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 9), plastic), 4.98, 1.05, 0);
  fan.rotation.z = Math.PI / 2;
  // Keep everything under the closed hood: drop any part whose top would pierce the
  // hood skin (min clearance 4 cm below the hood's centreline height over its x-span).
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const m of [...g.children]) {
    box.setFromObject(m);
    const lim = Math.min(hoodTopY(box.max.x), hoodTopY(box.min.x)) - 0.04 - (Math.max(Math.abs(box.min.z), Math.abs(box.max.z)) > 0.45 ? 0.012 : 0);
    if (box.max.y > lim) m.position.y -= box.max.y - lim;
  }
  return { group: g, fan };
}
