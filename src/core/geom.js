// Geometry helpers shared by every builder.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './geomfast.js';
import { mergeGeometries, mergeVertices } from './geomfast.js';

export { mergeGeometries, mergeVertices };

/** the numbers of an attribute, three to a corner */
const triples = (a) => (a.isBufferAttribute && a.itemSize === 3 && !a.normalized ? a.array : Float64Array.from({ length: a.count * 3 }, (_, i) => a.getComponent(i / 3 | 0, i % 3)));

/**
 * Re-project UVs from object-space positions using box (tri-planar) mapping so
 * a texture tile covers `metersPerTile` meters on every face. `grainAxis`
 * ('x'|'y'|'z') picks which world axis texture U follows where possible
 * (wood grain direction).
 */
export function boxProjectUV(geometry, metersPerTile = 1, { grainAxis = 'x', offset = [0, 0, 0] } = {}) {
  const pos = geometry.attributes.position;
  const nrm = geometry.attributes.normal || (geometry.computeVertexNormals(), geometry.attributes.normal);
  const uv = new Float32Array(pos.count * 2), P = triples(pos), N = triples(nrm);
  const s = 1 / metersPerTile; let ax = 0, ay = 0, az = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = P[i * 3] + offset[0], y = P[i * 3 + 1] + offset[1], z = P[i * 3 + 2] + offset[2];
    if (geometry.index || i % 3 === 0) { ax = ay = az = 0; for (let j = 0; j < (geometry.index ? 1 : 3); j++) { ax += Math.abs(N[(i + j) * 3]); ay += Math.abs(N[(i + j) * 3 + 1]); az += Math.abs(N[(i + j) * 3 + 2]); } }      // loose triangles (rounded boxes): all three corners from the same side, or the edges show smears
    let u, v;
    if (ax >= ay && ax >= az) { // face points along X → plane YZ
      if (grainAxis === 'y') { u = y; v = z; } else { u = z; v = y; }
    } else if (ay >= ax && ay >= az) { // top/bottom → plane XZ
      if (grainAxis === 'z') { u = z; v = x; } else { u = x; v = z; }
    } else { // plane XY
      if (grainAxis === 'y') { u = y; v = x; } else { u = x; v = y; }
    }
    uv[i * 2] = u * s; uv[i * 2 + 1] = v * s;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** Rounded box mesh with physically-scaled UVs. */
export function rbox(w, h, d, material, { r = 0.004, seg = 2, uvTile = 0.6, grain = 'x' } = {}) {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)) : new THREE.BoxGeometry(w, h, d);
  boxProjectUV(g, uvTile, { grainAxis: grain });
  const m = new THREE.Mesh(g, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Plain box mesh positioned by its min corner or center. */
export function box(w, h, d, material, { uvTile = 0.6, grain = 'x' } = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxProjectUV(g, uvTile, { grainAxis: grain });
  const m = new THREE.Mesh(g, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Mesh spanning an axis-aligned box given min/max corners. */
export function boxFromTo(min, max, material, opts = {}) {
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  const m = (opts.r ? rbox : box)(w, h, d, material, opts);
  m.position.set((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  return m;
}

/**
 * Extrude a 2D profile drawn in the XY plane (array of [x,y], or a THREE.Shape)
 * along Z by `depth`, centered on z=0. Returns geometry.
 */
export function extrudeProfile(points, depth, { bevel = 0, bevelSegments = 2, curveSegments = 12, holes = [] } = {}) {
  const shape = points instanceof THREE.Shape ? points : new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(h instanceof THREE.Path ? h : new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(1e-4, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments, curveSegments,
  });
  g.translate(0, 0, -depth / 2 + bevel);
  g.computeVertexNormals();
  return g;
}

/** Rounded-rectangle Shape/Path (centered) — for hatches, window frames, cutouts. */
export function roundedRectShape(w, h, r, { path = false, cx = 0, cy = 0 } = {}) {
  const s = path ? new THREE.Path() : new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Flat rounded-rect frame (ring) extruded by depth: outer w×h, border thickness t. */
export function frameGeometry(w, h, t, depth, { r = 0.03, rIn = null } = {}) {
  const outer = roundedRectShape(w, h, r);
  outer.holes.push(roundedRectShape(w - 2 * t, h - 2 * t, rIn ?? Math.max(0.002, r - t), { path: true }));
  const g = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

/** Cylinder mesh between two points. */
export function cylinderBetween(a, b, radius, material, { radialSegments = 16, rTop = null } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(rTop ?? radius, radius, len, radialSegments);
  const m = new THREE.Mesh(g, material);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  m.castShadow = true;
  return m;
}

/** Tube along a polyline (CatmullRom) — hoses, cables, grab handles. */
export function tube(points, radius, material, { segments = 48, radial = 10, closed = false, tension = 0.5 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', tension);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, radial, closed), material);
  m.castShadow = true;
  return m;
}

/** Lathe (revolved) mesh from [r, y] pairs — knobs, lenses, burner caps, faucets. */
export function lathe(profile, material, { segments = 32 } = {}) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const m = new THREE.Mesh(g, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Textured plane for decals/screens. Faces +Z by default. */
export function plane(w, h, material) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  m.receiveShadow = true;
  return m;
}

/** Create a pivot group at `pivot` world/local position; child is re-parented so it rotates about it. */
export function pivotAt(child, pivot) {
  const g = new THREE.Group();
  g.position.set(...pivot);
  child.position.sub(new THREE.Vector3(...pivot));
  g.add(child);
  return g;
}

/** Mark meshes in a subtree as shadow casters/receivers. */
export function shadows(obj, cast = true, receive = true) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
  return obj;
}
