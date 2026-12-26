// Walking physics, free of three.js and the DOM so it can be tested on its own (tests/walker.test.mjs).
//
// Rules that must always hold (each has a test):
//   1. Floors are solid from below. A walkable surface you can step onto lifts you; one that is too
//      high to step onto blocks you. You can never walk in underneath it.
//   2. A move is split into steps of at most 5 cm, so low frame rates and running can't skip over a
//      stair tread or through a wall, nor the head through a mirror or a tank.
//   3. Being pushed out of one box never shoves you into or through another: a move that doesn't end
//      free, right next to where it started, is refused.
//   4. Inside the cabin your feet are never below the cabin floor (world.floorAt), whatever else fails.
//   5. Your head never goes through a ceiling or a sloping wall: the camera is never above world.topAt, and a place too
//      low to fit into even lying down can't be entered.
//   6. Your head is never inside anything that is drawn (world.head, headspace.js): it ducks or lifts to the nearest free height, and a
//      step that leaves no free height isn't taken.
//   7. A part that moves (a door, a lid, the TV) never sends you to the floor: at most you dip your head by 24 cm. If it swings through the place
//      where you stand, you step aside, smoothly; an open one in your way is a wall.
//   8. Outside, where there is room, that goes for your whole body (world.head.body), not only for the head: you walk round an open door, a tray
//      that is out, a mirror. Nobody ducks under them by himself there; crouch if you want to look at something from below.
//   9. Wherever you are put (getting out of the truck, a page loaded again, back from the orbit view), you never begin inside anything (world.fresh).
//
// Boxes: { min:{x,y,z}, max:{x,y,z}, walkable, solid, climb }.  y is up, metres.
export const WALK = { radius: 0.18, eye: 1.62, crouch: 0.95, low: 0.30, head: 0.105, body: 0.15, stepUp: 0.47, solidStep: 0.36, climbUp: 1.1, substep: 0.05, gravity: 9.8 };

const inXZ = (b, x, z, m = 0) => x >= b.min.x - m && x <= b.max.x + m && z >= b.min.z - m && z <= b.max.z + m;
const riseOf = (b) => (b.climb ? WALK.climbUp : WALK.stepUp);

/** Highest top under (x,z) that feet at height y can stand on or step up to. */
export function groundAt(boxes, x, z, y) {
  let g = -Infinity;
  for (const b of boxes) if (b.max.y > g && b.max.y <= y + (b.walkable ? riseOf(b) : WALK.solidStep) && inXZ(b, x, z)) g = b.max.y;   // low furniture: you stand on it, never sink into it
  return g;
}

/** Is (x,z) underneath / inside a floor that is too high to step onto? (rule 1) */
function underFloor(boxes, x, z, y, height) {
  for (const b of boxes) if (b.walkable && !b.solid && b.max.y > y + riseOf(b) && b.min.y < y + height && inXZ(b, x, z)) return true;
  return false;
}

/** A wall or ledge right in front of a surface you can climb (a bed base, the wall under the cabover) is part of the climb. */
function partOfClimb(boxes, b, x, z, y) {
  for (const c of boxes) if (c.climb && c.max.y >= b.max.y - 0.01 && c.max.y <= y + WALK.climbUp && inXZ(c, x, z, WALK.radius + 0.12)) return true;
  return false;
}

/** Push a body of the given radius out of every solid box it overlaps. */
function pushOut(p, boxes, y, height) {
  const r = WALK.radius;
  for (let iter = 0; iter < 3; iter++) {
    let moved = false;
    for (const b of boxes) {
      if (!b.solid || b.max.y <= y + (b.climb ? WALK.climbUp : WALK.solidStep) || b.min.y >= y + height) continue;
      const cx = Math.min(b.max.x, Math.max(b.min.x, p.x)), cz = Math.min(b.max.z, Math.max(b.min.z, p.z)), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (partOfClimb(boxes, b, p.x, p.z, y)) continue;
      moved = true;
      if (d2 > 1e-10) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
      else { // centre inside the box: leave by the nearest side
        const o = [p.x - b.min.x, b.max.x - p.x, p.z - b.min.z, b.max.z - p.z], m = Math.min(...o), i = o.indexOf(m);
        if (i === 0) p.x = b.min.x - r; else if (i === 1) p.x = b.max.x + r; else if (i === 2) p.z = b.min.z - r; else p.z = b.max.z + r;
      }
    }
    if (!moved) break;
  }
}

/** Does a body at (x,z) still overlap a solid box (by more than a hair)? */
function overlaps(boxes, x, z, y, height) {
  const r2 = (WALK.radius - 2e-3) ** 2;
  for (const b of boxes) {
    if (!b.solid || b.max.y <= y + (b.climb ? WALK.climbUp : WALK.solidStep) || b.min.y >= y + height) continue;
    const dx = x - Math.min(b.max.x, Math.max(b.min.x, x)), dz = z - Math.min(b.max.z, Math.max(b.min.z, z));
    if (dx * dx + dz * dz < r2 && !partOfClimb(boxes, b, x, z, y)) return true;
  }
  return false;
}

/** Rule 2 for everything that follows: a long move is several short ones. */
export function stepWalker(s, mx, mz, world, dt, jump = false) {
  const n = world.head ? Math.max(1, Math.ceil(Math.hypot(mx, mz) / WALK.substep - 1e-6)) : 1;
  for (let i = 0; i < n; i++) { step(s, mx / n, mz / n, world, dt / n, jump); s.trail?.push([s.x, s.y + s.eyeNow - s.lag, s.z]); }      // trail: for the tests
  return s;
}

/**
 * Advance the walker. s = { x, y (feet), z, vy, eyeNow, lag }, mutated and returned.
 * mx, mz: wanted horizontal move this frame. world: { boxes, floorAt(x,z) -> lowest allowed feet height
 * (or -Infinity), eyeAt(x,z,y) -> eye height that fits there, topAt(x,z) -> highest place for the camera (or Infinity) }.
 * head (optional): { near(x, y, z, r), clear(x, y, z, r, lo, hi) → free height or null, nearFixed: near() without the parts that move,
 * body(x, y0, y1, z, r): is a part that moves in the way of the body (outside only) }, all in the walker's own coordinates.
 * The camera belongs at y + eyeNow - lag (lag = how far it still trails a step up).
 */
function step(s, mx, mz, world, dt, jump) {
  s.lag ||= 0;
  const fits = (x, z) => !world.topAt || world.topAt(x, z) - s.y >= WALK.low - 1e-6;
  const deep = (x, z) => !!world.floorAt && world.floorAt(x, z) > s.y + WALK.stepUp;
  const from = { x: s.x, z: s.z, cam: s.y + (s.eyeNow ?? WALK.eye) - s.lag }, H = world.head;
  const hit = (x, z, k = 1) => !!H?.body && H.body(x, s.y + WALK.stepUp, Math.max(s.y + WALK.stepUp, from.cam), z, WALK.body * k), tight = H?.body ? 0.94 : 0.8, wasOpen = H && !H.near(from.x, from.cam, from.z, WALK.head * tight) && !hit(from.x, from.z, 0.8);
  // a part that has come a little closer than you would go to it by yourself must not hold you: from there every way is open that doesn't bring you closer still
  let R = WALK.head; if (wasOpen) { let k = 1; while (k > tight && H.near(from.x, from.cam, from.z, WALK.head * k)) k -= 0.02; R *= Math.max(k, tight); } const B = wasOpen && hit(from.x, from.z) ? 0.8 : 1;
  const { boxes } = world, n = Math.max(1, Math.ceil(Math.hypot(mx, mz) / WALK.substep)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const height = Math.max(s.eyeNow ?? WALK.eye, H?.body ? WALK.crouch : 0) + 0.1, x0 = s.x, z0 = s.z, wasFree = !overlaps(boxes, x0, z0, s.y, height), reach = Math.hypot(mx, mz) / n + 0.02;
    // try the full move, then slide along x or z if a floor edge or a wall is in the way
    for (const [ax, az] of [[mx / n, mz / n], [mx / n, 0], [0, mz / n], [0, 0]]) {
      const p = { x: x0 + ax, z: z0 + az };
      pushOut(p, boxes, s.y, height);
      if (wasFree && (Math.hypot(p.x - x0, p.z - z0) > reach || overlaps(boxes, p.x, p.z, s.y, height))) continue;   // rule 3
      if ((ax || az) && underFloor(boxes, p.x, p.z, s.y, height) && !underFloor(boxes, x0, z0, s.y, height)) continue;
      if ((ax || az) && deep(p.x, p.z) && !deep(x0, z0)) continue;                            // rule 1: nobody gets in under the cabin
      if ((ax || az) && !fits(p.x, p.z) && fits(x0, z0)) continue;                         // rule 5: too low there, even lying down
      s.x = p.x; s.z = p.z; break;
    }
    const g = groundAt(boxes, s.x, s.z, s.y);
    if (s.y > g + 0.01) { s.vy = (s.vy || 0) - WALK.gravity * h; s.y = Math.max(g, s.y + s.vy * h); if (s.y === g) s.vy = 0; }
    else if (g > -Infinity) { s.vy = 0; s.lag += g - s.y; s.y = g; }                      // feet step up at once; the camera glides (lag)
    const floor = world.floorAt ? world.floorAt(s.x, s.z) : -Infinity;
    if (s.y < floor) { s.lag += floor - s.y; s.y = floor; s.vy = 0; }                     // rule 4
  }
  if (jump && Math.abs(s.y - groundAt(boxes, s.x, s.z, s.y)) < 0.02) s.vy = 3.2;
  if (s.vy > 0) s.y += s.vy * dt;
  s.lag = Math.min(1.1, s.lag) * Math.exp(-dt * (s.lag > 0.5 ? 7 : 14)); if (Math.abs(s.lag) < 1e-3) s.lag = 0;
  const eye = world.eyeAt ? world.eyeAt(s.x, s.z, s.y) : WALK.eye;
  { const now = s.eyeNow ?? WALK.eye, d = eye - now; s.eyeNow = now + Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * Math.min(1, dt * 6), dt * 0.04)); }      // at least 4 cm a second: the last millimetres of standing up went on for ever, and the picture never came to rest
  if (world.topAt) s.eyeNow = Math.min(s.eyeNow, world.topAt(s.x, s.z) - s.y + s.lag);     // rule 5, at once: no gliding through the ceiling
  if (H) { // rule 6
    const lo = s.y + WALK.low * 0.6, want = s.y + s.eyeNow - s.lag, top = (x, z) => Math.min(Math.max(s.y + WALK.eye, want) + 0.02, world.topAt ? world.topAt(x, z) + 1e-6 : Infinity);
    const way = (x, z, c) => { for (let k = 1, n = Math.ceil(Math.abs(c - from.cam) / 0.04); k < n; k++) if (H.near(x, from.cam + (c - from.cam) * k / n, z, 0.05)) return false; return true; };      // ducking and standing up are movements too: not down through a cabinet's top into the cabinet, not up through an open hatch at 5 pictures a second
    const tall = (x, z, c) => !!H.body && c > from.cam + 1e-6 && H.body(x, s.y + WALK.stepUp, c, z, WALK.body * B);      // rule 8 also while standing up: in the wedge behind an open truck door the head had room and the shoulders had not, and rule 7 then took you through the door
    const free = (x, z) => {
      if (hit(x, z, B)) return null;                                                                                          // rule 8
      const hi = top(x, z); if (want <= hi && !H.near(x, want, z, R) && !tall(x, z, want) && (Math.abs(want - from.cam) < 0.09 || world.fresh || !wasOpen || way(from.x, from.z, want) || way(x, z, want))) return want;
      // keep the height the head already has if that is still clear, and creep from there toward the wanted one: standing still, it stays perfectly still
      let y = from.cam; if (y < lo || y > hi || H.near(x, y, z, R)) {
        const c = H.clear(x, want, z, WALK.head, lo, hi), little = H.body || (H.nearFixed && !H.nearFixed(x, want, z, R));      // rules 7 and 8
        return c === null || tall(x, z, c) || (little && Math.abs(c - want) > 0.24) || (!world.fresh && Math.min(Math.abs(c - want), Math.abs(c - from.cam)) > 0.24) ||      // a gap down by the floor beside a post is no way out: the eye fell 1.3 m in one picture
          !(world.fresh || !wasOpen || way(from.x, from.z, c) || way(x, z, c)) ? null : c;
      }
      const dir = Math.sign(want - y); let left = Math.min(Math.abs(want - y), dt * 1.6);
      for (const step of [0.04, 0.015, 0.005]) while (left >= step && y + dir * step >= lo && y + dir * step <= hi && !H.near(x, y + dir * step, z, R) && !tall(x, z, y + dir * step)) { y += dir * step; left -= step; }
      return y;
    };
    const stands = (x, z, height) => !overlaps(boxes, x, z, s.y, height) && !underFloor(boxes, x, z, s.y, height) && fits(x, z) && Math.abs(groundAt(boxes, x, z, s.y) - s.y) <= 0.12 && !(world.floorAt && world.floorAt(x, z) > s.y + 0.12);
    let y = free(s.x, s.z);
    if (y === null && wasOpen && (s.x !== from.x || s.z !== from.z)) { // no room there: slide along one axis, or round it, or stay
      const dx = s.x - from.x, dz = s.z - from.z, L = Math.hypot(dx, dz), ways = [[s.x, from.z], [from.x, s.z]];
      // indoors too: the ways between two open doors are narrow and slanted, one got in and not out again
      for (const a of H.body ? [0.5, -0.5, 1, -1] : [0.5, -0.5, 1, -1, 1.35, -1.35]) { const k = Math.cos(a), t = a * (s.turn || 1); ways.push([from.x + (dx * Math.cos(t) - dz * Math.sin(t)) * k, from.z + (dx * Math.sin(t) + dz * Math.cos(t)) * k, Math.sign(t)]); }
      for (const [x, z, turn] of ways) { if (Math.hypot(x - from.x, z - from.z) < L * 0.05 || (turn && !stands(x, z, (s.eyeNow ?? WALK.eye) + 0.1))) continue; y = free(x, z); if (y !== null) { s.x = x; s.z = z; if (turn) s.turn = turn; break; } }
      if (y === null) { s.x = from.x; s.z = from.z; y = from.cam; }      // nothing fits: exactly where you were
    }
    if (y === null && H.nearFixed && (!wasOpen || world.fresh)) { // rule 7: something swings into you: the nearest place where you can stand
      // was only the body in the way (over the threshold rule 8 begins, beside an open screen door), the head keeps its distance on the way there, too: neither the step you wanted nor the one aside may take it closer
      const height = WALK.eye + 0.1, start = s.aside ?? 0, far = world.fresh ? 2.6 : 0.9, keep = !world.fresh && !H.near(from.x, from.cam, from.z, WALK.head), pace = (d) => (world.fresh ? 1 : Math.min(1, dt * (H.body ? 4.5 : 2.6) / d)); let to = null, spare = null;
      if (keep && H.near(s.x, from.cam, s.z, WALK.head)) { s.x = from.x; s.z = from.z; }
      for (let d = 0.01; d <= far && !to; d += d < 0.12 ? 0.01 : 0.03) for (let k = 0; k < 24; k++) {
        const a = start + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
        if (!stands(x, z, height)) continue;
        const f = free(x, z); if (f === null || (!world.fresh && Math.abs(f - from.cam) > 0.25)) continue;
        const k2 = pace(d); if (keep && H.near(s.x + (x - s.x) * k2, from.cam + (f - from.cam) * k2, s.z + (z - s.z) * k2, WALK.head)) { spare ||= { x, z, y: f, a, d }; continue; }
        to = { x, z, y: f, a, d }; break;
      }
      to ||= spare;
      if (to) { const k = pace(to.d); s.aside = to.a; s.x += (to.x - s.x) * k; s.z += (to.z - s.z) * k; y = from.cam + (to.y - from.cam) * k; }
      else y = from.cam;                                                                          // hemmed in: it passes, you stay
    }
    if (y === null && wasOpen) y = from.cam;
    if (y !== null && y !== want) { s.eyeNow += y - want; if (s.eyeNow < 0.05) { s.lag -= 0.05 - s.eyeNow; s.eyeNow = 0.05; } }
  }
  return s;
}
