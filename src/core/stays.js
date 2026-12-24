// Gas struts and stays: everything that holds a lid or a sash up and slides while it moves. Each one says where its two ends are and what they
// sit on, so that a test can follow them over the whole movement (tests/stays.test.mjs): one hung in the air in front of the microwave (user, 2026-12-24).
const list = [];
/**
 * name; act = the actuator that moves it; space = the object whose frame a, b and foot are given in; a, b = the two joints (vectors, kept up to date);
 * foot = the point on the fixed part where it is fastened; move + tip = the part it carries and the point on it, in that part's frame;
 * tube, rod = its two meshes (their lengths may not change); radius; own = names of the materials of its brackets.
 */
export const addStay = (s) => { list.push(s); return s; };
export const allStays = () => list;
