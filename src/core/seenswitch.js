// Shown or hidden: every object says so when that changes, instead of 4,500 being asked in every picture. Has to be the first import of the page: from then on
// the `visible` of each new object is a switch that keeps a list of who was changed (fastpath.js, flatwalk.js read it).
import * as THREE from 'three';

export const shown = { version: 0, changed: new Set() };
Object.defineProperty(THREE.Object3D.prototype, 'visible', { configurable: true, enumerable: true,
  get() { return this._shown; }, set(v) { if (this._shown === v) return; const first = this._shown === undefined; this._shown = v; if (first && v) return; shown.version++; shown.changed.add(this); } });
