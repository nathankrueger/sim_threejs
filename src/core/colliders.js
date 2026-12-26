// The boxes that stop or carry you when you walk (app.colliders). Parts of the rig register theirs with app.addCollider(); onfoot.js walks on and against them, mirrors.js asks what hides a mirror.
import * as THREE from 'three';

/** box: in the world, or in the space of `object`, which it then follows. walkable: a floor; solid: a wall; climb: one gets up on it (the bed); enabled(): is it there at the moment? */
export const makeCollider = (box, { walkable = true, solid = true, enabled = null, object = null, name = '', climb = false } = {}) => ({ box, walkable, solid, enabled, object, name, climb, world: new THREE.Box3() });
/** where it is right now, in the world */
export function colliderBox(c) { return c.object ? c.world.copy(c.box).applyMatrix4(c.object.matrixWorld) : c.box; }
