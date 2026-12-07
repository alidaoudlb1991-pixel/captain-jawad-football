// Turns a finger swipe into a shot. Pure math, no 3D library, so it can be tested alone.
// p = [{x, y, t}] in screen pixels (y grows downward), t in milliseconds.
// Rule: the ball ends up where the finger ENDED (seen from the ball). If the swipe bends,
// the ball starts on the bend side and curves back to that same spot.
import * as CANNON from 'cannon-es';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const START_Z = -12, GOAL_Z = -30, BALL_R = 0.14;

// A small copy of the game physics (ground, gravity, drag, spin push). It tells us where a kick
// will cross the goal line, so the ball can be sent exactly where the finger pointed.
let simWorld = null, simBall = null;
function makeSim() {
  simWorld = new CANNON.World({ gravity: new CANNON.Vec3(0, -14, 0) });
  const mB = new CANNON.Material(), mG = new CANNON.Material();
  simWorld.addContactMaterial(new CANNON.ContactMaterial(mB, mG, { restitution: 0.55, friction: 0.35 }));
  const g = new CANNON.Body({ mass: 0, material: mG, shape: new CANNON.Plane() });
  g.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  simWorld.addBody(g);
  simBall = new CANNON.Body({ mass: 0.45, material: mB, shape: new CANNON.Sphere(BALL_R), linearDamping: 0.06, angularDamping: 0.05 });
  simWorld.addBody(simBall);
}
// Round 18: the same kick simulation, but the ball can start from ANY spot (attack mode shoots from
// where the carrier stands). The old landingX below delegates with the usual spot (0, -12), so its
// results are byte-identical to before.
export function landingXFrom(originX, originZ, yaw, spd, loft, spinY) {
  if (!simWorld) makeSim();
  const b = simBall;
  b.position.set(originX, BALL_R, originZ); b.quaternion.set(0, 0, 0, 1);
  const dx = Math.sin(yaw), dz = -Math.cos(yaw);
  b.velocity.set(dx * spd * Math.cos(loft), spd * Math.sin(loft) * 1.15 + 1.5, dz * spd * Math.cos(loft));
  b.angularVelocity.set(-spd * 0.9, spinY, 0);
  const dt = 1 / 60, k = 0.03;
  for (let i = 0; i < 300; i++) {
    const w = b.angularVelocity, v = b.velocity;
    w.y *= 1 - 1.5 * dt;
    b.applyForce(new CANNON.Vec3(k * (w.y * v.z - w.z * v.y), 0, k * (w.x * v.y - w.y * v.x)));
    simWorld.step(1 / 240, dt, 8);
    if (b.position.z < GOAL_Z) return b.position.x;
  }
  return b.velocity.x * 100;   // never got there: treat as very far to the side it was heading
}
export function landingX(yaw, spd, loft, spinY) { return landingXFrom(0, START_Z, yaw, spd, loft, spinY); }

// Fix round 2: the same simulation as landingX (untouched above), but it returns the arrival POINT -
// where and how high the ball crosses the goal line. The keeper reads this to choose his dive.
// Round 18: landingPointFrom starts the ball from any spot; landingPoint delegates with (0, -12).
export function landingPointFrom(originX, originZ, yaw, spd, loft, spinY) {
  if (!simWorld) makeSim();
  const b = simBall;
  b.position.set(originX, BALL_R, originZ); b.quaternion.set(0, 0, 0, 1);
  const dx = Math.sin(yaw), dz = -Math.cos(yaw);
  b.velocity.set(dx * spd * Math.cos(loft), spd * Math.sin(loft) * 1.15 + 1.5, dz * spd * Math.cos(loft));
  b.angularVelocity.set(-spd * 0.9, spinY, 0);
  const dt = 1 / 60, k = 0.03;
  for (let i = 0; i < 300; i++) {
    const w = b.angularVelocity, v = b.velocity;
    w.y *= 1 - 1.5 * dt;
    b.applyForce(new CANNON.Vec3(k * (w.y * v.z - w.z * v.y), 0, k * (w.x * v.y - w.y * v.x)));
    simWorld.step(1 / 240, dt, 8);
    if (b.position.z < GOAL_Z) return { x: b.position.x, y: Math.max(0, b.position.y) };
  }
  return { x: b.velocity.x * 100, y: 1.2 };   // never got there: very far to its side, mid height
}
export function landingPoint(yaw, spd, loft, spinY) { return landingPointFrom(0, START_Z, yaw, spd, loft, spinY); }


// Camera calibration: the swipe angle is measured on the screen, but the camera is lower and closer than in Step 2,
// so the same finger angle points at a wider spot on the pitch. This scales the angle back so
// "finger end = landing point" feels exactly like Step 2 on every screen shape.
const CAM_NOW = { pos: [0, 2.7, -0.5], look: [0, 1.1, -24] };
const CAM_STEP2 = { pos: [0, 2.6, -4.2], look: [0, 1.3, -24] };
let ZOOM = 1;
let CURVE_GAIN = 1;
// equipment boosts (set by shop.js): pow = extra shot power, forgive = wider "pull a near-post shot inside", curve = curve multiplier, ring = bigger corner target
export const BOOST = { pow: 0, forgive: 0, curve: 1, ring: 0 };
export function setCurveGain(g) { CURVE_GAIN = g; }   // curve sensitivity from the settings panel (1 = default)
export function setZoom(z) { ZOOM = z; }   // zoom narrows the field of view: tan(fov/2) / zoom
function xPerTan(cam, W, H) { return xPerTanFrom(cam, W, H, 0, START_Z, 0); }   // the usual shot from the usual spot (unchanged)
// Round 18: the same calibration, but from any ball spot and any camera (the attack chase camera).
// fovDeg 0 means the usual 75/55-by-shape rule, so the old path is byte-identical.
function xPerTanFrom(cam, W, H, ballX, ballZ, fovDeg) {
  const fov = (fovDeg > 0 ? fovDeg : (W / H < 1 ? 75 : 55)) * Math.PI / 180, asp = W / H, t = Math.tan(fov / 2) / ZOOM;
  const c = cam.pos, f = [cam.look[0] - c[0], cam.look[1] - c[1], cam.look[2] - c[2]];
  const n = Math.hypot(f[0], f[1], f[2]); f[0] /= n; f[1] /= n; f[2] /= n;
  const rn = Math.hypot(f[2], f[0]), r = [-f[2] / rn, 0, f[0] / rn];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const sc = (p) => { const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; const z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
    return [(d[0] * r[0] + d[2] * r[2]) / z / (t * asp) * W / 2, (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z / t * H / 2]; };
  const b = sc([ballX, 0.5, ballZ]), g = sc([4, 1.2, GOAL_Z]);
  return 4 / (Math.abs(g[0] - b[0]) / Math.max(1, g[1] - b[1]));
}

export function computeShot(p, W, H) { return computeShotFrom(0, START_Z, p, W, H, null); }   // usual spot: identical results to before

// Round 18: a shot from ANY spot (attack mode). Same swipe reading as computeShot; the target is the
// finger's spot projected onto the goal line, the yaw is searched from the real shooting point, and the
// power scales with distance (a midfield shot needs a stronger swipe; a weak one genuinely falls short).
// cam = { pos, look, fovDeg } of the camera the child is looking through (null = the usual shot camera).
export function computeShotFrom(originX, originZ, p, W, H, cam, targetOverride) {
  const S = Math.min(W, H);                       // one "unit" = the short side of the screen
  const n = p.length;
  if (n < 2) return { ok: false };
  const a = p[0], b = p[n - 1];
  const at = (f) => p[clamp(Math.round(f * (n - 1)), 0, n - 1)];
  const ang = (q, r) => Math.atan2(r.x - q.x, q.y - r.y);   // angle from straight up, positive = right
  const dx = (b.x - a.x) / S, dy = (a.y - b.y) / S;
  const chordLen = Math.hypot(dx, dy);
  const dur = Math.max(0.06, (b.t - a.t) / 1000);
  if (chordLen < 0.09 || dy < 0.04) return { ok: false };
  const chord = ang(a, b);
  const early = n >= 5 ? ang(a, at(0.45)) : chord;
  const late = n >= 5 ? ang(at(0.55), b) : chord;
  const curveRaw = late - early;                              // positive = the swipe bends to the right
  const dead = 0.07;                                          // small wobbles of a child's finger do not count
  const c = Math.abs(curveRaw) < dead ? 0 : curveRaw - Math.sign(curveRaw) * dead;
  const curve = clamp(c / 0.8 * 1.8 * CURVE_GAIN * BOOST.curve, -1, 1);
  const speed = chordLen / dur;
  const power = clamp(0.65 * clamp(chordLen / 0.6, 0, 1) + 0.35 * clamp(speed / 3, 0, 1) + BOOST.pow, 0.3, 1);
  const lift = clamp(0.7 * clamp(chordLen / 0.55, 0, 1) + 0.3 * clamp(speed / 3, 0, 1), 0, 1);
  const loft = 0.05 + 0.125 * lift;
  // distance compensation: the usual spot is 18 m from the goal line; farther away needs more pace
  const distScale = clamp(Math.abs(GOAL_Z - originZ) / 18, 1, 1.8);
  let spd = (19 + power * 14) * (1 + BOOST.pow * 0.6) * distScale;
  if (distScale > 1) spd = Math.min(46, spd);   // a cap only off the usual spot, so the usual shot is untouched
  const spinY = -curve * 120;
  // Round 18 fix: the chase camera broke the xPerTanFrom heuristic and every angled helper shot flew wide
  // (Ali's report). Attack mode now uses the CLASSIC camera's proven angle->target relation, scaled by distance.
  // Round 22: attack mode may pass the arrow head's own goal-line x (targetOverride) so the ball goes
  // exactly where the arrow points; without it (and always in classic levels) the proven formula stands.
  let target = typeof targetOverride === 'number'
    ? clamp(targetOverride, -14, 14)
    : cam
    ? clamp(1.2 * xPerTanFrom(CAM_NOW, W, H, 0, START_Z, 0) * Math.tan(clamp(chord, -1.3, 1.3)) * clamp(Math.abs(GOAL_Z - originZ) / 18, 1, 1.8), -14, 14)
    : clamp(1.2 * xPerTanFrom(CAM_NOW, W, H, originX, originZ, 0) * Math.tan(clamp(chord, -1.3, 1.3)), -14, 14);
  if (Math.abs(target) > 3.4 && Math.abs(target) < 5.3 + BOOST.forgive) target = Math.sign(target) * 3.4;
  let lo = -0.9, hi = 0.9;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    const x = landingXFrom(originX, originZ, mid, spd, loft, spinY);
    if (x < target) lo = mid; else hi = mid;
  }
  let yaw = (lo + hi) / 2;
  if (Math.abs(landingXFrom(originX, originZ, yaw, spd, loft, spinY)) > 50) {
    // the ball cannot reach the goal line at this power: aim straight at the target and let it fall short
    yaw = Math.atan2(target - originX, -(GOAL_Z - originZ));
  }
  return { ok: true, yaw, loft, spd, spinY, power, curve, chord, early, late, target, ox: originX, oz: originZ };
}
